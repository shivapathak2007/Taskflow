import { z } from 'zod';

export const weatherInputSchema = z.object({
  city: z.string().trim().min(2).max(100),
  date: z.string().trim().optional()
});

export const weatherOutputSchema = z.object({
  city: z.string(),
  resolved_location: z.string(),
  date: z.string(),
  temp_max_c: z.number(),
  temp_min_c: z.number(),
  precipitation_probability_max: z.number(),
  weather_summary: z.string(),
  rain_risk: z.boolean(),
  recommended_setting: z.enum(['indoor', 'outdoor'])
});

const WEATHER_CODE_LABELS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm'
};

const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const weatherCache = new Map();

function buildWeatherResult(payload) {
  const output = weatherOutputSchema.parse(payload);
  return {
    ok: true,
    replanReason: output.rain_risk
      ? `Rain risk detected (${output.precipitation_probability_max}% probability, ${output.weather_summary}); outdoor activities should shift indoors.`
      : null,
    data: output
  };
}

async function fetchFromOpenMeteo(input) {
  const headers = { 'User-Agent': 'TaskFlowAI/1.0' };
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    input.city
  )}&count=1&language=en&format=json`;

  const geoRes = await fetch(geoUrl, { headers, signal: AbortSignal.timeout(7000) });
  if (!geoRes.ok) {
    throw new Error(`Open-Meteo geocoding failed (${geoRes.status})`);
  }

  const geoData = await geoRes.json();
  const place = geoData?.results?.[0];
  if (!place) {
    return {
      ok: false,
      replanReason: `Could not locate city "${input.city}" for weather lookup.`,
      data: null
    };
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`;

  const forecastRes = await fetch(forecastUrl, { headers, signal: AbortSignal.timeout(7000) });
  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo forecast failed (${forecastRes.status})`);
  }

  const forecast = await forecastRes.json();
  const daily = forecast.daily || {};
  const dates = daily.time || [];
  let idx = 0;
  if (input.date) {
    const foundIdx = dates.indexOf(input.date);
    if (foundIdx >= 0) idx = foundIdx;
  }

  const code = Number(daily.weathercode?.[idx] ?? 0);
  const precipProb = Number(daily.precipitation_probability_max?.[idx] ?? 0);
  const rainRisk = precipProb >= 45 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(code);

  return buildWeatherResult({
    city: input.city,
    resolved_location: `${place.name}, ${place.country || ''}`.replace(/,\s*$/, ''),
    date: dates[idx] || input.date || new Date().toISOString().slice(0, 10),
    temp_max_c: Number(daily.temperature_2m_max?.[idx] ?? 28),
    temp_min_c: Number(daily.temperature_2m_min?.[idx] ?? 20),
    precipitation_probability_max: precipProb,
    weather_summary: WEATHER_CODE_LABELS[code] || `Weather code ${code}`,
    rain_risk: rainRisk,
    recommended_setting: rainRisk ? 'indoor' : 'outdoor'
  });
}

async function fetchFromWttr(input) {
  const url = `https://wttr.in/${encodeURIComponent(input.city)}?format=j1`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'TaskFlowAI/1.0' },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) {
    throw new Error(`Backup weather provider failed (${res.status})`);
  }

  const data = await res.json();
  const days = data?.weather || [];
  if (days.length === 0) {
    return {
      ok: false,
      replanReason: `Could not locate weather data for "${input.city}".`,
      data: null
    };
  }

  const day = (input.date && days.find((d) => d.date === input.date)) || days[0];
  const hourly = day.hourly || [];
  const precipProb = hourly.reduce((max, h) => Math.max(max, Number(h.chanceofrain || 0)), 0);
  const desc =
    hourly[Math.floor(hourly.length / 2)]?.weatherDesc?.[0]?.value ||
    data.current_condition?.[0]?.weatherDesc?.[0]?.value ||
    'Clear sky';
  const rainRisk = precipProb >= 45 || /rain|shower|thunder|drizzle|storm/i.test(desc);
  const area = data.nearest_area?.[0];
  const areaLabel = area
    ? `${area.areaName?.[0]?.value || input.city}, ${area.country?.[0]?.value || ''}`.replace(/,\s*$/, '')
    : input.city;

  return buildWeatherResult({
    city: input.city,
    resolved_location: areaLabel,
    date: day.date || input.date || new Date().toISOString().slice(0, 10),
    temp_max_c: Number(day.maxtempC ?? data.current_condition?.[0]?.temp_C ?? 28),
    temp_min_c: Number(day.mintempC ?? data.current_condition?.[0]?.temp_C ?? 20),
    precipitation_probability_max: precipProb,
    weather_summary: desc,
    rain_risk: rainRisk,
    recommended_setting: rainRisk ? 'indoor' : 'outdoor'
  });
}

export async function runWeatherTool(rawInput) {
  const input = weatherInputSchema.parse(rawInput);
  const cacheKey = `${input.city.toLowerCase()}::${input.date || 'today'}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }

  let result = null;
  let primaryError = null;

  try {
    result = await fetchFromOpenMeteo(input);
  } catch (err) {
    primaryError = err;
    console.warn('Primary weather provider (Open-Meteo) failed, falling back to wttr.in:', err.message);
  }

  if (!result) {
    try {
      result = await fetchFromWttr(input);
    } catch (fallbackErr) {
      throw new Error(
        `Weather lookup unavailable (${primaryError?.message || 'primary error'}; ${fallbackErr.message})`
      );
    }
  }

  if (result.ok) {
    weatherCache.set(cacheKey, {
      result,
      expiresAt: Date.now() + WEATHER_CACHE_TTL_MS
    });
  }

  return result;
}

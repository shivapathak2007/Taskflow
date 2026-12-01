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

export async function runWeatherTool(rawInput) {
  const input = weatherInputSchema.parse(rawInput);

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    input.city
  )}&count=1&language=en&format=json`;

  const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(8000) });
  if (!geoRes.ok) {
    throw new Error(`Weather geocoding failed (${geoRes.status})`);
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

  const forecastRes = await fetch(forecastUrl, { signal: AbortSignal.timeout(8000) });
  if (!forecastRes.ok) {
    throw new Error(`Weather forecast failed (${forecastRes.status})`);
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

  const output = weatherOutputSchema.parse({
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

  return {
    ok: true,
    replanReason: rainRisk
      ? `Rain risk detected (${precipProb}% probability, ${output.weather_summary}); outdoor activities should shift indoors.`
      : null,
    data: output
  };
}

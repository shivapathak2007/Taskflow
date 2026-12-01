import { z } from 'zod';
import { env } from '../config/env.js';

export const searchInputSchema = z.object({
  query: z.string().trim().min(2).max(250),
  max_results: z.number().int().min(1).max(8).default(5)
});

export const searchOutputSchema = z.object({
  provider: z.string(),
  query: z.string(),
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      snippet: z.string()
    })
  )
});

async function searchWithTavily(query, maxResults) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      api_key: env.tavilyApiKey,
      query,
      max_results: maxResults,
      search_depth: 'basic'
    })
  });
  if (!res.ok) {
    throw new Error(`Tavily search failed (${res.status})`);
  }
  const json = await res.json();
  return {
    provider: 'tavily',
    query,
    results: (json.results || []).slice(0, maxResults).map((r) => ({
      title: String(r.title || 'Untitled'),
      url: String(r.url || ''),
      snippet: String(r.content || '').slice(0, 350)
    }))
  };
}

async function searchHackerNews(query, maxResults) {
  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=${maxResults}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.hits || [])
      .filter((h) => h.title && (h.url || h.objectID))
      .map((h) => ({
        title: String(h.title),
        url: String(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`),
        snippet: `${h.points ?? 0} pts • ${h.num_comments ?? 0} comments • ${String(
          h.story_text || 'Discussion / article result from Hacker News index'
        )
          .replace(/<[^>]+>/g, ' ')
          .slice(0, 220)}`
      }));
  } catch {
    return [];
  }
}

async function searchNominatimPlaces(query, maxResults) {
  const placePattern = /\b(venue|venues|cafe|cafes|park|parks|hall|halls|banquet|banquets|rooftop|lounge|club|party|birthday|wedding|celebration|coworking|hotel|hotels|restaurant|restaurants|resort|space|meetup|garden|indoor|outdoor)\b/i;
  if (!placePattern.test(query)) return [];

  try {
    // Strip generic filler words and keep city/location terms for Nominatim
    const cleaned = query
      .replace(/\b(outdoor|indoor|open|air|meetup|event|party|birthday|celebration|anniversary|wedding|venues|venue|best|good|nice|cheap|affordable|under|budget|for|people|person|guests|in|near|at|tech|builder|builders|ai|organize|plan)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const words = cleaned.split(' ').filter(Boolean);
    const cityGuess = words.find((w) => /^[A-Z]/.test(w)) || words[words.length - 1] || '';
    const candidates = [
      ...new Set(
        [
          cleaned,
          cityGuess ? `banquet hall ${cityGuess}` : '',
          cityGuess ? `rooftop restaurant ${cityGuess}` : '',
          cityGuess ? `cafe ${cityGuess}` : '',
          cityGuess ? `park ${cityGuess}` : ''
        ].filter(Boolean)
      )
    ];

    const collected = [];
    const seen = new Set();
    for (const q of candidates) {
      if (!q || collected.length >= maxResults) continue;
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=${maxResults}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'TaskFlowAgent/1.0' },
        signal: AbortSignal.timeout(7000)
      });
      if (!res.ok) continue;
      const places = await res.json();
      if (Array.isArray(places) && places.length > 0) {
        for (const p of places) {
          const osmUrl = `https://www.openstreetmap.org/${p.osm_type || 'node'}/${p.osm_id || ''}`;
          if (seen.has(osmUrl)) continue;
          seen.add(osmUrl);
          collected.push({
            title: String(p.display_name || '').split(',')[0] || 'Venue',
            url: osmUrl,
            snippet: `${p.type || p.class || 'venue'} — ${String(p.display_name || '').slice(0, 260)}`
          });
          if (collected.length >= maxResults) break;
        }
      }
    }
    return collected;
  } catch {
    return [];
  }
}

async function searchWikipedia(query, maxResults) {
  const fetchWiki = async (q) => {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      q
    )}&srlimit=${maxResults}&format=json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TaskFlowAgent/1.0' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.query?.search || []).map((item) => ({
      title: String(item.title),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
      snippet: String(item.snippet || '').replace(/<[^>]+>/g, '').slice(0, 300)
    }));
  };

  try {
    let hits = await fetchWiki(query);
    if (hits.length === 0) {
      const stripped = query
        .replace(/[?!.,]/g, ' ')
        .replace(/\b(what|is|are|how|does|do|why|when|where|explain|tell|me|about|in|simple|words|with|example|examples|the|a|an)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (stripped && stripped.toLowerCase() !== query.toLowerCase()) {
        hits = await fetchWiki(stripped);
      }
    }
    return hits;
  } catch {
    return [];
  }
}

async function searchMDN(query, maxResults) {
  const webDevPattern = /\b(javascript|js|typescript|html|css|dom|fetch|async|await|promise|react|http|cors|api|browser|array|object|closure|event|web)\b/i;
  if (!webDevPattern.test(query)) return [];

  try {
    const cleaned = query
      .replace(/[?!.,]/g, ' ')
      .replace(/\b(what|is|are|how|does|do|why|explain|tell|me|about|in|simple|words|with|example|examples)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const url = `https://developer.mozilla.org/api/v1/search?q=${encodeURIComponent(cleaned || query)}&locale=en-US`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.documents || []).slice(0, maxResults).map((doc) => ({
      title: `MDN: ${String(doc.title || 'Web Docs')}`,
      url: `https://developer.mozilla.org${doc.mdn_url}`,
      snippet: String(doc.summary || '').slice(0, 300)
    }));
  } catch {
    return [];
  }
}

async function searchPublicSources(query, maxResults) {
  const [places, mdn, wiki, hn] = await Promise.all([
    searchNominatimPlaces(query, maxResults),
    searchMDN(query, maxResults),
    searchWikipedia(query, maxResults),
    searchHackerNews(query, maxResults)
  ]);

  const seenUrls = new Set();
  const merged = [];
  for (const item of [...places, ...mdn, ...wiki, ...hn]) {
    if (!item.url || seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    merged.push(item);
    if (merged.length >= maxResults) break;
  }

  return {
    provider: places.length ? 'openstreetmap+web' : mdn.length ? 'mdn+wiki+web' : 'wiki+web_index',
    query,
    results: merged
  };
}

export async function runWebSearchTool(rawInput) {
  const input = searchInputSchema.parse(rawInput);
  const raw = env.tavilyApiKey
    ? await searchWithTavily(input.query, input.max_results)
    : await searchPublicSources(input.query, input.max_results);

  const output = searchOutputSchema.parse(raw);

  if (output.results.length === 0) {
    return {
      ok: false,
      replanReason: `Web search returned 0 results for "${input.query}". Broaden or rephrase the search query.`,
      data: output
    };
  }

  return { ok: true, replanReason: null, data: output };
}

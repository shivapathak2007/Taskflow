import * as cheerio from 'cheerio';
import { z } from 'zod';

export const webpageInputSchema = z.object({
  url: z.string().url()
});

export const webpageOutputSchema = z.object({
  url: z.string(),
  title: z.string(),
  excerpt: z.string(),
  word_count: z.number().int()
});

const MAX_HTML_BYTES = 1_500_000;
const MAX_REDIRECTS = 2;

export function isSafePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return false;
  }
  return true;
}

async function fetchPublicWithSafeRedirects(startUrl) {
  let currentUrl = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isSafePublicUrl(currentUrl)) {
      return { blockedUrl: currentUrl, res: null };
    }
    const res = await fetch(currentUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaskFlowAgent/1.0)' },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000)
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) return { blockedUrl: null, res };
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    return { blockedUrl: null, res, finalUrl: currentUrl };
  }
  throw new Error('Too many redirects');
}

export async function runFetchWebpageTool(rawInput) {
  const input = webpageInputSchema.parse(rawInput);
  if (!isSafePublicUrl(input.url)) {
    return {
      ok: false,
      replanReason: `URL "${input.url}" is not an allowed public HTTP/HTTPS address.`,
      data: null
    };
  }

  const { blockedUrl, res, finalUrl } = await fetchPublicWithSafeRedirects(input.url);
  if (blockedUrl) {
    return {
      ok: false,
      replanReason: `Redirected URL "${blockedUrl}" is not an allowed public HTTP/HTTPS address.`,
      data: null
    };
  }

  if (!res || !res.ok) {
    return {
      ok: false,
      replanReason: `Failed to fetch "${input.url}" (HTTP ${res?.status || 'unknown'}). Choose an alternate source URL.`,
      data: null
    };
  }

  const rawText = await res.text();
  const html = rawText.length > MAX_HTML_BYTES ? rawText.slice(0, MAX_HTML_BYTES) : rawText;
  const $ = cheerio.load(html);
  $('script, style, noscript, nav, footer').remove();

  const targetUrl = finalUrl || input.url;
  const title = $('title').first().text().trim() || targetUrl;
  const text = $('body').text().replace(/\s+/g, ' ').trim();
  const words = text ? text.split(' ') : [];
  const excerpt = text.slice(0, 3500);

  const output = webpageOutputSchema.parse({
    url: targetUrl,
    title,
    excerpt,
    word_count: words.length
  });

  return { ok: true, replanReason: null, data: output };
}

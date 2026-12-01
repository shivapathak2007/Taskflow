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

function isSafePublicUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return false;
  }
  return true;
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

  const res = await fetch(input.url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaskFlowAgent/1.0)' },
    signal: AbortSignal.timeout(10000)
  });

  if (!res.ok) {
    return {
      ok: false,
      replanReason: `Failed to fetch "${input.url}" (HTTP ${res.status}). Choose an alternate source URL.`,
      data: null
    };
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  $('script, style, noscript, nav, footer').remove();

  const title = $('title').first().text().trim() || input.url;
  const text = $('body').text().replace(/\s+/g, ' ').trim();
  const words = text ? text.split(' ') : [];
  const excerpt = text.slice(0, 3500);

  const output = webpageOutputSchema.parse({
    url: input.url,
    title,
    excerpt,
    word_count: words.length
  });

  return { ok: true, replanReason: null, data: output };
}

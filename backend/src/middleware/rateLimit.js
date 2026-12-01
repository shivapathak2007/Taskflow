/**
 * Lightweight in-memory sliding-window rate limiter with bounded memory cleanup.
 */
export function createRateLimiter({ windowMs, maxRequests, message = 'Too many requests. Please try again shortly.' }) {
  const hits = new Map();

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, recent);
      }
    }
  }, Math.min(windowMs, 60000));
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return (req, res, next) => {
    const key = req.user?.id || req.ip || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ error: message });
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };
}

export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 180,
  message: 'Too many API requests. Please slow down.'
});

export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.'
});

export const aiLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 35,
  message: 'AI request rate limit reached. Please wait a couple of minutes before generating another task.'
});

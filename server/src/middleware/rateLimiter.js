import { AppError } from '../utils/AppError.js';

export function createRateLimiter({ windowMs, max }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;

    for (const [entryKey, entry] of hits) {
      if (now - entry.windowStart >= windowMs) {
        hits.delete(entryKey);
      }
    }

    const entry = hits.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      hits.set(key, { count: 1, windowStart: now });
      return next();
    }

    entry.count += 1;

    if (entry.count > max) {
      throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests, try again later');
    }

    next();
  };
}

export function noRateLimit(req, res, next) {
  next();
}

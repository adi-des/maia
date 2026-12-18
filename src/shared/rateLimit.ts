import type { NextApiRequest, NextApiResponse } from 'next';

// Fixed-window rate limiting kept in memory. That suits Maia's single Render
// instance. Counts reset whenever the app restarts or redeploys.

const MAX_TRACKED_KEYS = 10_000;

/**
 * Counts one request for `key`. Returns 0 if it is within the limit,
 * otherwise the number of seconds until the window resets.
 */
export type RateLimiter = (key: string) => number;

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();

  return (key) => {
    const now = Date.now();
    const current = windows.get(key);
    if (current && now < current.resetAt) {
      current.count += 1;
      return current.count > limit ? Math.ceil((current.resetAt - now) / 1000) : 0;
    }

    // Delete before setting so the Map stays ordered by window start.
    windows.delete(key);
    windows.set(key, { count: 1, resetAt: now + windowMs });

    // Keep memory bounded: drop the oldest windows first.
    while (windows.size > MAX_TRACKED_KEYS) {
      const oldest = windows.keys().next().value;
      if (oldest === undefined) break;
      windows.delete(oldest);
    }
    return 0;
  };
}

export function clientIp(req: NextApiRequest): string {
  // On Render every public request comes through Cloudflare, which sets
  // CF-Connecting-IP to the caller's address and refuses requests that bring
  // their own. X-Forwarded-For isn't safe to use: callers can add to it.
  const header = req.headers['cf-connecting-ip'];
  if (typeof header === 'string' && header) return header;
  return req.socket.remoteAddress ?? 'unknown';
}

export function sendTooManyRequests(res: NextApiResponse, retryAfterSeconds: number): void {
  res.setHeader('Retry-After', String(retryAfterSeconds));
  res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
}

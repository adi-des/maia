import { createHash } from 'node:crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { Collection } from 'mongodb';
import { getDb } from './mongo';

// Rate limits are counted in MongoDB so that every server instance shares the
// same counts. On Vercel each instance has its own memory and instances come
// and go, so counts kept in memory wouldn't hold.
//
// Each limit uses fixed windows (for example, each clock hour). A window's
// count is one document, which MongoDB deletes once the window has ended.

type Counter = { _id: string; count: number; expiresAt: Date };

let countersPromise: Promise<Collection<Counter>> | undefined;

function counters(): Promise<Collection<Counter>> {
  if (!countersPromise) {
    countersPromise = getDb().then(async (db) => {
      const collection = db.collection<Counter>('rate_limits');
      await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }, undefined);
      return collection;
    });
    countersPromise.catch(() => {
      countersPromise = undefined;
    });
  }
  return countersPromise;
}

/**
 * Counts one request for `key`. Resolves to 0 if it is within the limit,
 * otherwise to the number of seconds until the window resets.
 */
export type RateLimiter = (key: string) => Promise<number>;

export function createRateLimiter(name: string, limit: number, windowMs: number): RateLimiter {
  return async (key) => {
    const now = Date.now();
    const windowStart = now - (now % windowMs);
    const resetAt = windowStart + windowMs;
    // Hash the key so visitors' IP addresses aren't stored.
    const keyHash = createHash('sha256').update(key).digest('base64url');
    const filter = { _id: `${name}:${keyHash}:${windowStart}` };
    const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt) } };
    const options = { upsert: true, returnDocument: 'after' } as const;

    const collection = await counters();
    let counter: Counter | null;
    try {
      counter = await collection.findOneAndUpdate(filter, update, options);
    } catch (error) {
      // Two first requests in a window can race to create its count. The one
      // that loses gets a duplicate key error, and trying again finds the count.
      if ((error as { code?: number }).code !== 11000) throw error;
      counter = await collection.findOneAndUpdate(filter, update, options);
    }

    const count = counter?.count ?? 1;
    return count > limit ? Math.ceil((resetAt - now) / 1000) : 0;
  };
}

/**
 * Counts the request against `limiter`. Returns true if it may go ahead.
 * Otherwise it sends the response (429 over the limit, 503 if the count
 * can't be checked) and returns false.
 */
export async function allowRequest(
  res: NextApiResponse,
  limiter: RateLimiter,
  key: string,
): Promise<boolean> {
  let retryAfterSeconds: number;
  try {
    retryAfterSeconds = await limiter(key);
  } catch (error) {
    console.error('Rate limit check failed:', error);
    res.status(503).json({ success: false, error: 'Service unavailable. Please try again later.' });
    return false;
  }
  if (retryAfterSeconds) {
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    return false;
  }
  return true;
}

export function clientIp(req: NextApiRequest): string {
  // Use the header the host's own proxy sets, never X-Forwarded-For: callers
  // can add entries to that.
  const header =
    process.env.RENDER === 'true'
      ? // Render: Cloudflare sits in front and sets this, refusing requests that bring their own.
        req.headers['cf-connecting-ip']
      : // Vercel: its proxy sets this. It's what Vercel's own ipAddress() helper reads.
        req.headers['x-real-ip'];
  if (typeof header === 'string' && header) return header;
  return req.socket.remoteAddress ?? 'unknown';
}

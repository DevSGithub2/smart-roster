// [LIB · pure helper]
// What: Tiny "at most N calls per time window" counters: one shared by everyone, and one kept
//       separately for each visitor (or any other key).
// Why:  CLAUDE.md §10: the AI endpoint needs a simple rate limit, so a public demo can't use up the
//       free Groq quota, and one busy visitor can't block everyone else. They live in the server's
//       memory (per server instance), which is enough for a demo; a busy production app would keep
//       the counts in the database so every server instance shares them.

/** Returns a function that answers "may I make one more call now?" and records the call if yes. */
export function createRateLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
): () => boolean {
  const perKey = createKeyedRateLimiter(limit, windowMs, now);
  return () => perKey("all");
}

// Above this many tracked keys, keys with no call inside the window are dropped, so memory stays
// small however many visitors come.
const PRUNE_ABOVE = 1000;

/**
 * Like createRateLimiter, but counts each key (e.g. a visitor) on its own: one visitor reaching the
 * limit doesn't stop anyone else.
 */
export function createKeyedRateLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
): (key: string) => boolean {
  // For each key, the times of its calls inside the current window.
  const calls = new Map<string, number[]>();
  return (key) => {
    const t = now();
    if (calls.size > PRUNE_ABOVE) {
      for (const [k, times] of calls) if (times.every((at) => t - at >= windowMs)) calls.delete(k);
    }
    const recent = (calls.get(key) ?? []).filter((at) => t - at < windowMs);
    if (recent.length >= limit) {
      calls.set(key, recent);
      return false;
    }
    recent.push(t);
    calls.set(key, recent);
    return true;
  };
}

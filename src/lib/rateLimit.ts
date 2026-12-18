// [LIB · pure helper]
// What: A tiny "at most N calls per time window" counter.
// Why:  CLAUDE.md §10: the AI endpoint needs a simple rate limit, so a public demo can't use up the
//       free Groq quota. It lives in the server's memory (per server instance), which is enough for
//       a demo; a busy production app would keep the count in the database instead.

/** Returns a function that answers "may I make one more call now?" and records the call if yes. */
export function createRateLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
): () => boolean {
  // The times of the calls made inside the current window.
  let calls: number[] = [];
  return () => {
    const t = now();
    calls = calls.filter((at) => t - at < windowMs);
    if (calls.length >= limit) return false;
    calls.push(t);
    return true;
  };
}

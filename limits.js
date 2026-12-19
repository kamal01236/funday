// Limits on how often one address may create rooms, join and act, so a public server can't be flooded.
// Counts are per fixed window, kept in memory only: a restart forgets them, which is harmless.
// A whole office may share one address, so limits stay well above what a real team does, but low enough to keep a small Fly.io machine cheap.

export const RULES = {
  create: { max: 10, ms: 3600_000 }, // new rooms an hour
  join: { max: 40, ms: 600_000 }, // joins in 10 minutes
  post: { max: 240, ms: 60_000 }, // all clicks and messages a minute
  upload: { max: 90, ms: 600_000 }, // photos in 10 minutes
  look: { max: 3000, ms: 60_000 }, // photos opened a minute: 30 people each opening 30
  watch: { max: 240, ms: 60_000 }, // live-update connections and polls a minute
};
export const MAX_ROOMS = 500; // across the whole server

const counts = new Map(); // `${rule}|${address}` -> { n, until }

/** True if this address may do this now; counts the attempt. */
export function allow(rule, address, now = Date.now()) {
  const { max, ms } = RULES[rule], key = `${rule}|${address}`;
  let c = counts.get(key);
  if (!c || now >= c.until) counts.set(key, (c = { n: 0, until: now + ms }));
  return ++c.n <= max;
}

/** Drops finished windows, so the map doesn't grow forever. */
export function forget(now = Date.now()) { for (const [k, c] of counts) if (now >= c.until) counts.delete(k); }

/**
 * Get visitor IP address on Fly.io.
 */
export function addressOf(req, trustProxy) {
  // Fly.io supplies the original client IP.
  const flyIp = req.headers['fly-client-ip'];

  if (flyIp) {
    return String(flyIp).trim();
  }

  // Fallback for other trusted reverse proxies.
  if (trustProxy) {
    const forwarded = String(
      req.headers['x-forwarded-for'] || ''
    )
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (forwarded.length) {
      return forwarded[forwarded.length - 1]; // the entry our proxy added; earlier ones the visitor can fake
    }
  }

  return req.socket.remoteAddress || '';
}

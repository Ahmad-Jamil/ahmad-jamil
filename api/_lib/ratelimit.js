// Rate limiting. Uses Upstash Redis when configured (shared across serverless
// instances); otherwise falls back to an in-memory, per-instance limiter
// (best effort only – configure Upstash for real protection).
let upstash = null;
const limiters = {};
const memory = new Map();

function getUpstash() {
  if (upstash !== null) return upstash;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const { Ratelimit } = require("@upstash/ratelimit");
    const { Redis } = require("@upstash/redis");
    upstash = { Ratelimit, redis: Redis.fromEnv() };
  } else {
    upstash = false;
  }
  return upstash;
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return req.headers["x-real-ip"] || req.socket?.remoteAddress || "unknown";
}

/**
 * @param {string} name   bucket name, e.g. "login"
 * @param {number} max    allowed hits per window
 * @param {number} windowSec
 * @returns {Promise<{ok:boolean, retryAfter:number}>}
 */
async function rateLimit(req, name, max, windowSec) {
  const key = `${name}:${clientIp(req)}`;
  const up = getUpstash();

  if (up) {
    const id = `${name}:${max}:${windowSec}`;
    limiters[id] ||= new up.Ratelimit({
      redis: up.redis,
      limiter: up.Ratelimit.fixedWindow(max, `${windowSec} s`),
      prefix: "portfolio",
    });
    const r = await limiters[id].limit(key);
    return { ok: r.success, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
  }

  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.reset <= now) {
    memory.set(key, { count: 1, reset: now + windowSec * 1000 });
    if (memory.size > 5000) for (const [k, v] of memory) if (v.reset <= now) memory.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  entry.count += 1;
  return { ok: entry.count <= max, retryAfter: Math.ceil((entry.reset - now) / 1000) };
}

module.exports = { rateLimit, clientIp };

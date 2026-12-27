const crypto = require("crypto");
const connectDB = require("./db");
const { isAdmin } = require("./auth");

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function allowedOrigins(req) {
  const list = [];
  if (req.headers.host) list.push(`https://${req.headers.host}`, `http://${req.headers.host}`);
  if (process.env.ALLOWED_ORIGIN) list.push(...process.env.ALLOWED_ORIGIN.split(",").map((s) => s.trim()));
  return list;
}

function json(res, status, body) {
  res.status(status).json(body);
}

function parseBody(req) {
  const b = req.body;
  if (b == null || b === "") return {};
  if (typeof b === "string") {
    try {
      return JSON.parse(b);
    } catch {
      throw new HttpError(400, "Invalid JSON body");
    }
  }
  return b;
}

/** Validate with a zod schema; throws 400 with field messages. */
function validate(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw new HttpError(400, "Validation failed", { details });
  }
  return r.data;
}

/**
 * Build a Vercel handler.
 * routes: { GET: { handler, auth?: boolean, cache?: boolean }, POST: {...}, ... }
 * handler(req, res, { body, query }) → returns { status?, body } or sends itself.
 */
function route(routes) {
  const methods = Object.keys(routes);

  return async function handler(req, res) {
    const requestId = crypto.randomBytes(6).toString("hex");
    const origin = req.headers.origin;
    const originOk = !origin || allowedOrigins(req).includes(origin);

    // CORS: only echo back origins we trust. Same-origin requests need no headers.
    if (origin && originOk) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", [...methods, "OPTIONS"].join(", "));
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }

    if (req.method === "OPTIONS") return res.status(originOk ? 204 : 403).end();

    const def = routes[req.method];
    if (!def) {
      res.setHeader("Allow", methods.join(", "));
      return json(res, 405, { error: "Method not allowed" });
    }

    // Block cross-site state-changing requests (cookie is also SameSite=Strict).
    if (req.method !== "GET" && !originOk) return json(res, 403, { error: "Forbidden origin" });

    try {
      if (def.auth && !isAdmin(req)) {
        res.setHeader("Cache-Control", "no-store");
        return json(res, 401, { error: "Unauthorized" });
      }

      const query = req.query || {};
      if (def.needsDb !== false) await connectDB();

      const body = req.method === "GET" || req.method === "DELETE" ? {} : parseBody(req);
      const result = await def.handler(req, res, { body, query });

      if (res.writableEnded) return;
      if (def.cache && !query.fresh) {
        res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
      } else {
        res.setHeader("Cache-Control", "no-store");
      }
      return json(res, result?.status || 200, result?.body ?? {});
    } catch (err) {
      res.setHeader("Cache-Control", "no-store");
      if (err instanceof HttpError) {
        return json(res, err.status, { error: err.message, ...(err.extra || {}) });
      }
      // Log full detail server-side only (visible in Vercel function logs).
      console.error(`[${requestId}] ${req.method} ${req.url}`, err);
      // Local dev runner only (scripts/dev-api.js sets this); never set on Vercel.
      const detail = process.env.EXPOSE_ERRORS === "1" ? { detail: err.message } : {};
      return json(res, 500, { error: "Internal server error", requestId, ...detail });
    }
  };
}

module.exports = { route, HttpError, validate, json };

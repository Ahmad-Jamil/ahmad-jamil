const { verifyCredentials, createSession, clearSession, isAdmin } = require("../auth");
const { rateLimit } = require("../ratelimit");
const { HttpError, validate } = require("../http");
const { loginSchema } = require("../schemas");

exports.login = async (req, res, { body }) => {
  const rl = await rateLimit(req, "login", 5, 15 * 60);
  if (!rl.ok) {
    res.setHeader("Retry-After", String(rl.retryAfter));
    throw new HttpError(429, "Too many attempts. Try again later.");
  }
  const { username, password } = validate(loginSchema, body);
  const ok = await verifyCredentials(username, password);
  if (!ok) throw new HttpError(401, "Invalid credentials");
  createSession(res);
  return { body: { ok: true } };
};

exports.logout = async (req, res) => {
  clearSession(res);
  return { body: { ok: true } };
};

exports.session = async (req) => ({ body: { authenticated: isAdmin(req) } });

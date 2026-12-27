const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const COOKIE_NAME = "admin_session";
const SESSION_SECONDS = 2 * 60 * 60; // 2 hours
// Used to burn the same CPU time when the username is wrong.
const DUMMY_HASH = "$2b$12$7OPmXS/r4wkPC2ZPiJLZgeGRDbdXwFg6/4U5jxKa2/CmTzvlhgtNm";

function getSecret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET missing or too short (min 32 chars)");
  return s;
}

function sha(v) {
  return crypto.createHash("sha256").update(String(v)).digest();
}

async function verifyCredentials(username, password) {
  const { ADMIN_USER, ADMIN_PASSWORD_HASH } = process.env;
  if (!ADMIN_USER || !ADMIN_PASSWORD_HASH) throw new Error("ADMIN_USER / ADMIN_PASSWORD_HASH not set");
  const userOk = crypto.timingSafeEqual(sha(username), sha(ADMIN_USER));
  const passOk = await bcrypt.compare(String(password), userOk ? ADMIN_PASSWORD_HASH : DUMMY_HASH);
  return userOk && passOk;
}

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(token, maxAge) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function createSession(res) {
  const token = jwt.sign({ sub: "admin" }, getSecret(), { expiresIn: SESSION_SECONDS });
  res.setHeader("Set-Cookie", sessionCookie(token, SESSION_SECONDS));
}

function clearSession(res) {
  res.setHeader("Set-Cookie", sessionCookie("", 0));
}

function isAdmin(req) {
  try {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (!token) return false;
    return jwt.verify(token, getSecret()).sub === "admin";
  } catch {
    return false;
  }
}

module.exports = { verifyCredentials, createSession, clearSession, isAdmin };

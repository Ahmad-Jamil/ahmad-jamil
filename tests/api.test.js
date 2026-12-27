// Run with: npm test   (node:test + in-memory MongoDB, no external services)
const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "x".repeat(48);
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.RESUME_DOCUMENT_ID;

let mongod;
let auth, messages, projects, references, resume;
let cookie;

function call(handler, method, { body, headers = {}, query = {} } = {}) {
  return new Promise((resolve) => {
    const res = {
      headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(b) { this.body = b; this.writableEnded = true; resolve(this); },
      end() { this.writableEnded = true; resolve(this); },
    };
    handler({ method, body, query, url: "/t", socket: { remoteAddress: headers.ip || "1.1.1.1" },
      headers: { host: "site.test", ...headers } }, res);
  });
}
const asAdmin = () => ({ cookie });

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DBNAME = "test";
  await require("../api/_lib/db")();
  await require("../api/_lib/models/AdminAuthentication").create({
    username: "owner",
    passwordHash: bcrypt.hashSync("correct-horse-battery", 4),
  });
  auth = require("../api/auth");
  messages = require("../api/messages");
  projects = require("../api/projects");
  references = require("../api/references");
  resume = require("../api/resume");
});

test.after(async () => {
  await require("mongoose").disconnect();
  await mongod.stop();
});

test("login: wrong password and unknown user are rejected identically", async () => {
  const a = await call(auth, "POST", { body: { username: "owner", password: "nope" }, headers: { ip: "9.9.9.1" } });
  const b = await call(auth, "POST", { body: { username: "nobody", password: "nope" }, headers: { ip: "9.9.9.2" } });
  assert.equal(a.code, 401);
  assert.deepEqual(a.body, b.body);
});

test("login: operator injection in username/password is rejected", async () => {
  const r = await call(auth, "POST", { body: { username: { $ne: "x" }, password: { $ne: "x" } }, headers: { ip: "9.9.9.5" } });
  assert.equal(r.code, 400);
});

test("login: missing fields -> 400", async () => {
  const r = await call(auth, "POST", { body: {}, headers: { ip: "9.9.9.3" } });
  assert.equal(r.code, 400);
});

test("login: success sets HttpOnly/SameSite cookie", async () => {
  const r = await call(auth, "POST", { body: { username: "owner", password: "correct-horse-battery" }, headers: { ip: "9.9.9.4" } });
  assert.equal(r.code, 200);
  const c = r.headers["Set-Cookie"];
  assert.match(c, /HttpOnly/);
  assert.match(c, /SameSite=Strict/);
  cookie = c.split(";")[0];
  const s = await call(auth, "GET", { headers: asAdmin() });
  assert.deepEqual(s.body, { authenticated: true });
});

test("login: rate limited after 5 attempts", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await call(auth, "POST", { body: { username: "owner", password: "bad" }, headers: { ip: "8.8.8.8" } });
  assert.equal(last.code, 429);
});

test("protected routes return 401 without a session", async () => {
  for (const [h, m] of [[messages, "GET"], [messages, "DELETE"], [projects, "POST"], [references, "POST"], [resume, "POST"]]) {
    const r = await call(h, m, { body: {} });
    assert.equal(r.code, 401, `${m} should be 401`);
  }
});

test("cross-origin writes are blocked even with a cookie", async () => {
  const r = await call(projects, "POST", { body: {}, headers: { ...asAdmin(), origin: "https://evil.test" } });
  assert.equal(r.code, 403);
});

test("contact form: validation, create, honeypot, admin read/delete", async () => {
  assert.equal((await call(messages, "POST", { body: { name: "", message: "" }, headers: { ip: "2.2.2.1" } })).code, 400);
  assert.equal((await call(messages, "POST", { body: { name: "A", message: "x".repeat(2001) }, headers: { ip: "2.2.2.1" } })).code, 400);

  const ok = await call(messages, "POST", { body: { name: "Ann", message: "Hello" }, headers: { ip: "2.2.2.2" } });
  assert.equal(ok.code, 201);
  const bot = await call(messages, "POST", { body: { name: "Bot", message: "spam", website: "http://x" }, headers: { ip: "2.2.2.3" } });
  assert.equal(bot.code, 201); // silently dropped

  const list = await call(messages, "GET", { headers: asAdmin() });
  assert.equal(list.code, 200);
  assert.equal(list.body.length, 1);
  assert.match(list.body[0].datetime, /^\d{4}-\d{2}-\d{2} /); // server-set

  const del = await call(messages, "DELETE", { headers: asAdmin(), query: { id: String(list.body[0]._id) } });
  assert.equal(del.code, 200);
  assert.equal((await call(messages, "DELETE", { headers: asAdmin(), query: { id: "nope" } })).code, 400);
});

test("contact form: rate limited per IP", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await call(messages, "POST", { body: { name: "A", message: "m" }, headers: { ip: "3.3.3.3" } });
  assert.equal(last.code, 429);
});

test("projects: create 201, duplicate 409, update 200, validation 400, public cached GET", async () => {
  const body = { company: "Acme", projects: [{ title: "P1", tags: [" a ", ""], startDate: "2020-01-01", endDate: "2020-02-01" }] };
  const c = await call(projects, "POST", { body, headers: asAdmin() });
  assert.equal(c.code, 201);
  assert.deepEqual(c.body.data.projects[0].tags, ["a"]);
  assert.equal((await call(projects, "POST", { body, headers: asAdmin() })).code, 409);
  assert.equal((await call(projects, "POST", { body: { company: "Acme", projects: [{ title: " " }] }, headers: asAdmin() })).code, 400);

  const u = await call(projects, "POST", { body: { ...body, _id: String(c.body.data._id), company: "Acme 2" }, headers: asAdmin() });
  assert.equal(u.code, 200);

  const pub = await call(projects, "GET");
  assert.equal(pub.code, 200);
  assert.match(pub.headers["Cache-Control"], /s-maxage/);
  const fresh = await call(projects, "GET", { query: { fresh: "1" } });
  assert.equal(fresh.headers["Cache-Control"], "no-store");
});

test("references: create/update/validate", async () => {
  const b = { company: "C", Manager: "M", reference: "Great", skills: ["x"], keyPoints: [] };
  const c = await call(references, "POST", { body: b, headers: asAdmin() });
  assert.equal(c.code, 201);
  const u = await call(references, "POST", { body: { ...b, _id: String(c.body.data._id), reference: "Better" }, headers: asAdmin() });
  assert.equal(u.code, 200);
  assert.equal((await call(references, "POST", { body: { company: "C" }, headers: asAdmin() })).code, 400);
  assert.equal((await call(references, "GET")).body.length, 1);
});

test("resume: save, fetch, invalid resumeId -> 400, unknown fields stripped", async () => {
  const b = { email: "a@b.c", aboutMe: "hi", skills: [{ category: "Lang", skills: ["JS"] }], evil: { $set: 1 } };
  const c = await call(resume, "POST", { body: b, headers: asAdmin() });
  assert.equal(c.code, 201);
  assert.equal(c.body.data.evil, undefined);
  const g = await call(resume, "GET");
  assert.equal(g.body.email, "a@b.c");
  assert.equal((await call(resume, "GET", { query: { resumeId: "bad" } })).code, 400);
});

test("errors never leak internals", async () => {
  const orig = console.error; console.error = () => {};
  const saved = process.env.MONGODB_URI;
  // Force a failure inside the handler by passing an id of the right shape but breaking the DB call
  const Message = require("../api/_lib/models/Messages");
  const find = Message.find; Message.find = () => { throw new Error("mongodb://user:pw@secret-host exploded"); };
  const r = await call(messages, "GET", { headers: asAdmin() });
  Message.find = find; console.error = orig; process.env.MONGODB_URI = saved;
  assert.equal(r.code, 500);
  assert.ok(r.body.requestId);
  assert.doesNotMatch(JSON.stringify(r.body), /secret-host|exploded/);
});

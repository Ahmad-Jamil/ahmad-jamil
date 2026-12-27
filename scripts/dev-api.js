// Local API server for development: mounts api/*.js on :3000 (the Vue dev server
// proxies /api here). Not used by Vercel, which serves api/ itself.
// Env: loads .env.local then .env (first value wins; real env vars win over both).
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");

for (const f of [".env.local", ".env"]) {
  const p = path.join(root, f);
  if (fs.existsSync(p)) process.loadEnvFile(p);
}

// The Vue dev server (8080) proxies /api here, so browser requests carry Origin :8080
// while Host is :3000. Trust it unless the env already says otherwise.
if (!process.env.ALLOWED_ORIGIN) process.env.ALLOWED_ORIGIN = "http://localhost:8080,http://127.0.0.1:8080";

if (!process.env.VERCEL) process.env.EXPOSE_ERRORS = "1"; // show real error text in 500 responses locally

const express = require("express");
const app = express();
app.use(express.json());

app.all("/api/:name", (req, res, next) => {
  const file = path.join(root, "api", `${req.params.name}.js`);
  if (!/^[\w-]+$/.test(req.params.name) || !fs.existsSync(file)) {
    return res.status(404).json({ error: "Not found" });
  }
  Promise.resolve(require(file)(req, res)).catch(next);
});

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const port = process.env.API_PORT || 3000;
app.listen(port, () => console.log(`API on http://localhost:${port}`));

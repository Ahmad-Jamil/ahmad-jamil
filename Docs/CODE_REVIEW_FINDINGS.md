# Portfolio Code Review – Findings & Recommended Improvements

Reviewed: 2026-12-27 · Branch `master` · Stack: Vue 3 (CLI/webpack) + Tailwind, Express (local) + Vercel serverless `api/`, MongoDB via Mongoose.

Scope: static read-through of `server.js`, `api/**`, `src/**`, config files and git history. Nothing was executed or changed. Dependency audit (`npm audit`) was not run because `node_modules` is not installed.

---

## Summary

The front end is clean and consistent. The back end is where the risk is. **The admin "login" does not protect anything**: the server never issues a token, so every write endpoint is open to the internet. On top of that, the database connection string is committed to git. Fix section 1 before anything else.

| # | Severity | Finding |
|---|----------|---------|
| 1.1 | 🔴 Critical | `.env` (MongoDB URI) is tracked in git, and is in history |
| 1.2 | 🔴 Critical | Write endpoints have no authentication |
| 1.3 | 🔴 Critical | Admin credentials are stored in plaintext in the repo |
| 1.4 | 🔴 High | Message list (`GET /api/messages`) is public |
| 1.5 | 🟠 High | Mass-assignment / unvalidated bodies on POST |
| 1.6 | 🟠 Medium | No rate limiting or spam protection on contact form / login |
| 2.x | 🟠 Medium | Duplicated logic between `server.js` and `api/*.js`, divergent behaviour |
| 3.x | 🟡 Medium | Routing/deploy config, DB connection, error leakage |
| 4.x | 🟡 Low | Front-end duplication, unused deps, bundle size, SEO/a11y |

---

## 1. Security (fix first)

### 1.1 `.env` is committed — credential leak  🔴
- `.env` is listed by `git ls-files`, and `.gitignore` only ignores `.env.local` / `.env.*.local`, **not `.env`**.
- It was added in commit `058f0db` ("aj-12: move messages to be saved in mongoDB"), so the `MONGODB_URI` is in history even if the file is removed now.
- **Fix**
  1. Rotate the MongoDB Atlas database user password **now** (treat the current one as compromised, especially if the repo is or was ever public).
  2. `git rm --cached .env`, add `.env` to `.gitignore`, commit a `.env.example` with placeholder values.
  3. Optionally purge history (`git filter-repo --path .env --invert-paths`) and force-push; rotation matters more than purging.
  4. In Atlas, restrict Network Access and give the app user least privilege (readWrite on the `portfolio` DB only).

### 1.2 Authentication is cosmetic — all writes are public  🔴
- `POST /api/auth` returns the string `"Welcome Back"`. No session, JWT or cookie is issued.
- The admin pages only set `sessionStorage['portfolio_admin_authed'] = 'true'` (`AdminProjects.vue:260`, `AdminReferences.vue:214`, `AdminResume.vue:383`). Anyone can set that in dev-tools, or skip the UI entirely.
- `POST /api/resume`, `/api/projects`, `/api/references` (and `/api/messages`) do **no auth check**. Anyone can `curl -X POST` and overwrite or deface the resume, projects and references.
- `ReadMessagesComponent.vue` keeps auth only in an in-memory ref, and again the API behind it is open (see 1.4).
- **Fix**
  - Server-side auth on every mutating route and on `GET /api/messages`. Simplest robust option for a single-owner site: on successful login issue a signed, short-lived JWT (or an `HttpOnly; Secure; SameSite=Strict` cookie) and verify it in a shared middleware/helper.
  - Front end: store nothing sensitive in `sessionStorage`; send the token/cookie with write requests; handle 401 by returning to the login form.
  - Add a router guard (`beforeEach`) for `/admin/*` and `/messages` instead of repeating the login block in four components.

### 1.3 Plaintext credentials in the repo  🔴
- `api/data/authentication.json` is committed with a plaintext username and password and compared with `===` (not constant-time).
- The username is also visible in git, and the same file is deployed with the serverless bundle.
- **Fix**: move credentials to environment variables (`ADMIN_USER`, `ADMIN_PASSWORD_HASH`), store a bcrypt/argon2 hash, compare with `bcrypt.compare` / `crypto.timingSafeEqual`, delete the JSON file, and **change the password** (it is in git history).

### 1.4 Visitor messages are readable by anyone  🔴
- `GET /api/messages` returns every contact message (names, free text, possibly personal data) with no auth, in both `server.js:52` and `api/messages.js`.
- **Fix**: require the auth from 1.2. Contact-form `POST` can stay public.

### 1.5 Unvalidated request bodies  🟠
- `server.js:44` `Message.create(req.body)`, `server.js:107` `Resume.create(req.body)` and `$set: { ...req.body, _id: undefined }` pass the raw body to Mongoose. Mongoose strict mode drops unknown fields, but `skills` is an array of `type: Object` (free-form), and there are no length limits, type checks or sanitisation.
- The local `server.js` is **less** validated than the serverless versions (e.g. no `normalizeProjects`, no `runValidators`, no title checks), so behaviour differs between dev and prod.
- `Message` schema has no `required`, `maxlength` or `trim`; `datetime` is a client-supplied string (client can forge it).
- **Fix**: validate with a schema library (`zod`/`joi`/`express-validator`), cap lengths (e.g. name ≤ 100, message ≤ 2000), set `datetime` server-side (`timestamps: true`), add `runValidators: true` on every update. Reject `$`-prefixed keys (`express-mongo-sanitize`) as a baseline.

### 1.6 No abuse protection  🟠
- Contact form and `/api/auth` have no rate limiting, CAPTCHA or honeypot: spam can fill the database, and the login can be brute-forced.
- **Fix**: `express-rate-limit` (or Vercel/Upstash rate limiting) on `/api/auth` and `POST /api/messages`, a honeypot field or Turnstile/hCaptcha, and a short lockout on repeated login failures.

### 1.7 CORS and headers  🟠
- `app.use(cors())` and `Access-Control-Allow-Origin: *` on every function. Acceptable for public GETs, but wrong for authenticated endpoints.
- No security headers.
- **Fix**: restrict origins to the real site(s) (and `http://localhost:8080` in dev); add `helmet` locally and `headers` in `vercel.json` (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

### 1.8 Error and debug leakage  🟠
- `api/auth.js:31-34` returns `debug: Looking for file at: <path>` (server filesystem path) to the client; most handlers return `err.message` straight to the client (`error: err.message`), which can expose DB host names/internals.
- `api/test.js` is a public diagnostics endpoint that exposes `process.cwd()`.
- **Fix**: log details server-side, return generic messages (+ a request id); delete `api/test.js` (or gate behind auth) before production.

---

## 2. Back-end structure & correctness

### 2.1 Logic is duplicated in two places
`server.js` (Express) and `api/*.js` (Vercel functions) re-implement the same routes with slightly different validation (see 1.5). Bug fixes have to be made twice and already diverge.
- **Fix**: extract handlers into a shared layer (`api/_lib/handlers/*.js` or controllers + services) and make `server.js` and the Vercel functions thin adapters. Alternatively run the Express app on Vercel as a single function and drop the duplicate files. Put the "resume picker" (`hasNonEmptySkills`, duplicated verbatim in `server.js` and `api/resume.js`) in one module.

### 2.2 MongoDB connection handling for serverless
`connectDB()` only checks `readyState === 1`. Concurrent cold-start requests can each call `mongoose.connect`, and a connection that is "connecting" (state 2) triggers another connect.
- **Fix**: cache the connection *promise* on `global` (standard Next/Vercel pattern), set `bufferCommands: false`, `serverSelectionTimeoutMS`, and fail clearly if `MONGODB_URI` is missing (`server.js` has no such check; `mongoose.connect(undefined)` throws an obscure error).

### 2.3 Resume selection heuristic is fragile
`GET /api/resume` fetches **all** resume documents (`find()`), sorts, then picks the first with non-empty skills, else the newest. It loads the entire collection on every page view and silently serves a different document if the newest has no skills.
- **Fix**: use a single canonical document (fixed `_id` via `RESUME_DOCUMENT_ID`, or `findOne().sort({_id:-1})`) and `.lean()`. Add a `lean()` to all read queries.
- `?resumeId=` is also user-controlled and not validated as an ObjectId; an invalid value throws a `CastError` and returns a 500. Validate with `mongoose.isValidObjectId`.

### 2.4 Status codes and responses
- Updates return `201 Created` even for updates (`server.js:109,153,205`). Use `200` for update, `201` for create; consider `PUT`/`PATCH /:id` instead of POST-with-optional-`_id`.
- `/api/auth` returns a bare JSON string on success but an object on failure — inconsistent contract.
- Resume POST in `api/resume.js` responds `{ resume: "Resume saved..." }` while `server.js` responds `{ message: ... }`. The front end happens not to depend on it, but it is a dev/prod mismatch.
- `server.js:101` `{ $set: { ...req.body, _id: undefined } }` — spreads `_id: undefined` into `$set`; better to destructure `_id` out.
- Projects: `server.js` upserts by `company` name when no `_id` is sent, so a typo silently creates a duplicate company; no delete endpoint exists for any resource.

### 2.5 Bad module hygiene
- `package.json` lists Node built-ins `fs` and `path` as dependencies (`"fs": "^0.0.1-security"`, `"path": "^0.12.7"`). Remove them: `fs` is a placeholder package and `path` shadows the built-in with an old userland copy.
- `body-parser` is redundant with `express.json()` (Express 4.16+).
- `require("dotenv").config()` is repeated in every file; load once at entry.
- `dotenv` is in `dependencies` but `mongoose ^9`, `express ^4` and `dotenv ^17` are very new majors: confirm Node version requirements (add `"engines"` to `package.json`, and match Vercel's Node version).
- `api/messages-kv.js.example` and `test_db.js` (writes a real "Testing insert" document into production `portfolio.messages` when run) are leftover. Delete or move to `scripts/` with a safety check.

---

## 3. Build, routing & deployment

### 3.1 Router base path breaks on GitHub Pages
`vue.config.js` sets `publicPath: '/ahmad-jamil/'` for non-Vercel builds, but `createWebHistory()` has no base (`router/index.js`). Deep links (`/ahmad-jamil/projects`) will not match routes, and Pages has no SPA fallback, so a refresh gives a 404.
- **Fix**: `createWebHistory(process.env.BASE_URL)`; for Pages either add a `404.html` redirect or switch to `createWebHashHistory`. If Vercel is the real host, **remove the `gh-pages` deploy script and the Pages publicPath logic** to avoid two divergent deployment paths.

### 3.2 `vercel.json` rewrites
- `"/api/(.*)" → "/api/$1"` is a no-op rewrite (Vercel already serves `api/`).
- `"/(.*)" → "/"` also catches static assets that don't exist and any missing `api` route may be shadowed. Use `"/((?!api/).*)" → "/index.html"` and keep only what is needed.
- `"installCommand": "npm ci"` is fine; add `"functions"` config for `maxDuration`/`includeFiles` if `authentication.json` stays (it won't after 1.3).

### 3.3 API base-URL detection is brittle
`src/config/api.js` hard-codes hostname sniffing (`localhost`, `vercel.app`). A custom domain on Vercel falls into the last branch and needs `VUE_APP_API_URL`, otherwise API calls hit relative `''` and may still work — but only by accident. Also, local dev points at `http://localhost:3000` while `vue-cli-service serve` runs on 8080 with no proxy.
- **Fix**: use `process.env.VUE_APP_API_URL || ''` everywhere and configure `devServer.proxy` in `vue.config.js` for `/api` → `http://localhost:3000`. No hostname sniffing; no CORS needed in dev.

### 3.4 No CI / tests
No test files, no CI workflow, and `npm run lint` is not enforced. 
- **Fix**: add a GitHub Action running `npm ci && npm run lint && npm run build`; add a handful of API tests (supertest + `mongodb-memory-server`) for validation/auth paths, and a Vue Test Utils smoke test for the contact form.

---

## 4. Front-end quality

### 4.1 Duplicated admin login & CRUD code
The same login form, credential state, auth call and `ADMIN_SESSION_KEY` handling are copy-pasted into `AdminProjects.vue`, `AdminReferences.vue`, `AdminResume.vue` and (differently) `ReadMessagesComponent.vue`. Admin components are 290–465 lines each.
- **Fix**: extract `useAdminAuth()` composable + `<AdminLogin>` component + a router guard; split the large admin forms into smaller components. Add a shared `useApi()` wrapper that handles base URL, JSON parsing, `res.ok` checks and auth headers (currently every call hand-rolls `fetch` and error text).

### 4.2 Unused / heavy dependencies
- `src` imports only `jspdf` + `jspdf-autotable` (in `resumePDFGenerator.js`, **not imported anywhere**) and `pdf-lib` (`resumePDFGeneratorODFLib.js`, the one actually used). Unused: `jspdf`, `jspdf-autotable`, `html2canvas`, `html2pdf.js`, `@pdf-lib/fontkit`, `axios` (all `fetch`), `tailwindcss` is a runtime dep but only needed at build time.
- Remove `src/js/resumePDFGenerator.js` and the unused packages; this should cut install size and potentially a lot of bundle weight.
- **Fix**: move build-only tools (`tailwindcss`, `gh-pages`) to `devDependencies`; lazy-load the PDF generator with a dynamic `import()` in `ResumeComponent.vue` so `pdf-lib` is not in the main bundle.

### 4.3 Route-level code splitting
All 9 route components are statically imported, so admin screens and heavy code ship to every visitor. Use `() => import(...)` per route (admin routes especially). Also clean the typo path `'../components//ReferencesComponent.vue'`.

### 4.4 Images and assets
- `ajIcon.png` is **2 MB** (twice: `public/` and `src/assets/images/personal/`), used as favicon. Resize to 32/180/512 px and compress (a few KB), convert the profile photo to WebP/AVIF with `width/height` and `loading="lazy"`. Remove the duplicate copy.
- Check that the Inter font is actually loaded (tailwind lists it but `public/index.html` has no font link); otherwise it silently falls back to system fonts.

### 4.5 SEO, accessibility, metadata
- `public/index.html`: `<html lang="">` is empty (set `en`), title is just "Ahmad - Jamil", no meta description, Open Graph/Twitter tags, canonical URL or `theme-color`. For a portfolio these matter for sharing and recruiters' link previews.
- A client-rendered SPA gives crawlers little. Consider prerendering (`prerender-spa-plugin`/`vite-ssg` after migrating) or at least populate per-route titles via router `meta`.
- Form: contact inputs should have `required`, `maxlength`, `autocomplete`, disabled/“sending…” state to prevent double submit, and `aria-live` on success/error messages. Success is shown after clearing, with no client validation (empty message can be posted).
- Add a catch-all route (`/:pathMatch(.*)*`) with a 404 page; currently unknown URLs render a blank layout.

### 4.6 Error handling & UX
- `error.message === 'Failed to fetch'` string matching in `ContactComponent.vue` is browser-specific; check `error instanceof TypeError` only.
- PDF generation in the unused generator calls `exp.summary.length` with no null checks — a missing field would crash (not an issue for the active `ODFLib` version but worth confirming there).
- Public pages (`Projects`, `Resume`, `References`) should show loading and empty/error states rather than failing silently.

### 4.7 Tooling
- ESLint 7 and `@vue/cli` 5 are in maintenance mode. Vue CLI/webpack is effectively end-of-life; migrating to **Vite** would give faster builds and simpler env handling (`import.meta.env`). Lower priority than the items above.
- `jsconfig.json`/`babel.config.js` fine. Add Prettier + `.editorconfig` for consistency, and fill in `README.md` (it still documents the generic Vue CLI template and omits env vars `MONGODB_DBNAME`, `VUE_APP_API_URL`).
- The `.gitignore` ignores `/Docs`, so this report will not be committed. Remove that line if you want docs versioned.

---

## 5. Suggested order of work

1. **Today:** rotate the MongoDB password; untrack `.env`; change admin password; delete `api/test.js`.
2. **Auth:** env-based hashed credentials + signed token/cookie; protect POST routes and `GET /api/messages`; router guard.
3. **Validation + rate limiting** on contact and login; server-set timestamps; restricted CORS + security headers.
4. **Refactor** shared handlers so `server.js` and `api/` stop diverging; cached DB connection; `.lean()` + canonical resume doc.
5. **Cleanup:** remove unused deps/files, compress images, lazy-load routes and PDF lib, fix router base / `vercel.json`, drop dual deployment.
6. **Quality:** CI (lint + build), a few API tests, SEO/a11y metadata, 404 page, README refresh; consider Vite migration.

## 6. What is already good
- Consistent design system (Tailwind tokens in `tailwind.config.js`, reusable `ui-*` classes).
- Clear separation of models; sensible Projects schema with date validation and `timestamps`.
- Serverless handlers check for missing `MONGODB_URI` and handle `OPTIONS`/method restrictions.
- Mongoose model reuse guard (`mongoose.models.X || mongoose.model(...)`) is correct for serverless.
- No `v-html` / `innerHTML` use found in the components, so there is no obvious XSS surface in rendering user-supplied messages.

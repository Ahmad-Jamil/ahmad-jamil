# Fix Plan – Portfolio (Vercel deployment)

Companion to `CODE_REVIEW_FINDINGS.md` (finding numbers like 1.2 refer to it).
Target platform: **Vercel** (static Vue build + serverless functions in `api/`). Consequences of that choice are baked into this plan:

- `server.js` (Express) is **not used in production**. It becomes dev-only, then is removed in favour of `vercel dev`, so there is one code path.
- Secrets live in **Vercel Environment Variables**, never in the repo.
- Functions are stateless: sessions must be a signed token/cookie, DB connection must be cached across warm invocations, and rate limiting needs an external store.
- Files in `api/` starting with `_` (e.g. `api/_lib/`) are **not** deployed as routes, so shared code goes there. This also keeps the function count low (Hobby plan limit is 12).
- GitHub Pages deployment is dropped (it can't run the API).

Work is split into phases. Each phase is shippable on its own; do them in order. Estimated effort is for one person.

---

## Phase 0 – Stop the bleeding (same day, ~1 hour)

| Step | Action | Fixes |
|------|--------|-------|
| 0.1 | In MongoDB Atlas: **change the DB user's password**, create a new user with `readWrite` on the `portfolio` DB only, remove the old user. Restrict Network Access (Vercel has no fixed IPs on Hobby, so use `0.0.0.0/0` **only** with the strong unique password, or use Vercel's Atlas integration). | 1.1 |
| 0.2 | Update `MONGODB_URI` in Vercel → Project → Settings → Environment Variables (Production + Preview). Redeploy. | 1.1 |
| 0.3 | `git rm --cached .env`; add `.env` and `.env*.local` to `.gitignore`; commit `.env.example` (`MONGODB_URI=`, `MONGODB_DBNAME=portfolio`, `ADMIN_USER=`, `ADMIN_PASSWORD_HASH=`, `JWT_SECRET=`, `ALLOWED_ORIGIN=`). | 1.1 |
| 0.4 | Delete `api/test.js`. | 1.8 |
| 0.5 | Remove the `debug:` field from `api/auth.js` responses. | 1.8 |
| 0.6 | Decide on history purge: if the repo is/was public, run `git filter-repo --path .env --invert-paths` (+ also `--path api/data/authentication.json`) and force-push; coordinate since it rewrites history. Rotation (0.1) is what actually protects you. | 1.1, 1.3 |

**Done when:** old DB password no longer works; `git ls-files | grep .env` returns only `.env.example`; app still loads data in production.

---

## Phase 1 – Real authentication (~½ day)

Goal: no write endpoint and no message read works without a valid admin session.

### 1.1 New env vars (Vercel dashboard)
- `ADMIN_USER` – username.
- `ADMIN_PASSWORD_HASH` – bcrypt hash. Generate locally: `node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 12))" 'NewStrongPassword'`. Use a **new** password (old one is in git history). Remember to escape `$` if pasting into a shell.
- `JWT_SECRET` – 32+ random bytes (`openssl rand -base64 48`).

### 1.2 Shared helpers in `api/_lib/`
Create (new files, not routes):
- `api/_lib/db.js` – cached connection (see Phase 3).
- `api/_lib/http.js` – `cors(req,res)`, `json(res,status,body)`, `parseBody(req)`, `methodGuard(req,res,[...])`. Replaces the CORS/OPTIONS/method boilerplate copy-pasted in every function.
- `api/_lib/auth.js` – `signSession()`, `requireAdmin(req,res)` (returns false and sends 401 if invalid).

Dependencies: `npm i bcryptjs jsonwebtoken cookie` (pure JS, work on Vercel without native builds).

### 1.3 Auth endpoints
Rewrite `api/auth.js` as a single function handling:
- `POST /api/auth` `{username,password}` → validate input; compare username and `bcrypt.compare` against env values (always run the compare to avoid timing leaks); on success set cookie:
  `Set-Cookie: admin_session=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=7200` (JWT: `{sub:'admin'}`, 2h expiry). Respond `200 { ok: true }`.
- `DELETE /api/auth` → clears cookie (logout).
- `GET /api/auth` → `200 { authenticated: true|false }` (used by router guard on page load; replaces `sessionStorage` flag).
- Failed login: generic `401 { message: 'Invalid credentials' }`.

Same-origin cookies on Vercel mean no token handling in JS and no CORS credentials issue. Because the site and API share a domain, CORS can be tightened (Phase 2).

### 1.4 Protect routes
In each handler call `if (!requireAdmin(req,res)) return;`:
- `POST` on `/api/resume`, `/api/projects`, `/api/references`
- `GET` on `/api/messages`
- (later) any new `DELETE`/`PUT`

Leave public: `GET` resume/projects/references, `POST /api/messages` (contact form).

### 1.5 Front end
- Create `src/composables/useAdminAuth.js` (`login`, `logout`, `checkSession`, reactive `isAuthenticated`) and `src/components/AdminLogin.vue` (the form currently duplicated 4×).
- Add a router `beforeEach` guard for routes with `meta: { requiresAuth: true }` (`/messages`, `/admin/*`): call `checkSession()`, otherwise render the login component/redirect to `/login`.
- Delete the per-component credentials state, `ADMIN_SESSION_KEY`, and `sessionStorage` use in `AdminProjects`, `AdminReferences`, `AdminResume`, `ReadMessagesComponent`.
- All fetches to protected routes use `credentials: 'same-origin'` (default) and handle `401` by sending the user to login.
- Delete `api/data/authentication.json`.

### 1.6 Verification
- `curl -X POST https://<site>/api/projects -d '{...}'` → `401`.
- `curl https://<site>/api/messages` → `401`.
- Login via UI → admin pages work; wrong password → 401; after 2h or logout → 401.

---

## Phase 2 – Input validation, abuse protection, headers (~½ day)

### 2.1 Validation (finding 1.5)
- Add `zod` (`npm i zod`). Define schemas in `api/_lib/schemas.js`: `messageSchema` (name 1–100, message 1–2000, trimmed), `projectsSchema`, `referenceSchema`, `resumeSchema` (explicit shapes for experiences/education/languages/certificates; `skills` as `{category: string, items: string[]}` or whatever the admin form actually produces – inspect one real document first).
- Handlers: `const parsed = schema.safeParse(body)`; `400` with field errors on failure; pass **only** `parsed.data` to Mongoose (no `...req.body`).
- Validate `_id` with `mongoose.isValidObjectId`, `resumeId` query param likewise → 400 instead of 500.
- Strip `$`/`.` keys (small helper, or `mongo-sanitize`).
- Messages: server sets `datetime` (use `timestamps: true` on the schema; keep returning a `datetime` field for the existing admin view or update `ReadMessagesComponent` to use `createdAt`). Add `required`, `trim`, `maxlength` to schema.
- All updates use `{ new: true, runValidators: true }`.

### 2.2 Rate limiting & spam (findings 1.6)
Vercel functions are stateless, so use an external counter:
- **Option A (recommended):** Upstash Redis via Vercel Marketplace + `@upstash/ratelimit`. Limits: `/api/auth` 5 attempts / 15 min / IP (+ exponential lockout); `POST /api/messages` 5 / hour / IP.
- **Option B:** Vercel WAF rate-limit rules (Firewall tab) – no code, available on plans that include it.
- Add a honeypot field (`website`, hidden) to the contact form; reject server-side if filled. Optionally Cloudflare Turnstile (free) verified server-side with `TURNSTILE_SECRET`.

### 2.3 CORS and headers (findings 1.7)
- Site and API are same-origin on Vercel → **remove** `Access-Control-Allow-Origin: *`; in `cors()` helper only allow `ALLOWED_ORIGIN` (needed for `localhost` dev / preview URLs if desired), no wildcard.
- Add to `vercel.json`:
```json
"headers": [{
  "source": "/(.*)",
  "headers": [
    { "key": "X-Content-Type-Options", "value": "nosniff" },
    { "key": "X-Frame-Options", "value": "DENY" },
    { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
    { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
    { "key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains" },
    { "key": "Content-Security-Policy", "value": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com" }
  ]
}]
```
  (Iconify's `@iconify/vue` fetches icons from those API hosts at runtime – confirm in the browser console and add any fonts host if Inter is loaded externally. Test CSP in `Content-Security-Policy-Report-Only` first.)
- Add `Cache-Control: no-store` on authenticated/POST responses and `s-maxage=60, stale-while-revalidate` on public GETs (projects/resume/references) to cut DB load and cold-start latency.

### 2.4 Error handling (finding 1.8)
- Central `try/catch` helper: log full error with `console.error` (visible in Vercel logs), respond `{ error: 'Internal server error', requestId }`. Never return `err.message` or paths.

**Verification:** oversize / wrong-type payloads → 400; 6th login in 15 min → 429; response headers present (`curl -I`); site still renders (no CSP violations in console).

---

## Phase 3 – Back-end refactor & data layer (~½–1 day)

### 3.1 Single code path (finding 2.1)
- Move all logic into `api/_lib/` (handlers/services). Each `api/*.js` file becomes ~10 lines: guard methods → call shared handler.
- Remove `server.js`, `body-parser`, `cors`, `express`, `fs`, `path` deps, and the `backend` npm script. Local dev: `npm i -D vercel`, run `vercel dev` (runs functions + front end with the same code as prod and loads Vercel env via `vercel env pull .env.local`). Add `"dev:api": "vercel dev"` to scripts and document it.
- Delete `test_db.js`, `api/messages-kv.js.example`. Move the resume-picker logic (`hasNonEmptySkills`) to one place, or remove it per 3.3.

### 3.2 Cached Mongo connection (finding 2.2)
`api/_lib/db.js`:
```js
let cached = global._mongo || (global._mongo = { conn: null, promise: null });
module.exports = async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing');
  if (cached.conn) return cached.conn;
  cached.promise ||= mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DBNAME || 'portfolio',
    bufferCommands: false,
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
  });
  cached.conn = await cached.promise;
  return cached.conn;
};
```
Also: set the Vercel function region close to the Atlas cluster region (`"regions": ["fra1"]` etc. in `vercel.json`) to cut latency.

### 3.3 Resume document selection (finding 2.3)
- Pick one source of truth: `RESUME_DOCUMENT_ID` env var (already supported). Query `findById(...).lean()`; fall back to `findOne().sort({_id:-1}).lean()`. Remove the "scan all docs for non-empty skills" heuristic after confirming the right document is the one set in env.
- Add `.lean()` to every read query.

### 3.4 API contract cleanup (finding 2.4)
- Create → `201`, update → `200`; consistent `{ data }` / `{ error }` envelope including auth.
- Prefer `PUT /api/<resource>?id=...` for updates (or keep POST-with-`_id` but document it). Add `DELETE` for projects/references/messages (admin-only) so content can be removed from the UI.
- Projects: stop upserting by company name when no `_id` (prevents silent duplicates) – create explicitly, 409 on duplicate name.
- Update `src/config/api.js` accordingly.

### 3.5 Dependency hygiene (finding 2.5)
- Remove: `fs`, `path`, `body-parser`, `cors`, `express`, `axios`, `jspdf`, `jspdf-autotable`, `html2canvas`, `html2pdf.js`, `@pdf-lib/fontkit` (only if confirmed unused – `grep` first), `gh-pages`.
- Move `tailwindcss` (+ `postcss`, `autoprefixer` if present) to `devDependencies`.
- Add `"engines": { "node": "20.x" }` (match Vercel project Node setting).
- Delete `src/js/resumePDFGenerator.js` (unused).

**Verification:** `vercel dev` serves everything; `npm run build` succeeds; all CRUD flows work end-to-end; cold-start request logs show one connection.

---

## Phase 4 – Build, routing & deploy config (~2 hours)

| Step | Action | Fixes |
|------|--------|-------|
| 4.1 | `vue.config.js`: `publicPath: '/'` always. Delete `predeploy`/`deploy` scripts and `gh-pages`. | 3.1 |
| 4.2 | Router: `createWebHistory(process.env.BASE_URL)`; fix `'../components//ReferencesComponent.vue'` path; add catch-all 404 route + `NotFound.vue`. | 3.1, 4.5 |
| 4.3 | `vercel.json` rewrites: remove the no-op `/api` rewrite; SPA fallback `{ "source": "/((?!api/|.*\\..*).*)", "destination": "/index.html" }`; add `"regions"`; keep `headers` from 2.3. | 3.2 |
| 4.4 | `src/config/api.js`: `export const API_BASE_URL = process.env.VUE_APP_API_URL || ''` (same-origin by default). No hostname sniffing. Remove `http://localhost:3000` (use `vercel dev` on one port, or add `devServer.proxy` to `vue.config.js` if running `vue-cli-service serve`). | 3.3 |
| 4.5 | Vercel project settings: Node 20, Framework preset "Other"/Vue CLI, enable **Deployment Protection** for Preview deployments (so preview URLs with real DB access aren't public). Use a **separate Atlas database/user for Preview** (`MONGODB_DBNAME=portfolio_preview`) so previews can't touch production data. | 1.1 |

---

## Phase 5 – Front-end quality & performance (~1 day)

### 5.1 Code structure (finding 4.1)
- `src/composables/useApi.js`: wrapper over `fetch` handling base URL, JSON, `res.ok`, 401 redirect, error normalisation. Replace the hand-rolled `fetch` blocks in all components.
- Split the 290–465-line admin components (list view, form, row editor components). Share a generic admin CRUD shell if the three screens are structurally alike.
- Public pages: add loading skeleton, empty state and retry-on-error for Projects, Resume, References.

### 5.2 Performance (findings 4.2–4.4)
- Lazy-load every route: `component: () => import('../components/X.vue')`; admin routes in their own chunk.
- Dynamic `import('../js/resumePDFGeneratorODFLib')` inside the "download PDF" click handler so `pdf-lib` isn't in the initial bundle.
- Images: resize `ajIcon.png` to 32/180/512 px PNG (+ `favicon.ico`), < 20 KB each; delete the duplicate in `src/assets/images/personal/`; convert profile photo to WebP, add explicit `width`/`height`, `loading="lazy"` where below the fold.
- Fonts: either self-host Inter (`@fontsource/inter`, `font-display: swap`) or drop it from the Tailwind stack.
- Measure before/after with Lighthouse and `vue-cli-service build --report` (bundle analyzer).

### 5.3 SEO & accessibility (finding 4.5)
- `public/index.html`: `<html lang="en">`, `<meta name="description">`, Open Graph + Twitter card tags (with an OG image), `theme-color`, canonical URL, proper favicon set.
- Per-route titles via `meta.title` + `router.afterEach`.
- `public/robots.txt` (disallow `/admin/`, `/messages`) and `sitemap.xml`; add `<meta name="robots" content="noindex">` on admin routes.
- Contact form: `required`, `maxlength`, `autocomplete`, `:disabled` while sending, `aria-live="polite"` on result messages, client-side trim/empty check, replace `'Failed to fetch'` string matching with `err instanceof TypeError`.
- Check keyboard focus order and contrast (`app.textMuted` on `app.bg`); add visible focus rings; add `alt` text on all images.
- Optional: prerender the public routes (e.g. `prerender-spa-plugin`, or `vite-ssg` after Phase 7) for better crawler previews.

---

## Phase 6 – Quality gates (~½ day)

1. **CI** – `.github/workflows/ci.yml`: on PR → `npm ci && npm run lint && npm run build`. Vercel already builds previews, so CI mainly enforces lint and tests. Add branch protection on `master` requiring the check.
2. **API tests** – Vitest/Jest + `mongodb-memory-server` against the handler functions (call with mock `req/res`): auth success/failure/lockout, 401 on every protected route, validation 400s, happy-path CRUD.
3. **Front-end tests** – Vue Test Utils + Vitest: contact form (validation, success/error), login component, router guard.
4. **Hygiene** – Prettier + `.editorconfig`, `husky` + `lint-staged` pre-commit (also add `gitleaks`/`secretlint` pre-commit hook so a `.env` can't be committed again), Dependabot (`.github/dependabot.yml`) for npm.
5. **Monitoring** – enable Vercel Analytics/Speed Insights and log drains or at least review Function logs after launch; optional Sentry for front-end + API errors.
6. **README** – rewrite: architecture (Vue + Vercel functions + Atlas), env var table, `vercel dev` workflow, how to generate the admin password hash, how to deploy, how to rotate secrets.

---

## Phase 7 – Optional modernisation (later)

- Migrate Vue CLI/webpack → **Vite** (Vue CLI is in maintenance mode): faster builds, `import.meta.env`, simpler Vercel preset. Upgrade ESLint 7 → 9 flat config.
- Consider TypeScript for `api/_lib` + shared types for payloads.
- Move admin to a dedicated lazy-loaded area with its own layout; add optional 2FA (TOTP) for the single admin account.
- Add a `Message.read` flag + delete/mark-as-read in the messages screen; email notification on new message (Resend / Vercel-compatible SMTP).

---

## Checklist (tick as you go)

**Phase 0**
- [ ] Atlas password rotated, new least-privilege user
- [ ] `MONGODB_URI` updated in Vercel and redeployed
- [ ] `.env` untracked + ignored, `.env.example` added
- [ ] `api/test.js` deleted, `debug` field removed
- [ ] (if public repo) history purged

**Phase 1**
- [ ] `ADMIN_USER`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` set in Vercel
- [ ] `api/_lib/{http,auth,db}.js` created
- [ ] Cookie-based login/logout/session check works
- [ ] All writes + `GET /api/messages` return 401 when logged out
- [ ] Front-end composable + login component + router guard; duplicated login code deleted
- [ ] `authentication.json` deleted

**Phase 2**
- [ ] zod validation on all POST bodies; ObjectId checks
- [ ] Server-set timestamps; `runValidators` everywhere
- [ ] Rate limits on login and contact; honeypot/Turnstile
- [ ] CORS tightened; security headers + CSP in `vercel.json`
- [ ] Generic error responses with request id

**Phase 3**
- [ ] Logic in `api/_lib`, thin route files; `server.js`, `test_db.js`, `.example` removed
- [ ] Cached DB connection; region set near Atlas
- [ ] Single resume document, `.lean()` reads
- [ ] Consistent status codes/envelope; DELETE endpoints
- [ ] Unused deps removed; `engines` set

**Phase 4**
- [ ] `publicPath: '/'`, GH Pages scripts removed
- [ ] Router base + 404 route; `vercel.json` rewrites fixed
- [ ] `API_BASE_URL` simplified
- [ ] Preview DB separated; Deployment Protection on

**Phase 5**
- [ ] `useApi` wrapper; admin components split
- [ ] Lazy routes + lazy PDF lib; images compressed; fonts sorted
- [ ] Meta/OG/robots/sitemap; per-route titles
- [ ] Form UX/a11y improvements

**Phase 6**
- [ ] CI + branch protection
- [ ] API and component tests
- [ ] Prettier, pre-commit secret scan, Dependabot
- [ ] README rewritten

## Risks & notes
- **Cookie auth + cross-origin:** keep API and site on the same Vercel domain (as now). If a custom frontend domain is ever split from the API, switch to `SameSite=None; Secure` + explicit CORS with credentials.
- **Breaking API changes (Phase 3.4)** require updating the front end in the same deploy; do them in one PR.
- **Data shape of `skills`** in the resume collection is free-form today; inspect real documents before enforcing the zod schema, or the admin editor will start failing saves.
- **Hobby plan limits:** 12 functions, 10 s default timeout – the `_lib` layout keeps well within both.
- Do Phase 0 and Phase 1 before any visual/performance work; everything else is an improvement, those two are the actual exposure.

---

## Implementation status (2026-12-27, branch `aj-18`, uncommitted)

**Done in code:** Phase 0 (code side), 1, 2 (except enforced CSP + Upstash/Turnstile setup), 3, 4 (code side), 5 (except admin component splitting / public-page loading states / font hosting), 6 (CI, tests, Dependabot, README; no Prettier/husky).
Verified: `npm run lint` clean · `npm test` 12/12 · `npm run build` OK · `npm audit --omit=dev` 0 vulnerabilities.

**Still requires you (cannot be done from code):**
1. Rotate the Atlas DB password / create a least-privilege user; update `MONGODB_URI` in Vercel. (Old URI is in git history.)
2. Set `ADMIN_USER`, `ADMIN_PASSWORD_HASH` (`npm run hash-password -- '<new password>'`), `JWT_SECRET` in Vercel (Production + Preview) **before deploying** – the login will not work without them.
3. Add Upstash Redis via Vercel Marketplace (`UPSTASH_REDIS_REST_URL/TOKEN`) for effective rate limiting.
4. Vercel: enable Deployment Protection for Previews; give Preview its own `MONGODB_DBNAME`; set Node 20+.
5. After deploy, check the console for CSP report-only violations, then rename the header to `Content-Security-Policy` in `vercel.json`.
6. Optionally purge `.env` / `authentication.json` from git history (`git filter-repo`).
7. Not done: Vite migration (Phase 7), Prettier/husky, splitting large admin components, hosting Inter font, public-page loading/empty states, OG image.

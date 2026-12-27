# Ahmad Jamil – Portfolio

Vue 3 (Vue CLI) + Tailwind front end, Vercel serverless functions in `api/`, MongoDB Atlas via Mongoose. Deployed on **Vercel**.

## Architecture
```
src/                 Vue app (lazy-loaded routes, composables for api + admin auth)
api/*.js             Vercel functions – thin route definitions (auth, messages, projects, references, resume)
api/_lib/            shared code, NOT deployed as routes: http (route wrapper), auth, schemas (zod),
                     ratelimit, db (cached connection), models/, handlers/
tests/               node:test API tests (in-memory MongoDB)
scripts/             helper scripts (hash-password)
```
- **Auth:** `POST /api/auth` checks `ADMIN_USER` / bcrypt `ADMIN_PASSWORD_HASH` and sets a 2 h `HttpOnly; Secure; SameSite=Strict` JWT cookie. All writes and `GET /api/messages` require it. `GET /api/auth` reports the session, `DELETE /api/auth` logs out.
- **Public:** `GET` resume/projects/references (CDN-cached 30 s; add `?fresh=1` to bypass) and `POST /api/messages` (rate limited, honeypot).

## Environment variables (Vercel → Settings → Environment Variables)
| Name | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string (least-privilege user) |
| `MONGODB_DBNAME` | no | default `portfolio`; use a separate DB for Preview |
| `ADMIN_USER` | yes | admin username |
| `ADMIN_PASSWORD_HASH` | yes | `npm run hash-password -- 'your-password'` (≥ 12 chars) |
| `JWT_SECRET` | yes | `openssl rand -base64 48` |
| `RESUME_DOCUMENT_ID` | no | force which resume doc is served |
| `ALLOWED_ORIGIN` | no | extra CORS origin(s), comma separated |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | recommended | shared rate limiting (Vercel Marketplace → Upstash). Without it the limiter is per-instance, best effort |

Never commit `.env`. See `.env.example`.

## Development
```
npm install
cp .env.example .env.local                  # fill in MONGODB_URI (+ JWT_SECRET, ADMIN_* for login)
npm run dev:api                             # local API on :3000 (no Vercel CLI needed)
npm run serve                               # Vue dev server (proxies /api to :3000)
# optional, closest to production: vercel link && vercel env pull .env.local && npm run dev:vercel
npm run lint
npm test                                    # API tests (downloads an in-memory mongod on first run)
npm run build
```

## Deploying
Push to GitHub; Vercel builds `npm run build` → `dist/` and deploys `api/`. Turn on **Deployment Protection** for Preview deployments and give Preview its own `MONGODB_DBNAME`.

The CSP in `vercel.json` is `Content-Security-Policy-Report-Only`; check the browser console on the deployed site, then rename the header key to `Content-Security-Policy` to enforce it.

## Rotating secrets
Change the env var in Vercel and redeploy. Changing `JWT_SECRET` signs everyone (you) out.

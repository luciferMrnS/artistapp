# Kendrick David — Artist Community

Artist community site built with **Next.js 16** (App Router) + **Supabase**
(Postgres, Auth, Storage). Includes an artist feed, auth with email
verification, likes/comments, subscriptions, music tracks with stream
counting and a player seek bar, themed media pages, direct messages,
notifications, live-status, and real-time "fans online" presence.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind CSS v4)
- Supabase Postgres (data), Auth (email confirm / password reset), Storage (uploads)
- Custom server auth: bcrypt password hashing + signed JWT cookie sessions

## Local development

1. Copy `.env.example` to `.env.local` and fill in the real values.
2. Install and run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

> Data always lives in the hosted Supabase project (there is no local
> database). Schema is versioned as SQL in `database/` — apply new migrations
> in the Supabase SQL Editor.

## Environment variables

See `.env.example` for the full list. Required at runtime:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_APP_URL` | Public base URL (used for metadata, sitemap, email redirects) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public key — safe in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin key — **server only**, never expose or commit |
| `JWT_SECRET` | Signs app session cookies (long random string in prod) |

Optional: `LIVE_*` vars enable live streaming; without them the live page
shows "Live soon". `E2E_ARTIST_PASSWORD` is used by `e2e_test.ps1`.
`RESEND_API_KEY` (and a verified `RESEND_FROM` sender) enable the dashboard's
"Send newsletter" tool; the free tier needs a verified domain, otherwise
`onboarding@resend.dev` only reaches your own inbox.

`.env*` files are gitignored.

## Deploy on Render

The app keeps using the **same Supabase database** in production — nothing is
stored locally, so fans, posts, tracks, and storage carry over automatically.

1. Push this repo to GitHub (it is checked out on branch `main`).
2. In Render, create a **Web Service** from the repo (or use the Blueprint tab,
   which reads `render.yaml`). Defaults already match:
   - Build command: `npm run build`
   - Start command: `npm run start` (honors Render's `$PORT`, binds `0.0.0.0`)
3. Set the same env vars as your dev `.env.local` in Render
   (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `JWT_SECRET`, and `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_APP_URL` =
   `https://<your-app>.onrender.com`).
4. In the **Supabase dashboard → Authentication → URL Configuration**:
   - Site URL: `https://<your-app>.onrender.com`
   - Redirect URLs: add `https://<your-app>.onrender.com/auth/callback`
     and `https://<your-app>.onrender.com/auth/update-password`
   - (Dev/localhost entries can stay alongside.)
5. Confirm SMTP is configured (Authentication → Emails) so confirmation and
   password-reset emails actually send.

Optional: run Render in a region close to your Supabase project for lower
latency. Enable Supabase **Pro** for automated daily backups (the free tier
has none and pauses the project after 7 days of inactivity).

A `Dockerfile` (multi-stage, non-root, standalone output) is included for
self-hosting; `vercel.json` is included for Vercel as an alternative.

## Keep the app awake (Render free tier)

Render free web services **spin down after ~15 min of inactivity**, and any
request wakes the instance cold (slow first load). `src/app/api/health/route.ts`
exposes a lightweight `GET /api/health` → `{"status":"ok"}` endpoint (no DB
calls, milliseconds) used by every keep-alive below. Keep pings under 15 min:
10-minute intervals work.

**Primary (reliable): UptimeRobot** — pings from its own servers, independent
of GitHub. This is what actually keeps the app up:

1. Sign up at https://uptimerobot.com (free).
2. **+ Add New Monitor**:
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `kendrickdavid`
   - URL (or IP): `https://kendrickdavid.onrender.com/api/health`
   - Monitoring Interval: `10 minutes`
   - (Optional) Keyword Type: `Exists` → Keyword Value: `ok`
3. Create and activate the monitor.

**Backup 1: GitHub Actions cron** (`.github/workflows/keep-alive.yml`) pings
`/api/health` every 10 min. Useful but **unreliable** — GitHub throttles
scheduled jobs on low-activity repos, so it can fire hours apart. Do not rely
on it as the primary keep-alive.

**Backup 2: browser self-ping** (`src/components/SelfKeepAlive.tsx`) fetches
`/api/health` every 10 min from any open tab, even hidden ones. Only helps while
someone has the site open.

## Weekly SEO review draft

`.github/workflows/weekly-seo-review.yml` runs weekly (and can be started
manually from GitHub Actions). It reads Search Console's aggregate web totals
for two consecutive 28-day periods and creates or updates a weekly GitHub issue
with a metadata draft for review. It does not request search queries or
page-level rows, change site files, or publish anything. The repository is
public, so the issue contains only site-wide aggregate metrics and metadata
already visible on the public landing page. The reporting window ends three
days before the run to allow Search Console data to finish processing.

One-time setup:

1. In Google Cloud, enable the Search Console API and configure the OAuth
   consent screen for your Google account. Create an OAuth client ID of type
   **Web application** and add
   `https://developers.google.com/oauthplayground` as an authorized redirect URI.
   Publish the consent screen to **Production** so refresh tokens don't expire
   after seven days in Testing mode.
2. Open [OAuth 2.0 Playground](https://developers.google.com/oauthplayground).
   In its settings, enable **Use your own OAuth credentials** and enter the
   OAuth client ID and client secret. In step 1, request
   `https://www.googleapis.com/auth/webmasters.readonly` and authorize with the
   Google account that owns the Search Console property. In step 2, exchange
   the code and copy the returned refresh token.
3. In GitHub **Settings > Secrets and variables > Actions**, add secrets
   `GSC_OAUTH_CLIENT_ID`, `GSC_OAUTH_CLIENT_SECRET`, and
   `GSC_OAUTH_REFRESH_TOKEN`. Never commit or paste these credentials into an
   issue or chat.
4. Set repository variable `GSC_SITE_URL` to the exact Search Console property
   URL, including its trailing slash. For this site it is
   `https://www.kendrickdavid.com/`. Set `SEO_SITE_URL` to the public HTTPS
   origin, `https://www.kendrickdavid.com`.
5. Run **Weekly SEO review draft** once from the Actions tab. Review the
   generated issue and make any approved site change through a pull request.

Delete the obsolete `GSC_SERVICE_ACCOUNT_JSON` secret and revoke any service
account key created for the previous setup.

The OAuth refresh token is read-only for Search Console. The scheduled job
also needs the default `GITHUB_TOKEN` issue-write permission to create/update
the review issue. SEO changes and search rankings are not guaranteed by this
automation.

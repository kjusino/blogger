# CLAUDE.md

## Project Overview

Personal blog — React 18 (CRA) + Express.js + TypeScript, deployed via Docker to Azure App Service (`kennethjusino-client`). Container registry: `blogger.azurecr.io`. CI triggers on push to `master`.

## Commands

- `npm run build` — production build (output in `build/`)
- `npm start` — CRA dev server (may need `DANGEROUSLY_DISABLE_HOST_CHECK=true`)
- `npx tsx server/index.ts` — run Express server (serves `build/` + API routes)
- `docker compose up` — local dev with Docker

## Architecture

- **Articles**: Static JSX components in `src/articles/`, each exports an `ArticleProps` object. Registered in `src/articles/allData.tsx`.
- **No database**: Personal features use Microsoft Excel via Graph API.
- **Auth**: Custom HMAC-SHA256 cookie auth for `/personal` routes.
- **Styling**: Pure CSS with custom properties (`--bg`, `--card-bg`, `--border`, `--accent`, `--text`, `--text-muted`, `--text-dim`). Dark/light theme via `data-theme` attribute.

## Media Features

### Audio (implemented)

Articles can include `audioSrc?: string` pointing to an MP3/M4A in `public/audio/`. The `AudioPlayer` component renders play/pause, seek, time, and speed toggle using native HTML5 `<audio>`.

### Video (implemented — Azure Blob Storage live)

Articles can include `videoSrc?: string` pointing to an Azure Blob Storage URL. The `VideoPlayer` component renders a 16:9 player with click-to-play overlay, seek, time, and fullscreen toggle.

**Azure Blob Storage — already provisioned (hardened).** Account `kennethjusinoblog`
(East US, StorageV2, Standard_LRS) in the `kennethjusino.com` resource group:

- HTTPS-only, min TLS 1.2.
- Container `videos` at `blob` public access — anonymous **read of known URLs only,
  no directory listing**. Nothing else in the account is public.
- CORS scoped to the real origins (`https://kennethjusino.com`,
  `https://www.kennethjusino.com`, `https://kennethjusino-client.azurewebsites.net`);
  GET/HEAD/OPTIONS; exposes `Content-Range,Content-Length,Accept-Ranges` (range
  requests for seeking verified working — 206 Partial Content).
- Blob soft-delete enabled, 7-day retention (accidental-deletion safety net).

The setup is done — you only need to upload videos and reference them. To upload
(uses your Azure login, no account key needed):

```bash
az storage blob upload \
  --account-name kennethjusinoblog --container-name videos \
  --name video-name.mp4 --file ./path/to/video.mp4 \
  --content-type video/mp4 --auth-mode login
```

Video URL pattern: `https://kennethjusinoblog.blob.core.windows.net/videos/<filename>.mp4`

Usage in an article file:
```typescript
videoSrc: 'https://kennethjusinoblog.blob.core.windows.net/videos/my-video.mp4',
```

> These are **public** blog videos (no confidentiality). For private/gated video
> you'd need a private container + server-minted SAS URLs + a VideoPlayer change —
> a different design, not what's set up here.

### Analytics (implemented)

Tracks visitor engagement across all articles and stores data in Microsoft Excel via Graph API.

**What's tracked** (all automatic, no per-article wiring needed):
- `view` — page load (deduplicated per session)
- `audio_play` / `audio_complete` — audio playback start and finish
- `video_play` / `video_complete` — video playback start and finish
- `read_seconds` — time spent on page (sent on tab switch or navigation)
- `referrer` — external hostname that linked to the page
- `device` — desktop / mobile / tablet (from user agent)
- `session_id` — random UUID per browser session (`sessionStorage`) — one "visit"
- `ip_hash` — pseudonymous visitor id, `HMAC-SHA256(SESSION_SECRET, req.ip)` (first 32 hex), stamped **server-side**. One-way — the raw IP is never stored, so no PII. Same IP → same hash → one "user". Enables user/visit/landing/returning metrics. See `server/analytics/identity.ts`.

**Architecture:**

```
Browser (public)                    Express Server                    Microsoft Graph
─────────────────                   ──────────────                    ───────────────
Blog.tsx         ──► POST /api/analytics/event ──► in-memory buffer
AudioPlayer.tsx  ──►   (no auth, rate-limited)      │
VideoPlayer.tsx  ──►                                 ├──► flush every 2min ──► Excel append
                                                     │    or when buffer ≥ 50
Dashboard        ◄── GET /api/personal/analytics ◄──────── Excel read ◄── /PersonalApps/blog-analytics.xlsx
(requireAuth)         /summary
```

**Server files:**
- `server/analytics/excel.ts` — Graph API read/write for the analytics workbook
- `server/analytics/buffer.ts` — In-memory event buffer with timed flush (2min / 50 events)
- `server/analytics/cache.ts` — 5-min TTL cache for dashboard reads; aggregates per-route stats
- `server/routes/analytics.ts` — Public `POST /api/analytics/event` (rate-limited: 30 req/min/IP) + auth'd `GET /api/personal/analytics/summary` and `POST /api/personal/analytics/refresh`

**Client files:**
- `src/analytics/tracker.ts` — `trackEvent()` using `navigator.sendBeacon()` (fire-and-forget), with per-session dedup
- `src/analytics/usePageTracking.ts` — React hook for views + read time (called in `Blog.tsx`)

**Dashboard:**
- `src/personal/analytics/Analytics.tsx` — Summary cards (views, sessions, audio plays, video plays), per-article table, top referrers, device breakdown
- `src/personal/analytics/analytics.css` — Dashboard styles
- `src/personal/analytics/api.ts` — Fetch helpers
- Route: `/personal/analytics` (behind auth)

**Excel workbook setup (provisioned):**

`/PersonalApps/blog-analytics.xlsx` exists in OneDrive with an `Events` table and these column headers:

| timestamp | session_id | event | route | referrer | device | read_seconds | ip_hash |
|-----------|------------|-------|-------|----------|--------|--------------|---------|

It was created with `npx tsx scripts/create-analytics-workbook.ts` (idempotent — creates the table if missing, and **reconciles columns** by appending any missing `EventRow` fields non-destructively, so it doubles as a schema migrator). Set `ANALYTICS_WORKBOOK_PATH` to target a throwaway workbook for local testing. The existing Graph API credentials already have `Files.ReadWrite` scope — no new permissions needed.

**How tracking hooks in:**
- `Blog.tsx` calls `usePageTracking(route)` — tracks view on mount, sends read time on unmount/tab-switch
- `AudioPlayer.tsx` and `VideoPlayer.tsx` accept a `route` prop and call `trackEvent()` on play/ended events
- Blog.tsx passes `route` down to both media players

**Rate limiting:** Simple in-memory Map per IP, 30 requests per 60-second window. No npm dependency (no `express-rate-limit`).

**No cookies, no banner, no PII.** Session ID lives in `sessionStorage` (cleared when the tab closes) — not a cookie. Referrer is the external hostname only (same-site navigations are ignored). `ip_hash` is a one-way keyed hash computed server-side (raw IP discarded immediately), so the workbook holds no personal data and the site needs no consent banner. Identity model: **user** = `ip_hash`, **visit** = `session_id`, **landing page** = first route per visit.

### RSS feed (implemented)

Public RSS 2.0 feed at `https://kennethjusino.com/rss.xml`, generated at build time
by `scripts/generate-feed.ts` (runs after the OG step in `npm run build`).

- **Which articles:** registered in `allData.tsx`, not `hidden`, not in
  `NON_BLOG_ROUTES`, and **has a `createdDate`**. A new post without a
  `createdDate` is left out of the feed (the build prints a warning).
- Item = title, link, `createdDate` (noon UTC), `abstract` (or `caption`) as the
  description, first pic as an image enclosure (served from `/og/`).
- Metadata is read from article source with regexes (`scripts/articleMeta.ts`,
  shared with `generate-og-data.ts`), because article modules are JSX + images.
- Served by `express.static` with `Content-Type: application/rss+xml`.
  Discoverable via `<link rel="alternate">` in `public/index.html` and the
  "RSS" link in `NavBar.tsx`.

### Feed reader + email alerts (implemented)

Personal RSS/Atom reader at `/personal/reader` (behind auth). A background poller
checks every subscription and emails new posts to `kennethjusino@hotmail.com`
(sent from that same account, i.e. to yourself).

**Server files** (`server/reader/`):
- `safeFetch.ts` — outbound fetch: 15 s timeout, 5 MB cap, ETag/Last-Modified,
  and an SSRF guard that refuses private/loopback/link-local addresses on every
  redirect hop.
- `parse.ts` — RSS 2.0 / RSS 1.0 / Atom → plain-text items with http(s)-only
  links (`fast-xml-parser`). Also finds a feed advertised by an HTML page, so a
  blog's home page can be pasted in.
- `store.ts` — state in one JSON file, `READER_STATE_FILE`
  (prod `/home/data/reader.json`, dev `data/reader.json`). Not Excel: it's
  machine state (seen ids, ETags) written every poll. Seeded with Shtetl-Optimized,
  the Lean community blog, and Levent Alpöge's arXiv papers (arXiv API Atom feed;
  his homepage has no blog).
- `poller.ts` — every `READER_POLL_MINUTES` (default 30). The **first** fetch of a
  feed is a silent baseline (no email), so adding a feed or losing the state file
  never emails old posts. New posts → one digest email per check, max 10 per feed.
  Failed sends stay in `pendingAlerts` and retry next check.
- `mail.ts` — Graph `POST /me/sendMail` as the hotmail account, via
  `getAccessToken(MAIL_SCOPE)`. Tokens are cached per scope, so if Mail.Send isn't
  consented only email fails; Excel keeps working.
- `server/routes/reader.ts` — `GET /api/personal/reader/state`, `POST /feeds`,
  `PATCH /feeds/:id` (title, notify), `DELETE /feeds/:id`, `POST /refresh`,
  `POST /test-email`. All behind `requireAuth`.
- Tests: `npx tsx server/reader/reader.test.ts` (parsing, SSRF guard, full poll
  cycle against a stubbed network).

**Client:** `src/personal/reader/` (`Reader.tsx`, `api.ts`, `reader.css`). "New"
badges use `localStorage` (`reader:lastVisit`, try/catch-wrapped).

**Env vars** (all optional): `READER_NOTIFY_TO` (default
`kennethjusino@hotmail.com`; `off` disables email), `READER_POLL_MINUTES`
(default 30, min 5), `READER_STATE_FILE`, `READER_EMAIL_IN_DEV=1` (local dev
doesn't email otherwise).

**One-time setup for email:** the account must consent to `Mail.Send`.
`scripts/connect-excel.ts` now requests it: run `npx tsx scripts/connect-excel.ts`
and approve. Note `msTokens.ts` prefers the token **file** over the
`MS_REFRESH_TOKEN` env var, so for local dev write the new token to
`data/ms-refresh.txt` (`.env.local` alone is ignored once that file exists).
Then `npx tsx scripts/reader-test-email.ts` sends a test alert from the terminal.
In production, try "Test email" on `/personal/reader` first (consent is per
account, so the existing token may already work); if it reports a consent/scope
error, replace `/home/data/ms-refresh.txt` on App Service with the new token.

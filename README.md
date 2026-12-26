# SocialServe Server

Backend API for **SocialServe — Social Development Events Platform** (B14-A08).

## Tech
- Node.js + Express.js + TypeScript
- MongoDB + Mongoose
- BetterAuth (email/password + Google, MongoDB adapter, JWT plugin) mounted at `/api/auth/*`
- JWT verification (BetterAuth-issued JWT via JWKS) for protected routes

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy env file and fill values:
   ```bash
   cp .env.example .env
   ```
3. Run in development:
   ```bash
   npm run dev
   ```

## Scripts
- `npm run dev` — start dev server with auto-reload
- `npm run build` — type-check and build to `dist/`
- `npm start` — run built server
- `npm run typecheck` — TypeScript check only

## Health Check
- `GET /api/v1/health` — returns server status and MongoDB connection state.

## Environment
See `.env.example`. Never commit real secrets.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP listen port (Render sets this automatically, default `10000`; local default `5000`) |
| `MONGODB_URI` | MongoDB connection for BetterAuth and app collections (`events`, `event_registrations`) |
| `CLIENT_URL` | Comma-separated allowed frontend origin(s) for CORS |
| `BETTER_AUTH_SECRET` | Secret used by BetterAuth (min 32 random chars; must match the secret previously used on Vercel) |
| `BETTER_AUTH_URL` | Public URL of the Vercel frontend; also JWT issuer, audience, and OAuth base URL |
| `BETTER_AUTH_JWKS_URL`, `BETTER_AUTH_ISSUER`, `BETTER_AUTH_AUDIENCE` | Optional explicit overrides (must match BetterAuth JWT plugin settings) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth credentials (enables social login) |

## Database verification
```bash
npx tsx scripts/verify-mongo-write-read-delete.ts
```
Checks a temporary document for connect, write, read, and delete, then cleans up.

## Deployment (Render)
`render.yaml` provides a Render Blueprint (region: Singapore, health check: `/api/v1/health`). Build with `npm ci --include=dev && npm run build` and start with `npm start`; Render supplies `PORT` (do not override it — the server binds to `0.0.0.0:$PORT`). Set these secrets in the Render Dashboard (never commit them):
- `MONGODB_URI` — MongoDB Atlas connection string for the deployed database
- `BETTER_AUTH_SECRET` — same secret previously used in the Vercel project
- `BETTER_AUTH_URL` — deployed Vercel frontend URL (JWT issuer/audience and OAuth base URL)
- `CLIENT_URL` — deployed Vercel frontend URL for CORS
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials (when enabling social login)

The Next.js app proxies `/api/auth/*` to `https://socialserve-server.onrender.com/api/auth/*` via `AUTH_UPSTREAM_URL`, so browsers stay on the Vercel origin for cookies and OAuth callbacks while Atlas is reached only from Render's allowlisted egress.

If your Atlas cluster uses an IP access list, open the Render service → **Connect → Outbound**, copy that region's outbound CIDR ranges, and add them to the Atlas Network Access list (or configure dedicated static outbound IPs). Verify with `GET https://<render-service>/api/v1/health` that `data.db.connected` is `true`.

## Notes
- No secrets are committed. Use `.env` locally and platform env vars in production.
- BetterAuth is hosted on this server (mounted before `express.json()`) using the existing Mongoose MongoClient; it manages `user`, `session`, `account`, `verification`, and `jwks` collections. Express manages app collections like `events` and `event_registrations`.
- Delete operations use a MongoDB transaction on replica sets / Atlas, with a safe fallback on standalone local MongoDB.

# SocialServe Server

Backend API for **SocialServe — Social Development Events Platform** (B14-A08).

## Tech
- Node.js + Express.js + TypeScript
- MongoDB + Mongoose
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
| `MONGODB_URI` | MongoDB connection for `events` and `event_registrations` |
| `CLIENT_URL` | Comma-separated allowed frontend origin(s) for CORS |
| `BETTER_AUTH_URL` | URL of the Next.js app that hosts BetterAuth; used to derive `/api/auth/jwks`, issuer, and audience |
| `BETTER_AUTH_JWKS_URL`, `BETTER_AUTH_ISSUER`, `BETTER_AUTH_AUDIENCE` | Optional explicit overrides (must match BetterAuth JWT plugin settings) |

## Database verification
```bash
npx tsx scripts/verify-mongo-write-read-delete.ts
```
Checks a temporary document for connect, write, read, and delete, then cleans up.

## Deployment (Render)
`render.yaml` provides a Render Blueprint (region: Singapore, health check: `/api/v1/health`). Build with `npm ci --include=dev && npm run build` and start with `npm start`; Render supplies `PORT` (do not override it — the server binds to `0.0.0.0:$PORT`). Set these secrets in the Render Dashboard (never commit them):
- `MONGODB_URI` — MongoDB Atlas connection string for the deployed database
- `BETTER_AUTH_URL` — deployed Vercel frontend URL (JWKS/issuer/audience derive from this)
- `CLIENT_URL` — deployed Vercel frontend URL for CORS

If your Atlas cluster uses an IP access list, open the Render service → **Connect → Outbound**, copy that region's outbound CIDR ranges, and add them to the Atlas Network Access list (or configure dedicated static outbound IPs). Verify with `GET https://<render-service>/api/v1/health` that `data.db.connected` is `true`.

## Notes
- No secrets are committed. Use `.env` locally and platform env vars in production.
- BetterAuth-managed collections are controlled by BetterAuth (Next.js side). This server manages app collections like `events` and `event_registrations`.
- Delete operations use a MongoDB transaction on replica sets / Atlas, with a safe fallback on standalone local MongoDB.

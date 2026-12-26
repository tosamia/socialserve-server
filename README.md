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
| `MONGODB_URI` | MongoDB connection for `events` and `event_registrations` |
| `CLIENT_URL` | Comma-separated allowed frontend origin(s) for CORS |
| `BETTER_AUTH_URL` | URL of the Next.js app that hosts BetterAuth; used to derive `/api/auth/jwks`, issuer, and audience |
| `BETTER_AUTH_JWKS_URL`, `BETTER_AUTH_ISSUER`, `BETTER_AUTH_AUDIENCE` | Optional explicit overrides (must match BetterAuth JWT plugin settings) |

## Database verification
```bash
npx tsx scripts/verify-mongo-write-read-delete.ts
```
Checks a temporary document for connect, write, read, and delete, then cleans up.

## Notes
- No secrets are committed. Use `.env` locally and platform env vars in production.
- BetterAuth-managed collections are controlled by BetterAuth (Next.js side). This server manages app collections like `events` and `event_registrations`.
- Delete operations use a MongoDB transaction on replica sets / Atlas, with a safe fallback on standalone local MongoDB.

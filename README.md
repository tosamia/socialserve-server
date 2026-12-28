# SocialServe Server

Backend API for **SocialServe — Social Development Events Platform (B14-A08)**.

SocialServe is a community-driven platform that connects people through meaningful social development events. This backend handles authentication, event management, event registrations, user authorization, and database operations.

## Live Links

- **Live Website:** https://socialserve-client.vercel.app
- **Backend API:** https://socialserve-server.onrender.com
- **API Health Check:** https://socialserve-server.onrender.com/api/v1/health
- **Client Repository:** https://github.com/tosamia/socialserve-client
- **Server Repository:** https://github.com/tosamia/socialserve-server

## Key Features

- **Event Management:** Create, retrieve, update, and delete community events through REST API endpoints.
- **Secure Authentication:** Email/password and Google social login using BetterAuth.
- **JWT Authorization:** Protect private API endpoints using BetterAuth-issued JWTs and JWKS verification.
- **Event Ownership:** Ensure users can update or delete only their own events through server-side authorization.
- **Event Registration:** Allow authenticated users to join events with duplicate registration prevention.
- **Upcoming Events:** Retrieve upcoming events with search, event-type filtering, and pagination.
- **Request Validation:** Validate incoming data and enforce event creation requirements.
- **Database Integration:** Store application and authentication data securely using MongoDB Atlas.
- **Health Monitoring:** Provide an API health endpoint to monitor server and database connectivity.

## Technology Stack

- Node.js
- Express.js
- TypeScript
- MongoDB Atlas
- Mongoose
- BetterAuth
- JSON Web Token (JWT)
- JSON Web Key Set (JWKS)
- Zod
- Render

## Authentication Architecture

BetterAuth is hosted on the Express server and mounted at `/api/auth/*`.

The Next.js frontend proxies authentication requests to the Express server, allowing authentication cookies and Google OAuth callbacks to remain on the frontend's origin.

Protected API endpoints verify BetterAuth-issued JWTs through JWKS. Database access remains restricted to the backend server.

## Local Installation

### 1. Clone the repository

```bash
git clone https://github.com/tosamia/socialserve-server.git
cd socialserve-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file using `.env.example` as a template.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For macOS or Linux:

```bash
cp .env.example .env
```

Fill in the required environment variables before starting the server.

### 4. Start the development server

```bash
npm run dev
```

The local server runs on `http://localhost:5000` by default.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server with auto-reload |
| `npm run build` | Type-check and compile TypeScript into `dist/` |
| `npm start` | Start the production server |
| `npm run typecheck` | Run TypeScript type checking |
| `npm audit` | Check dependencies for known security vulnerabilities |

## Environment Variables

See `.env.example` for the configuration template.

| Variable | Description |
|---|---|
| `PORT` | Server port. Local default is 5000; Render supplies the production port. |
| `MONGODB_URI` | MongoDB connection string for authentication and application data. |
| `CLIENT_URL` | Comma-separated allowed frontend origins for CORS. |
| `BETTER_AUTH_SECRET` | Secure BetterAuth secret containing at least 32 random characters. Configured only on the backend. |
| `BETTER_AUTH_URL` | Public frontend URL used for authentication, JWT issuer, audience, and OAuth callbacks. |
| `BETTER_AUTH_JWKS_URL` | Optional JWKS endpoint override. |
| `BETTER_AUTH_ISSUER` | Optional JWT issuer override. |
| `BETTER_AUTH_AUDIENCE` | Optional JWT audience override. |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID. |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret. |

Never commit real credentials, database connection strings, OAuth secrets, or `.env` files to GitHub.

## API Health Check

```http
GET /api/v1/health
```

This endpoint reports the server's operational status and MongoDB connection state.

Production endpoint:

https://socialserve-server.onrender.com/api/v1/health

## Database Verification

Run the following command to verify MongoDB connectivity and basic database operations:

```bash
npx tsx scripts/verify-mongo-write-read-delete.ts
```

The script creates a temporary document, verifies write and read operations, and deletes the temporary document afterward.

## Database Collections

BetterAuth manages authentication-related collections:

- `user`
- `session`
- `account`
- `verification`
- `jwks`

The Express application manages community event data:

- `events`
- `event_registrations`

## Deployment

The backend is deployed on **Render**, using **MongoDB Atlas** as its production database.

The repository includes a `render.yaml` configuration for Render Blueprint deployment.

### Render Configuration

| Setting | Value |
|---|---|
| Region | Singapore |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/v1/health` |
| Host | `0.0.0.0` |

Render automatically supplies the production `PORT` environment variable.

### Production Environment

Configure the following variables in the Render Dashboard:

- `MONGODB_URI`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `CLIENT_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Set both `BETTER_AUTH_URL` and `CLIENT_URL` to:

```text
https://socialserve-client.vercel.app
```

The frontend uses the following authentication upstream URL:

```text
https://socialserve-server.onrender.com
```

### MongoDB Atlas Network Access

Configure MongoDB Atlas Network Access to allow the Render service's outbound IP ranges.

The backend connects directly to MongoDB Atlas, while the Vercel frontend communicates with the backend through API requests and the authentication proxy.

### Google OAuth Configuration

Authorized JavaScript origin:

```text
https://socialserve-client.vercel.app
```

Authorized redirect URI:

```text
https://socialserve-client.vercel.app/api/auth/callback/google
```

Google OAuth credentials are configured only on the backend server.

## Security and Data Integrity

- Server-side authentication and authorization.
- JWT verification for protected API endpoints.
- Event ownership enforcement.
- Duplicate event registration prevention.
- Request validation.
- Environment-based secret management.
- Configured CORS restrictions.
- MongoDB transactions for supported replica-set deployments, with a fallback for standalone local MongoDB.

## Deployment Status

- **Frontend:** Vercel
- **Backend:** Render
- **Production Database:** MongoDB Atlas
- **Authentication:** BetterAuth with Google OAuth and JWT

The free Render service may experience a short cold-start delay after periods of inactivity.

---

**SocialServe — Community Events for Real Impact**
import { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";

export type AuthUser = {
  id: string;
  email?: string;
  name?: string;
  image?: string | null;
};

const jwksUrl = env.BETTER_AUTH_JWKS_URL
  ? new URL(env.BETTER_AUTH_JWKS_URL)
  : env.BETTER_AUTH_URL
    ? new URL("/api/auth/jwks", env.BETTER_AUTH_URL)
    : null;

// jose caches remote JWKS and refetches when an unknown kid is encountered.
const jwks = jwksUrl ? createRemoteJWKSet(jwksUrl) : null;

function getBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== "string") return null;
  const [scheme, ...rest] = authHeader.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer") return null;
  const token = rest.join(" ").trim();
  return token.length > 0 ? token : null;
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

export async function verifyJWT(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = getBearerToken(req.headers.authorization);
    if (!token) {
      throw new ApiError(401, "Unauthorized: missing Bearer token");
    }

    if (!jwks || !env.BETTER_AUTH_ISSUER || !env.BETTER_AUTH_AUDIENCE) {
      throw new ApiError(
        500,
        "Auth verification is not configured. Set BETTER_AUTH_URL (and issuer/audience if needed) on the server."
      );
    }

    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.BETTER_AUTH_ISSUER,
      audience: env.BETTER_AUTH_AUDIENCE,
      // BetterAuth JWT plugin defaults to EdDSA (Ed25519). Restrict to match config.
      algorithms: ["EdDSA"],
    });

    // `sub` is the authoritative user id. If a custom `id` claim is present, it must match.
    const sub = asNonEmptyString(payload.sub);
    if (!sub) {
      throw new ApiError(401, "Unauthorized: token subject is missing or invalid");
    }

    if (payload.id !== undefined) {
      const claimId = asNonEmptyString(payload.id);
      if (!claimId || claimId !== sub) {
        throw new ApiError(401, "Unauthorized: token identity claims are invalid");
      }
    }

    const email = payload.email === undefined ? undefined : asNonEmptyString(payload.email) ?? undefined;
    const name = payload.name === undefined ? undefined : asNonEmptyString(payload.name) ?? undefined;
    const image =
      payload.image === undefined
        ? undefined
        : payload.image === null || typeof payload.image === "string"
          ? payload.image
          : undefined;

    req.user = {
      id: sub,
      email,
      name,
      image,
    };

    next();
  } catch (error) {
    if (error instanceof ApiError) return next(error);

    // jose throws JOSEError/JWTExpired/JWSSignatureVerificationFailed/etc.
    const message =
      error instanceof Error && error.name === "JWTExpired"
        ? "Unauthorized: token expired"
        : "Unauthorized: invalid token";
    return next(new ApiError(401, message));
  }
}

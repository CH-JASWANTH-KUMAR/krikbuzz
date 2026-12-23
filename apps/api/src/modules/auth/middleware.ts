import type { Request, RequestHandler } from "express";
import type { UserRole } from "@krikbuzz/shared";
import { verifyAccessToken, type JwtClaims } from "./jwt.js";

export interface AuthenticatedRequest extends Request {
  user?: JwtClaims;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const [scheme, token] = headerValue.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

export function createRequireAuth(getJwtSecret: () => string | undefined): RequestHandler {
  return async (req: AuthenticatedRequest, res, next) => {
    const secret = getJwtSecret();
    if (!secret) {
      res.status(503).json({
        error: { code: "AUTH_UNAVAILABLE", message: "JWT authentication is not configured." },
      });
      return;
    }

    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Authentication required." },
      });
      return;
    }

    const claims = await verifyAccessToken(token, secret);
    if (!claims) {
      res.status(401).json({
        error: { code: "INVALID_TOKEN", message: "Invalid or expired authentication token." },
      });
      return;
    }

    req.user = claims;
    next();
  };
}

export function requireRole(role: UserRole): RequestHandler {
  return (req: AuthenticatedRequest, res, next) => {
    if (!req.user) {
      res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Authentication required." },
      });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({
        error: { code: "FORBIDDEN", message: "Insufficient permissions for this resource." },
      });
      return;
    }
    next();
  };
}

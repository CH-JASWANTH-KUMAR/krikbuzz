import { jwtVerify, SignJWT } from "jose";
import type { UserRole } from "@krikbuzz/shared";

export interface JwtClaims {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(claims: JwtClaims, secret: string): Promise<string> {
  return new SignJWT({
    email: claims.email,
    name: claims.name,
    role: claims.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secretKey(secret));
}

export async function verifyAccessToken(token: string, secret: string): Promise<JwtClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), { algorithms: ["HS256"] });
    const sub = payload.sub;
    const email = payload.email;
    const name = payload.name;
    const role = payload.role;
    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      typeof name !== "string" ||
      (role !== "fan" && role !== "admin")
    ) {
      return null;
    }
    return { sub, email, name, role };
  } catch {
    return null;
  }
}

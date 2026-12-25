import { randomUUID } from "node:crypto";
import { errors, jwtVerify, SignJWT } from "jose";

function signingKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing or invalid JWT_SECRET");
  return new TextEncoder().encode(secret);
}

export function signAccessToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(signingKey());
}

export async function verifyAccessToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      algorithms: ["HS256"],
      requiredClaims: ["sub", "exp"],
    });
    const id = payload.sub;
    if (!id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return null;
    return id;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}

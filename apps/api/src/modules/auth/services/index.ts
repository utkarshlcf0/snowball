import { createHash, randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { signAccessToken } from "../../common/accessToken/index.js";
import type { GoogleSignInResponse, RefreshResponse, UserProfile } from "@snowball/shared";
import { prisma } from "../../common/database/index.js";

export const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const google = new OAuth2Client();
const profileFields = { id: true, email: true, name: true, avatarUrl: true } as const;

export function getUserProfile(id: string): Promise<UserProfile | null> {
  return prisma.user.findUnique({ where: { id }, select: profileFields });
}

export async function signInWithGoogle(idToken: string): Promise<GoogleSignInResponse | null> {
  const audience = process.env.GOOGLE_WEB_CLIENT_ID;
  if (!audience) {
    throw new Error("Missing or invalid sign-in configuration");
  }

  let payload;
  try {
    const ticket = await google.verifyIdToken({ idToken, audience });
    payload = ticket.getPayload();
  } catch (error) {
    if (error instanceof Error && error.name === "GaxiosError") throw error;
    return null;
  }
  if (!payload?.sub || !payload.email || payload.email_verified !== true) return null;

  const profile = {
    email: payload.email,
    name: payload.name || payload.email,
    avatarUrl: payload.picture ?? null,
  };
  const user = await prisma.user.upsert({
    where: { googleId: payload.sub },
    create: { googleId: payload.sub, ...profile },
    update: profile,
    select: profileFields,
  });
  const accessToken = await signAccessToken(user.id);
  const { refreshToken, data } = newRefreshToken();
  await prisma.session.create({ data: { userId: user.id, ...data } });
  return { user, accessToken, refreshToken };
}

export async function rotateSession(token: string): Promise<RefreshResponse | null> {
  const { refreshToken, data } = newRefreshToken();
  return prisma.$transaction(async (tx) => {
    // Match and replace in one statement so only one request can consume the token.
    const [session] = await tx.session.updateManyAndReturn({
      where: { refreshTokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      data,
      select: { userId: true },
    });
    if (!session) return null;

    // Signing failures roll back the rotation, leaving the original token usable.
    const accessToken = await signAccessToken(session.userId);
    return { accessToken, refreshToken };
  });
}

export async function revokeSession(token: string) {
  // A repeated logout succeeds even when the session is already gone.
  await prisma.session.deleteMany({ where: { refreshTokenHash: hashToken(token) } });
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newRefreshToken() {
  const refreshToken = randomBytes(32).toString("base64url");
  return {
    refreshToken,
    data: {
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + sessionLifetimeMs),
    },
  };
}

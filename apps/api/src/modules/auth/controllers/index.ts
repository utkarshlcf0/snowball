import type { Request, Response } from "express";
import type { GoogleSignInRequest, LogoutRequest, RefreshRequest } from "@snowball/shared";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { getUserProfile, revokeSession, rotateSession, sessionLifetimeMs, signInWithGoogle } from "../services/index.js";

const cookieName = "loop_refresh";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
} as const;

function isWeb(req: Request) {
  return req.get("X-Loop-Client") === "web";
}

function setSession(res: Response, web: boolean, session: { accessToken: string; refreshToken: string }) {
  res.set("Cache-Control", "no-store");
  if (!web) return res.json(session);

  const { refreshToken, ...publicSession } = session;
  res.cookie(cookieName, refreshToken, { ...cookieOptions, maxAge: sessionLifetimeMs });
  return res.json(publicSession);
}

export async function googleSignIn(req: Request<{}, unknown, Partial<GoogleSignInRequest>>, res: Response) {
  const idToken = req.body?.idToken;
  if (typeof idToken !== "string" || !idToken.trim()) {
    return res.status(400).json({ error: "Google ID token required" });
  }

  const session = await signInWithGoogle(idToken);
  if (!session) return res.status(401).json({ error: "Invalid Google ID token" });
  return setSession(res, isWeb(req), session);
}

export async function refresh(req: Request<{}, unknown, Partial<RefreshRequest>>, res: Response) {
  const token = readRefreshToken(req);
  if (!token && isWeb(req)) return res.status(401).json({ error: "Session required" });
  if (!token) {
    return res.status(400).json({ error: "Refresh token required" });
  }

  const tokens = await rotateSession(token);
  if (!tokens) return res.status(401).json({ error: "Invalid refresh token" });
  return setSession(res, isWeb(req), tokens);
}

export async function logout(req: Request<{}, unknown, Partial<LogoutRequest>>, res: Response) {
  const token = readRefreshToken(req);
  if (isWeb(req)) {
    if (token) await revokeSession(token);
    return res.clearCookie(cookieName, cookieOptions).status(204).end();
  }
  if (!token) return res.status(400).json({ error: "Refresh token required" });

  await revokeSession(token);
  return res.status(204).end();
}

function readRefreshToken(req: Request<{}, unknown, Partial<RefreshRequest>>) {
  if (isWeb(req)) {
    const prefix = cookieName + "=";
    return req.get("Cookie")?.split(/;\s*/).find(pair => pair.startsWith(prefix))?.slice(prefix.length);
  }
  const token = req.body?.refreshToken;
  return typeof token === "string" && token.trim() ? token : null;
}

export async function me(_req: Request, res: Response<unknown, AuthLocals>) {
  const user = await getUserProfile(res.locals.userId);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  return res.set("Cache-Control", "no-store").json(user);
}

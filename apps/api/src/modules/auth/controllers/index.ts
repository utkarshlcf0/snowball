import type { Request, Response } from "express";
import type { GoogleSignInRequest, LogoutRequest, RefreshRequest } from "@snowball/shared";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { getUserProfile, revokeSession, rotateSession, signInWithGoogle } from "../services/index.js";

export async function googleSignIn(req: Request<{}, unknown, Partial<GoogleSignInRequest>>, res: Response) {
  const idToken = req.body?.idToken;
  if (typeof idToken !== "string" || !idToken.trim()) {
    return res.status(400).json({ error: "Google ID token required" });
  }

  const session = await signInWithGoogle(idToken);
  if (!session) return res.status(401).json({ error: "Invalid Google ID token" });
  return res.set("Cache-Control", "no-store").json(session);
}

export async function refresh(req: Request<{}, unknown, Partial<RefreshRequest>>, res: Response) {
  const token = readRefreshToken(req.body);
  if (!token) {
    return res.status(400).json({ error: "Refresh token required" });
  }

  const tokens = await rotateSession(token);
  if (!tokens) return res.status(401).json({ error: "Invalid refresh token" });
  return res.set("Cache-Control", "no-store").json(tokens);
}

export async function logout(req: Request<{}, unknown, Partial<LogoutRequest>>, res: Response) {
  const token = readRefreshToken(req.body);
  if (!token) return res.status(400).json({ error: "Refresh token required" });

  await revokeSession(token);
  return res.status(204).end();
}

function readRefreshToken(body?: Partial<RefreshRequest>) {
  const token = body?.refreshToken;
  return typeof token === "string" && token.trim() ? token : null;
}

export async function me(_req: Request, res: Response<unknown, AuthLocals>) {
  const user = await getUserProfile(res.locals.userId);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  return res.set("Cache-Control", "no-store").json(user);
}

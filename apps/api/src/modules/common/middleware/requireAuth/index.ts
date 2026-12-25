import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../../accessToken/index.js";

export type AuthLocals = { userId: string };

export async function requireAuth(req: Request, res: Response<unknown, AuthLocals>, next: NextFunction) {
  const token = /^Bearer +([^\s]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  const userId = token && await verifyAccessToken(token);
  if (!userId) {
    res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Unauthorized" });
    return;
  }

  res.locals.userId = userId;
  next();
}

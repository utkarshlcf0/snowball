import type { LogAttemptRequest, LogAttemptResponse, StarResponse } from "@snowball/shared";
import type { Request, Response } from "express";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { findProblemDetail, findProblems, saveAttempt, setStar } from "../services/index.js";

export async function searchProblems(req: Request, res: Response<unknown, AuthLocals>) {
  const q = req.query.q;
  if (typeof q !== "string" || !q.trim() || q.includes("\0")) {
    return res.status(400).json({ error: "Enter a problem title" });
  }

  try {
    const data = await findProblems(res.locals.userId, q.trim());
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Problem search failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Search unavailable" });
  }
}

type ProblemRequest = Request<{ id: string }>;

function parseProblemId(id: string) {
  const value = Number(id);
  return /^[1-9]\d*$/.test(id) && value <= 2_147_483_647 ? value : null;
}

export async function updateStar(req: ProblemRequest, res: Response<unknown, AuthLocals>) {
  const problemId = parseProblemId(req.params.id);
  if (!problemId) return res.status(400).json({ error: "Invalid problem ID" });

  try {
    const result = await setStar(res.locals.userId, problemId, req.method === "PUT");
    if (!result) return res.status(404).json({ error: "Problem not found" });
    return res.set("Cache-Control", "no-store").json(result satisfies StarResponse);
  } catch (error) {
    console.error("Star update failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Star update unavailable" });
  }
}

export async function getProblemDetail(req: ProblemRequest, res: Response<unknown, AuthLocals>) {
  const problemId = parseProblemId(req.params.id);
  if (!problemId) return res.status(400).json({ error: "Invalid problem ID" });

  try {
    const data = await findProblemDetail(res.locals.userId, problemId);
    if (!data) return res.status(404).json({ error: "Problem not found" });
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Problem detail query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Problem details unavailable" });
  }
}

function isAttempt(value: unknown): value is LogAttemptRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  return Object.keys(body).every(key => ["id", "assistance", "hiccups", "notes"].includes(key))
    && typeof body.id === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)
    && (body.assistance === "NONE" || body.assistance === "HINT" || body.assistance === "SOLUTION")
    && (body.hiccups === "NONE" || body.hiccups === "MINOR" || body.hiccups === "MAJOR")
    && (body.notes === undefined || (typeof body.notes === "string" && !body.notes.includes("\0")));
}

export async function logAttempt(req: ProblemRequest, res: Response<unknown, AuthLocals>) {
  const problemId = parseProblemId(req.params.id);
  if (!problemId) return res.status(400).json({ error: "Invalid problem ID" });
  const input: unknown = req.body;
  if (!isAttempt(input)) return res.status(400).json({ error: "Invalid attempt" });

  try {
    const result = await saveAttempt(res.locals.userId, problemId, input);
    if (result === "missing") return res.status(404).json({ error: "Problem not found" });
    if (result === "conflict") return res.status(409).json({ error: "Attempt ID conflict" });
    return res.status(result === "created" ? 201 : 200).json({ id: input.id } satisfies LogAttemptResponse);
  } catch (error) {
    console.error("Attempt save failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Attempt save unavailable" });
  }
}

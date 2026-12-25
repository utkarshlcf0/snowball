import type { Request, Response } from "express";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { getTopicProblems, getTopics } from "../services/index.js";

export async function listTopics(_req: Request, res: Response<unknown, AuthLocals>) {
  try {
    const data = await getTopics(res.locals.userId);
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Topic query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Topics unavailable" });
  }
}

export async function listTopicProblems(req: Request<{ id: string }>, res: Response<unknown, AuthLocals>) {
  const { id } = req.params;
  const topicId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || topicId > 2_147_483_647) {
    return res.status(400).json({ error: "Invalid topic ID" });
  }

  try {
    const data = await getTopicProblems(res.locals.userId, topicId);
    if (!data) return res.status(404).json({ error: "Topic not found" });
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Topic problems query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Topic problems unavailable" });
  }
}

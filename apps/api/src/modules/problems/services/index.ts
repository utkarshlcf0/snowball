import type { LogAttemptRequest, ProblemDetailResponse, ProblemSearchResponse } from "@snowball/shared";
import { prisma } from "../../common/database/index.js";

export async function findProblems(userId: string, query: string): Promise<ProblemSearchResponse> {
  // Use the first topic in sheet order as the destination for shared problems.
  const problems = await prisma.$queryRaw<ProblemSearchResponse["problems"]>`
    SELECT p.id, p.title, p.difficulty, first_topic.id AS "topicId", first_topic.name AS "topicName",
      (SELECT count(*)::int FROM "Attempt" a
       WHERE a."problemId" = p.id AND a."userId" = ${userId}::uuid) AS "attemptCount"
    FROM "Problem" p
    JOIN LATERAL (
      SELECT t.id, t.name, t.position, pt.position AS row_position
      FROM "ProblemTopic" pt JOIN "Topic" t ON t.id = pt."topicId"
      WHERE pt."problemId" = p.id
      ORDER BY t.position LIMIT 1
    ) first_topic ON true
    WHERE strpos(lower(p.title), lower(${query})) > 0
    ORDER BY first_topic.position, first_topic.row_position
  `;
  return { problems };
}

export async function findProblemDetail(userId: string, problemId: number): Promise<ProblemDetailResponse | null> {
  const problem = await prisma.problem.findUnique({
    where: { id: problemId },
    select: {
      id: true,
      title: true,
      difficulty: true,
      practiceUrl: true,
      starredBy: { where: { userId }, select: { problemId: true } },
      attempts: {
        where: { userId },
        // Match the dashboard's tie-breaker for attempts with identical timestamps.
        orderBy: [{ attemptedAt: "desc" }, { id: "desc" }],
        select: { id: true, attemptedAt: true, assistance: true, hiccups: true, notes: true },
      },
    },
  });
  if (!problem) return null;

  const { attempts, starredBy, ...details } = problem;
  const attemptCount = attempts.length;
  return {
    ...details,
    solved: attemptCount > 0,
    starred: starredBy.length > 0,
    attemptCount,
    revisionCount: Math.max(0, attemptCount - 1),
    attempts: attempts.map((attempt, index) => ({
      ...attempt,
      attemptNumber: attemptCount - index,
      attemptedAt: attempt.attemptedAt.toISOString(),
    })),
  };
}

export async function setStar(userId: string, problemId: number, starred: boolean) {
  const problem = await prisma.problem.findUnique({ where: { id: problemId }, select: { id: true } });
  if (!problem) return null;

  if (starred) {
    await prisma.starredProblem.createMany({ data: [{ userId, problemId }], skipDuplicates: true });
  } else {
    await prisma.starredProblem.deleteMany({ where: { userId, problemId } });
  }
  return { starred };
}

export async function saveAttempt(userId: string, problemId: number, input: LogAttemptRequest) {
  const problem = await prisma.problem.findUnique({ where: { id: problemId }, select: { id: true } });
  if (!problem) return "missing";

  const { id, assistance, hiccups, notes = null } = input;
  // The primary key arbitrates concurrent requests, including retries after a lost response.
  const inserted = await prisma.attempt.createMany({
    data: [{ id, userId, problemId, assistance, hiccups, notes }],
    skipDuplicates: true,
  });
  if (inserted.count) return "created";
  const existing = await prisma.attempt.findFirst({
    where: { id, userId, problemId, assistance, hiccups, notes },
    select: { id: true },
  });
  return existing ? "retry" : "conflict";
}

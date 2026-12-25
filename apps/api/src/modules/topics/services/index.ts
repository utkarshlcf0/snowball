import type { TopicProblemsResponse, TopicsResponse } from "@snowball/shared";
import { prisma } from "../../common/database/index.js";

export async function getTopics(userId: string): Promise<TopicsResponse> {
  // Each problem contributes at most one solve per topic, regardless of revisions.
  const topics = await prisma.$queryRaw<TopicsResponse["topics"]>`
    WITH solved AS (
      SELECT DISTINCT "problemId" FROM "Attempt" WHERE "userId" = ${userId}::uuid
    )
    SELECT t.id, t.name, count(pt."problemId")::int AS total,
      count(s."problemId")::int AS solved, count(star."problemId")::int AS starred
    FROM "Topic" t
    LEFT JOIN "ProblemTopic" pt ON pt."topicId" = t.id
    LEFT JOIN solved s ON s."problemId" = pt."problemId"
    LEFT JOIN "StarredProblem" star
      ON star."problemId" = pt."problemId" AND star."userId" = ${userId}::uuid
    GROUP BY t.id
    ORDER BY t.position
  `;
  return { topics };
}

export async function getTopicProblems(userId: string, topicId: number): Promise<TopicProblemsResponse | null> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: {
      problems: {
        orderBy: { position: "asc" },
        select: {
          problem: {
            select: {
              id: true,
              title: true,
              difficulty: true,
              _count: {
                select: {
                  attempts: { where: { userId } },
                  starredBy: { where: { userId } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!topic) return null;

  const problems = topic.problems.map(({ problem }) => ({
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    attemptCount: problem._count.attempts,
    solved: problem._count.attempts > 0,
    starred: problem._count.starredBy > 0,
  }));
  return { problems };
}

import type { DashboardResponse, DayActivityResponse, DayAttempt, Difficulty } from "@snowball/shared";
import { prisma } from "../../common/database/index.js";

export async function getDayActivity(userId: string, date: string): Promise<DayActivityResponse> {
  // Number the full history before filtering so earlier solves still count.
  const rows = await prisma.$queryRaw<(DayAttempt & { revision: boolean })[]>`
    WITH numbered AS (
      SELECT id, "problemId", "attemptedAt",
        row_number() OVER (PARTITION BY "problemId" ORDER BY "attemptedAt", id) > 1 AS revision
      FROM "Attempt"
      WHERE "userId" = ${userId}::uuid
    )
    SELECT n.id, n."problemId", p.title, n.revision
    FROM numbered n JOIN "Problem" p ON p.id = n."problemId"
    WHERE (n."attemptedAt" AT TIME ZONE 'Asia/Kolkata')::date = ${date}::date
    ORDER BY n."attemptedAt" DESC, n.id DESC
  `;
  const activity: DayActivityResponse = { solved: [], revisions: [] };
  for (const { revision, ...attempt } of rows) {
    if (revision) activity.revisions.push(attempt);
    else activity.solved.push(attempt);
  }
  return activity;
}

type DashboardRow = Pick<DashboardResponse, "topics" | "recentAttempts" | "heatmap"> & {
  levels: { difficulty: Difficulty; solved: number; total: number }[];
  localDate: string;
  current: number;
  best: number;
};

export async function getDashboard(userId: string): Promise<DashboardResponse> {
  // One snapshot keeps all counts consistent if an attempt arrives during the request.
  const [row] = await prisma.$queryRaw<DashboardRow[]>`
    WITH calendar AS (
      SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date AS today
    ), numbered AS (
      SELECT id, "problemId", "attemptedAt",
        ("attemptedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day,
        row_number() OVER (PARTITION BY "problemId" ORDER BY "attemptedAt", id) AS "attemptNumber"
      FROM "Attempt"
      WHERE "userId" = ${userId}::uuid
    ), solved AS (
      SELECT "problemId" FROM numbered WHERE "attemptNumber" = 1
    ), levels AS (
      SELECT p.difficulty, count(s."problemId") AS solved, count(*) AS total
      FROM "Problem" p LEFT JOIN solved s ON s."problemId" = p.id
      GROUP BY p.difficulty
    ), by_topic AS (
      SELECT t.id, t.name, t.position, count(s."problemId") AS solved, count(pt."problemId") AS total
      FROM "Topic" t
      LEFT JOIN "ProblemTopic" pt ON pt."topicId" = t.id
      LEFT JOIN solved s ON s."problemId" = pt."problemId"
      GROUP BY t.id
    ), recent AS (
      SELECT n.id, n."problemId", p.title, p.difficulty, n."attemptNumber",
        to_char(n."attemptedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "attemptedAt"
      FROM numbered n JOIN "Problem" p ON p.id = n."problemId"
      ORDER BY n."attemptedAt" DESC, n.id DESC LIMIT 5
    ), daily AS (
      SELECT day, count(*) FILTER (WHERE "attemptNumber" = 1) AS solved,
        count(*) FILTER (WHERE "attemptNumber" > 1) AS revisions
      FROM numbered GROUP BY day
    ), runs AS (
      -- Subtracting the day index gives consecutive dates the same group key.
      SELECT max(day) AS last_day, count(*)::int AS length
      FROM (
        SELECT day, day - (row_number() OVER (ORDER BY day))::int AS start_key
        FROM daily WHERE day <= (SELECT today FROM calendar)
      ) active GROUP BY start_key
    )
    SELECT today::text AS "localDate",
      COALESCE((SELECT max(length) FROM runs WHERE last_day >= today - 1), 0) AS current,
      COALESCE((SELECT max(length) FROM runs), 0) AS best,
      COALESCE((SELECT jsonb_agg(levels) FROM levels), '[]') AS levels,
      COALESCE((SELECT jsonb_agg(to_jsonb(by_topic) - 'position' ORDER BY position) FROM by_topic), '[]') AS topics,
      COALESCE((SELECT jsonb_agg(recent ORDER BY "attemptedAt" DESC, id DESC) FROM recent), '[]') AS "recentAttempts",
      COALESCE((SELECT jsonb_agg(jsonb_build_object('date', day, 'solved', solved, 'revisions', revisions)
        ORDER BY day) FROM daily WHERE day BETWEEN today - 364 AND today), '[]') AS heatmap
    FROM calendar
  `;

  const progress: DashboardResponse["progress"] = {
    solved: 0,
    total: 0,
    difficulty: {
      EASY: { solved: 0, total: 0 },
      MEDIUM: { solved: 0, total: 0 },
      HARD: { solved: 0, total: 0 },
    },
  };
  for (const { difficulty, solved, total } of row.levels) {
    progress.difficulty[difficulty] = { solved, total };
    progress.solved += solved;
    progress.total += total;
  }

  const today = row.heatmap.find(day => day.date === row.localDate);
  return {
    progress,
    today: { solved: today?.solved ?? 0, revisions: today?.revisions ?? 0 },
    streak: { current: row.current, best: row.best },
    recentAttempts: row.recentAttempts,
    topics: row.topics,
    heatmap: row.heatmap,
  };
}

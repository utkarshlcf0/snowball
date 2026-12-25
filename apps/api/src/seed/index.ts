import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import type { Attempt, Problem, ProblemTopic, Topic } from "../generated/prisma/client.js";
import { prisma } from "../modules/common/database/index.js";

type Preview = {
  topics: Topic[];
  problems: Problem[];
  problemTopics: ProblemTopic[];
  attempts: (Pick<Attempt, "problemId" | "assistance" | "hiccups" | "notes"> & {
    sourceRow: number;
    sourceEvent: "solve" | "revision";
    date: string;
  })[];
};

// This one-time import accepts only the reviewed December 20 preview.
const reviewedHash = "95c484be9bf3f8bb296475522722337db3e922108c22dae9267c58ccc5fe7469";

async function readPreview() {
  const file = new URL("../../../../snowball-preview-trees.json", import.meta.url);
  const content = await readFile(file, "utf8");
  if (createHash("sha256").update(content).digest("hex") !== reviewedHash) {
    throw new Error("Preview differs from the reviewed snapshot. Review the changes before seeding.");
  }
  const preview: Preview = JSON.parse(content);
  return preview;
}

function importedAttempt(userId: string, event: Preview["attempts"][number]): Attempt {
  const { sourceRow, sourceEvent, date, problemId, assistance, hiccups, notes } = event;
  // A UUIDv8 per source event makes a retry with a different owner conflict too.
  const hex = createHash("sha256")
    .update(`snowball:striver-a2z:${sourceRow}:${sourceEvent}:${date}`)
    .digest("hex");
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  // The sheet has calendar dates only. Milliseconds preserve source order within a day.
  const attemptedAt = new Date(`${date}T00:00:00+05:30`);
  attemptedAt.setMilliseconds(sourceRow * 2 + Number(sourceEvent === "revision"));
  return { id, userId, problemId, attemptedAt, assistance, hiccups, notes };
}

function verify<T>(table: string, expected: T[], actual: T[], key: (row: T) => string | number) {
  const stored = new Map(actual.map(row => [key(row), row]));
  for (const row of expected) {
    if (!isDeepStrictEqual(row, stored.get(key(row)))) {
      throw new Error(`Conflicting or missing ${table} record ${key(row)}. Rolling back.`);
    }
  }
}

async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.hostname !== "127.0.0.1" || url.port !== "5433" || url.pathname !== "/snowball") {
    throw new Error("Expected the local Snowball database on port 5433");
  }
  const userId = process.argv[2];
  if (!userId) throw new Error("Pass the Snowball user UUID that owns this tracker.");

  const preview = await readPreview();
  const { topics, problemTopics } = preview;
  const problems = preview.problems.map(({ id, title, difficulty, practiceUrl }) =>
    ({ id, title, difficulty, practiceUrl }));
  const attempts = preview.attempts.map(event => importedAttempt(userId, event));

  return prisma.$transaction(async tx => {
    await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true } });
    // Upgrade the original Binary Trees catalog without changing existing problem IDs.
    const trees = problemTopics.filter(link => link.topicId === 13);
    const existing = await tx.problemTopic.findMany({
      where: { topicId: 13 }, orderBy: { position: "asc" },
    });
    const added = new Set([348, 349, 350, 351, 376, 377]);
    if (existing.length === trees.length - added.size) {
      const original = trees.filter(link => !added.has(link.problemId))
        .map((link, index) => ({ ...link, position: index + 1 }));
      if (!isDeepStrictEqual(existing, original)) throw new Error("Unexpected Binary Trees order");

      // Move later rows first to keep each position unique throughout the update.
      for (const link of existing.reverse()) {
        const target = trees.find(tree => tree.problemId === link.problemId);
        if (target && target.position !== link.position) {
          await tx.problemTopic.update({
            where: { topicId_problemId: { topicId: 13, problemId: link.problemId } },
            data: { position: target.position },
          });
        }
      }
      for (const { id, title } of problems.filter(problem => [344, 345, 346].includes(problem.id))) {
        await tx.problem.update({
          where: { id, title: title.replace("Recursive ", "") },
          data: { title },
        });
      }
    }

    const inserted = {
      topics: (await tx.topic.createMany({ data: topics, skipDuplicates: true })).count,
      problems: (await tx.problem.createMany({ data: problems, skipDuplicates: true })).count,
      problemTopics: (await tx.problemTopic.createMany({ data: problemTopics, skipDuplicates: true })).count,
      attempts: (await tx.attempt.createMany({ data: attempts, skipDuplicates: true })).count,
    };

    // A uniqueness conflict is a safe retry only when every stored field matches.
    verify("topic", topics, await tx.topic.findMany(), row => row.id);
    verify("problem", problems, await tx.problem.findMany(), row => row.id);
    verify("topic link", problemTopics, await tx.problemTopic.findMany(),
      row => `${row.topicId}/${row.problemId}`);
    const storedAttempts = await tx.attempt.findMany({
      where: { id: { in: attempts.map(attempt => attempt.id) } },
    });
    verify("attempt", attempts, storedAttempts, row => row.id);
    return inserted;
  }, { timeout: 15000 });
}

try {
  console.log("Verified the full preview. New rows inserted", await seed());
} finally {
  await prisma.$disconnect();
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import type { ProblemSearchResponse, TopicProblemsResponse, TopicsResponse } from "@snowball/shared";
import express from "express";
import { signAccessToken } from "../../common/accessToken/index.js";
import { prisma } from "../../common/database/index.js";
import { problemsRouter } from "../../problems/routes/index.js";
import { topicsRouter } from "../routes/index.js";

test("topic summaries and problems share solves and stars per user", async t => {
  process.env.JWT_SECRET = randomUUID();
  const server = express().use("/api/v1", topicsRouter, problemsRouter).listen(0, "127.0.0.1");
  const userId = randomUUID();
  const otherId = randomUUID();
  const ids = [userId, otherId];
  t.after(async () => {
    server.close();
    await prisma.attempt.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/v1/topics`;
  assert.equal((await fetch(url)).status, 401);
  await prisma.user.createMany({
    data: ids.map(id => ({ id, googleId: id, name: "Test", email: id + "@example.com" })),
  });
  async function read(id: string) {
    const response = await fetch(url, { headers: { Authorization: "Bearer " + await signAccessToken(id) } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const { topics }: TopicsResponse = await response.json();
    return topics;
  }

  const empty = await read(userId);
  assert.deepEqual(empty.map(topic => topic.id), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.equal(empty.reduce((sum, topic) => sum + topic.total, 0), 507);
  assert.ok(empty.every(topic => topic.solved === 0 && topic.starred === 0));

  // Trapping Rainwater appears in three topics. LRU Cache appears only in Stack & Queues.
  await prisma.attempt.createMany({
    data: [281, 281].map(problemId => ({
      id: randomUUID(), userId, problemId, assistance: "NONE" as const, hiccups: "NONE" as const,
    })),
  });
  await prisma.starredProblem.createMany({
    data: [{ userId, problemId: 281 }, { userId, problemId: 291 }],
  });
  const topics = await read(userId);
  assert.deepEqual(topics, empty.map(topic => {
    const solved = [3, 9, 10].includes(topic.id) ? 1 : 0;
    return { ...topic, solved, starred: topic.id === 9 ? 2 : solved };
  }));
  assert.deepEqual(await read(otherId), empty);

  await t.test("global title search is literal, distinct and scoped to the signed-in user", async () => {
    const search = new URL("/api/v1/problems/search", url);
    assert.equal((await fetch(search)).status, 401);
    const headers = { Authorization: "Bearer " + await signAccessToken(userId) };
    for (const suffix of ["", "?q=%20", "?q=a&q=b", "?q=%00"]) {
      assert.equal((await fetch(search.href + suffix, { headers })).status, 400);
    }
    async function find(q: string, id: string) {
      search.searchParams.set("q", q);
      const response = await fetch(search, { headers: { Authorization: "Bearer " + await signAccessToken(id) } });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const data: ProblemSearchResponse = await response.json();
      return data.problems;
    }
    const matches = await find("  TrApPiNg  ", userId);
    const shared = matches.filter(problem => problem.id === 281);
    assert.equal(shared.length, 1);
    assert.equal(shared[0]?.topicId, 3);
    assert.equal(shared[0]?.attemptCount, 2);
    assert.ok(shared[0]?.topicName);
    assert.deepEqual(await find("trapping", otherId), matches.map(problem => ({ ...problem, attemptCount: 0 })));
    assert.deepEqual(await find("unmatched%_string", otherId), []);
    assert.ok((await find("%", userId)).every(problem => problem.title.includes("%")));
  });

  await t.test("topic problems require authentication and a valid topic", async () => {
    assert.equal((await fetch(url + "/9/problems")).status, 401);
    const headers = { Authorization: "Bearer " + await signAccessToken(userId) };
    for (const id of ["0", "-1", "9x", "1.5", "2147483648"]) {
      assert.equal((await fetch(url + "/" + id + "/problems", { headers })).status, 400);
    }
    assert.equal((await fetch(url + "/2147483647/problems", { headers })).status, 404);
  });

  async function readProblems(id: string, topicId: number) {
    const response = await fetch(url + "/" + topicId + "/problems", {
      headers: { Authorization: "Bearer " + await signAccessToken(id) },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const { problems }: TopicProblemsResponse = await response.json();
    return problems;
  }

  await t.test("tree traversal approaches have independent progress in sheet order", async () => {
    const ids = [344, 345, 346, 348, 349, 350, 351, 376, 377];
    await prisma.attempt.create({
      data: { id: randomUUID(), problemId: 348, userId: otherId, assistance: "NONE", hiccups: "NONE" },
    });
    const rows = (await readProblems(otherId, 13)).filter(problem => ids.includes(problem.id));
    assert.deepEqual(rows.map(problem => problem.id), ids);
    assert.deepEqual(rows.filter(problem => problem.attemptCount).map(problem => problem.id), [348]);
  });

  await t.test("problems follow topic order and share progress across topics", async () => {
    for (const topicId of [3, 9, 10]) {
      const problems = await readProblems(userId, topicId);
      const links = await prisma.problemTopic.findMany({
        where: { topicId }, orderBy: { position: "asc" }, include: { problem: true },
      });
      assert.deepEqual(problems, links.map(({ problem: { id, title, difficulty } }) => ({
        id, title, difficulty,
        attemptCount: id === 281 ? 2 : 0,
        solved: id === 281,
        starred: id === 281 || id === 291,
      })));
    }
    const otherProblems = await readProblems(otherId, 9);
    assert.ok(otherProblems.some(problem => problem.id === 281));
    assert.ok(otherProblems.every(problem => !problem.solved && !problem.starred && problem.attemptCount === 0));
  });
});

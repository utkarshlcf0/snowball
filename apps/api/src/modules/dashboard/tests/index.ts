import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import type { DashboardResponse, DayActivityResponse } from "@snowball/shared";
import express from "express";
import { signAccessToken } from "../../common/accessToken/index.js";
import { prisma } from "../../common/database/index.js";
import { dashboardRouter } from "../routes/index.js";

test("dashboard activity and progress on the seeded local catalog", async t => {
  process.env.JWT_SECRET = randomUUID();
  const server = express().use("/api/v1", dashboardRouter).listen(0, "127.0.0.1");
  const userId = randomUUID();
  const otherId = randomUUID();
  t.after(async () => {
    server.close();
    const ids = [userId, otherId];
    await prisma.attempt.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/v1/dashboard`;
  assert.equal((await fetch(url)).status, 401);
  await prisma.user.createMany({
    data: [userId, otherId].map(id => ({ id, googleId: id, name: "Test", email: id + "@example.com" })),
  });
  const token = await signAccessToken(userId);
  const activityUrl = url + "/activity";
  const headers = { Authorization: "Bearer " + token };
  async function activity(date: string): Promise<DayActivityResponse> {
    const response = await fetch(activityUrl + "?date=" + date, { headers });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    return response.json();
  }
  async function read(): Promise<DashboardResponse> {
    const response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    return response.json();
  }

  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  const midnight = Date.parse(today + "T00:00:00+05:30");
  const day = 86_400_000;
  const attempt = (daysAgo: number) => ({
    id: randomUUID(), userId, problemId: 281, attemptedAt: new Date(midnight - daysAgo * day),
    assistance: "NONE" as const, hiccups: "NONE" as const,
  });
  await prisma.attempt.create({ data: { ...attempt(0), userId: otherId } });
  assert.equal((await fetch(activityUrl + "?date=" + today)).status, 401);
  for (const query of ["", "date=2026-02-29", "date=2026-13-01", "date=bad", "date=" + today + "&date=" + today]) {
    assert.equal((await fetch(activityUrl + "?" + query, { headers })).status, 400);
  }
  assert.deepEqual(await activity(today), { solved: [], revisions: [] });
  const empty = await read();
  assert.equal(empty.progress.solved, 0);
  assert.equal(empty.progress.total, 494);
  assert.equal(empty.topics.length, 18);
  assert.deepEqual(empty.topics.map(topic => topic.id), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.deepEqual(empty.streak, { current: 0, best: 0 });
  assert.deepEqual(empty.recentAttempts, []);
  assert.deepEqual(empty.heatmap, []);

  await prisma.attempt.createMany({ data: [368, 367, 366, 365, 364].map(attempt) });
  const old = await read();
  assert.deepEqual(old.streak, { current: 0, best: 5 });
  assert.equal(old.heatmap.length, 1);
  assert.equal(old.heatmap[0].revisions, 1);
  assert.equal(old.heatmap[0].solved, 0);

  await prisma.attempt.createMany({
    data: [attempt(2), { ...attempt(1), attemptedAt: new Date(midnight - 1) }],
  });
  const yesterday = await read();
  assert.deepEqual(yesterday.today, { solved: 0, revisions: 0 });
  assert.deepEqual(yesterday.streak, { current: 2, best: 5 });
  assert.deepEqual(yesterday.topics.filter(topic => topic.solved).map(topic => topic.id), [3, 9, 10]);

  const first = { ...attempt(0), problemId: 291 };
  const second = { ...attempt(0), problemId: 291 };
  await prisma.attempt.createMany({ data: [first, second] });
  const result = await read();
  assert.deepEqual(result.today, { solved: 1, revisions: 1 });
  assert.deepEqual(result.heatmap.at(-1), { date: today, solved: 1, revisions: 1 });
  assert.deepEqual(result.streak, { current: 3, best: 5 });
  assert.equal(result.progress.solved, 2);
  assert.equal(result.progress.difficulty.HARD.solved, 1);
  assert.equal(result.progress.difficulty.MEDIUM.solved, 1);
  assert.ok(!("revisions" in result.progress));
  assert.equal(result.recentAttempts.length, 5);
  assert.deepEqual(result.recentAttempts.map(a => a.attemptNumber), [2, 1, 7, 6, 5]);
  assert.deepEqual(result.recentAttempts[0], {
    id: [first.id, second.id].sort()[1], problemId: 291, title: "LRU Cache",
    difficulty: "MEDIUM", attemptedAt: new Date(midnight).toISOString(), attemptNumber: 2,
  });
  const [solveId, revisionId] = [first.id, second.id].sort();
  const lru = { problemId: 291, title: "LRU Cache" };
  assert.deepEqual(await activity(today), {
    solved: [{ id: solveId, ...lru }],
    revisions: [{ id: revisionId, ...lru }],
  });
  const previousDay = new Date(Date.parse(today) - day).toISOString().slice(0, 10);
  const prior = await activity(previousDay);
  assert.deepEqual(prior.solved, []);
  assert.deepEqual(prior.revisions.map(row => row.id), [result.recentAttempts[2].id]);

  const later = { ...attempt(0), problemId: 291, attemptedAt: new Date(midnight + 1) };
  await prisma.attempt.create({ data: later });
  assert.deepEqual((await activity(today)).revisions.map(row => row.id), [later.id, revisionId]);
});

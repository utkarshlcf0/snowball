import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import type { ProblemDetailResponse } from "@snowball/shared";
import express from "express";
import { signAccessToken } from "../../common/accessToken/index.js";
import { prisma } from "../../common/database/index.js";
import { problemsRouter } from "../routes/index.js";

test("problem details", async t => {
  process.env.JWT_SECRET = randomUUID();
  const server = express().use("/api/v1", problemsRouter).listen(0, "127.0.0.1");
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
  const url = `http://127.0.0.1:${address.port}/api/v1/problems/`;
  const headers = { Authorization: "Bearer " + await signAccessToken(userId) };
  const problemId = 291;

  await t.test("requires authentication and distinguishes invalid and missing IDs", async () => {
    assert.equal((await fetch(url + problemId)).status, 401);
    for (const id of ["0", "-1", "1.5", "3x", "2147483648"]) {
      assert.equal((await fetch(url + id, { headers })).status, 400);
    }
    assert.equal((await fetch(url + "2147483647", { headers })).status, 404);
  });

  await prisma.user.createMany({
    data: ids.map(id => ({ id, googleId: id, name: "Test", email: id + "@example.com" })),
  });
  const problem = await prisma.problem.findUniqueOrThrow({ where: { id: problemId } });
  async function read(id: string) {
    const response = await fetch(url + problemId, { headers: { Authorization: "Bearer " + await signAccessToken(id) } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const data: ProblemDetailResponse = await response.json();
    return data;
  }

  const empty = { ...problem, attemptCount: 0, revisionCount: 0, solved: false, starred: false, attempts: [] };
  await t.test("stars are independent, repeatable and private", async () => {
    const star = url + problemId + "/star";
    assert.equal((await fetch(star, { method: "PUT" })).status, 401);
    assert.equal((await fetch(url + "0/star", { headers, method: "PUT" })).status, 400);
    assert.equal((await fetch(url + "2147483647/star", { headers, method: "DELETE" })).status, 404);
    for (const method of ["PUT", "DELETE", "PUT"]) {
      const responses = await Promise.all([fetch(star, { method, headers }), fetch(star, { method, headers })]);
      for (const response of responses) {
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { starred: method === "PUT" });
      }
      assert.equal((await read(userId)).starred, method === "PUT");
      assert.deepEqual(await read(otherId), empty);
    }
  });
  await t.test("an unsolved problem can be starred", async () => {
    assert.deepEqual(await read(userId), { ...empty, starred: true });
  });

  const first = {
    id: randomUUID(), attemptedAt: "2026-12-10T01:00:00.000Z",
    assistance: "HINT", hiccups: "MAJOR", notes: "Private note",
  } as const;
  await prisma.attempt.create({ data: { ...first, userId, problemId } });
  await t.test("the initial solve is not a revision", async () => {
    assert.deepEqual(await read(userId), {
      ...problem, solved: true, starred: true, attemptCount: 1, revisionCount: 0,
      attempts: [{ ...first, attemptNumber: 1 }],
    });
  });

  await t.test("history is newest first with stable numbering and private to its owner", async () => {
    const revisions = [randomUUID(), randomUUID()].sort().map(id => ({
      id, attemptedAt: "2026-12-12T02:00:00.000Z", assistance: "NONE", hiccups: "MINOR", notes: null,
    } as const));
    await prisma.attempt.createMany({ data: revisions.map(row => ({ ...row, userId, problemId })) });
    assert.deepEqual(await read(userId), {
      ...problem, solved: true, starred: true, attemptCount: 3, revisionCount: 2,
      attempts: [
        { ...revisions[1], attemptNumber: 3 },
        { ...revisions[0], attemptNumber: 2 },
        { ...first, attemptNumber: 1 },
      ],
    });
    assert.deepEqual(await read(otherId), empty);
  });

  await t.test("attempts validate both ratings and deduplicate concurrent and repeated saves", async () => {
    const body = { id: randomUUID(), assistance: "SOLUTION", hiccups: "NONE", notes: "Two pointers" };
    function post(payload: unknown, id = problemId, auth = headers) {
      return fetch(url + id + "/attempts", {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
    }
    assert.equal((await fetch(url + problemId + "/attempts", { method: "POST" })).status, 401);
    for (const invalid of [
      { id: "bad" }, { hiccups: undefined }, { assistance: undefined }, { assistance: "INVALID" },
      { hiccups: "INVALID" }, { notes: 5 }, { userId: otherId }, { attemptedAt: first.attemptedAt },
    ]) {
      assert.equal((await post({ ...body, ...invalid })).status, 400);
    }
    assert.equal((await post(body, 2147483647)).status, 404);
    const results = await Promise.all([post(body), post(body)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 201]);
    for (const result of results) assert.deepEqual(await result.json(), { id: body.id });
    assert.equal((await post(body)).status, 200);
    for (const change of [{ notes: "changed" }, { assistance: "NONE" }, { hiccups: "MAJOR" }]) {
      assert.equal((await post({ ...body, ...change })).status, 409);
    }
    assert.equal((await post(body, 281)).status, 409);
    const other = { Authorization: "Bearer " + await signAccessToken(otherId) };
    assert.equal((await post(body, problemId, other)).status, 409);
    assert.deepEqual(await read(otherId), empty);
    assert.equal((await read(userId)).attemptCount, 4);
    const next = { ...body, id: randomUUID(), notes: undefined };
    assert.equal((await post(next, 281)).status, 201);
    assert.equal((await post(next, 281)).status, 200);
  });
});

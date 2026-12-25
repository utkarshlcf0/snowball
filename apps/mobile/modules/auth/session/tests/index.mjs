import assert from "node:assert/strict";
import { test } from "node:test";

test("mobile sessions", async t => {
  let stored = null;
  globalThis.__DEV__ = true;
  t.mock.module("expo-secure-store", {
    exports: {
      getItemAsync: async () => stored,
      setItemAsync: async (_, token) => { stored = token; },
      deleteItemAsync: async () => { stored = null; },
    },
  });
  const { restoreSession, endSession, getAuthenticated } = await import("../index.ts");
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Offline");
  });

  await t.test("no token skips networking", async () => {
    assert.equal(await restoreSession(), null);
    assert.equal(fetch.mock.callCount(), 0);
  });

  await t.test("offline and server errors preserve the saved token", async () => {
    stored = "old";
    await assert.rejects(restoreSession(), /Offline/);
    assert.equal(stored, "old");
    fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
    await assert.rejects(restoreSession());
    assert.equal(stored, "old");
  });

  await t.test("a profile failure preserves the replacement for retry", async () => {
    stored = "old";
    fetch.mock.mockImplementation(async url => {
      if (url.endsWith("/me")) throw new Error("Offline");
      return Response.json({ refreshToken: "rotated", accessToken: "access" });
    });
    await assert.rejects(restoreSession(), /Offline/);
    assert.equal(stored, "rotated");
  });

  await t.test("overlapping retries share one refresh and use the new access token", async () => {
    stored = "rotated";
    fetch.mock.resetCalls();
    const user = { id: "user", name: "Sam", email: "sam@example.org", avatarUrl: null };
    fetch.mock.mockImplementation(async (url, options) => {
      if (url.endsWith("/auth/refresh")) {
        assert.equal(options.method, "POST");
        assert.deepEqual(JSON.parse(options.body), { refreshToken: "rotated" });
        return Response.json({ refreshToken: "latest", accessToken: "fresh" });
      }
      assert.ok(url.endsWith("/me"));
      assert.equal(options.headers.Authorization, "Bearer fresh");
      assert.equal(stored, "latest");
      return Response.json(user);
    });
    const results = await Promise.all([restoreSession(), restoreSession()]);
    assert.equal(fetch.mock.callCount(), 2);
    for (const result of results) assert.deepEqual(result, { user, accessToken: "fresh" });
  });

  await t.test("a rejected refresh clears the saved token", async () => {
    stored = "expired";
    fetch.mock.mockImplementation(async () => new Response(null, { status: 401 }));
    assert.equal(await restoreSession(), null);
    assert.equal(stored, null);
  });

  await t.test("logout keeps the credential until the API confirms revocation", async () => {
    stored = "current";
    fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
    await assert.rejects(endSession());
    assert.equal(stored, "current");

    fetch.mock.mockImplementation(async (url, options) => {
      assert.ok(url.endsWith("/auth/logout"));
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { refreshToken: "current" });
      return new Response(null, { status: 204 });
    });
    await endSession();
    assert.equal(stored, null);
    assert.equal(await restoreSession(), null);
  });

  await t.test("logout waits for rotation and revokes the latest token", async () => {
    stored = "before";
    fetch.mock.mockImplementation(async (url, options) => {
      if (url.endsWith("/auth/refresh")) {
        return Response.json({ refreshToken: "after", accessToken: "new" });
      }
      if (url.endsWith("/me")) return Response.json({ id: "user" });
      assert.ok(url.endsWith("/auth/logout"));
      assert.deepEqual(JSON.parse(options.body), { refreshToken: "after" });
      return new Response(null, { status: 204 });
    });
    await Promise.all([restoreSession(), endSession()]);
    assert.equal(stored, null);
  });

  await t.test("dashboard retries an expired access token once", async () => {
    stored = "old";
    const user = { id: "sample" };
    const session = { user, accessToken: "expired" };
    const updates = [];
    fetch.mock.resetCalls();
    fetch.mock.mockImplementation(async (url, options) => {
      if (url.endsWith("/auth/refresh")) {
        return Response.json({ accessToken: "fresh", refreshToken: "rotated" });
      }
      if (url.endsWith("/me")) return Response.json(user);
      assert.ok(url.endsWith("/dashboard"));
      if (options.headers.Authorization === "Bearer expired") return new Response(null, { status: 401 });
      assert.equal(options.headers.Authorization, "Bearer fresh");
      return Response.json({ topics: [] });
    });
    const data = await getAuthenticated("dashboard", session, update => updates.push(update));
    assert.deepEqual(data, { topics: [] });
    assert.equal(fetch.mock.callCount(), 4);
    assert.equal(stored, "rotated");
    assert.deepEqual(updates, [{ user, accessToken: "fresh" }]);
  });

  await t.test("a refreshed session replays the exact POST only for the original account", async () => {
    const { authenticatedRequest } = await import("../index.ts");
    stored = "old";
    const session = { user: { id: "sample" }, accessToken: "expired" };
    const body = JSON.stringify({ id: "stable-id", notes: "same" });
    let owner = "other";
    let sent = 0;
    fetch.mock.mockImplementation(async (url, options) => {
      if (url.endsWith("/auth/refresh")) return Response.json({ accessToken: "fresh", refreshToken: "new" });
      if (url.endsWith("/me")) return Response.json({ id: owner });
      assert.equal(options.method, "POST");
      assert.equal(options.body, body);
      assert.equal(options.headers["Content-Type"], "application/json");
      if (options.headers.Authorization === "Bearer expired") return new Response(null, { status: 401 });
      sent++;
      return Response.json({ id: "stable-id" }, { status: 201 });
    });
    const save = () => authenticatedRequest("problems/1/attempts", session, () => {}, { method: "POST", body });
    await assert.rejects(save(), /Account changed/);
    assert.equal(sent, 0);
    owner = "sample";
    assert.deepEqual(await save(), { id: "stable-id" });
    assert.equal(sent, 1);
  });
});

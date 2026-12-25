import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test("pending attempts survive restarts, remain user-scoped and preserve the exact payload", async t => {
  const storage = new Map();
  const adapter = {
    getAllKeys: async () => [...storage.keys()],
    multiGet: async keys => keys.map(key => [key, storage.get(key)]),
    setItem: async (key, value) => storage.set(key, value),
    removeItem: async key => storage.delete(key),
  };
  t.mock.module("@react-native-async-storage/async-storage", { exports: { default: adapter } });
  t.mock.module("expo-crypto", { exports: { randomUUID } });
  const { queueAttempt, persist, readPending, removePending } = await import("../index.ts");
  const ratings = { assistance: "NONE", hiccups: "MINOR", notes: "Two pointers" };
  const entry = await queueAttempt("user", 1, "Problem", ratings);
  const another = await queueAttempt("user", 1, "Problem", ratings);
  assert.notEqual(entry.body.id, another.body.id);
  assert.deepEqual(entry.body, { ...ratings, id: entry.body.id });
  assert.deepEqual(await readPending("user2"), []);
  assert.deepEqual(await readPending("user"), [entry, another]);
  await persist("user", { ...another, rejected: true });
  await removePending("user", entry);
  assert.deepEqual(await readPending("user"), [{ ...another, rejected: true }]);
  adapter.setItem = async () => { throw new Error("Storage full"); };
  await assert.rejects(queueAttempt("user", 1, "Problem", ratings), /Storage full/);
  assert.equal(storage.size, 1);
});

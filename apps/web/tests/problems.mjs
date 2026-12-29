import assert from "node:assert/strict";
import { test } from "node:test";
import { filterProblems, matchingCount, statusFilters } from "../src/modules/problems/screens/ProblemsScreen/filters/index.ts";
import { persist, readPending, remove } from "../src/modules/problems/pending/index.ts";

test("status filters preserve sheet order and include starred unsolved problems", () => {
  const rows = [
    { id: 4, solved: false, starred: true },
    { id: 2, solved: true, starred: false },
    { id: 1, solved: true, starred: true },
  ];
  const topic = { total: 3, solved: 2, starred: 2 };
  const expected = { All: [4, 2, 1], Unsolved: [4], Solved: [2, 1], Starred: [4, 1] };
  for (const status of statusFilters) {
    const matches = filterProblems(rows, status);
    assert.deepEqual(matches.map(row => row.id), expected[status]);
    assert.equal(matches.length, matchingCount(topic, status));
  }
});

test("pending retries retain the original ID and payload only for their owner", t => {
  class Storage {
    getItem(key) { return this[key] ?? null; }
    setItem(key, value) { this[key] = value; }
    removeItem(key) { delete this[key]; }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: new Storage() });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  const entry = {
    problemId: 2, title: "Tree",
    body: { id: crypto.randomUUID(), assistance: "HINT", hiccups: "NONE", notes: "remember" },
  };
  persist("a", entry);
  persist("a", entry);
  assert.deepEqual(readPending("a"), [entry]);
  assert.deepEqual(readPending("ab"), []);
  persist("ab", entry);
  remove("a", entry);
  assert.deepEqual(readPending("a"), []);
  assert.deepEqual(readPending("ab"), [entry]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { filterProblems, matchingCount } from "../index.ts";

const problems = [
  { id: 8, solved: true, starred: true },
  { id: 4, solved: false, starred: true },
  { id: 7, solved: true, starred: false },
  { id: 1, solved: false, starred: false },
  { id: 2, solved: false, starred: false },
];

test("status counts match cached rows in sheet order, independently of stars", () => {
  const topic = { total: 5, solved: 2, starred: 2 };
  const expected = { All: [8, 4, 7, 1, 2], Unsolved: [4, 1, 2], Solved: [8, 7], Starred: [8, 4] };
  for (const [status, ids] of Object.entries(expected)) {
    assert.equal(matchingCount(topic, status), ids.length);
    assert.deepEqual(filterProblems(problems, status).map(problem => problem.id), ids);
  }
});

test("topic counts identify empty groups before loading problems", () => {
  const topic = { total: 4, solved: 4, starred: 0 };
  assert.equal(matchingCount(topic, "Unsolved"), 0);
  assert.equal(matchingCount(topic, "Starred"), 0);
  assert.equal(matchingCount({ ...topic, solved: 0 }, "Solved"), 0);
});

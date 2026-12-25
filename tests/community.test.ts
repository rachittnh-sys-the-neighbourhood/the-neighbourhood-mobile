import assert from "node:assert/strict";
import { test } from "node:test";
import { isExample, isInventedReply, isRetiredSeed, withExamplesLast } from "../lib/communityExamples.ts";

const seed = (n: number) => `c0000000-0000-4000-8000-00000000000${n}`;

test("three seeded threads are examples, the other five are retired", () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map(seed);
  assert.deepEqual(all.filter(isExample), [seed(1), seed(3), seed(8)]);
  assert.equal(all.filter(isRetiredSeed).length, 5);
});

test("a real thread or reply is never treated as seeded", () => {
  const real = "7a906b98-deb7-4fff-a82b-98ac93c055e9";
  assert.equal(isExample(real) || isRetiredSeed(real) || isInventedReply(real), false);
});

test("examples follow real threads and go once there are five", () => {
  const ex = { is_example: true };
  const real = (n: number) => Array.from({ length: n }, () => ({ is_example: false }));
  assert.deepEqual(withExamplesLast([ex, ...real(4)]), [...real(4), ex]);
  assert.deepEqual(withExamplesLast([ex, ...real(5)]), real(5));
  assert.deepEqual(withExamplesLast([ex]), [ex]);
});

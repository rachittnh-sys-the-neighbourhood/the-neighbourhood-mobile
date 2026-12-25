import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  expertErrorMessage,
  formProblem,
  inviteMessage,
  inviteUrl,
  replyAuthorLabel,
} from "../lib/expertRules.ts";

test("someone with no child is never called a parent", () => {
  assert.equal(replyAuthorLabel(-1), "Community member");
  assert.equal(replyAuthorLabel(0), "Parent of 0m old");
});

test("the form names the first thing missing", () => {
  const full = { fullName: "Dr Asha Rao", registration: "KMC 1", council: "KMC", contact: "a@b.co" };
  assert.equal(formProblem(full), null);
  assert.match(formProblem({ ...full, registration: "  " })!, /registration number/);
});

test("the invite message carries the link", () => {
  const url = inviteUrl("https://example.test", "abc");
  assert.equal(url, "https://example.test/expert?invite=abc");
  assert.ok(inviteMessage(url).includes(url));
});

test("every refusal the database can give has its own wording", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/20261225100000_expert_verification.sql", import.meta.url),
    "utf8"
  );
  const fallback = expertErrorMessage(new Error("something else"));
  const codes = [...sql.matchAll(/raise exception '(\w+)'/g)].map((m) => m[1]);
  assert.ok(codes.length > 8);
  for (const code of new Set(codes)) {
    if (code === "not_found") continue;
    assert.notEqual(expertErrorMessage(new Error(`x: ${code}`)), fallback, code);
  }
});

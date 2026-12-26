import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { reasonLabels, REPORT_REASONS, reportErrorMessage, reportThanks, separateTitle } from "../lib/reportRules.ts";

const sql = readFileSync(
  new URL("../supabase/migrations/20261226090000_community_report_review.sql", import.meta.url),
  "utf8"
);

test("every reason offered is one the database accepts", () => {
  const accepted = sql.match(/p_reason not in \(([^)]*)\)/)![1];
  for (const { reason } of REPORT_REASONS) assert.ok(accepted.includes(`'${reason}'`), reason);
});

test("only a danger report mentions the emergency number", () => {
  for (const { reason } of REPORT_REASONS) {
    assert.equal(reportThanks(reason).includes("112"), reason === "danger");
  }
});

test("older reports still read sensibly", () => {
  assert.equal(reasonLabels(["escalated", "none"]), "Marked urgent, No reason given");
});

test("refusals are explained, anything else blames the connection", () => {
  assert.match(reportErrorMessage(new Error("reports.list: not_allowed")), /admin/);
  assert.match(reportErrorMessage(null), /connection/);
});

test("a title that isn't just the start of the question is shown", () => {
  assert.equal(separateTitle("How long should she…", "How long should she nap?"), null);
  assert.equal(separateTitle("Buy my syrup", "Hello all"), "Buy my syrup");
});

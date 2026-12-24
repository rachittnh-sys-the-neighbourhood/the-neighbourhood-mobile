import assert from "node:assert/strict";
import { test } from "node:test";
import { planVisitReminders } from "../lib/vaccineReminders.ts";
import { unconfirmedTitle, vaccineStatus } from "../lib/vaccineStatus.ts";

const dose = (id: string, vaccine_name: string, age_days: number, tier = "essential") =>
  ({ id, vaccine_name, dose_label: "", age_days, age_label: `${age_days}d`, tier }) as any;

const schedule = [
  dose("bcg", "BCG", 0),
  dose("penta1", "Pentavalent", 42),
  dose("rota1", "Rotavirus", 42),
  dose("flu", "Influenza", 183, "recommended"),
  dose("mmr1", "MMR", 274, "recommended"),
  dose("mr1", "Measles & Rubella (MR)", 274),
  dose("mr2", "Measles & Rubella (MR)", 487),
];
const ids = (items: { id: string }[]) => items.map((item) => item.id);

test("earlier essential doses surface even when a future dose exists", () => {
  const status = vaccineStatus(schedule, new Set(), 130);
  assert.deepEqual(ids(status.unconfirmed), ["bcg", "penta1", "rota1"]);
  assert.equal(status.upcoming?.id, "flu");
});

test("recording them clears them", () => {
  const status = vaccineStatus(schedule, new Set(["bcg", "penta1", "rota1"]), 130);
  assert.equal(status.unconfirmed.length, 0);
});

test("a dose due today is upcoming, not earlier", () => {
  const status = vaccineStatus(schedule, new Set(["bcg"]), 42);
  assert.equal(status.unconfirmed.length, 0);
  assert.equal(status.upcoming?.id, "penta1");
});

test("optional doses are never raised as unmarked", () => {
  const status = vaccineStatus(schedule, new Set(["bcg", "penta1", "rota1"]), 250);
  assert.equal(status.unconfirmed.length, 0);
});

test("an MMR dose covers one MR dose, not both", () => {
  const given = new Set(["bcg", "penta1", "rota1", "mmr1"]);
  assert.deepEqual(ids(vaccineStatus(schedule, given, 600).unconfirmed), ["mr2"]);
});

test("nothing left means nothing upcoming", () => {
  const status = vaccineStatus(schedule, new Set(ids(schedule)), 9000);
  assert.deepEqual(status, { unconfirmed: [], upcoming: null });
});

test("title agrees with its count", () => {
  assert.match(unconfirmedTitle(1), /^1 earlier dose isn't/);
  assert.match(unconfirmedTitle(3), /^3 earlier doses aren't/);
});

test("one reminder per visit, future only, capped", () => {
  const now = new Date("2026-01-10T12:00:00");
  const visits = planVisitReminders(schedule, new Set(["flu"]), "2026-01-01", now);
  assert.deepEqual(visits.map((v) => v.ageDays), [42, 274, 487]);
  assert.deepEqual(visits[0].vaccines, ["Pentavalent", "Rotavirus"]);
  assert.equal(planVisitReminders(schedule, new Set(), "2026-01-01", now, 2).length, 2);
});

import type { VaccinationScheduleItem } from "./db/types";

/**
 * What a parent should hear about vaccines right now. Pure, so Home, the
 * Child hub and the Vaccinations screen can't drift apart: each used to
 * carry its own copy of "next dose at or after today", which quietly hid
 * every earlier unrecorded dose as soon as any future one existed.
 */
type Dose = Pick<
  VaccinationScheduleItem,
  "id" | "vaccine_name" | "dose_label" | "age_days" | "age_label" | "tier"
>;

/**
 * The government and IAP schedules use different products for the same
 * protection, so a child following the private schedule never receives the
 * government-named dose. Without this, their card would never clear.
 * NEEDS PAEDIATRICIAN REVIEW along with the schedule itself.
 */
const COVERED_BY: Record<string, string> = {
  "Fractional IPV (fIPV)": "Inactivated Polio Vaccine (IPV)",
  "Measles & Rubella (MR)": "MMR",
  DPT: "DTwP / DTaP",
  "Tetanus & adult Diphtheria (Td)": "Tdap",
};
/** The two schedules place the same booster up to ~6 months apart. */
const EQUIVALENT_WINDOW_DAYS = 200;

/** Ids of essential doses satisfied by a recorded private-schedule dose.
 *  Each recorded dose covers only the single nearest essential one. */
function coveredByEquivalent(schedule: Dose[], recordedIds: Set<string>): Set<string> {
  const covered = new Set<string>();
  for (const [essentialName, equivalentName] of Object.entries(COVERED_BY)) {
    const essentials = schedule.filter(
      (d) => d.tier === "essential" && d.vaccine_name === essentialName
    );
    for (const given of schedule) {
      if (given.vaccine_name !== equivalentName || !recordedIds.has(given.id)) continue;
      const nearest = [...essentials].sort(
        (a, b) => Math.abs(a.age_days - given.age_days) - Math.abs(b.age_days - given.age_days)
      )[0];
      if (nearest && Math.abs(nearest.age_days - given.age_days) <= EQUIVALENT_WINDOW_DAYS) {
        covered.add(nearest.id);
      }
    }
  }
  return covered;
}

export type VaccineStatus<T extends Dose> = {
  /** Essential doses whose age has passed with nothing recorded as given.
   *  They may well have been given; the app only knows they aren't marked. */
  unconfirmed: T[];
  /** The next dose due today or later that isn't recorded. */
  upcoming: T | null;
};

export function vaccineStatus<T extends Dose>(
  schedule: T[],
  recordedIds: Set<string>,
  ageDays: number
): VaccineStatus<T> {
  const covered = coveredByEquivalent(schedule, recordedIds);
  const open = schedule
    .filter((d) => !recordedIds.has(d.id) && !covered.has(d.id))
    .sort((a, b) => a.age_days - b.age_days);
  return {
    unconfirmed: open.filter((d) => d.tier === "essential" && d.age_days < ageDays),
    upcoming: open.find((d) => d.age_days >= ageDays) ?? null,
  };
}

/** Whole days since birth, from a YYYY-MM-DD date of birth. */
export function ageInDays(dateOfBirth: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(`${dateOfBirth}T00:00:00`).getTime()) / 86_400_000);
}

/** "1 earlier dose isn't marked yet" / "8 earlier doses aren't marked yet" */
export function unconfirmedTitle(count: number): string {
  return count === 1
    ? "1 earlier dose isn't marked yet"
    : `${count} earlier doses aren't marked yet`;
}

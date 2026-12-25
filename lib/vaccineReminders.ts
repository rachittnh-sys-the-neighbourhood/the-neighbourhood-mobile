import type { VaccinationScheduleItem } from "./db/types";

type Dose = Pick<VaccinationScheduleItem, "id" | "vaccine_name" | "age_days">;

export type VisitReminder = { ageDays: number; date: Date; vaccines: string[] };

/**
 * One reminder per clinic visit rather than per dose: the six-week visit
 * alone is six doses, which used to mean six separate notifications at the
 * same minute. The cap also matters: iOS keeps only 64 pending
 * notifications per app and silently drops the rest.
 */
export function planVisitReminders(
  schedule: Dose[],
  recordedIds: Set<string>,
  dateOfBirth: string,
  now: Date = new Date(),
  maxVisits = 12
): VisitReminder[] {
  const byAge = new Map<number, string[]>();
  for (const dose of schedule) {
    if (recordedIds.has(dose.id)) continue;
    const names = byAge.get(dose.age_days) ?? [];
    if (!names.includes(dose.vaccine_name)) names.push(dose.vaccine_name);
    byAge.set(dose.age_days, names);
  }
  const birthNineAm = new Date(`${dateOfBirth}T09:00:00`).getTime();
  return [...byAge.entries()]
    .map(([ageDays, vaccines]) => ({
      ageDays,
      vaccines,
      date: new Date(birthNineAm + ageDays * 86_400_000),
    }))
    .filter((visit) => visit.date.getTime() > now.getTime())
    .sort((a, b) => a.ageDays - b.ageDays)
    .slice(0, maxVisits);
}

export function visitReminderText(childName: string, vaccines: string[]) {
  return {
    title: `${childName}'s vaccines are due`,
    body: `Due today on the recommended schedule: ${vaccines.join(", ")}. Your paediatrician has the final word.`,
  };
}

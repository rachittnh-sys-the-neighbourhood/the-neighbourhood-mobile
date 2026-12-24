import { useCallback, useEffect, useRef, useState } from "react";
import * as motherPlans from "./db/motherPlans";
import type { MotherActivityCategory, MotherDailyPlan } from "./db/types";
import { useToday } from "./useToday";

/**
 * Owns the mother's own daily recovery plan: fetch and swap.
 *
 * Deliberately lighter than useTodaysPlan (the child's equivalent) — no
 * offline cache or completion tracking, since this is a suggestion list a
 * mother reads, not something she checks off. If that changes, this is
 * the place to add it.
 */
export type TodaysMotherPlanState = {
  plan: MotherDailyPlan | null;
  loading: boolean;
  error: string | null;
  swapping: MotherActivityCategory | null;
  swap: (category: MotherActivityCategory) => Promise<void>;
  /** The companion thread's own "Something else" -- goes through
   *  swap_mother_physical_recovery_activity rather than the generic
   *  per-category swap, so it never crosses effort_level or dosing shape.
   *  See motherPlans.swapPhysicalRecoveryActivity. */
  swappingPhysicalRecovery: boolean;
  swapPhysicalRecovery: () => Promise<void>;
};

/**
 * `refreshKey` changes whenever something that shapes the plan changes on
 * the server (the baby's NICU status, the blood pressure answer). The
 * database clears today's plan when that happens, so the hook refetches
 * rather than showing the old one until tomorrow.
 */
export function useTodaysMotherPlan(
  profileId: string | null,
  refreshKey: string = ""
): TodaysMotherPlanState {
  const [plan, setPlan] = useState<MotherDailyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<MotherActivityCategory | null>(null);
  const [swappingPhysicalRecovery, setSwappingPhysicalRecovery] = useState(false);

  const today = useToday();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const fresh = await motherPlans.getTodaysMotherPlan(profileId);
      if (alive.current) {
        setPlan(fresh);
        setError(null);
      }
    } catch (err) {
      if (alive.current) {
        setError(err instanceof Error ? err.message : "We couldn't load today's recovery activities.");
      }
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [profileId, refreshKey, today]);

  useEffect(() => {
    void load();
  }, [load]);

  const swap = useCallback(
    async (category: MotherActivityCategory) => {
      if (!profileId) return;
      setSwapping(category);
      try {
        const updated = await motherPlans.swapMotherCategory(profileId, category);
        if (alive.current) setPlan(updated);
      } catch {
        // Keep the current activity on screen rather than showing an error.
      } finally {
        if (alive.current) setSwapping(null);
      }
    },
    [profileId]
  );

  const swapPhysicalRecovery = useCallback(async () => {
    if (!profileId) return;
    setSwappingPhysicalRecovery(true);
    try {
      const updated = await motherPlans.swapPhysicalRecoveryActivity(profileId);
      if (alive.current) setPlan(updated);
    } catch {
      // Keep the current activity on screen rather than showing an error.
    } finally {
      if (alive.current) setSwappingPhysicalRecovery(false);
    }
  }, [profileId]);

  return { plan, loading, error, swapping, swap, swappingPhysicalRecovery, swapPhysicalRecovery };
}

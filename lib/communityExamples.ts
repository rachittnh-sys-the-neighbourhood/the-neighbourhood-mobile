import type { Discussion } from "./db/communityTypes";

/**
 * The starter threads seeded with Community. They were written by us, not by
 * parents or professionals, so the few we keep are always labelled as
 * examples and the rest are never shown.
 *
 * Recognised by their fixed seed ids rather than by a null author, because a
 * real parent's thread can also lose its author if their account is removed.
 */
const SEED_THREAD = /^c0000000-0000-4000-8000-/;
const SEED_PARENT_REPLY = /^a0000000-0000-4000-8000-/;

const EXAMPLE_IDS = new Set([
  "c0000000-0000-4000-8000-000000000001", // fighting naps
  "c0000000-0000-4000-8000-000000000003", // pointing
  "c0000000-0000-4000-8000-000000000008", // newborn day/night confusion
]);

/** Enough real conversations that examples would only be in the way. */
const ENOUGH_REAL_THREADS = 5;

export const EXAMPLE_NOTE =
  "This is an example written by The Neighbourhood to show how Community works. It isn’t from a real parent or doctor.";

export function isExample(threadId: string): boolean {
  return EXAMPLE_IDS.has(threadId);
}

/** Seeded threads we no longer show anywhere. */
export function isRetiredSeed(threadId: string): boolean {
  return SEED_THREAD.test(threadId) && !isExample(threadId);
}

/** Replies from invented parents, describing things nobody went through. */
export function isInventedReply(replyId: string): boolean {
  return SEED_PARENT_REPLY.test(replyId);
}

/** Real threads first; examples follow only while the feed is quiet. */
export function withExamplesLast<T extends Pick<Discussion, "is_example">>(threads: T[]): T[] {
  const real = threads.filter((t) => !t.is_example);
  if (real.length >= ENOUGH_REAL_THREADS) return real;
  return [...real, ...threads.filter((t) => t.is_example)];
}

/** Words and small rules for expert verification, kept free of app imports so
 *  they can be tested directly. */

export type ExpertStatus =
  | "pending"
  | "needs_info"
  | "approved"
  | "declined"
  | "withdrawn"
  | "expired";

export const PROFESSION_LABEL: Record<string, string> = { paediatrician: "Paediatrician" };

/** Stored as the child age on replies from someone with no child here, so
 *  they are never described as "Parent of 12m old". */
export const NOT_A_PARENT = -1;

export function replyAuthorLabel(childAgeMonths: number): string {
  return childAgeMonths < 0 ? "Community member" : `Parent of ${childAgeMonths}m old`;
}

export function inviteUrl(origin: string, token: string): string {
  return `${origin}/expert?invite=${encodeURIComponent(token)}`;
}

export function inviteMessage(url: string): string {
  return (
    "Hello! We'd love you to answer parents' questions as a paediatrician on The Neighbourhood. " +
    `This link is just for you and works once, within 14 days: ${url}`
  );
}

export type ExpertForm = { fullName: string; registration: string; council: string; contact: string };

/** The first thing to fix, or null when the form can be sent. */
export function formProblem(form: ExpertForm): string | null {
  const len = (value: string) => value.trim().length;
  if (len(form.fullName) < 3) return "Please add your full name.";
  if (len(form.registration) < 2) return "Please add your registration number.";
  if (len(form.council) < 2) return "Please add the council you're registered with.";
  if (len(form.contact) < 5) return "Please add a clinic phone number or work email.";
  return null;
}

const MESSAGES: Record<string, string> = {
  invite_not_valid: "This invite has already been used or has expired. Please ask us for a new one.",
  already_submitted: "We already have your details, so there's nothing more to send.",
  sign_in_required: "Please sign in with Google or Apple first.",
  separate_account_needed:
    "This account already belongs to a family. Please use a different Google or Apple account.",
  not_allowed: "Only an admin can do that.",
  details_changed: "They've sent new details since you opened this. Check the new ones first.",
  not_possible_now: "This has already changed. Refresh to see the latest.",
  note_required: "Please write what you need from them.",
  cannot_review_yourself: "You can't review your own application.",
};

/** Turns a database refusal into something a person can act on. */
export function expertErrorMessage(err: unknown): string {
  const text = err instanceof Error ? err.message : "";
  const key = Object.keys(MESSAGES).find((k) => text.includes(k));
  return key ? MESSAGES[key] : "That didn't go through. Check your connection and try again.";
}

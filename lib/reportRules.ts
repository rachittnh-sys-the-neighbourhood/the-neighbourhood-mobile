/** Words and small rules for reporting posts, kept free of app imports so they
 *  can be tested directly. */

export type ReportReason = "danger" | "unsafe_advice" | "unkind" | "private" | "spam";

export const REPORT_REASONS: { reason: ReportReason; label: string }[] = [
  { reason: "unsafe_advice", label: "Unsafe health advice" },
  { reason: "unkind", label: "Unkind or abusive" },
  { reason: "private", label: "Shares private details" },
  { reason: "spam", label: "Spam or selling" },
  { reason: "danger", label: "Someone may be in danger" },
];

/** What the parent reads once a report has been sent. */
export function reportThanks(reason: ReportReason): string {
  return reason === "danger"
    ? "Thank you. We'll look at this first, but we can't respond straight away. If someone is in danger now, please call 112."
    : "Thank you. We'll look at this, and you won't see it any more.";
}

/** The app makes a title from the start of the question, so it is only worth
 *  showing the admin when it says something the text doesn't. */
export function separateTitle(title: string, body: string): string | null {
  return body.startsWith(title.replace(/…$/, "")) ? null : title;
}

/** Reasons as the admin reads them, including the two older kinds. */
export function reasonLabels(reasons: string[]): string {
  const known: Record<string, string> = {
    ...Object.fromEntries(REPORT_REASONS.map((r) => [r.reason, r.label])),
    escalated: "Marked urgent",
    none: "No reason given",
  };
  return reasons.map((r) => known[r] ?? r).join(", ");
}

export function reportErrorMessage(err: unknown): string {
  const text = err instanceof Error ? err.message : "";
  if (text.includes("not_allowed")) return "Only an admin can do that.";
  if (text.includes("not_found")) return "This post has been deleted. Refresh to see the latest.";
  return "That didn't go through. Check your connection and try again.";
}

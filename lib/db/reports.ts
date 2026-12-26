import { supabase, unwrap, unwrapMaybe } from "./client";

/**
 * The admin's side of reported posts. Every call goes through a database
 * function that checks who is asking (20261226090000_community_report_review.sql).
 */

export type ReportedPost = {
  discussion_id: string;
  /** Null when the question itself was reported. */
  reply_id: string | null;
  is_open: boolean;
  reporters: number;
  urgent: boolean;
  reasons: string[];
  last_reported_at: string | null;
  last_action: ReportDecision | null;
  decided_at: string | null;
  question: string;
  body: string;
  child_age_months: number;
  posted_at: string;
  is_hidden: boolean;
  question_hidden: boolean;
  expert_name: string | null;
  author_hidden_before: number;
};

export type ReportDecision = "hide" | "keep" | "restore";

/** How many posts are waiting, or null for anyone who isn't an admin. */
export async function reportCount(): Promise<number | null> {
  const { data, error } = await supabase.rpc("report_review_count");
  return error ? null : (data as number | null);
}

export async function listReported(): Promise<ReportedPost[]> {
  return unwrap<ReportedPost[]>("reports.list", await supabase.rpc("list_reported_posts"));
}

export async function decideReported(post: ReportedPost, action: ReportDecision): Promise<void> {
  unwrapMaybe(
    "reports.decide",
    await supabase.rpc("decide_reported_post", {
      p_discussion_id: post.discussion_id,
      p_reply_id: post.reply_id,
      p_action: action,
      p_seen_at: post.last_reported_at,
    })
  );
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ExpertForm, ExpertStatus } from "../expertRules";
import { supabase, unwrap, unwrapMaybe } from "./client";

/**
 * Expert verification. Everything goes through database functions that check
 * who is asking (see 20261225100000_expert_verification.sql); the screens
 * only decide what to show.
 */

export type ExpertBadge = { user_id: string; full_name: string; profession: string; checked_at: string };

export type MyApplication = {
  full_name: string;
  registration_number: string;
  council: string;
  contact: string;
  status: ExpertStatus;
  note: string | null;
};

export type AdminExpert = Omit<MyApplication, "status"> & {
  user_id: string;
  profession: string;
  status: Exclude<ExpertStatus, "expired">;
  submitted_at: string;
  decided_at: string | null;
  expires_at: string | null;
  email: string | null;
  invited_as: string | null;
  same_registration: boolean;
};

export type AdminInvite = { id: string; label: string; expires_at: string };
export type InviteState = "open" | "used" | "expired" | "unknown";
export type Decision = "approve" | "needs_info" | "decline" | "withdraw";

/** Who among these authors is an approved expert right now. A failure means
 *  no badges, never a feed that won't load. */
export async function getBadges(userIds: (string | null)[]): Promise<Map<string, ExpertBadge>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))];
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc("get_expert_badges", { p_user_ids: ids });
  if (error) return new Map();
  return new Map(((data ?? []) as ExpertBadge[]).map((b) => [b.user_id, b]));
}

export async function checkInvite(token: string): Promise<InviteState> {
  return unwrap<InviteState>(
    "experts.checkInvite",
    await supabase.rpc("check_expert_invite", { p_token: token })
  );
}

export async function myApplication(): Promise<MyApplication | null> {
  return unwrapMaybe<MyApplication>(
    "experts.myApplication",
    await supabase.rpc("my_expert_application")
  );
}

export async function submitApplication(form: ExpertForm, token: string | null): Promise<void> {
  unwrapMaybe(
    "experts.submitApplication",
    await supabase.rpc("submit_expert_application", {
      p_full_name: form.fullName,
      p_registration_number: form.registration,
      p_council: form.council,
      p_contact: form.contact,
      p_token: token,
    })
  );
}

/** How many applications are waiting, or null for anyone who isn't an admin. */
export async function reviewCount(): Promise<number | null> {
  const { data, error } = await supabase.rpc("expert_review_count");
  return error ? null : (data as number | null);
}

export async function listForAdmin(): Promise<{ experts: AdminExpert[]; invites: AdminInvite[] }> {
  return unwrap("experts.listForAdmin", await supabase.rpc("list_expert_admin"));
}

export async function createInvite(label: string): Promise<string> {
  return unwrap<string>(
    "experts.createInvite",
    await supabase.rpc("create_expert_invite", { p_label: label })
  );
}

export async function cancelInvite(id: string): Promise<void> {
  unwrapMaybe("experts.cancelInvite", await supabase.rpc("revoke_expert_invite", { p_invite_id: id }));
}

export async function decide(expert: AdminExpert, action: Decision, note?: string): Promise<void> {
  unwrapMaybe(
    "experts.decide",
    await supabase.rpc("decide_expert", {
      p_user_id: expert.user_id,
      p_action: action,
      p_submitted_at: expert.submitted_at,
      p_note: note ?? null,
    })
  );
}

// Google sign-in on the web reloads the whole app, which would lose the
// invite in the address, so it waits here until the form has been sent.
const INVITE_KEY = "tn.expertInvite";

export async function rememberInvite(token: string): Promise<void> {
  await AsyncStorage.setItem(INVITE_KEY, token).catch(() => {});
}
export async function rememberedInvite(): Promise<string | null> {
  return AsyncStorage.getItem(INVITE_KEY).catch(() => null);
}
export async function forgetInvite(): Promise<void> {
  await AsyncStorage.removeItem(INVITE_KEY).catch(() => {});
}

/**
 * supabase-js treats a rate-limited (429) token refresh as proof that the
 * session is dead and deletes it. For a family with no sign-in attached,
 * that stored token is the only key to their data, so a busy shared mobile
 * network could lock them out for good. Reporting it as 503 makes the SDK
 * keep the session and retry instead.
 */
export const refreshSafeFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.status !== 429) return response;
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes("/auth/v1/token") || !url.includes("grant_type=refresh_token")) return response;
  return new Response("{}", { status: 503, headers: { "Content-Type": "application/json" } });
};

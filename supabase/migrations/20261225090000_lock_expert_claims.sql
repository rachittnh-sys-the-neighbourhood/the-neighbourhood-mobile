-- Only the platform may say a reply comes from an expert.
--
-- The original policies checked that the author was the signed-in user but
-- not what the reply said about them, so the expert columns could be filled
-- in by anyone calling the API directly. App users can now only write plain
-- replies, and can't edit one into an expert reply afterwards.
alter policy "insert own replies" on community_replies
with
  check (
    author_id = auth.uid ()
    and is_expert = false
    and is_verified = false
    and expert_name is null
    and credential is null
  );

alter policy "update own replies" on community_replies
with
  check (
    author_id = auth.uid ()
    and is_expert = false
    and is_verified = false
    and expert_name is null
    and credential is null
  );

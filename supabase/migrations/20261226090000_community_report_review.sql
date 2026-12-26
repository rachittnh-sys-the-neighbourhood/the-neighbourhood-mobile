-- Reviewing reported posts: parent reports -> admin list -> hide or keep.
--
-- Safe to apply before the app update: the version already in use only files
-- reports with (reporter_id, discussion_id, reason), which still works.

-- A report is about a question, or about one reply inside it.
alter table community_reports
add column reply_id uuid references community_replies (id) on delete cascade,
add column resolved_at timestamptz;

create index community_reports_open_idx on community_reports (created_at) where resolved_at is null;

-- Reporters can't write or read the review columns.
revoke all on community_reports from anon, authenticated;
grant insert (reporter_id, discussion_id, reason) on community_reports to authenticated;
grant select (id, reporter_id, discussion_id, reply_id, reason, created_at) on community_reports to authenticated;

-- Hidden now means hidden in the database, not only left out by the app.
alter policy "read discussions" on community_discussions using (not is_hidden);
alter policy "read replies" on community_replies using (not is_hidden);

-- The author could otherwise un-hide a post, or rewrite one after it was
-- reviewed. Marking a question resolved is the only edit the app makes.
revoke update on community_discussions, community_replies from anon, authenticated;
grant update (is_resolved) on community_discussions to authenticated;

-- Who decided what, and when. No policies: read only through the list below.
create table community_moderation (
  id bigint generated always as identity primary key,
  discussion_id uuid not null references community_discussions (id) on delete cascade,
  reply_id uuid references community_replies (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('hide', 'keep', 'restore')),
  created_at timestamptz not null default now()
);

create index community_moderation_target_idx on community_moderation (discussion_id, reply_id, created_at);

alter table community_moderation enable row level security;
revoke all on community_moderation from anon, authenticated;

-- Give a reply to report the reply, or a question to report the question.
create or replace function report_community_post (p_discussion_id uuid, p_reply_id uuid, p_reason text) returns void language plpgsql security definer
set
  search_path = '' as $$
declare
  v_discussion uuid := p_discussion_id;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if p_reason is null or p_reason not in ('danger', 'unsafe_advice', 'unkind', 'private', 'spam') then
    raise exception 'reason_required';
  end if;

  if p_reply_id is not null then
    select discussion_id into v_discussion from public.community_replies where id = p_reply_id;
  end if;
  if not exists (select 1 from public.community_discussions where id = v_discussion) then
    raise exception 'not_found';
  end if;

  -- One open report per person per post. Reporting again updates the reason.
  update public.community_reports set reason = p_reason, created_at = now()
  where reporter_id = auth.uid() and discussion_id = v_discussion
    and reply_id is not distinct from p_reply_id and resolved_at is null;
  if not found then
    insert into public.community_reports (reporter_id, discussion_id, reply_id, reason)
    values (auth.uid(), v_discussion, p_reply_id, p_reason);
  end if;
end;
$$;

-- Null for everyone except an admin.
create or replace function report_review_count () returns int language sql stable security definer
set
  search_path = '' as $$
  select case when public.is_app_admin() then (
    select count(*)::int from (
      select distinct discussion_id, reply_id from public.community_reports where resolved_at is null
    ) t
  ) end;
$$;

-- Never says who reported: the admin is judging the post, not the reporter.
create or replace function list_reported_posts () returns jsonb language plpgsql stable security definer
set
  search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  return (
    with open_targets as (
      select discussion_id, reply_id,
        count(distinct reporter_id)::int as reporters,
        -- Older reports say 'escalated' for "needs urgent attention".
        coalesce(bool_or(reason in ('danger', 'escalated')), false) as urgent,
        jsonb_agg(distinct coalesce(reason, 'none')) as reasons,
        min(created_at) as first_at, max(created_at) as last_at
      from public.community_reports where resolved_at is null
      group by discussion_id, reply_id
    ),
    recent as (
      select * from (
        select distinct on (discussion_id, reply_id) discussion_id, reply_id, action, created_at
        from public.community_moderation
        order by discussion_id, reply_id, created_at desc, id desc
      ) m
      where not exists (
        select 1 from open_targets o
        where o.discussion_id = m.discussion_id and o.reply_id is not distinct from m.reply_id
      )
      order by created_at desc limit 30
    ),
    targets as (
      select discussion_id, reply_id, true as is_open, reporters, urgent, reasons, first_at, last_at,
        null::text as action, null::timestamptz as decided_at
      from open_targets
      union all
      select discussion_id, reply_id, false, 0, false, '[]'::jsonb, null, null, action, created_at
      from recent
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'discussion_id', t.discussion_id,
      'reply_id', t.reply_id,
      'is_open', t.is_open,
      'reporters', t.reporters,
      'urgent', t.urgent,
      'reasons', t.reasons,
      'last_reported_at', t.last_at,
      'last_action', t.action,
      'decided_at', t.decided_at,
      'question', d.title,
      'body', case when t.reply_id is null then d.body else r.body end,
      'child_age_months', case when t.reply_id is null then d.author_child_age_months else r.author_child_age_months end,
      'posted_at', case when t.reply_id is null then d.created_at else r.created_at end,
      'is_hidden', case when t.reply_id is null then d.is_hidden else r.is_hidden end,
      'question_hidden', d.is_hidden,
      'expert_name', (
        select b.full_name from public.get_expert_badges(array[a.author_id]) b
      ),
      -- How many of this author's other posts have been hidden before.
      'author_hidden_before', (
        (select count(*) from public.community_discussions x
          where x.author_id = a.author_id and x.is_hidden and (t.reply_id is not null or x.id <> t.discussion_id))
        + (select count(*) from public.community_replies x
          where x.author_id = a.author_id and x.is_hidden and x.id is distinct from t.reply_id)
      )::int
    ) order by t.is_open desc, t.urgent desc, t.first_at, t.decided_at desc), '[]'::jsonb)
    from targets t
    join public.community_discussions d on d.id = t.discussion_id
    left join public.community_replies r on r.id = t.reply_id
    cross join lateral (select case when t.reply_id is null then d.author_id else r.author_id end as author_id) a
  );
end;
$$;

-- p_seen_at is the newest report the admin was looking at. Keeping a post
-- only settles reports up to then, so one that arrives meanwhile still shows.
create or replace function decide_reported_post (
  p_discussion_id uuid,
  p_reply_id uuid,
  p_action text,
  p_seen_at timestamptz default null
) returns void language plpgsql security definer
set
  search_path = '' as $$
declare
  v_hidden boolean := p_action = 'hide';
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  if p_action is null or p_action not in ('hide', 'keep', 'restore') then raise exception 'not_possible_now'; end if;

  if p_reply_id is null then
    update public.community_discussions set is_hidden = v_hidden where id = p_discussion_id;
  else
    update public.community_replies set is_hidden = v_hidden where id = p_reply_id and discussion_id = p_discussion_id;
  end if;
  if not found then raise exception 'not_found'; end if;

  update public.community_reports set resolved_at = now()
  where discussion_id = p_discussion_id and reply_id is not distinct from p_reply_id
    and resolved_at is null
    and (v_hidden or created_at <= coalesce(p_seen_at, now()));

  insert into public.community_moderation (discussion_id, reply_id, actor_id, action)
  values (p_discussion_id, p_reply_id, auth.uid(), p_action);
end;
$$;

revoke all on function
  report_community_post (uuid, uuid, text), report_review_count (), list_reported_posts (),
  decide_reported_post (uuid, uuid, text, timestamptz)
from public, anon, authenticated;

grant execute on function
  report_community_post (uuid, uuid, text), report_review_count (), list_reported_posts (),
  decide_reported_post (uuid, uuid, text, timestamptz)
to authenticated;

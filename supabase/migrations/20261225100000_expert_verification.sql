-- Expert verification: invite -> application -> admin review -> badge.
--
-- Nothing here is readable or writable directly. Every table has RLS on with
-- no policies, and the app goes through the functions below, each of which
-- checks who is asking.
--
-- A badge is never stored on a reply. The app asks get_expert_badges() who is
-- currently approved, so withdrawing someone (or letting them expire) removes
-- the badge from everything they ever wrote.

-- Admins are added by hand in the SQL editor. There is deliberately no
-- function that adds one.
create table app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table expert_invites (
  id uuid primary key default gen_random_uuid (),
  -- Only a hash is kept; the link itself is shown once, when it is made.
  token_hash text not null unique,
  label text not null check (char_length(label) between 1 and 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references profiles (id) on delete cascade,
  used_at timestamptz,
  revoked_at timestamptz
);

create table experts (
  user_id uuid primary key references profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 80),
  profession text not null default 'paediatrician' check (profession in ('paediatrician')),
  registration_number text not null check (char_length(registration_number) between 2 and 40),
  council text not null check (char_length(council) between 2 and 80),
  contact text not null check (char_length(contact) between 5 and 160),
  status text not null default 'pending' check (
    status in ('pending', 'needs_info', 'approved', 'declined', 'withdrawn')
  ),
  note text check (char_length(note) <= 500),
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  expires_at timestamptz
);

-- Who did what, and when.
create table expert_events (
  id bigint generated always as identity primary key,
  expert_id uuid not null references profiles (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);

create index expert_events_expert_idx on expert_events (expert_id, created_at);

alter table app_admins enable row level security;
alter table expert_invites enable row level security;
alter table experts enable row level security;
alter table expert_events enable row level security;

revoke all on app_admins, expert_invites, experts, expert_events from anon, authenticated;

-- An account that can be signed back into, i.e. not a device-only one.
create or replace function has_lasting_account () returns boolean language sql stable security definer
set
  search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and coalesce(is_anonymous, false) = false
  );
$$;

create or replace function is_app_admin () returns boolean language sql stable security definer
set
  search_path = '' as $$
  select public.has_lasting_account()
    and exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

create or replace function expert_token_hash (p_token text) returns text language sql immutable
set
  search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

create or replace function create_expert_invite (p_label text) returns text language plpgsql security definer
set
  search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  insert into public.expert_invites (token_hash, label, created_by)
  values (public.expert_token_hash(v_token), trim(p_label), auth.uid());
  return v_token;
end;
$$;

create or replace function revoke_expert_invite (p_invite_id uuid) returns void language plpgsql security definer
set
  search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  update public.expert_invites set revoked_at = now()
  where id = p_invite_id and used_at is null and revoked_at is null;
end;
$$;

-- Lets the invite page say "this link has expired" before anyone signs in.
create or replace function check_expert_invite (p_token text) returns text language sql stable security definer
set
  search_path = '' as $$
  select coalesce(
    (
      select case
        when used_at is not null then 'used'
        when revoked_at is not null or expires_at <= now() then 'expired'
        else 'open'
      end
      from public.expert_invites
      where token_hash = public.expert_token_hash(p_token)
    ),
    'unknown'
  );
$$;

create or replace function submit_expert_application (
  p_full_name text,
  p_registration_number text,
  p_council text,
  p_contact text,
  p_token text default null
) returns void language plpgsql security definer
set
  search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_invite uuid;
begin
  if not public.has_lasting_account() then raise exception 'sign_in_required'; end if;

  -- A badge covers everything an account has written, so an account already
  -- used as a parent can't also be an expert.
  if exists (select 1 from public.children where parent_id = v_user) then
    raise exception 'separate_account_needed';
  end if;

  select status into v_status from public.experts where user_id = v_user for update;

  -- Once sent, details are frozen until the admin asks for more, so what was
  -- checked is always what gets approved.
  if v_status in ('pending', 'approved') then raise exception 'already_submitted'; end if;

  -- Answering a request for more needs no new invite; everything else does.
  if v_status is distinct from 'needs_info' then
    select id into v_invite from public.expert_invites
    where token_hash = public.expert_token_hash(p_token)
      and used_at is null and revoked_at is null and expires_at > now()
    for update;
    if v_invite is null then raise exception 'invite_not_valid'; end if;
    update public.expert_invites set used_by = v_user, used_at = now() where id = v_invite;
  end if;

  insert into public.experts (user_id, full_name, registration_number, council, contact)
  values (v_user, trim(p_full_name), trim(p_registration_number), trim(p_council), trim(p_contact))
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    registration_number = excluded.registration_number,
    council = excluded.council,
    contact = excluded.contact,
    status = 'pending',
    note = null,
    submitted_at = now(),
    decided_at = null,
    expires_at = null;

  insert into public.expert_events (expert_id, actor_id, action) values (v_user, v_user, 'submitted');
end;
$$;

create or replace function my_expert_application () returns jsonb language sql stable security definer
set
  search_path = '' as $$
  select jsonb_build_object(
    'full_name', full_name,
    'registration_number', registration_number,
    'council', council,
    'contact', contact,
    'status', case when status = 'approved' and expires_at <= now() then 'expired' else status end,
    'note', case when status = 'needs_info' then note end
  )
  from public.experts where user_id = auth.uid();
$$;

-- Null for everyone except an admin.
create or replace function expert_review_count () returns int language sql stable security definer
set
  search_path = '' as $$
  select case when public.is_app_admin()
    then (select count(*)::int from public.experts where status = 'pending')
  end;
$$;

create or replace function list_expert_admin () returns jsonb language plpgsql stable security definer
set
  search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'experts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', e.user_id,
        'full_name', e.full_name,
        'profession', e.profession,
        'registration_number', e.registration_number,
        'council', e.council,
        'contact', e.contact,
        'status', e.status,
        'note', e.note,
        'submitted_at', e.submitted_at,
        'decided_at', e.decided_at,
        'expires_at', e.expires_at,
        'email', u.email,
        'invited_as', (
          select i.label from public.expert_invites i
          where i.used_by = e.user_id order by i.used_at desc limit 1
        ),
        'same_registration', exists (
          select 1 from public.experts o
          where o.user_id <> e.user_id
            and lower(o.registration_number) = lower(e.registration_number)
        )
      ) order by e.submitted_at)
      from public.experts e join auth.users u on u.id = e.user_id
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'expires_at', expires_at) order by created_at desc)
      from public.expert_invites
      where used_at is null and revoked_at is null and expires_at > now()
    ), '[]'::jsonb)
  );
end;
$$;

-- p_submitted_at is the version the admin was looking at. If the applicant
-- has sent new details since, the decision is refused rather than applied to
-- something nobody checked.
create or replace function decide_expert (
  p_user_id uuid,
  p_action text,
  p_submitted_at timestamptz,
  p_note text default null
) returns void language plpgsql security definer
set
  search_path = '' as $$
declare
  v_row public.experts;
  v_new text;
begin
  if not public.is_app_admin() then raise exception 'not_allowed'; end if;
  if p_user_id = auth.uid() then raise exception 'cannot_review_yourself'; end if;

  select * into v_row from public.experts where user_id = p_user_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_row.submitted_at is distinct from p_submitted_at then raise exception 'details_changed'; end if;

  v_new := case
    when p_action = 'approve' and v_row.status in ('pending', 'approved') then 'approved'
    when p_action = 'needs_info' and v_row.status = 'pending' then 'needs_info'
    when p_action = 'decline' and v_row.status in ('pending', 'needs_info') then 'declined'
    when p_action = 'withdraw' and v_row.status = 'approved' then 'withdrawn'
  end;
  if v_new is null then raise exception 'not_possible_now'; end if;
  if v_new = 'needs_info' and coalesce(trim(p_note), '') = '' then raise exception 'note_required'; end if;

  update public.experts set
    status = v_new,
    note = nullif(trim(p_note), ''),
    decided_at = now(),
    expires_at = case when v_new = 'approved' then now() + interval '1 year' end
  where user_id = p_user_id;

  insert into public.expert_events (expert_id, actor_id, action, note)
  values (p_user_id, auth.uid(), p_action, nullif(trim(p_note), ''));
end;
$$;

-- The only thing other parents can learn: who is approved right now.
create or replace function get_expert_badges (p_user_ids uuid[]) returns table (
  user_id uuid,
  full_name text,
  profession text,
  checked_at timestamptz
) language sql stable security definer
set
  search_path = '' as $$
  select e.user_id, e.full_name, e.profession, e.decided_at
  from public.experts e
  where e.user_id = any (p_user_ids) and e.status = 'approved' and e.expires_at > now();
$$;

-- Supabase grants new functions to everyone by default, so close them all
-- and then open only what each caller needs.
revoke all on function
  has_lasting_account (), is_app_admin (), expert_token_hash (text), create_expert_invite (text),
  revoke_expert_invite (uuid), check_expert_invite (text),
  submit_expert_application (text, text, text, text, text), my_expert_application (),
  expert_review_count (), list_expert_admin (), decide_expert (uuid, text, timestamptz, text),
  get_expert_badges (uuid[])
from public, anon, authenticated;

grant execute on function
  create_expert_invite (text), revoke_expert_invite (uuid), check_expert_invite (text),
  submit_expert_application (text, text, text, text, text), my_expert_application (),
  expert_review_count (), list_expert_admin (), decide_expert (uuid, text, timestamptz, text),
  get_expert_badges (uuid[])
to authenticated;

-- An invite can be opened before there is any session at all.
grant execute on function check_expert_invite (text) to anon;

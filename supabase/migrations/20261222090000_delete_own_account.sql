-- In-app account deletion (required by App Store guideline 5.1.1(v)), and
-- what "Delete everything and start over" calls for a family with no
-- sign-in attached. Previously that button only signed out, leaving the
-- family's rows on the server with nobody able to reach them.
--
-- Deleting the auth user cascades through profiles to children, plans,
-- logs, milestones, vaccinations, copilot history, check-ins, saves,
-- reports and blocks. Community posts are the exception: their author_id
-- is ON DELETE SET NULL, which would leave a parent's own words behind, so
-- they are removed first. Deleting a discussion also removes its replies.
create or replace function delete_own_account () returns void language plpgsql security definer
set
  search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;

  delete from community_replies where author_id = v_user;
  delete from community_discussions where author_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;

revoke all on function delete_own_account () from public, anon;
grant execute on function delete_own_account () to authenticated;

-- Community launched with invented parents and invented experts, two of them
-- marked verified. Three threads stay as labelled examples (the app matches
-- them by id, see lib/communityExamples.ts); everything else we made up goes.
--
-- Only ever matches the fixed seed ids, and never removes a thread that a
-- real parent has replied to.
delete from community_replies
where id::text like 'a0000000-0000-4000-8000-%' and author_id is null;

delete from community_discussions d
where d.id::text like 'c0000000-0000-4000-8000-%'
  and d.author_id is null
  and d.id not in (
    'c0000000-0000-4000-8000-000000000001',
    'c0000000-0000-4000-8000-000000000003',
    'c0000000-0000-4000-8000-000000000008'
  )
  and not exists (
    select 1 from community_replies r
    where r.discussion_id = d.id and r.author_id is not null
  );

-- is_expert stays true so older copies of the app keep these out of
-- "Parent responses"; the wording is what those copies will display.
update community_replies
set
  is_verified = false,
  expert_name = 'Sample response',
  credential = 'Example written by The Neighbourhood, not by a doctor'
where id::text like 'e0000000-0000-4000-8000-%' and author_id is null;

-- Saves made when these looked like real threads.
delete from community_saves
where discussion_id in (
  'c0000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000003',
  'c0000000-0000-4000-8000-000000000008'
);

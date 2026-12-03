\set ON_ERROR_STOP on
begin;
do $$
declare
  sid uuid := gen_random_uuid();
  member_id uuid := gen_random_uuid();
  saved public.sn_portal_sessions;
begin
  insert into auth.users(id,email,email_confirmed_at) values(member_id,member_id::text||'@example.test',now());
  insert into public.sn_portal_access(user_id,member_until) values(member_id,now()+interval '2 days');
  insert into public.sn_portal_sessions(id,topic,starts_at,recording_path,recording_video_ids)
    values(sid,'Existing session',now()-interval '3 hours','recording/archive.mp4',array['abcdefghijk','lmnopqrstuv']);
  update public.sn_portal_sessions set recording_titles='{"abcdefghijk":"Intro","lmnopqrstuv":"Q&A"}' where id=sid and recording_revision=0;
  update public.sn_portal_sessions set topic='New topic',meeting_url='https://meet.example.test' where id=sid;
  update public.sn_portal_sessions set recording_video_ids=array['lmnopqrstuv','abcdefghijk'] where id=sid and recording_revision=1;
  update public.sn_portal_sessions set recording_video_ids='{}' where id=sid and recording_revision=1;
  if found then raise exception 'Stale replay save overwrote newer order'; end if;
  select * into strict saved from public.sn_portal_sessions where id=sid;
  if saved.recording_video_ids is distinct from array['lmnopqrstuv','abcdefghijk'] or saved.recording_revision<>2
     or saved.recording_titles->>saved.recording_video_ids[1] is distinct from 'Q&A'
     or saved.topic<>'New topic' or saved.recording_path<>'recording/archive.mp4' then
    raise exception 'Incorrect session, title or playback state after reorder';
  end if;
  if (select count(*) from public.sn_portal_email_deliveries where context->>'session_id'=sid::text and user_id=member_id)<>1 then
    raise exception 'Renaming or reordering triggered extra replay mail'; end if;
  -- The legacy route edits only IDs. Retained videos keep their titles.
  update public.sn_portal_sessions set recording_video_ids=array['lmnopqrstuv','12345678901'] where id=sid;
  select * into strict saved from public.sn_portal_sessions where id=sid;
  if saved.recording_titles <> '{"lmnopqrstuv":"Q&A"}'::jsonb or saved.recording_revision<>3 then
    raise exception 'A legacy replay edit lost or misplaced title metadata'; end if;
  if (select count(*) from public.sn_portal_email_deliveries where context->>'session_id'=sid::text and user_id=member_id)<>2 then
    raise exception 'Adding a new video did not queue the expected replay notice'; end if;
  update public.sn_portal_sessions set recording_video_ids='{}', recording_titles='{}' where id=sid and recording_revision=3;
  select * into strict saved from public.sn_portal_sessions where id=sid;
  if cardinality(saved.recording_video_ids)<>0 or saved.recording_titles<>'{}'::jsonb or saved.recording_path<>'recording/archive.mp4' then
    raise exception 'Clearing YouTube replays affected the legacy private file'; end if;
end;
$$;
rollback;

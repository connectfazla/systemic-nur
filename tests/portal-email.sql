-- Run only against a disposable local database with the migrations installed.
\set ON_ERROR_STOP on
begin;
-- Keep queue claim ordering deterministic even with existing local fixtures.
update public.sn_portal_email_deliveries set available_at='infinity' where status='queued';
do $$
declare
  owner_id uuid:=gen_random_uuid();
  member_id uuid:=gen_random_uuid();
  expired_id uuid:=gen_random_uuid();
  unverified_id uuid:=gen_random_uuid();
  replay_id uuid:=gen_random_uuid();
  meeting_id uuid:=gen_random_uuid();
  book_id uuid:=gen_random_uuid();
  ref text:=left(gen_random_uuid()::text,29);
  batch record;
  pick public.sn_portal_email_deliveries;
begin
  if has_function_privilege('authenticated','public.sn_claim_portal_email(integer)','EXECUTE') or
    has_function_privilege('anon','public.sn_prepare_portal_email()','EXECUTE') or
    has_table_privilege('authenticated','public.sn_portal_email_deliveries','SELECT') then
    raise exception 'Member roles can access the email queue';
  end if;
  insert into auth.users(id,email,email_confirmed_at) select u,u::text||'@example.test',
    case when u=unverified_id then null else now() end from unnest(array[owner_id,member_id,expired_id,unverified_id]) u;
  update auth.users set email_confirmed_at=now() where id=owner_id;
  if (select count(*) from public.sn_portal_email_deliveries where event='welcome' and user_id=any(array[owner_id,member_id,expired_id,unverified_id]))<>3 then
    raise exception 'Welcome messages must follow verification exactly once';
  end if;
  perform public.sn_begin_checkout(ref,owner_id,owner_id::text||'@example.test','playbook',1990,'bn',gen_random_uuid());
  perform public.sn_settle_order(ref,1990,'BDT',ref,'test',false);
  perform public.sn_settle_order(ref,1990,'BDT',ref,'test',false);
  if (select count(*) from public.sn_portal_email_deliveries where source_key=ref and event='purchase')<>1 then
    raise exception 'Repeated settlement queued duplicate receipts';
  end if;
  insert into public.sn_portal_access(user_id,member_until,owns_playbook) values
    (member_id,now()+interval '2 days',false),(expired_id,now()-interval '1 day',true),(unverified_id,now()+interval '5 days',true);
  update public.sn_portal_access set member_until=now()+interval '31 days' where user_id=owner_id;
  if (select count(*) from public.sn_portal_email_deliveries where user_id=owner_id and status='skipped' and event in ('renewal','expiry'))<>2 or
    (select count(*) from public.sn_portal_email_deliveries where user_id=owner_id and status='queued' and event in ('renewal','expiry'))<>2 then
    raise exception 'Membership extension retained old lifecycle messages';
  end if;
  insert into public.sn_portal_playbook_editions(id,version,markdown) values (book_id,book_id::text,'# Edition');
  update public.sn_portal_playbook_editions set markdown='# Edit' where id=book_id;
  if (select count(*) from public.sn_portal_email_deliveries where source_key=book_id::text and user_id=any(array[owner_id,member_id,expired_id,unverified_id]))<>2 then
    raise exception 'Edition audience must include lifetime owners only, once';
  end if;
  insert into public.sn_portal_sessions(id,topic,starts_at,recording_video_ids) values
    (replay_id,'Replay',now()-interval '6 hours',array['abcdefghijk','lmnopqrstuv']);
  update public.sn_portal_sessions set recording_video_ids=array['lmnopqrstuv','abcdefghijk'] where id=replay_id;
  if (select count(*) from public.sn_portal_email_deliveries where context->>'session_id'=replay_id::text and user_id=any(array[owner_id,member_id,expired_id,unverified_id]))<>2 then
    raise exception 'Replay reorder generated duplicate mail or audience incorrect';
  end if;
  insert into public.sn_portal_sessions(id,topic,starts_at,meeting_url) values (meeting_id,'Meeting',now()+interval '8 hours','https://meet.example.test');
  perform public.sn_prepare_portal_email();
  perform public.sn_prepare_portal_email();
  if (select count(*) from public.sn_portal_email_deliveries where context->>'session_id'=meeting_id::text and user_id=any(array[owner_id,member_id,expired_id,unverified_id]))<>2 then
    raise exception 'Meeting reminders must run once for eligible verified members';
  end if;
  insert into public.sn_portal_email_preferences values(owner_id,false);
  update public.sn_portal_access set member_until=now()-interval '1 minute' where user_id=member_id;
  update public.sn_portal_email_templates set enabled=false where event='welcome';
  -- The test edition and session also fan out to pre-existing local accounts.
  -- Isolate the fixture audience for the claim assertions below.
  update public.sn_portal_email_deliveries set available_at='infinity'
    where status='queued' and user_id <> all(array[owner_id,member_id,expired_id,unverified_id]);
  -- Publishing our test edition can also enqueue other local fixture users.
  update public.sn_portal_email_deliveries set available_at='infinity'
    where status='queued' and user_id<>all(array[owner_id,member_id,expired_id,unverified_id]);
  -- Claim and send locally in SQL, without contacting any provider.
  for batch in select * from public.sn_claim_portal_email(25) loop
    if batch.event='purchase' then
      if public.sn_finish_portal_email(batch.id,gen_random_uuid(),null,false) then raise exception 'Wrong lease token acknowledged'; end if;
      if not public.sn_finish_portal_email(batch.id,batch.claim_token,'Temporary test failure.',false) then raise exception 'Claim could not be finished'; end if;
      select * into strict pick from public.sn_portal_email_deliveries where id=batch.id;
      if pick.status<>'queued' or pick.available_at<=now() or pick.attempts<>1 then raise exception 'Retry was not delayed'; end if;
    elsif batch.event='playbook_edition' and batch.recipient=expired_id::text||'@example.test' then
      if not public.sn_finish_portal_email(batch.id,batch.claim_token,null,false) then raise exception 'Success could not be recorded'; end if;
    else raise exception 'Ineligible delivery claimed: %',batch.event;
    end if;
  end loop;
  if not exists(select from public.sn_portal_email_deliveries where user_id=expired_id and status='sent' and event='playbook_edition') then
    raise exception 'Expired lifetime owner lost edition updates'; end if;
  if exists(select from public.sn_portal_email_deliveries where user_id=owner_id and event in ('playbook_edition','meeting_reminder','new_replay') and status<>'skipped') then
    raise exception 'Opt-out did not suppress content deliveries'; end if;
  update public.sn_portal_email_deliveries set available_at=now() where event='purchase' and source_key=ref;
  select * into strict batch from public.sn_claim_portal_email(25);
  if not public.sn_finish_portal_email(batch.id,batch.claim_token,'Unknown result',true) then raise exception 'Uncertain result lost'; end if;
  if not public.sn_retry_portal_email(batch.id) or public.sn_retry_portal_email(batch.id) then raise exception 'Manual retry was not guarded'; end if;
  select * into strict batch from public.sn_claim_portal_email(25);
  update public.sn_portal_email_deliveries set lease_until=now()-interval '1 minute' where id=batch.id;
  perform public.sn_prepare_portal_email();
  if public.sn_finish_portal_email(batch.id,batch.claim_token,null,false) or
    (select status from public.sn_portal_email_deliveries where id=batch.id)<>'failed' then raise exception 'Expired claim not reconciled safely'; end if;
end;
$$;
-- Exercise delivery at both time boundaries, including membership that
-- naturally expired between scheduler invocations.
do $$
declare
  active_id uuid:=gen_random_uuid();
  lapsed_id uuid:=gen_random_uuid();
  moment timestamptz:=now()-interval '1 minute';
  meeting_id uuid:=gen_random_uuid();
  replay_id uuid:=gen_random_uuid();
  events text[];
begin
  update public.sn_portal_email_templates set enabled=true;
  insert into auth.users(id,email) values(active_id,active_id::text||'@example.test');
  update auth.users set email_confirmed_at=now() where id=active_id;
  insert into auth.users(id,email,email_confirmed_at) values(lapsed_id,lapsed_id::text||'@example.test',now());
  insert into public.sn_portal_access(user_id,member_until) values(active_id,now()+interval '2 days'),(lapsed_id,moment);
  perform public.sn_queue_portal_email('expiry',extract(epoch from moment)::text,
    jsonb_build_object('member_until',moment),lapsed_id,moment);
  insert into public.sn_portal_sessions(id,topic,starts_at,recording_path) values
    (replay_id,'Published replay',now()-interval '7 hours','recordings/test.mp4');
  insert into public.sn_portal_sessions(id,topic,starts_at,meeting_url) values
    (meeting_id,'Upcoming session',now()+interval '5 hours','https://meet.example.test');
  perform public.sn_prepare_portal_email();
  update public.sn_portal_email_deliveries set available_at='infinity'
    where status='queued' and (user_id<>all(array[active_id,lapsed_id])
      or (event='meeting_reminder' and context->>'session_id'<>meeting_id::text));
  select array_agg(event order by event) into events from public.sn_claim_portal_email(25);
  if events is distinct from array['expiry','meeting_reminder','new_replay','renewal','welcome','welcome'] then
    raise exception 'Incorrect due lifecycle and content messages: %',events;
  end if;
end;
$$;
rollback;

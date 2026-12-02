\set ON_ERROR_STOP on
begin;
do $$
declare
  label text := gen_random_uuid()::text;
  buyer uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  account record;
begin
  if has_table_privilege('anon', 'public.sn_portal_playbook_editions', 'SELECT')
     or has_table_privilege('authenticated', 'public.sn_portal_playbook_editions', 'SELECT')
     or has_function_privilege('authenticated', 'public.sn_list_portal_members(text,integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.sn_list_portal_members(text,integer)', 'EXECUTE') then
    raise exception 'Private editions and the directory must only be read through the authorized API';
  end if;
  insert into auth.users(id,email,email_confirmed_at) values (buyer,label || '@example.test',now());
  insert into public.sn_portal_access(user_id,member_until,owns_playbook) values (buyer,now()-interval '1 day',true);
  select * into strict account from public.sn_list_portal_members(upper(label),1);
  if account.id <> buyer or account.member_until >= now() or not account.owns_playbook then
    raise exception 'The directory lost a buyer after expiry';
  end if;
  insert into public.sn_portal_playbook_editions(version,markdown,released_on)
    values (label || '-old','# First','2020-01-01'),(label || '-new','# Second','2026-12-01');
  begin
    insert into public.sn_portal_playbook_editions(version,markdown) values (upper(label) || '-OLD','# Duplicate');
    raise exception 'Duplicate version was accepted';
  exception when unique_violation then null;
  end;
  update public.sn_portal_playbook_editions set markdown='# Revised' where version=label || '-old';
  if (select count(*) from public.sn_portal_playbook_editions where version in (label || '-old',label || '-new')) <> 2 then
    raise exception 'Replacing an edition lost archive history';
  end if;
  insert into public.sn_portal_sessions(id,topic,starts_at,recording_video_ids)
    values(session_id,label,now(),array['abcdefghijk','lmnopqrstuv']);
  update public.sn_portal_sessions set meeting_url='https://meet.google.com/abc-defg-hij' where id=session_id;
  if (select recording_video_ids from public.sn_portal_sessions where id=session_id) is distinct from array['abcdefghijk','lmnopqrstuv'] then
    raise exception 'Updating a meeting lost the replay list';
  end if;
end;
$$;
rollback;

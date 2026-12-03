-- Run on a local fixture after applying all portal migrations.
\set ON_ERROR_STOP on
begin;
do $$
declare
  member uuid := gen_random_uuid();
  coach uuid := gen_random_uuid();
  coach_email text := coach::text || '@example.test';
  req uuid := gen_random_uuid();
  granted uuid := gen_random_uuid();
  order_id text := left(replace(gen_random_uuid()::text, '-', ''), 28);
  change_rpc text := 'public.sn_change_member_access(uuid,uuid,text,text,timestamptz,boolean,uuid)';
  detail jsonb;
  payment public.sn_portal_orders;
  role_name text;
begin
  foreach role_name in array array['anon','authenticated'] loop
    if has_function_privilege(role_name, change_rpc, 'EXECUTE')
       or has_function_privilege(role_name, 'public.sn_get_portal_member(uuid)', 'EXECUTE')
       or has_table_privilege(role_name, 'public.sn_portal_member_changes','SELECT,INSERT,UPDATE,DELETE') then
      raise exception 'Member management exposed to %', role_name;
    end if;
  end loop;
  if not has_function_privilege('service_role', change_rpc, 'EXECUTE')
     or has_table_privilege('service_role', 'public.sn_portal_member_changes','INSERT,UPDATE,DELETE') then
    raise exception 'Audit writes must go through the access RPC';
  end if;

  insert into auth.users(id,email,email_confirmed_at) values
    (member,member::text || '@example.test',null),(coach,coach_email,now());
  insert into public.sn_portal_admins(user_id) values (coach);
  detail := public.sn_get_portal_member(member);
  if detail->'history' is distinct from '[]'::jsonb or detail->'member' is distinct from (
    select to_jsonb(m) - 'total' from public.sn_list_portal_members(member::text,1) m
  ) then raise exception 'New member detail differs from directory'; end if;
  if public.sn_get_portal_member(gen_random_uuid()) is not null then raise exception 'Unknown member found'; end if;
  begin
    perform public.sn_change_member_access(coach,gen_random_uuid(),'extend','Start',null,false,req);
    raise exception 'Unknown member changed';
  exception when sqlstate 'PT404' then null; end;
  begin
    perform public.sn_change_member_access(member,member,'extend','Start',null,false,req);
    raise exception 'Ordinary member granted access';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'grant_book',E' \t\n',null,false,req);
    raise exception 'Blank reason accepted';
  exception when sqlstate 'PT400' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'admin','Promote',null,false,req);
    raise exception 'Unsupported action accepted';
  exception when sqlstate 'PT400' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'extend','Stale',null,true,req);
    raise exception 'Missing access row bypassed expected state';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'end','Inactive',null,false,req);
    raise exception 'Ending a free membership was accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'revoke_book','Unowned',null,false,req);
    raise exception 'Revocation of an unowned book was accepted';
  exception when sqlstate 'PT409' then null; end;
  if exists(select from public.sn_portal_access where user_id=member) then
    raise exception 'Rejected change created an access record';
  end if;

  detail := public.sn_change_member_access(coach,member,'extend',' Trial ',null,false,req);
  if (detail#>>'{member,member_until}')::timestamptz is distinct from now()+interval '30 days'
    or detail#>'{history,0}' is distinct from jsonb_build_object(
      'id', req, 'action','extend', 'reason','Trial', 'created_at',detail#>'{history,0,created_at}',
      'actor_email',coach_email, 'member_until',now()+interval '30 days', 'owns_playbook',false)
    or (detail#>>'{history,0,created_at}')::timestamptz is null then
    raise exception 'First extension or audit snapshot incorrect';
  end if;
  detail := public.sn_change_member_access(coach,member,'grant_book','Support',now()+interval '30 days',false,granted);
  if detail#>'{member,owns_playbook}' is distinct from 'true'::jsonb
    or (detail#>>'{member,member_until}')::timestamptz is distinct from now()+interval '30 days'
    or detail#>>'{history,0,id}' is distinct from granted::text then
    raise exception 'Book grant changed expiry or history order';
  end if;
  begin
    perform public.sn_change_member_access(coach,member,'grant_book','Already owned',now()+interval '30 days',true,gen_random_uuid());
    raise exception 'Duplicate book grant accepted';
  exception when sqlstate 'PT409' then null; end;
  if public.sn_change_member_access(coach,member,'extend','Trial',null,false,req) is distinct from detail then
    raise exception 'Retry reapplied a change or returned stale detail';
  end if;
  begin
    perform public.sn_change_member_access(coach,member,'extend','Different reason',null,false,req);
    raise exception 'Request ID accepted with a different payload';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.sn_change_member_access(coach,member,'end','Stale book',now()+interval '30 days',false,gen_random_uuid());
    raise exception 'Conflicting ownership was overwritten';
  exception when sqlstate 'PT409' then null; end;

  perform public.sn_begin_checkout(order_id, member, member::text || '@example.test',
    'membership',499,'en',gen_random_uuid());
  perform public.sn_settle_order(order_id,499,'BDT',order_id,'bank-test',false);
  select * into strict payment from public.sn_portal_orders where id=order_id;
  begin
    perform public.sn_change_member_access(coach,member,'end','Stale expiry',now()+interval '30 days',true,gen_random_uuid());
    raise exception 'Newly paid access was overwritten';
  exception when sqlstate 'PT409' then null; end;

  detail := public.sn_change_member_access(coach,member,'extend','Extra month',now()+interval '60 days',true,gen_random_uuid());
  if (detail#>>'{member,member_until}')::timestamptz is distinct from now()+interval '90 days'
    or detail#>'{member,owns_playbook}' is distinct from 'true'::jsonb then
    raise exception 'Active extension did not preserve paid ownership and membership time';
  end if;
  detail := public.sn_change_member_access(coach,member,'end','End trial',now()+interval '90 days',true,gen_random_uuid());
  if (detail#>>'{member,member_until}')::timestamptz is distinct from now()
    or detail#>'{member,owns_playbook}' is distinct from 'true'::jsonb then
    raise exception 'Ending membership affected ownership or left active time';
  end if;
  detail := public.sn_change_member_access(coach,member,'revoke_book','Correct grant',now(),true,gen_random_uuid());
  if (detail#>>'{member,member_until}')::timestamptz is distinct from now()
    or detail#>'{member,owns_playbook}' is distinct from 'false'::jsonb
    or jsonb_array_length(detail->'history') <> 5 then
    raise exception 'Revocation changed expiry or audit count';
  end if;
  update public.sn_portal_access set member_until=now()-interval '5 days' where user_id=member;
  begin
    perform public.sn_change_member_access(coach,member,'end','Expired',now()-interval '5 days',false,gen_random_uuid());
    raise exception 'Ending an expired membership was accepted';
  exception when sqlstate 'PT409' then null; end;
  detail := public.sn_change_member_access(coach,member,'extend','Restart',now()-interval '5 days',false,gen_random_uuid());
  if (detail#>>'{member,member_until}')::timestamptz is distinct from now()+interval '30 days'
    or detail is distinct from public.sn_get_portal_member(member)
    or (select to_jsonb(o) from public.sn_portal_orders o where id=order_id) is distinct from to_jsonb(payment)
    or exists(select from public.sn_portal_admins where user_id=member)
    or not exists(select from public.sn_portal_admins where user_id=coach)
    or exists(select from auth.users where id=member and email_confirmed_at is not null) then
    raise exception 'Restart, readback, order preservation or role isolation failed';
  end if;
end;
$$;
rollback;

-- Each accepted request records the state it compared and the access it produced.
create table public.sn_portal_member_changes (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  actor_id uuid not null,
  actor_email text not null,
  action text not null check (action in ('extend','end','grant_book','revoke_book')),
  reason text not null check (char_length(reason) between 1 and 500 and reason ~ '[^[:space:]]'),
  created_at timestamptz not null default clock_timestamp(),
  expected_until timestamptz,
  expected_book boolean not null,
  member_until timestamptz,
  owns_playbook boolean not null
);
create index sn_member_changes_history on public.sn_portal_member_changes(user_id, created_at desc, id desc);
alter table public.sn_portal_member_changes enable row level security;
revoke all on public.sn_portal_member_changes from public, anon, authenticated, service_role;

create function public.sn_get_portal_member(p_member uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'member', jsonb_build_object('id', u.id, 'email', u.email,
      'verified', u.email_confirmed_at is not null, 'joined_at', u.created_at,
      'member_until', a.member_until, 'owns_playbook', coalesce(a.owns_playbook, false),
      'is_admin', staff.user_id is not null),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'actor_email', c.actor_email, 'action', c.action, 'reason', c.reason,
        'created_at', c.created_at, 'member_until', c.member_until, 'owns_playbook', c.owns_playbook
      ) order by c.created_at desc, c.id desc)
      from public.sn_portal_member_changes c where c.user_id=u.id
    ), '[]'::jsonb)
  ) from auth.users u
    left join public.sn_portal_access a on a.user_id=u.id
    left join public.sn_portal_admins staff on staff.user_id=u.id
    where u.id=p_member and nullif(u.email,'') is not null;
$$;

create function public.sn_change_member_access(
  p_actor uuid, p_member uuid, p_action text, p_reason text,
  p_expected_until timestamptz, p_expected_book boolean, p_request uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  coach_email text;
  access_row public.sn_portal_access;
  prior public.sn_portal_member_changes;
begin
  select u.email into coach_email from public.sn_portal_admins staff
    join auth.users u on u.id=staff.user_id
    where staff.user_id=p_actor and u.email_confirmed_at is not null and nullif(u.email,'') is not null
    for share of staff;
  if not found then raise sqlstate 'PT403' using message='Administrator access required.'; end if;

  p_reason := regexp_replace(p_reason, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  if p_request is null or p_expected_book is null or p_action is null
    or p_action not in ('extend','end','grant_book','revoke_book')
    or p_reason is null or char_length(p_reason) not between 1 and 500 then
    raise sqlstate 'PT400' using message='Invalid access change.';
  end if;
  perform 1 from auth.users where id=p_member and nullif(email,'') is not null for key share;
  if not found then raise sqlstate 'PT404' using message='Member not found.'; end if;

  -- Materialize the default for a new member, then lock the same row used by
  -- payment settlement and legacy claims before comparing or writing access.
  insert into public.sn_portal_access(user_id) values(p_member) on conflict(user_id) do nothing;
  select * into strict access_row from public.sn_portal_access where user_id=p_member for update;

  select * into prior from public.sn_portal_member_changes where id=p_request;
  if found then
    if (prior.user_id, prior.actor_id, prior.action, prior.reason, prior.expected_until, prior.expected_book)
        is distinct from (p_member, p_actor, p_action, p_reason, p_expected_until, p_expected_book) then
      raise sqlstate 'PT409' using message='Request ID already used for a different change.';
    end if;
    return public.sn_get_portal_member(p_member);
  end if;

  if (access_row.member_until, access_row.owns_playbook) is distinct from (p_expected_until, p_expected_book) then
    raise sqlstate 'PT409' using message='Member access has changed. Review the latest access and try again.';
  end if;

  if (p_action='end' and (access_row.member_until is null or access_row.member_until <= now()))
    or (p_action='grant_book' and access_row.owns_playbook)
    or (p_action='revoke_book' and not access_row.owns_playbook) then
    raise sqlstate 'PT409' using message='This change does not apply to the current member access.';
  end if;

  case p_action
    when 'extend' then access_row.member_until := greatest(now(), access_row.member_until) + interval '30 days';
    when 'end' then access_row.member_until := now();
    when 'grant_book' then access_row.owns_playbook := true;
    when 'revoke_book' then access_row.owns_playbook := false;
  end case;

  -- A simultaneous reuse of the same UUID for another member must also fail.
  insert into public.sn_portal_member_changes
    (id, user_id, actor_id, actor_email, action, reason, expected_until, expected_book, member_until, owns_playbook)
    values (p_request, p_member, p_actor, coach_email, p_action, p_reason, p_expected_until,
      p_expected_book, access_row.member_until, access_row.owns_playbook)
    on conflict(id) do nothing;
  if not found then raise sqlstate 'PT409' using message='Request ID already used for a different change.'; end if;

  update public.sn_portal_access set member_until=access_row.member_until, owns_playbook=access_row.owns_playbook
    where user_id=p_member;
  return public.sn_get_portal_member(p_member);
end;
$$;

revoke all on function public.sn_get_portal_member(uuid),
  public.sn_change_member_access(uuid,uuid,text,text,timestamptz,boolean,uuid) from public, anon, authenticated;
grant execute on function public.sn_get_portal_member(uuid),
  public.sn_change_member_access(uuid,uuid,text,text,timestamptz,boolean,uuid) to service_role;

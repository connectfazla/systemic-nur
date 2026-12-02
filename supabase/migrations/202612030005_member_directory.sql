create function public.sn_list_portal_members(p_query text, p_page integer)
returns table (
  id uuid,
  email text,
  verified boolean,
  joined_at timestamptz,
  member_until timestamptz,
  owns_playbook boolean,
  is_admin boolean,
  total bigint
)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, u.email_confirmed_at is not null, u.created_at,
         a.member_until, coalesce(a.owns_playbook, false), staff.user_id is not null,
         count(*) over ()
  from auth.users as u
  left join public.sn_portal_access as a on a.user_id = u.id
  left join public.sn_portal_admins as staff on staff.user_id = u.id
  where nullif(u.email, '') is not null
    and strpos(lower(u.email), coalesce(lower(btrim(p_query)), '')) > 0
  order by u.created_at desc, u.id desc
  limit 25 offset (greatest(p_page, 1)::bigint - 1) * 25;
$$;
revoke all on function public.sn_list_portal_members(text, integer) from public, anon, authenticated;
grant execute on function public.sn_list_portal_members(text, integer) to service_role;

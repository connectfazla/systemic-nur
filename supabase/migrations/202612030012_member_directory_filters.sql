create function public.sn_list_portal_members(p_query text, p_page integer, p_filter text)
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
    and case p_filter
      when 'all' then true
      when 'active' then a.member_until > now()
      when 'expiring' then a.member_until > now() and a.member_until <= now() + interval '7 days'
      when 'expired' then a.member_until <= now()
      when 'free' then a.member_until is null
      when 'playbook' then a.owns_playbook
      else false
    end
  order by u.created_at desc, u.id desc
  limit 25 offset (greatest(p_page, 1)::bigint - 1) * 25;
$$;
revoke all on function public.sn_list_portal_members(text, integer, text) from public, anon, authenticated;
grant execute on function public.sn_list_portal_members(text, integer, text) to service_role;

create or replace function public.sn_list_portal_members(p_query text, p_page integer)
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
  select * from public.sn_list_portal_members(p_query, p_page, 'all');
$$;

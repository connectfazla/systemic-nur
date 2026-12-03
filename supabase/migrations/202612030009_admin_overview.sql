create function public.sn_admin_overview()
returns table (
  active_members bigint, expiring_members bigint, playbook_owners bigint,
  revenue_30d numeric, paid_orders_30d bigint, review_orders bigint
)
language sql stable security invoker set search_path = '' as $$
  select a.*, o.*
  from (
    select count(*) filter (where member_until > now()),
           count(*) filter (where member_until > now() and member_until <= now() + interval '7 days'),
           count(*) filter (where owns_playbook)
    from public.sn_portal_access
  ) a cross join (
    select coalesce(sum(amount) filter (where status = 'paid' and paid_at >= now() - interval '30 days'), 0),
           count(*) filter (where status = 'paid' and paid_at >= now() - interval '30 days'),
           count(*) filter (where status = 'review')
    from public.sn_portal_orders
  ) o;
$$;
revoke all on function public.sn_admin_overview() from public, anon, authenticated;
grant execute on function public.sn_admin_overview() to service_role;

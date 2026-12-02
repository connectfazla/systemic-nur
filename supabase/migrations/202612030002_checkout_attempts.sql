-- Serialize checkout starts for the same buyer, including requests from different tabs.
create function public.sn_begin_checkout(p_order text, p_user uuid, p_email text,
  p_product text, p_amount numeric, p_locale text, p_request uuid)
returns public.sn_portal_orders language plpgsql set search_path='' as $$
declare existing public.sn_portal_orders;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  -- A creating order has no checkout URL accessible to the customer. Recover if its worker died.
  update public.sn_portal_orders set status='failed'
    where user_id=p_user and status='creating' and created_at < now()-interval '5 minutes';
  select * into existing from public.sn_portal_orders where user_id=p_user and request_key=p_request;
  if found then return existing; end if;

  select * into existing from public.sn_portal_orders
    where user_id=p_user and product=p_product and
      (status in ('creating','pending','review') or (p_product='playbook' and status='paid'))
    order by (status='paid') desc, created_at desc limit 1;
  if found then return existing; end if;

  insert into public.sn_portal_orders(id,user_id,buyer_email,product,amount,locale,request_key)
    values(p_order,p_user,p_email,p_product,p_amount,p_locale,p_request) returning * into existing;
  return existing;
end; $$;
revoke all on function public.sn_begin_checkout(text,uuid,text,text,numeric,text,uuid) from public,anon,authenticated;
grant execute on function public.sn_begin_checkout(text,uuid,text,text,numeric,text,uuid) to service_role;

-- Run against a local Supabase database after applying the portal migrations.
\set ON_ERROR_STOP on
begin;
do $$
declare
  buyer uuid := gen_random_uuid();
  buyer_email text := buyer::text || '@example.test';
  book_id text := left(replace(gen_random_uuid()::text, '-', ''), 28);
  renewal_id text := left(replace(gen_random_uuid()::text, '-', ''), 28);
  attempt public.sn_portal_orders;
  access_row public.sn_portal_access;
begin
  insert into auth.users(id, email, email_confirmed_at) values (buyer, buyer_email, now());
  select * into attempt from public.sn_begin_checkout(book_id, buyer, buyer_email,
    'playbook', 1990, 'bn', gen_random_uuid());
  select * into attempt from public.sn_begin_checkout(renewal_id, buyer, buyer_email,
    'playbook', 1990, 'bn', gen_random_uuid());
  if attempt.id is distinct from book_id then raise exception 'Second checkout created another order'; end if;

  perform public.sn_settle_order(book_id, 1990, 'BDT', book_id, 'test', true);
  if exists (select from public.sn_portal_access where user_id = buyer) then
    raise exception 'Payment under review granted access';
  end if;

  perform public.sn_settle_order(book_id, 1990, 'BDT', book_id, 'test', false);
  perform public.sn_settle_order(book_id, 1990, 'BDT', book_id, 'test', false);
  select * into strict access_row from public.sn_portal_access where user_id = buyer;
  if not access_row.owns_playbook or access_row.member_until is distinct from now() + interval '30 days' then
    raise exception 'Playbook settlement or replay produced incorrect access';
  end if;

  perform public.sn_begin_checkout(renewal_id, buyer, buyer_email,
    'membership', 499, 'bn', gen_random_uuid());
  perform public.sn_settle_order(renewal_id, 499, 'BDT', renewal_id, 'test', false);
  select * into strict access_row from public.sn_portal_access where user_id = buyer;
  if not access_row.owns_playbook or access_row.member_until is distinct from now() + interval '60 days' then
    raise exception 'Renewal did not preserve ownership and extend the current membership';
  end if;
end;
$$;
rollback;

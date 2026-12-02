-- The service role is the only API writer. Member and admin identity come from Supabase Auth.
create table public.sn_portal_admins (user_id uuid primary key references auth.users on delete cascade);
create table public.sn_portal_access (
  user_id uuid primary key references auth.users on delete cascade,
  member_until timestamptz,
  owns_playbook boolean not null default false
);
create table public.sn_portal_orders (
  id text primary key check(length(id) between 1 and 30),
  user_id uuid not null references auth.users,
  buyer_email text not null,
  request_key uuid not null,
  product text not null check(product in ('membership','playbook')),
  amount numeric(12,2) not null check(amount>0),
  currency text not null default 'BDT' check(currency='BDT'),
  locale text not null check(locale in ('bn','en')),
  status text not null default 'creating' check(status in ('creating','pending','paid','review','failed','cancelled')),
  gateway_url text, validation_id text unique, bank_reference text,
  created_at timestamptz not null default now(), paid_at timestamptz,
  unique(user_id,request_key)
);
create index sn_portal_orders_user_time on public.sn_portal_orders(user_id,created_at desc);
create table public.sn_portal_sessions (
  id uuid primary key default gen_random_uuid(), topic text not null,
  starts_at timestamptz not null unique, meeting_url text not null default '', recording_path text not null default ''
);
create table public.sn_portal_questions (
  session_id uuid references public.sn_portal_sessions on delete cascade,
  user_id uuid references auth.users on delete cascade,
  question text not null check(length(btrim(question)) between 1 and 1200),
  selected boolean not null default false, updated_at timestamptz not null default now(),
  primary key(session_id,user_id)
);
create table public.sn_portal_materials (
  kind text primary key check(kind in ('workbook','video')), path text not null
);
alter table public.sn_portal_admins enable row level security;
alter table public.sn_portal_access enable row level security;
alter table public.sn_portal_orders enable row level security;
alter table public.sn_portal_sessions enable row level security;
alter table public.sn_portal_questions enable row level security;
alter table public.sn_portal_materials enable row level security;
revoke all on public.sn_portal_admins, public.sn_portal_access, public.sn_portal_orders, public.sn_portal_sessions, public.sn_portal_questions, public.sn_portal_materials from public,anon,authenticated;
grant select,insert,update,delete on public.sn_portal_admins, public.sn_portal_access, public.sn_portal_orders, public.sn_portal_sessions, public.sn_portal_questions, public.sn_portal_materials to service_role;
insert into storage.buckets(id,name,public) values ('sn-member-content','sn-member-content',false) on conflict(id) do nothing;

-- A verified server callback takes an order lock and grants exactly once, including under IPN retries.
create function public.sn_settle_order(p_order text,p_amount numeric,p_currency text,p_validation text,p_bank text,p_risky boolean)
returns text language plpgsql set search_path='' as $$
declare o public.sn_portal_orders; begin
  select * into strict o from public.sn_portal_orders where id=p_order for update;
  if p_amount is distinct from o.amount or p_currency is distinct from o.currency or nullif(p_validation,'') is null then raise exception 'Payment mismatch'; end if;
  if o.status='paid' then return 'paid'; end if;
  if p_risky is distinct from false then
    update public.sn_portal_orders set status='review',validation_id=p_validation,bank_reference=p_bank where id=o.id;
    return 'review';
  end if;
  update public.sn_portal_orders set status='paid',validation_id=p_validation,bank_reference=p_bank,paid_at=now() where id=o.id;
  insert into public.sn_portal_access(user_id,member_until,owns_playbook)
    values (o.user_id,now()+interval '30 days',o.product='playbook')
    on conflict(user_id) do update set
      member_until=greatest(coalesce(public.sn_portal_access.member_until,now()),now())+interval '30 days',
      owns_playbook=public.sn_portal_access.owns_playbook or excluded.owns_playbook;
  return 'paid';
end; $$;
create function public.sn_save_question(p_user uuid,p_session uuid,p_question text)
returns void language plpgsql set search_path='' as $$
declare start_time timestamptz; begin
  select starts_at into strict start_time from public.sn_portal_sessions where id=p_session for share;
  if now()>=start_time-interval '48 hours' or not exists(select 1 from public.sn_portal_access where user_id=p_user and member_until>now()) then raise exception 'Submissions closed'; end if;
  insert into public.sn_portal_questions(session_id,user_id,question) values(p_session,p_user,btrim(p_question))
    on conflict(session_id,user_id) do update set question=excluded.question,updated_at=now(),selected=false;
end; $$;
revoke all on function public.sn_settle_order(text,numeric,text,text,text,boolean),public.sn_save_question(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.sn_settle_order(text,numeric,text,text,text,boolean),public.sn_save_question(uuid,uuid,text) to service_role;

-- Import only reconciled historical purchases. A verified Auth identity claims each reference once.
create table public.sn_portal_legacy_purchases (
  reference text primary key, buyer_email text not null,
  owns_playbook boolean not null, member_until timestamptz,
  claimed_by uuid references auth.users, check(owns_playbook or member_until is not null)
);
create index sn_portal_legacy_email on public.sn_portal_legacy_purchases(lower(buyer_email)) where claimed_by is null;
alter table public.sn_portal_legacy_purchases enable row level security;
revoke all on public.sn_portal_legacy_purchases from public,anon,authenticated;
grant select,insert,update on public.sn_portal_legacy_purchases to service_role;
create function public.sn_claim_legacy_access(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare buyer text; record public.sn_portal_legacy_purchases; begin
 select lower(email) into buyer from auth.users where id=p_user and email_confirmed_at is not null;
 for record in update public.sn_portal_legacy_purchases set claimed_by=p_user where lower(buyer_email)=buyer and claimed_by is null returning * loop
   insert into public.sn_portal_access(user_id,owns_playbook,member_until) values(p_user,record.owns_playbook,record.member_until)
   on conflict(user_id) do update set owns_playbook=public.sn_portal_access.owns_playbook or excluded.owns_playbook,
     member_until=greatest(public.sn_portal_access.member_until,excluded.member_until);
 end loop;
end; $$;
revoke all on function public.sn_claim_legacy_access(uuid) from public,anon,authenticated;
grant execute on function public.sn_claim_legacy_access(uuid) to service_role;

create table public.sn_portal_email_providers (
  singleton boolean primary key default true check (singleton),
  revision uuid not null default gen_random_uuid(),
  active text not null default 'resend' check (active in ('resend', 'manysend')),
  resend_from text not null default '',
  resend_secret text,
  manysend_from text not null default '',
  manysend_secret text,
  manysend_config jsonb
);

alter table public.sn_portal_email_providers enable row level security;
revoke all on public.sn_portal_email_providers from public, anon, authenticated, service_role;
grant select, update on public.sn_portal_email_providers to service_role;

insert into public.sn_portal_email_providers (singleton) values (true);

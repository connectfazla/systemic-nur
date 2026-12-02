create table public.sn_portal_playbook_editions (
  id uuid primary key default gen_random_uuid(),
  version text not null check (char_length(version) between 1 and 60 and version = btrim(version)),
  markdown text not null check (length(btrim(markdown)) > 0 and octet_length(markdown) <= 1048576),
  released_on date not null default (timezone('Asia/Dhaka', now())::date),
  published_at timestamptz not null default now()
);

create unique index sn_portal_playbook_edition_version
  on public.sn_portal_playbook_editions (lower(version));
alter table public.sn_portal_playbook_editions enable row level security;
revoke all on public.sn_portal_playbook_editions from public, anon, authenticated;
grant select, insert, update on public.sn_portal_playbook_editions to service_role;

-- Portal changes and their outbox entries commit in one transaction. Delivery
-- requires a separate scheduler call. Installing this migration sends no mail.
create table public.sn_portal_email_templates (
  event text primary key check (event in ('welcome','purchase','renewal','expiry','playbook_edition','meeting_reminder','new_replay')),
  subject text not null check (char_length(btrim(subject)) between 1 and 200 and subject !~ '[[:cntrl:]]'),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  enabled boolean not null default true
);
create table public.sn_portal_email_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  content_updates boolean not null default true
);
create table public.sn_portal_email_deliveries (
  id uuid primary key default gen_random_uuid(),
  event text not null references public.sn_portal_email_templates,
  source_key text not null,
  user_id uuid not null references auth.users on delete cascade,
  recipient text not null,
  context jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','skipped')),
  attempts integer not null default 0,
  cycle_attempts integer not null default 0,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  claim_token uuid,
  subject text, body text,
  last_error text,
  sent_at timestamptz,
  unique(event, source_key, user_id)
);
create index sn_email_queue_due on public.sn_portal_email_deliveries(available_at,id) where status = 'queued';
create index sn_email_queue_lease on public.sn_portal_email_deliveries(lease_until) where status = 'sending';
create index sn_email_queue_recent on public.sn_portal_email_deliveries(created_at desc,id desc);
alter table public.sn_portal_email_templates enable row level security;
alter table public.sn_portal_email_deliveries enable row level security;
alter table public.sn_portal_email_preferences enable row level security;
revoke all on public.sn_portal_email_templates, public.sn_portal_email_deliveries, public.sn_portal_email_preferences from public,anon,authenticated;
grant select,update on public.sn_portal_email_templates to service_role;
grant select on public.sn_portal_email_deliveries to service_role;
grant select,insert,update on public.sn_portal_email_preferences to service_role;

insert into public.sn_portal_email_templates(event,subject,body) values
  ('welcome','সিস্টেমিক নূরে স্বাগতম','আপনার অ্যাকাউন্ট তৈরি হয়েছে। আপনার সদস্য পোর্টালে প্রবেশ করুন: {{portal_url}}'),
  ('purchase','আপনার পেমেন্ট নিশ্চিত হয়েছে','{{product}} কেনার জন্য ধন্যবাদ। আপনার অর্ডার নম্বর {{order_id}}। আপনার কেনাকাটা দেখুন: {{portal_url}}'),
  ('renewal','আপনার সদস্যপদের মেয়াদ শেষ হতে চলেছে','আপনার সদস্যপদের মেয়াদ {{member_until}} পর্যন্ত। সদস্যপদ নবায়ন করতে পোর্টালে যান: {{portal_url}}'),
  ('expiry','আপনার সদস্যপদের মেয়াদ শেষ হয়েছে','আপনার সদস্যপদের মেয়াদ {{member_until}}-এ শেষ হয়েছে। নবায়নের তথ্য পাবেন এখানে: {{portal_url}}'),
  ('playbook_edition','প্লেবুকের নতুন সংস্করণ প্রকাশিত হয়েছে','আপনার লাইব্রেরিতে প্লেবুকের {{version}} সংস্করণটি পড়ুন: {{portal_url}}'),
  ('meeting_reminder','মেম্বারস লাইভ সেশনের স্মরণবার্তা','পরবর্তী সেশন: {{topic}}। সময়: {{starts_at}}। মিটিংয়ে যোগ দেওয়ার তথ্য পাবেন এখানে: {{portal_url}}'),
  ('new_replay','নতুন সেশন রেকর্ডিং এখন দেখা যাচ্ছে','{{topic}} সেশনের নতুন রেকর্ডিং আপনার পোর্টালে দেখুন: {{portal_url}}');

-- Only triggers and the scheduler call this helper. For broadcasts, snapshot
-- the eligible audience at publication. Check eligibility again on delivery.
create function public.sn_queue_portal_email(
  p_event text, p_key text, p_context jsonb, p_user uuid default null, p_available timestamptz default now()
) returns void language sql set search_path='' as $$
  insert into public.sn_portal_email_deliveries(event,source_key,user_id,recipient,context,available_at,status,last_error)
  select p_event,p_key,u.id,u.email,p_context,p_available,
    case when t.enabled or p_available > now() then 'queued' else 'skipped' end,
    case when not t.enabled and p_available <= now() then 'Sequence disabled.' end
  from auth.users u
  join public.sn_portal_email_templates t on t.event = p_event
  left join public.sn_portal_access a on a.user_id = u.id
  where u.email_confirmed_at is not null and nullif(u.email,'') is not null
    and (p_user is null or u.id = p_user)
    and case p_event
      when 'playbook_edition' then a.owns_playbook
      when 'new_replay' then a.member_until > p_available
      when 'meeting_reminder' then a.member_until > (p_context->>'starts_at')::timestamptz
      else u.id = p_user end
  on conflict(event,source_key,user_id) do nothing;
$$;

create function public.sn_email_on_verification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.email_confirmed_at is not null and (tg_op='INSERT' or old.email_confirmed_at is null) then
    perform public.sn_queue_portal_email('welcome',new.id::text,'{}',new.id);
  end if;
  return new;
end;
$$;
create trigger sn_portal_email_verified after insert or update of email_confirmed_at on auth.users
  for each row execute function public.sn_email_on_verification();

create function public.sn_email_on_payment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='paid' and (tg_op='INSERT' or old.status is distinct from 'paid') then
    perform public.sn_queue_portal_email('purchase',new.id,
      jsonb_build_object('product',new.product,'order_id',new.id),new.user_id);
  end if;
  return new;
end;
$$;
create trigger sn_portal_email_paid after insert or update of status on public.sn_portal_orders
  for each row execute function public.sn_email_on_payment();

create function public.sn_schedule_membership_email(p_user uuid,p_until timestamptz)
returns void language plpgsql set search_path='' as $$
declare
  k text := extract(epoch from p_until)::text;
  c jsonb := jsonb_build_object('member_until',p_until);
begin
  -- Superseded reminders never race a renewal or reappear on retry.
  update public.sn_portal_email_deliveries set status='skipped', last_error='Membership dates changed.'
  where user_id=p_user and event in ('renewal','expiry') and status='queued' and source_key is distinct from k;
  if p_until > now() then
    perform public.sn_queue_portal_email('renewal',k,c,p_user,greatest(now(),p_until-interval '3 days'));
    perform public.sn_queue_portal_email('expiry',k,c,p_user,p_until);
  end if;
end;
$$;
create function public.sn_email_on_access() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' or new.member_until is distinct from old.member_until then
    perform public.sn_schedule_membership_email(new.user_id,new.member_until);
  end if;
  return new;
end;
$$;
create trigger sn_portal_email_access after insert or update of member_until on public.sn_portal_access
  for each row execute function public.sn_email_on_access();
-- Preserve upcoming lifecycle messages for members who predate the queue.
select public.sn_schedule_membership_email(user_id,member_until)
from public.sn_portal_access where member_until > now();

create function public.sn_email_on_edition() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.sn_queue_portal_email('playbook_edition',new.id::text,jsonb_build_object('edition_id',new.id));
  return new;
end;
$$;
create trigger sn_portal_email_edition after insert on public.sn_portal_playbook_editions
  for each row execute function public.sn_email_on_edition();

create function public.sn_email_on_replay() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  videos text[];
  file_path text;
  c jsonb;
begin
  select array_agg(v order by v) into videos from (
    select unnest(new.recording_video_ids) as v except
    select unnest(case when tg_op='UPDATE' then old.recording_video_ids else '{}'::text[] end)
  ) additions;
  if new.recording_path <> '' and (tg_op='INSERT' or new.recording_path is distinct from old.recording_path) then
    file_path := new.recording_path;
  end if;
  if videos is not null or file_path is not null then
    c := jsonb_build_object('session_id',new.id,'videos',coalesce(videos,'{}'::text[]),'file',file_path);
    perform public.sn_queue_portal_email('new_replay',new.id::text || '/' || md5(c::text),c,null,greatest(now(),new.starts_at));
  end if;
  return new;
end;
$$;
create trigger sn_portal_email_replay after insert or update of recording_path,recording_video_ids on public.sn_portal_sessions
  for each row execute function public.sn_email_on_replay();

create function public.sn_prepare_portal_email() returns void
language plpgsql security definer set search_path='' as $$
declare s record;
begin
  -- The previous worker may have sent before crashing. An operator can check
  -- the provider and explicitly retry. Do not guess whether SMTP accepted it.
  update public.sn_portal_email_deliveries set status='failed',claim_token=null,lease_until=null,
    last_error='Delivery outcome unknown. Check the provider delivery log before retrying.'
    where status='sending' and lease_until<=now();
  for s in select id,starts_at from public.sn_portal_sessions
    where starts_at > now() and starts_at <= now()+interval '24 hours' and meeting_url <> ''
  loop
    perform public.sn_queue_portal_email('meeting_reminder',s.id::text || '/' || extract(epoch from s.starts_at)::text,
      jsonb_build_object('session_id',s.id,'starts_at',s.starts_at));
  end loop;
end;
$$;

create function public.sn_claim_portal_email(p_limit integer)
returns table(id uuid, claim_token uuid, recipient text, event text, subject text, body text, context jsonb)
language plpgsql security definer set search_path='' as $$
declare
  d public.sn_portal_email_deliveries;
  t public.sn_portal_email_templates;
  a public.sn_portal_access;
  s public.sn_portal_sessions;
  edition_version text;
  reason text;
  ctx jsonb;
begin
  for d in select q.* from public.sn_portal_email_deliveries q
    where q.status='queued' and q.available_at<=now()
    order by q.available_at,q.id limit least(greatest(p_limit,1),25) for update skip locked
  loop
    select * into strict t from public.sn_portal_email_templates et where et.event=d.event;
    select * into a from public.sn_portal_access ea where ea.user_id=d.user_id;
    reason := null;
    ctx := d.context;
    if not t.enabled then reason := 'Sequence disabled.';
    elsif not exists(select 1 from auth.users u where u.id=d.user_id and u.email_confirmed_at is not null and lower(u.email)=lower(d.recipient))
      then reason := 'Verified email address changed.';
    elsif d.event in ('playbook_edition','meeting_reminder','new_replay') and exists(
      select 1 from public.sn_portal_email_preferences p where p.user_id=d.user_id and not p.content_updates
    ) then reason := 'Member opted out of content and session updates.';
    elsif d.event in ('renewal','expiry') then
      if a.member_until is distinct from (ctx->>'member_until')::timestamptz
        or (d.event='renewal' and a.member_until<=now()) or (d.event='expiry' and a.member_until>now())
        then reason := 'Membership dates changed.'; end if;
    elsif d.event='playbook_edition' then
      select e.version into edition_version from public.sn_portal_playbook_editions e where e.id=(ctx->>'edition_id')::uuid;
      if a.owns_playbook is distinct from true or edition_version is null then reason := 'Edition unavailable to recipient.';
      else ctx := ctx || jsonb_build_object('version',edition_version); end if;
    elsif d.event in ('meeting_reminder','new_replay') then
      select * into s from public.sn_portal_sessions es where es.id=(ctx->>'session_id')::uuid;
      if s.id is null or coalesce(a.member_until<=now(),true) then reason := 'Session unavailable to recipient.';
      elsif d.event='meeting_reminder' and (s.starts_at<=now() or s.meeting_url='' or a.member_until<=s.starts_at
          or s.starts_at is distinct from (ctx->>'starts_at')::timestamptz) then reason := 'Meeting no longer eligible for reminder.';
      elsif d.event='new_replay' and not (
        coalesce(s.recording_path=ctx->>'file',false) or exists(
          select 1 from jsonb_array_elements_text(ctx->'videos') v where v=any(s.recording_video_ids)
        )
      ) then reason := 'Recording was removed.';
      elsif d.event='new_replay' and s.starts_at>now() then
        update public.sn_portal_email_deliveries q set available_at=s.starts_at where q.id=d.id;
        continue;
      end if;
      ctx := ctx || jsonb_build_object('topic',s.topic,'starts_at',s.starts_at);
    end if;
    if reason is not null then
      update public.sn_portal_email_deliveries q set status='skipped',last_error=reason where q.id=d.id;
      continue;
    end if;
    -- Freeze the template and context on the first attempt so provider
    -- idempotency keys refer to the same message when a send is retried.
    update public.sn_portal_email_deliveries q set status='sending',attempts=q.attempts+1,cycle_attempts=q.cycle_attempts+1,
      subject=coalesce(q.subject,t.subject),body=coalesce(q.body,t.body),
      context=case when q.subject is null then ctx else q.context end,
      claim_token=gen_random_uuid(),lease_until=now()+interval '5 minutes'
      where q.id=d.id returning q.* into d;
    id:=d.id; claim_token:=d.claim_token; recipient:=d.recipient; event:=d.event;
    subject:=d.subject; body:=d.body; context:=d.context;
    return next;
  end loop;
end;
$$;

create function public.sn_finish_portal_email(p_id uuid,p_token uuid,p_error text,p_uncertain boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.sn_portal_email_deliveries q set
    status=case when p_error is null then 'sent' when p_uncertain or q.cycle_attempts>=3 then 'failed' else 'queued' end,
    sent_at=case when p_error is null then now() end,
    available_at=case when p_error is not null and not p_uncertain and q.cycle_attempts<3 then
      now() + case when q.cycle_attempts=1 then interval '5 minutes' else interval '30 minutes' end
      else q.available_at end,
    last_error=left(p_error,500),claim_token=null,lease_until=null
  where q.id=p_id and q.status='sending' and q.claim_token=p_token;
  return found;
end;
$$;

create function public.sn_retry_portal_email(p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  update public.sn_portal_email_deliveries q set status='queued',cycle_attempts=0,available_at=now()
    where q.id=p_id and q.status='failed';
  return found;
end;
$$;

-- Trigger functions run as their owner (Supabase Auth cannot write the queue).
-- Only the four worker/administration RPCs can be invoked through the service API.
revoke all on function public.sn_queue_portal_email(text,text,jsonb,uuid,timestamptz),
  public.sn_schedule_membership_email(uuid,timestamptz),public.sn_email_on_verification(),
  public.sn_email_on_payment(),public.sn_email_on_access(),public.sn_email_on_edition(),public.sn_email_on_replay(),
  public.sn_prepare_portal_email(),public.sn_claim_portal_email(integer),
  public.sn_finish_portal_email(uuid,uuid,text,boolean),public.sn_retry_portal_email(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.sn_prepare_portal_email(),public.sn_claim_portal_email(integer),
  public.sn_finish_portal_email(uuid,uuid,text,boolean),public.sn_retry_portal_email(uuid) to service_role;

alter table public.sn_portal_sessions
  add column recording_video_ids text[] not null default '{}';

-- Keep the existing ordered IDs as the source for playback and publication email.
alter table public.sn_portal_sessions
  add column recording_titles jsonb not null default '{}' check (jsonb_typeof(recording_titles) = 'object'),
  add column recording_revision integer not null default 0;

create function public.sn_track_replay_changes() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Legacy session writes can change IDs without sending any title metadata.
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    into new.recording_titles
    from jsonb_each(new.recording_titles)
    where key = any(new.recording_video_ids);
  if new.recording_video_ids is distinct from old.recording_video_ids
     or new.recording_titles is distinct from old.recording_titles then
    new.recording_revision := old.recording_revision + 1;
  end if;
  return new;
end;
$$;

create trigger sn_track_replay_changes
  before update of recording_video_ids, recording_titles on public.sn_portal_sessions
  for each row execute function public.sn_track_replay_changes();

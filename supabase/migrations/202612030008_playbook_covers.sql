-- Keep the bounded raster image in the same private row as its Markdown.
-- A cover change and an edition revision commit together.
alter table public.sn_portal_playbook_editions
  add column cover_image text check (
    octet_length(cover_image) <= 1398127
    and cover_image ~ '^data:image/(jpeg|png|webp);base64,'
  ),
  add column has_cover boolean generated always as (cover_image is not null) stored;

-- Allow 'image' widget type and provision Supabase Storage 'board-assets' bucket with RLS
alter table public.board_widgets drop constraint if exists board_widgets_type_check;

alter table public.board_widgets add constraint board_widgets_type_check
  check (type in (
    'sticky', 'shape', 'text', 'frame', 'connector', 'pen', 'image',
    'table', 'kanban', 'doc', 'prototype', 'timeline', 'matrix',
    'journey', 'engage', 'talktrack', 'flow'
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'board-assets',
  'board-assets',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

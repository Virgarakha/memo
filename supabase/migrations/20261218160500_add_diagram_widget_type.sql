-- Allow 'diagram' Miro Diagram Focus Mode container widget type on public.board_widgets
alter table public.board_widgets drop constraint if exists board_widgets_type_check;

alter table public.board_widgets add constraint board_widgets_type_check
  check (type in (
    'sticky', 'shape', 'text', 'frame', 'connector', 'pen', 'image', 'embed',
    'table', 'kanban', 'doc', 'prototype', 'timeline', 'matrix',
    'journey', 'engage', 'talktrack', 'flow', 'diagram'
  )) not valid;

alter table public.board_widgets validate constraint board_widgets_type_check;

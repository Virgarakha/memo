-- Allow 'code' (Developer Code Block + SQL-to-ERD) and 'sticker' (Canvas Stamp/Reaction Sticker) on public.board_widgets
alter table public.board_widgets drop constraint if exists board_widgets_type_check;

alter table public.board_widgets add constraint board_widgets_type_check
  check (type in (
    'sticky', 'shape', 'text', 'frame', 'connector', 'pen', 'image', 'embed',
    'table', 'kanban', 'doc', 'prototype', 'timeline', 'matrix',
    'journey', 'engage', 'talktrack', 'flow', 'diagram', 'code', 'sticker'
  )) not valid;

alter table public.board_widgets validate constraint board_widgets_type_check;

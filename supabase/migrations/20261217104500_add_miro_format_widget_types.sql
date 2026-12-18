-- Add Miro Innovation Workspace structured format widget types to board_widgets
alter table public.board_widgets drop constraint if exists board_widgets_type_check;

alter table public.board_widgets add constraint board_widgets_type_check
  check (type in (
    'sticky',
    'shape',
    'text',
    'frame',
    'connector',
    'pen',
    'table',
    'kanban',
    'doc',
    'prototype',
    'timeline',
    'matrix',
    'journey',
    'engage',
    'talktrack',
    'flow'
  ));

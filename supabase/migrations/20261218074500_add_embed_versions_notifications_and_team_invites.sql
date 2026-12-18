-- 1. Allow 'embed' widget type & allow PDF uploads in 'board-assets' bucket
alter table public.board_widgets drop constraint if exists board_widgets_type_check;

alter table public.board_widgets add constraint board_widgets_type_check
  check (type in (
    'sticky', 'shape', 'text', 'frame', 'connector', 'pen', 'image', 'embed',
    'table', 'kanban', 'doc', 'prototype', 'timeline', 'matrix',
    'journey', 'engage', 'talktrack', 'flow'
  ));

update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array[
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'application/pdf'
    ]
where id = 'board-assets';

-- 2. Board Version History & Restore Snapshots
create table if not exists public.board_versions (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Creator',
  label text not null default 'Checkpoint',
  widget_count integer not null default 0 check (widget_count >= 0),
  widgets_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists board_versions_board_created_idx
  on public.board_versions (board_id, created_at desc);
create index if not exists board_versions_created_by_idx
  on public.board_versions (created_by);

alter table public.board_versions enable row level security;

grant select on public.board_versions to anon, authenticated;
grant insert, delete on public.board_versions to authenticated;

create policy "board_versions_select"
  on public.board_versions
  for select
  to anon, authenticated
  using ((select private.can_view_board(board_versions.board_id)));

create policy "board_versions_insert"
  on public.board_versions
  for insert
  to authenticated
  with check ((select private.can_edit_board_widgets(board_versions.board_id)));

create policy "board_versions_delete"
  on public.board_versions
  for delete
  to authenticated
  using (
    (select private.is_board_owner_or_admin(board_versions.board_id))
    or created_by = (select auth.uid())
  );

-- 3. In-App Notifications (@mention, comment replies, access requests, team invites)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null default 'Collaborator',
  board_id uuid references public.boards(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  kind text not null default 'mention' check (kind in ('mention', 'comment_reply', 'access_request', 'team_invite', 'system')),
  title text not null,
  body text not null default '',
  link_url text not null default '/dashboard',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_actor_id_idx
  on public.notifications (actor_id);
create index if not exists notifications_board_id_idx
  on public.notifications (board_id);
create index if not exists notifications_team_id_idx
  on public.notifications (team_id);

alter table public.notifications enable row level security;

grant select, insert, update, delete on public.notifications to authenticated;

create policy "notifications_select"
  on public.notifications
  for select
  to authenticated
  using (recipient_id = (select auth.uid()));

create policy "notifications_insert"
  on public.notifications
  for insert
  to authenticated
  with check (actor_id = (select auth.uid()));

create policy "notifications_update"
  on public.notifications
  for update
  to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

create policy "notifications_delete"
  on public.notifications
  for delete
  to authenticated
  using (recipient_id = (select auth.uid()));

-- 4. Team Invitations & Role Management
create table if not exists public.team_invitations (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  invited_email text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (team_id, invited_email)
);

create index if not exists team_invitations_team_id_idx
  on public.team_invitations (team_id);
create index if not exists team_invitations_invited_by_idx
  on public.team_invitations (invited_by);
create index if not exists team_invitations_email_idx
  on public.team_invitations (lower(invited_email));

alter table public.team_invitations enable row level security;

grant select, insert, update, delete on public.team_invitations to authenticated;

create policy "team_invitations_select"
  on public.team_invitations
  for select
  to authenticated
  using ((select private.is_team_member(team_invitations.team_id)));

create policy "team_invitations_insert"
  on public.team_invitations
  for insert
  to authenticated
  with check ((select private.is_team_admin(team_invitations.team_id)));

create policy "team_invitations_update"
  on public.team_invitations
  for update
  to authenticated
  using ((select private.is_team_admin(team_invitations.team_id)))
  with check ((select private.is_team_admin(team_invitations.team_id)));

create policy "team_invitations_delete"
  on public.team_invitations
  for delete
  to authenticated
  using ((select private.is_team_admin(team_invitations.team_id)));

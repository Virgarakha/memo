-- Memo (Miro Clone) Full Database Schema, Triggers, Indexes & RLS Policies
-- Generated for Supabase Postgres 17

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_color text not null default '#6366f1',
  role_title text not null default '',
  use_case text not null default '',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  plan text not null default 'free' check (plan in ('free', 'starter', 'business')),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index teams_owner_id_idx on public.teams (owner_id);

create table public.team_members (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (team_id, user_id)
);
create index team_members_user_id_idx on public.team_members (user_id);

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default '🚀',
  color text not null default '#6366f1',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index spaces_team_id_idx on public.spaces (team_id);
create index spaces_created_by_idx on public.spaces (created_by);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  space_id uuid references public.spaces(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled Board',
  description text not null default '',
  template_key text not null default 'blank',
  thumbnail_accent text not null default '#fde047',
  background_style text not null default 'dots' check (background_style in ('dots', 'grid', 'blank')),
  team_access text not null default 'edit' check (team_access in ('none', 'view', 'comment', 'edit')),
  public_access text not null default 'none' check (public_access in ('none', 'view', 'comment', 'edit')),
  private_mode_active boolean not null default false,
  timer_ends_at timestamptz,
  is_archived boolean not null default false,
  last_opened_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index boards_team_id_created_at_idx on public.boards (team_id, created_at desc);
create index boards_space_id_idx on public.boards (space_id);
create index boards_owner_id_idx on public.boards (owner_id);

create table public.board_stars (
  id bigint generated always as identity primary key,
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (board_id, user_id)
);
create index board_stars_user_id_idx on public.board_stars (user_id);

create table public.board_members (
  id bigint generated always as identity primary key,
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  invited_email text not null,
  role text not null default 'editor' check (role in ('viewer', 'commenter', 'editor')),
  created_at timestamptz not null default now(),
  unique (board_id, invited_email)
);
create index board_members_user_id_idx on public.board_members (user_id);

create table public.board_access_requests (
  id bigint generated always as identity primary key,
  board_id uuid not null references public.boards(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  requester_email text not null,
  requested_role text not null default 'editor' check (requested_role in ('viewer', 'commenter', 'editor')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  message text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (board_id, requester_id)
);
create index board_access_requests_requester_id_idx on public.board_access_requests (requester_id);

create table public.board_widgets (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  parent_frame_id uuid references public.board_widgets(id) on delete set null,
  type text not null check (type in ('sticky', 'shape', 'text', 'frame', 'connector', 'pen')),
  x double precision not null default 0,
  y double precision not null default 0,
  width double precision not null default 200,
  height double precision not null default 200,
  rotation double precision not null default 0,
  z_index integer not null default 0,
  content text not null default '',
  style jsonb not null default '{}'::jsonb,
  is_locked boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Creator',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index board_widgets_board_id_z_idx on public.board_widgets (board_id, z_index);
create index board_widgets_parent_frame_id_idx on public.board_widgets (parent_frame_id);
create index board_widgets_created_by_idx on public.board_widgets (created_by);

create table public.board_comments (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  parent_id uuid references public.board_comments(id) on delete cascade,
  x double precision not null default 0,
  y double precision not null default 0,
  content text not null default '',
  resolved boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Guest',
  author_color text not null default '#6366f1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index board_comments_board_id_idx on public.board_comments (board_id);
create index board_comments_parent_id_idx on public.board_comments (parent_id);
create index board_comments_author_id_idx on public.board_comments (author_id);

-- (See live database migration init_memo_schema for full triggers, private functions, and RLS policies)

alter table public.profiles
  add column if not exists avatar_url text;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_avatar_url text;
  v_color text;
  v_colors text[] := array['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#0ea5e9', '#10b981'];
  v_team_id uuid;
  v_space_id uuid;
  v_board_id uuid;
  v_frame_id uuid;
  v_sticky1_id uuid;
  v_sticky2_id uuid;
  v_shape_id uuid;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(split_part(coalesce(new.email, 'User'), '@', 1)), ''),
    'Memo Creator'
  );

  v_avatar_url := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  v_color := v_colors[1 + floor(random() * array_length(v_colors, 1))::int];

  insert into public.profiles (id, email, full_name, avatar_color, avatar_url)
  values (new.id, lower(coalesce(new.email, '')), v_name, v_color, v_avatar_url)
  on conflict (id) do update
    set avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        full_name = case
          when public.profiles.full_name = '' then excluded.full_name
          else public.profiles.full_name
        end;

  -- Link any pending board invites sent to this email before sign-up
  update public.board_members
  set user_id = new.id
  where user_id is null and lower(invited_email) = lower(coalesce(new.email, ''));

  -- Create default Free Team
  insert into public.teams (name, slug, plan, owner_id)
  values (
    v_name || '''s Team',
    'team-' || substr(replace(new.id::text, '-', ''), 1, 10) || '-' || substr(md5(random()::text), 1, 4),
    'free',
    new.id
  )
  returning id into v_team_id;

  -- Create default Space
  insert into public.spaces (team_id, name, description, icon, color, created_by)
  values (
    v_team_id,
    'Product Discovery',
    'Ruang kolaborasi utama untuk riset produk, arsitektur sistem, dan sprint planning.',
    '🚀',
    '#6366f1',
    new.id
  )
  returning id into v_space_id;

  -- Create "My First Board" with starter interactive widgets
  insert into public.boards (
    team_id, space_id, owner_id, title, description, template_key, thumbnail_accent, background_style, team_access, public_access
  )
  values (
    v_team_id,
    v_space_id,
    new.id,
    'My First Board',
    'Selamat datang di Memo! Geser kanvas, klik ganda untuk mengedit, atau bagikan link untuk kolaborasi real-time.',
    'welcome',
    '#fde047',
    'grid',
    'edit',
    'none'
  )
  returning id into v_board_id;

  v_frame_id := gen_random_uuid();
  v_sticky1_id := gen_random_uuid();
  v_sticky2_id := gen_random_uuid();
  v_shape_id := gen_random_uuid();

  insert into public.board_widgets (
    id, board_id, parent_frame_id, type, x, y, width, height, z_index, content, style, created_by, author_name
  )
  values
    (
      v_frame_id, v_board_id, null, 'frame', 120, 100, 920, 520, 1, '1. Kickoff & Ideation Workspace',
      '{"fill":"#ffffff","stroke":"#cbd5e1"}'::jsonb, new.id, v_name
    ),
    (
      v_sticky1_id, v_board_id, v_frame_id, 'sticky', 170, 180, 220, 200, 2,
      E'👋 Selamat datang di Memo!\n\nKlik dua kali sticky note ini untuk mulai menulis ide.',
      '{"fill":"#fef08a","textColor":"#1e293b","fontSize":15}'::jsonb, new.id, v_name
    ),
    (
      v_sticky2_id, v_board_id, v_frame_id, 'sticky', 430, 180, 220, 200, 3,
      E'⚡ Kolaborasi Real-Time\n\nKlik tombol Share di kanan atas untuk mengundang Visitor atau Tim.',
      '{"fill":"#bbf7d0","textColor":"#1e293b","fontSize":15}'::jsonb, new.id, v_name
    ),
    (
      v_shape_id, v_board_id, v_frame_id, 'shape', 720, 215, 250, 130, 4,
      'Ship MVP Feature 🚀',
      '{"variant":"rounded","fill":"#e0e7ff","stroke":"#4f46e5","strokeWidth":2,"textColor":"#1e1b4b","fontSize":16}'::jsonb, new.id, v_name
    ),
    (
      gen_random_uuid(), v_board_id, v_frame_id, 'connector', 650, 280, 70, 2, 5, '',
      jsonb_build_object(
        'fromId', v_sticky2_id,
        'toId', v_shape_id,
        'stroke', '#4f46e5',
        'strokeWidth', 2.5,
        'routing', 'curved',
        'endArrow', true
      ),
      new.id, v_name
    );

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

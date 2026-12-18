-- Fix MVCC snapshot visibility during INSERT/UPDATE ... RETURNING * in PostgREST
-- Short-circuits direct row ownership columns and marks RLS helper functions VOLATILE

drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams
  for select to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or (select private.can_view_team(id))
  );

drop policy if exists "team_members_select" on public.team_members;
create policy "team_members_select" on public.team_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_team_member(team_id))
  );

drop policy if exists "spaces_select" on public.spaces;
create policy "spaces_select" on public.spaces
  for select to anon, authenticated
  using (
    created_by = (select auth.uid())
    or (select private.can_view_team(team_id))
  );

drop policy if exists "boards_select" on public.boards;
create policy "boards_select" on public.boards
  for select to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or (select private.can_view_board(id))
  );

drop policy if exists "boards_update" on public.boards;
create policy "boards_update" on public.boards
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    or (select private.is_board_owner_or_admin(id))
    or (select private.can_edit_board_widgets(id))
  )
  with check (
    owner_id = (select auth.uid())
    or (select private.is_board_owner_or_admin(id))
    or (select private.can_edit_board_widgets(id))
  );

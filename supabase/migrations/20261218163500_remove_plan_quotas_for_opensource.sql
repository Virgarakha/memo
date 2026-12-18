-- Open-Source Edition: Remove all workspace plan quotas, 3-board edit locks,
-- plan-mutation restrictions, and paid template paywalls using non-destructive DDL.

create or replace function private.enforce_team_plan_supabase_only()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  return new;
end;
$function$;

update public.marketplace_templates
set is_paid = false,
    price_idr = 0
where is_paid = true or price_idr > 0;

create or replace function private.get_board_role_rank(
  p_board_id uuid,
  p_apply_quota boolean default false
)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := '';
  v_board record;
  v_rank integer := 0;
  v_member_role text;
begin
  select b.id, b.team_id, b.owner_id, b.team_access, b.public_access, b.is_archived
  into v_board
  from public.boards b
  where b.id = p_board_id;

  if not found then
    return 0;
  end if;

  if not v_board.is_archived then
    v_rank := case v_board.public_access
      when 'edit' then 3
      when 'comment' then 2
      when 'view' then 1
      else 0
    end;
  end if;

  if v_uid is not null then
    if v_board.owner_id = v_uid or exists (
      select 1 from public.teams t where t.id = v_board.team_id and t.owner_id = v_uid
    ) or exists (
      select 1 from public.team_members tm
      where tm.team_id = v_board.team_id and tm.user_id = v_uid and tm.role in ('owner', 'admin')
    ) then
      v_rank := 4;
    else
      if not v_board.is_archived and exists (
        select 1 from public.team_members tm
        where tm.team_id = v_board.team_id and tm.user_id = v_uid
      ) then
        v_rank := greatest(v_rank, case v_board.team_access
          when 'edit' then 3
          when 'comment' then 2
          when 'view' then 1
          else 0
        end);
      end if;

      if not v_board.is_archived then
        select p.email into v_email from public.profiles p where p.id = v_uid;
        select bm.role into v_member_role
        from public.board_members bm
        where bm.board_id = p_board_id
          and (bm.user_id = v_uid or (v_email <> '' and lower(bm.invited_email) = lower(v_email)))
        limit 1;

        if found then
          v_rank := greatest(v_rank, case v_member_role
            when 'editor' then 3
            when 'commenter' then 2
            when 'viewer' then 1
            else 0
          end);
        end if;
      end if;
    end if;
  end if;

  if p_apply_quota and v_rank > 1 and v_board.is_archived then
    return 1;
  end if;

  return v_rank;
end;
$function$;

create or replace function public.get_board_session_info(p_board_id uuid)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_raw_rank integer;
  v_eff_rank integer;
begin
  v_raw_rank := private.get_board_role_rank(p_board_id, false);
  v_eff_rank := private.get_board_role_rank(p_board_id, true);

  return jsonb_build_object(
    'board_exists', private.board_exists(p_board_id),
    'raw_role', case v_raw_rank
      when 4 then 'owner'
      when 3 then 'editor'
      when 2 then 'commenter'
      when 1 then 'viewer'
      else 'none'
    end,
    'effective_role', case v_eff_rank
      when 4 then 'owner'
      when 3 then 'editor'
      when 2 then 'commenter'
      when 1 then 'viewer'
      else 'none'
    end,
    'is_quota_locked', false
  );
end;
$function$;

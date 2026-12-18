-- Daily AI Sidekick prompt usage ledger per user (enforces Free plan daily AI quota)
create table if not exists public.ai_usage_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default current_date,
  prompt_count integer not null default 0 check (prompt_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

drop trigger if exists trg_ai_usage_daily_updated_at on public.ai_usage_daily;
create trigger trg_ai_usage_daily_updated_at
  before update on public.ai_usage_daily
  for each row execute function private.touch_updated_at();

-- Prevent client roles (anon, authenticated) from lowering or resetting prompt_count
create or replace function private.enforce_monotonic_ai_usage()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.usage_date is distinct from current_date or new.prompt_count <> 1 then
        raise exception 'Invalid initial AI usage record.'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.user_id is distinct from old.user_id
         or new.usage_date is distinct from old.usage_date
         or new.prompt_count <> old.prompt_count + 1 then
        raise exception 'AI usage counter cannot be decreased or tampered with.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_monotonic_ai_usage on public.ai_usage_daily;
create trigger trg_enforce_monotonic_ai_usage
  before insert or update on public.ai_usage_daily
  for each row execute function private.enforce_monotonic_ai_usage();

alter table public.ai_usage_daily enable row level security;

revoke all on public.ai_usage_daily from anon, authenticated;
grant select, insert, update on public.ai_usage_daily to authenticated;

drop policy if exists "ai_usage_daily_select" on public.ai_usage_daily;
create policy "ai_usage_daily_select"
  on public.ai_usage_daily
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "ai_usage_daily_insert" on public.ai_usage_daily;
create policy "ai_usage_daily_insert"
  on public.ai_usage_daily
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "ai_usage_daily_update" on public.ai_usage_daily;
create policy "ai_usage_daily_update"
  on public.ai_usage_daily
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

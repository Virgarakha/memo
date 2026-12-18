-- Prevent client roles (anon, authenticated) from ever setting or mutating public.teams.plan.
-- Only direct Supabase administration (Table Editor / SQL Editor / privileged DB roles) can change plan.
create or replace function private.enforce_team_plan_supabase_only()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and new.plan is distinct from 'free' then
      raise exception 'Perubahan paket (plan) hanya dapat dilakukan melalui Supabase.'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' and new.plan is distinct from old.plan then
      raise exception 'Perubahan paket (plan) hanya dapat dilakukan melalui Supabase.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_team_plan_supabase_only on public.teams;
create trigger trg_enforce_team_plan_supabase_only
  before insert or update on public.teams
  for each row
  execute function private.enforce_team_plan_supabase_only();

-- Disable client-side writes to payment & subscription tables while payment features are halted
drop policy if exists "plan_subscriptions_insert" on public.plan_subscriptions;
drop policy if exists "payment_orders_insert" on public.payment_orders;
drop policy if exists "payment_orders_update" on public.payment_orders;
drop policy if exists "template_purchases_insert" on public.template_purchases;

revoke insert, update, delete on public.plan_subscriptions from anon, authenticated;
revoke insert, update, delete on public.payment_orders from anon, authenticated;
revoke insert, update, delete on public.template_purchases from anon, authenticated;

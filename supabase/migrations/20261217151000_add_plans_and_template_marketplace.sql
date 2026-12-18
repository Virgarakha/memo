-- 1. Community & Paid/Free Template Marketplace Table
create table if not exists public.marketplace_templates (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  creator_name text not null default 'Creator',
  source_board_id uuid references public.boards(id) on delete set null,
  title text not null,
  description text not null default '',
  category text not null default 'Workflow',
  is_paid boolean not null default false,
  price_idr integer not null default 0 check (price_idr >= 0),
  thumbnail_url text,
  thumbnail_accent text not null default '#fde047',
  background_style text not null default 'grid' check (background_style in ('dots', 'grid', 'blank')),
  widgets_payload jsonb not null default '[]'::jsonb,
  widget_count integer not null default 0 check (widget_count >= 0),
  downloads_count integer not null default 0 check (downloads_count >= 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketplace_templates_creator_id_idx
  on public.marketplace_templates (creator_id);
create index if not exists marketplace_templates_source_board_id_idx
  on public.marketplace_templates (source_board_id);
create index if not exists marketplace_templates_published_created_idx
  on public.marketplace_templates (is_published, created_at desc);

drop trigger if exists trg_marketplace_templates_updated_at on public.marketplace_templates;
create trigger trg_marketplace_templates_updated_at
  before update on public.marketplace_templates
  for each row execute function private.touch_updated_at();

alter table public.marketplace_templates enable row level security;

grant select on public.marketplace_templates to anon, authenticated;
grant insert, update, delete on public.marketplace_templates to authenticated;

create policy "marketplace_templates_select"
  on public.marketplace_templates
  for select
  to anon, authenticated
  using (
    is_published = true
    or creator_id = (select auth.uid())
  );

create policy "marketplace_templates_insert"
  on public.marketplace_templates
  for insert
  to authenticated
  with check (creator_id = (select auth.uid()));

create policy "marketplace_templates_update"
  on public.marketplace_templates
  for update
  to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));

create policy "marketplace_templates_delete"
  on public.marketplace_templates
  for delete
  to authenticated
  using (creator_id = (select auth.uid()));

-- 2. Template Purchases & Usage Unlock Ledger
create table if not exists public.template_purchases (
  id bigint generated always as identity primary key,
  template_id uuid not null references public.marketplace_templates(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  amount_idr integer not null default 0 check (amount_idr >= 0),
  payment_method text not null default 'QRIS',
  created_at timestamptz not null default now(),
  unique (template_id, buyer_id)
);

create index if not exists template_purchases_buyer_id_idx
  on public.template_purchases (buyer_id);
create index if not exists template_purchases_template_id_idx
  on public.template_purchases (template_id);

alter table public.template_purchases enable row level security;

grant select, insert on public.template_purchases to authenticated;

create policy "template_purchases_select"
  on public.template_purchases
  for select
  to authenticated
  using (
    buyer_id = (select auth.uid())
    or exists (
      select 1
      from public.marketplace_templates mt
      where mt.id = template_purchases.template_id
        and mt.creator_id = (select auth.uid())
    )
  );

create policy "template_purchases_insert"
  on public.template_purchases
  for insert
  to authenticated
  with check (buyer_id = (select auth.uid()));

create or replace function private.bump_template_downloads_on_purchase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.marketplace_templates
  set downloads_count = downloads_count + 1
  where id = new.template_id;
  return new;
end;
$$;

revoke all on function private.bump_template_downloads_on_purchase() from public, anon, authenticated;

drop trigger if exists trg_bump_template_downloads on public.template_purchases;
create trigger trg_bump_template_downloads
  after insert on public.template_purchases
  for each row execute function private.bump_template_downloads_on_purchase();

-- 3. Team Plan Subscriptions Ledger (Free, Starter, Business)
create table if not exists public.plan_subscriptions (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  activated_by uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('free', 'starter', 'business')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  amount_idr integer not null default 0 check (amount_idr >= 0),
  payment_method text not null default 'QRIS',
  created_at timestamptz not null default now()
);

create index if not exists plan_subscriptions_team_id_idx
  on public.plan_subscriptions (team_id, created_at desc);
create index if not exists plan_subscriptions_activated_by_idx
  on public.plan_subscriptions (activated_by);

alter table public.plan_subscriptions enable row level security;

grant select, insert on public.plan_subscriptions to authenticated;

create policy "plan_subscriptions_select"
  on public.plan_subscriptions
  for select
  to authenticated
  using ((select private.is_team_member(plan_subscriptions.team_id)));

create policy "plan_subscriptions_insert"
  on public.plan_subscriptions
  for insert
  to authenticated
  with check (
    activated_by = (select auth.uid())
    and (select private.is_team_admin(plan_subscriptions.team_id))
  );

-- 4. Public Storage Bucket 'template-thumbnails' with Owner-Scoped Write RLS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'template-thumbnails',
  'template-thumbnails',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "template_thumbnails_select" on storage.objects;
create policy "template_thumbnails_select"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'template-thumbnails');

drop policy if exists "template_thumbnails_insert" on storage.objects;
create policy "template_thumbnails_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'template-thumbnails'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

drop policy if exists "template_thumbnails_update" on storage.objects;
create policy "template_thumbnails_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'template-thumbnails'
    and split_part(name, '/', 1) = (select auth.uid())::text
  )
  with check (
    bucket_id = 'template-thumbnails'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

drop policy if exists "template_thumbnails_delete" on storage.objects;
create policy "template_thumbnails_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'template-thumbnails'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

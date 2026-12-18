-- 1. Unified Payment Gateway Orders (Midtrans Snap/Core QRIS & VA + Stripe Checkout + Sandbox)
create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  order_type text not null check (order_type in ('plan_subscription', 'template_purchase')),
  team_id uuid references public.teams(id) on delete set null,
  target_plan text check (target_plan in ('starter', 'business')),
  billing_cycle text check (billing_cycle in ('monthly', 'yearly')),
  template_id uuid references public.marketplace_templates(id) on delete set null,
  template_title text not null default '',
  creator_id uuid references public.profiles(id) on delete set null,
  gross_amount_idr integer not null check (gross_amount_idr >= 0),
  platform_fee_idr integer not null default 0 check (platform_fee_idr >= 0),
  creator_net_idr integer not null default 0 check (creator_net_idr >= 0),
  gateway text not null default 'midtrans' check (gateway in ('midtrans', 'stripe', 'sandbox')),
  payment_channel text not null default 'QRIS',
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  gateway_reference text,
  checkout_url text,
  qr_string text,
  va_number text,
  paid_at timestamptz,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_orders_buyer_created_idx
  on public.payment_orders (buyer_id, created_at desc);
create index if not exists payment_orders_creator_created_idx
  on public.payment_orders (creator_id, created_at desc);
create index if not exists payment_orders_team_id_idx
  on public.payment_orders (team_id);
create index if not exists payment_orders_template_id_idx
  on public.payment_orders (template_id);

drop trigger if exists trg_payment_orders_updated_at on public.payment_orders;
create trigger trg_payment_orders_updated_at
  before update on public.payment_orders
  for each row execute function private.touch_updated_at();

alter table public.payment_orders enable row level security;

grant select, insert, update on public.payment_orders to authenticated;

create policy "payment_orders_select"
  on public.payment_orders
  for select
  to authenticated
  using (
    buyer_id = (select auth.uid())
    or creator_id = (select auth.uid())
  );

create policy "payment_orders_insert"
  on public.payment_orders
  for insert
  to authenticated
  with check (buyer_id = (select auth.uid()));

create policy "payment_orders_update"
  on public.payment_orders
  for update
  to authenticated
  using (buyer_id = (select auth.uid()))
  with check (buyer_id = (select auth.uid()));

-- 2. Creator Earnings Withdrawal & Payout Requests
create table if not exists public.creator_payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  amount_idr integer not null check (amount_idr >= 10000),
  bank_name text not null,
  account_number text not null,
  account_holder text not null,
  status text not null default 'processing' check (status in ('processing', 'completed', 'rejected')),
  notes text not null default '',
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists creator_payouts_creator_created_idx
  on public.creator_payouts (creator_id, created_at desc);

alter table public.creator_payouts enable row level security;

grant select, insert, update on public.creator_payouts to authenticated;

create policy "creator_payouts_select"
  on public.creator_payouts
  for select
  to authenticated
  using (creator_id = (select auth.uid()));

create policy "creator_payouts_insert"
  on public.creator_payouts
  for insert
  to authenticated
  with check (creator_id = (select auth.uid()));

create policy "creator_payouts_update"
  on public.creator_payouts
  for update
  to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));

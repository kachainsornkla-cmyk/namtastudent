-- ============================================================================
-- SANTAL & SILK — Haute Parfumerie Online Store
-- Supabase (PostgreSQL 15+) Initial Schema, Triggers, Views, Realtime & RLS
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Custom Enum Types
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.fragrance_family as enum (
    'Woody', 'Floral', 'Citrus', 'Oud', 'Fresh', 'Discovery'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.concentration_type as enum (
    'Eau de Parfum', 'Extrait de Parfum', 'Discovery Set'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method_type as enum (
    'promptpay', 'credit_card'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status_type as enum (
    'paid', 'preparing', 'shipped', 'delivered', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_change_type as enum (
    'order_deduction', 'auto_restock', 'manual_restock', 'threshold_update'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.line_delivery_channel as enum (
    'line_messaging_api', 'line_sandbox_preview'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.line_delivery_status as enum (
    'sent', 'delivered', 'failed'
  );
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- Store Admin Registry (RBAC)
create table if not exists public.store_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  granted_at timestamptz not null default now()
);

-- Products & Automatic Inventory Config
create table if not exists public.products (
  id text primary key check (id ~ '^[a-zA-Z0-9_\-]+$' and char_length(id) <= 128),
  sku text not null unique check (char_length(sku) between 2 and 40),
  name text not null check (char_length(name) between 2 and 120),
  thai_name text not null check (char_length(thai_name) between 2 and 140),
  concentration public.concentration_type not null,
  volume_ml integer not null check (volume_ml > 0 and volume_ml <= 500),
  family public.fragrance_family not null,
  price_thb numeric(12, 2) not null check (price_thb >= 100 and price_thb <= 250000),
  stock integer not null default 0 check (stock >= 0 and stock <= 10000),
  reorder_threshold integer not null default 5 check (reorder_threshold >= 0 and reorder_threshold <= 500),
  auto_restock_qty integer not null default 10 check (auto_restock_qty >= 0 and auto_restock_qty <= 1000),
  auto_restock_enabled boolean not null default true,
  total_sold integer not null default 0 check (total_sold >= 0),
  top_notes text[] not null default '{}',
  heart_notes text[] not null default '{}',
  base_notes text[] not null default '{}',
  description text not null check (char_length(description) between 10 and 800),
  image_url text not null default '' check (char_length(image_url) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Customer Orders (PromptPay & Credit Card)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique check (char_length(order_number) between 4 and 32),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_phone text not null check (char_length(customer_phone) between 8 and 24),
  shipping_address text not null check (char_length(shipping_address) between 6 and 400),
  line_user_id text check (line_user_id is null or char_length(line_user_id) <= 128),
  line_display_name text not null check (char_length(line_display_name) between 1 and 80),
  payment_method public.payment_method_type not null,
  payment_ref text not null check (char_length(payment_ref) between 4 and 80),
  card_last4 text check (card_last4 is null or card_last4 ~ '^[0-9]{4}$'),
  subtotal_thb numeric(12, 2) not null check (subtotal_thb >= 0),
  shipping_thb numeric(10, 2) not null default 0 check (shipping_thb >= 0),
  total_thb numeric(12, 2) not null check (total_thb > 0),
  status public.order_status_type not null default 'paid',
  primary_family public.fragrance_family not null,
  total_units integer not null check (total_units >= 1 and total_units <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Normalized Order Line Items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  product_name text not null,
  thai_name text not null,
  family public.fragrance_family not null,
  volume_ml integer not null check (volume_ml > 0),
  unit_price_thb numeric(12, 2) not null check (unit_price_thb >= 0),
  quantity integer not null check (quantity >= 1 and quantity <= 50),
  line_total_thb numeric(12, 2) generated always as (unit_price_thb * quantity) stored
);

-- LINE Order Status Notification Audit Log
create table if not exists public.line_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  user_id uuid references auth.users(id) on delete set null,
  line_display_name text not null,
  status public.order_status_type not null,
  message_title text not null check (char_length(message_title) <= 140),
  message_body text not null check (char_length(message_body) <= 500),
  delivery_channel public.line_delivery_channel not null default 'line_messaging_api',
  delivery_status public.line_delivery_status not null default 'delivered',
  created_at timestamptz not null default now()
);

-- Automatic Inventory Movement & Auto-Restock Audit Trail
create table if not exists public.stock_logs (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  product_name text not null,
  change_type public.stock_change_type not null,
  delta integer not null check (delta between -1000 and 1000),
  previous_stock integer not null check (previous_stock >= 0),
  new_stock integer not null check (new_stock >= 0),
  note text not null check (char_length(note) <= 240),
  actor_id text not null default 'system',
  created_at timestamptz not null default now()
);

-- Behavioral Recommendation Profiles
create table if not exists public.user_behavior_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'ลูกค้า',
  line_display_name text not null default '',
  viewed_product_ids text[] not null default '{}',
  carted_product_ids text[] not null default '{}',
  purchased_product_ids text[] not null default '{}',
  woody_score integer not null default 0 check (woody_score between 0 and 10000),
  floral_score integer not null default 0 check (floral_score between 0 and 10000),
  citrus_score integer not null default 0 check (citrus_score between 0 and 10000),
  oud_score integer not null default 0 check (oud_score between 0 and 10000),
  fresh_score integer not null default 0 check (fresh_score between 0 and 10000),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_products_family on public.products (family);
create index if not exists idx_orders_user_created on public.orders (user_id, created_at desc);
create index if not exists idx_orders_status_created on public.orders (status, created_at desc);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);
create index if not exists idx_line_notifications_order on public.line_notifications (order_id, created_at desc);
create index if not exists idx_stock_logs_product_created on public.stock_logs (product_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Helper Functions & Automated Triggers
-- ----------------------------------------------------------------------------

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_admins where user_id = auth.uid()
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_behavior_updated_at on public.user_behavior_profiles;
create trigger trg_behavior_updated_at
  before update on public.user_behavior_profiles
  for each row execute function public.touch_updated_at();

-- Automatic Stock Deduction + Auto-Restock Trigger on Order Item Insert
create or replace function public.handle_order_item_stock_deduction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prod public.products%rowtype;
  v_order_number text;
  v_after_stock integer;
  v_restocked_stock integer;
begin
  select * into v_prod
  from public.products
  where id = new.product_id
  for update;

  if not found then
    raise exception 'Product % not found', new.product_id;
  end if;

  if v_prod.stock < new.quantity then
    raise exception 'Insufficient stock for % (available: %, requested: %)',
      v_prod.name, v_prod.stock, new.quantity;
  end if;

  select order_number into v_order_number
  from public.orders
  where id = new.order_id;

  v_after_stock := v_prod.stock - new.quantity;

  update public.products
  set stock = v_after_stock,
      total_sold = total_sold + new.quantity,
      updated_at = now()
  where id = v_prod.id;

  insert into public.stock_logs (
    product_id, product_name, change_type, delta,
    previous_stock, new_stock, note, actor_id
  ) values (
    v_prod.id,
    v_prod.name,
    'order_deduction',
    -new.quantity,
    v_prod.stock,
    v_after_stock,
    format('ตัดสต็อกอัตโนมัติจากคำสั่งซื้อ %s', coalesce(v_order_number, new.order_id::text)),
    coalesce(auth.uid()::text, 'checkout-system')
  );

  -- Automatic replenishment if stock drops at or below reorder threshold
  if v_prod.auto_restock_enabled and v_prod.auto_restock_qty > 0 and v_after_stock <= v_prod.reorder_threshold then
    v_restocked_stock := v_after_stock + v_prod.auto_restock_qty;

    update public.products
    set stock = v_restocked_stock,
        updated_at = now()
    where id = v_prod.id;

    insert into public.stock_logs (
      product_id, product_name, change_type, delta,
      previous_stock, new_stock, note, actor_id
    ) values (
      v_prod.id,
      v_prod.name,
      'auto_restock',
      v_prod.auto_restock_qty,
      v_after_stock,
      v_restocked_stock,
      format('เติมสต็อกอัตโนมัติ (ต่ำกว่าจุดสั่งซื้อขั้นต่ำ %s ชิ้น)', v_prod.reorder_threshold),
      'auto-inventory-engine'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_order_item_stock_deduction on public.order_items;
create trigger trg_order_item_stock_deduction
  after insert on public.order_items
  for each row execute function public.handle_order_item_stock_deduction();

-- Automatic LINE Notification Log Trigger on Order Created or Status Changed
create or replace function public.handle_order_status_line_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_body text;
  v_payment_label text;
begin
  if tg_op = 'UPDATE' and old.status = new.status then
    return new;
  end if;

  v_payment_label := case
    when new.payment_method = 'promptpay' then 'พร้อมเพย์ QR'
    else 'บัตรเครดิต/เดบิต'
  end;

  case new.status
    when 'paid' then
      v_title := format('ยืนยันการชำระเงินแล้ว · %s', new.order_number);
      v_body := format('ขอบคุณคุณ%s ระบบได้รับยอด ฿%s (%s) เรียบร้อยแล้ว ทีมงานกำลังตรวจสอบคำสั่งซื้อ',
        new.customer_name, to_char(new.total_thb, 'FM999,999,990'), v_payment_label);
    when 'preparing' then
      v_title := format('กำลังจัดเตรียมบรรจุภัณฑ์ · %s', new.order_number);
      v_body := format('คำสั่งซื้อ %s กำลังถูกบรรจุลงกล่องกันกระแทกพร้อมการ์ดกลิ่นทดลอง เตรียมจัดส่งภายในวันนี้',
        new.order_number);
    when 'shipped' then
      v_title := format('จัดส่งพัสดุแล้ว · %s', new.order_number);
      v_body := format('คำสั่งซื้อของคุณ%s ถูกส่งมอบให้ขนส่งด่วนพิเศษแล้ว คาดว่าจะถึงภายใน 1–2 วันทำการ',
        new.customer_name);
    when 'delivered' then
      v_title := format('ส่งมอบความหอมสำเร็จ · %s', new.order_number);
      v_body := format('พัสดุ %s ถูกส่งถึงมือคุณ%s เรียบร้อยแล้ว ขอให้เพลิดเพลินกับกลิ่นหอมจาก SANTAL & SILK',
        new.order_number, new.customer_name);
    when 'cancelled' then
      v_title := format('แจ้งยกเลิกคำสั่งซื้อ · %s', new.order_number);
      v_body := format('คำสั่งซื้อ %s ถูกยกเลิกเรียบร้อยแล้ว หากมีการชำระเงินระบบจะคืนยอดภายใน 3–5 วันทำการ',
        new.order_number);
  end case;

  insert into public.line_notifications (
    order_id, order_number, user_id, line_display_name,
    status, message_title, message_body, delivery_channel, delivery_status
  ) values (
    new.id, new.order_number, new.user_id, new.line_display_name,
    new.status, v_title, v_body, 'line_messaging_api', 'sent'
  );

  return new;
end;
$$;

drop trigger if exists trg_order_status_line_notification on public.orders;
create trigger trg_order_status_line_notification
  after insert or update of status on public.orders
  for each row execute function public.handle_order_status_line_notification();

-- ----------------------------------------------------------------------------
-- 5. Real-Time Sales Analytics Views
-- ----------------------------------------------------------------------------

create or replace view public.v_realtime_sales_summary as
select
  count(*) filter (where status <> 'cancelled') as total_orders,
  count(*) filter (where status in ('paid', 'preparing', 'shipped')) as active_orders,
  coalesce(sum(total_thb) filter (where status <> 'cancelled'), 0) as total_revenue_thb,
  coalesce(sum(total_thb) filter (where status <> 'cancelled' and created_at >= date_trunc('day', now())), 0) as today_revenue_thb,
  coalesce(round(avg(total_thb) filter (where status <> 'cancelled'), 2), 0) as average_order_value_thb,
  coalesce(sum(total_units) filter (where status <> 'cancelled'), 0) as total_units_sold,
  count(*) filter (where status <> 'cancelled' and payment_method = 'promptpay') as promptpay_orders,
  coalesce(sum(total_thb) filter (where status <> 'cancelled' and payment_method = 'promptpay'), 0) as promptpay_revenue_thb,
  count(*) filter (where status <> 'cancelled' and payment_method = 'credit_card') as credit_card_orders,
  coalesce(sum(total_thb) filter (where status <> 'cancelled' and payment_method = 'credit_card'), 0) as credit_card_revenue_thb
from public.orders;

create or replace view public.v_sales_by_family as
select
  oi.family,
  sum(oi.quantity) as total_units,
  sum(oi.line_total_thb) as total_revenue_thb
from public.order_items oi
join public.orders o on o.id = oi.order_id
where o.status <> 'cancelled'
group by oi.family
order by total_revenue_thb desc;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.store_admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.line_notifications enable row level security;
alter table public.stock_logs enable row level security;
alter table public.user_behavior_profiles enable row level security;

-- store_admins: users can check only their own admin record
create policy "store_admins_select_own"
  on public.store_admins for select
  using (user_id = auth.uid());

-- products: public catalog read, admin-only mutations
create policy "products_public_read"
  on public.products for select
  using (true);

create policy "products_admin_write"
  on public.products for all
  using (public.is_store_admin())
  with check (public.is_store_admin());

-- orders: PII isolated to owner or admin
create policy "orders_select_owner_or_admin"
  on public.orders for select
  using (user_id = auth.uid() or public.is_store_admin());

create policy "orders_insert_owner"
  on public.orders for insert
  with check (user_id = auth.uid() and status = 'paid');

create policy "orders_update_admin_only"
  on public.orders for update
  using (public.is_store_admin())
  with check (public.is_store_admin());

-- order_items: scoped to parent order ownership or admin
create policy "order_items_select_owner_or_admin"
  on public.order_items for select
  using (
    public.is_store_admin() or exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

create policy "order_items_insert_owner"
  on public.order_items for insert
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

-- line_notifications: owner or admin read (inserts handled via trigger or admin)
create policy "line_notifications_select_owner_or_admin"
  on public.line_notifications for select
  using (user_id = auth.uid() or public.is_store_admin());

create policy "line_notifications_insert_admin"
  on public.line_notifications for insert
  with check (public.is_store_admin());

-- stock_logs: admin-only read/write (deductions & auto-restocks inserted by security definer trigger)
create policy "stock_logs_admin_select"
  on public.stock_logs for select
  using (public.is_store_admin());

create policy "stock_logs_admin_insert"
  on public.stock_logs for insert
  with check (public.is_store_admin());

-- user_behavior_profiles: strictly isolated to owner or admin
create policy "behavior_profiles_select_owner_or_admin"
  on public.user_behavior_profiles for select
  using (user_id = auth.uid() or public.is_store_admin());

create policy "behavior_profiles_upsert_owner"
  on public.user_behavior_profiles for insert
  with check (user_id = auth.uid());

create policy "behavior_profiles_update_owner"
  on public.user_behavior_profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 7. Supabase Realtime Publication
-- ----------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.line_notifications;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.stock_logs;
exception when duplicate_object then null; end $$;

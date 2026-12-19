-- RF ICE POPS ERP: initial PostgreSQL schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'sales' check (role in ('admin','manager','production','sales','accountant')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.current_role()
returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and active = true $$;

create or replace function public.has_role(allowed text[])
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_role() = any(allowed), false) $$;

create table if not exists public.products (
 id uuid primary key default gen_random_uuid(), sku text unique, name text not null,
 category text not null check(category in ('fruit_pop','milk_pop')),
 flavour text not null default '', size_ml numeric(10,2) not null check(size_ml > 0),
 retail_price_lkr numeric(12,2) not null default 0 check(retail_price_lkr >= 0),
 wholesale_price_lkr numeric(12,2) not null default 0 check(wholesale_price_lkr >= 0),
 active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.raw_materials (
 id uuid primary key default gen_random_uuid(), sku text unique, name text not null,
 unit text not null, reorder_level numeric(14,3) not null default 0,
 active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.recipes (
 id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id),
 batch_litres numeric(12,3) not null check(batch_litres > 0), notes text not null default '',
 active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.recipe_items (
 id uuid primary key default gen_random_uuid(), recipe_id uuid not null references public.recipes(id) on delete cascade,
 raw_material_id uuid not null references public.raw_materials(id), quantity numeric(14,3) not null check(quantity > 0),
 unit_cost_lkr numeric(12,4) not null default 0 check(unit_cost_lkr >= 0)
);
create table if not exists public.stock_movements (
 id uuid primary key default gen_random_uuid(), item_type text not null check(item_type in ('raw_material','finished_product')),
 raw_material_id uuid references public.raw_materials(id), product_id uuid references public.products(id),
 movement_type text not null check(movement_type in ('opening','purchase','production_use','production_output','sale','adjustment','waste')),
 quantity numeric(14,3) not null check(quantity <> 0), unit_cost_lkr numeric(12,4) not null default 0,
 reference text not null default '', notes text not null default '', created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 check ((item_type='raw_material' and raw_material_id is not null and product_id is null) or
        (item_type='finished_product' and product_id is not null and raw_material_id is null))
);
create table if not exists public.production_batches (
 id uuid primary key default gen_random_uuid(), batch_no text not null unique,
 product_id uuid not null references public.products(id), recipe_id uuid references public.recipes(id),
 produced_at timestamptz not null default now(), packets_produced integer not null check(packets_produced >= 0),
 packets_rejected integer not null default 0 check(packets_rejected >= 0),
 unit_cost_lkr numeric(12,4) not null default 0, notes text not null default '',
 created_by uuid references auth.users(id)
);
create table if not exists public.customers (
 id uuid primary key default gen_random_uuid(), name text not null, phone text not null default '',
 address text not null default '', customer_type text not null default 'wholesale' check(customer_type in ('wholesale','retail')),
 created_at timestamptz not null default now()
);
create table if not exists public.sales_invoices (
 id uuid primary key default gen_random_uuid(), invoice_no text not null unique,
 customer_id uuid references public.customers(id), sale_type text not null check(sale_type in ('wholesale','retail')),
 sold_at timestamptz not null default now(), subtotal_lkr numeric(12,2) not null default 0,
 discount_lkr numeric(12,2) not null default 0, total_lkr numeric(12,2) not null default 0,
 paid_lkr numeric(12,2) not null default 0, payment_method text not null default 'cash',
 status text not null default 'posted' check(status in ('draft','posted','void')),
 created_by uuid references auth.users(id)
);
create table if not exists public.sales_invoice_items (
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references public.sales_invoices(id) on delete cascade,
 product_id uuid not null references public.products(id), quantity integer not null check(quantity > 0),
 unit_price_lkr numeric(12,2) not null check(unit_price_lkr >= 0),
 line_total_lkr numeric(12,2) not null check(line_total_lkr >= 0)
);
create table if not exists public.purchases (
 id uuid primary key default gen_random_uuid(), supplier_name text not null, purchased_at timestamptz not null default now(),
 reference text not null default '', total_lkr numeric(12,2) not null default 0, paid_lkr numeric(12,2) not null default 0,
 notes text not null default '', created_by uuid references auth.users(id)
);
create table if not exists public.expenses (
 id uuid primary key default gen_random_uuid(), expense_date date not null default current_date,
 category text not null, description text not null default '', amount_lkr numeric(12,2) not null check(amount_lkr > 0),
 payment_method text not null default 'cash', created_by uuid references auth.users(id)
);
create table if not exists public.freezer_logs (
 id uuid primary key default gen_random_uuid(), logged_at timestamptz not null default now(),
 temperature_c numeric(5,2), notes text not null default '', logged_by uuid references auth.users(id)
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.raw_materials enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.production_batches enable row level security;
alter table public.customers enable row level security;
alter table public.sales_invoices enable row level security;
alter table public.sales_invoice_items enable row level security;
alter table public.purchases enable row level security;
alter table public.expenses enable row level security;
alter table public.freezer_logs enable row level security;

-- Staff can read operational data when their profile is active.
do $$ declare t text; begin
 foreach t in array array['products','raw_materials','recipes','recipe_items','stock_movements','production_batches','customers','sales_invoices','sales_invoice_items','purchases','expenses','freezer_logs'] loop
  execute format('drop policy if exists staff_read on public.%I',t);
  execute format('create policy staff_read on public.%I for select to authenticated using (public.current_role() is not null)',t);
  execute format('drop policy if exists managers_write on public.%I',t);
  execute format('create policy managers_write on public.%I for all to authenticated using (public.has_role(array[''admin'',''manager'',''production'',''sales'',''accountant''])) with check (public.has_role(array[''admin'',''manager'',''production'',''sales'',''accountant'']))',t);
 end loop;
end $$;
drop policy if exists profile_read_self_or_admin on public.profiles;
create policy profile_read_self_or_admin on public.profiles for select to authenticated using (id=auth.uid() or public.has_role(array['admin','manager']));
drop policy if exists profile_admin_manage on public.profiles;
create policy profile_admin_manage on public.profiles for all to authenticated using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));

-- IMPORTANT: This starter schema provides access control, not finished accounting workflows.
-- Production/sales posting must later be moved into validated database transactions/RPCs
-- so ingredient consumption, freezer quantities, invoices and ledger entries cannot drift.

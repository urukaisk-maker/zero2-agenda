-- =============================================================================
-- IMPORTANTE — RE-EJECUCIÓN SEGURA: este archivo es idempotente.
-- Puedes volver a ejecutarlo entero en el SQL Editor de Supabase sin errores:
--   * cada policy va precedida de `drop policy if exists`
--   * tablas/índices usan `if not exists`
-- Los `alter table ... enable row level security` no tienen efecto secundario.
-- =============================================================================
-- ============================================================================
-- Zero Two Agenda - Supabase Schema & Seed Script
-- ============================================================================
-- Ejecuta este script completo en el editor SQL de Supabase.
-- Crea todas las tablas necesarias, habilita RLS con políticas de seguridad
-- y prepara la base de datos para el seeding automático desde el frontend.
-- ============================================================================

-- ============================================================================
-- 1. EXTENSIONES
-- ============================================================================
create extension if not exists "uuid-ossp";

-- ============================================================================
-- 2. TABLAS
-- ============================================================================

-- Eventos / Tareas
create table if not exists events (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text,
  description text,
  date date,
  start_time time,
  end_time time,
  category text,
  priority text,
  reminder boolean default false,
  completed boolean default false,
  recurring boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Entradas del diario
create table if not exists diary_entries (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text,
  content text,
  mood text,
  date date,
  media jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Time Capsules (cartas al futuro)
create table if not exists time_capsules (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  content text,
  unlock_date date,
  is_locked boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Misiones
create table if not exists missions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text,
  description text,
  points integer,
  completed boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Hábitos
create table if not exists habits (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text,
  description text,
  streak integer default 0,
  completed boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Recetas
create table if not exists recipes (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text,
  ingredients text[],
  instructions text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Plan de comidas semanal
create table if not exists meal_plan (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  day text,
  recipe_id integer,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Completar tareas (tabla alternativa para tracking de progreso)
create table if not exists task_completion (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  event_id uuid references events not null,
  completed boolean default false,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Transacciones financieras (Klaxo-Coins)
create table if not exists transactions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  amount numeric not null,
  type text not null,
  category text,
  description text,
  date date,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Metas de ahorro (Klaxo-Coins)
create table if not exists goals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null,
  target_amount numeric not null,
  current_amount numeric default 0,
  target_date date,
  icon text default '💰',
  unlocked boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Registro de sueño (WellnessCenter)
create table if not exists sleep (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  hours numeric,
  quality integer,
  "createdAt" timestamp with time zone default timezone('utc'::text, now()),
  unique (user_id, date)
);

-- Proyectos y Metas
create table if not exists projects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  description text,
  category text default 'personal',
  status text default 'idea',
  priority text default 'media',
  due_date date,
  tasks jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Lookbook y Portfolio de Peluquería
create table if not exists lookbook_items (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  technique text,
  hair_type text,
  face_shape text,
  image_url text,
  notes text,
  is_favorite boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table events enable row level security;
alter table diary_entries enable row level security;
alter table time_capsules enable row level security;
alter table missions enable row level security;
alter table habits enable row level security;
alter table recipes enable row level security;
alter table meal_plan enable row level security;
alter table task_completion enable row level security;
alter table transactions enable row level security;
alter table goals enable row level security;
alter table sleep enable row level security;
alter table projects enable row level security;
alter table lookbook_items enable row level security;

-- ============================================================================
-- 4. POLÍTICAS DE SEGURIDAD (cada usuario ve solo sus datos)
-- ============================================================================

-- events
drop policy if exists "Users can view their own events" on events;
create policy "Users can view their own events" on events for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own events" on events;
create policy "Users can create their own events" on events for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own events" on events;
create policy "Users can update their own events" on events for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own events" on events;
create policy "Users can delete their own events" on events for delete using (auth.uid() = user_id);

-- diary_entries
drop policy if exists "Users can view their own diary entries" on diary_entries;
create policy "Users can view their own diary entries" on diary_entries for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own diary entries" on diary_entries;
create policy "Users can create their own diary entries" on diary_entries for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own diary entries" on diary_entries;
create policy "Users can update their own diary entries" on diary_entries for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own diary entries" on diary_entries;
create policy "Users can delete their own diary entries" on diary_entries for delete using (auth.uid() = user_id);

-- time_capsules
drop policy if exists "Users can view their own time capsules" on time_capsules;
create policy "Users can view their own time capsules" on time_capsules for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own time capsules" on time_capsules;
create policy "Users can create their own time capsules" on time_capsules for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own time capsules" on time_capsules;
create policy "Users can update their own time capsules" on time_capsules for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own time capsules" on time_capsules;
create policy "Users can delete their own time capsules" on time_capsules for delete using (auth.uid() = user_id);

-- missions
drop policy if exists "Users can view their own missions" on missions;
create policy "Users can view their own missions" on missions for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own missions" on missions;
create policy "Users can create their own missions" on missions for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own missions" on missions;
create policy "Users can update their own missions" on missions for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own missions" on missions;
create policy "Users can delete their own missions" on missions for delete using (auth.uid() = user_id);

-- habits
drop policy if exists "Users can view their own habits" on habits;
create policy "Users can view their own habits" on habits for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own habits" on habits;
create policy "Users can create their own habits" on habits for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own habits" on habits;
create policy "Users can update their own habits" on habits for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own habits" on habits;
create policy "Users can delete their own habits" on habits for delete using (auth.uid() = user_id);

-- recipes
drop policy if exists "Users can view their own recipes" on recipes;
create policy "Users can view their own recipes" on recipes for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own recipes" on recipes;
create policy "Users can create their own recipes" on recipes for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own recipes" on recipes;
create policy "Users can update their own recipes" on recipes for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own recipes" on recipes;
create policy "Users can delete their own recipes" on recipes for delete using (auth.uid() = user_id);

-- meal_plan
drop policy if exists "Users can view their own meal plan" on meal_plan;
create policy "Users can view their own meal plan" on meal_plan for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own meal plan" on meal_plan;
create policy "Users can create their own meal plan" on meal_plan for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own meal plan" on meal_plan;
create policy "Users can update their own meal plan" on meal_plan for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own meal plan" on meal_plan;
create policy "Users can delete their own meal plan" on meal_plan for delete using (auth.uid() = user_id);

-- task_completion
drop policy if exists "Users can view their own task completions" on task_completion;
create policy "Users can view their own task completions" on task_completion for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own task completions" on task_completion;
create policy "Users can create their own task completions" on task_completion for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own task completions" on task_completion;
create policy "Users can update their own task completions" on task_completion for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own task completions" on task_completion;
create policy "Users can delete their own task completions" on task_completion for delete using (auth.uid() = user_id);

-- transactions
drop policy if exists "Users can view their own transactions" on transactions;
create policy "Users can view their own transactions" on transactions for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own transactions" on transactions;
create policy "Users can create their own transactions" on transactions for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own transactions" on transactions;
create policy "Users can update their own transactions" on transactions for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own transactions" on transactions;
create policy "Users can delete their own transactions" on transactions for delete using (auth.uid() = user_id);

-- goals
drop policy if exists "Users can view their own goals" on goals;
create policy "Users can view their own goals" on goals for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own goals" on goals;
create policy "Users can create their own goals" on goals for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own goals" on goals;
create policy "Users can update their own goals" on goals for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own goals" on goals;
create policy "Users can delete their own goals" on goals for delete using (auth.uid() = user_id);

-- sleep
drop policy if exists "Users can view their own sleep" on sleep;
create policy "Users can view their own sleep" on sleep for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own sleep" on sleep;
create policy "Users can create their own sleep" on sleep for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own sleep" on sleep;
create policy "Users can update their own sleep" on sleep for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own sleep" on sleep;
create policy "Users can delete their own sleep" on sleep for delete using (auth.uid() = user_id);

-- projects
drop policy if exists "Users can view their own projects" on projects;
create policy "Users can view their own projects" on projects for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own projects" on projects;
create policy "Users can create their own projects" on projects for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own projects" on projects;
create policy "Users can update their own projects" on projects for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own projects" on projects;
create policy "Users can delete their own projects" on projects for delete using (auth.uid() = user_id);

-- lookbook_items
drop policy if exists "Users can view their own lookbook items" on lookbook_items;
create policy "Users can view their own lookbook items" on lookbook_items for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own lookbook items" on lookbook_items;
create policy "Users can create their own lookbook items" on lookbook_items for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own lookbook items" on lookbook_items;
create policy "Users can update their own lookbook items" on lookbook_items for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own lookbook items" on lookbook_items;
create policy "Users can delete their own lookbook items" on lookbook_items for delete using (auth.uid() = user_id);

-- salon_clients
create table if not exists salon_clients (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  service text default 'Color + Matiz',
  formula text not null,
  oxidant text default '20 Vol · 35 min',
  porosity text default 'Media',
  visit_date text,
  notes text,
  created_at timestamptz default now()
);
alter table salon_clients enable row level security;
drop policy if exists "Users can manage own salon_clients" on salon_clients;
create policy "Users can manage own salon_clients" on salon_clients for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- salon_transactions, salon_stock, wishlist_trips
create table if not exists salon_transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  client_name text,
  service text not null,
  amount numeric(10,2) not null default 0,
  payment_method text default 'Tarjeta',
  service_date date not null default current_date,
  notes text,
  created_at timestamptz default now()
);
alter table salon_transactions enable row level security;
drop policy if exists "Users can manage own salon_transactions" on salon_transactions;
create policy "Users can manage own salon_transactions" on salon_transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists salon_stock (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  item_name text not null,
  brand text,
  shade text,
  quantity integer not null default 1,
  min_quantity integer not null default 2,
  unit text default 'uds',
  created_at timestamptz default now()
);
alter table salon_stock enable row level security;
drop policy if exists "Users can manage own salon_stock" on salon_stock;
create policy "Users can manage own salon_stock" on salon_stock for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists wishlist_trips (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  kind text not null default 'trip',
  title text not null,
  location text,
  target_date text,
  budget numeric(10,2) default 0,
  saved_amount numeric(10,2) default 0,
  status text default 'dream',
  priority text default 'media',
  notes text,
  image_url text,
  created_at timestamptz default now()
);
alter table wishlist_trips enable row level security;
drop policy if exists "Users can manage own wishlist_trips" on wishlist_trips;
create policy "Users can manage own wishlist_trips" on wishlist_trips for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- 5. ÍNDICES (para rendimiento)
-- ============================================================================
create index if not exists idx_events_user_date on events(user_id, date);
create index if not exists idx_diary_user_created on diary_entries(user_id, created_at desc);
create index if not exists idx_capsules_user_unlock on time_capsules(user_id, unlock_date);
create index if not exists idx_mealplan_user_day on meal_plan(user_id, day);
create index if not exists idx_salon_clients_user on salon_clients(user_id, created_at desc);
create index if not exists idx_salon_tx_user_date on salon_transactions(user_id, service_date desc);
create index if not exists idx_salon_stock_user on salon_stock(user_id, item_name);
create index if not exists idx_wishlist_user on wishlist_trips(user_id, created_at desc);


-- ============================================================================
-- 6. PERFIL Y BUZÓN PERSONAL @miha.es (Correo)
--    El correo es SOLO para Miha Casimiro Marín: su buzón personal
--    miha@miha.es es la única dirección del dominio. Esta tabla guarda como
--    mucho su fila (user_id = su cuenta); `mailbox_address` es ÚNICO.
--    El navegador solo puede LEER su fila (RLS + grant solo SELECT): las
--    filas las crea/actualiza únicamente la Edge Function
--    `provision-mailbox` con service_role, tras comprobar que la sesión es
--    la de Miha. La contraseña del buzón NUNCA se guarda aquí.
--    Estados: pending_activation, provisioning (creándose en OVH), ready
--    (activo), no_slots (sin slot libre), error.
-- ============================================================================
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  mailbox_localpart text not null unique,
  mailbox_address text not null unique,
  mailbox_status text not null default 'pending_activation'
    check (mailbox_status in ('pending_activation', 'provisioning', 'ready', 'no_slots', 'error')),
  ovh_account_id text,
  ovh_platform_id text,
  ovh_slot_id text,
  last_error text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);
alter table profiles add column if not exists display_name text;
alter table profiles add column if not exists mailbox_localpart text;
alter table profiles add column if not exists mailbox_address text;
alter table profiles add column if not exists mailbox_status text not null default 'pending_activation';
alter table profiles add column if not exists ovh_account_id text;
alter table profiles add column if not exists ovh_platform_id text;
alter table profiles add column if not exists ovh_slot_id text;
alter table profiles add column if not exists last_error text;
alter table profiles add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table profiles add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table profiles enable row level security;
grant select on profiles to authenticated;
revoke insert, update, delete on profiles from authenticated;
revoke all on profiles from anon;

drop policy if exists "Users can view their own profile" on profiles;
create policy "Users can view their own profile" on profiles for select using (auth.uid() = user_id);
drop policy if exists "Users can create their own profile" on profiles;
drop policy if exists "Users can update their own profile" on profiles;

create index if not exists idx_profiles_mailbox_status on profiles(mailbox_status);

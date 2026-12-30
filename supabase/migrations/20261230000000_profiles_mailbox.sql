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

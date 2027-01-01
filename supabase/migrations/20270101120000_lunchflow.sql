-- Lunch Flow (automatické napojení bank přes Platform API, connect sessions).
-- bank_links: co uživatel vidí v appce (jen SELECT vlastních řádků).
-- lunchflow_users / lunchflow_sessions: jen service role (Edge Functions).

create table if not exists public.bank_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'lunchflow',
  external_connection_id text not null,
  upstream_provider text,
  institution_name text,
  institution_logo text,
  status text not null default 'connecting',
  status_reason text,
  consent_expires_at timestamptz,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bank_links_user_provider_conn_key unique (user_id, provider, external_connection_id)
);

create index if not exists bank_links_user_id_idx on public.bank_links (user_id);

drop trigger if exists bank_links_set_updated_at on public.bank_links;
create trigger bank_links_set_updated_at
  before update on public.bank_links
  for each row execute procedure public.update_updated_at_column();

alter table public.bank_links enable row level security;
alter table public.bank_links force row level security;

drop policy if exists "bank_links_select_own" on public.bank_links;
create policy "bank_links_select_own" on public.bank_links
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.bank_links from public, anon, authenticated;
grant select on table public.bank_links to authenticated;

create table if not exists public.lunchflow_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  lf_user_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.lunchflow_users enable row level security;
alter table public.lunchflow_users force row level security;
revoke all on table public.lunchflow_users from public, anon, authenticated;

create table if not exists public.lunchflow_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'created',
  exit_status text,
  created_at timestamptz not null default now(),
  checked_at timestamptz
);

create index if not exists lunchflow_sessions_user_id_idx on public.lunchflow_sessions (user_id);

alter table public.lunchflow_sessions enable row level security;
alter table public.lunchflow_sessions force row level security;
revoke all on table public.lunchflow_sessions from public, anon, authenticated;

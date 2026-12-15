-- Admin přehled: log RevenueCat událostí + jedna agregační funkce pro dashboard.
create table if not exists public.revenue_events (
  id text primary key,                 -- RevenueCat event.id (idempotence)
  type text not null,
  app_user_id text,
  product_id text,
  store text,
  environment text,
  period_type text,                    -- TRIAL / NORMAL / INTRO / PROMOTIONAL
  price_usd numeric,                   -- event.price (USD)
  price_local numeric,                 -- event.price_in_purchased_currency
  currency text,
  country_code text,
  event_at timestamptz not null default now(),
  raw jsonb
);
alter table public.revenue_events enable row level security;  -- bez policies = jen service role
create index if not exists idx_revenue_events_event_at on public.revenue_events (event_at desc);

create or replace function public.admin_dashboard()
returns jsonb
language sql
stable
security definer
set search_path = public, auth
as $$
with
active as (
  select u.id,
         greatest(u.last_sign_in_at, (select max(t.created_at) from public.transactions t where t.user_id = u.id)) as last_active
  from auth.users u
),
ev as (select * from public.revenue_events where coalesce(environment,'PRODUCTION') = 'PRODUCTION'),
days as (select generate_series(current_date - 29, current_date, interval '1 day')::date d)
select jsonb_build_object(
  'generated_at', now(),
  'users_total', (select count(*) from auth.users),
  'users_new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
  'users_new_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
  'active_1d', (select count(*) from active where last_active > now() - interval '1 day'),
  'active_7d', (select count(*) from active where last_active > now() - interval '7 days'),
  'active_30d', (select count(*) from active where last_active > now() - interval '30 days'),
  'premium_active', (select count(*) from public.users where premium_until > now()),
  'households', (select count(*) from public.households),
  'transactions_total', (select count(*) from public.transactions),
  'signups_by_day', (select jsonb_agg(jsonb_build_object('d', d, 'n',
      (select count(*) from auth.users u where u.created_at::date = days.d)) order by d) from days),
  'active_by_day', (select jsonb_agg(jsonb_build_object('d', d, 'n',
      (select count(distinct t.user_id) from public.transactions t where t.created_at::date = days.d)) order by d) from days),
  'trials_started_30d', (select count(*) from ev where type = 'INITIAL_PURCHASE' and period_type = 'TRIAL' and event_at > now() - interval '30 days'),
  'paid_purchases_30d', (select count(*) from ev where type in ('INITIAL_PURCHASE','RENEWAL','PRODUCT_CHANGE','NON_RENEWING_PURCHASE')
                           and coalesce(period_type,'NORMAL') <> 'TRIAL' and coalesce(price_local,0) > 0 and event_at > now() - interval '30 days'),
  'cancellations_30d', (select count(*) from ev where type = 'CANCELLATION' and event_at > now() - interval '30 days'),
  'revenue_30d_czk', (select coalesce(round(sum(price_local)),0) from ev where currency = 'CZK' and type in ('INITIAL_PURCHASE','RENEWAL','PRODUCT_CHANGE','NON_RENEWING_PURCHASE') and event_at > now() - interval '30 days'),
  'revenue_30d_usd', (select coalesce(round(sum(price_usd)::numeric, 2),0) from ev where type in ('INITIAL_PURCHASE','RENEWAL','PRODUCT_CHANGE','NON_RENEWING_PURCHASE') and event_at > now() - interval '30 days'),
  'revenue_total_usd', (select coalesce(round(sum(price_usd)::numeric, 2),0) from ev where type in ('INITIAL_PURCHASE','RENEWAL','PRODUCT_CHANGE','NON_RENEWING_PURCHASE')),
  'recent_events', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]'::jsonb) from (
      select jsonb_build_object('at', event_at, 'type', type, 'store', store, 'product', product_id,
                                'period', period_type, 'price', price_local, 'currency', currency) x
      from ev order by event_at desc limit 15) s)
);
$$;
revoke all on function public.admin_dashboard() from public, anon, authenticated;

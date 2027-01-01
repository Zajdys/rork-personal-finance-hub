-- OAuth tok Lunch Flow (Salt Edge) potřebuje skutečný e-mail uživatele; ukládáme, se kterým je registrován.
alter table public.lunchflow_users add column if not exists lf_email text;

-- Vlastní kategorie domácnosti: číst je mohou všichni členové domácnosti (zápis dál jen autor).
create policy custom_categories_household_read on public.custom_categories
  for select
  using (household_id is not null and household_id in (select public.get_user_household_ids()));

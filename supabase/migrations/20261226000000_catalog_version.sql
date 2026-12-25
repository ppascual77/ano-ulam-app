-- One tiny row per dataset the app caches. Triggers bump it when something the
-- app shows changed, so a phone asks "same version?" instead of downloading.
create table public.catalog_versions (
  name       text primary key check (name in ('meals', 'prices')),
  version    bigint not null default 1,
  changed_at timestamptz not null default now(),
  last_xid   xid8                       -- bump once per transaction
);
insert into public.catalog_versions (name) values ('meals'), ('prices');
alter table public.catalog_versions enable row level security;
revoke all on public.catalog_versions from anon, authenticated;
grant select (name, version) on public.catalog_versions to anon, authenticated;
create policy "Anyone can read catalog versions" on public.catalog_versions for select using (true);

create function public.bump_catalog_version(p_name text) returns void
language sql security definer set search_path = '' as $$
  update public.catalog_versions
     set version = version + 1, changed_at = now(), last_xid = pg_current_xact_id()
   where name = p_name and last_xid is distinct from pg_current_xact_id();
$$;
revoke execute on function public.bump_catalog_version(text) from public, anon, authenticated;

create function public.track_catalog_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  -- Bookkeeping that changes nothing on screen. save_count is left out on
  -- purpose (every save would invalidate every phone): see catalog_state().
  v_ignore text[] := array['save_count', 'placeholder_saves', 'updated_at', 'ingredients_synced_at',
    'price_last_updated_at', 'price_last_attempted_at', 'usda_last_attempted_at', 'last_verified_at',
    'piece_verified_at', 'density_verified_at', 'macros_verified_at', 'price_verified_at', 'created_at'];
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - v_ignore end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - v_ignore end;
begin
  if v_old is not distinct from v_new then return null; end if;

  if tg_table_name = 'meals' then
    -- Pending or rejected recipes aren't in the catalog.
    if 'approved' in (coalesce(v_old ->> 'status', ''), coalesce(v_new ->> 'status', '')) then
      perform public.bump_catalog_version('meals');
    end if;
  elsif tg_table_name = 'meal_ingredients' then
    if exists (select 1 from public.meals m where m.status = 'approved'
               and m.id in ((v_old ->> 'meal_id')::uuid, (v_new ->> 'meal_id')::uuid)) then
      perform public.bump_catalog_version('meals');
    end if;
  elsif tg_table_name = 'ingredients' then
    perform public.bump_catalog_version('meals');
    perform public.bump_catalog_version('prices');   -- Price Watch shows their nutrition
  else                                               -- da_commodities, daily_prices
    perform public.bump_catalog_version('prices');
  end if;
  return null;
end $$;
revoke execute on function public.track_catalog_change() from public, anon, authenticated;

create trigger meals_catalog_version            after insert or update or delete on public.meals            for each row execute function public.track_catalog_change();
create trigger meal_ingredients_catalog_version after insert or update or delete on public.meal_ingredients for each row execute function public.track_catalog_change();
create trigger ingredients_catalog_version      after insert or update or delete on public.ingredients      for each row execute function public.track_catalog_change();
create trigger da_commodities_catalog_version   after insert or update or delete on public.da_commodities   for each row execute function public.track_catalog_change();
create trigger daily_prices_catalog_version     after insert or update or delete on public.daily_prices     for each row execute function public.track_catalog_change();

-- The one cheap check: versions, plus live save counts (~8 KB).
create function public.catalog_state() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'meals',  (select version from public.catalog_versions where name = 'meals'),
    'prices', (select version from public.catalog_versions where name = 'prices'),
    'saves',  (select coalesce(jsonb_object_agg(id, save_count), '{}'::jsonb)
                 from public.meals where status = 'approved' and archived_at is null and save_count > 0));
$$;
grant execute on function public.catalog_state() to anon, authenticated;

-- Latest and week-ago price per commodity: replaces ~8.7k history rows.
create view public.price_watch_latest with (security_invoker = true) as
select c.id, c.commodity, c.specification, c.section, c.unit, c.unit_size, c.ingredient_id,
       c.latest_price, c.latest_price_date, w.price as week_ago_price,
       i.calories, i.protein, i.carbohydrates, i.fat, i.basis_amount, i.basis_unit
from public.da_commodities c
left join public.ingredients i on i.id = c.ingredient_id
left join lateral (
  select d.price from public.daily_prices d
  where d.da_commodity_id = c.id
    and d.price_date <= c.latest_price_date - 7
    and d.price_date >= (now() at time zone 'Asia/Manila')::date - 37
  order by d.price_date desc limit 1) w on true
where c.latest_price is not null;
revoke all on public.price_watch_latest from anon, authenticated;
grant select on public.price_watch_latest to anon, authenticated;

-- Chart history, one compact row per commodity ([[date, price], ...]).
create function public.price_history(p_ids uuid[] default null, p_days int default 37)
returns table (id uuid, daily jsonb)
language sql stable security invoker set search_path = '' as $$
  select d.da_commodity_id, jsonb_agg(jsonb_build_array(d.price_date, d.price) order by d.price_date)
  from public.daily_prices d
  where d.price_date >= (now() at time zone 'Asia/Manila')::date - least(p_days, 37)
    and (p_ids is null or d.da_commodity_id = any (p_ids))
  group by d.da_commodity_id;
$$;
grant execute on function public.price_history(uuid[], int) to anon, authenticated;

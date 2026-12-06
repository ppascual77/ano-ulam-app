-- Community "Trending today" and "12 people saved this today": how many
-- people saved each catalog meal in the last day and the last week, as
-- totals only. saved_meals stays owner-only. This function reads it as the
-- definer and returns counts per meal, never who saved.
--
-- A count under 5 never comes back: a meal with fewer than 5 savers in the
-- week isn't listed, and a day count under 5 comes back as 0, so a small
-- number can't point to one person ("1 person saved this today").
-- Only meals everyone can see: approved, not archived.

create index saved_meals_saved_at on public.saved_meals (saved_at desc) where meal_id is not null;

create function public.get_trending_meals(p_limit integer default 10)
returns table (meal_id uuid, saves_today integer, saves_week integer)
language sql stable security definer set search_path = public as $$
  with counts as (
    -- People, not rows: one person counts once per meal.
    select s.meal_id,
           count(distinct s.user_id) filter (where s.saved_at > now() - interval '1 day')::int as today,
           count(distinct s.user_id)::int as week
    from public.saved_meals s
    join public.meals m on m.id = s.meal_id
    where s.saved_at > now() - interval '7 days'
      and m.status = 'approved'
      and m.archived_at is null
    group by s.meal_id
  ), shown as (
    select c.meal_id, case when c.today >= 5 then c.today else 0 end as today, c.week
    from counts c
    where c.week >= 5
  )
  select meal_id, today, week
  from shown
  order by today desc, week desc, meal_id
  limit least(greatest(coalesce(p_limit, 10), 1), 20);
$$;

-- Guests too: the totals are anonymous, like meals.save_count, and Home's
-- cards show the trending badge to guests.
revoke execute on function public.get_trending_meals(integer) from public;
grant execute on function public.get_trending_meals(integer) to anon, authenticated;

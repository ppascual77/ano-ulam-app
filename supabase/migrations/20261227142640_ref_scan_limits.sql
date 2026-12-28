-- Scan your ref, fewer scans (Patrick, 2026-12-27): Pro 30 a month (was 50),
-- the free trial and earned Pro 5 in all (was 10). Free stays at 1 ever, and
-- Pro at 10 a day. The rest of 20261227132844_ref_scans.sql is unchanged.
-- What the app says: frontend/core/pro/scanLimits.ts, change both together.
create or replace function public.ref_scan_allowance(p_user uuid)
returns table (tier text, max_scans integer, scans_left integer, left_today integer, resets_on date)
language sql stable security definer set search_path = public as $$
  with t as (
    select public.ref_scan_tier(p_user) as tier,
      date_trunc('month', now() at time zone 'Asia/Manila') as month_start,
      date_trunc('day', now() at time zone 'Asia/Manila') as day_start
  ),
  counted as (
    select s.created_at at time zone 'Asia/Manila' as at
    from public.ref_scans s, t
    where s.user_id = p_user and s.tier = t.tier
      and (s.status = 'done' or (s.status = 'pending' and s.created_at > now() - interval '5 minutes'))
  )
  select t.tier,
    case t.tier when 'pro' then 30 when 'tryout' then 5 else 1 end,
    greatest(0, case t.tier
      when 'pro' then 30 - (select count(*) from counted where at >= t.month_start)
      when 'tryout' then 5 - (select count(*) from counted)
      else 1 - (select count(*) from counted)
    end)::integer,
    case when t.tier = 'pro' then greatest(0, 10 - (select count(*) from counted where at >= t.day_start))::integer end,
    case when t.tier = 'pro' then (t.month_start + interval '1 month')::date end
  from t where t.tier is not null;
$$;

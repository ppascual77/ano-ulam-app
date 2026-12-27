-- Scan your ref: every photo read costs money (OpenAI), so scans are counted
-- here, not on the phone, and claimed before the photo is sent.
--
--   free    1 ever
--   tryout  10 in total: earned Pro days and the free trial (Pro, but not
--           paying yet), so nobody can use up a month's scans and leave
--   pro     50 a calendar month (Philippine time), at most 10 a day
--
-- On top, for the bill: 30 tries a day per account (a refunded scan still
-- cost us) and 2,000 a day over the whole app.
--
-- Only the scan-ref edge function (service role) claims and finishes scans;
-- the app can only ask what's left (my_ref_scans).

-- When the App Store / Play free trial ends; null when not in one. Written
-- with pro_until by the revenuecat-webhook. Not in the users' update grant,
-- so nobody can edit their own.
alter table public.users add column pro_trial_until timestamptz;

create table public.ref_scans (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  tier          text not null check (tier in ('free', 'tryout', 'pro')),
  -- refunded: our side failed or there was no food in it, so it doesn't count.
  status        text not null default 'pending' check (status in ('pending', 'done', 'refunded')),
  created_at    timestamptz not null default now(),
  -- How many items it found and what it really cost. Never what was found.
  found         integer,
  model         text,
  input_tokens  integer,
  output_tokens integer
);
create index ref_scans_user_idx on public.ref_scans (user_id, created_at desc);
create index ref_scans_created_idx on public.ref_scans (created_at);

alter table public.ref_scans enable row level security;
-- No policies and no grants: only the functions below touch it.
revoke all on public.ref_scans from public, anon, authenticated;

create function public.ref_scan_tier(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when pro_until > now() and not coalesce(pro_trial_until > now(), false) then 'pro'
    when pro_until > now() or pro_reward_until > now() then 'tryout'
    else 'free'
  end
  from public.users where id = p_user;
$$;

-- What's left right now. A pending scan counts for 5 minutes, then it's
-- taken as failed (the function died before finishing it).
create function public.ref_scan_allowance(p_user uuid)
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
    case t.tier when 'pro' then 50 when 'tryout' then 10 else 1 end,
    greatest(0, case t.tier
      when 'pro' then 50 - (select count(*) from counted where at >= t.month_start)
      when 'tryout' then 10 - (select count(*) from counted)
      else 1 - (select count(*) from counted)
    end)::integer,
    case when t.tier = 'pro' then greatest(0, 10 - (select count(*) from counted where at >= t.day_start))::integer end,
    case when t.tier = 'pro' then (t.month_start + interval '1 month')::date end
  from t where t.tier is not null;
$$;

/* Takes one scan before the photo is read. denied: null (go), 'limit' (none
   left), 'day_limit' (Pro's 10 today), 'tries' (30 today) or 'busy' (the
   whole app's day is used up). One at a time, so two phones can't both take
   the last one. */
create function public.claim_ref_scan(p_user uuid)
returns table (scan_id uuid, denied text)
language plpgsql security definer set search_path = public as $$
declare
  a record;
  v_day timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('ref_scans'));
  select * into a from public.ref_scan_allowance(p_user);
  if not found then
    raise exception 'no such user';
  end if;
  if a.scans_left <= 0 then
    return query select null::uuid, 'limit'; return;
  end if;
  if a.left_today is not null and a.left_today <= 0 then
    return query select null::uuid, 'day_limit'; return;
  end if;
  if (select count(*) from public.ref_scans s where s.user_id = p_user and s.created_at >= v_day) >= 30 then
    return query select null::uuid, 'tries'; return;
  end if;
  if (select count(*) from public.ref_scans s where s.created_at >= v_day) >= 2000 then
    return query select null::uuid, 'busy'; return;
  end if;
  insert into public.ref_scans (user_id, tier) values (p_user, a.tier) returning id into v_id;
  return query select v_id, null::text;
end $$;

/* p_ok false: refunded. */
create function public.finish_ref_scan(p_scan uuid, p_ok boolean, p_found integer default null, p_model text default null, p_input integer default null, p_output integer default null)
returns void
language sql security definer set search_path = public as $$
  update public.ref_scans
    set status = case when p_ok then 'done' else 'refunded' end,
        found = p_found, model = p_model, input_tokens = p_input, output_tokens = p_output
    where id = p_scan and status = 'pending';
$$;

/* The signed-in user's own allowance, for the camera's note and Settings. */
create function public.my_ref_scans()
returns table (tier text, max_scans integer, scans_left integer, left_today integer, resets_on date)
language sql stable security definer set search_path = public as $$
  select * from public.ref_scan_allowance(auth.uid());
$$;

revoke execute on function public.ref_scan_tier(uuid) from public, anon, authenticated;
revoke execute on function public.ref_scan_allowance(uuid) from public, anon, authenticated;
revoke execute on function public.claim_ref_scan(uuid) from public, anon, authenticated;
revoke execute on function public.finish_ref_scan(uuid, boolean, integer, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.my_ref_scans() from public, anon;
grant execute on function public.claim_ref_scan(uuid) to service_role;
grant execute on function public.finish_ref_scan(uuid, boolean, integer, text, integer, integer) to service_role;
grant execute on function public.my_ref_scans() to authenticated;

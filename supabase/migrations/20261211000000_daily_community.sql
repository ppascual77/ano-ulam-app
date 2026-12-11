-- Daily community push (7:00 PM PH): what other people shared since the last
-- one, at most once a day: new Food Posts, and user recipes an admin
-- approved. Nothing new: no push.
--
-- Never counted for a person: their own posts and recipes (a poster already
-- gets "Your recipe is live"), hidden posts, posts they reported, and
-- anything by people they blocked. Recipes are named (an admin reviewed
-- them); posts and their authors aren't, since posts show unreviewed.
--
-- Respects Push notifications (users.push_enabled) and its own switch
-- (Settings → Notifications → Community). Only goes to phones whose app has
-- that switch (push_tokens.community): an app from before this feature
-- couldn't turn it off, and tapping it would only open the app.

-- ---- the setting --------------------------------------------------------------
alter table public.users add column push_community boolean not null default true;
grant update (push_community) on public.users to authenticated;

-- ---- which phones can get it ----------------------------------------------------
alter table public.push_tokens add column community boolean not null default false;

-- Same as 20261110000000_push_notifications.sql, plus p_community. Apps from
-- before this call it without p_community, which reads as false.
drop function public.register_push_token(text, text);
create function public.register_push_token(p_token text, p_platform text, p_community boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if p_token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'not an Expo push token';
  end if;
  insert into public.push_tokens (token, user_id, platform, community, updated_at)
    values (p_token, auth.uid(), p_platform, coalesce(p_community, false), now())
    on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform,
      community = excluded.community, updated_at = now();
end $$;
revoke execute on function public.register_push_token(text, text, boolean) from public, anon;
grant execute on function public.register_push_token(text, text, boolean) to authenticated;

-- ---- the daily push ---------------------------------------------------------------
alter table public.price_alert_log drop constraint price_alert_log_kind_check;
alter table public.price_alert_log add constraint price_alert_log_kind_check
  check (kind = any (array['daily', 'weekly', 'new_meals', 'community']));

create function public.send_daily_community() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_since timestamptz;
  v_messages jsonb;
  v_count int;
begin
  if exists (select 1 from public.price_alert_log where kind = 'community' and price_date >= v_today) then
    return 'already handled today';
  end if;

  -- Since the last run, and never older than about a day.
  select greatest(max(sent_at), now() - interval '25 hours') into v_since
    from public.price_alert_log where kind = 'community';

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'title', case
        when n.posts > 0 and r.recipes > 0 then 'What''s everyone cooking and eating? 👀'
        when r.recipes = 1 then 'New recipe from the community 🍳'
        when r.recipes > 1 then format('%s new recipes from the community 🍳', r.recipes)
        when n.posts = 1 then 'Someone shared a food post 🍽️'
        else 'What''s everyone eating? 👀'
      end,
      'body', case
        when n.posts > 0 and r.recipes > 0 then format('%s new food post%s and %s new recipe%s. Come see what everyone''s sharing.',
          n.posts, case when n.posts > 1 then 's' else '' end, r.recipes, case when r.recipes > 1 then 's' else '' end)
        when r.recipes > 0 then r.names || case when r.recipes > 3 then ' and more' else '' end || case when r.recipes = 1 then '. Try it at home!' else '. Try one at home!' end
        when n.posts = 1 then 'See what''s on their plate today.'
        else format('%s new food posts. See what everyone''s saying about their food.', n.posts)
      end,
      'sound', 'default',
      -- Where a tap lands: the Community tab if there are posts, else the
      -- recipe itself (mealId), else Discover's recipes.
      'data', jsonb_build_object('type', 'community', 'tab', case when n.posts > 0 then 'community' else 'recipes' end)
        || case when n.posts = 0 and r.recipes = 1 then jsonb_build_object('mealId', r.meal_id) else '{}'::jsonb end
    )), count(*)
    into v_messages, v_count
    from public.push_tokens t
    join public.users u on u.id = t.user_id
    cross join lateral (
      select count(*) as posts
      from public.food_posts p
      where p.created_at > v_since
        and p.hidden_at is null
        and p.user_id <> u.id
        and not exists (select 1 from public.post_reports pr where pr.post_id = p.id and pr.reporter_id = u.id)
        and not exists (select 1 from public.user_blocks b where b.blocker_id = u.id and b.blocked_id = p.user_id)
    ) n
    cross join lateral (
      -- Up to 3 names, newest first.
      select count(*) as recipes,
        string_agg(left(m.name, 60), ', ' order by m.published_at desc, m.id) filter (where m.rn <= 3) as names,
        (array_agg(m.id order by m.published_at desc, m.id))[1] as meal_id
      from (
        select x.id, x.name, x.published_at, row_number() over (order by x.published_at desc, x.id) as rn
        from public.meals x
        where x.status = 'approved' and x.archived_at is null
          and x.poster_id is not null and x.poster_id <> u.id
          and x.published_at > v_since
          and not exists (select 1 from public.user_blocks b where b.blocker_id = u.id and b.blocked_id = x.poster_id)
      ) m
    ) r
    where t.community and u.push_enabled and u.push_community and (n.posts > 0 or r.recipes > 0);

  perform public.send_expo_push(v_messages);
  insert into public.price_alert_log (kind, price_date, recipients) values ('community', v_today, coalesce(v_count, 0));
  return format('community news to %s phones', coalesce(v_count, 0));
end $$;

-- Server-only, like the other push senders.
revoke execute on function public.send_daily_community() from public, anon, authenticated;

-- Every day 11:00 UTC = 7:00 PM PH.
select cron.schedule('daily-community', '0 11 * * *', 'select public.send_daily_community()');

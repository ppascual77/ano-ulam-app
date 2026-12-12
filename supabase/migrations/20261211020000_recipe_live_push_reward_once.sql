-- "Your recipe is live" said "You've earned 7 days of Pro!" on every approval
-- of the recipe that earned the reward, including a second one:
-- - rejected after being approved, then approved again: the rejection took
--   the reward back, and it's never given twice, so nothing was earned;
-- - back to pending, then approved again: the reward still stands, but it
--   was earned (and announced) the first time.
-- Now it only says so when this approval granted the reward: granted_at is
-- now(), the transaction's start, set by reward_approved_recipe just before.
--
-- Same as 20261113040000_push_android_channel.sql apart from that.
create or replace function public.notify_recipe_approved() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_days int;
  v_body text;
  v_messages jsonb;
begin
  if new.poster_id is null
     or new.status <> 'approved'
     or old.status is not distinct from 'approved'
     or not exists (select 1 from public.users where id = new.poster_id and push_enabled)
  then
    return new;
  end if;

  select days into v_days from public.pro_rewards
    where kind = 'recipe' and source_id = new.id and revoked_at is null and granted_at = now();
  v_body := case
    when v_days is not null then format('%s is now on AnoUlam. You''ve earned %s days of Pro!', new.name, v_days)
    else format('%s is now on AnoUlam for everyone to cook.', new.name)
  end;

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'title', 'Your recipe is live! 🎉',
      'body', v_body,
      'sound', 'default',
      'data', jsonb_build_object('type', 'recipe_approved', 'mealId', new.id)
    ))
    into v_messages
    from public.push_tokens t
    where t.user_id = new.poster_id;

  -- Async: queued by pg_net, sent after the approval commits; a failed send
  -- never blocks it.
  perform public.send_expo_push(v_messages);
  return new;
end $$;

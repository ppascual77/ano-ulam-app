-- Tell admins when a user submits a recipe for review: one push to each
-- admin's phones (if their Push notifications is on). Tapping it opens
-- Review Recipes. On insert only: editing a pending recipe, or a retry of a
-- half-failed submit (which updates the same row), doesn't send it again.

create function public.notify_recipe_submitted() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_poster text;
  v_messages jsonb;
begin
  select left(nullif(btrim(display_name), ''), 40) into v_poster from public.users where id = new.poster_id;

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'title', 'New recipe to review 📝',
      'body', format('%s submitted %s.', coalesce(v_poster, 'Someone'), left(new.name, 60)),
      'sound', 'default',
      'data', jsonb_build_object('type', 'recipe_submitted', 'mealId', new.id)
    ))
    into v_messages
    from public.push_tokens t
    join public.users u on u.id = t.user_id
    join auth.users a on a.id = u.id
    where u.push_enabled and a.raw_app_meta_data ->> 'role' = 'admin';

  perform public.send_expo_push(v_messages);
  return new;
exception when others then
  -- Never in the way of the user's submission.
  raise warning 'notify_recipe_submitted: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.notify_recipe_submitted() from public, anon, authenticated;

create trigger meals_notify_submitted
  after insert on public.meals
  for each row when (new.status = 'pending' and new.poster_id is not null)
  execute function public.notify_recipe_submitted();

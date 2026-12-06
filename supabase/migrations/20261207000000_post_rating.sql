-- Optional 1-10 rating on a Food Post ("Rate this meal" in the composer),
-- shown on the post as a "10/10" badge. Null = not rated.
--
-- Posters set it like the other content columns (insert and update are
-- granted per column since 20261108030000_community_moderation.sql).

alter table public.food_posts add column rating smallint
  check (rating between 1 and 10);

grant insert (rating) on public.food_posts to authenticated;
grant update (rating) on public.food_posts to authenticated;

-- Same as 20261205010000_placeholder_likes.sql, plus rating. The return
-- type changes, so the function is dropped and created again.
drop function public.get_food_posts(uuid, integer, integer);
create function public.get_food_posts(p_user_id uuid default null, p_offset integer default 0, p_limit integer default 5)
returns table (
  id uuid, user_id uuid, display_name character varying, avatar_url text,
  caption text, image_url text, link_url text, link_title text, link_description text, link_image text,
  gif_url text, sticker_url text, created_at timestamptz, updated_at timestamptz,
  like_count integer, liked boolean, hidden boolean, hidden_reason text, rating smallint
)
language sql stable security definer set search_path = public as $$
  select
    p.id, p.user_id, u.display_name, u.avatar_url,
    p.caption, p.image_url, p.link_url, p.link_title, p.link_description, p.link_image,
    p.gif_url, p.sticker_url, p.created_at, p.updated_at,
    (select count(*)::integer from public.food_post_likes l where l.post_id = p.id) + p.placeholder_likes,
    exists (select 1 from public.food_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
    p.hidden_at is not null,
    case when p.hidden_at is not null then p.hidden_reason end,
    p.rating
  from public.food_posts p
  join public.users u on u.id = p.user_id
  where auth.uid() is not null
    and (p_user_id is null or p.user_id = p_user_id)
    and (p.hidden_at is null or p.user_id = auth.uid())
    and not exists (select 1 from public.post_reports r where r.post_id = p.id and r.reporter_id = auth.uid())
    and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p.user_id)
  order by p.created_at desc, p.id desc
  offset greatest(p_offset, 0)
  limit least(greatest(p_limit, 0), 50);
$$;
revoke execute on function public.get_food_posts(uuid, integer, integer) from public, anon;
grant execute on function public.get_food_posts(uuid, integer, integer) to authenticated;

-- Placeholder likes on Food Posts, the same idea as placeholder_saves
-- (20261205000000): food_posts.placeholder_likes is added to the live like
-- count in get_food_posts. No fake users or food_post_likes rows. Users
-- can't write it (food_posts updates are granted per column, and this one
-- isn't granted).
--
-- To remove every placeholder later:
--   update public.food_posts set placeholder_likes = 0 where placeholder_likes > 0;
-- then drop the column (after putting get_food_posts' count back).

alter table public.food_posts add column placeholder_likes integer not null default 0
  check (placeholder_likes >= 0);

-- Same as 20261120010000_post_moderation_notice.sql, plus placeholder_likes in like_count.
create or replace function public.get_food_posts(p_user_id uuid default null, p_offset integer default 0, p_limit integer default 5)
returns table (
  id uuid, user_id uuid, display_name character varying, avatar_url text,
  caption text, image_url text, link_url text, link_title text, link_description text, link_image text,
  gif_url text, sticker_url text, created_at timestamptz, updated_at timestamptz,
  like_count integer, liked boolean, hidden boolean, hidden_reason text
)
language sql stable security definer set search_path = public as $$
  select
    p.id, p.user_id, u.display_name, u.avatar_url,
    p.caption, p.image_url, p.link_url, p.link_title, p.link_description, p.link_image,
    p.gif_url, p.sticker_url, p.created_at, p.updated_at,
    (select count(*)::integer from public.food_post_likes l where l.post_id = p.id) + p.placeholder_likes,
    exists (select 1 from public.food_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
    p.hidden_at is not null,
    case when p.hidden_at is not null then p.hidden_reason end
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

-- Patrick's "Sicchu Malatang for lunch!" post: +12 (keyed by id, so other
-- databases are untouched).
update public.food_posts set placeholder_likes = 12
where id = '4f567022-37d8-4aaa-8b04-fcd9ed41b8aa';

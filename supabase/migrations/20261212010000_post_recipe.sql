-- Optional recipe on a Food Post ("Recipe" in the composer): the AnoUlam
-- recipe the poster cooked, shown as an "I cooked this" card that opens it.
--
-- Only a recipe everyone can open may be linked: approved and not archived.
-- Deleting the recipe just takes the card off; the post stays.

alter table public.food_posts
  add column recipe_id uuid references public.meals (id) on delete set null;
create index food_posts_recipe_id_idx on public.food_posts (recipe_id) where recipe_id is not null;

grant insert (recipe_id) on public.food_posts to authenticated;
grant update (recipe_id) on public.food_posts to authenticated;

-- Checked when it's linked or changed, so a post whose recipe was taken down
-- later can still be edited.
create function public.check_post_recipe() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.recipe_id is null or (tg_op = 'UPDATE' and new.recipe_id is not distinct from old.recipe_id) then
    return new;
  end if;
  if not exists (
    select 1 from public.meals m
    where m.id = new.recipe_id and m.status = 'approved' and m.archived_at is null
  ) then
    raise exception 'recipe_not_available' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_post_recipe() from public, anon, authenticated;
create trigger food_posts_check_recipe before insert or update of recipe_id on public.food_posts
  for each row execute function public.check_post_recipe();

-- Same as 20261212000000_post_place.sql, plus the recipe. The return type
-- changes, so the function is dropped and created again.
drop function public.get_food_posts(uuid, integer, integer);
create function public.get_food_posts(p_user_id uuid default null, p_offset integer default 0, p_limit integer default 5)
returns table (
  id uuid, user_id uuid, display_name character varying, avatar_url text,
  caption text, image_url text, link_url text, link_title text, link_description text, link_image text,
  gif_url text, sticker_url text, created_at timestamptz, updated_at timestamptz,
  like_count integer, liked boolean, hidden boolean, hidden_reason text, rating smallint,
  place_name text, place_area text, place_lat double precision, place_lng double precision,
  recipe_id uuid, recipe_name text, recipe_image text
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
    p.rating,
    p.place_name, p.place_area, p.place_lat, p.place_lng,
    m.id, m.name, m.image_url
  from public.food_posts p
  join public.users u on u.id = p.user_id
  -- A recipe taken down since shows no card; the post stays.
  left join public.meals m on m.id = p.recipe_id and m.status = 'approved' and m.archived_at is null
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

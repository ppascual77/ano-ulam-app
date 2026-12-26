-- Placeholder likes on Patrick's "Hot pot for Noche Buena" post: +13 on top of
-- its real likes (see 20261205010000_placeholder_likes.sql for how the column
-- works). No fake users or food_post_likes rows, so real likes are never touched.
--
-- To undo just this post:
--   update public.food_posts set placeholder_likes = 0
--   where id = '7cbafe3d-107d-4362-b90e-d69fbfa91abb';
-- To remove every placeholder like:
--   update public.food_posts set placeholder_likes = 0 where placeholder_likes > 0;

-- Keyed by id, so other databases are untouched.
update public.food_posts set placeholder_likes = 13
where id = '7cbafe3d-107d-4362-b90e-d69fbfa91abb';

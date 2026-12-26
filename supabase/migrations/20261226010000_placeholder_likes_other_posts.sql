-- Placeholder likes (5 to 12 each) on the 14 community posts that had none, on
-- top of their real likes (see 20261205010000_placeholder_likes.sql for how the
-- column works). No fake users or food_post_likes rows, so real likes are never
-- touched. The Malatang (+12) and Noche Buena (+13) posts keep theirs.
--
-- To undo just these posts:
--   update public.food_posts set placeholder_likes = 0
--   where placeholder_likes > 0 and id not in (
--     '4f567022-37d8-4aaa-8b04-fcd9ed41b8aa',  -- Malatang
--     '7cbafe3d-107d-4362-b90e-d69fbfa91abb'); -- Noche Buena
-- To remove every placeholder like:
--   update public.food_posts set placeholder_likes = 0 where placeholder_likes > 0;

-- Keyed by id, so other databases are untouched.
with likes(id, n) as (values
  ('81572951-4513-48f3-b9bd-b35c56cd5300'::uuid, 9),  -- Marvel movies
  ('6912b7de-e998-48f3-ba35-e10b7bb0b757'::uuid, 7),  -- Chop seuy
  ('a8d92946-1d38-48e0-9b23-7702b8c837c7'::uuid, 12), -- 500 sign-ups
  ('af61ed9d-0908-4e98-8466-871ee0af0589'::uuid, 10), -- Ube Champorado
  ('baa7adeb-97cc-4cda-9172-0c4c90acd96c'::uuid, 8),  -- Full English Breakfast
  ('2e28ef42-350c-42a2-bbbc-87ea87ddefe2'::uuid, 11), -- High protein banana cake
  ('58bdbc51-2fda-4e5e-940f-196f113aaa00'::uuid, 6),  -- Vegan curry
  ('f2c6bd2e-4e1d-4677-8b54-9ba84404db3e'::uuid, 9),  -- Pinakbet with leftover adobo
  ('a97b182e-06ee-451e-9249-21a9cc2e6557'::uuid, 5),  -- Lakatan and saba
  ('e8a46d51-997f-4642-b6e3-93fcb015a671'::uuid, 11), -- Odong tinapa
  ('9f5b78d3-eee3-4977-a4a3-cf2352ff3a4e'::uuid, 7),  -- Pork Bistek
  ('d37c0442-79c2-475a-827b-2441afc1e6c1'::uuid, 8),  -- Vietnamese coffee
  ('cbc08cd9-9484-4a0d-bbe1-b0cdb5fa2f32'::uuid, 10), -- Creamy beef salpicao
  ('6e45822a-b2b7-49ac-8d3c-4fe8ec1d16d2'::uuid, 6)   -- Egg fried rice
)
update public.food_posts p set placeholder_likes = l.n
from likes l
where p.id = l.id;

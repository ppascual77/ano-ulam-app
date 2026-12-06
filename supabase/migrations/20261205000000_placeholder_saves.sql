-- Placeholder saves so Community Favorites isn't empty at launch.
-- meals.placeholder_saves records how much of save_count is made up; the
-- rest is real saves (the saved_meals trigger keeps adding and removing 1
-- on top). No fake users or saved_meals rows: the app just reads save_count.
--
-- To remove every placeholder later:
--   update public.meals
--   set save_count = greatest(save_count - placeholder_saves, 0), placeholder_saves = 0
--   where placeholder_saves > 0;
-- then drop the column, its guard trigger and function.

alter table public.meals add column placeholder_saves integer not null default 0
  check (placeholder_saves >= 0);

-- Only admins (and migrations) set it: a user setting it on their own recipe
-- would make the removal above subtract real saves.
create function public.guard_placeholder_saves() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user <> 'authenticated' or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.placeholder_saves := 0;
  else
    new.placeholder_saves := old.placeholder_saves;
  end if;
  return new;
end $$;

create trigger meals_guard_placeholder_saves
  before insert or update on public.meals
  for each row execute function public.guard_placeholder_saves();

-- Each meal lands on its target total (real saves included). Keyed by id, so
-- databases without these catalog meals are untouched.
with targets(id, target) as (values
  ('f0dd8fb9-55a8-46da-aa58-8932a66c49df'::uuid, 30), -- Chicken Adobo
  ('b069f53c-50eb-41bd-84a0-9baf0fb09421'::uuid, 29), -- Sinigang na Baboy
  ('14c32657-8b91-44bc-bfdc-774d11284511'::uuid, 28), -- Pork Adobo
  ('4f05afd9-ee6b-4df5-b6d7-de6aa6e6606d'::uuid, 28), -- Lechon Kawali
  ('58caf864-904c-4bb6-8137-1d5275a2f8f6'::uuid, 27), -- Kare-kareng Pata
  ('2dd0b14c-ecf5-4792-8877-fe652072216e'::uuid, 27), -- Bulalo
  ('92f610fb-cb71-41b6-96aa-082726387ece'::uuid, 26), -- Pork Belly Sisig
  ('ca20b224-fa56-4949-ab5e-83a8a5c40853'::uuid, 26), -- Chicken Tinola
  ('2645da09-2dda-4f04-b571-0ed37b0b4562'::uuid, 26), -- Lumpiang Shanghai
  ('a3a43368-9ad6-4859-8df3-062fcda4f82e'::uuid, 25), -- Crispy Pata
  ('894c6cf0-e189-47a7-8d0c-0ca08674b3ea'::uuid, 25), -- Beef Kaldereta
  ('e5291fc7-a0da-4ccc-a047-bb9042004d3b'::uuid, 25), -- Bistek Tagalog
  ('595984b8-2e29-46e1-a18d-19b3ab6bea78'::uuid, 24), -- Pancit Canton
  ('a94622b3-d6ee-4638-a401-a74319d4c45b'::uuid, 24), -- Chicken Inasal
  ('194f457a-a9cf-44a2-a2c0-dba2dc08e58a'::uuid, 24), -- Tapsilog
  ('2e8dedf4-89c8-4215-a5ae-b0234d15b243'::uuid, 23), -- Bicol Express
  ('c69e5737-f85c-42e6-9336-b382267a15d3'::uuid, 23), -- Pinakbet
  ('328ac2e0-2941-4e21-872c-58286f43b719'::uuid, 23), -- Pork Menudo
  ('a4a8cb5b-54cb-4bad-bdbb-28ead14deed0'::uuid, 22), -- Filipino-style Spaghetti
  ('928c07d4-4978-4405-8112-a01c9a7a4bbc'::uuid, 22), -- Tortang Talong
  ('21d9ab84-95f5-414d-8cd5-ebf3c653e725'::uuid, 22), -- Chicken Afritada
  ('f2328943-3640-42c8-9203-7d7c3442fba1'::uuid, 21), -- Ginisang Pork Monggo
  ('41ec029c-9d03-4345-abe5-35b2e0b80c05'::uuid, 21), -- Laing
  ('f747c9be-b118-4f0e-a9da-57bda9f5a4b9'::uuid, 21), -- Arroz Caldo
  ('b93e70c0-a4e5-4cfe-80b0-39c8eccdcf37'::uuid, 20), -- Daing na Bangus
  ('623b134e-869a-4b15-af04-20d1d41f702e'::uuid, 20), -- Beef Mechado
  ('82730feb-1e8f-4d40-9f11-5e2901a00282'::uuid, 20)  -- Lumpiang Sariwa
)
update public.meals m
set placeholder_saves = greatest(t.target - m.save_count, 0),
    save_count = m.save_count + greatest(t.target - m.save_count, 0)
from targets t
where m.id = t.id;

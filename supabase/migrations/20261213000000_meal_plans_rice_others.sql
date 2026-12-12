-- People in a household don't all eat the same rice. rice_cups stays the
-- planner's own cups per meal (their calories and macro goal); this is
-- everyone else's cups per meal, added together, for the plan's cost and
-- grocery list.
--
-- null = everyone eats the same as rice_cups (every plan saved before this).
alter table public.meal_plans
  add column rice_cups_others smallint check (rice_cups_others between 0 and 100);

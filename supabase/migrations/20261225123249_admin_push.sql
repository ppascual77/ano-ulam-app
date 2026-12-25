-- Admin → Send Notification: a one-off push an admin writes in the app, sent
-- to their own phones first (a test), then to everyone.
--
-- "Everyone" is every phone with a saved token whose account has Push
-- notifications on (users.push_enabled). Guests have no token.
--
-- A push can't be taken back, so the database refuses the same message to
-- everyone twice within 24 hours (a double tap, or a retry after a lost
-- connection).

create table public.admin_pushes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 65),
  body text not null check (char_length(body) between 1 and 200),
  -- Where a tap lands (PushTapRouter in the app).
  screen text not null check (screen in ('home', 'price_watch', 'discover', 'meal_planner')),
  phones integer not null check (phones >= 0),
  sent_by uuid references public.users(id) on delete set null,
  sent_at timestamptz not null default now()
);
create index admin_pushes_sent_at_idx on public.admin_pushes (sent_at desc);

-- Admins read the history; only admin_send_push writes it. Tests aren't kept.
alter table public.admin_pushes enable row level security;
revoke all on public.admin_pushes from anon, authenticated;
grant select on public.admin_pushes to authenticated;
create policy "Admins read sent pushes" on public.admin_pushes
  for select to authenticated using ((select public.is_admin()));

-- ---- who it would reach -----------------------------------------------------------
create function public.admin_push_audience()
returns table (people integer, phones integer, own_phones integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select count(distinct t.user_id)::int, count(*)::int,
      (select count(*)::int from public.push_tokens o where o.user_id = auth.uid())
    from public.push_tokens t
    join public.users u on u.id = t.user_id
    where u.push_enabled;
end $$;
revoke execute on function public.admin_push_audience() from public, anon;
grant execute on function public.admin_push_audience() to authenticated;

-- ---- sending ------------------------------------------------------------------------
-- p_everyone false: only the admin's own phones. Returns how many phones.
create function public.admin_send_push(p_title text, p_body text, p_screen text, p_everyone boolean default false)
returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_title text := btrim(p_title, E' \t\r\n');
  v_body text := btrim(p_body, E' \t\r\n');
  v_everyone boolean := coalesce(p_everyone, false);
  v_messages jsonb;
  v_phones integer;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if coalesce(char_length(v_title), 0) not between 1 and 65 then
    raise exception 'title must be 1 to 65 characters';
  end if;
  if coalesce(char_length(v_body), 0) not between 1 and 200 then
    raise exception 'message must be 1 to 200 characters';
  end if;
  if p_screen is null or p_screen not in ('home', 'price_watch', 'discover', 'meal_planner') then
    raise exception 'unknown screen';
  end if;

  if v_everyone then
    -- One at a time, so two taps can't both pass the check below.
    perform pg_advisory_xact_lock(hashtext('admin_send_push'));
    if exists (
      select 1 from public.admin_pushes
      where title = v_title and body = v_body and sent_at > now() - interval '24 hours'
    ) then
      raise exception 'already sent' using errcode = 'P0001', hint = 'already_sent';
    end if;
  end if;

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'title', v_title,
      'body', v_body,
      'sound', 'default',
      'data', jsonb_build_object('type', 'announcement', 'screen', p_screen)
    )), count(*)::int
    into v_messages, v_phones
    from public.push_tokens t
    join public.users u on u.id = t.user_id
    where case when v_everyone then u.push_enabled else t.user_id = auth.uid() end;

  if v_phones = 0 then
    raise exception 'no phones to send to' using hint = 'no_phones';
  end if;

  perform public.send_expo_push(v_messages);
  if v_everyone then
    insert into public.admin_pushes (title, body, screen, phones, sent_by)
      values (v_title, v_body, p_screen, v_phones, auth.uid());
  end if;
  return v_phones;
end $$;
revoke execute on function public.admin_send_push(text, text, text, boolean) from public, anon;
grant execute on function public.admin_send_push(text, text, text, boolean) to authenticated;

-- =====================================================================
--  TRIP BUDDY — Supabase schema (Step 1)
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Safe to run once on a fresh project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PROFILES  (one row per signed-up user, auto-created on sign-up)
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null,
  email         text,
  avatar_emoji  text not null default '🧳',
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. TRIPS
-- ---------------------------------------------------------------------
create table public.trips (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  destination      text,
  cover_emoji      text not null default '✈️',
  start_date       date,
  end_date         date,
  base_currency    text not null default 'MYR',   -- settle-up currency
  photo_album_url  text,                          -- Google Photos shared album link
  join_code        text not null unique
                   default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
  created_by       uuid references auth.users(id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

-- ---------------------------------------------------------------------
-- 3. TRIP MEMBERS
--    user_id NULL = invited-by-email (not signed up yet) or a "guest"
--    friend who never logs in but still splits bills.
-- ---------------------------------------------------------------------
create table public.trip_members (
  id             uuid primary key default gen_random_uuid(),
  trip_id        uuid not null references public.trips(id) on delete cascade,
  user_id        uuid references auth.users(id) on delete set null,
  display_name   text not null,
  invited_email  text,
  avatar_emoji   text not null default '😎',
  role           text not null default 'member' check (role in ('owner', 'member')),
  joined_at      timestamptz,
  created_at     timestamptz not null default now(),
  unique (trip_id, user_id)
);
create unique index trip_members_invite_uniq
  on public.trip_members (trip_id, lower(invited_email))
  where invited_email is not null;

-- ---------------------------------------------------------------------
-- 4. EXPENSES + SPLITS
--    amount/currency = what was paid; fx_rate converts to trip base currency.
--    Splits are stored in the expense's own currency.
-- ---------------------------------------------------------------------
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  description   text not null,
  amount        numeric(14,2) not null check (amount > 0),
  currency      text not null,
  fx_rate       numeric(20,8) not null default 1 check (fx_rate > 0), -- 1 currency = fx_rate base
  amount_base   numeric(14,2) generated always as (round(amount * fx_rate, 2)) stored,
  category      text not null default 'other'
                check (category in ('food','transport','stay','activities','shopping','other','settlement')),
  expense_date  date not null default current_date,
  paid_by       uuid not null references public.trip_members(id) on delete restrict,
  split_type    text not null check (split_type in ('personal','equal','custom')),
  notes         text,
  created_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index expenses_trip_idx on public.expenses (trip_id, expense_date);

create table public.expense_splits (
  expense_id    uuid not null references public.expenses(id) on delete cascade,
  member_id     uuid not null references public.trip_members(id) on delete restrict,
  trip_id       uuid not null references public.trips(id) on delete cascade,
  share_amount  numeric(14,2) not null check (share_amount >= 0),
  primary key (expense_id, member_id)
);

-- ---------------------------------------------------------------------
-- 5. ITINERARY  (position = fractional index for drag-to-reorder)
-- ---------------------------------------------------------------------
create table public.itinerary_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  day_date    date not null,
  start_time  time,
  end_time    time,
  title       text not null,
  emoji       text default '📍',
  location    text,
  maps_url    text,
  notes       text,
  position    double precision not null default 0,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index itinerary_trip_day_idx on public.itinerary_items (trip_id, day_date, position);

-- ---------------------------------------------------------------------
-- 6. PACKING LIST
--    is_shared = true  → group item; claimed_by = who is bringing it
--    is_shared = false → personal item; owner_member_id = whose list
-- ---------------------------------------------------------------------
create table public.packing_items (
  id               uuid primary key default gen_random_uuid(),
  trip_id          uuid not null references public.trips(id) on delete cascade,
  name             text not null,
  category         text not null default 'misc'
                   check (category in ('clothes','toiletries','tech','documents','misc')),
  quantity         int not null default 1 check (quantity > 0),
  is_shared        boolean not null default false,
  owner_member_id  uuid references public.trip_members(id) on delete cascade,
  claimed_by       uuid references public.trip_members(id) on delete set null,
  is_packed        boolean not null default false,
  position         double precision not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (is_shared or owner_member_id is not null)
);
create index packing_trip_idx on public.packing_items (trip_id);

-- ---------------------------------------------------------------------
-- 7. EMAIL REMINDERS  (sent by Edge Function + pg_cron in Step 3)
-- ---------------------------------------------------------------------
create table public.reminders (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  title       text not null,
  message     text,
  remind_at   timestamptz not null,
  recipients  text[] not null check (cardinality(recipients) > 0),
  status      text not null default 'pending'
              check (status in ('pending','sending','sent','failed')),
  attempts    int not null default 0,
  last_error  text,
  sent_at     timestamptz,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index reminders_due_idx on public.reminders (remind_at) where status = 'pending';

-- ---------------------------------------------------------------------
-- 8. MOOD BOARD  (images live in Storage bucket 'mood-board/<trip_id>/...')
-- ---------------------------------------------------------------------
create table public.mood_board_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  kind        text not null check (kind in ('image','link','note','color')),
  image_path  text,          -- storage object path for kind='image'
  url         text,          -- external link (Pinterest, TikTok, IG...)
  caption     text,
  color       text,          -- hex, for kind='color' or note background
  position    double precision not null default 0,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index mood_trip_idx on public.mood_board_items (trip_id, position);

-- =====================================================================
--  HELPERS & TRIGGERS
-- =====================================================================

-- Is the current user a (signed-up) member of this trip?
-- SECURITY DEFINER avoids RLS recursion on trip_members.
create or replace function public.is_trip_member(p_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip and user_id = auth.uid()
  );
$$;

create or replace function public.is_trip_owner(p_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip and user_id = auth.uid() and role = 'owner'
  );
$$;

-- Generic updated_at bumper
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger trg_trips_touch      before update on public.trips           for each row execute function public.touch_updated_at();
create trigger trg_expenses_touch   before update on public.expenses        for each row execute function public.touch_updated_at();
create trigger trg_itin_touch       before update on public.itinerary_items for each row execute function public.touch_updated_at();
create trigger trg_packing_touch    before update on public.packing_items   for each row execute function public.touch_updated_at();
create trigger trg_reminders_touch  before update on public.reminders       for each row execute function public.touch_updated_at();

-- New auth user → profile row + auto-claim any pending email invites
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
    new.email
  );

  update public.trip_members
     set user_id = new.id, joined_at = now()
   where user_id is null
     and invited_email is not null
     and lower(invited_email) = lower(new.email);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- New trip → creator becomes owner member
create or replace function public.handle_new_trip()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_emoji text;
begin
  if new.created_by is null then return new; end if;
  select display_name, avatar_emoji into v_name, v_emoji
    from public.profiles where id = new.created_by;
  insert into public.trip_members (trip_id, user_id, display_name, avatar_emoji, role, joined_at)
  values (new.id, new.created_by, coalesce(v_name, 'Me'), coalesce(v_emoji, '😎'), 'owner', now());
  return new;
end $$;

create trigger on_trip_created
  after insert on public.trips
  for each row execute function public.handle_new_trip();

-- =====================================================================
--  RPC FUNCTIONS  (called from the frontend via supabase.rpc(...))
-- =====================================================================

-- Join a trip with its 6-char code → returns trip id
create or replace function public.join_trip_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_trip uuid; v_name text; v_emoji text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;

  select id into v_trip from public.trips where join_code = upper(trim(p_code));
  if v_trip is null then raise exception 'No trip found for that code'; end if;

  if not public.is_trip_member(v_trip) then
    select display_name, avatar_emoji into v_name, v_emoji from public.profiles where id = auth.uid();
    insert into public.trip_members (trip_id, user_id, display_name, avatar_emoji, joined_at)
    values (v_trip, auth.uid(), coalesce(v_name, 'Friend'), coalesce(v_emoji, '😎'), now());
  end if;
  return v_trip;
end $$;

-- Invite by email (or add a guest with no email). If the email already
-- belongs to a signed-up user they are linked immediately.
create or replace function public.invite_member(p_trip uuid, p_name text, p_email text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_id uuid; v_email text := nullif(lower(trim(p_email)), '');
begin
  if not public.is_trip_member(p_trip) then raise exception 'Not a member of this trip'; end if;

  if v_email is not null then
    select id into v_user from public.profiles where lower(email) = v_email;
    if v_user is not null and exists (
      select 1 from public.trip_members where trip_id = p_trip and user_id = v_user
    ) then
      raise exception 'That person is already in this trip';
    end if;
  end if;

  insert into public.trip_members (trip_id, user_id, display_name, invited_email, joined_at)
  values (p_trip, v_user, coalesce(nullif(trim(p_name), ''), split_part(v_email, '@', 1), 'Friend'),
          v_email, case when v_user is not null then now() end)
  returning id into v_id;
  return v_id;
end $$;

-- Existing users: call once after login to pick up invites sent to their email
create or replace function public.claim_my_invites()
returns int language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt()->>'email'); v_count int;
begin
  if auth.uid() is null or v_email is null then return 0; end if;
  update public.trip_members tm
     set user_id = auth.uid(), joined_at = now()
   where tm.user_id is null
     and lower(tm.invited_email) = v_email
     and not exists (select 1 from public.trip_members x
                     where x.trip_id = tm.trip_id and x.user_id = auth.uid());
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Create or update an expense + its splits atomically.
-- p_expense: {id?, trip_id, description, amount, currency, fx_rate, category,
--             expense_date, paid_by, split_type, notes}
-- p_splits : [{member_id, share_amount}, ...]   (ignored for 'personal')
create or replace function public.save_expense(p_expense jsonb, p_splits jsonb default '[]'::jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_id     uuid := nullif(p_expense->>'id', '')::uuid;
  v_trip   uuid := (p_expense->>'trip_id')::uuid;
  v_amount numeric := (p_expense->>'amount')::numeric;
  v_payer  uuid := (p_expense->>'paid_by')::uuid;
  v_type   text := p_expense->>'split_type';
  v_sum    numeric;
begin
  if not public.is_trip_member(v_trip) then raise exception 'Not a member of this trip'; end if;
  if not exists (select 1 from public.trip_members where id = v_payer and trip_id = v_trip) then
    raise exception 'Payer is not in this trip';
  end if;

  if v_type = 'personal' then
    p_splits := jsonb_build_array(jsonb_build_object('member_id', v_payer, 'share_amount', v_amount));
  end if;

  if jsonb_array_length(p_splits) = 0 then raise exception 'Pick at least one person to split with'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_splits) s
    where not exists (select 1 from public.trip_members m
                      where m.id = (s->>'member_id')::uuid and m.trip_id = v_trip)
  ) then raise exception 'Split includes someone not in this trip'; end if;

  select coalesce(sum((s->>'share_amount')::numeric), 0) into v_sum from jsonb_array_elements(p_splits) s;
  if abs(v_sum - v_amount) > 0.01 then
    raise exception 'Split shares (%) must add up to the amount (%)', v_sum, v_amount;
  end if;

  if v_id is null then
    insert into public.expenses (trip_id, description, amount, currency, fx_rate, category,
                                 expense_date, paid_by, split_type, notes)
    values (v_trip, p_expense->>'description', v_amount, upper(p_expense->>'currency'),
            coalesce((p_expense->>'fx_rate')::numeric, 1),
            coalesce(p_expense->>'category', 'other'),
            coalesce((p_expense->>'expense_date')::date, current_date),
            v_payer, v_type, p_expense->>'notes')
    returning id into v_id;
  else
    update public.expenses set
      description  = p_expense->>'description',
      amount       = v_amount,
      currency     = upper(p_expense->>'currency'),
      fx_rate      = coalesce((p_expense->>'fx_rate')::numeric, 1),
      category     = coalesce(p_expense->>'category', 'other'),
      expense_date = coalesce((p_expense->>'expense_date')::date, current_date),
      paid_by      = v_payer,
      split_type   = v_type,
      notes        = p_expense->>'notes'
    where id = v_id and trip_id = v_trip;
    if not found then raise exception 'Expense not found'; end if;
    delete from public.expense_splits where expense_id = v_id;
  end if;

  insert into public.expense_splits (expense_id, member_id, trip_id, share_amount)
  select v_id, (s->>'member_id')::uuid, v_trip, (s->>'share_amount')::numeric
  from jsonb_array_elements(p_splits) s;

  return v_id;
end $$;

-- Net balance per member in the trip's base currency
-- (positive = is owed money, negative = owes). Frontend turns this
-- into the minimal "who pays whom" list.
create or replace view public.member_balances
with (security_invoker = true) as
select
  m.trip_id,
  m.id as member_id,
  m.display_name,
  m.avatar_emoji,
  coalesce(p.paid, 0)                     as total_paid,
  coalesce(o.owed, 0)                     as total_share,
  coalesce(p.paid, 0) - coalesce(o.owed, 0) as net
from public.trip_members m
left join (
  select paid_by, sum(amount_base) as paid
  from public.expenses group by paid_by
) p on p.paid_by = m.id
left join (
  select s.member_id, sum(round(s.share_amount * e.fx_rate, 2)) as owed
  from public.expense_splits s join public.expenses e on e.id = s.expense_id
  group by s.member_id
) o on o.member_id = m.id;

-- =====================================================================
--  ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.trips             enable row level security;
alter table public.trip_members      enable row level security;
alter table public.expenses          enable row level security;
alter table public.expense_splits    enable row level security;
alter table public.itinerary_items   enable row level security;
alter table public.packing_items     enable row level security;
alter table public.reminders         enable row level security;
alter table public.mood_board_items  enable row level security;

-- Profiles: see yourself + people you share a trip with; edit only yourself
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.trip_members a join public.trip_members b on a.trip_id = b.trip_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Trips
create policy trips_select on public.trips for select to authenticated
  using (public.is_trip_member(id) or created_by = auth.uid());
create policy trips_insert on public.trips for insert to authenticated
  with check (created_by = auth.uid());
create policy trips_update on public.trips for update to authenticated
  using (public.is_trip_member(id)) with check (public.is_trip_member(id));
create policy trips_delete on public.trips for delete to authenticated
  using (public.is_trip_owner(id));

-- Members: any member can view/add/rename; owner removes others; you can leave
create policy members_select on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id));
create policy members_insert on public.trip_members for insert to authenticated
  with check (public.is_trip_member(trip_id) and user_id is null);  -- guests only; real users join via RPC
create policy members_update on public.trip_members for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy members_delete on public.trip_members for delete to authenticated
  using (public.is_trip_owner(trip_id) or user_id = auth.uid());

-- All other trip-scoped tables: full access for trip members
do $$
declare t text;
begin
  foreach t in array array['expenses','expense_splits','itinerary_items',
                           'packing_items','reminders','mood_board_items'] loop
    execute format('create policy %1$s_all on public.%1$s for all to authenticated
                    using (public.is_trip_member(trip_id))
                    with check (public.is_trip_member(trip_id))', t);
  end loop;
end $$;

-- =====================================================================
--  REALTIME  (live sync for everyone in the trip)
-- =====================================================================
alter table public.trips            replica identity full;
alter table public.trip_members     replica identity full;
alter table public.expenses         replica identity full;
alter table public.expense_splits   replica identity full;
alter table public.itinerary_items  replica identity full;
alter table public.packing_items    replica identity full;
alter table public.reminders        replica identity full;
alter table public.mood_board_items replica identity full;

alter publication supabase_realtime add table
  public.trips, public.trip_members, public.expenses, public.expense_splits,
  public.itinerary_items, public.packing_items, public.reminders, public.mood_board_items;

-- =====================================================================
--  STORAGE  (private bucket for mood-board images: mood-board/<trip_id>/<file>)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('mood-board', 'mood-board', false)
on conflict (id) do nothing;

create policy mood_read on storage.objects for select to authenticated
  using (bucket_id = 'mood-board'
         and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy mood_write on storage.objects for insert to authenticated
  with check (bucket_id = 'mood-board'
              and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy mood_delete on storage.objects for delete to authenticated
  using (bucket_id = 'mood-board'
         and public.is_trip_member(((storage.foldername(name))[1])::uuid));

-- Done ✨  Next: Step 3 adds pg_cron + pg_net to call the reminder Edge Function.

-- =====================================================================
--  TRIP BUDDY — feature pack (run AFTER 01_schema.sql)
--  Receipts · budget · polls · documents · DuitNow QR · map coords ·
--  email reminder helper. Safe to run once.
-- =====================================================================

-- ---------- new columns ----------
alter table public.expenses       add column if not exists receipt_path text;
alter table public.trips          add column if not exists budget jsonb not null default '{}'::jsonb;
  -- budget = group budget in base currency, e.g. {"total":3000,"food":800,"stay":1200}
alter table public.trip_members   add column if not exists payment_qr_path text;
alter table public.trip_members   add column if not exists payment_note text;
alter table public.itinerary_items add column if not exists lat double precision;
alter table public.itinerary_items add column if not exists lng double precision;
alter table public.trips          add column if not exists drive_folder_url text;  -- shared Google Drive folder for documents

-- ---------- polls ----------
create table public.polls (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  question    text not null,
  multi       boolean not null default false,
  closed      boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create table public.poll_options (
  id          uuid primary key default gen_random_uuid(),
  poll_id     uuid not null references public.polls(id) on delete cascade,
  trip_id     uuid not null references public.trips(id) on delete cascade,
  label       text not null,
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
create table public.poll_votes (
  poll_id     uuid not null references public.polls(id) on delete cascade,
  option_id   uuid not null references public.poll_options(id) on delete cascade,
  member_id   uuid not null references public.trip_members(id) on delete cascade,
  trip_id     uuid not null references public.trips(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (option_id, member_id)
);
create index poll_votes_poll_idx on public.poll_votes (poll_id);

-- ---------- documents vault ----------
create table public.trip_documents (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  name        text not null,
  category    text not null default 'other'
              check (category in ('flight','stay','ticket','insurance','id','other')),
  file_path   text,
  url         text,
  size_bytes  bigint,
  uploaded_by uuid references public.trip_members(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (file_path is not null or url is not null)
);

-- ---------- security ----------
alter table public.polls          enable row level security;
alter table public.poll_options   enable row level security;
alter table public.poll_votes     enable row level security;
alter table public.trip_documents enable row level security;

do $$
declare t text;
begin
  foreach t in array array['polls','poll_options','poll_votes','trip_documents'] loop
    execute format('create policy %1$s_all on public.%1$s for all to authenticated
                    using (public.is_trip_member(trip_id))
                    with check (public.is_trip_member(trip_id))', t);
    execute format('alter table public.%s replica identity full', t);
    execute format('alter publication supabase_realtime add table public.%s', t);
  end loop;
end $$;

-- ---------- private bucket for receipts, documents, payment QRs ----------
-- paths: trip-files/<trip_id>/receipts/... | docs/... | qr/...
insert into storage.buckets (id, name, public)
values ('trip-files', 'trip-files', false)
on conflict (id) do nothing;

create policy trip_files_read on storage.objects for select to authenticated
  using (bucket_id = 'trip-files' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy trip_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-files' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy trip_files_update on storage.objects for update to authenticated
  using (bucket_id = 'trip-files' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy trip_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'trip-files' and public.is_trip_member(((storage.foldername(name))[1])::uuid));

-- ---------- email reminders: used only by the send-reminders Edge Function ----------
-- Atomically picks due reminders and marks them 'sending' so two runs never double-send.
create or replace function public.claim_due_reminders(p_limit int default 20)
returns setof public.reminders
language sql security definer set search_path = public as $$
  update public.reminders r
     set status = 'sending', attempts = r.attempts + 1, updated_at = now()
   where r.id in (
     select id from public.reminders
      where status = 'pending' and remind_at <= now()
      order by remind_at
      limit p_limit
      for update skip locked)
  returning r.*;
$$;
revoke execute on function public.claim_due_reminders(int) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(int) to service_role;

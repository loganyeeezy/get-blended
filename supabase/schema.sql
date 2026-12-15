-- Get Blended: database schema
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Then run seed.sql for sample services and opening hours.

create extension if not exists btree_gist;

-- The shop's time zone. Keep in step with SHOP.timeZone in lib/config.ts.
create or replace function public.shop_tz() returns text
language sql immutable as $$ select 'America/Chicago' $$;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- New sign-ups get a profile row, filled from the sign-up form.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- ---------------------------------------------------------------- services
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  duration_min int not null check (duration_min between 5 and 480),
  price_cents int not null check (price_cents >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- hours
create table if not exists public.weekly_hours (
  weekday smallint primary key check (weekday between 0 and 6), -- 0 = Sunday
  is_open boolean not null default false,
  open_time time not null default '09:00',
  close_time time not null default '17:00',
  check (close_time > open_time)
);

create table if not exists public.blocked_dates (
  date date primary key,
  reason text not null default ''
);

-- ---------------------------------------------------------------- appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles on delete cascade,
  service_id uuid not null references public.services,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Two live appointments can never overlap.
  constraint appointments_no_overlap exclude using gist (
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelled')
);

create index if not exists appointments_customer_idx on public.appointments (customer_id);
create index if not exists appointments_starts_idx on public.appointments (starts_at);

-- Rules for customers (the barber/admin can do anything):
--  * end time always comes from the service length
--  * new bookings must be in the future, inside opening hours, not on a day off
--  * customers can only cancel or move a booking more than 2 hours ahead
create or replace function public.check_appointment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dur int;
  h public.weekly_hours;
  local_start timestamp;
  local_end timestamp;
begin
  if tg_op = 'INSERT' then
    select duration_min into dur from public.services where id = new.service_id and active;
    if dur is null then raise exception 'That service is not available'; end if;
    new.ends_at := new.starts_at + make_interval(mins => dur);
  else
    -- Service and customer never change; a moved booking keeps its length.
    new.service_id := old.service_id;
    new.customer_id := old.customer_id;
    new.ends_at := new.starts_at + (old.ends_at - old.starts_at);
  end if;

  if public.is_admin() then return new; end if;

  if tg_op = 'UPDATE' then
    if old.status <> 'booked' then
      raise exception 'This appointment can no longer be changed';
    end if;
    if new.status not in ('booked', 'cancelled') then
      raise exception 'Only the barber can mark appointments completed';
    end if;
    if old.starts_at < now() + interval '2 hours' then
      raise exception 'Appointments can only be changed more than 2 hours ahead';
    end if;
    if new.status = 'cancelled' then
      new.starts_at := old.starts_at;
      new.ends_at := old.ends_at;
      return new;
    end if;
  else
    new.status := 'booked';
    new.customer_id := auth.uid();
  end if;

  if new.starts_at <= now() then
    raise exception 'Pick a time in the future';
  end if;

  local_start := new.starts_at at time zone public.shop_tz();
  local_end := new.ends_at at time zone public.shop_tz();
  select * into h from public.weekly_hours where weekday = extract(dow from local_start);
  if h is null or not h.is_open
     or local_start::time < h.open_time
     or local_end::time > h.close_time
     or local_end::date <> local_start::date then
    raise exception 'That time is outside opening hours';
  end if;
  if exists (select 1 from public.blocked_dates where date = local_start::date) then
    raise exception 'The shop is closed that day';
  end if;

  return new;
end $$;

drop trigger if exists appointments_check on public.appointments;
create trigger appointments_check
  before insert or update on public.appointments
  for each row execute function public.check_appointment();

-- Taken time ranges for a period, without any customer details.
-- Lets anyone see which slots are free.
create or replace function public.get_booked_ranges(range_start timestamptz, range_end timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at
  from public.appointments a
  where a.status <> 'cancelled'
    and a.starts_at < range_end
    and a.ends_at > range_start
  order by a.starts_at
$$;

-- ---------------------------------------------------------------- reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments on delete cascade,
  customer_id uuid not null default auth.uid() references public.profiles on delete cascade,
  customer_name text not null default '',
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);

-- Show reviews with the customer's first name and last initial.
create or replace function public.fill_review_name() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  fname text;
begin
  select full_name into fname from public.profiles where id = new.customer_id;
  fname := trim(coalesce(fname, ''));
  if fname = '' then
    new.customer_name := 'Customer';
  elsif position(' ' in fname) > 0 then
    new.customer_name := split_part(fname, ' ', 1) || ' ' ||
      left(split_part(fname, ' ', array_length(string_to_array(fname, ' '), 1)), 1) || '.';
  else
    new.customer_name := fname;
  end if;
  return new;
end $$;

drop trigger if exists reviews_fill_name on public.reviews;
create trigger reviews_fill_name
  before insert on public.reviews
  for each row execute function public.fill_review_name();

-- ---------------------------------------------------------------- gallery
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- shop settings
-- One row of shop details the barber edits on the admin Shop tab.
create table if not exists public.shop_settings (
  id int primary key default 1 check (id = 1),
  location text not null default '' check (char_length(location) <= 120)
);
insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------- security
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.weekly_hours enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.appointments enable row level security;
alter table public.reviews enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.shop_settings enable row level security;

-- Customers may edit their name and phone, never is_admin.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

drop policy if exists "profiles: own or admin read" on public.profiles;
create policy "profiles: own or admin read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: own update" on public.profiles;
create policy "profiles: own update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Public catalogue tables: everyone reads, admin writes.
do $$
declare t text;
begin
  foreach t in array array['services', 'weekly_hours', 'blocked_dates', 'gallery_photos', 'shop_settings'] loop
    execute format('drop policy if exists "%1$s: public read" on public.%1$s', t);
    execute format('create policy "%1$s: public read" on public.%1$s for select using (true)', t);
    execute format('drop policy if exists "%1$s: admin write" on public.%1$s', t);
    execute format('create policy "%1$s: admin write" on public.%1$s for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "appointments: own or admin read" on public.appointments;
create policy "appointments: own or admin read" on public.appointments
  for select using (customer_id = auth.uid() or public.is_admin());
drop policy if exists "appointments: customer books" on public.appointments;
create policy "appointments: customer books" on public.appointments
  for insert to authenticated with check (customer_id = auth.uid() or public.is_admin());
drop policy if exists "appointments: own or admin update" on public.appointments;
create policy "appointments: own or admin update" on public.appointments
  for update using (customer_id = auth.uid() or public.is_admin());
drop policy if exists "appointments: admin delete" on public.appointments;
create policy "appointments: admin delete" on public.appointments
  for delete using (public.is_admin());

drop policy if exists "reviews: public read" on public.reviews;
create policy "reviews: public read" on public.reviews for select using (true);
drop policy if exists "reviews: after a completed visit" on public.reviews;
create policy "reviews: after a completed visit" on public.reviews
  for insert to authenticated with check (
    customer_id = auth.uid()
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_id and a.customer_id = auth.uid() and a.status = 'completed'
    )
  );
drop policy if exists "reviews: own or admin delete" on public.reviews;
create policy "reviews: own or admin delete" on public.reviews
  for delete using (customer_id = auth.uid() or public.is_admin());

grant execute on function public.get_booked_ranges(timestamptz, timestamptz) to anon, authenticated;

-- ---------------------------------------------------------------- photo storage
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', true)
on conflict (id) do update set public = true;

drop policy if exists "gallery: admin upload" on storage.objects;
create policy "gallery: admin upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'gallery' and public.is_admin());
drop policy if exists "gallery: admin delete" on storage.objects;
create policy "gallery: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'gallery' and public.is_admin());

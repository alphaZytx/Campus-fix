create extension if not exists "pgcrypto";

do $$ begin
  create type public.user_role as enum ('student', 'admin', 'staff');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.complaint_status as enum ('pending', 'assigned', 'in_progress', 'resolved');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'student',
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  hostel_name text not null,
  description text not null,
  image_path text,
  status public.complaint_status not null default 'pending',
  assigned_staff_id uuid references public.profiles(id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_complaint_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists complaints_updated_at on public.complaints;
create trigger complaints_updated_at
before update on public.complaints
for each row execute procedure public.touch_complaint_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'student'),
    lower(new.email)
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

insert into public.profiles (id, full_name, role, email)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  coalesce((u.raw_user_meta_data->>'role')::public.user_role, 'student'),
  lower(u.email)
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.complaints enable row level security;

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.complaints to authenticated;

drop policy if exists "profiles are visible to signed in users" on public.profiles;
create policy "profiles are visible to signed in users"
on public.profiles for select to authenticated using (true);

drop policy if exists "students can create complaints" on public.complaints;
create policy "students can create complaints"
on public.complaints for insert to authenticated
with check (reporter_id = auth.uid());

drop policy if exists "students see their complaints" on public.complaints;
create policy "students see their complaints"
on public.complaints for select to authenticated
using (reporter_id = auth.uid());

drop policy if exists "staff see assigned complaints" on public.complaints;
create policy "staff see assigned complaints"
on public.complaints for select to authenticated
using (assigned_staff_id = auth.uid());

drop policy if exists "staff update assigned complaints" on public.complaints;
create policy "staff update assigned complaints"
on public.complaints for update to authenticated
using (assigned_staff_id = auth.uid())
with check (assigned_staff_id = auth.uid());

drop policy if exists "admins manage all complaints" on public.complaints;
create policy "admins manage all complaints"
on public.complaints for all to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('complaint-images', 'complaint-images', false)
on conflict (id) do nothing;

drop policy if exists "users upload complaint images" on storage.objects;
create policy "users upload complaint images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'complaint-images'
  and owner_id = auth.uid()::text
);

drop policy if exists "users read complaint images" on storage.objects;
create policy "users read complaint images"
on storage.objects for select to authenticated
using (
  bucket_id = 'complaint-images'
  and (owner_id = auth.uid()::text or public.is_admin())
);

-- 0001_profiles.sql
-- Creates public.profiles, enables RLS with explicit policies,
-- and auto-provisions a profile row whenever a new auth user signs up.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  usn text unique,
  department text,
  year int check (year between 1 and 4),
  phone text,
  bio text,
  skills text[] default '{}',
  avatar_url text,
  onboarded boolean default false,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

-- Policy: Any authenticated RVCE student can read profiles (needed for teammate search, doubts, library authors).
create policy "profiles readable by authenticated"
  on public.profiles for select to authenticated using (true);

-- Policy: Students can only update their own profile row.
create policy "users update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

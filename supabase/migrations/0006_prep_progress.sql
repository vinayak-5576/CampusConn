-- 0006_prep_progress.sql
-- Phase 1b: Migrates PrepTracker per-user persistence to Supabase.
-- Creates public.prep_progress with owner-only RLS, updated_at trigger, and explicit GRANTs.

create table public.prep_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Trigger: maintain server-side updated_at timestamp on every update
create or replace function public.set_prep_progress_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_prep_progress_updated_at
  before update on public.prep_progress
  for each row execute function public.set_prep_progress_updated_at();

alter table public.prep_progress enable row level security;

-- Policy: Students can read only their own PrepTracker progress row.
create policy "prep_progress selectable by owner"
  on public.prep_progress for select to authenticated
  using (user_id = auth.uid());

-- Policy: Students can insert only their own PrepTracker progress row.
create policy "prep_progress insertable by owner"
  on public.prep_progress for insert to authenticated
  with check (user_id = auth.uid());

-- Policy: Students can update only their own PrepTracker progress row.
create policy "prep_progress updatable by owner"
  on public.prep_progress for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Explicit least-privilege GRANTs (required for Supabase CLI v3 migrations)
grant select, insert, update on table public.prep_progress to authenticated;
grant all on table public.prep_progress to service_role;

-- 0004_library.sql
-- Phase 1a: Academic Resource Library framework
-- Creates subjects (curriculum tree + Year 1 & Year 2 seed), resources,
-- resource_items, resource_votes, resource_bookmarks, reports,
-- resources_with_stats view, atomic RPCs, storage bucket & policies, and explicit GRANTs.

-- ============================================================================
-- 1. Curriculum Subjects Table
-- ============================================================================
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  year int not null check (year between 1 and 4),
  cycle text null check (cycle is null or cycle in ('physics', 'chemistry')),
  semester int null check (semester is null or semester between 1 and 8),
  branches text[] not null default '{}',
  name text not null check (char_length(trim(name)) between 1 and 120),
  credits int null check (credits is null or credits > 0),
  parent_id uuid null references public.subjects(id) on delete cascade,
  sort_order int not null default 0,
  constraint subjects_year_cycle_check check (
    (year = 1 and cycle in ('physics', 'chemistry'))
    or (year > 1 and cycle is null)
  ),
  constraint subjects_unique_slot unique nulls not distinct (parent_id, name, year, cycle)
);

create index subjects_year_cycle_sort_idx
  on public.subjects (year, cycle, parent_id, sort_order);

create index subjects_branches_gin_idx
  on public.subjects using gin (branches);

alter table public.subjects enable row level security;

-- Policy: Any authenticated RVCE student can browse the curriculum tree.
-- No client INSERT/UPDATE/DELETE policies; curriculum is managed via migrations.
create policy "subjects readable by authenticated"
  on public.subjects for select to authenticated
  using (true);

-- Seed Year 1 Physics Cycle, Year 1 Chemistry Cycle, and Year 2 CSE-family subjects.
-- Fixed UUIDs ensure idempotency without name-based child lookups.
insert into public.subjects (id, year, cycle, semester, branches, name, credits, parent_id, sort_order)
values
  -- Year 1 — Physics Cycle (all branches: '{}')
  ('10010000-0000-0000-0000-000000000001', 1, 'physics', null, '{}', 'Maths', 4, null, 1),
  ('10010000-0000-0000-0000-000000000002', 1, 'physics', null, '{}', 'Physics', 4, null, 2),
  ('10010000-0000-0000-0000-000000000003', 1, 'physics', null, '{}', 'AI', 3, null, 3),
  ('10010000-0000-0000-0000-000000000004', 1, 'physics', null, '{}', 'Core Subject', 3, null, 4),
  ('10010000-0000-0000-0000-000000000005', 1, 'physics', null, '{}', 'C Programming', null, '10010000-0000-0000-0000-000000000004', 1),
  ('10010000-0000-0000-0000-000000000006', 1, 'physics', null, '{}', 'Mechanical', null, '10010000-0000-0000-0000-000000000004', 2),
  ('10010000-0000-0000-0000-000000000007', 1, 'physics', null, '{}', 'Civil', null, '10010000-0000-0000-0000-000000000004', 3),
  ('10010000-0000-0000-0000-000000000008', 1, 'physics', null, '{}', 'Electronics', null, '10010000-0000-0000-0000-000000000004', 4),
  ('10010000-0000-0000-0000-000000000009', 1, 'physics', null, '{}', 'Electrical', null, '10010000-0000-0000-0000-000000000004', 5),
  ('10010000-0000-0000-0000-000000000010', 1, 'physics', null, '{}', 'Elective', 3, null, 5),
  ('10010000-0000-0000-0000-000000000011', 1, 'physics', null, '{}', 'C Programming', null, '10010000-0000-0000-0000-000000000010', 1),
  ('10010000-0000-0000-0000-000000000012', 1, 'physics', null, '{}', 'Mechanical', null, '10010000-0000-0000-0000-000000000010', 2),
  ('10010000-0000-0000-0000-000000000013', 1, 'physics', null, '{}', 'Civil', null, '10010000-0000-0000-0000-000000000010', 3),
  ('10010000-0000-0000-0000-000000000014', 1, 'physics', null, '{}', 'Electronics', null, '10010000-0000-0000-0000-000000000010', 4),
  ('10010000-0000-0000-0000-000000000015', 1, 'physics', null, '{}', 'Electrical', null, '10010000-0000-0000-0000-000000000010', 5),
  ('10010000-0000-0000-0000-000000000016', 1, 'physics', null, '{}', 'English', 1, null, 6),
  ('10010000-0000-0000-0000-000000000017', 1, 'physics', null, '{}', 'Kannada', 1, null, 7),
  ('10010000-0000-0000-0000-000000000018', 1, 'physics', null, '{}', 'Idea Lab', 1, null, 8),

  -- Year 1 — Chemistry Cycle (all branches: '{}')
  ('10020000-0000-0000-0000-000000000001', 1, 'chemistry', null, '{}', 'Maths', 4, null, 1),
  ('10020000-0000-0000-0000-000000000002', 1, 'chemistry', null, '{}', 'Chemistry', 4, null, 2),
  ('10020000-0000-0000-0000-000000000003', 1, 'chemistry', null, '{}', 'Programming Language', 3, null, 3),
  ('10020000-0000-0000-0000-000000000004', 1, 'chemistry', null, '{}', 'Web Dev', null, '10020000-0000-0000-0000-000000000003', 1),
  ('10020000-0000-0000-0000-000000000005', 1, 'chemistry', null, '{}', 'Python', null, '10020000-0000-0000-0000-000000000003', 2),
  ('10020000-0000-0000-0000-000000000006', 1, 'chemistry', null, '{}', 'C++', null, '10020000-0000-0000-0000-000000000003', 3),
  ('10020000-0000-0000-0000-000000000007', 1, 'chemistry', null, '{}', 'Java', null, '10020000-0000-0000-0000-000000000003', 4),
  ('10020000-0000-0000-0000-000000000008', 1, 'chemistry', null, '{}', 'Elective', 3, null, 4),
  ('10020000-0000-0000-0000-000000000009', 1, 'chemistry', null, '{}', 'C Programming', null, '10020000-0000-0000-0000-000000000008', 1),
  ('10020000-0000-0000-0000-000000000010', 1, 'chemistry', null, '{}', 'Mechanical', null, '10020000-0000-0000-0000-000000000008', 2),
  ('10020000-0000-0000-0000-000000000011', 1, 'chemistry', null, '{}', 'Electronics', null, '10020000-0000-0000-0000-000000000008', 3),
  ('10020000-0000-0000-0000-000000000012', 1, 'chemistry', null, '{}', 'Electrical', null, '10020000-0000-0000-0000-000000000008', 4),
  ('10020000-0000-0000-0000-000000000013', 1, 'chemistry', null, '{}', 'Civil', null, '10020000-0000-0000-0000-000000000008', 5),
  ('10020000-0000-0000-0000-000000000014', 1, 'chemistry', null, '{}', 'CAD', 3, null, 5),
  ('10020000-0000-0000-0000-000000000015', 1, 'chemistry', null, '{}', 'English', 1, null, 6),
  ('10020000-0000-0000-0000-000000000016', 1, 'chemistry', null, '{}', 'Indian Constitution', 1, null, 7),
  ('10020000-0000-0000-0000-000000000017', 1, 'chemistry', null, '{}', 'Yoga', 1, null, 8),

  -- Year 2 — CSE, CSE-AIML, CSE-CY, CSE-DS (credits NULL, semester NULL)
  ('20000000-0000-0000-0000-000000000001', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Maths', null, null, 1),
  ('20000000-0000-0000-0000-000000000002', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'DSA', null, null, 2),
  ('20000000-0000-0000-0000-000000000003', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Operating Systems', null, null, 3),
  ('20000000-0000-0000-0000-000000000004', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Basket Course', null, null, 4),
  ('20000000-0000-0000-0000-000000000005', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Materials Science', null, '20000000-0000-0000-0000-000000000004', 1),
  ('20000000-0000-0000-0000-000000000006', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Environmental Science', null, '20000000-0000-0000-0000-000000000004', 2),
  ('20000000-0000-0000-0000-000000000007', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Bio-inspired', null, '20000000-0000-0000-0000-000000000004', 3),
  ('20000000-0000-0000-0000-000000000008', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS'], 'Design Thinking Lab (DTL)', null, null, 5),
  ('20000000-0000-0000-0000-000000000009', 2, null, null, array['CSE', 'CSE-AIML', 'CSE-DS'], 'FCPS (Fundamentals of Cyber Physical Systems)', null, null, 6),
  ('20000000-0000-0000-0000-000000000010', 2, null, null, array['CSE-CY'], 'Quantum Computing & Cryptography', null, null, 6)
on conflict (id) do nothing;

-- ============================================================================
-- 2. Resources, Items, Votes, Bookmarks, Reports
-- ============================================================================
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text null check (description is null or char_length(description) <= 2000),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  type text not null check (type in ('notes', 'pyq', 'ppt', 'book', 'placement', 'link')),
  tags text[] not null default '{}',
  uploader_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resources_subject_created_idx
  on public.resources (subject_id, created_at desc);

create index resources_uploader_idx
  on public.resources (uploader_id, created_at desc);

-- Trigger: maintain updated_at automatically on resource updates
create or replace function public.set_resources_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_resources_updated_at
  before update on public.resources
  for each row execute function public.set_resources_updated_at();

-- Trigger backstop: reject attaching a resource to a parent container subject that has children
create or replace function public.enforce_leaf_subject()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.subjects s where s.parent_id = new.subject_id) then
    raise exception 'Resources can only be uploaded to leaf subjects (select an option sub-folder)';
  end if;
  return new;
end;
$$;

create trigger trg_resources_enforce_leaf_subject
  before insert or update of subject_id on public.resources
  for each row execute function public.enforce_leaf_subject();

alter table public.resources enable row level security;

-- Policy: Authenticated users can read visible resources (or their own hidden ones).
create policy "resources readable by authenticated"
  on public.resources for select to authenticated
  using (is_hidden = false or uploader_id = auth.uid());

-- Policy: Authenticated users can insert resources only as themselves.
create policy "resources insertable by owner"
  on public.resources for insert to authenticated
  with check (uploader_id = auth.uid());

-- Policy: Only the uploader can edit their own resource.
create policy "resources updatable by owner"
  on public.resources for update to authenticated
  using (uploader_id = auth.uid())
  with check (uploader_id = auth.uid());

-- Policy: Only the uploader can delete their own resource.
create policy "resources deletable by owner"
  on public.resources for delete to authenticated
  using (uploader_id = auth.uid());

-- Resource items (multiple PDF files and/or external links per resource)
create table public.resource_items (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  kind text not null check (kind in ('file', 'link')),
  file_path text null,
  url text null check (url is null or url ~ '^https?://'),
  label text not null check (char_length(trim(label)) between 1 and 160),
  size_bytes bigint null check (size_bytes is null or (size_bytes > 0 and size_bytes <= 10485760)),
  created_at timestamptz not null default now(),
  constraint resource_items_kind_fields_check check (
    (kind = 'file' and file_path is not null and url is null and size_bytes is not null)
    or
    (kind = 'link' and url is not null and file_path is null and size_bytes is null)
  )
);

create index resource_items_resource_idx
  on public.resource_items (resource_id, created_at asc);

alter table public.resource_items enable row level security;

-- Policy: Users can read items of resources they are allowed to read.
create policy "resource_items readable by authenticated"
  on public.resource_items for select to authenticated
  using (
    exists (
      select 1 from public.resources r
      where r.id = resource_id
        and (r.is_hidden = false or r.uploader_id = auth.uid())
    )
  );

-- Policy: Only the parent resource owner can add items.
create policy "resource_items insertable by resource owner"
  on public.resource_items for insert to authenticated
  with check (
    exists (
      select 1 from public.resources r
      where r.id = resource_id
        and r.uploader_id = auth.uid()
    )
  );

-- Policy: Only the parent resource owner can update items.
create policy "resource_items updatable by resource owner"
  on public.resource_items for update to authenticated
  using (
    exists (
      select 1 from public.resources r
      where r.id = resource_id
        and r.uploader_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.resources r
      where r.id = resource_id
        and r.uploader_id = auth.uid()
    )
  );

-- Policy: Only the parent resource owner can delete items.
create policy "resource_items deletable by resource owner"
  on public.resource_items for delete to authenticated
  using (
    exists (
      select 1 from public.resources r
      where r.id = resource_id
        and r.uploader_id = auth.uid()
    )
  );

-- Resource votes
create table public.resource_votes (
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (resource_id, user_id)
);

alter table public.resource_votes enable row level security;

-- Policy: Any authenticated student can see votes (for counts and state).
create policy "resource_votes readable by authenticated"
  on public.resource_votes for select to authenticated
  using (true);

-- Policy: Users can only insert votes as themselves.
create policy "resource_votes insertable by self"
  on public.resource_votes for insert to authenticated
  with check (user_id = auth.uid());

-- Policy: Users can only remove their own votes.
create policy "resource_votes deletable by self"
  on public.resource_votes for delete to authenticated
  using (user_id = auth.uid());

-- Resource bookmarks
create table public.resource_bookmarks (
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (resource_id, user_id)
);

alter table public.resource_bookmarks enable row level security;

-- Policy: Users can read only their own bookmarks.
create policy "resource_bookmarks readable by owner"
  on public.resource_bookmarks for select to authenticated
  using (user_id = auth.uid());

-- Policy: Users can insert only their own bookmarks.
create policy "resource_bookmarks insertable by owner"
  on public.resource_bookmarks for insert to authenticated
  with check (user_id = auth.uid());

-- Policy: Users can delete only their own bookmarks.
create policy "resource_bookmarks deletable by owner"
  on public.resource_bookmarks for delete to authenticated
  using (user_id = auth.uid());

-- Moderation reports (write-only for students; admin read comes in Phase 5)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('resource', 'doubt', 'answer', 'listing', 'profile')),
  target_id uuid not null,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 5 and 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create unique index reports_unique_reporter_target_idx
  on public.reports (target_type, target_id, reporter_id);

alter table public.reports enable row level security;

-- Policy: Students can submit reports as themselves (no client SELECT until Phase 5 admin review).
create policy "reports insertable by self"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

-- ============================================================================
-- 3. View with Vote Counts, Item Counts, and Current User State
-- ============================================================================
create or replace view public.resources_with_stats
with (security_invoker = true) as
select
  r.id,
  r.title,
  r.description,
  r.subject_id,
  r.type,
  r.tags,
  r.uploader_id,
  r.is_hidden,
  r.created_at,
  r.updated_at,
  p.full_name as uploader_name,
  p.usn as uploader_usn,
  p.department as uploader_department,
  p.year as uploader_year,
  s.name as subject_name,
  s.year as subject_year,
  s.cycle as subject_cycle,
  (select count(*) from public.resource_votes v where v.resource_id = r.id)::bigint as vote_count,
  (select count(*) from public.resource_items i where i.resource_id = r.id)::bigint as item_count,
  exists (
    select 1 from public.resource_votes v
    where v.resource_id = r.id and v.user_id = auth.uid()
  ) as has_voted,
  exists (
    select 1 from public.resource_bookmarks b
    where b.resource_id = r.id and b.user_id = auth.uid()
  ) as has_bookmarked
from public.resources r
join public.profiles p on p.id = r.uploader_id
join public.subjects s on s.id = r.subject_id;

-- ============================================================================
-- 4. Atomic Multi-Step RPCs (create & update resource + items)
-- ============================================================================
create or replace function public.create_resource_with_items(
  p_title text,
  p_description text,
  p_subject_id uuid,
  p_type text,
  p_tags text[],
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_resource_id uuid;
  v_item jsonb;
  v_kind text;
  v_file_path text;
  v_url text;
  v_label text;
  v_size_bytes bigint;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (select 1 from public.subjects where id = p_subject_id) then
    raise exception 'Selected subject does not exist';
  end if;

  if exists (select 1 from public.subjects where parent_id = p_subject_id) then
    raise exception 'Resources can only be uploaded to leaf subjects (select an option sub-folder)';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one PDF file or external link is required';
  end if;

  if jsonb_array_length(p_items) > 20 then
    raise exception 'Maximum 20 items allowed per resource';
  end if;

  insert into public.resources (title, description, subject_id, type, tags, uploader_id)
  values (
    trim(p_title),
    nullif(trim(coalesce(p_description, '')), ''),
    p_subject_id,
    p_type,
    coalesce(p_tags, '{}'),
    v_user_id
  )
  returning id into v_resource_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_kind := v_item->>'kind';
    v_label := trim(coalesce(v_item->>'label', ''));

    if v_kind = 'file' then
      v_file_path := trim(coalesce(v_item->>'file_path', ''));
      v_size_bytes := (v_item->>'size_bytes')::bigint;

      if v_file_path = ''
        or position('..' in v_file_path) > 0
        or not (v_file_path like (v_user_id::text || '/%'))
        or lower(right(v_file_path, 4)) <> '.pdf'
      then
        raise exception 'Invalid PDF storage path for current user';
      end if;

      insert into public.resource_items (resource_id, kind, file_path, url, label, size_bytes)
      values (v_resource_id, 'file', v_file_path, null, v_label, v_size_bytes);
    elsif v_kind = 'link' then
      v_url := trim(coalesce(v_item->>'url', ''));
      if not (v_url ~ '^https?://') then
        raise exception 'External links must start with http:// or https://';
      end if;

      insert into public.resource_items (resource_id, kind, file_path, url, label, size_bytes)
      values (v_resource_id, 'link', null, v_url, v_label, null);
    else
      raise exception 'Invalid resource item kind: %', coalesce(v_kind, '<null>');
    end if;
  end loop;

  return v_resource_id;
end;
$$;

create or replace function public.update_resource_with_items(
  p_resource_id uuid,
  p_title text,
  p_description text,
  p_subject_id uuid,
  p_type text,
  p_tags text[],
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_kind text;
  v_file_path text;
  v_url text;
  v_label text;
  v_size_bytes bigint;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.resources
    where id = p_resource_id and uploader_id = v_user_id
  ) then
    raise exception 'Resource not found or you do not have permission to edit it';
  end if;

  if not exists (select 1 from public.subjects where id = p_subject_id) then
    raise exception 'Selected subject does not exist';
  end if;

  if exists (select 1 from public.subjects where parent_id = p_subject_id) then
    raise exception 'Resources can only be uploaded to leaf subjects (select an option sub-folder)';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one PDF file or external link is required';
  end if;

  if jsonb_array_length(p_items) > 20 then
    raise exception 'Maximum 20 items allowed per resource';
  end if;

  update public.resources
  set
    title = trim(p_title),
    description = nullif(trim(coalesce(p_description, '')), ''),
    subject_id = p_subject_id,
    type = p_type,
    tags = coalesce(p_tags, '{}')
  where id = p_resource_id and uploader_id = v_user_id;

  delete from public.resource_items where resource_id = p_resource_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_kind := v_item->>'kind';
    v_label := trim(coalesce(v_item->>'label', ''));

    if v_kind = 'file' then
      v_file_path := trim(coalesce(v_item->>'file_path', ''));
      v_size_bytes := (v_item->>'size_bytes')::bigint;

      if v_file_path = ''
        or position('..' in v_file_path) > 0
        or not (v_file_path like (v_user_id::text || '/%'))
        or lower(right(v_file_path, 4)) <> '.pdf'
      then
        raise exception 'Invalid PDF storage path for current user';
      end if;

      insert into public.resource_items (resource_id, kind, file_path, url, label, size_bytes)
      values (p_resource_id, 'file', v_file_path, null, v_label, v_size_bytes);
    elsif v_kind = 'link' then
      v_url := trim(coalesce(v_item->>'url', ''));
      if not (v_url ~ '^https?://') then
        raise exception 'External links must start with http:// or https://';
      end if;

      insert into public.resource_items (resource_id, kind, file_path, url, label, size_bytes)
      values (p_resource_id, 'link', null, v_url, v_label, null);
    else
      raise exception 'Invalid resource item kind: %', coalesce(v_kind, '<null>');
    end if;
  end loop;

  return p_resource_id;
end;
$$;

-- ============================================================================
-- 5. Storage Bucket `resources` (PDF only, 10MB max, {user_id}/{uuid}.pdf)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', false, 10485760, array['application/pdf'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy: Authenticated RVCE students can read PDFs in `resources` (via signed URLs).
create policy "resources bucket authenticated read"
  on storage.objects for select to authenticated
  using (bucket_id = 'resources');

-- Policy: Students can upload PDFs only into their own `{user_id}/` folder.
create policy "resources bucket owner upload pdf"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) = 'pdf'
  );

-- Policy: Students can update only files inside their own `{user_id}/` folder.
create policy "resources bucket owner update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Policy: Students can delete only files inside their own `{user_id}/` folder.
create policy "resources bucket owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 6. Explicit Least-Privilege GRANTs (required for Supabase CLI v3 migrations)
-- ============================================================================
grant select on table public.subjects to authenticated;
grant select, insert, update, delete on table public.resources to authenticated;
grant select, insert, update, delete on table public.resource_items to authenticated;
grant select, insert, delete on table public.resource_votes to authenticated;
grant select, insert, delete on table public.resource_bookmarks to authenticated;
grant insert on table public.reports to authenticated;
grant select on table public.resources_with_stats to authenticated;

grant execute on function public.create_resource_with_items(text, text, uuid, text, text[], jsonb) to authenticated;
grant execute on function public.update_resource_with_items(uuid, text, text, uuid, text, text[], jsonb) to authenticated;

grant all on table public.subjects to service_role;
grant all on table public.resources to service_role;
grant all on table public.resource_items to service_role;
grant all on table public.resource_votes to service_role;
grant all on table public.resource_bookmarks to service_role;
grant all on table public.reports to service_role;
grant all on table public.resources_with_stats to service_role;

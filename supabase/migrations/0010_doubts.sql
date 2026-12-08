-- 0010_doubts.sql
-- Phase 3: Doubt-Solving Forum schema, column-level GRANTs, strict RLS,
-- protected-column triggers, security_invoker views, private attachments bucket,
-- SECURITY DEFINER RPCs (with daily rate limits), unified report_content,
-- placement doubts, personalized For You RPC, pg_trgm similar doubts, and Realtime.

create extension if not exists pg_trgm with schema extensions;

-- ============================================================================
-- 1. Tables: doubts, answers, doubt_votes, answer_votes, doubt_attachments
-- ============================================================================
create table public.doubts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 5 and 200),
  body text not null check (char_length(trim(body)) between 1 and 5000),
  category text not null check (category in ('academic', 'research', 'project', 'placement')),
  subject_id uuid null references public.subjects(id) on delete set null,
  tags text[] not null default '{}' check (coalesce(array_length(tags, 1), 0) <= 5),
  problem_url text null check (
    problem_url is null
    or (char_length(problem_url) <= 500 and problem_url ~ '^https?://')
  ),
  my_approach text null check (my_approach is null or char_length(trim(my_approach)) <= 3000),
  accepted_answer_id uuid null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  constraint doubts_placement_url_check check (
    is_deleted = true
    or category <> 'placement'
    or (problem_url is not null and problem_url ~ '^https?://')
  )
);

create index doubts_active_activity_idx
  on public.doubts (is_deleted, last_activity_at desc);

create index doubts_active_created_idx
  on public.doubts (is_deleted, created_at desc);

create index doubts_author_created_idx
  on public.doubts (author_id, created_at desc);

create index doubts_category_idx
  on public.doubts (category);

create index doubts_subject_idx
  on public.doubts (subject_id)
  where subject_id is not null;

create index doubts_tags_gin_idx
  on public.doubts using gin (tags);

create index doubts_title_trgm_idx
  on public.doubts using gin (title extensions.gin_trgm_ops);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  doubt_id uuid not null references public.doubts(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id uuid null references public.answers(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index answers_doubt_created_idx
  on public.answers (doubt_id, created_at asc);

create index answers_parent_idx
  on public.answers (parent_id)
  where parent_id is not null;

create index answers_author_created_idx
  on public.answers (author_id, created_at desc);

alter table public.doubts
  add constraint doubts_accepted_answer_fk
  foreign key (accepted_answer_id)
  references public.answers(id)
  on delete set null;

create table public.doubt_votes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  doubt_id uuid not null references public.doubts(id) on delete cascade,
  value smallint not null default 1 check (value = 1),
  created_at timestamptz not null default now(),
  primary key (user_id, doubt_id)
);

create index doubt_votes_doubt_idx
  on public.doubt_votes (doubt_id);

create table public.answer_votes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  answer_id uuid not null references public.answers(id) on delete cascade,
  value smallint not null default 1 check (value = 1),
  created_at timestamptz not null default now(),
  primary key (user_id, answer_id)
);

create index answer_votes_answer_idx
  on public.answer_votes (answer_id);

create table public.doubt_attachments (
  id uuid primary key default gen_random_uuid(),
  doubt_id uuid null references public.doubts(id) on delete cascade,
  answer_id uuid null references public.answers(id) on delete cascade,
  uploader_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  file_path text not null check (char_length(trim(file_path)) between 10 and 500),
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  created_at timestamptz not null default now(),
  constraint doubt_attachments_single_target_check check (num_nonnulls(doubt_id, answer_id) = 1)
);

create index doubt_attachments_doubt_idx
  on public.doubt_attachments (doubt_id);

create index doubt_attachments_answer_idx
  on public.doubt_attachments (answer_id);

-- ============================================================================
-- 2. Triggers: timestamps, tag validation, protected columns, depth & activity
-- ============================================================================
create or replace function public.set_doubts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_doubts_updated_at
  before update on public.doubts
  for each row execute function public.set_doubts_updated_at();

create trigger trg_answers_updated_at
  before update on public.answers
  for each row execute function public.set_doubts_updated_at();

-- Normalize and validate tags on insert/update (<= 5 tags, 1..30 chars each)
create or replace function public.validate_doubt_tags()
returns trigger
language plpgsql
as $$
declare
  v_tag text;
  v_clean text[] := '{}';
begin
  if new.tags is null then
    new.tags := '{}';
    return new;
  end if;

  if coalesce(array_length(new.tags, 1), 0) > 5 then
    raise exception 'Maximum 5 tags allowed per doubt';
  end if;

  foreach v_tag in array new.tags loop
    v_tag := lower(trim(coalesce(v_tag, '')));
    if char_length(v_tag) = 0 or char_length(v_tag) > 30 then
      raise exception 'Each tag must be between 1 and 30 characters';
    end if;
    if not (v_tag = any(v_clean)) then
      v_clean := array_append(v_clean, v_tag);
    end if;
  end loop;

  new.tags := v_clean;
  return new;
end;
$$;

create trigger trg_doubts_validate_tags
  before insert or update of tags on public.doubts
  for each row execute function public.validate_doubt_tags();

-- Protect server-managed doubt columns from direct authenticated/anon client writes
create or replace function public.guard_doubt_protected_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.author_id is distinct from old.author_id
      or new.accepted_answer_id is distinct from old.accepted_answer_id
      or new.is_deleted is distinct from old.is_deleted
      or new.created_at is distinct from old.created_at
      or new.last_activity_at is distinct from old.last_activity_at
    then
      raise exception 'Protected doubt columns can only be changed via RPCs';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_doubts_guard_protected_columns
  before update on public.doubts
  for each row execute function public.guard_doubt_protected_columns();

-- Protect server-managed answer columns from direct authenticated/anon client writes
create or replace function public.guard_answer_protected_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.doubt_id is distinct from old.doubt_id
      or new.author_id is distinct from old.author_id
      or new.parent_id is distinct from old.parent_id
      or new.is_deleted is distinct from old.is_deleted
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Protected answer columns can only be changed via RPCs';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_answers_guard_protected_columns
  before update on public.answers
  for each row execute function public.guard_answer_protected_columns();

-- Enforce answer parent belongs to the same doubt and max nesting depth is 2
create or replace function public.validate_answer_hierarchy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent public.answers%rowtype;
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'An answer cannot reply to itself';
    end if;

    select * into v_parent
    from public.answers
    where id = new.parent_id;

    if not found then
      raise exception 'Parent answer not found';
    end if;

    if v_parent.doubt_id <> new.doubt_id then
      raise exception 'Parent answer belongs to a different doubt';
    end if;

    if v_parent.parent_id is not null then
      raise exception 'Replies are limited to 2 levels deep';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_answers_validate_hierarchy
  before insert on public.answers
  for each row execute function public.validate_answer_hierarchy();

-- Bump parent doubt activity timestamp whenever a new answer is posted
create or replace function public.bump_doubt_last_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.doubts
  set last_activity_at = now()
  where id = new.doubt_id;
  return new;
end;
$$;

create trigger trg_answers_bump_doubt_activity
  after insert on public.answers
  for each row execute function public.bump_doubt_last_activity();

-- Enforce at most 3 attachments per doubt or answer
create or replace function public.enforce_max_three_attachments()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if new.doubt_id is not null then
    select count(*)::int into v_count
    from public.doubt_attachments
    where doubt_id = new.doubt_id;
    if v_count >= 3 then
      raise exception 'Maximum 3 attachments allowed per doubt';
    end if;
  elsif new.answer_id is not null then
    select count(*)::int into v_count
    from public.doubt_attachments
    where answer_id = new.answer_id;
    if v_count >= 3 then
      raise exception 'Maximum 3 attachments allowed per answer';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_doubt_attachments_limit
  before insert on public.doubt_attachments
  for each row execute function public.enforce_max_three_attachments();

-- ============================================================================
-- 3. RLS Policies & Explicit Least-Privilege GRANTs
-- ============================================================================
alter table public.doubts enable row level security;
alter table public.answers enable row level security;
alter table public.doubt_votes enable row level security;
alter table public.answer_votes enable row level security;
alter table public.doubt_attachments enable row level security;

-- Policy: Authenticated RVCE students can read all doubts (soft-deleted rows have '[deleted]' in place).
-- No client INSERT/DELETE policies; creation & soft-delete happen strictly via RPCs.
create policy "doubts readable by authenticated"
  on public.doubts for select to authenticated
  using (true);

-- Policy: Only the author of an active (non-deleted) doubt can edit allowed columns.
create policy "doubts updatable by author"
  on public.doubts for update to authenticated
  using (author_id = auth.uid() and is_deleted = false)
  with check (author_id = auth.uid() and is_deleted = false);

-- Policy: Authenticated RVCE students can read all answers (preserving thread structure for '[deleted]' rows).
-- No client INSERT/DELETE policies; creation & soft-delete happen strictly via RPCs.
create policy "answers readable by authenticated"
  on public.answers for select to authenticated
  using (true);

-- Policy: Only the author of an active (non-deleted) answer can edit body text.
create policy "answers updatable by author"
  on public.answers for update to authenticated
  using (author_id = auth.uid() and is_deleted = false)
  with check (author_id = auth.uid() and is_deleted = false);

-- Policy: Authenticated students can read vote rows (needed for counts & live UI).
-- No client INSERT/UPDATE/DELETE; mutated exclusively via toggle_vote RPC.
create policy "doubt_votes readable by authenticated"
  on public.doubt_votes for select to authenticated
  using (true);

create policy "answer_votes readable by authenticated"
  on public.answer_votes for select to authenticated
  using (true);

-- Policy: Authenticated students can read attachment metadata; created/deleted via RPCs.
create policy "doubt_attachments readable by authenticated"
  on public.doubt_attachments for select to authenticated
  using (true);

-- Column-level UPDATE grants strictly on author-editable fields
grant select on table public.doubts to authenticated;
grant update (title, body, category, subject_id, tags, problem_url, my_approach) on table public.doubts to authenticated;
grant all on table public.doubts to service_role;

grant select on table public.answers to authenticated;
grant update (body) on table public.answers to authenticated;
grant all on table public.answers to service_role;

grant select on table public.doubt_votes to authenticated;
grant all on table public.doubt_votes to service_role;

grant select on table public.answer_votes to authenticated;
grant all on table public.answer_votes to service_role;

grant select on table public.doubt_attachments to authenticated;
grant all on table public.doubt_attachments to service_role;

-- Unify public.reports behind report_content RPC (remove direct client INSERT grant & policy)
drop policy if exists "reports insertable by self" on public.reports;
revoke all on table public.reports from public, anon, authenticated;
grant all on table public.reports to service_role;

-- ============================================================================
-- 4. Security-Invoker Views (doubts_feed & answers_with_votes)
-- ============================================================================
create or replace view public.doubts_feed
with (security_invoker = true) as
select
  d.id,
  d.author_id,
  case when d.is_deleted then '[deleted]' else d.title end as title,
  case when d.is_deleted then '[deleted]' else d.body end as body,
  d.category,
  d.subject_id,
  case when d.is_deleted then '{}'::text[] else d.tags end as tags,
  case when d.is_deleted then '' else array_to_string(d.tags, ' ') end as tags_text,
  d.accepted_answer_id,
  case when d.is_deleted then null else d.problem_url end as problem_url,
  case when d.is_deleted then null else d.my_approach end as my_approach,
  (
    select da.file_path
    from public.doubt_attachments da
    where da.doubt_id = d.id and da.mime like 'image/%'
    order by da.created_at asc
    limit 1
  ) as first_image_path,
  d.is_deleted,
  d.created_at,
  d.updated_at,
  d.last_activity_at,
  p.full_name as author_name,
  p.department as author_department,
  p.year as author_year,
  p.avatar_url as author_avatar_url,
  s.name as subject_name,
  s.year as subject_year,
  s.cycle as subject_cycle,
  (
    select count(*)::bigint
    from public.answers a
    where a.doubt_id = d.id and a.is_deleted = false
  ) as answer_count,
  (
    select coalesce(sum(v.value), 0)::bigint
    from public.doubt_votes v
    where v.doubt_id = d.id
  ) as vote_count,
  (
    select count(*)::bigint
    from public.doubt_attachments da
    where da.doubt_id = d.id
  ) as attachment_count,
  (d.accepted_answer_id is not null) as has_accepted,
  exists (
    select 1 from public.doubt_votes v
    where v.doubt_id = d.id and v.user_id = auth.uid()
  ) as my_vote,
  exists (
    select 1 from public.answers a
    where a.doubt_id = d.id
      and a.author_id = auth.uid()
      and a.is_deleted = false
  ) as has_my_answer
from public.doubts d
join public.profiles p on p.id = d.author_id
left join public.subjects s on s.id = d.subject_id;

create or replace view public.answers_with_votes
with (security_invoker = true) as
select
  a.id,
  a.doubt_id,
  a.author_id,
  a.parent_id,
  case when a.is_deleted then '[deleted]' else a.body end as body,
  a.is_deleted,
  a.created_at,
  a.updated_at,
  p.full_name as author_name,
  p.department as author_department,
  p.year as author_year,
  p.avatar_url as author_avatar_url,
  (
    select coalesce(sum(v.value), 0)::bigint
    from public.answer_votes v
    where v.answer_id = a.id
  ) as vote_count,
  exists (
    select 1 from public.answer_votes v
    where v.answer_id = a.id and v.user_id = auth.uid()
  ) as my_vote,
  (d.accepted_answer_id = a.id) as is_accepted
from public.answers a
join public.doubts d on d.id = a.doubt_id
join public.profiles p on p.id = a.author_id;

grant select on table public.doubts_feed to authenticated;
grant select on table public.answers_with_votes to authenticated;
grant all on table public.doubts_feed to service_role;
grant all on table public.answers_with_votes to service_role;

-- ============================================================================
-- 5. Storage Bucket `doubt-attachments` (private, <= 5 MB, images + PDF)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doubt-attachments',
  'doubt-attachments',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy: Authenticated students can read doubt attachments via signed URLs.
create policy "doubt-attachments authenticated read"
  on storage.objects for select to authenticated
  using (bucket_id = 'doubt-attachments');

-- Policy: Students can upload allowed image/PDF files only into their own `{user_id}/` folder.
create policy "doubt-attachments owner upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'doubt-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) in ('png', 'jpg', 'jpeg', 'webp', 'pdf')
  );

-- Policy: Students can delete only files inside their own `{user_id}/` folder.
create policy "doubt-attachments owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'doubt-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 6. SECURITY DEFINER RPCs
-- ============================================================================

-- 6a. Helper to validate attachment metadata payloads uniformly for doubts & answers
create or replace function public._insert_validated_doubt_attachments(
  p_user_id uuid,
  p_doubt_id uuid,
  p_answer_id uuid,
  p_attachments jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_path text;
  v_mime text;
  v_size integer;
  v_ext text;
begin
  if p_attachments is null then
    return;
  end if;

  if jsonb_typeof(p_attachments) <> 'array' then
    raise exception 'Attachments must be an array';
  end if;

  if jsonb_array_length(p_attachments) > 3 then
    raise exception 'Maximum 3 attachments allowed per post';
  end if;

  for v_item in select * from jsonb_array_elements(p_attachments)
  loop
    v_path := trim(coalesce(v_item->>'file_path', ''));
    v_mime := lower(trim(coalesce(v_item->>'mime', '')));
    v_size := (v_item->>'size_bytes')::integer;
    v_ext := lower(regexp_replace(v_path, '^.*\.', ''));

    if v_path = ''
      or position('..' in v_path) > 0
      or not (v_path like (p_user_id::text || '/%'))
    then
      raise exception 'Invalid attachment path for current user';
    end if;

    if v_mime not in ('image/png', 'image/jpeg', 'image/webp', 'application/pdf') then
      raise exception 'Unsupported attachment type: %', v_mime;
    end if;

    if (v_mime = 'image/png' and v_ext <> 'png')
      or (v_mime = 'image/jpeg' and v_ext not in ('jpg', 'jpeg'))
      or (v_mime = 'image/webp' and v_ext <> 'webp')
      or (v_mime = 'application/pdf' and v_ext <> 'pdf')
    then
      raise exception 'Attachment file extension does not match MIME type';
    end if;

    if v_size is null or v_size < 1 or v_size > 5242880 then
      raise exception 'Attachment size must be between 1 byte and 5 MB';
    end if;

    insert into public.doubt_attachments (doubt_id, answer_id, uploader_id, file_path, mime, size_bytes)
    values (p_doubt_id, p_answer_id, p_user_id, v_path, v_mime, v_size);
  end loop;
end;
$$;

revoke all on function public._insert_validated_doubt_attachments(uuid, uuid, uuid, jsonb) from public, anon, authenticated;

-- 6b. create_doubt: atomic creation with attachments and 10 doubts / 24h cap (including soft-deleted)
create or replace function public.create_doubt(
  p_title text,
  p_body text,
  p_category text,
  p_subject_id uuid default null,
  p_tags text[] default '{}',
  p_attachments jsonb default '[]'::jsonb,
  p_problem_url text default null,
  p_my_approach text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_daily_count integer;
  v_doubt_id uuid;
  v_problem_url text := nullif(trim(coalesce(p_problem_url, '')), '');
  v_my_approach text := nullif(trim(coalesce(p_my_approach, '')), '');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select count(*)::integer into v_daily_count
  from public.doubts
  where author_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 10 then
    raise exception 'Daily limit reached: you can ask up to 10 doubts per 24 hours';
  end if;

  if p_category = 'placement' then
    if v_problem_url is null or not (v_problem_url ~ '^https?://') or char_length(v_problem_url) > 500 then
      raise exception 'Placement doubts require a valid http:// or https:// problem URL (max 500 chars)';
    end if;
  else
    v_problem_url := null;
    v_my_approach := null;
  end if;

  if p_subject_id is not null and not exists (
    select 1 from public.subjects where id = p_subject_id
  ) then
    raise exception 'Selected subject does not exist';
  end if;

  insert into public.doubts (
    author_id,
    title,
    body,
    category,
    subject_id,
    tags,
    problem_url,
    my_approach
  )
  values (
    v_user_id,
    trim(coalesce(p_title, '')),
    trim(coalesce(p_body, '')),
    p_category,
    p_subject_id,
    coalesce(p_tags, '{}'),
    v_problem_url,
    v_my_approach
  )
  returning id into v_doubt_id;

  perform public._insert_validated_doubt_attachments(v_user_id, v_doubt_id, null, p_attachments);

  return v_doubt_id;
end;
$$;

-- 6c. create_answer: atomic answer/reply creation with depth check and 40 answers / 24h cap
create or replace function public.create_answer(
  p_doubt_id uuid,
  p_parent_id uuid default null,
  p_body text default '',
  p_attachments jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_daily_count integer;
  v_doubt public.doubts%rowtype;
  v_parent public.answers%rowtype;
  v_answer_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select count(*)::integer into v_daily_count
  from public.answers
  where author_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 40 then
    raise exception 'Daily limit reached: you can post up to 40 answers per 24 hours';
  end if;

  select * into v_doubt
  from public.doubts
  where id = p_doubt_id
  for update;

  if not found or v_doubt.is_deleted then
    raise exception 'Doubt not found or has been deleted';
  end if;

  if p_parent_id is not null then
    select * into v_parent
    from public.answers
    where id = p_parent_id;

    if not found or v_parent.is_deleted then
      raise exception 'Parent answer not found or has been deleted';
    end if;

    if v_parent.doubt_id <> p_doubt_id then
      raise exception 'Parent answer belongs to a different doubt';
    end if;

    if v_parent.parent_id is not null then
      raise exception 'Replies are limited to 2 levels deep';
    end if;
  end if;

  insert into public.answers (doubt_id, author_id, parent_id, body)
  values (
    p_doubt_id,
    v_user_id,
    p_parent_id,
    trim(coalesce(p_body, ''))
  )
  returning id into v_answer_id;

  perform public._insert_validated_doubt_attachments(v_user_id, null, v_answer_id, p_attachments);

  return v_answer_id;
end;
$$;

-- 6d. toggle_vote: +1 upvote toggle for doubts & answers, rejecting self-votes and deleted targets
create or replace function public.toggle_vote(
  p_target_type text,
  p_target_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_author_id uuid;
  v_is_deleted boolean;
  v_parent_deleted boolean;
  v_voted boolean;
  v_count bigint;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_target_type = 'doubt' then
    select author_id, is_deleted into v_author_id, v_is_deleted
    from public.doubts
    where id = p_target_id;

    if not found or v_is_deleted then
      raise exception 'Doubt not found or deleted';
    end if;

    if v_author_id = v_user_id then
      raise exception 'You cannot vote on your own doubt';
    end if;

    if exists (
      select 1 from public.doubt_votes
      where doubt_id = p_target_id and user_id = v_user_id
    ) then
      delete from public.doubt_votes
      where doubt_id = p_target_id and user_id = v_user_id;
      v_voted := false;
    else
      insert into public.doubt_votes (user_id, doubt_id, value)
      values (v_user_id, p_target_id, 1);
      v_voted := true;
    end if;

    select coalesce(sum(value), 0)::bigint into v_count
    from public.doubt_votes
    where doubt_id = p_target_id;

    return jsonb_build_object('voted', v_voted, 'vote_count', v_count);

  elsif p_target_type = 'answer' then
    select a.author_id, a.is_deleted, d.is_deleted
    into v_author_id, v_is_deleted, v_parent_deleted
    from public.answers a
    join public.doubts d on d.id = a.doubt_id
    where a.id = p_target_id;

    if not found or v_is_deleted or v_parent_deleted then
      raise exception 'Answer not found or deleted';
    end if;

    if v_author_id = v_user_id then
      raise exception 'You cannot vote on your own answer';
    end if;

    if exists (
      select 1 from public.answer_votes
      where answer_id = p_target_id and user_id = v_user_id
    ) then
      delete from public.answer_votes
      where answer_id = p_target_id and user_id = v_user_id;
      v_voted := false;
    else
      insert into public.answer_votes (user_id, answer_id, value)
      values (v_user_id, p_target_id, 1);
      v_voted := true;
    end if;

    select coalesce(sum(value), 0)::bigint into v_count
    from public.answer_votes
    where answer_id = p_target_id;

    return jsonb_build_object('voted', v_voted, 'vote_count', v_count);

  else
    raise exception 'Invalid vote target type';
  end if;
end;
$$;

-- 6e. accept_answer: doubt author accepts, swaps, or unaccepts (null) a non-deleted answer on their doubt
create or replace function public.accept_answer(
  p_doubt_id uuid,
  p_answer_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_doubt public.doubts%rowtype;
  v_answer public.answers%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_doubt
  from public.doubts
  where id = p_doubt_id
  for update;

  if not found or v_doubt.is_deleted then
    raise exception 'Doubt not found or deleted';
  end if;

  if v_doubt.author_id <> v_user_id then
    raise exception 'Only the doubt author can accept an answer';
  end if;

  if p_answer_id is not null then
    select * into v_answer
    from public.answers
    where id = p_answer_id;

    if not found or v_answer.is_deleted then
      raise exception 'Answer not found or deleted';
    end if;

    if v_answer.doubt_id <> p_doubt_id then
      raise exception 'Answer does not belong to this doubt';
    end if;
  end if;

  update public.doubts
  set accepted_answer_id = p_answer_id
  where id = p_doubt_id;
end;
$$;

-- 6f. soft_delete_doubt: overwrites title/body/tags in-place, deletes attachments rows, returns storage paths
create or replace function public.soft_delete_doubt(
  p_doubt_id uuid
)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_doubt public.doubts%rowtype;
  v_paths text[];
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_doubt
  from public.doubts
  where id = p_doubt_id
  for update;

  if not found then
    raise exception 'Doubt not found';
  end if;

  if v_doubt.author_id <> v_user_id then
    raise exception 'Only the author can delete this doubt';
  end if;

  if v_doubt.is_deleted then
    raise exception 'Doubt is already deleted';
  end if;

  select coalesce(array_agg(file_path), '{}') into v_paths
  from public.doubt_attachments
  where doubt_id = p_doubt_id;

  delete from public.doubt_attachments
  where doubt_id = p_doubt_id;

  update public.doubts
  set
    is_deleted = true,
    title = '[deleted]',
    body = '[deleted]',
    tags = '{}',
    subject_id = null,
    problem_url = null,
    my_approach = null,
    accepted_answer_id = null
  where id = p_doubt_id;

  return v_paths;
end;
$$;

-- 6g. soft_delete_answer: overwrites body in-place, deletes attachments rows, clears accepted_answer_id if needed
create or replace function public.soft_delete_answer(
  p_answer_id uuid
)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_answer public.answers%rowtype;
  v_paths text[];
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_answer
  from public.answers
  where id = p_answer_id
  for update;

  if not found then
    raise exception 'Answer not found';
  end if;

  if v_answer.author_id <> v_user_id then
    raise exception 'Only the author can delete this answer';
  end if;

  if v_answer.is_deleted then
    raise exception 'Answer is already deleted';
  end if;

  select coalesce(array_agg(file_path), '{}') into v_paths
  from public.doubt_attachments
  where answer_id = p_answer_id;

  delete from public.doubt_attachments
  where answer_id = p_answer_id;

  update public.answers
  set
    is_deleted = true,
    body = '[deleted]'
  where id = p_answer_id;

  update public.doubts
  set accepted_answer_id = null
  where id = v_answer.doubt_id
    and accepted_answer_id = p_answer_id;

  return v_paths;
end;
$$;

-- 6h. report_content: unified RPC for resource, doubt, and answer reports with 20/day cap
create or replace function public.report_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_reason text := trim(coalesce(p_reason, ''));
  v_daily_count integer;
  v_report_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_target_type not in ('resource', 'doubt', 'answer') then
    raise exception 'Invalid report target type';
  end if;

  if char_length(v_clean_reason) < 5 or char_length(v_clean_reason) > 500 then
    raise exception 'Report reason must be between 5 and 500 characters';
  end if;

  select count(*)::integer into v_daily_count
  from public.reports
  where reporter_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 20 then
    raise exception 'Daily limit reached: you can submit up to 20 reports per 24 hours';
  end if;

  if p_target_type = 'resource' then
    if not exists (select 1 from public.resources where id = p_target_id) then
      raise exception 'Resource not found';
    end if;
  elsif p_target_type = 'doubt' then
    if not exists (select 1 from public.doubts where id = p_target_id and is_deleted = false) then
      raise exception 'Doubt not found or deleted';
    end if;
  elsif p_target_type = 'answer' then
    if not exists (select 1 from public.answers where id = p_target_id and is_deleted = false) then
      raise exception 'Answer not found or deleted';
    end if;
  end if;

  insert into public.reports (target_type, target_id, reporter_id, reason)
  values (p_target_type, p_target_id, v_user_id, v_clean_reason)
  returning id into v_report_id;

  return v_report_id;
exception
  when unique_violation then
    raise exception 'You have already reported this content';
end;
$$;

-- 6i. get_for_you_feed: SECURITY INVOKER personalized ranking using only caller's own profile
-- Scoring weights (mirrored in docs/SPEC.md):
--   SKILL_OVERLAP_WEIGHT = 30.0 (capped at 3 overlaps = 90.0)
--   SUBJECT_RELEVANCE_WEIGHT = 25.0 (academic doubt matching caller's year & branch)
--   PLACEMENT_BOOST = 8.0 (when category = 'placement' and no filters active)
--   UNANSWERED_BOOST = 12.0 (when answer_count = 0)
--   VOTE_WEIGHT = 3.0, VOTE_CAP = 30.0
--   RECENCY_MAX_BOOST = 20.0, RECENCY_HALFLIFE_HOURS = 72.0
create or replace function public.get_for_you_feed(
  p_limit integer default 20,
  p_offset integer default 0,
  p_category text default null,
  p_subject_id uuid default null,
  p_tag text default null,
  p_search text default null
)
returns table (
  id uuid,
  author_id uuid,
  title text,
  body text,
  category text,
  subject_id uuid,
  tags text[],
  tags_text text,
  accepted_answer_id uuid,
  problem_url text,
  my_approach text,
  first_image_path text,
  is_deleted boolean,
  created_at timestamptz,
  updated_at timestamptz,
  last_activity_at timestamptz,
  author_name text,
  author_department text,
  author_year integer,
  author_avatar_url text,
  subject_name text,
  subject_year integer,
  subject_cycle text,
  answer_count bigint,
  vote_count bigint,
  attachment_count bigint,
  has_accepted boolean,
  my_vote boolean,
  has_my_answer boolean,
  match_reason text,
  relevance_score double precision
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_skills text[] := '{}';
  v_user_dept text := '';
  v_user_year integer := null;
  v_clean_tag text := lower(trim(coalesce(p_tag, '')));
  v_clean_search text := replace(
    replace(
      replace(trim(coalesce(p_search, '')), '\', '\\'),
      '%',
      '\%'
    ),
    '_',
    '\_'
  );
  v_no_filters boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Strictly read only the caller's own profile (never other users' skills or profile_private)
  select
    coalesce(p.skills, '{}'),
    coalesce(p.department, ''),
    p.year
  into v_user_skills, v_user_dept, v_user_year
  from public.profiles p
  where p.id = v_user_id;

  v_no_filters :=
    nullif(trim(coalesce(p_category, '')), '') is null
    and p_subject_id is null
    and v_clean_tag = ''
    and v_clean_search = '';

  return query
  select
    df.id,
    df.author_id,
    df.title,
    df.body,
    df.category,
    df.subject_id,
    df.tags,
    df.tags_text,
    df.accepted_answer_id,
    df.problem_url,
    df.my_approach,
    df.first_image_path,
    df.is_deleted,
    df.created_at,
    df.updated_at,
    df.last_activity_at,
    df.author_name,
    df.author_department,
    df.author_year,
    df.author_avatar_url,
    df.subject_name,
    df.subject_year,
    df.subject_cycle,
    df.answer_count,
    df.vote_count,
    df.attachment_count,
    df.has_accepted,
    df.my_vote,
    df.has_my_answer,
    case
      when sk_match.first_matched_skill is not null then 'Matches your skill: ' || sk_match.first_matched_skill
      when subj_match.is_subject_match then 'Your year''s subject'
      when df.category = 'placement' then 'Placement prep'
      when df.answer_count = 0 then 'Needs an answer'
      when df.vote_count >= 3 then 'Popular on campus'
      else null
    end as match_reason,
    (
      (least(sk_match.skill_overlap_count, 3) * 30.0)
      + (case when subj_match.is_subject_match then 25.0 else 0.0 end)
      + (case when v_no_filters and df.category = 'placement' then 8.0 else 0.0 end)
      + (case when df.answer_count = 0 then 12.0 else 0.0 end)
      + least(df.vote_count * 3.0, 30.0)
      + (
        20.0 / (
          1.0 + greatest(extract(epoch from (now() - df.last_activity_at)) / 3600.0, 0.0) / 72.0
        )
      )
    )::double precision as relevance_score
  from public.doubts_feed df
  cross join lateral (
    select
      count(*)::integer as skill_overlap_count,
      (array_agg(s.orig_skill order by s.ord))[1] as first_matched_skill
    from (
      select trim(sk) as orig_skill, lower(trim(sk)) as norm_skill, ord
      from unnest(v_user_skills) with ordinality as u(sk, ord)
      where char_length(trim(sk)) > 0
    ) s
    where exists (
      select 1
      from unnest(df.tags) as dt(t)
      where lower(trim(dt.t)) = s.norm_skill
    )
  ) sk_match
  cross join lateral (
    select (
      df.category = 'academic'
      and df.subject_id is not null
      and v_user_year is not null
      and exists (
        select 1
        from public.subjects sub
        where sub.id = df.subject_id
          and sub.year = v_user_year
          and (
            coalesce(array_length(sub.branches, 1), 0) = 0
            or (v_user_dept <> '' and v_user_dept = any(sub.branches))
          )
      )
    ) as is_subject_match
  ) subj_match
  where df.is_deleted = false
    and df.author_id <> v_user_id
    and (nullif(trim(coalesce(p_category, '')), '') is null or df.category = p_category)
    and (p_subject_id is null or df.subject_id = p_subject_id)
    and (v_clean_tag = '' or df.tags @> array[v_clean_tag])
    and (
      v_clean_search = ''
      or df.title ilike '%' || v_clean_search || '%' escape '\'
      or df.body ilike '%' || v_clean_search || '%' escape '\'
      or df.tags_text ilike '%' || v_clean_search || '%' escape '\'
    )
  order by relevance_score desc, df.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- 6j. find_similar_doubts: SECURITY INVOKER pg_trgm title + tag overlap lookup (non-deleted only)
create or replace function public.find_similar_doubts(
  p_title text,
  p_category text default null,
  p_tags text[] default '{}',
  p_exclude_id uuid default null,
  p_limit integer default 5
)
returns table (
  id uuid,
  title text,
  category text,
  answer_count bigint,
  has_accepted boolean,
  vote_count bigint,
  created_at timestamptz,
  similarity_score double precision
)
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_title text := trim(coalesce(p_title, ''));
  v_clean_tags text[] := coalesce(p_tags, '{}');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_clean_title) < 8 then
    return;
  end if;

  return query
  select
    d.id,
    d.title,
    d.category,
    (
      select count(*)::bigint
      from public.answers a
      where a.doubt_id = d.id and a.is_deleted = false
    ) as answer_count,
    (d.accepted_answer_id is not null) as has_accepted,
    (
      select coalesce(sum(v.value), 0)::bigint
      from public.doubt_votes v
      where v.doubt_id = d.id
    ) as vote_count,
    d.created_at,
    (
      extensions.similarity(lower(d.title), lower(v_clean_title))::double precision
      + (case when p_category is not null and d.category = p_category then 0.05 else 0.0 end)
      + (
        0.12 * least(
          coalesce((
            select count(*)
            from unnest(d.tags) as dt(t)
            where lower(trim(dt.t)) = any(
              select lower(trim(pt)) from unnest(v_clean_tags) as pt
            )
          ), 0),
          3
        )
      )
    )::double precision as similarity_score
  from public.doubts d
  where d.is_deleted = false
    and (p_exclude_id is null or d.id <> p_exclude_id)
    and extensions.similarity(lower(d.title), lower(v_clean_title)) >= 0.18
  order by similarity_score desc, vote_count desc, d.id
  limit least(greatest(coalesce(p_limit, 5), 1), 10);
end;
$$;

-- Restrict RPC execution strictly to authenticated users
revoke all on function public.create_doubt(text, text, text, uuid, text[], jsonb, text, text) from public, anon;
revoke all on function public.create_answer(uuid, uuid, text, jsonb) from public, anon;
revoke all on function public.toggle_vote(text, uuid) from public, anon;
revoke all on function public.accept_answer(uuid, uuid) from public, anon;
revoke all on function public.soft_delete_doubt(uuid) from public, anon;
revoke all on function public.soft_delete_answer(uuid) from public, anon;
revoke all on function public.report_content(text, uuid, text) from public, anon;
revoke all on function public.get_for_you_feed(integer, integer, text, uuid, text, text) from public, anon;
revoke all on function public.find_similar_doubts(text, text, text[], uuid, integer) from public, anon;

grant execute on function public.create_doubt(text, text, text, uuid, text[], jsonb, text, text) to authenticated;
grant execute on function public.create_answer(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.toggle_vote(text, uuid) to authenticated;
grant execute on function public.accept_answer(uuid, uuid) to authenticated;
grant execute on function public.soft_delete_doubt(uuid) to authenticated;
grant execute on function public.soft_delete_answer(uuid) to authenticated;
grant execute on function public.report_content(text, uuid, text) to authenticated;
grant execute on function public.get_for_you_feed(integer, integer, text, uuid, text, text) to authenticated;
grant execute on function public.find_similar_doubts(text, text, text[], uuid, integer) to authenticated;

-- ============================================================================
-- 7. Realtime Publication
-- ============================================================================
alter publication supabase_realtime add table public.answers;
alter publication supabase_realtime add table public.doubt_votes;
alter publication supabase_realtime add table public.answer_votes;

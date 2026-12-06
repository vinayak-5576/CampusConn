-- 0007_teammates.sql
-- Phase 2: Privacy fix (profile_private) + Project Teammate Finder schema, RLS, views, RPCs, and GRANTs.

-- ============================================================================
-- 1. Step 0 Privacy Fix: Move email & phone out of public.profiles into public.profile_private
-- ============================================================================
create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null,
  phone text null,
  updated_at timestamptz not null default now()
);

create or replace function public.set_profile_private_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profile_private_updated_at
  before update on public.profile_private
  for each row execute function public.set_profile_private_updated_at();

alter table public.profile_private enable row level security;

-- Policy: Only the profile owner can read their private email and phone number.
create policy "profile_private selectable by owner"
  on public.profile_private for select to authenticated
  using (user_id = auth.uid());

-- Policy: Only the profile owner can insert their private row.
create policy "profile_private insertable by owner"
  on public.profile_private for insert to authenticated
  with check (user_id = auth.uid());

-- Policy: Only the profile owner can update their private row.
create policy "profile_private updatable by owner"
  on public.profile_private for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on table public.profile_private to authenticated;
grant all on table public.profile_private to service_role;

-- Atomic migration of existing email & phone data with row-count assertion before dropping columns
insert into public.profile_private (user_id, email, phone)
select id, email, phone from public.profiles
on conflict (user_id) do update
  set email = excluded.email,
      phone = coalesce(excluded.phone, public.profile_private.phone);

do $$
declare
  v_profiles_count bigint;
  v_private_count bigint;
begin
  select count(*) into v_profiles_count from public.profiles;
  select count(*) into v_private_count from public.profile_private;
  if v_profiles_count <> v_private_count then
    raise exception 'Profile privacy migration aborted: count mismatch (profiles=%, profile_private=%)',
      v_profiles_count, v_private_count;
  end if;
end $$;

alter table public.profiles
  drop column email,
  drop column phone,
  add column if not exists looking_for_team boolean not null default false;

-- Update handle_new_user() so new signups populate profiles (public) and profile_private (email)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );

  insert into public.profile_private (user_id, email)
  values (new.id, new.email);

  return new;
end;
$$;

-- ============================================================================
-- 2. Student Portfolio Projects (public.projects)
-- ============================================================================
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  description text null check (description is null or char_length(description) <= 1500),
  tech text[] not null default '{}',
  repo_url text null check (repo_url is null or repo_url ~ '^https?://'),
  live_url text null check (live_url is null or live_url ~ '^https?://'),
  created_at timestamptz not null default now()
);

create index projects_owner_created_idx
  on public.projects (owner_id, created_at desc);

alter table public.projects enable row level security;

-- Policy: Authenticated RVCE peers can view student portfolio projects.
create policy "projects readable by authenticated"
  on public.projects for select to authenticated
  using (true);

-- Policy: Students can add projects only as themselves.
create policy "projects insertable by owner"
  on public.projects for insert to authenticated
  with check (owner_id = auth.uid());

-- Policy: Students can edit only their own projects.
create policy "projects updatable by owner"
  on public.projects for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Policy: Students can delete only their own projects.
create policy "projects deletable by owner"
  on public.projects for delete to authenticated
  using (owner_id = auth.uid());

grant select, insert, update, delete on table public.projects to authenticated;
grant all on table public.projects to service_role;

-- ============================================================================
-- 3. Teams, Team Members, and Team Requests
-- ============================================================================
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  description text null check (description is null or char_length(description) <= 1500),
  needed_skills text[] not null default '{}',
  looking boolean not null default true,
  max_size int not null default 4 check (max_size between 2 and 8),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index teams_looking_created_idx
  on public.teams (looking, created_at desc);

create index teams_needed_skills_gin_idx
  on public.teams using gin (needed_skills);

alter table public.teams enable row level security;

-- Policy: Any authenticated RVCE student can browse teams.
create policy "teams readable by authenticated"
  on public.teams for select to authenticated
  using (true);

-- Policy: Only the team owner can update team details (column-level GRANT excludes owner_id).
create policy "teams updatable by owner"
  on public.teams for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Policy: Only the team owner can delete their team.
create policy "teams deletable by owner"
  on public.teams for delete to authenticated
  using (owner_id = auth.uid());

-- Column-level UPDATE grant: owner_id can only change via transfer_ownership RPC; INSERT via create_team RPC.
grant select, delete on table public.teams to authenticated;
grant update (name, description, needed_skills, looking, max_size) on table public.teams to authenticated;
grant all on table public.teams to service_role;

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (char_length(trim(role)) between 1 and 50),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create index team_members_user_idx
  on public.team_members (user_id, joined_at desc);

alter table public.team_members enable row level security;

-- Policy: Any authenticated student can see team rosters.
-- No client INSERT, UPDATE, or DELETE policies; membership & role changes occur strictly through RPCs.
create policy "team_members readable by authenticated"
  on public.team_members for select to authenticated
  using (true);

grant select on table public.team_members to authenticated;
grant all on table public.team_members to service_role;

create table public.team_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('invite', 'request')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  message text null check (message is null or char_length(message) <= 500),
  created_at timestamptz not null default now(),
  responded_at timestamptz null
);

-- Enforce at most one active pending request/invite per (team_id, user_id)
create unique index team_requests_one_pending_idx
  on public.team_requests (team_id, user_id)
  where (status = 'pending');

create index team_requests_user_status_idx
  on public.team_requests (user_id, status, created_at desc);

create index team_requests_team_status_idx
  on public.team_requests (team_id, status, created_at desc);

-- Trigger backstop: prevent a team owner from having a request/invite on their own team
create or replace function public.enforce_not_own_team_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.teams t
    where t.id = new.team_id and t.owner_id = new.user_id
  ) then
    raise exception 'Team owner cannot request or be invited to their own team';
  end if;
  return new;
end;
$$;

create trigger trg_team_requests_not_own_team
  before insert on public.team_requests
  for each row execute function public.enforce_not_own_team_request();

-- Trigger: prevent shrinking max_size below the current member count
create or replace function public.enforce_team_max_size_floor()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_member_count int;
begin
  select count(*)::int into v_member_count
  from public.team_members
  where team_id = new.id;

  if new.max_size < v_member_count then
    raise exception 'max_size (%) cannot be less than current member count (%)', new.max_size, v_member_count;
  end if;
  return new;
end;
$$;

create trigger trg_teams_max_size_floor
  before update of max_size on public.teams
  for each row execute function public.enforce_team_max_size_floor();

-- Trigger: when a team is deleted, mark all pending requests as cancelled before cascade cleanup
create or replace function public.cancel_pending_requests_on_team_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.team_requests
  set status = 'cancelled',
      responded_at = now()
  where team_id = old.id
    and status = 'pending';
  return old;
end;
$$;

create trigger trg_teams_cancel_pending_on_delete
  before delete on public.teams
  for each row execute function public.cancel_pending_requests_on_team_delete();

alter table public.team_requests enable row level security;

-- Policy: Requests and invites are visible only to the student involved and the team owner.
-- No client INSERT, UPDATE, or DELETE grants/policies; all writes go through SECURITY DEFINER RPCs.
create policy "team_requests visible to student or team owner"
  on public.team_requests for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.teams t
      where t.id = team_id and t.owner_id = auth.uid()
    )
  );

grant select on table public.team_requests to authenticated;
grant all on table public.team_requests to service_role;

-- ============================================================================
-- 4. Directory Views (security_invoker, paginated queries, zero private fields)
-- ============================================================================
create or replace view public.teams_directory
with (security_invoker = true) as
select
  t.id,
  t.name,
  t.description,
  t.needed_skills,
  lower(array_to_string(t.needed_skills, ' ')) as skills_search,
  t.looking,
  t.max_size,
  t.owner_id,
  t.created_at,
  p.full_name as owner_name,
  p.usn as owner_usn,
  p.department as owner_department,
  p.year as owner_year,
  p.avatar_url as owner_avatar_url,
  (select count(*) from public.team_members tm where tm.team_id = t.id)::bigint as member_count
from public.teams t
join public.profiles p on p.id = t.owner_id;

create or replace view public.students_directory
with (security_invoker = true) as
select
  p.id,
  p.full_name,
  p.usn,
  p.department,
  p.year,
  p.bio,
  p.skills,
  lower(array_to_string(coalesce(p.skills, '{}'), ' ')) as skills_search,
  p.avatar_url,
  p.looking_for_team,
  p.created_at
from public.profiles p
where p.onboarded = true
  and p.looking_for_team = true;

grant select on table public.teams_directory to authenticated;
grant select on table public.students_directory to authenticated;
grant all on table public.teams_directory to service_role;
grant all on table public.students_directory to service_role;

-- ============================================================================
-- 5. Atomic SECURITY DEFINER RPCs
-- ============================================================================

-- 5a. create_team: inserts team + owner member atomically
create or replace function public.create_team(
  p_name text,
  p_description text default null,
  p_needed_skills text[] default '{}',
  p_looking boolean default true,
  p_max_size int default 4
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_max_size is null or p_max_size < 2 or p_max_size > 8 then
    raise exception 'Team max_size must be between 2 and 8';
  end if;

  insert into public.teams (name, description, needed_skills, looking, max_size, owner_id)
  values (
    trim(p_name),
    nullif(trim(coalesce(p_description, '')), ''),
    coalesce(p_needed_skills, '{}'),
    coalesce(p_looking, true),
    p_max_size,
    v_user_id
  )
  returning id into v_team_id;

  insert into public.team_members (team_id, user_id, role)
  values (v_team_id, v_user_id, 'owner');

  return v_team_id;
end;
$$;

-- 5b. send_team_request: student requests to join an open team
create or replace function public.send_team_request(
  p_team_id uuid,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams%rowtype;
  v_member_count int;
  v_request_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_team
  from public.teams
  where id = p_team_id
  for share;

  if not found then
    raise exception 'Team not found';
  end if;

  if v_team.owner_id = v_user_id then
    raise exception 'You cannot send a join request to your own team';
  end if;

  if not v_team.looking then
    raise exception 'This team is not currently looking for new members';
  end if;

  if exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = v_user_id
  ) then
    raise exception 'You are already a member of this team';
  end if;

  select count(*)::int into v_member_count
  from public.team_members
  where team_id = p_team_id;

  if v_member_count >= v_team.max_size then
    raise exception 'This team is already full';
  end if;

  if exists (
    select 1 from public.team_requests
    where team_id = p_team_id and user_id = v_user_id and status = 'pending'
  ) then
    raise exception 'A pending request or invite already exists for this team';
  end if;

  insert into public.team_requests (team_id, user_id, kind, status, message)
  values (
    p_team_id,
    v_user_id,
    'request',
    'pending',
    nullif(trim(coalesce(p_message, '')), '')
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

-- 5c. send_team_invite: team owner invites a student
create or replace function public.send_team_invite(
  p_team_id uuid,
  p_student_id uuid,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams%rowtype;
  v_member_count int;
  v_request_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_team
  from public.teams
  where id = p_team_id
  for share;

  if not found then
    raise exception 'Team not found';
  end if;

  if v_team.owner_id <> v_user_id then
    raise exception 'Only the team owner can invite students';
  end if;

  if p_student_id is null or p_student_id = v_user_id then
    raise exception 'You cannot invite yourself to your own team';
  end if;

  if not exists (select 1 from public.profiles where id = p_student_id and onboarded = true) then
    raise exception 'Target student profile not found';
  end if;

  if not v_team.looking then
    raise exception 'Enable "Looking for members" on your team before sending invites';
  end if;

  if exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = p_student_id
  ) then
    raise exception 'Student is already a member of this team';
  end if;

  select count(*)::int into v_member_count
  from public.team_members
  where team_id = p_team_id;

  if v_member_count >= v_team.max_size then
    raise exception 'This team is already full';
  end if;

  if exists (
    select 1 from public.team_requests
    where team_id = p_team_id and user_id = p_student_id and status = 'pending'
  ) then
    raise exception 'A pending request or invite already exists for this student';
  end if;

  insert into public.team_requests (team_id, user_id, kind, status, message)
  values (
    p_team_id,
    p_student_id,
    'invite',
    'pending',
    nullif(trim(coalesce(p_message, '')), '')
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

-- 5d. respond_to_request: receiving side accepts or declines; atomic capacity check + auto-cancel when full
create or replace function public.respond_to_request(
  p_request_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_req public.team_requests%rowtype;
  v_team public.teams%rowtype;
  v_member_count int;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_action not in ('accept', 'decline') then
    raise exception 'Invalid action: must be accept or decline';
  end if;

  select * into v_req
  from public.team_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found';
  end if;

  select * into v_team
  from public.teams
  where id = v_req.team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'This request has already been %', v_req.status;
  end if;

  -- Only the receiving side can accept or decline
  if v_req.kind = 'request' and v_team.owner_id <> v_user_id then
    raise exception 'Only the team owner can respond to join requests';
  end if;

  if v_req.kind = 'invite' and v_req.user_id <> v_user_id then
    raise exception 'Only the invited student can respond to this invite';
  end if;

  if p_action = 'decline' then
    update public.team_requests
    set status = 'declined',
        responded_at = now()
    where id = p_request_id;
    return;
  end if;

  -- Accept path
  if exists (
    select 1 from public.team_members
    where team_id = v_req.team_id and user_id = v_req.user_id
  ) then
    raise exception 'Student is already a member of this team';
  end if;

  select count(*)::int into v_member_count
  from public.team_members
  where team_id = v_req.team_id;

  if v_member_count >= v_team.max_size then
    raise exception 'Team is already full (% / % members)', v_member_count, v_team.max_size;
  end if;

  insert into public.team_members (team_id, user_id, role)
  values (v_req.team_id, v_req.user_id, 'member');

  update public.team_requests
  set status = 'accepted',
      responded_at = now()
  where id = p_request_id;

  v_member_count := v_member_count + 1;

  if v_member_count >= v_team.max_size then
    update public.teams
    set looking = false
    where id = v_team.id;

    update public.team_requests
    set status = 'cancelled',
        responded_at = now()
    where team_id = v_team.id
      and status = 'pending'
      and id <> p_request_id;
  end if;
end;
$$;

-- 5e. cancel_request: sender cancels a pending request or invite
create or replace function public.cancel_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_req public.team_requests%rowtype;
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_req
  from public.team_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Only pending requests can be cancelled';
  end if;

  select owner_id into v_owner_id
  from public.teams
  where id = v_req.team_id;

  if v_req.kind = 'request' and v_req.user_id <> v_user_id then
    raise exception 'Only the requester can cancel this join request';
  end if;

  if v_req.kind = 'invite' and v_owner_id <> v_user_id then
    raise exception 'Only the team owner can cancel this invite';
  end if;

  update public.team_requests
  set status = 'cancelled',
      responded_at = now()
  where id = p_request_id;
end;
$$;

-- 5f. leave_team: member leaves, or sole owner deletes solo team; owner with other members must transfer first
create or replace function public.leave_team(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams%rowtype;
  v_other_members int;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_team
  from public.teams
  where id = p_team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  if not exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = v_user_id
  ) then
    raise exception 'You are not a member of this team';
  end if;

  if v_team.owner_id = v_user_id then
    select count(*)::int into v_other_members
    from public.team_members
    where team_id = p_team_id and user_id <> v_user_id;

    if v_other_members > 0 then
      raise exception 'Transfer team ownership to another member before leaving';
    end if;

    -- Solo owner leaving deletes the team (trigger cancels pending requests)
    delete from public.teams where id = p_team_id;
    return;
  end if;

  delete from public.team_members
  where team_id = p_team_id and user_id = v_user_id;
end;
$$;

-- 5g. remove_member: owner removes a non-owner member
create or replace function public.remove_member(
  p_team_id uuid,
  p_member_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select owner_id into v_owner_id
  from public.teams
  where id = p_team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  if v_owner_id <> v_user_id then
    raise exception 'Only the team owner can remove members';
  end if;

  if p_member_id = v_user_id then
    raise exception 'Use leave_team or transfer_ownership instead of removing yourself';
  end if;

  delete from public.team_members
  where team_id = p_team_id and user_id = p_member_id;

  if not found then
    raise exception 'Member not found in this team';
  end if;
end;
$$;

-- 5h. transfer_ownership: owner transfers team ownership and updates roles atomically
create or replace function public.transfer_ownership(
  p_team_id uuid,
  p_new_owner_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_team
  from public.teams
  where id = p_team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  if v_team.owner_id <> v_user_id then
    raise exception 'Only the current owner can transfer ownership';
  end if;

  if p_new_owner_id is null or p_new_owner_id = v_user_id then
    raise exception 'Choose another team member as the new owner';
  end if;

  if not exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = p_new_owner_id
  ) then
    raise exception 'New owner must already be a member of the team';
  end if;

  update public.teams
  set owner_id = p_new_owner_id
  where id = p_team_id;

  update public.team_members
  set role = 'member'
  where team_id = p_team_id and user_id = v_user_id;

  update public.team_members
  set role = 'owner'
  where team_id = p_team_id and user_id = p_new_owner_id;
end;
$$;

-- Restrict RPC execution strictly to authenticated users
revoke all on function public.create_team(text, text, text[], boolean, int) from public, anon;
revoke all on function public.send_team_request(uuid, text) from public, anon;
revoke all on function public.send_team_invite(uuid, uuid, text) from public, anon;
revoke all on function public.respond_to_request(uuid, text) from public, anon;
revoke all on function public.cancel_request(uuid) from public, anon;
revoke all on function public.leave_team(uuid) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.transfer_ownership(uuid, uuid) from public, anon;

grant execute on function public.create_team(text, text, text[], boolean, int) to authenticated;
grant execute on function public.send_team_request(uuid, text) to authenticated;
grant execute on function public.send_team_invite(uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_request(uuid, text) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
grant execute on function public.leave_team(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;

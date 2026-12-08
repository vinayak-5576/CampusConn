-- 0020_marketplace.sql
-- Phase 4: Peer-to-Peer Campus Marketplace (Classifieds + Wanted Board).
-- No payments; informational pricing only. Strict column-level GRANTs,
-- RPC-only writes/reveals, profile_private isolation, lazy expiry, renewals,
-- magic-byte-verified market-images bucket, rate limits, and extended report_content.

-- ============================================================================
-- 1. Tables: listings, wanted_posts, offers, contact_reveals
-- ============================================================================
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  category text not null check (
    category in ('books', 'electronics', 'lab-equipment', 'stationery', 'sports', 'clothing', 'other')
  ),
  kind text not null check (kind in ('sell', 'rent', 'free')),
  selling_price numeric(10, 2) null check (
    selling_price is null or (selling_price >= 0 and selling_price <= 1000000)
  ),
  cost_price numeric(10, 2) null check (
    cost_price is null or (cost_price >= 0 and cost_price <= 1000000)
  ),
  rent_price numeric(10, 2) null check (
    rent_price is null or (rent_price >= 0 and rent_price <= 1000000)
  ),
  reason text null check (reason is null or char_length(trim(reason)) <= 300),
  condition text not null check (condition in ('new', 'good', 'fair', 'worn')),
  pickup_location text not null check (char_length(trim(pickup_location)) between 2 and 150),
  images text[] not null default '{}' check (coalesce(array_length(images, 1), 0) <= 3),
  contact_methods text[] not null check (
    coalesce(array_length(contact_methods, 1), 0) >= 1
    and contact_methods <@ array['phone', 'email']::text[]
  ),
  status text not null default 'active' check (status in ('active', 'sold', 'closed', 'expired')),
  renewal_count integer not null default 0 check (renewal_count between 0 and 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint listings_free_price_check check (
    kind <> 'free' or (selling_price is null and rent_price is null)
  ),
  constraint listings_sell_price_check check (
    kind <> 'sell' or selling_price is not null
  )
);

create index listings_browse_status_idx
  on public.listings (status, expires_at, created_at desc);

create index listings_owner_created_idx
  on public.listings (owner_id, created_at desc);

create index listings_category_kind_idx
  on public.listings (category, kind);

create index listings_title_trgm_idx
  on public.listings using gin (title extensions.gin_trgm_ops);

create table public.wanted_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null check (char_length(trim(description)) between 1 and 1000),
  reason text null check (reason is null or char_length(trim(reason)) <= 300),
  category text not null check (
    category in ('books', 'electronics', 'lab-equipment', 'stationery', 'sports', 'clothing', 'other')
  ),
  needed_by date not null,
  urgent boolean not null default false,
  accepts text[] not null check (
    coalesce(array_length(accepts, 1), 0) >= 1
    and accepts <@ array['free', 'rent', 'buy']::text[]
  ),
  budget numeric(10, 2) null check (
    budget is null or (budget >= 0 and budget <= 1000000)
  ),
  contact_methods text[] not null check (
    coalesce(array_length(contact_methods, 1), 0) >= 1
    and contact_methods <@ array['phone', 'email']::text[]
  ),
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index wanted_posts_browse_status_idx
  on public.wanted_posts (status, expires_at, urgent desc, created_at desc);

create index wanted_posts_owner_created_idx
  on public.wanted_posts (owner_id, created_at desc);

create index wanted_posts_category_idx
  on public.wanted_posts (category);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  wanted_id uuid not null references public.wanted_posts(id) on delete cascade,
  responder_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  offer_type text not null check (offer_type in ('free', 'rent', 'sell')),
  price numeric(10, 2) null check (
    price is null or (price >= 0 and price <= 1000000)
  ),
  message text null check (message is null or char_length(trim(message)) <= 500),
  contact_methods text[] not null check (
    coalesce(array_length(contact_methods, 1), 0) >= 1
    and contact_methods <@ array['phone', 'email']::text[]
  ),
  status text not null default 'active' check (status in ('active', 'withdrawn')),
  created_at timestamptz not null default now(),
  constraint offers_free_price_check check (
    offer_type <> 'free' or price is null
  )
);

-- At most one active offer per (wanted_id, responder_id); withdrawn rows stay for 24h rate limit audit
create unique index offers_one_active_per_responder_idx
  on public.offers (wanted_id, responder_id)
  where (status = 'active');

create index offers_wanted_created_idx
  on public.offers (wanted_id, status, created_at desc);

create index offers_responder_created_idx
  on public.offers (responder_id, created_at desc);

create table public.contact_reveals (
  id uuid primary key default gen_random_uuid(),
  viewer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint contact_reveals_unique_viewer_listing unique (viewer_id, listing_id)
);

create index contact_reveals_listing_created_idx
  on public.contact_reveals (listing_id, created_at desc);

create index contact_reveals_viewer_created_idx
  on public.contact_reveals (viewer_id, created_at desc);

-- Extend public.reports target_type CHECK to support 'listing', 'wanted', and 'offer'
alter table public.reports
  drop constraint if exists reports_target_type_check;

alter table public.reports
  add constraint reports_target_type_check
  check (target_type in ('resource', 'doubt', 'answer', 'listing', 'wanted', 'offer', 'profile'));

-- ============================================================================
-- 2. Triggers: timestamps, image path/count checks, protected columns
-- ============================================================================
create or replace function public.set_marketplace_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_listings_updated_at
  before update on public.listings
  for each row execute function public.set_marketplace_updated_at();

create trigger trg_wanted_posts_updated_at
  before update on public.wanted_posts
  for each row execute function public.set_marketplace_updated_at();

-- Enforce <= 3 images and strict `{owner_id}/{filename}.{png|jpg|jpeg|webp}` paths on INSERT & UPDATE
create or replace function public.enforce_listing_images()
returns trigger
language plpgsql
as $$
declare
  v_path text;
  v_ext text;
begin
  if new.images is null then
    new.images := '{}';
    return new;
  end if;

  if coalesce(array_length(new.images, 1), 0) > 3 then
    raise exception 'Maximum 3 images allowed per listing';
  end if;

  foreach v_path in array new.images loop
    if v_path is null
      or trim(v_path) = ''
      or position('..' in v_path) > 0
      or not (v_path like (new.owner_id::text || '/%'))
    then
      raise exception 'Invalid listing image storage path for owner';
    end if;

    v_ext := lower(regexp_replace(v_path, '^.*\.', ''));
    if v_ext not in ('png', 'jpg', 'jpeg', 'webp') then
      raise exception 'Listing images must be png, jpg, jpeg, or webp';
    end if;
  end loop;

  return new;
end;
$$;

create trigger trg_listings_enforce_images
  before insert or update of images on public.listings
  for each row execute function public.enforce_listing_images();

-- Protect server-managed listing columns from direct authenticated/anon writes
create or replace function public.guard_listing_protected_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.owner_id is distinct from old.owner_id
      or new.status is distinct from old.status
      or new.created_at is distinct from old.created_at
      or new.expires_at is distinct from old.expires_at
      or new.renewal_count is distinct from old.renewal_count
    then
      raise exception 'Protected listing columns can only be modified by server RPCs';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_listings_guard_protected_columns
  before update on public.listings
  for each row execute function public.guard_listing_protected_columns();

-- Protect server-managed wanted_post columns from direct authenticated/anon writes
create or replace function public.guard_wanted_protected_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.owner_id is distinct from old.owner_id
      or new.status is distinct from old.status
      or new.created_at is distinct from old.created_at
      or new.expires_at is distinct from old.expires_at
    then
      raise exception 'Protected wanted post columns can only be modified by server RPCs';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_wanted_posts_guard_protected_columns
  before update on public.wanted_posts
  for each row execute function public.guard_wanted_protected_columns();

-- ============================================================================
-- 3. RLS Policies & Explicit Least-Privilege GRANTs (Zero client INSERT/DELETE)
-- ============================================================================
alter table public.listings enable row level security;
alter table public.wanted_posts enable row level security;
alter table public.offers enable row level security;
alter table public.contact_reveals enable row level security;

-- Policy: Authenticated RVCE students can browse all listings (no private contact stored here).
-- No client INSERT/DELETE; creation, status changes, and renewals go strictly via RPCs.
create policy "listings readable by authenticated"
  on public.listings for select to authenticated
  using (true);

-- Policy: Only the owner of an active, unexpired listing can edit editable fields.
create policy "listings updatable by owner"
  on public.listings for update to authenticated
  using (owner_id = auth.uid() and status = 'active' and expires_at >= now())
  with check (owner_id = auth.uid() and status = 'active' and expires_at >= now());

-- Policy: Authenticated RVCE students can browse all wanted posts (no private contact stored here).
create policy "wanted_posts readable by authenticated"
  on public.wanted_posts for select to authenticated
  using (true);

-- Policy: Only the owner of an open, unexpired wanted post can edit editable fields.
create policy "wanted_posts updatable by owner"
  on public.wanted_posts for update to authenticated
  using (owner_id = auth.uid() and status = 'open' and expires_at >= now())
  with check (owner_id = auth.uid() and status = 'open' and expires_at >= now());

-- Policy: Only the responder or the wanted post owner can view offer rows.
-- Actual phone/email values are still only revealed via get_offers_for_wanted RPC.
create policy "offers readable by responder or post owner"
  on public.offers for select to authenticated
  using (
    responder_id = auth.uid()
    or exists (
      select 1 from public.wanted_posts w
      where w.id = offers.wanted_id and w.owner_id = auth.uid()
    )
  );

-- Policy: Only the viewer or the listing owner can see reveal log rows.
create policy "contact_reveals readable by viewer or listing owner"
  on public.contact_reveals for select to authenticated
  using (
    viewer_id = auth.uid()
    or exists (
      select 1 from public.listings l
      where l.id = contact_reveals.listing_id and l.owner_id = auth.uid()
    )
  );

grant select on table public.listings to authenticated;
grant update (
  title,
  description,
  category,
  kind,
  selling_price,
  cost_price,
  rent_price,
  reason,
  condition,
  pickup_location,
  images,
  contact_methods
) on table public.listings to authenticated;
grant all on table public.listings to service_role;

grant select on table public.wanted_posts to authenticated;
grant update (
  title,
  description,
  reason,
  category,
  needed_by,
  urgent,
  accepts,
  budget,
  contact_methods
) on table public.wanted_posts to authenticated;
grant all on table public.wanted_posts to service_role;

grant select on table public.offers to authenticated;
grant all on table public.offers to service_role;

grant select on table public.contact_reveals to authenticated;
grant all on table public.contact_reveals to service_role;

-- ============================================================================
-- 4. Security-Invoker Views (zero email/phone exposed)
-- ============================================================================
create or replace view public.listings_browse
with (security_invoker = true) as
select
  l.id,
  l.owner_id,
  l.title,
  l.description,
  l.category,
  l.kind,
  l.selling_price,
  l.cost_price,
  l.rent_price,
  l.reason,
  l.condition,
  l.pickup_location,
  l.images,
  l.contact_methods,
  case
    when l.status = 'active' and l.expires_at < now() then 'expired'
    else l.status
  end as status,
  l.renewal_count,
  l.created_at,
  l.updated_at,
  l.expires_at,
  p.full_name as owner_name,
  p.department as owner_department,
  p.year as owner_year,
  p.avatar_url as owner_avatar_url,
  case
    when l.owner_id = auth.uid() then (
      select count(*)::bigint
      from public.contact_reveals cr
      where cr.listing_id = l.id
    )
    else 0::bigint
  end as reveal_count,
  exists (
    select 1 from public.contact_reveals cr
    where cr.listing_id = l.id and cr.viewer_id = auth.uid()
  ) as has_revealed
from public.listings l
join public.profiles p on p.id = l.owner_id;

create or replace view public.wanted_browse
with (security_invoker = true) as
select
  w.id,
  w.owner_id,
  w.title,
  w.description,
  w.reason,
  w.category,
  w.needed_by,
  w.urgent,
  w.accepts,
  w.budget,
  w.contact_methods,
  case
    when w.status = 'open' and w.expires_at < now() then 'expired'
    else w.status
  end as status,
  w.created_at,
  w.updated_at,
  w.expires_at,
  p.full_name as owner_name,
  p.department as owner_department,
  p.year as owner_year,
  p.avatar_url as owner_avatar_url,
  (
    select count(*)::bigint
    from public.offers o
    where o.wanted_id = w.id and o.status = 'active'
  ) as offer_count,
  exists (
    select 1 from public.offers o
    where o.wanted_id = w.id
      and o.responder_id = auth.uid()
      and o.status = 'active'
  ) as has_my_offer
from public.wanted_posts w
join public.profiles p on p.id = w.owner_id;

create or replace view public.listing_reveals_view
with (security_invoker = true) as
select
  cr.id,
  cr.listing_id,
  cr.viewer_id,
  cr.created_at,
  p.full_name as viewer_name,
  p.department as viewer_department,
  p.year as viewer_year
from public.contact_reveals cr
join public.listings l on l.id = cr.listing_id
join public.profiles p on p.id = cr.viewer_id
where l.owner_id = auth.uid();

grant select on table public.listings_browse to authenticated;
grant select on table public.wanted_browse to authenticated;
grant select on table public.listing_reveals_view to authenticated;
grant all on table public.listings_browse to service_role;
grant all on table public.wanted_browse to service_role;
grant all on table public.listing_reveals_view to service_role;

-- ============================================================================
-- 5. Storage Bucket `market-images` (private, <= 5 MB, png/jpeg/webp)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'market-images',
  'market-images',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy: Authenticated students can read listing images via signed URLs.
create policy "market-images authenticated read"
  on storage.objects for select to authenticated
  using (bucket_id = 'market-images');

-- Policy: Students can upload images only into their own `{user_id}/` folder.
create policy "market-images owner upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'market-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) in ('png', 'jpg', 'jpeg', 'webp')
  );

-- Policy: Students can delete only images inside their own `{user_id}/` folder.
create policy "market-images owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'market-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 6. SECURITY DEFINER RPCs
-- ============================================================================

-- 6a. Helper: verify complete student profile (name, USN, department, year, phone)
create or replace function public._assert_complete_market_profile(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prof public.profiles%rowtype;
  v_priv public.profile_private%rowtype;
begin
  select * into v_prof
  from public.profiles
  where id = p_user_id;

  select * into v_priv
  from public.profile_private
  where user_id = p_user_id;

  if not found
    or v_prof.id is null
    or trim(coalesce(v_prof.full_name, '')) = ''
    or trim(coalesce(v_prof.usn, '')) = ''
    or trim(coalesce(v_prof.department, '')) = ''
    or v_prof.year is null
    or trim(coalesce(v_priv.phone, '')) = ''
  then
    raise exception 'Please complete your profile (name, USN, department, year, and phone number) before posting or responding in the Marketplace';
  end if;
end;
$$;

revoke all on function public._assert_complete_market_profile(uuid) from public, anon, authenticated;

-- 6b. create_listing: enforces profile completeness, 10 new/24h + 10 active caps, image prefixes
create or replace function public.create_listing(
  p_title text,
  p_description text,
  p_category text,
  p_kind text,
  p_selling_price numeric default null,
  p_cost_price numeric default null,
  p_rent_price numeric default null,
  p_reason text default null,
  p_condition text default 'good',
  p_pickup_location text default '',
  p_images text[] default '{}',
  p_contact_methods text[] default array['phone']::text[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_daily_count integer;
  v_active_count integer;
  v_images text[] := coalesce(p_images, '{}');
  v_path text;
  v_ext text;
  v_listing_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  perform public._assert_complete_market_profile(v_user_id);

  select count(*)::integer into v_daily_count
  from public.listings
  where owner_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 10 then
    raise exception 'Daily limit reached: you can create up to 10 listings per 24 hours';
  end if;

  select count(*)::integer into v_active_count
  from public.listings
  where owner_id = v_user_id
    and status = 'active'
    and expires_at > now();

  if v_active_count >= 10 then
    raise exception 'Active limit reached: you can have up to 10 active listings at once';
  end if;

  if coalesce(array_length(v_images, 1), 0) > 3 then
    raise exception 'Maximum 3 images allowed per listing';
  end if;

  foreach v_path in array v_images loop
    if v_path is null
      or trim(v_path) = ''
      or position('..' in v_path) > 0
      or not (v_path like (v_user_id::text || '/%'))
    then
      raise exception 'Invalid image path for current user';
    end if;

    v_ext := lower(regexp_replace(v_path, '^.*\.', ''));
    if v_ext not in ('png', 'jpg', 'jpeg', 'webp') then
      raise exception 'Only PNG, JPEG, and WebP images are allowed';
    end if;
  end loop;

  insert into public.listings (
    owner_id,
    title,
    description,
    category,
    kind,
    selling_price,
    cost_price,
    rent_price,
    reason,
    condition,
    pickup_location,
    images,
    contact_methods
  )
  values (
    v_user_id,
    trim(coalesce(p_title, '')),
    trim(coalesce(p_description, '')),
    p_category,
    p_kind,
    case when p_kind = 'free' then null else p_selling_price end,
    p_cost_price,
    case when p_kind = 'free' then null else p_rent_price end,
    nullif(trim(coalesce(p_reason, '')), ''),
    p_condition,
    trim(coalesce(p_pickup_location, '')),
    v_images,
    p_contact_methods
  )
  returning id into v_listing_id;

  return v_listing_id;
end;
$$;

-- 6c. update_listing_status: owner marks active listing as 'sold' or 'closed', clears images & returns paths
create or replace function public.update_listing_status(
  p_listing_id uuid,
  p_status text
)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_paths text[];
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_status not in ('sold', 'closed') then
    raise exception 'Listings can only be marked sold or closed';
  end if;

  select * into v_listing
  from public.listings
  where id = p_listing_id
  for update;

  if not found then
    raise exception 'Listing not found';
  end if;

  if v_listing.owner_id <> v_user_id then
    raise exception 'Only the listing owner can change status';
  end if;

  if v_listing.status in ('sold', 'closed') then
    raise exception 'Listing is already %', v_listing.status;
  end if;

  v_paths := coalesce(v_listing.images, '{}');

  update public.listings
  set
    status = p_status,
    images = '{}'
  where id = p_listing_id;

  return v_paths;
end;
$$;

-- 6d. renew_listing: owner extends an active, unexpired listing by 30 days (max 2 renewals)
create or replace function public.renew_listing(
  p_listing_id uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_new_expiry timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_listing
  from public.listings
  where id = p_listing_id
  for update;

  if not found then
    raise exception 'Listing not found';
  end if;

  if v_listing.owner_id <> v_user_id then
    raise exception 'Only the listing owner can renew this listing';
  end if;

  if v_listing.status <> 'active' or v_listing.expires_at < now() then
    raise exception 'Only active, unexpired listings can be renewed';
  end if;

  if v_listing.renewal_count >= 2 then
    raise exception 'Maximum 2 renewals reached for this listing';
  end if;

  v_new_expiry := v_listing.expires_at + interval '30 days';

  update public.listings
  set
    expires_at = v_new_expiry,
    renewal_count = v_listing.renewal_count + 1
  where id = p_listing_id;

  return v_new_expiry;
end;
$$;

-- 6e. clear_expired_listing_images: lets owner clear expired listing image refs & remove storage objects best-effort
create or replace function public.clear_expired_listing_images(
  p_listing_id uuid
)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_paths text[];
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_listing
  from public.listings
  where id = p_listing_id
  for update;

  if not found or v_listing.owner_id <> v_user_id then
    raise exception 'Listing not found';
  end if;

  if not (v_listing.status = 'expired' or (v_listing.status = 'active' and v_listing.expires_at < now())) then
    return '{}'::text[];
  end if;

  v_paths := coalesce(v_listing.images, '{}');

  update public.listings
  set
    status = 'expired',
    images = '{}'
  where id = p_listing_id;

  return v_paths;
end;
$$;

-- 6f. create_wanted: enforces profile completeness, 5/24h cap, bounded needed_by/expires_at
create or replace function public.create_wanted(
  p_title text,
  p_description text,
  p_reason text default null,
  p_category text default 'other',
  p_needed_by date default (current_date + 7),
  p_urgent boolean default false,
  p_accepts text[] default array['buy']::text[],
  p_budget numeric default null,
  p_contact_methods text[] default array['phone']::text[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_daily_count integer;
  v_expires_at timestamptz;
  v_wanted_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  perform public._assert_complete_market_profile(v_user_id);

  select count(*)::integer into v_daily_count
  from public.wanted_posts
  where owner_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 5 then
    raise exception 'Daily limit reached: you can post up to 5 wanted requests per 24 hours';
  end if;

  if p_needed_by is null or p_needed_by < current_date then
    raise exception 'Needed-by date cannot be in the past';
  end if;

  if p_needed_by > (current_date + 30) then
    raise exception 'Needed-by date must be within 30 days';
  end if;

  v_expires_at := least(
    ((p_needed_by::timestamp + interval '3 days') at time zone 'UTC'),
    now() + interval '30 days'
  );

  insert into public.wanted_posts (
    owner_id,
    title,
    description,
    reason,
    category,
    needed_by,
    urgent,
    accepts,
    budget,
    contact_methods,
    expires_at
  )
  values (
    v_user_id,
    trim(coalesce(p_title, '')),
    trim(coalesce(p_description, '')),
    nullif(trim(coalesce(p_reason, '')), ''),
    p_category,
    p_needed_by,
    coalesce(p_urgent, false),
    p_accepts,
    p_budget,
    p_contact_methods,
    v_expires_at
  )
  returning id into v_wanted_id;

  return v_wanted_id;
end;
$$;

-- 6g. update_wanted_status: owner marks wanted post as 'fulfilled' or 'closed'
create or replace function public.update_wanted_status(
  p_wanted_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_wanted public.wanted_posts%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_status not in ('fulfilled', 'closed') then
    raise exception 'Wanted posts can only be marked fulfilled or closed';
  end if;

  select * into v_wanted
  from public.wanted_posts
  where id = p_wanted_id
  for update;

  if not found then
    raise exception 'Wanted post not found';
  end if;

  if v_wanted.owner_id <> v_user_id then
    raise exception 'Only the post owner can update status';
  end if;

  if v_wanted.status in ('fulfilled', 'closed') then
    raise exception 'Wanted post is already %', v_wanted.status;
  end if;

  update public.wanted_posts
  set status = p_status
  where id = p_wanted_id;
end;
$$;

-- 6h. create_offer: enforces complete profile, open & unexpired post, not own post, 20/24h cap
create or replace function public.create_offer(
  p_wanted_id uuid,
  p_offer_type text,
  p_price numeric default null,
  p_message text default null,
  p_contact_methods text[] default array['phone']::text[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_wanted public.wanted_posts%rowtype;
  v_daily_count integer;
  v_offer_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  perform public._assert_complete_market_profile(v_user_id);

  select count(*)::integer into v_daily_count
  from public.offers
  where responder_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 20 then
    raise exception 'Daily limit reached: you can submit up to 20 offers per 24 hours';
  end if;

  select * into v_wanted
  from public.wanted_posts
  where id = p_wanted_id
  for update;

  if not found then
    raise exception 'Wanted post not found';
  end if;

  if v_wanted.owner_id = v_user_id then
    raise exception 'You cannot submit an offer on your own wanted post';
  end if;

  if v_wanted.status <> 'open' or v_wanted.expires_at < now() then
    raise exception 'This wanted post is no longer open';
  end if;

  if not (
    (p_offer_type = 'sell' and 'buy' = any(v_wanted.accepts))
    or (p_offer_type = any(v_wanted.accepts))
  ) then
    raise exception 'Offer type does not match what the requester accepts';
  end if;

  if exists (
    select 1 from public.offers
    where wanted_id = p_wanted_id
      and responder_id = v_user_id
      and status = 'active'
  ) then
    raise exception 'You already have an active offer on this wanted post';
  end if;

  insert into public.offers (
    wanted_id,
    responder_id,
    offer_type,
    price,
    message,
    contact_methods
  )
  values (
    p_wanted_id,
    v_user_id,
    p_offer_type,
    case when p_offer_type = 'free' then null else p_price end,
    nullif(trim(coalesce(p_message, '')), ''),
    p_contact_methods
  )
  returning id into v_offer_id;

  return v_offer_id;
end;
$$;

-- 6i. withdraw_offer: responder withdraws their own active offer (retains row for 24h cap)
create or replace function public.withdraw_offer(
  p_offer_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_offer public.offers%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_offer
  from public.offers
  where id = p_offer_id
  for update;

  if not found then
    raise exception 'Offer not found';
  end if;

  if v_offer.responder_id <> v_user_id then
    raise exception 'Only the responder can withdraw this offer';
  end if;

  if v_offer.status = 'withdrawn' then
    raise exception 'Offer is already withdrawn';
  end if;

  update public.offers
  set status = 'withdrawn'
  where id = p_offer_id;
end;
$$;

-- 6j. reveal_listing_contact: logs reveal (30/24h cap), returns ONLY owner's chosen non-empty methods
create or replace function public.reveal_listing_contact(
  p_listing_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_priv public.profile_private%rowtype;
  v_already_revealed boolean;
  v_daily_reveals integer;
  v_result jsonb := '{}'::jsonb;
  v_available text[] := '{}';
  v_missing boolean := false;
  v_phone text;
  v_email text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_listing
  from public.listings
  where id = p_listing_id;

  if not found then
    raise exception 'Listing not found';
  end if;

  if v_listing.owner_id = v_user_id then
    raise exception 'You cannot reveal contact on your own listing';
  end if;

  if v_listing.status <> 'active' or v_listing.expires_at < now() then
    raise exception 'Contact can only be viewed for active listings';
  end if;

  select exists (
    select 1 from public.contact_reveals
    where viewer_id = v_user_id and listing_id = p_listing_id
  ) into v_already_revealed;

  if not v_already_revealed then
    select count(*)::integer into v_daily_reveals
    from public.contact_reveals
    where viewer_id = v_user_id
      and created_at >= now() - interval '24 hours';

    if v_daily_reveals >= 30 then
      raise exception 'Daily limit reached: you can reveal up to 30 contacts per 24 hours';
    end if;

    insert into public.contact_reveals (viewer_id, listing_id)
    values (v_user_id, p_listing_id)
    on conflict (viewer_id, listing_id) do nothing;
  end if;

  select * into v_priv
  from public.profile_private
  where user_id = v_listing.owner_id;

  v_phone := nullif(trim(coalesce(v_priv.phone, '')), '');
  v_email := nullif(trim(coalesce(v_priv.email, '')), '');

  if 'phone' = any(v_listing.contact_methods) then
    if v_phone is not null then
      v_result := v_result || jsonb_build_object('phone', v_phone);
      v_available := array_append(v_available, 'phone');
    else
      v_missing := true;
    end if;
  end if;

  if 'email' = any(v_listing.contact_methods) then
    if v_email is not null then
      v_result := v_result || jsonb_build_object('email', v_email);
      v_available := array_append(v_available, 'email');
    else
      v_missing := true;
    end if;
  end if;

  v_result := v_result || jsonb_build_object('available_methods', to_jsonb(v_available));

  if coalesce(array_length(v_available, 1), 0) = 0 then
    v_result := v_result || jsonb_build_object(
      'notice',
      'No contact details are currently available for the methods chosen by the seller.'
    );
  elsif v_missing then
    v_result := v_result || jsonb_build_object(
      'notice',
      'One of the seller''s selected contact methods is currently unavailable.'
    );
  end if;

  return v_result;
end;
$$;

-- 6k. get_offers_for_wanted: strictly wanted post owner only; reveals ONLY responder's chosen non-empty methods
create or replace function public.get_offers_for_wanted(
  p_wanted_id uuid
)
returns table (
  id uuid,
  wanted_id uuid,
  responder_id uuid,
  offer_type text,
  price numeric,
  message text,
  contact_methods text[],
  created_at timestamptz,
  responder_name text,
  responder_department text,
  responder_year integer,
  responder_avatar_url text,
  responder_phone text,
  responder_email text,
  available_methods text[],
  contact_notice text
)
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

  select w.owner_id into v_owner_id
  from public.wanted_posts w
  where w.id = p_wanted_id;

  if not found then
    raise exception 'Wanted post not found';
  end if;

  if v_owner_id <> v_user_id then
    raise exception 'Only the wanted post owner can view incoming offers';
  end if;

  return query
  select
    o.id,
    o.wanted_id,
    o.responder_id,
    o.offer_type,
    o.price,
    o.message,
    o.contact_methods,
    o.created_at,
    p.full_name as responder_name,
    p.department as responder_department,
    p.year as responder_year,
    p.avatar_url as responder_avatar_url,
    case
      when 'phone' = any(o.contact_methods)
        then nullif(trim(coalesce(priv.phone, '')), '')
      else null
    end as responder_phone,
    case
      when 'email' = any(o.contact_methods)
        then nullif(trim(coalesce(priv.email, '')), '')
      else null
    end as responder_email,
    array_remove(array[
      case
        when 'phone' = any(o.contact_methods)
          and nullif(trim(coalesce(priv.phone, '')), '') is not null
        then 'phone'
        else null
      end,
      case
        when 'email' = any(o.contact_methods)
          and nullif(trim(coalesce(priv.email, '')), '') is not null
        then 'email'
        else null
      end
    ], null) as available_methods,
    case
      when (
        ('phone' = any(o.contact_methods) and nullif(trim(coalesce(priv.phone, '')), '') is null)
        and ('email' = any(o.contact_methods) and nullif(trim(coalesce(priv.email, '')), '') is null)
      ) then 'Responder contact details are currently unavailable.'
      when (
        ('phone' = any(o.contact_methods) and nullif(trim(coalesce(priv.phone, '')), '') is null)
        or ('email' = any(o.contact_methods) and nullif(trim(coalesce(priv.email, '')), '') is null)
      ) then 'Some selected contact details are currently unavailable.'
      else null
    end as contact_notice
  from public.offers o
  join public.profiles p on p.id = o.responder_id
  left join public.profile_private priv on priv.user_id = o.responder_id
  where o.wanted_id = p_wanted_id
    and o.status = 'active'
  order by o.created_at desc;
end;
$$;

-- 6l. expire_stale_market_posts: safe zero-arg lazy expiry callable by any authenticated user
create or replace function public.expire_stale_market_posts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_l_count integer := 0;
  v_w_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.listings
  set status = 'expired'
  where status = 'active'
    and expires_at < now();
  get diagnostics v_l_count = row_count;

  update public.wanted_posts
  set status = 'expired'
  where status = 'open'
    and expires_at < now();
  get diagnostics v_w_count = row_count;

  return v_l_count + v_w_count;
end;
$$;

-- 6m. find_similar_listings: SECURITY INVOKER pg_trgm matcher for active listings when posting Wanted
create or replace function public.find_similar_listings(
  p_title text,
  p_category text default null,
  p_limit integer default 3
)
returns table (
  id uuid,
  title text,
  category text,
  kind text,
  selling_price numeric,
  rent_price numeric,
  condition text,
  similarity_score double precision
)
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_title text := trim(coalesce(p_title, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_clean_title) < 6 then
    return;
  end if;

  return query
  select
    l.id,
    l.title,
    l.category,
    l.kind,
    l.selling_price,
    l.rent_price,
    l.condition,
    (
      extensions.similarity(lower(l.title), lower(v_clean_title))::double precision
      + (case when p_category is not null and l.category = p_category then 0.08 else 0.0 end)
    )::double precision as similarity_score
  from public.listings l
  where l.status = 'active'
    and l.expires_at >= now()
    and l.owner_id <> v_user_id
    and extensions.similarity(lower(l.title), lower(v_clean_title)) >= 0.18
  order by similarity_score desc, l.created_at desc, l.id
  limit least(greatest(coalesce(p_limit, 3), 1), 10);
end;
$$;

-- 6n. Extend report_content to support 'listing', 'wanted', and 'offer' alongside earlier targets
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

  if p_target_type not in ('resource', 'doubt', 'answer', 'listing', 'wanted', 'offer') then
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
  elsif p_target_type = 'listing' then
    if not exists (select 1 from public.listings where id = p_target_id) then
      raise exception 'Listing not found';
    end if;
  elsif p_target_type = 'wanted' then
    if not exists (select 1 from public.wanted_posts where id = p_target_id) then
      raise exception 'Wanted post not found';
    end if;
  elsif p_target_type = 'offer' then
    if not exists (select 1 from public.offers where id = p_target_id and status = 'active') then
      raise exception 'Offer not found or withdrawn';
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

-- Restrict RPC execution strictly to authenticated users
revoke all on function public.create_listing(text, text, text, text, numeric, numeric, numeric, text, text, text, text[], text[]) from public, anon;
revoke all on function public.update_listing_status(uuid, text) from public, anon;
revoke all on function public.renew_listing(uuid) from public, anon;
revoke all on function public.clear_expired_listing_images(uuid) from public, anon;
revoke all on function public.create_wanted(text, text, text, text, date, boolean, text[], numeric, text[]) from public, anon;
revoke all on function public.update_wanted_status(uuid, text) from public, anon;
revoke all on function public.create_offer(uuid, text, numeric, text, text[]) from public, anon;
revoke all on function public.withdraw_offer(uuid) from public, anon;
revoke all on function public.reveal_listing_contact(uuid) from public, anon;
revoke all on function public.get_offers_for_wanted(uuid) from public, anon;
revoke all on function public.expire_stale_market_posts() from public, anon;
revoke all on function public.find_similar_listings(text, text, integer) from public, anon;
revoke all on function public.report_content(text, uuid, text) from public, anon;

grant execute on function public.create_listing(text, text, text, text, numeric, numeric, numeric, text, text, text, text[], text[]) to authenticated;
grant execute on function public.update_listing_status(uuid, text) to authenticated;
grant execute on function public.renew_listing(uuid) to authenticated;
grant execute on function public.clear_expired_listing_images(uuid) to authenticated;
grant execute on function public.create_wanted(text, text, text, text, date, boolean, text[], numeric, text[]) to authenticated;
grant execute on function public.update_wanted_status(uuid, text) to authenticated;
grant execute on function public.create_offer(uuid, text, numeric, text, text[]) to authenticated;
grant execute on function public.withdraw_offer(uuid) to authenticated;
grant execute on function public.reveal_listing_contact(uuid) to authenticated;
grant execute on function public.get_offers_for_wanted(uuid) to authenticated;
grant execute on function public.expire_stale_market_posts() to authenticated;
grant execute on function public.find_similar_listings(text, text, integer) to authenticated;
grant execute on function public.report_content(text, uuid, text) to authenticated;

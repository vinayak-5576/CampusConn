# CampusConnect — Technical Specification (`SPEC.md`)

> Single source of truth for schema, RLS policies, routes, and architectural decisions. Kept updated after every phase.

---

## 1. Architecture & Stack

- **Repo Root**: `E:\Projects\CampusConnect\` (`AGENTS.md`, `README.md`, `docs/`, `supabase/`, `assets/`, `web/`)
- **App Root / Vercel Root Directory**: `web/` (`E:\Projects\CampusConnect\web`)
- **Frontend**: React 18, TypeScript (strict), Vite, Tailwind CSS v3 (Navy `#14233B`, Cream `#F4EEE3`, Coral `#F2685B`, dark/light mode), React Router v6, Lucide icons, `tus-js-client` (chunked PDF uploads)
- **State & Forms**:
  - **TanStack Query**: server state (profiles, library, teammates)
  - **Zustand**: UI state & PrepTracker store (`useAppStore`, `useTimerStore`, synced via `storage.ts` to Supabase `prep_progress`)
  - **Zod + React Hook Form**: form validation
- **Backend**: Supabase (Auth, Postgres, Storage, Realtime)
- **Hosting & Deployment**: Deployed on Vercel (`https://campus-conn.vercel.app`, Vercel **Root Directory** = `web`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, `web/vercel.json` SPA rewrite `"/(.*)" -> "/index.html"`).

---

## 2. Authentication & Domain Lock (Phase 0)

- **Provider**: Google OAuth via Supabase Auth.
- **Real Domain Lock (DB Trigger)**: `public.enforce_rvce_email()` (`BEFORE INSERT` on `auth.users` in `0002_domain_lock.sql`) raises `'Only @rvce.edu.in accounts are allowed'` for any non-RVCE email.
- **UX Convenience & Client Defense**:
  - `hd: 'rvce.edu.in'` passed to Google OAuth as a picker hint only.
  - `AuthContext` checks `session.user.email.toLowerCase().endsWith('@rvce.edu.in')` and immediately signs out non-RVCE users if one ever reaches the client.
  - `LoginPage` reads `error` and `error_description` from both URL query string and hash params and maps DB trigger rejections to `"Only @rvce.edu.in accounts are allowed"`.
- **Onboarding Gate**:
  - `AuthGuard` redirects logged-out users to `/login`.
  - Authenticated users with `profiles.onboarded === false` are redirected to `/onboarding` before accessing any CampusConnect route.

---

## 3. Database Schema & RLS Policies

### Phase 0 → Phase 2 Profile Split: `public.profiles` & `public.profile_private` (`0001_profiles.sql`, `0007_teammates.sql`)

| Column (`public.profiles`) | Type | Constraints / Default | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth UID |
| `full_name` | `text` | nullable | Pre-filled from Google metadata |
| `usn` | `text` | `UNIQUE` | Public uppercase student USN (e.g. `1RV23CS001`) |
| `department` | `text` | nullable | RVCE department code (`CSE`, `ISE`, `CSE-AIML`, `CSE-CY`, `CSE-DS`, etc.) |
| `year` | `int` | `CHECK (year BETWEEN 1 AND 4)` | Year of study |
| `bio` | `text` | nullable | Short student bio |
| `skills` | `text[]` | `DEFAULT '{}'` | Skill tags |
| `avatar_url` | `text` | nullable | Pre-filled from Google metadata |
| `looking_for_team` | `boolean` | `NOT NULL DEFAULT false` | Opt-in flag for Teammate Finder student directory |
| `onboarded` | `boolean` | `DEFAULT false` | Set `true` on onboarding completion |
| `created_at` | `timestamptz` | `DEFAULT now()` | Account creation time |

| Column (`public.profile_private`) | Type | Constraints / Default | Notes |
|---|---|---|---|
| `user_id` | `uuid` | `PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE` | Owner-only private contact data |
| `email` | `text` | `NOT NULL` | `@rvce.edu.in` email (moved from `profiles` in `0007_teammates.sql`) |
| `phone` | `text` | nullable | Private phone number (used later in Marketplace post-approval) |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Maintained by `trg_profile_private_updated_at` |

> **Deploy-Order Caveat (`0007_teammates.sql`)**: Migration `0007_teammates.sql` copies `email` and `phone` into `profile_private`, asserts matching row counts inside the transaction, and drops `profiles.email` and `profiles.phone`. Always push `0007_teammates.sql` alongside deploying the updated frontend so stale clients do not query dropped columns.

**Triggers**:
- `on_auth_user_created` (`AFTER INSERT ON auth.users`): inserts row into `public.profiles` and inserts `(user_id, email)` into `public.profile_private`.
- `enforce_rvce_email` (`BEFORE INSERT ON auth.users`, `0002_domain_lock.sql`): rejects non-`@rvce.edu.in` emails.

**Grants & RLS**:
- `public.profiles`: `GRANT USAGE ON SCHEMA public TO authenticated;` and `GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;` (`0003_profiles_grants.sql`). RLS: `SELECT` (`TO authenticated`, `USING (true)`), `UPDATE` (`auth.uid() = id`).
- `public.profile_private`: `SELECT`, `INSERT`, `UPDATE` (`TO authenticated`, strictly `user_id = auth.uid()`); `GRANT SELECT, INSERT, UPDATE ON TABLE public.profile_private TO authenticated;`, `GRANT ALL ON TABLE public.profile_private TO service_role;`.

---

### Phase 1a: Academic Library Framework (`0004_library.sql`, `0005_fix_year2_subjects.sql`)

#### `public.subjects`
Curriculum folder tree (seeded with fixed UUIDs for Year 1 Physics Cycle, Year 1 Chemistry Cycle, and Year 2 `CSE`/`CSE-AIML`/`CSE-CY`/`CSE-DS`; Years 3–4 have no rows yet).
- Year 2 common (`CSE`, `CSE-AIML`, `CSE-CY`, `CSE-DS`): `Maths`, `DSA`, `Operating Systems`, `Basket Course` (`Materials Science`, `Environmental Science`, `Bio-inspired`), `Design Thinking Lab (DTL)`.
- Year 2 branch-specific (`0005_fix_year2_subjects.sql`): `ADLD` (`CSE`, `CSE-CY`, `CSE-DS`), `FCPS (Fundamentals of Cyber Physical Systems)` (`CSE-AIML`), `Quantum Computing` (`CSE`, `CSE-AIML`, `CSE-DS`), `Cryptography` (`CSE-CY`).

| Column | Type | Constraints / Default | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Fixed UUIDs for seeded rows |
| `year` | `int` | `NOT NULL CHECK (year BETWEEN 1 AND 4)` | Academic year |
| `cycle` | `text` | `NULL CHECK (cycle IS NULL OR cycle IN ('physics', 'chemistry'))` | Non-null only for `year = 1` |
| `semester` | `int` | `NULL CHECK (semester IS NULL OR semester BETWEEN 1 AND 8)` | Nullable (`NULL` for Year 2 until finalized) |
| `branches` | `text[]` | `NOT NULL DEFAULT '{}'` | Empty `'{}'` = all branches |
| `name` | `text` | `NOT NULL` | Folder display name |
| `credits` | `int` | `NULL` | Credits for Year 1 top-level folders; `NULL` for Year 2 |
| `parent_id` | `uuid` | `NULL REFERENCES public.subjects(id) ON DELETE CASCADE` | Option sub-folder parent |
| `sort_order` | `int` | `NOT NULL DEFAULT 0` | Display order |

- Unique constraint: `UNIQUE NULLS NOT DISTINCT (parent_id, name, year, cycle)`.
- RLS: `SELECT` for `authenticated` (`USING (true)`), no client writes; `GRANT SELECT ON TABLE public.subjects TO authenticated`.

#### `public.resources` & `public.resource_items`
- `public.resources`: `id`, `title` (3–160 chars), `description` (<= 2000 chars), `subject_id -> subjects(id) ON DELETE RESTRICT`, `type` (`notes | pyq | ppt | book | placement | link`), `tags text[]`, `uploader_id -> profiles(id) DEFAULT auth.uid()`, `is_hidden boolean DEFAULT false`, `created_at`, `updated_at`.
  - No free-text `subject`, `department`, or `semester` columns.
  - Triggers: `trg_resources_updated_at` (`BEFORE UPDATE` sets `updated_at = now()`) and `trg_resources_enforce_leaf_subject` (`BEFORE INSERT OR UPDATE OF subject_id` rejects subjects that have child option sub-folders).
  - RLS: `SELECT` (`is_hidden = false OR uploader_id = auth.uid()`), `INSERT` (`uploader_id = auth.uid()`), `UPDATE`/`DELETE` (`uploader_id = auth.uid()`).
- `public.resource_items`: `id`, `resource_id -> resources(id) ON DELETE CASCADE`, `kind ('file' | 'link')`, `file_path`, `url` (`CHECK (url IS NULL OR url ~ '^https?://')`), `label`, `size_bytes` (`<= 10485760`), `created_at`.
  - RLS: `SELECT` when parent resource is visible/owned; `INSERT`/`UPDATE`/`DELETE` only when parent resource `uploader_id = auth.uid()`.
- `public.resource_votes`: `(resource_id, user_id)` PK. RLS: `SELECT` for `authenticated` (`USING (true)`), `INSERT`/`DELETE` for `user_id = auth.uid()`.
- `public.resource_bookmarks`: `(resource_id, user_id)` PK. RLS: `SELECT`/`INSERT`/`DELETE` only `user_id = auth.uid()`.
- `public.reports`: `id`, `target_type`, `target_id`, `reporter_id DEFAULT auth.uid()`, `reason`, `status DEFAULT 'open'`, `created_at`, unique `(target_type, target_id, reporter_id)`. In `0010_doubts.sql`, direct client `INSERT` grants/policies were removed and all content reports (`resource`, `doubt`, `answer`) go through the `report_content` `SECURITY DEFINER` RPC (max 20 reports/user/day; zero client `SELECT` until Phase 5 admin moderation).
- View `public.resources_with_stats` (`WITH (security_invoker = true)`): joins `resources`, `profiles`, `subjects`, exposing `vote_count`, `item_count`, `has_voted`, `has_bookmarked`.
- Atomic RPCs (`SECURITY INVOKER`):
  - `public.create_resource_with_items(p_title, p_description, p_subject_id, p_type, p_tags, p_items)`
  - `public.update_resource_with_items(p_resource_id, p_title, p_description, p_subject_id, p_type, p_tags, p_items)`
  - Both enforce leaf-only `subject_id`, reject non-empty/oversized item counts, verify `url ~ '^https?://'` for links, and reject any `file_path` not starting with `auth.uid()::text || '/'` (or lacking `.pdf`).

#### Storage Bucket `resources`
- Private bucket (`public = false`, `file_size_limit = 10485760` bytes / 10 MB, `allowed_mime_types = ARRAY['application/pdf']`).
- Path format: `{user_id}/{uuid}.pdf`.
- Client validation checks `.pdf` extension, `application/pdf` MIME, `<= 10 MB`, and `%PDF-` magic header bytes; uploads stream via TUS resumable upload (`tus-js-client`, 6 MB chunks, `https://<ref>.storage.supabase.co/storage/v1/upload/resumable`).
- `storage.objects` policies:
  - `SELECT` for `authenticated` (`bucket_id = 'resources'`, accessed via signed URLs).
  - `INSERT` for `authenticated` restricted to own `{user_id}/` folder and `.pdf` extension.
  - `UPDATE` / `DELETE` for `authenticated` restricted to own `{user_id}/` folder.

---

### Phase 1b: PrepTracker Supabase Persistence (`0006_prep_progress.sql`)

#### `public.prep_progress`
Stores each student's PrepTracker progress JSON in Postgres, replacing localStorage-only / Firebase persistence (`firebase` package and `src/lib/firebase.ts` removed).

| Column | Type | Constraints / Default | Notes |
|---|---|---|---|
| `user_id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches authenticated student |
| `data` | `jsonb` | `NOT NULL` | Full `AppStateData` snapshot |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Maintained by `trg_prep_progress_updated_at` (`BEFORE UPDATE`) |

- **RLS Policies**: `SELECT`, `INSERT`, and `UPDATE` for `authenticated` restricted strictly to `user_id = auth.uid()` (with `WITH CHECK (user_id = auth.uid())`).
- **Grants**: `GRANT SELECT, INSERT, UPDATE ON TABLE public.prep_progress TO authenticated;`, `GRANT ALL ON TABLE public.prep_progress TO service_role;`.
- **Sync & Conflict Strategy (`src/lib/storage.ts`, `src/store/useAppStore.ts`)**:
  - `activeUid` is strictly `session.user.id` (no `'guest'` fallback after login); sign-out awaits `flushPending()` before `supabase.auth.signOut()` and clears in-memory Zustand state.
  - `localStorage` (`campusconnect_prep_${user_id}`) stores `{ version: 2, data, baseRemoteUpdatedAt, dirty }` as an offline cache.
  - Writes debounce at `1.5s` (`maxWait: 10s`), flush on `visibilitychange` (`hidden`) and `pagehide`, upsert (`onConflict: 'user_id'`), and retry failed saves with exponential backoff. `importData` and `resetAll` flush immediately.
  - True conflict detection compares `localCache.baseRemoteUpdatedAt !== remote.updated_at` (never client clock vs server clock): adopts remote, saves the local copy under `campusconnect_prep_${user_id}_conflict_backup`, and shows a dismissible banner with **"Restore my offline copy"**.
  - One-time migration uploads `campusconnect_prep_guest` only when the user's remote `prep_progress` row is empty and deletes `campusconnect_prep_guest` only after a confirmed successful upsert.

---

### Phase 2: Project Teammate Finder (`0007_teammates.sql`, `0008_teammates_contact.sql`)

- **`public.projects`**: `id`, `owner_id -> profiles(id) DEFAULT auth.uid()`, `title` (2–120 chars), `description` (<= 1500 chars), `tech text[]`, `repo_url` (`^https?://`), `live_url` (`^https?://`), `created_at`.
  - RLS: `SELECT` all `authenticated`; `INSERT`/`UPDATE`/`DELETE` only `owner_id = auth.uid()`.
- **`public.teams`**: `id`, `name` (2–100 chars), `description` (<= 1500 chars), `needed_skills text[]`, `looking boolean DEFAULT true`, `max_size int DEFAULT 4 CHECK (max_size BETWEEN 2 AND 8)`, `owner_id -> profiles(id)`, `created_at`.
  - Grants: `SELECT`, `DELETE`, and column-level `UPDATE (name, description, needed_skills, looking, max_size)` to `authenticated` (`owner_id` changes only via `transfer_ownership`; creation only via `create_team`).
  - Triggers: `trg_teams_max_size_floor` prevents shrinking `max_size` below member count; `trg_teams_cancel_pending_on_delete` marks pending requests `'cancelled'` before cascade delete.
- **`public.team_members`**: `(team_id, user_id)` PK, `role` (`'owner' | 'member'`), `joined_at`. Supports a student belonging to multiple teams.
  - RLS & Grants: `SELECT` only for `authenticated`; zero client `INSERT`/`UPDATE`/`DELETE` policies or grants (RPC-only).
- **`public.team_requests`**: `id`, `team_id -> teams(id) ON DELETE CASCADE`, `user_id -> profiles(id) ON DELETE CASCADE`, `kind ('invite' | 'request')`, `status ('pending' | 'accepted' | 'declined' | 'cancelled')`, `message` (<= 500 chars), `created_at`, `responded_at`.
  - Unique partial index `team_requests_one_pending_idx` on `(team_id, user_id) WHERE (status = 'pending')`.
  - Trigger `trg_team_requests_not_own_team` prevents requesting/inviting own team.
  - RLS & Grants: `SELECT` visible only to `user_id = auth.uid()` or team `owner_id = auth.uid()`. `GRANT SELECT` only; zero client write grants/policies (RPC-only).
- **Views (`security_invoker = true`)**: `public.teams_directory` and `public.students_directory` (`onboarded = true AND looking_for_team = true`, exposing zero private contact fields) for server-side 20/page `.range()` pagination and skill filtering.
- **RPCs (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)**:
  `create_team`, `send_team_request`, `send_team_invite`, `respond_to_request` (locks team `FOR UPDATE`, checks capacity, auto-cancels remaining pending requests when full), `cancel_request`, `leave_team` (requires transfer when other members exist; deletes solo team), `remove_member`, `transfer_ownership` (updates both `teams.owner_id` and `team_members.role`), `get_team_member_contacts(p_team_id)` *(0008, verifies caller is in `team_members` for `p_team_id` and returns only `(user_id, email)` from `profile_private` — never `phone` or non-teammate contacts)*.

---

### Phase 3: Doubt-Solving Forum (`0010_doubts.sql`)

- **`public.doubts`**: `id`, `author_id -> profiles(id) DEFAULT auth.uid()`, `title` (5–200 chars), `body` (1–5000 chars), `category` (`'academic' | 'research' | 'project' | 'placement'`), `subject_id -> subjects(id) NULL`, `tags text[]` (<= 5 tags, 1–30 chars each, trimmed/lowercased via `trg_doubts_validate_tags`), `problem_url text NULL` (`<= 500`, `^https?://`; required when `category = 'placement'` via `doubts_placement_url_check`), `my_approach text NULL` (`<= 3000`), `accepted_answer_id -> answers(id) ON DELETE SET NULL`, `is_deleted boolean DEFAULT false`, `created_at`, `updated_at`, `last_activity_at`.
  - Indexes: active activity/created/author/category/subject/GIN tags + `doubts_title_trgm_idx` (`pg_trgm` installed in `extensions`, GIN using `extensions.gin_trgm_ops`).
  - Grants & RLS: `SELECT` all `authenticated`; **column-level `UPDATE (title, body, category, subject_id, tags, problem_url, my_approach)`** for `author_id = auth.uid() AND is_deleted = false`; no client `INSERT` or `DELETE` (RPC-only).
  - Trigger `guard_doubt_protected_columns` rejects changes to `id`, `author_id`, `accepted_answer_id`, `is_deleted`, `created_at`, or `last_activity_at` whenever `current_user IN ('authenticated', 'anon')`.
- **`public.answers`**: `id`, `doubt_id -> doubts(id) ON DELETE CASCADE`, `author_id -> profiles(id) DEFAULT auth.uid()`, `parent_id -> answers(id) ON DELETE CASCADE NULL`, `body` (1–5000 chars), `is_deleted boolean DEFAULT false`, `created_at`, `updated_at`.
  - Grants & RLS: `SELECT` all `authenticated`; **column-level `UPDATE (body)`** for `author_id = auth.uid() AND is_deleted = false`; no client `INSERT` or `DELETE`.
  - Triggers: `guard_answer_protected_columns` protects server-managed columns when `current_user IN ('authenticated', 'anon')`; `validate_answer_hierarchy` enforces same-`doubt_id` and max depth 2; `bump_doubt_last_activity` (`SECURITY DEFINER`) updates `doubts.last_activity_at`.
- **`public.doubt_votes` & `public.answer_votes`**: `+1` upvote-only (`value = 1`), PK `(user_id, doubt_id)` / `(user_id, answer_id)`, indexes on `(doubt_id)` / `(answer_id)`. `GRANT SELECT` only (RPC-only via `toggle_vote`, no self-voting).
- **`public.doubt_attachments`**: `id`, `doubt_id NULL`, `answer_id NULL` (`num_nonnulls(doubt_id, answer_id) = 1`), `uploader_id`, `file_path`, `mime` (`image/png | image/jpeg | image/webp | application/pdf`), `size_bytes` (`1..5242880`), indexes on `(doubt_id)` and `(answer_id)`, trigger limit `<= 3` per post. `GRANT SELECT` only (RPC-only).
- **Views (`with (security_invoker = true)`)**: `public.doubts_feed` (exposes public author `full_name`/`department`/`year`/`avatar_url`, `tags_text`, `problem_url`, `my_approach`, `first_image_path`, `answer_count`, `vote_count`, `attachment_count`, `has_accepted`, `my_vote`, `has_my_answer`) and `public.answers_with_votes` (`vote_count`, `my_vote`, `is_accepted`). Zero `email`/`phone`/`usn` exposed.
- **Storage Bucket `doubt-attachments`**: private bucket (`public = false`, `file_size_limit = 5242880`, allowed MIMEs PNG/JPEG/WebP/PDF), path `{user_id}/{uuid}.ext`, `SELECT` for `authenticated` (signed URLs), `INSERT`/`DELETE` in own `{user_id}/` folder; client verifies magic bytes before upload.
- **RPCs (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)**:
  - `create_doubt` (rate limit: **10 doubts / 24h** counting deleted rows; enforces `problem_url` for `'placement'`; atomic attachments), `create_answer` (rate limit: **40 answers / 24h** counting deleted rows; rejects deleted doubt/parent; depth <= 2), `toggle_vote` (`+1` toggle, no self-vote), `accept_answer` (doubt author only; nullable to unaccept), `soft_delete_doubt` & `soft_delete_answer` (author-only, overwrite `title`/`body` in-place with `'[deleted]'`, clear `problem_url`/`my_approach`, delete `doubt_attachments` rows and return paths for best-effort client storage cleanup), `report_content` (rate limit: **20 reports / 24h**, supports `'resource' | 'doubt' | 'answer'`).
- **Query RPCs (`SECURITY INVOKER`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)**:
  - `get_for_you_feed(p_limit, p_offset, p_category, p_subject_id, p_tag, p_search)`: reads ONLY caller's `profiles` (`skills`, `department`, `year`), excludes caller's own doubts and deleted doubts, escapes `%`/`_`/`\` before `ILIKE`, orders by `relevance_score desc, id`. Scoring weight constants:
    - `SKILL_OVERLAP_WEIGHT = 30.0` (case-insensitive normalized `profiles.skills` vs `doubts.tags`, capped at 3 matches = `90.0`)
    - `SUBJECT_RELEVANCE_WEIGHT = 25.0` (academic doubt matching caller's `year` & `branches` in `subjects`)
    - `PLACEMENT_BOOST = 8.0` (placement doubts when no filters are active)
    - `UNANSWERED_BOOST = 12.0` (`answer_count = 0`)
    - `VOTE_WEIGHT = 3.0`, `VOTE_CAP = 30.0`
    - `RECENCY_MAX_BOOST = 20.0`, `RECENCY_HALFLIFE_HOURS = 72.0` (`20.0 / (1.0 + hours_since_activity / 72.0)`)
  - `find_similar_doubts(p_title, p_category, p_tags, p_exclude_id, p_limit)` (`SET search_path = public, extensions`): requires `char_length(trim(p_title)) >= 8`, strictly filters `is_deleted = false`, requires `extensions.similarity(lower(title), lower(trim(p_title))) >= 0.18` plus `+0.12` per overlapping tag (max 3) and `+0.05` matching category.
- **Realtime & Safe Rendering**: `public.answers`, `public.doubt_votes`, and `public.answer_votes` added to `supabase_realtime` publication with RLS; detail view subscribes strictly to `answers` filtered by `doubt_id=eq.${doubtId}` with unmount cleanup and focus refetch fallback. Doubt/answer markdown uses `react-markdown` (`10.1.0`, no `rehype-raw`, no HTML, `img` disallowed, `http(s)` links only with `rel="noopener noreferrer"`, custom copyable code blocks, zero `dangerouslySetInnerHTML`). PrepTracker DSA items launch `/doubts?ask=1&category=placement&...` validated as untrusted query params via Zod (prefill only, never auto-submitting).

---

### Phase 4: Peer-to-Peer Campus Marketplace (`0020_marketplace.sql`)

*(Classifieds board + Wanted board; no payments or booking calendar; prices are informational only.)*

- **`public.listings`**: `id`, `owner_id -> profiles(id) DEFAULT auth.uid()`, `title` (3–120), `description` (1–2000), `category` (`books | electronics | lab-equipment | stationery | sports | clothing | other`), `kind` (`sell | rent | free`), `selling_price` (`0..1000000`, `NULL` when `free`, required when `sell`), `cost_price` (`0..1000000` opt.), `rent_price` (`0..1000000` opt., `NULL` when `free`), `reason` (`<= 300`), `condition` (`new | good | fair | worn`), `pickup_location` (`2..150`), `images text[]` (`0..3`), `contact_methods text[]` (`>= 1` subset of `['phone', 'email']`), `status` (`active | sold | closed | expired`), `renewal_count` (`0..2`), `created_at`, `updated_at`, `expires_at` (`now() + 30 days`).
  - Triggers: `enforce_listing_images` enforces `<= 3` images and `{owner_id}/...` PNG/JPEG/WebP paths on `INSERT` and `UPDATE OF images`; `guard_listing_protected_columns` rejects changes to `id`, `owner_id`, `status`, `created_at`, `expires_at`, `renewal_count` when `current_user IN ('authenticated', 'anon')`.
  - Grants & RLS: `SELECT` all `authenticated`; **column-level `UPDATE (title, description, category, kind, selling_price, cost_price, rent_price, reason, condition, pickup_location, images, contact_methods)`** for `owner_id = auth.uid() AND status = 'active' AND expires_at >= now()`; zero client `INSERT`/`DELETE`.
- **`public.wanted_posts`**: `id`, `owner_id`, `title` (3–120), `description` (1–1000), `reason` (`<= 300`), `category`, `needed_by date`, `urgent boolean`, `accepts text[]` (`>= 1` subset of `['free', 'rent', 'buy']`), `budget` (`0..1000000` opt.), `contact_methods text[]` (`>= 1` subset of `['phone', 'email']`), `status` (`open | fulfilled | closed | expired`), `expires_at` (`least(needed_by + 3 days, now() + 30 days)`).
  - Grants & RLS: `SELECT` all `authenticated`; **column-level `UPDATE`** on editable fields while `open` and unexpired; zero client `INSERT`/`DELETE`; `guard_wanted_protected_columns` protects `id`, `owner_id`, `status`, `created_at`, `expires_at`.
- **`public.offers`**: `id`, `wanted_id -> wanted_posts(id)`, `responder_id`, `offer_type` (`free | rent | sell`), `price` (`0..1000000`, `NULL` when `free`), `message` (`<= 500`), `contact_methods text[]`, `status` (`active | withdrawn`), `created_at`; unique partial index `(wanted_id, responder_id) WHERE status = 'active'`.
  - Grants & RLS: `GRANT SELECT` only to `authenticated` (readable only by `responder_id = auth.uid()` or parent `wanted_posts.owner_id = auth.uid()`). Zero client writes.
- **`public.contact_reveals`**: `id`, `viewer_id`, `listing_id`, `created_at`, unique `(viewer_id, listing_id)`.
  - Grants & RLS: `GRANT SELECT` only to `authenticated` (readable only by `viewer_id = auth.uid()` or `listings.owner_id = auth.uid()`).
- **`public.reports` extension**: `target_type` updated to include `'listing'`, `'wanted'`, and `'offer'`; `report_content` extended accordingly.
- **Views (`with (security_invoker = true)`)**: `public.listings_browse`, `public.wanted_browse`, `public.listing_reveals_view` — treat `status` dynamically as `'expired'` when `expires_at < now()`, expose public `profiles` fields only (`full_name`, `department`, `year`, `avatar_url`), zero `email`/`phone`.
- **Storage Bucket `market-images`**: private bucket (`public = false`, `5 MB`, PNG/JPEG/WebP), `{user_id}/` folder write/delete RLS, signed URL reads, client magic-byte checks; client deletes sold/closed/expired images best-effort (`update_listing_status` & `clear_expired_listing_images`).
- **RPCs (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)**:
  - `_assert_complete_market_profile` checks `full_name`, `usn`, `department`, `year`, and `profile_private.phone` inside `create_listing`, `create_wanted`, and `create_offer`.
  - Rate limits (counting all rows incl. closed/expired/withdrawn): `create_listing` (**10 new/24h** & **10 active**), `create_wanted` (**5/24h**), `create_offer` (**20/24h**), `reveal_listing_contact` (**30 distinct reveals/24h**).
  - `update_listing_status` (`sold`/`closed`, clears images & returns paths), `renew_listing` (owner, active only, +30d, max 2 renewals), `clear_expired_listing_images`, `update_wanted_status` (`fulfilled`/`closed`), `withdraw_offer`, `reveal_listing_contact` (reads only owner's chosen non-empty methods from `profile_private`), `get_offers_for_wanted` (owner only; reads only responder's chosen non-empty methods), `expire_stale_market_posts()` (zero-arg lazy expiry), and `find_similar_listings` (`SECURITY INVOKER`, `pg_trgm`).

---

## 4. Routing Map (Phase 4)

| Route | Guard | Page / Behavior |
|---|---|---|
| `/login` | Public (redirects away if already authenticated) | Google OAuth sign-in + friendly `error_description` handling |
| `/onboarding` | Authenticated + `!onboarded` | Zod-validated profile completion form (`phone` -> `profile_private`) |
| `/` | Authenticated + Onboarded | Redirects to `/library` |
| `/library` | Authenticated + Onboarded | Academic Library Home (`Browse` / `My Uploads` / `Saved`, My Folders via `getSubjectsForProfile`, Browse other years switcher, PrepTracker entry) |
| `/library/subjects/:subjectId` | Authenticated + Onboarded | Subject Folder view (option sub-folders or resource list with search, type filter, sort by votes/newest) |
| `/library/upload` | Authenticated + Onboarded | Tree-selected resource upload form (multiple `%PDF-`-verified PDFs + multiple links) |
| `/library/resources/:resourceId` | Authenticated + Onboarded | Resource Detail (PDF signed-URL preview/open/download, upvote, bookmark, report, owner edit/delete) |
| `/library/resources/:resourceId/edit` | Authenticated + Onboarded | Owner edit form for existing resource & attachments |
| `/library/placement-prep` | Authenticated + Onboarded | PrepTracker Dashboard (Supabase `prep_progress` sync + per-uid offline cache) |
| `/library/placement-prep/dsa` | Authenticated + Onboarded | PrepTracker DSA Practice (`0 / 682` clean initial state) |
| `/library/placement-prep/development` | Authenticated + Onboarded | PrepTracker Development Roadmap |
| `/library/placement-prep/ai-tools` | Authenticated + Onboarded | PrepTracker AI & Tools Roadmap |
| `/library/placement-prep/cs-fundamentals` | Authenticated + Onboarded | PrepTracker CS Fundamentals |
| `/library/placement-prep/projects` | Authenticated + Onboarded | PrepTracker Flagship Projects |
| `/library/placement-prep/internships` | Authenticated + Onboarded | PrepTracker Internships & Drives |
| `/library/placement-prep/activity` | Authenticated + Onboarded | PrepTracker Daily Activity Log |
| `/library/placement-prep/settings` | Authenticated + Onboarded | PrepTracker Backup / Export / Appearance Settings |
| `/teammates` | Authenticated + Onboarded | Project Teammate Finder (`Teams` / `Students` with `Create Team & Invite` / `Inbox` / `My Teams`, 20/page pagination) |
| `/teammates/:teamId` | Authenticated + Onboarded | Team Detail (roster with teammate RVCE emails for accepted members via `get_team_member_contacts`, join request, owner edit/remove/transfer/delete, leave) |
| `/doubts` | Authenticated + Onboarded | Doubt-Solving Forum card feed (`For You` default / `All` / `My Doubts` / `My Answers` / `Unanswered`, infinite scroll 20/page, filters, Ask Doubt modal with similar doubts + PrepTracker prefill) |
| `/doubts/:doubtId` | Authenticated + Onboarded | Doubt Detail (pinned accepted answer, 2-level threaded replies, Realtime updates, votes, accept/unaccept, signed-URL attachments, edit/soft-delete, report) |
| `/marketplace` | Authenticated + Onboarded | Campus Marketplace (`Buy/Sell Board` / `Wanted` / `My Posts` / `My Offers`, 20/page infinite scroll, filters, post modals, lazy expiry, Show Contact reveal) |
| `/marketplace/listings/:listingId` | Authenticated + Onboarded | Listing Detail (gallery, specs/prices, Show Contact confirmation + reveal, owner Edit/Renew/Sold/Close + reveal log, Report, Safety Notice) |
| `/marketplace/wanted/:wantedId` | Authenticated + Onboarded | Wanted Detail ("I have this" offer form, owner incoming offers with chosen contact via `get_offers_for_wanted`, Fulfilled/Closed, Report, Safety Notice) |
| `/profile` | Authenticated + Onboarded | View & edit student profile, private phone, `looking_for_team`, portfolio projects + sign out |

---

## 5. Pending Migrations / Next Phases

- `0008`–`0009`: reserved for any Phase 0–2 patches
- `0011`–`0019`: reserved for Phase 3 Doubt Forum patches (`0010_doubts.sql` pushed)
- `0021`–`0029`: reserved for Phase 4 Marketplace patches (`0020_marketplace.sql` pushed)
- **Phase 5 (Polish & Moderation)**: `0030+` (notifications, admin moderation for `reports`, seed data, security audit)

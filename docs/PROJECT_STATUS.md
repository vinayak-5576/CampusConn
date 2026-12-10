# CampusConnect — Project Status & Agent Handoff

> Active handoff status snapshot for a fresh developer or AI agent. Read alongside [TEAM_HANDOFF.md](../TEAM_HANDOFF.md), [AGENTS.md](../AGENTS.md), and [SPEC.md](./SPEC.md).

---

## 1. Repository & Environment Topology

- **Git Repo Root**: `E:\Projects\CampusConnect\` (`origin`: `https://github.com/vinayak-5576/CampusConn.git`, branch `main`)
  - `AGENTS.md`, `README.md`, `.gitignore`, `.github/workflows/ci.yml`
  - `docs/`: `SPEC.md`, `PROJECT_STATUS.md`, `CAMPUSCONNECT_PLAN.md`
  - `supabase/`: `config.jsonc` and `migrations/` (`0001`–`0007`, `0010`, `0020`)
  - `assets/`: reference PDF (`internship-programs.pdf`), Excel syllabus (`Master DSA using GFG and Leetcode.xlsx`), CSV snapshot (`placement-prep-progress.csv`)
  - `web/`: Vite 6 + React 18 + TypeScript + Tailwind frontend
- **Vercel Root Directory**: `web` (SPA rewrite in `web/vercel.json`)
- **Live Production URL**: `https://campus-conn.vercel.app`
- **Supabase Project Ref**: `gbtrynputqvrqohnykkl` (configured in `web/.env.local` via `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, publishable/anon key only)

---

## 2. Phase Status

| Phase | Scope | Status | Notes |
|---|---|---|---|
| **0** | Foundation: RVCE Google OAuth lock, profiles, onboarding, app shell, PrepTracker relocation | **Done (verified)** | Deployed & verified with `@rvce.edu.in` + Gmail rejection |
| **1a** | Academic Library Framework: `subjects` tree, `resources`, `resource_items`, votes/bookmarks/reports, TUS PDF upload, browse/detail/edit UI | **Built, partially tested** | Initial upload hit Zod v4 `.uuid()` & HTTP 520 (fixed via hex regex + `tus-js-client`); Year 2 subjects fixed in `0005`. Full end-to-end & two-user tests still pending |
| **1b** | PrepTracker Supabase Persistence: `prep_progress` table, debounced sync, conflict backup, guest migration, Firebase removal | **Built, untested** | `npm run build` passed; two-account sync, offline conflict restore & guest migration not manually tested yet |
| **2** | Step 0 Privacy (`profile_private`) + Project Teammate Finder (`projects`, `teams`, `team_members`, `team_requests`, 8 RPCs + `0008` `get_team_member_contacts`, `Create Team & Invite` UI) | **Built, untested** | `0008_teammates_contact.sql` ready to push; `npm run build` passed; two-user & console security tests not manually run yet |
| **3** | Doubt-Solving Forum (`0010_doubts.sql`, `doubts`, `answers`, votes, `doubt-attachments`, Realtime, unified `report_content`, placement, For You, pg_trgm) | **Built, untested** | `0010_doubts.sql` pushed & `database.ts` regenerated; two-user & console QA pending |
| **4** | Peer-to-Peer Marketplace (`0020_marketplace.sql`: classifieds `listings`, `wanted_posts`, `offers`, `contact_reveals`, `market-images`, renewals, lazy expiry) | **Built, untested** | `0020_marketplace.sql` pushed to `gbtrynputqvrqohnykkl` & `database.ts` regenerated; two-user & console QA pending |
| **5** | Polish, Notifications, Admin Moderation & Audits (`0030+`) | **Not started** | — |

---

## 3. Database Migrations (`supabase/migrations/`)

- **Applied in production (`0001`–`0007`, `0010`, `0020`)**:
  1. `0001_profiles.sql` — Creates `public.profiles`, `handle_new_user()` trigger, and initial owner-update / authenticated-read RLS policies.
  2. `0002_domain_lock.sql` — Adds `enforce_rvce_email()` `BEFORE INSERT` trigger on `auth.users` rejecting non-`@rvce.edu.in` emails.
  3. `0003_profiles_grants.sql` — Adds explicit `GRANT USAGE` on `public` and `GRANT SELECT, UPDATE` on `public.profiles` for `authenticated`.
  4. `0004_library.sql` — Creates & seeds `subjects`, creates `resources`, `resource_items`, `resource_votes`, `resource_bookmarks`, `reports`, `resources_with_stats` view, atomic create/update RPCs, triggers, private `resources` storage bucket, and grants.
  5. `0005_fix_year2_subjects.sql` — Fixes Year 2 CSE-cluster branches (`ADLD` for `CSE`/`CSE-CY`/`CSE-DS`, `FCPS` for `CSE-AIML`, `Quantum Computing` for `CSE`/`CSE-AIML`/`CSE-DS`, `Cryptography` for `CSE-CY`).
  6. `0006_prep_progress.sql` — Creates `public.prep_progress` with `updated_at` trigger, owner-only RLS, and explicit grants.
  7. `0007_teammates.sql` — Splits `email` & `phone` into `public.profile_private`, adds `profiles.looking_for_team`, updates `handle_new_user()`, creates `projects`, `teams`, `team_members`, `team_requests`, directory views, and 8 `SECURITY DEFINER` RPCs.
  8. `0010_doubts.sql` — Creates Phase 3 doubt forum (`doubts` incl. `placement`, `answers`, `doubt_votes`, `answer_votes`, `doubt_attachments`), column-level `UPDATE` grants, protected-column triggers, `doubts_feed` & `answers_with_votes` views, `doubt-attachments` bucket, `SECURITY DEFINER` RPCs (incl. unified `report_content`), `get_for_you_feed`, `pg_trgm` + `find_similar_doubts`, and Realtime publication.
  9. `0020_marketplace.sql` — Creates Phase 4 classifieds & wanted board (`listings`, `wanted_posts`, `offers`, `contact_reveals`), column-level `UPDATE` grants, image-path & protected-column triggers, `listings_browse` / `wanted_browse` / `listing_reveals_view`, `market-images` bucket, Marketplace RPCs (profile completeness, rate limits, renewals, lazy expiry, `profile_private` reveal), and extended `report_content`.
- **Pending Push**:
  10. `0008_teammates_contact.sql` — Adds `SECURITY DEFINER` RPC `get_team_member_contacts(p_team_id)` so accepted members of a team (`team_members`) can read each other's RVCE `email` from `public.profile_private` (never `phone`).
- **Next Free Migration Number**:
  - `0009` (if patching Phases 0–2), `0011` (if patching Phase 3), `0021` (if patching Phase 4), or **`0030`** for Phase 5.

---

## 4. Existing Schema, RLS, RPCs & Storage Summary

### Tables
| Table | Purpose | Read (`authenticated`) | Write (`authenticated`) |
|---|---|---|---|
| `public.profiles` | Public student profile (`id`, `full_name`, `usn`, `department`, `year`, `bio`, `skills`, `avatar_url`, `looking_for_team`, `onboarded`, `created_at`) | All rows | `UPDATE` own row (`auth.uid() = id`); created by `handle_new_user()` |
| `public.profile_private` | Private student contact (`user_id` PK, `email`, `phone`, `updated_at`) | Own row only (`user_id = auth.uid()`) | `INSERT` / `UPDATE` own row only (`user_id = auth.uid()`) |
| `public.subjects` | Curriculum folder tree (`year`, `cycle`, `semester`, `branches`, `name`, `credits`, `parent_id`, `sort_order`) | All rows | None (migration-managed only) |
| `public.resources` | Uploaded library entries (`subject_id`, `type`, `title`, `description`, `tags`, `uploader_id`, `is_hidden`, `created_at`, `updated_at`) | `is_hidden = false` or own (`uploader_id = auth.uid()`) | `INSERT`/`UPDATE`/`DELETE` own row (`uploader_id = auth.uid()`); leaf `subject_id` enforced by trigger & RPC |
| `public.resource_items` | PDFs & links per resource (`kind`, `file_path`, `url`, `label`, `size_bytes`) | Items of readable resources | Owner of parent resource (`uploader_id = auth.uid()`); normally via atomic RPCs |
| `public.resource_votes` | Upvotes `(resource_id, user_id)` PK | All rows | `INSERT`/`DELETE` own row (`user_id = auth.uid()`) |
| `public.resource_bookmarks` | Saved bookmarks `(resource_id, user_id)` PK | Own rows only (`user_id = auth.uid()`) | `INSERT`/`DELETE` own row (`user_id = auth.uid()`) |
| `public.reports` | Content reports (`target_type`, `target_id`, `reporter_id`, `reason`, `status`) | **None** (admin read deferred to Phase 5) | **None** after `0010_doubts.sql` (`report_content` RPC only, max 20/user/day; unique `(target_type, target_id, reporter_id)`) |
| `public.prep_progress` | Per-user PrepTracker JSON (`user_id` PK, `data`, `updated_at`) | Own row only (`user_id = auth.uid()`) | `INSERT`/`UPDATE` own row only (`user_id = auth.uid()`) |
| `public.projects` | Student portfolio projects (`owner_id`, `title`, `description`, `tech`, `repo_url`, `live_url`) | All rows | `INSERT`/`UPDATE`/`DELETE` own rows (`owner_id = auth.uid()`) |
| `public.teams` | Project teams (`name`, `description`, `needed_skills`, `looking`, `max_size` 2..8, `owner_id`) | All rows | **Column-level `UPDATE`** (`name`, `description`, `needed_skills`, `looking`, `max_size`) & `DELETE` by `owner_id = auth.uid()`; `INSERT` via `create_team` RPC only; `owner_id` changed via `transfer_ownership` RPC only |
| `public.team_members` | Multi-team memberships `(team_id, user_id)` PK, `role`, `joined_at` | All rows | **None** (`GRANT SELECT` only; RPC-only) |
| `public.team_requests` | Join requests & invites (`kind`, `status`, `message`, `responded_at`) | Student (`user_id = auth.uid()`) or team owner | **None** (`GRANT SELECT` only; RPC-only; unique partial index on `(team_id, user_id)` where `status = 'pending'`) |
| `public.doubts` *(0010)* | Doubt forum questions (`title`, `body`, `category` incl. `placement`, `subject_id`, `tags`, `problem_url`, `my_approach`, `accepted_answer_id`, `is_deleted`, `last_activity_at`) | All rows (`[deleted]` in place) | **Column-level `UPDATE`** `(title, body, category, subject_id, tags, problem_url, my_approach)` by `author_id = auth.uid() AND is_deleted = false`; create/accept/delete via RPCs only |
| `public.answers` *(0010)* | Threaded answers/replies (`doubt_id`, `parent_id` max depth 2, `body`, `is_deleted`) | All rows (`[deleted]` in place) | **Column-level `UPDATE`** `(body)` by `author_id = auth.uid() AND is_deleted = false`; create/delete via RPCs only |
| `public.doubt_votes`, `public.answer_votes` *(0010)* | `+1` upvotes (`(user_id, target_id)` PK) | All rows | **None** (`GRANT SELECT` only; `toggle_vote` RPC only, no self-votes) |
| `public.doubt_attachments` *(0010)* | Attachments per doubt/answer (max 3, <= 5 MB, PNG/JPEG/WebP/PDF) | All rows | **None** (`GRANT SELECT` only; created/deleted via RPCs) |
| `public.listings` *(0020)* | Marketplace classifieds (`sell`/`rent`/`free`, prices `<= 1000000`, `images`, `contact_methods`, `renewal_count`) | All rows | **Column-level `UPDATE`** (editable fields, active & unexpired only); RPC-only create/status/renew |
| `public.wanted_posts` *(0020)* | Wanted board requests (`needed_by`, `urgent`, `accepts`, `budget <= 1000000`, `contact_methods`) | All rows | **Column-level `UPDATE`** (editable fields, open & unexpired only); RPC-only create/status |
| `public.offers` *(0020)* | Offers on wanted posts (`offer_type`, `price <= 1000000`, `contact_methods`, `status`) | Responder (`auth.uid()`) or post owner | **None** (`GRANT SELECT` only; `create_offer`/`withdraw_offer` RPCs only) |
| `public.contact_reveals` *(0020)* | Reveal log `(viewer_id, listing_id)` unique | Viewer (`auth.uid()`) or listing owner | **None** (`GRANT SELECT` only; `reveal_listing_contact` RPC only) |

### Views (`WITH (security_invoker = true)`)
- `public.resources_with_stats`: joins `resources`, `profiles`, `subjects` with `vote_count`, `item_count`, `has_voted`, `has_bookmarked`.
- `public.teams_directory`: joins `teams` and `profiles` (`owner_name`, `owner_usn`, `owner_department`, `owner_year`, `owner_avatar_url`) with `skills_search` and `member_count`.
- `public.students_directory`: filters `profiles` where `onboarded = true AND looking_for_team = true`; exposes public fields + `skills_search` (zero `email` or `phone`).
- `public.doubts_feed` *(0010)*: joins `doubts`, `profiles` (public fields only), `subjects` with `tags_text`, `problem_url`, `my_approach`, `first_image_path`, `answer_count`, `vote_count`, `attachment_count`, `has_accepted`, `my_vote`, `has_my_answer`.
- `public.answers_with_votes` *(0010)*: joins `answers`, `doubts`, `profiles` with `vote_count`, `my_vote`, `is_accepted`.
- `public.listings_browse`, `public.wanted_browse`, `public.listing_reveals_view` *(0020)*: marketplace browse views with dynamic expiry status, public owner fields only, `offer_count`, `reveal_count`, and owner-scoped reveal viewer names.

### RPCs
- **Library (`SECURITY INVOKER`)**: `create_resource_with_items(...)`, `update_resource_with_items(...)` — enforce leaf-only `subject_id`, item count (`1..20`), `^https?://` on links, and `auth.uid()::text || '/%.pdf'` prefix on `file_path`.
- **Teammates (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)**:
  `create_team`, `send_team_request`, `send_team_invite`, `respond_to_request` (locks `teams` row `FOR UPDATE`, checks `max_size`, auto-cancels remaining pending requests when full), `cancel_request`, `leave_team` (requires `transfer_ownership` if other members exist; deletes solo team), `remove_member`, `transfer_ownership` (syncs `teams.owner_id` & `team_members.role`), `get_team_member_contacts(p_team_id)` *(0008, returns teammate `(user_id, email)` from `profile_private` strictly for members in `team_members`)*.
- **Doubts & Reports (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)** *(0010)*:
  `create_doubt` (10/24h cap, enforces `problem_url` for placement), `create_answer` (40/24h cap, depth <= 2), `toggle_vote` (`+1`, no self-votes), `accept_answer`, `soft_delete_doubt` & `soft_delete_answer` (overwrite `[deleted]`, delete attachment rows & return paths), `report_content` (20/24h cap, `'resource' | 'doubt' | 'answer' | 'listing' | 'wanted' | 'offer'`).
- **Doubts Discovery (`SECURITY INVOKER`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)** *(0010)*:
  `get_for_you_feed` (reads only caller's `profiles`, excludes own/deleted doubts, ordered by `relevance_score desc, id`), `find_similar_doubts` (`pg_trgm` in `extensions`, min 8 chars, excludes deleted doubts).
- **Marketplace (`SECURITY DEFINER`, `SET search_path = public`, `REVOKE FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`)** *(0020)*:
  `create_listing` (10/24h + 10 active caps, complete profile), `update_listing_status` (`sold`/`closed`, clears images & returns paths), `renew_listing` (+30d, max 2), `clear_expired_listing_images`, `create_wanted` (5/24h cap, complete profile), `update_wanted_status` (`fulfilled`/`closed`), `create_offer` (20/24h cap, complete profile), `withdraw_offer`, `reveal_listing_contact` (30/24h cap, omits blank methods), `get_offers_for_wanted` (owner only, omits blank methods), `expire_stale_market_posts()`, plus `find_similar_listings` (`SECURITY INVOKER`).

### Storage Buckets
- **`resources`**: `public = false`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types = ['application/pdf']`.
- **`doubt-attachments`** *(0010)*: `public = false`, `file_size_limit = 5242880` (5 MB), `allowed_mime_types = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']`.
- **`market-images`** *(0020)*: `public = false`, `file_size_limit = 5242880` (5 MB), `allowed_mime_types = ['image/png', 'image/jpeg', 'image/webp']`.
- Policies on `storage.objects`: `SELECT` for all `authenticated`; `INSERT` / `DELETE` (and `UPDATE` on `resources`) restricted to `(storage.foldername(name))[1] = auth.uid()::text` plus allowed extension checks on insert.

### Curriculum (`public.subjects`) Seed State
- **Year 1 Physics Cycle** (`branches = '{}'`): Maths (4), Physics (4), AI (3), Core Subject (3 → C Programming, Mechanical, Civil, Electronics, Electrical), Elective (3 → same 5 children), English (1), Kannada (1), Idea Lab (1).
- **Year 1 Chemistry Cycle** (`branches = '{}'`): Maths (4), Chemistry (4), Programming Language (3 → Web Dev, Python, C++, Java), Elective (3 → C Programming, Mechanical, Electronics, Electrical, Civil), CAD (3), English (1), Indian Constitution (1), Yoga (1).
- **Year 2** (`semester = NULL`, `credits = NULL`): Maths, DSA, Operating Systems, Basket Course (→ Materials Science, Environmental Science, Bio-inspired), Design Thinking Lab (DTL) for `['CSE', 'CSE-AIML', 'CSE-CY', 'CSE-DS']`; `ADLD` for `['CSE', 'CSE-CY', 'CSE-DS']`; `FCPS (Fundamentals of Cyber Physical Systems)` for `['CSE-AIML']`; `Quantum Computing` for `['CSE', 'CSE-AIML', 'CSE-DS']`; `Cryptography` for `['CSE-CY']`.
- **Missing / Empty**: Year 2 non-CSE branches (`ISE`, `ECE`, `EEE`, etc.) and all of Years 3 and 4 have **no rows yet**.

---

## 5. Routing & Feature Ownership (`web/src/App.tsx`)

| Route | Component / Owner | Guard |
|---|---|---|
| `/login` | `web/src/features/auth/LoginPage.tsx` | Public (redirects if authenticated) |
| `/onboarding` | `web/src/features/auth/OnboardingPage.tsx` | `AuthGuard` (`requireOnboarded = false`) |
| `/` | Redirects to `/library` | `AuthGuard` (`requireOnboarded = true`) |
| `/library` | `web/src/features/library/LibraryHomePage.tsx` | Authenticated + Onboarded |
| `/library/subjects/:subjectId` | `web/src/features/library/SubjectFolderPage.tsx` | Authenticated + Onboarded |
| `/library/upload` | `web/src/features/library/UploadResourcePage.tsx` | Authenticated + Onboarded |
| `/library/resources/:resourceId` | `web/src/features/library/ResourceDetailPage.tsx` | Authenticated + Onboarded |
| `/library/resources/:resourceId/edit` | `web/src/features/library/UploadResourcePage.tsx` | Authenticated + Onboarded (owner check inside) |
| `/library/placement-prep` (+ `/dsa`, `/development`, `/ai-tools`, `/cs-fundamentals`, `/projects`, `/internships`, `/activity`, `/settings`) | `web/src/pages/*Page.tsx` (legacy root paths redirect here) | Authenticated + Onboarded |
| `/teammates` | `web/src/features/teammates/TeammatesPage.tsx` | Authenticated + Onboarded |
| `/teammates/:teamId` | `web/src/features/teammates/TeamDetailPage.tsx` | Authenticated + Onboarded |
| `/doubts` | `web/src/features/doubts/DoubtsPage.tsx` | Authenticated + Onboarded |
| `/doubts/:doubtId` | `web/src/features/doubts/DoubtDetailPage.tsx` | Authenticated + Onboarded |
| `/marketplace` (+ `/listings/:listingId`, `/wanted/:wantedId`) | `web/src/features/marketplace/MarketplacePage.tsx`, `ListingDetailPage.tsx`, `WantedDetailPage.tsx` | Authenticated + Onboarded |
| `/profile` | `web/src/features/profile/ProfilePage.tsx` | Authenticated + Onboarded |

---

## 6. Codebase Conventions & Patterns

- **Feature slice layout**: `web/src/features/<module>/` uses `types.ts` (derived from `src/types/database.ts`), `schemas.ts` (Zod v4 forms), `api.ts` (TanStack Query keys, queries, mutations, RPC wrappers), `components/`, and page components.
- **TanStack Query**: Query key factories (`LIBRARY_KEYS`, `TEAMMATES_KEYS`), errors thrown as `new Error(error.message)`, mutations invalidate the module's top-level key (`['library']`, `['teammates']`), views use `to*` mapper helpers so nullable view columns become strict non-null domain types.
- **RPC calls**: Typed directly via `supabase.rpc('<name>', { ... })` using generated `Database['public']['Functions']` types.
- **Storage uploads & signed URLs**:
  - PDFs upload via `tus-js-client` (`chunkSize: 6 MB`, retries `[0, 1000, 3000, 5000]`) to `https://<ref>.storage.supabase.co/storage/v1/upload/resumable` after `validatePdfFile()` verifies `.pdf`, MIME, `<= 10 MB`, and `%PDF-` header bytes.
  - Previews/downloads call `supabase.storage.from('resources').createSignedUrl(filePath, 3600)`.
  - Deletes remove DB rows first (`.delete().eq('id', id).select('id').single()`), then call `storage.from('resources').remove(paths)`.
- **PrepTracker Sync Engine (`web/src/lib/storage.ts`, `web/src/store/useAppStore.ts`)**:
  - Keyed strictly by `session.user.id` (never `'guest'` after login); `AuthContext.signOut()` awaits `flushAndClear()` before `supabase.auth.signOut()`, and `useTimerStore` ticks never mark prep data dirty.
  - Local cache `campusconnect_prep_<uid>` stores `{ version: 2, data, baseRemoteUpdatedAt, dirty }`.
  - Debounce `1.5s` (`maxWait: 10s`), flushes on `visibilitychange` (`hidden`) and `pagehide`, retries with exponential backoff (`2s..30s`) + `online` listener.
  - Conflict resolution compares `baseRemoteUpdatedAt !== remote.updated_at`: adopts remote, saves local under `campusconnect_prep_<uid>_conflict_backup`, and shows a dismissible restore banner in `AppLayout`.
  - One-time `campusconnect_prep_guest` migration runs only when the remote row is empty and clears the guest key only after a confirmed `upsert`.

---

## 7. Known Issues, Deviations & Gotchas

### Known Issues & Deviations from `CAMPUSCONNECT_PLAN.md`
1. **Manual two-user testing incomplete**: Phases 1a (post-TUS & `0005` fix), 1b, and 2 are built and pass `npm run build`, but still need live two-account verification in browser.
2. **Phase 1 split & no seed resources**: Phase 1 was split into 1a (Library framework with `subjects` tree instead of free-text dept/sem/subject, zero seed resources) and 1b (PrepTracker Supabase sync).
3. **`profile_private` introduced early**: Moved `email` and `phone` out of `profiles` in `0007_teammates.sql` instead of waiting for Phase 4.
4. **Offline script path mismatch**: `web/scripts/excel-to-json.ts` looks for `data/Master DSA using GFG and Leetcode.xlsx` (with spaces), whereas `web/data/` holds `Master_DSA_using_GFG_and_Leetcode.xlsx` and the spaced file is in `assets/`. Runtime uses `web/src/data/dsa.json` so the app is unaffected.
5. **Large main JS bundle**: `vite build` warns about `index-*.js` (~1.55 MB / ~360 KB gzipped) because feature routes are statically imported in `App.tsx`. Can be lazy-loaded in Phase 5.
6. **Rate limiting**: Not yet added to Phase 1a / Phase 2 RPCs (required for Phase 3+ per `AGENTS.md`).
7. **Legacy department normalization**: `RVCE_DEPARTMENTS` now uses `CSE-AIML`, `CSE-CY`, `CSE-DS`; `normalizeDepartment()` in `web/src/features/auth/schemas.ts` maps old `'AIML'`, `'CS-AIML'`, `'CS-CY'`, `'CS-DS'` strings.

### Critical Gotchas
- **Explicit `GRANT`s**: Always add `GRANT` statements in migrations (`cli_login_postgres` does not auto-grant `authenticated`).
- **Column-level `UPDATE` grants**: `teams` grants `UPDATE` only on `(name, description, needed_skills, looking, max_size)` — never include `owner_id` in client `.update()` calls.
- **`web/src/types/database.ts`**: Regenerated by `cmd /c "npx supabase gen types typescript --linked > web/src/types/database.ts"` from repo root; never put custom types inside it.
- **Zod v4**: Use `z.number({ message })` + `{ valueAsNumber: true }` for numeric `<select>` fields, and use an 8-4-4-4-12 hex regex instead of `.uuid()` when validating fixed seed UUIDs that lack RFC 4122 version/variant bits.
- **CLI Network**: `npx supabase db push --remote` may fail on campus/restricted Wi-Fi if ports `5432`/`6543` are blocked.
- **Deploy-order caveat**: `0007_teammates.sql` dropped `profiles.email` and `profiles.phone`; always deploy matching frontend builds alongside schema column drops.

---

## 8. Next Steps

1. **Manual QA**: Run the two-user + console-attack QA checklists for Phases 1–3 on `https://campus-conn.vercel.app` / `localhost:5173`.
2. **Phase 4 — P2P Marketplace (`0020_marketplace.sql`)**: `listings`, `listing_requests` state machine + overlap prevention, post-approval contact reveal from `profile_private`, Realtime chat.
3. **Phase 5 — Polish & Deploy (`0030+`)**: Notifications, admin moderation for `reports`, route code-splitting, full seed script, and security audit.

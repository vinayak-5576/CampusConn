# CampusConnect — Project Status & Agent Handoff

> Reference snapshot for the next AI agent or contributor. Read alongside [AGENTS.md](./AGENTS.md), [SPEC.md](./SPEC.md), and [CAMPUSCONNECT_PLAN.md](./CAMPUSCONNECT_PLAN.md).

---

## 1. Repository & Environment Topology

- **Git Repo Root**: `E:\Projects\CampusConnect\` (`origin`: `vinayak-5576/CampusConn`, branch `main`, latest commit `ae2b6ef`)
- **App Root**: `E:\Projects\CampusConnect\web\` (all app code, `package.json`, `AGENTS.md`, `SPEC.md`, `CAMPUSCONNECT_PLAN.md`, `supabase/`, and `.env.local` live here)
- **Live Production URL**: `https://campus-conn.vercel.app` (Vercel **Root Directory** = `web`, SPA rewrite in `web/vercel.json`)
- **Supabase Project Ref**: `gbtrynputqvrqohnykkl` (configured in `web/.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, using publishable/anon key only)

---

## 2. What Has Been Achieved So Far

### Step 1: PrepTracker Reset & Isolation
- Reset all 12 pre-completed items in `src/data/dsa.json` back to `"status": "pending"` and removed `"completedAt"` so every student starts at `0 / 682` (0%).
- Removed hardcoded personal Firebase config (`progressmap-7ee2b`) from `src/lib/firebase.ts`.
- Refactored `src/lib/storage.ts` and `src/store/useAppStore.ts` to isolate local progress per `uid` (`campusconnect_prep_${uid}`), defaulting to `guest` until Phase 1 connects Supabase `prep_progress`.

### Phase 0: Foundation (Complete, Pushed, Deployed & Verified)
- **Database Migrations (`web/supabase/migrations/`)**:
  - `0001_profiles.sql`: Created `public.profiles` (`id`, `email`, `full_name`, `usn` unique, `department`, `year` 1–4, `phone`, `bio`, `skills`, `avatar_url`, `onboarded`, `created_at`), enabled RLS (`SELECT` for `authenticated`, `UPDATE` own row only), and added `handle_new_user()` trigger on `auth.users`.
  - `0002_domain_lock.sql`: Added `enforce_rvce_email()` `BEFORE INSERT` trigger on `auth.users` rejecting any email not ending with `@rvce.edu.in`.
  - `0003_profiles_grants.sql`: Added explicit `GRANT USAGE ON SCHEMA public TO authenticated;` and `GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;` (plus `service_role` grant).
- **Live Types**: Generated `src/types/database.ts` from the linked Supabase project (`PostgrestVersion: "17.1"`). Helper aliases `Profile` and `ProfileUpdate` are exported from `src/lib/supabase.ts` so overwriting `src/types/database.ts` via CLI never breaks imports.
- **Auth, Guard & Onboarding (`src/features/auth/`, `src/features/profile/`)**:
  - `AuthContext.tsx` (`AuthProvider` + `useSession`) with TanStack Query (`@tanstack/react-query`) profile loading and automatic client-side sign-out fallback if an email is not `@rvce.edu.in`.
  - `LoginPage.tsx`: Google OAuth login with `hd: 'rvce.edu.in'` UX picker hint, plus URL query/hash `error_description` parsing that shows `"Only @rvce.edu.in accounts are allowed..."` if rejected by the DB trigger.
  - `AuthGuard.tsx`: Redirects unauthenticated users to `/login` and un-onboarded users (`onboarded === false`) to `/onboarding`.
  - `OnboardingPage.tsx` & `ProfilePage.tsx`: Validated with Zod (`zod` v4) + React Hook Form (`schemas.ts`), including RVCE USN regex, department selector, year (1–4), 10-digit Indian phone number, bio, and `SkillsInput.tsx` tag input.
- **CampusConnect App Shell & Embedded PrepTracker**:
  - Updated `Header.tsx`, `Sidebar.tsx`, `MobileNav.tsx`, and `AppLayout.tsx` using the Navy (`#14233B`), Cream (`#F4EEE3`), Coral (`#F2685B`) design system with light/dark mode.
  - Added `LibraryHomePage.tsx` (`/library`) featuring the **CSE • Exams & Placement Prep** entry into PrepTracker, plus coming-soon pages for Teammates (`/teammates`), Doubts (`/doubts`), and Marketplace (`/marketplace`).
  - Relocated all PrepTracker routes under `/library/placement-prep/*` (`dsa`, `development`, `ai-tools`, `cs-fundamentals`, `projects`, `internships`, `activity`, `settings`) with legacy redirects in `App.tsx`, updated internal routes in `useAppStore.ts` and `DashboardPage.tsx`, and kept all `src/data/*` datasets intact.

---

## 3. Current Application Capabilities

Right now, a user visiting `https://campus-conn.vercel.app` (or `http://localhost:5173`) can:
1. Sign in with Google restricted strictly to `@rvce.edu.in` accounts (enforced by Postgres trigger + client check).
2. Complete student onboarding (Full Name, unique RVCE USN, Department, Year, Phone, Skills, Bio) and edit their profile or sign out on `/profile`.
3. Navigate the responsive CampusConnect shell (desktop collapsible sidebar + mobile bottom tabs) across `/library`, `/teammates`, `/doubts`, `/marketplace`, and `/profile`.
4. Use the full **PrepTracker** suite inside `/library/placement-prep/*` (682 DSA problems starting at 0%, Dev & AI Tools milestone roadmaps, CS Fundamentals, Flagship Projects, Internships & Drives tracker, Study Timer with PiP, Daily Activity Log, Dark/Light theme, JSON backup/import, CSV & Excel `.xlsx` export) persisted locally per browser.

---

## 4. Critical Notes & Guardrails for the Next Agent

1. **Always add explicit `GRANT` statements in new SQL migrations**:
   Supabase CLI v3 (`npx supabase db push --remote`) runs as `cli_login_postgres`, so new tables do **not** automatically inherit `authenticated` role permissions. Every table/function/sequence created in future migrations MUST include explicit least-privilege `GRANT` statements for `authenticated` (with RLS enforcing row ownership).
2. **Next Migration Number**: Start Phase 1 at **`0004_library.sql`** (since `0003_profiles_grants.sql` already exists).
3. **Never put custom exports inside `src/types/database.ts`**:
   That file is overwritten by `cmd /c "npx supabase gen types typescript --linked > src/types/database.ts"`. Put derived table row/insert/update type aliases in `src/lib/supabase.ts` or feature-specific `types.ts` files.
4. **PrepTracker Migration Pending (Phase 1)**:
   - `firebase` (`^13.4.0`) is still in `web/package.json` and `src/lib/firebase.ts` / `src/lib/storage.ts` still use `localStorage` (`guest` uid by default).
   - In Phase 1, migrate `src/lib/storage.ts` to sync with Supabase `prep_progress` (`user_id = session.user.id`), migrate local cache keys from `guest` to the Supabase `user.id`, debounce writes, and remove the `firebase` dependency.
5. **Zod v4 Note**:
   `zod@^4.6.7` is installed. For numeric `<select>` fields in React Hook Form, use `z.number({ message: '...' })` with `{ valueAsNumber: true }` in `register(...)` rather than `z.coerce.number()` to avoid `unknown` resolver input-type mismatches in strict `tsc -b`.
6. **CLI Network Note**:
   Restricted campus/ISP Wi-Fi may block outbound Postgres ports `5432`/`6543` for `npx supabase db push --remote`; run `db push --remote` on an unrestricted network/mobile hotspot.

---

## 5. Remaining Roadmap (From `CAMPUSCONNECT_PLAN.md`)

- **Phase 1 — Academic Resource Library (`0004_library.sql`)**: `resources`, `resource_items`, `resource_votes`, `resource_bookmarks`, `reports`, `prep_progress`, `resources` storage bucket (PDF <= 10 MB), browse/filter/upload/detail UI, PrepTracker Supabase migration & Firebase removal, ~20 seeded resources.
- **Phase 2 — Project Teammate Finder**: `projects`, `teams`, `team_members`, `team_requests`, `accept_team_request` RPC, search by skill/dept/year, inbox.
- **Phase 3 — Doubt-Solving Forum**: `doubts`, `answers` (threaded `parent_id`), `votes`, `attachments` bucket, Realtime updates, accepted answer.
- **Phase 4 — Peer-to-Peer Marketplace**: `listings`, `listing_requests` state machine + overlap prevention, `messages` Realtime chat, profile completeness + post-approval contact reveal.
- **Phase 5 — Polish & Deploy**: `notifications`, admin report moderation, loading/empty/error + mobile responsive audits, full seed script, RLS/storage security review, README update.

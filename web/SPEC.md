# CampusConnect — Technical Specification (`SPEC.md`)

> Single source of truth for schema, RLS policies, routes, and architectural decisions. Kept updated after every phase.

---

## 1. Architecture & Stack

- **App Root**: `web/` (`E:\Projects\CampusConnect\web`)
- **Frontend**: React 18, TypeScript (strict), Vite, Tailwind CSS v3 (Navy `#14233B`, Cream `#F4EEE3`, Coral `#F2685B`, dark/light mode), React Router v6, Lucide icons
- **State & Forms**:
  - **TanStack Query**: server state (profiles, modules)
  - **Zustand**: UI state & existing PrepTracker local store (`useAppStore`, `useTimerStore`)
  - **Zod + React Hook Form**: form validation
- **Backend**: Supabase (Auth, Postgres, Storage, Realtime)
- **Hosting & Deployment**: **Deploy to Vercel right after Phase 0** (set Vercel **Root Directory** to `web`, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, keep `web/vercel.json` SPA rewrite `"/(.*)" -> "/index.html"`).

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

### Phase 0: `public.profiles` (`0001_profiles.sql`)

| Column | Type | Constraints / Default | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth UID |
| `email` | `text` | `NOT NULL` | `@rvce.edu.in` enforced on `auth.users` |
| `full_name` | `text` | nullable | Pre-filled from Google metadata |
| `usn` | `text` | `UNIQUE` | Uppercase student USN (e.g. `1RV23CS001`) |
| `department` | `text` | nullable | RVCE department code (e.g. `CSE`, `ISE`, `ECE`) |
| `year` | `int` | `CHECK (year BETWEEN 1 AND 4)` | Year of study |
| `phone` | `text` | nullable | Required in onboarding (used later in Marketplace post-approval) |
| `bio` | `text` | nullable | Short student bio |
| `skills` | `text[]` | `DEFAULT '{}'` | Skill tags |
| `avatar_url` | `text` | nullable | Pre-filled from Google metadata |
| `onboarded` | `boolean` | `DEFAULT false` | Set `true` on onboarding completion |
| `created_at` | `timestamptz` | `DEFAULT now()` | Account creation time |

**Triggers**:
- `on_auth_user_created` (`AFTER INSERT ON auth.users`): inserts row into `public.profiles`.
- `enforce_rvce_email` (`BEFORE INSERT ON auth.users`, `0002_domain_lock.sql`): rejects non-`@rvce.edu.in` emails.

**Grants (`0003_profiles_grants.sql`)**:
- Explicit least-privilege Postgres grants: `GRANT USAGE ON SCHEMA public TO authenticated;` and `GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;` (required when migrations are pushed via Supabase CLI v3's temporary `cli_login_postgres` role).

**RLS Policies (`public.profiles`)**:
- RLS enabled (`ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY`).
- `profiles readable by authenticated` (`SELECT`, `TO authenticated`, `USING (true)`): logged-in RVCE peers can view student profiles across modules.
- `users update own profile` (`UPDATE`, `TO authenticated`, `USING (auth.uid() = id) WITH CHECK (auth.uid() = id)`): students can edit only their own profile.
- No direct client `INSERT` or `DELETE` policies; rows are created by `handle_new_user()` and removed via `ON DELETE CASCADE` on `auth.users`.

---

## 4. Routing Map (Phase 0)

| Route | Guard | Page / Behavior |
|---|---|---|
| `/login` | Public (redirects away if already authenticated) | Google OAuth sign-in + friendly `error_description` handling |
| `/onboarding` | Authenticated + `!onboarded` | Zod-validated profile completion form |
| `/` | Authenticated + Onboarded | Redirects to `/library` |
| `/library` | Authenticated + Onboarded | Academic Library home (Phase 1 preview + CSE Placement Prep entry) |
| `/library/placement-prep` | Authenticated + Onboarded | PrepTracker Dashboard (local per-uid cache until Phase 1 Supabase sync) |
| `/library/placement-prep/dsa` | Authenticated + Onboarded | PrepTracker DSA Practice (`0 / 682` clean initial state) |
| `/library/placement-prep/development` | Authenticated + Onboarded | PrepTracker Development Roadmap |
| `/library/placement-prep/ai-tools` | Authenticated + Onboarded | PrepTracker AI & Tools Roadmap |
| `/library/placement-prep/cs-fundamentals` | Authenticated + Onboarded | PrepTracker CS Fundamentals |
| `/library/placement-prep/projects` | Authenticated + Onboarded | PrepTracker Flagship Projects |
| `/library/placement-prep/internships` | Authenticated + Onboarded | PrepTracker Internships & Drives |
| `/library/placement-prep/activity` | Authenticated + Onboarded | PrepTracker Daily Activity Log |
| `/library/placement-prep/settings` | Authenticated + Onboarded | PrepTracker Backup / Export / Appearance Settings |
| `/teammates` | Authenticated + Onboarded | Coming Soon placeholder (Phase 2) |
| `/doubts` | Authenticated + Onboarded | Coming Soon placeholder (Phase 3) |
| `/marketplace` | Authenticated + Onboarded | Coming Soon placeholder (Phase 4) |
| `/profile` | Authenticated + Onboarded | View & edit student profile + sign out |

---

## 5. Pending Migrations / Next Phases

- **Phase 1**: `0004_library.sql` (`resources`, `resource_items`, `resource_votes`, `resource_bookmarks`, `reports`, `prep_progress`) + `resources` storage bucket + migrate `src/lib/storage.ts` from `guest`/localStorage-only to Supabase `prep_progress` keyed by `session.user.id` and remove Firebase package.
- **Phase 2**: `0004_teammates.sql`
- **Phase 3**: `0005_doubts.sql`
- **Phase 4**: `0006_marketplace.sql`
- **Phase 5**: Notifications, moderation/admin reports, seed data, full RLS/security audit.

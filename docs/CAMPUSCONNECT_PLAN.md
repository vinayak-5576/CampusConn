# CampusConnect: Build Plan

A multi-user platform for RVCE students. Login with college mail only (`@rvce.edu.in`). Four modules in one website, backed by a real database, file storage and authentication.

**Starting point:** PrepTracker (placement prep app) is already cloned into the DTL project folder. This plan builds *on top of that folder*. We do not start a new project.

---

## 1. Goals

- Students create accounts with Google, restricted to `@rvce.edu.in`.
- Every student has a profile (name, USN, department, year, skills, projects).
- Four modules, all multi-user and persistent:
  1. **Academic Resource Library**: PDFs and links for exams and placements (PrepTracker lives here).
  2. **Project Teammate Finder**: find people or teams by skill, send/accept requests.
  3. **Doubt-Solving Forum**: academic / research / project doubts with threaded conversations.
  4. **Peer-to-Peer Marketplace**: rent, borrow, lend, share items with an approval flow.
- All data stored in the backend: profiles, posts, conversations, files, item details.
- Free-tier hosting only.

---

## 2. Key decisions

| Decision | Choice | Why |
|---|---|---|
| Backend | **Supabase** (Auth + Postgres + Storage + Realtime) | Data is relational (users, teams, requests, answers, bookings). Free tier includes Google login, file storage and row-level security. |
| Not Firebase | Firestore is awkward for relational data. Firebase Storage may now require the paid plan (verify before relying on it). | |
| Auth timing | **Thin auth + profiles first (Phase 0)**, full polish last | Every table needs `user_id` and every security rule depends on who is logged in. Retrofitting auth later causes the most bugs. |
| Module order | Library → Teammates → Doubts → Marketplace | Your chosen order. Marketplace has the top survey priority (38.6%), so start it by the midpoint and do not leave it for the last 2 days. |
| Domain lock | Database trigger **plus** frontend check | Google's `hd` parameter only hides other accounts in the picker and can be bypassed. |
| Server state | TanStack Query | Caching, loading and error states for free. |
| UI state | Zustand (UI only) | Keep existing store style, but server data does not live here. |
| Validation | Zod | One schema per form. |
| Hosting | Vercel (frontend) | Free tier. |

**Supabase caveat:** free projects pause after about a week of inactivity. Open the project before any demo or review.

---

## 3. Tech stack

- React 18 + TypeScript + Vite
- Tailwind CSS v3, design system: Navy `#14233B`, Cream `#F4EEE3`, Coral `#F2685B`, dark/light mode, Lucide icons
- React Router v6
- TanStack Query, Zustand, Zod
- Supabase JS client
- Recharts and SheetJS (already used by PrepTracker)
- Vercel for deploy

---

> **Note:** Original build plan retained for roadmap context. Implemented schemas, repo layout, and migration numbering in Sections 4, 6.2, 7, 8, and 9–11 have evolved — see [SPEC.md](./SPEC.md) and [PROJECT_STATUS.md](./PROJECT_STATUS.md) as the current source of truth.

---

## 4. Repo layout (target)

> *Superseded by [SPEC.md](./SPEC.md) & [PROJECT_STATUS.md](./PROJECT_STATUS.md): the repo root now separates `AGENTS.md`, `README.md`, `docs/`, `supabase/`, `assets/`, and `web/` (Vite app root & Vercel Root Directory).*

```
/ (existing cloned PrepTracker folder)
├─ AGENTS.md                  # rules for the AI agent
├─ SPEC.md                    # schema + decisions (kept up to date)
├─ supabase/
│  ├─ migrations/             # every schema change as a .sql file
│  └─ seed.sql
├─ src/
│  ├─ lib/supabase.ts
│  ├─ types/database.ts       # generated from the DB
│  ├─ features/
│  │  ├─ auth/
│  │  ├─ library/             # includes placement-prep (old PrepTracker)
│  │  ├─ teammates/
│  │  ├─ doubts/
│  │  ├─ marketplace/
│  │  └─ profile/
│  ├─ components/             # shared UI
│  └─ routes/
└─ .env.local                 # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
```

Routes:

```
/login  /onboarding  /profile
/library  /library/placement-prep/*  (old /dsa, /development, /ai-tools, /cs-fundamentals, /projects, /internships)
/teammates  /doubts  /marketplace
```

---

## 5. Phases overview

| Phase | What | Done when |
|---|---|---|
| 0 | Foundation: Supabase, Google login locked to RVCE, profiles, app shell, rules files | 2 test accounts can log in and a non-RVCE Gmail is rejected |
| 1 | Academic Library (+ PrepTracker embedded, Firebase removed) | Upload PDFs/links, filter, bookmark, vote, placement progress saved per user |
| 2 | Teammate Finder | Search by skill, send request, accept/decline, team forms |
| 3 | Doubt Forum | Post, answer, thread, accept answer, attachments, realtime |
| 4 | P2P Marketplace | Listing, request, approve, return flow, chat |
| 5 | Polish and deploy | Notifications, moderation, seed data, security review, live on Vercel |

---

## 6. Phase 0: Foundation

### 6.1 Setup checklist (manual, do once)

**Supabase**
1. Create a project at supabase.com. Save the project URL and anon key.
2. Authentication → Providers → enable Google.
3. Authentication → URL Configuration: add `http://localhost:5173` and your future Vercel URL as redirect URLs.

**Google Cloud**
1. Create a project → APIs & Services → OAuth consent screen (External, add test users while testing).
2. Credentials → Create OAuth Client ID (Web). Authorized redirect URI: the callback URL shown in the Supabase Google provider page.
3. Paste Client ID and Secret into Supabase.

**Local**
1. `npm i @supabase/supabase-js @tanstack/react-query zod react-hook-form @hookform/resolvers`
2. Install the Supabase CLI; `supabase init`, `supabase link`.
3. Add `.env.local` with the two `VITE_` keys. Never commit it. Never use the service-role key in frontend code.

### 6.2 Migrations

> *Superseded by [SPEC.md](./SPEC.md): `0003_profiles_grants.sql` added explicit `GRANT`s, and `0007_teammates.sql` moved `email` and `phone` out of `profiles` into owner-only `profile_private` and added `looking_for_team`.*

**`0001_profiles.sql`**

```sql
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

-- any logged-in user can read profiles (needed for teammate search, doubts)
create policy "profiles readable by authenticated"
  on public.profiles for select to authenticated using (true);

-- users can only edit their own profile
create policy "users update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'avatar_url');
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

**`0002_domain_lock.sql`**

```sql
create or replace function public.enforce_rvce_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or lower(new.email) not like '%@rvce.edu.in' then
    raise exception 'Only @rvce.edu.in accounts are allowed';
  end if;
  return new;
end; $$;

create trigger enforce_rvce_email
  before insert on auth.users
  for each row execute function public.enforce_rvce_email();
```

> Test this immediately with a personal Gmail. If the trigger is not firing, the rule is not enforced.

### 6.3 Frontend work

- Supabase client, `QueryClientProvider`, auth context (`useSession`).
- `/login` page with "Continue with Google". After login, also check email suffix in the client and sign out if it does not match (second layer).
- `AuthGuard` wrapper for all routes. If not onboarded, redirect to `/onboarding`.
- Onboarding form (Zod): full name, USN, department, year, phone, skills (tag input).
- App shell: desktop sidebar and mobile bottom tabs for Library, Teammates, Doubts, Marketplace, Profile. Unbuilt modules show a "coming soon" page.
- Move PrepTracker routes under `/library/placement-prep`. Do not migrate its data yet.

### 6.4 Done when

- Login with an RVCE account works and creates a profile row.
- Login with a non-RVCE Gmail fails.
- Logged-out users cannot open any route except `/login`.
- Two accounts exist for testing from here on.

---

## 7. Phase 1: Academic Resource Library

> *Superseded by [SPEC.md](./SPEC.md): split into **Phase 1a** (`0004_library.sql`, `0005_fix_year2_subjects.sql` — curriculum-as-data `subjects` tree with `subject_id`, zero seed resources, TUS PDF uploads) and **Phase 1b** (`0006_prep_progress.sql` — `prep_progress` sync + Firebase removal).*

### 7.1 Schema (`0003_library.sql`)

```
resources:
  id, title, description, department, semester, subject,
  type (notes | pyq | ppt | book | placement | link),
  tags text[], uploader_id -> profiles, created_at, is_hidden

resource_items:        -- many files/links per resource
  id, resource_id -> resources (cascade), kind (file | link),
  file_path (storage path) , url, label, size_bytes

resource_votes:        (resource_id, user_id) primary key
resource_bookmarks:    (resource_id, user_id) primary key
reports:               id, target_type, target_id, reporter_id, reason, status, created_at
prep_progress:         user_id primary key, data jsonb, updated_at
```

**RLS**
- `resources`, `resource_items`: any authenticated user can read; insert with `uploader_id = auth.uid()`; update/delete only owner.
- `resource_votes`, `resource_bookmarks`: user can insert/delete only rows where `user_id = auth.uid()`.
- `reports`: insert as self; no read except admin (Phase 5).
- `prep_progress`: user can read/write only own row.

**Storage:** bucket `resources`, public read or signed URLs, PDF only, 10 MB max, upload path `{user_id}/{uuid}.pdf`, policy: users can write only inside their own `{user_id}/` folder.

### 7.2 UI

- Browse page with filters (department, semester, subject, type), search, sort by votes / newest.
- Upload form: multiple PDFs and multiple external links per resource.
- Detail page: PDF preview / download, upvote, bookmark, report.
- Tabs: Browse, My uploads, Saved.
- Library home has the structure: CSE → Exams & Placement Prep → opens PrepTracker.

### 7.3 PrepTracker migration

- Replace Firebase persistence (`src/lib/storage.ts`) with Supabase: load/save `prep_progress.data` for the logged-in user.
- Keep the same Zustand store shape so none of the pages break.
- Keep JSON import/export and the Excel/CSV export.
- Debounce saves (e.g. 1 to 2 s). Keep localStorage as an offline cache.
- Remove the Firebase dependency and env keys.
- Static datasets (DSA, development, AI tools, CS fundamentals, internships) stay in code.

### 7.4 Done when

- Upload a PDF and a link in one resource; both show on detail page.
- User B cannot edit or delete user A's resource.
- Wrong file type and over-10MB files are rejected.
- PrepTracker progress is saved per user and survives logout/login on another device.

---

## 8. Phase 2: Project Teammate Finder

> *Superseded by [SPEC.md](./SPEC.md): implemented in `0007_teammates.sql` with `profile_private`, `looking_for_team`, column-level `UPDATE` grants on `teams`, RPC-only `team_members` & `team_requests`, paginated directory views, and 8 `SECURITY DEFINER` RPCs.*

### 8.1 Schema (`0004_teammates.sql`)

```
projects:        id, owner_id, title, description, tech text[], repo_url, live_url
teams:           id, name, description, needed_skills text[], looking boolean, max_size, owner_id, created_at
team_members:    (team_id, user_id) primary key, role, joined_at
team_requests:   id, team_id, user_id (the student), kind (invite | request),
                 status (pending | accepted | declined | cancelled), message, created_at
```

**RLS**
- `projects`: read all; write only owner.
- `teams`: read all; create as owner; update only owner.
- `team_members`: read all; no direct client insert (done only through the accept function).
- `team_requests`: visible only to the student and the team owner; insert as self (request) or as team owner (invite); status updates only by the receiving side.

**Accept function:** a Postgres function `accept_team_request(request_id)` that checks permissions, checks team not full, inserts into `team_members` and updates the request, all in one transaction.

### 8.2 UI

- Profile page: skills and projects (add/edit/delete).
- Create team: name, description, needed skills, "looking for members" toggle.
- Browse teams, search by skill.
- Browse solo students, search by skill, department, year.
- Send request to a team, or invite a student.
- Inbox: incoming and outgoing, accept / decline / cancel.

### 8.3 Edge cases to handle

- Duplicate pending requests (unique partial index).
- Requesting your own team.
- Team already full.
- Already a member.
- Leaving a team; owner leaving (transfer ownership first).

### 8.4 Done when

- Student A creates a team, student B requests, A accepts, B appears in members.
- Duplicate requests are blocked in the database, not just the UI.

---

## 9. Phase 3: Doubt-Solving Forum

> *Migration range updated per [AGENTS.md](../AGENTS.md): Phase 3 uses `0010`–`0019` (instead of `0005_doubts.sql`) and must include RPC rate limits, soft delete, and server-side pagination.*

### 9.1 Schema (`0005_doubts.sql`)

```
doubts:       id, author_id, title, body, category (academic | research | project),
              subject, tags text[], accepted_answer_id, is_deleted, created_at
answers:      id, doubt_id, author_id, body, parent_id (for threaded replies),
              is_deleted, created_at
votes:        (user_id, target_type, target_id) primary key, value
attachments:  id, doubt_id, answer_id, file_path, mime, size_bytes
```

**RLS**
- Read: all authenticated.
- Insert as self; edit / soft-delete only by author.
- `accepted_answer_id` can be set only by the doubt's author (use a function or column-level check).
- Storage bucket `doubt-attachments`: images and PDF, size limit, own-folder write.

### 9.2 UI

- Feed with category filter, subject, search, sort.
- Detail page: threaded conversation, voting, accept answer, attachments.
- "My doubts" and "My answers".
- Supabase Realtime subscription on the detail page for new answers.
- Report button; soft delete instead of hard delete.

### 9.3 Done when

- A posts, B answers, A accepts; others cannot accept.
- New answers appear live without refresh.
- Attachments upload and open correctly.

---

## 10. Phase 4: P2P Marketplace

> **SUPERSEDED by [SPEC.md](./SPEC.md#phase-4-peer-to-peer-campus-marketplace-0020_marketplacesql)**: Replaced by a classifieds board + wanted board (`listings`, `wanted_posts`, `offers`, `contact_reveals` in `0020_marketplace.sql`) with no booking system, no payment handling, lazy expiry, renewals, and RPC-only contact reveals from `profile_private`.

### 10.1 Schema (`0006_marketplace.sql`)

```
listings:          id, owner_id, title, description, category,
                   mode (rent | lend | share), price, deposit, condition,
                   images text[] (max 4), available_from, available_to,
                   status (available | booked | unavailable), created_at
listing_requests:  id, listing_id, requester_id, start_date, end_date, note,
                   status (pending | approved | active | returned | declined | cancelled)
messages:          id, request_id, sender_id, body, created_at
```

**State machine**

```
pending -> approved -> active -> returned
   |          |
   +-> declined / cancelled
```

- Only the owner can approve, decline, mark active, mark returned.
- Only the requester can cancel (while pending or approved).
- Approving checks for overlapping approved/active bookings on the same listing (exclusion constraint on a date range, or an RPC).

**Rules**
- Both lender and borrower must have a complete profile (name, USN, department, year, phone) before posting or requesting. Enforce in the database function, not only the UI.
- Phone and contact details are visible to the other party only after approval.
- Messages readable only by the owner and the requester of that request.

### 10.2 UI

- Browse and filter listings (mode, category, price, availability).
- Create listing with up to 4 images.
- Request flow with dates.
- Owner view: approve / decline / mark returned.
- Per-request chat with Realtime.
- My listings, My requests.

### 10.3 Done when

- Full flow works with two accounts: list → request → approve → active → returned.
- Overlapping bookings are rejected by the database.
- Contact details stay hidden before approval.

---

## 11. Phase 5: Polish and deploy

> *Migration range updated per [AGENTS.md](../AGENTS.md): Phase 5 uses `0030+`.*

- `notifications` table and bell icon (new request, answer, approval, message).
- Admin / moderation view for `reports` (admin flag on profiles, enforced by RLS).
- Empty, loading and error state audit on every page.
- Mobile responsive audit.
- Full seed script (about 20 resources, sample teams, doubts, listings).
- Vercel deployment: env vars, add the Vercel URL to Supabase redirect URLs and Google OAuth.
- Security review: list every table, confirm RLS is enabled and every policy is intentional; review storage policies.
- Update README with setup and demo steps.

---

## 12. Rules that prevent most bugs

1. RLS on every table from day one. No exceptions.
2. Every schema change is a migration file. No manual dashboard edits.
3. Regenerate TS types after every migration (`supabase gen types typescript --linked > src/types/database.ts`).
4. Never put the service-role key in the frontend.
5. Storage: restricted file types, max sizes, files under `{user_id}/` paths.
6. Multi-step writes (accept request, approve booking) go in Postgres functions, not two client calls.
7. Every fetch has loading, empty and error states.
8. Validate all forms with Zod, and enforce important rules in the DB too.
9. One phase per chat in Antigravity. Finish, test, commit, then start a fresh chat.
10. Keep `SPEC.md` updated so the agent stays consistent.
11. Always ask the agent for a plan first, review it, then approve.

---

## 13. Workflow per phase

1. Paste the phase prompt. Review the plan the agent gives. Fix anything wrong. Approve.
2. Let it build.
3. Run the app and test with **two accounts in two browsers** (one normal, one incognito).
4. Try to break it: edit someone else's row, upload a wrong file type, double-click submit, open a page logged out.
5. Fix bugs by giving the agent the **exact error, the file, and expected vs actual behaviour**.
6. Commit. Then start the next phase in a new chat.

---

## 14. Prompts for Antigravity

### Prompt 0a: Rules file (save as `AGENTS.md`)

```
Project: CampusConnect, a multi-user platform for RVCE students (academic library, teammate finder, doubt forum, P2P marketplace).
Existing code: this repo started as PrepTracker (single-user placement prep app, React/Vite/TS/Tailwind, Firebase). We are evolving it, not starting over.
Stack: React 18 + TypeScript + Vite + Tailwind + React Router v6 + TanStack Query + Zustand (UI state only) + Zod + Supabase (Auth, Postgres, Storage, Realtime).
Design system: Navy #14233B, Cream #F4EEE3, Coral #F2685B, dark/light mode, Lucide icons, desktop sidebar + mobile bottom tabs.
Rules:
- All DB changes go in /supabase/migrations as SQL files. Never assume manual dashboard changes.
- Every table has RLS enabled with explicit policies. Explain each policy.
- Never use the service-role key in client code.
- Use generated Supabase types. No `any`.
- Every data fetch has loading, empty and error states.
- Validate all forms with Zod; enforce critical rules in the DB too.
- Multi-step writes go in Postgres functions (RPC), not multiple client calls.
- Before coding any feature: write a short plan and wait for my approval.
- After coding: list what to test manually, including a test with two different users.
- Keep SPEC.md updated with schema and decisions.
- Do not touch unrelated files. Do not delete existing PrepTracker data files.
```

### Prompt 0b: Foundation

```
Read AGENTS.md. This repo is the existing PrepTracker app. Restructure it into CampusConnect. Phase 0 scope only:
1. Plan first. Show folder structure and migration plan, wait for my approval.
2. Set up the Supabase client, env vars, TanStack Query.
3. Migration: `profiles` table + trigger that auto-creates a profile on signup.
4. Migration: BEFORE INSERT trigger on auth.users that raises an exception unless email ends with '@rvce.edu.in'.
5. Google OAuth login page + auth guard for all routes + onboarding form (name, USN, department, year, phone, skills) validated with Zod. Also sign out client-side if the email is not @rvce.edu.in.
6. App shell with sidebar/bottom tabs: Library, Teammates, Doubts, Marketplace, Profile. Unbuilt modules show a "coming soon" page.
7. Move PrepTracker routes under /library/placement-prep, but do not migrate its data yet.
8. Create SPEC.md with the schema so far.
Give me a Supabase + Google Cloud OAuth setup checklist and a manual test list.
```

### Prompt 1: Academic Library

```
Phase 1: Academic Resource Library. Plan first, then wait for approval.
- Migrations: resources, resource_items, resource_votes, resource_bookmarks, reports, prep_progress, and a storage bucket `resources` (PDF only, 10MB max, path {user_id}/...). RLS: any logged-in user reads; only the owner edits/deletes; users vote/bookmark as themselves; prep_progress readable/writable only by its owner.
- UI: browse with filters (department, semester, subject, type: notes/PYQ/PPT/book/placement/link), search, sort by votes/newest. Upload form allowing multiple PDFs AND multiple external links per resource. Detail page with PDF preview/download, upvote, bookmark, report. "My uploads" and "Saved" tabs.
- Placement Prep: CSE → Exams & Placement Prep opens the existing PrepTracker. Replace its Firebase persistence with the `prep_progress` table (user_id, data jsonb), keep the same Zustand store shape, debounce saves, keep JSON import/export and Excel export. Remove the Firebase dependency.
- Seed script with ~20 sample resources.
End with a two-user test checklist.
```

### Prompt 2: Teammate Finder

```
Phase 2: Project Teammate Finder. Plan first.
- Migrations: projects, teams, team_members, team_requests (kind 'invite'|'request', status pending/accepted/declined/cancelled), with RLS. team_members has no direct client insert.
- Postgres function accept_team_request(request_id) that checks permissions and capacity, inserts the member and updates the request atomically.
- UI: profile page with skills + projects. Team creation (name, description, needed skills, looking toggle). Browse/search teams by skill. Browse/search solo students by skill/department/year. Send join request (to a team) or invite (to a student). Inbox with accept/decline/cancel.
- Edge cases: duplicate requests (unique partial index), requesting your own team, full teams, already a member, leaving a team, owner transfer.
End with a two-user test checklist.
```

### Prompt 3: Doubt Forum

```
Phase 3: Doubt Solving Forum. Plan first.
- Migrations: doubts (title, body, category academic/research/project, subject, tags, accepted_answer_id, is_deleted), answers (parent_id for threaded replies), votes, attachments (image/PDF in storage, size limits). RLS: authors edit/soft-delete their own; only the doubt author can mark an accepted answer.
- UI: feed with filters/search/sort, doubt detail with threaded conversation, voting, accept-answer, attachments, "my doubts" and "my answers". Realtime updates on the detail page via Supabase Realtime.
- Basic report button and soft-delete instead of hard delete.
End with a two-user test checklist.
```

### Prompt 4: Marketplace

```
Phase 4: P2P Marketplace. Plan first, including the state machine diagram.
- Migrations: listings (mode rent/lend/share, price, deposit, condition, up to 4 images, availability dates, status), listing_requests (pending → approved → active → returned, or declined/cancelled), messages per request. RLS: owner and requester see each other's contact details only after approval; messages only visible to those two.
- Both lender and borrower must have a complete profile (name, USN, department, year, phone) before posting or requesting. Enforce this in the DB/RPC, not just the UI.
- State transitions through RPC functions with permission checks.
- Prevent overlapping approved/active bookings for the same item (exclusion constraint or RPC).
- UI: browse/filter listings, create listing with image upload, request flow with dates, owner approve/decline/mark active/mark returned, per-request chat (Realtime), my listings / my requests.
End with a two-user test checklist.
```

### Prompt 5: Polish

```
Phase 5: in-app notifications table + bell icon (requests, answers, approvals, messages), an admin/moderation view for reports (admin flag enforced by RLS), empty/loading/error state audit, mobile responsive audit, a full seed script, Vercel deployment config, and a security review of every RLS and storage policy. List any table that lacks RLS. Update README with setup and demo steps.
```

---

## 15. Master test checklist (run before every commit)

- [ ] Logged-out user is redirected to `/login` from every route.
- [ ] Non-RVCE Gmail cannot create an account.
- [ ] User B cannot edit or delete user A's rows (resources, teams, doubts, listings).
- [ ] Wrong file type and oversized files are rejected.
- [ ] Double-clicking submit does not create duplicates.
- [ ] Loading, empty and error states show on every list.
- [ ] Works on a phone-width screen.
- [ ] No service-role key anywhere in the frontend bundle or repo.
- [ ] Types regenerated after the last migration; `npm run build` passes.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| Supabase free project pauses after inactivity | Open it before demos; consider a small scheduled ping |
| Free storage limit (about 1 GB) | PDF max 10 MB; no video uploads |
| AI agent drifts and changes unrelated code | `AGENTS.md`, one phase per chat, commit often, review diffs |
| RLS mistakes expose data | Two-account test every phase; final security review in Phase 5 |
| OAuth redirect errors after deploy | Add the Vercel URL to both Supabase and Google Cloud |
| Scope creep | Finish each phase's "done when" before starting the next |

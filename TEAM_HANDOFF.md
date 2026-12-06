# CampusConnect: Team Handoff

Read this first. It tells you what is built, how to set up, how we work together without breaking each other, and what to build next (with ready-to-paste prompts).

**What CampusConnect is:** a website for RVCE students. Login with Google, only `@rvce.edu.in` accounts. Four modules: Academic Library, Teammate Finder, Doubt Forum, P2P Marketplace. Backend is Supabase (Auth, Postgres, Storage, Realtime). Hosted on Vercel.

- Live site: `https://campus-conn.vercel.app`
- Repo: `vinayak-5576/CampusConn` (git root is the repo folder, app code is in `web/`)
- Vercel Root Directory = `web`

---

## 1. Status

| Phase | What | Status |
|---|---|---|
| 0 | Foundation: Google login locked to RVCE, profiles, onboarding, app shell | Done, deployed |
| 1a | Academic Library: curriculum folders (Year 1 cycles, Year 2 CSE branches), upload PDFs/links, vote, bookmark, report | Done |
| 1b | PrepTracker progress saved per user in Supabase, Firebase removed | Done |
| 2 | Teammate Finder: teams, requests/invites, inbox, student search, plus privacy fix (email/phone moved to `profile_private`) | Built. Manual tests need confirming (see section 6) |
| 3 | Doubt Forum | **Not started** |
| 4 | P2P Marketplace | **Not started** |
| 5 | Notifications, moderation, audits, seed data, final security review | **Not started** |

Existing docs: `AGENTS.md` (rules for the AI agent, at repo root), `docs/SPEC.md` (schema + decisions, always update), `docs/PROJECT_STATUS.md` (handoff snapshot), `docs/CAMPUSCONNECT_PLAN.md` (full plan). **Read `TEAM_HANDOFF.md`, `AGENTS.md`, `docs/SPEC.md` and `docs/PROJECT_STATUS.md` before touching anything.**

---

## 2. Tech stack

React 18 + TypeScript + Vite, Tailwind v3 (Navy `#14233B`, Cream `#F4EEE3`, Coral `#F2685B`, dark/light mode), React Router v6, TanStack Query (server data), Zustand (UI state only), Zod v4 + React Hook Form, Supabase (Auth, Postgres, Storage, Realtime), Vercel.

---

## 3. Local setup (each person)

1. Clone the repo, then `cd web && npm install`.
2. **Use your own Supabase project for development** (free). Do not experiment on the production project.
   - Create a project at supabase.com. Copy the Project URL and the anon/publishable key.
   - Authentication → Providers → Google: enable it, copy the Callback URL.
   - Add that callback URL to the **same Google Cloud OAuth client** (Authorized redirect URIs). The repo owner has access.
   - Authentication → URL Configuration: Site URL `http://localhost:5173`, Redirect URLs `http://localhost:5173/**`.
3. Create `web/.env.local` (never commit it):
   ```
   VITE_SUPABASE_URL=https://<your-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon or publishable key>
   ```
4. Link and apply all migrations to **your** project (run from the repo root):
   ```
   npx supabase login
   npx supabase link --project-ref <your-ref>
   npx supabase db push --remote
   ```
   (If it hangs, your Wi-Fi may block Postgres ports 5432/6543. Use a mobile hotspot.)
5. Generate types (from the repo root): `npx supabase gen types typescript --linked > web/src/types/database.ts`
6. `npm run dev` → `http://localhost:5173`. Log in with your `@rvce.edu.in` account.

**Never** put the service-role key anywhere in the frontend or the repo. Only the anon/publishable key.

---

## 4. How we work together

1. **Branches:** one branch per feature (`phase3-doubts`, `phase4-marketplace`). Never push directly to `main`. Open a pull request; the repo owner merges. (Vercel Hobby only deploys commits from the repo owner's account, so merges to `main` are done by the owner.)
2. **Migration numbers collide.** Two people both creating `0008_...` is the most likely thing to break us. Reserved ranges:
   - Doubts: `0010`–`0019`
   - Marketplace: `0020`–`0029`
   - Polish / Phase 5: `0030`+
   - Check `supabase/migrations/` for the current highest number before creating one.
3. **Only the repo owner applies migrations to the production Supabase project**, after the PR is merged, using `npx supabase db push --remote --include-all` (needed because ranges are applied out of order).
4. **Migrations are the only way to change the database.** No manual edits in the Supabase dashboard. If you changed something there while testing, put it into a migration.
5. **Always regenerate types** after a migration. `web/src/types/database.ts` is overwritten by the CLI, so never add custom code to it. Put type aliases in `web/src/lib/supabase.ts` or the feature's own `types.ts`.
6. **Update `docs/SPEC.md`** (schema, RLS, RPCs, routes) and the status section of `docs/PROJECT_STATUS.md` at the end of each phase.
7. **Work in the AI agent like this:** one phase per chat → paste the phase prompt → read the plan → fix anything wrong → approve → test with two accounts → commit → new chat for the next thing.
8. **Bug reports to the agent:** give the exact error text, the file, and expected vs actual behaviour. Not "it's not working".

---

## 5. Hard rules and lessons already learned

These cost us time. Follow them from the start.

**Database and security**
- **RLS on every table**, with explicit policies. No exceptions.
- **Explicit `GRANT`s on every new table, view and function.** The Supabase CLI runs as a restricted role, so new objects do not automatically give `authenticated` any permissions.
- **Column-level `GRANT UPDATE (col1, col2)`** instead of whole-row update. Otherwise a user can edit `owner_id`, `author_id`, `accepted_answer_id`, status columns and so on from the browser console.
- **No client INSERT/UPDATE/DELETE on anything with business rules** (votes, requests, memberships, bookings, accepted answers). Use `SECURITY DEFINER` RPCs with `SET search_path = public`, an `auth.uid()` check inside, `REVOKE ... FROM PUBLIC, anon`, and `GRANT EXECUTE ... TO authenticated`.
- **Multi-step writes go in one RPC** (one transaction), never two client calls.
- **Private data stays private.** Email and phone live in `profile_private` (owner-only RLS). `profiles` is readable by every logged-in student, so never put anything sensitive there. Views exposed to other students must not include email or phone.
- **Enforce rules in the database, not just the UI** (leaf-only folders, `http(s)` links, length limits, no self-votes, no duplicate pending requests). Anyone can bypass the UI from the console.
- **Storage:** private buckets, file-type allow-list, size limits, `{user_id}/...` paths, write only into your own folder, signed URLs for reads, and the client also checks the file's first bytes (`%PDF-`, PNG/JPEG signatures), because MIME type is spoofable.
- **Soft delete** user content instead of hard delete where threads exist.

**Frontend**
- Every fetch has loading, empty and error states.
- Validate all forms with Zod. For numeric selects with Zod v4 use `z.number({ message })` with `register(..., { valueAsNumber: true })`, not `z.coerce.number()`.
- Paginate lists server-side (20 per page) with `.range()`.
- Prevent double-submit (disable the button while the mutation runs).
- Run `npm run build` (`tsc -b && vite build`) before every commit.

**Deploy-order trap:** when a migration drops or renames a column the live frontend reads (we did this with `profiles.email` and `phone`), production breaks until the new frontend is deployed. Push the migration and merge the matching frontend change together, and say so in the PR.

---

## 6. Open items and must-dos

1. **Publish the Google OAuth app.** Google Cloud Console → OAuth consent screen → Publish app (In production). While it is in Testing mode, only listed test users can log in, so ordinary students will be blocked. Basic scopes (email, profile) need no Google verification.
2. **Confirm the Phase 2 tests passed** (they were listed but not confirmed). Run the checklist in section 9 and fix anything that fails before building on top of it.
3. **Check production after the Phase 2 migration.** Log in on `campus-conn.vercel.app` with an account that existed before the migration. Email and phone should have moved to `profile_private` and onboarding should not repeat.
4. **Year 2 curriculum is incomplete.** The seed has Year 2 subjects (Maths, DSA, OS, Basket Course, DTL; `ADLD` for `CSE`/`CSE-CY`/`CSE-DS`; `FCPS` for `CSE-AIML`; `Quantum Computing` for `CSE`/`CSE-AIML`/`CSE-DS`; `Cryptography` for `CSE-CY` via `0005_fix_year2_subjects.sql`) with `credits` and `semester` left `NULL`. The owner gave 7 credit values (4,4,4,3,3,3,1) but originally listed 6 subjects; verify if any subject is still missing and decide the semester split (3 only, or 3 and 4), then fill these in with a small migration once confirmed. Years 3 and 4 have no folders yet. Chem-cycle credits were assumed in the order given.
5. **Supabase free projects pause after about a week of inactivity.** Open the production project before any demo or review.
6. **Library content is empty by design.** Resources get uploaded later by students. Do not seed fake files.
7. **Later (Phase 5):** admin/moderation view for `reports`, notifications, mobile audit, final RLS review of every table and storage policy.

---

## 7. Suggested split

- **Person A:** Phase 3 Doubt Forum (migrations `0010`–`0019`).
- **Person B:** Phase 4 Marketplace (migrations `0020`–`0029`).
- **Repo owner:** reviews and merges PRs, applies migrations to production, handles OAuth/Vercel settings, fills the Year 2 curriculum, then Phase 5 polish.
- Both modules only depend on `profiles` and `profile_private`, so they can be built in parallel without waiting for each other. Each person tests with two accounts of their own.

---

## 8. Prompts for the AI agent

Paste into a **fresh chat**. Make sure the agent reads the repo docs first (the prompts say so).

### Phase 3: Doubt Forum

```
Read AGENTS.md, TEAM_HANDOFF.md, docs/SPEC.md, docs/PROJECT_STATUS.md, docs/CAMPUSCONNECT_PLAN.md (section 9). Phase 3: Doubt-Solving Forum. Plan first, wait for approval. Use migration numbers 0010-0019 (check supabase/migrations first). Explicit GRANTs on everything.

SECURITY RULES (apply from the start):
- Column-level GRANT UPDATE only on author-editable columns (doubts: title, body, category, subject_id, tags; answers: body). Authors must NOT be able to edit author_id, accepted_answer_id, vote counts, created_at, is_deleted via direct update.
- No client INSERT/UPDATE/DELETE on votes, reports, or accepted_answer_id: use SECURITY DEFINER RPCs (search_path=public, auth.uid() check, REVOKE from PUBLIC/anon, GRANT EXECUTE to authenticated).
- Never expose email/phone. Authors shown via profiles (name, department, year, avatar only).
- Length CHECKs on all text fields. Server-side pagination (20/page) on all lists.

TABLES:
- doubts: id, author_id (default auth.uid()), title (5-200), body (<= 5000), category academic|research|project, subject_id nullable -> subjects (reuse the library curriculum for academic doubts), tags text[], accepted_answer_id nullable, is_deleted boolean (soft delete), created_at, updated_at, last_activity_at.
- answers: id, doubt_id, author_id, parent_id nullable (threaded replies; enforce max depth 2 and that parent belongs to the same doubt), body (<= 5000), is_deleted, created_at.
- doubt_votes / answer_votes (user_id, target id, value). One vote per user per target. No self-voting. Explain your choice of +1 only vs +1/-1.
- doubt_attachments: id, doubt_id or answer_id (exactly one), file_path, mime (image/png, image/jpeg, image/webp, application/pdf), size_bytes (<= 5MB), max 3 per post. Private bucket `doubt-attachments`, path {user_id}/{uuid}.ext, write only to own folder, read for authenticated, signed URLs. Client must also verify magic bytes.
- Views with security_invoker: doubts_feed (author name/year/dept, answer_count, vote_count, has_accepted, my_vote) and answers_with_votes. Soft-deleted rows show "[deleted]" body to others but keep thread structure.
- Reports: reuse the existing reports table if it can target doubts/answers, otherwise extend it. One report per user per target; no client SELECT.

RPCs: create_doubt (with attachments, atomic), create_answer (rejects deleted doubts, validates parent), toggle_vote, accept_answer (only the doubt author; answer must belong to that doubt; not deleted; can change or unaccept), soft_delete_doubt/answer (author only), report_content.
Triggers: bump doubts.last_activity_at on new answer; prevent anyone but the RPC changing accepted_answer_id.

REALTIME: add answers (and votes if useful) to the supabase_realtime publication; verify RLS still applies. Detail page subscribes to new answers for that doubt only and cleans up on unmount. Refetch on window focus as a fallback.

UI /doubts: feed with tabs All | My Doubts | My Answers | Unanswered; filters (category, subject via the curriculum tree, tag), search (title/body/tags), sort (newest, most active, most voted). Ask-a-doubt form (Zod validated, attachments, subject picker). Detail page: question, accepted answer pinned on top, threaded replies, vote buttons, accept button (author only), attachments via signed URLs, report, edit/delete own. Loading/empty/error states everywhere. Basic rate limit: max 10 doubts and 40 answers per user per day, enforced in the RPCs.

Update SPEC.md, regenerate types, build, and end with a two-user test checklist that includes console attacks (editing someone else's doubt, editing accepted_answer_id, inserting votes directly, voting twice, voting on own post, accepting as a non-author).
```

### Phase 4: Marketplace

```
Read AGENTS.md, TEAM_HANDOFF.md, docs/SPEC.md, docs/PROJECT_STATUS.md, docs/CAMPUSCONNECT_PLAN.md (section 10). Phase 4: P2P Marketplace (rent / borrow / lend / share). Plan first, including a state machine diagram, then wait for approval. Use migration numbers 0020-0029. Explicit GRANTs on everything.

SECURITY RULES (apply from the start):
- Column-level GRANT UPDATE only on owner-editable listing columns (title, description, category, mode, price, deposit, condition, images, availability dates). Never owner_id, status, created_at.
- listing_requests and messages: GRANT SELECT only. All writes through SECURITY DEFINER RPCs (search_path=public, auth.uid() check, REVOKE from PUBLIC/anon, GRANT EXECUTE to authenticated). Lock rows with FOR UPDATE inside state transitions.
- Phone/email are in profile_private (owner-only RLS). They must be revealed to the other party ONLY after a request is approved, through a dedicated RPC get_counterparty_contact(request_id) that checks the caller is the owner or requester of an approved/active request. Never add contact info to any view or table readable by others.
- Profile completeness (name, USN, department, year, phone) must be enforced inside create_listing and create_request RPCs, not just the UI.
- Length CHECKs, http(s)-only URLs, max 4 images per listing, image bucket private with signed URLs, file-type allow-list + magic-byte check on the client, 5MB limit, {user_id}/... paths.

TABLES:
- listings: id, owner_id, title, description, category, mode rent|lend|share, price (>= 0, null for lend/share), deposit, condition, images text[] (<= 4), available_from, available_to, status available|unavailable|archived, created_at.
- listing_requests: id, listing_id, requester_id, start_date, end_date, note, status pending|approved|active|returned|declined|cancelled, timestamps. Requester cannot be the owner. One pending request per (listing, requester).
- messages: id, request_id, sender_id, body (<= 1000), created_at. Only the owner and requester of that request can read/write (via RPC for write), and only while the request is not declined/cancelled.
- Overlap prevention: an exclusion constraint (daterange + gist, btree_gist extension) over approved/active requests for the same listing, so two approved bookings can never overlap even under concurrent approvals.

STATE MACHINE (RPCs only): pending -> approved (owner) / declined (owner) / cancelled (requester); approved -> active (owner, handover) / cancelled (either, before start); active -> returned (owner). Reject every other transition. Explain each transition's permission check.

RPCs: create_listing, update_listing_status, create_request, respond_to_request (approve/decline), mark_active, mark_returned, cancel_request, send_message, get_counterparty_contact.
Rate limits in RPCs: max 10 active listings per user, 20 requests per day.

REALTIME: per-request chat via supabase_realtime on messages; verify RLS applies; unsubscribe on unmount.

UI /marketplace: browse with filters (mode, category, price range, availability dates), search, pagination (20/page). Create listing with up to 4 images. Listing detail with request form (date picker, shows already-booked ranges). Owner view: incoming requests with approve/decline/mark active/mark returned. Requester view: my requests with status and cancel. Per-request chat. Contact details appear only after approval. Tabs: Browse | My Listings | My Requests. Loading/empty/error states everywhere. Disable submit buttons while mutating.

Update SPEC.md, regenerate types, build, and end with a two-user test checklist including console attacks (changing listing owner_id or status, inserting requests/messages directly, reading the other user's contact before approval, approving two overlapping bookings, approving someone else's listing request, reading messages of a request you're not part of).
```

### Phase 5: Polish (repo owner, after 3 and 4 are merged)

```
Read AGENTS.md, TEAM_HANDOFF.md, docs/SPEC.md, docs/PROJECT_STATUS.md. Phase 5: in-app notifications table + bell icon (team requests, doubt answers, answer accepted, marketplace requests/approvals/messages) created by triggers or RPCs, never by clients directly; admin flag on profiles (column not user-editable) and an admin-only moderation view for reports (hide content, dismiss); empty/loading/error state audit; mobile responsive audit; seed script for demo data (teams, doubts, listings; no fake library files); README with setup + demo steps; security review of EVERY table, view, RPC, storage bucket and storage policy: list anything without RLS, anything with broader grants than needed, any SECURITY DEFINER function missing search_path or auth.uid() checks, and any view exposing email/phone. Output the review as a table and fix what fails.
```

---

## 9. Test checklists

**Always test with two accounts** (two RVCE Google accounts, one normal window and one incognito). Try to break it: edit someone else's row from the browser console, upload the wrong file type, double-click submit, open pages while logged out.

**Phase 2 checks (confirm these first):**
- As User B in the console: `from('teams').update({ owner_id: B })` on A's team fails. Direct inserts into `team_members` and `team_requests` fail. `from('profiles').select('*')` has no `email` or `phone`. `from('profile_private').select('*')` returns only your own row.
- Double-click "Send request": only 1 row.
- Fill a team to `max_size`: `looking` flips off and remaining pending requests are cancelled; new requests are rejected.
- Owner leaving a team with other members is blocked until ownership is transferred; roles stay consistent afterwards.
- An account created before the migration still logs in with its email and phone intact.
- A student with "Looking for a team" off does not appear in the Students tab.

**Library / PrepTracker spot checks:** a Year 1, a Year 2 CSE, a Year 2 CSE-AIML, and a Year 2 CSE-CY account each see the right folders (CSE/CSE-CY/CSE-DS see ADLD; CSE-AIML sees FCPS; CSE/CSE-AIML/CSE-DS see Quantum Computing; CSE-CY sees Cryptography). User B cannot edit or delete User A's resource. A `.png` renamed `.pdf` and an oversized PDF are rejected. PrepTracker progress shows on a second device; switching accounts on one browser never leaks progress; ticking an item and signing out immediately does not lose it.

**Master checklist before each commit:** logged-out users are redirected to `/login`; non-RVCE Gmail cannot sign up; no service-role key in the repo; `npm run build` passes; types regenerated after the last migration; loading/empty/error states present; works at phone width.

---

## 10. Definition of done for the demo

- All four modules work end to end with two real accounts.
- Everything works on `campus-conn.vercel.app`, not just localhost.
- Google OAuth app is published so any RVCE student can log in.
- Supabase project is awake (not paused) on demo day.
- RLS review from Phase 5 is done and nothing sensitive is readable from the console.
- `SPEC.md`, `PROJECT_STATUS.md` and the README are up to date.

Project: CampusConnect, a multi-user platform for RVCE students (academic library, teammate finder, doubt forum, P2P marketplace).
Read TEAM_HANDOFF.md, PROJECT_STATUS.md and SPEC.md before starting any task. At the end of every phase, update SPEC.md and PROJECT_STATUS.md.

Layout: repo root (`E:\Projects\CampusConnect`) holds `AGENTS.md`, `README.md`, `docs/` (`SPEC.md`, `CAMPUSCONNECT_PLAN.md`, `PROJECT_STATUS.md`), `supabase/` (migrations & config), `assets/` (reference files), and `web/` (Vite + React frontend; `.env.local` lives in `web/`). Set Vercel Root Directory to `web`.
Source of truth: `docs/SPEC.md` and `docs/PROJECT_STATUS.md` (with `docs/CAMPUSCONNECT_PLAN.md` for upcoming phase scope).
Existing code: evolved from PrepTracker (React/Vite/TS/Tailwind); Firebase has been removed and PrepTracker syncs via Supabase `prep_progress`.
Stack: React 18 + TypeScript + Vite + Tailwind + React Router v6 + TanStack Query + Zustand (UI state only) + Zod + Supabase (Auth, Postgres, Storage, Realtime).
Design system: Navy #14233B, Cream #F4EEE3, Coral #F2685B, dark/light mode, Lucide icons, desktop sidebar + mobile bottom tabs.

Core Rules:
- All DB changes go in `supabase/migrations/` as SQL files. Never assume manual dashboard changes.
- Migration number ranges:
  - Phase 0–2 (done): `0001`–`0007` (`0008`–`0009` reserved for any Phase 0–2 patches)
  - Phase 3 (Doubts): `0010`–`0019`
  - Phase 4 (Marketplace): `0020`–`0029`
  - Phase 5 (Polish & Moderation): `0030+`
- Every table has RLS enabled with explicit policies. Explain each policy in migration comments.
- Never use the service-role key in client code.
- Use generated Supabase types (`web/src/types/database.ts`). No `any`. Put derived aliases in `web/src/lib/supabase.ts` or feature `types.ts` files.
- Every data fetch has loading, empty and error states.
- Validate all forms with Zod; enforce critical rules in the DB too.
- Multi-step writes go in Postgres functions (RPC), not multiple client calls.
- Before coding any feature: write a short plan and wait for user approval.
- After coding: list what to test manually, including a test with two different users.
- Keep `docs/SPEC.md` and `docs/PROJECT_STATUS.md` updated with schema and decisions.
- Do not touch unrelated files. Do not delete existing PrepTracker data files (`web/src/data/*`).

Security & Architecture Rules (Learned from Phases 0–2):
- **Explicit `GRANT`s**: Supabase CLI v3 pushes as `cli_login_postgres`, so new tables/views/functions do not inherit `authenticated` privileges automatically. Always add explicit least-privilege `GRANT`s.
- **Column-level `UPDATE` grants**: When a table has protected columns (e.g. `teams.owner_id`), grant `UPDATE` only on editable columns (`GRANT UPDATE (col1, col2) ON TABLE ... TO authenticated`) and mutate protected columns only via RPC.
- **No client writes on business-rule tables**: Tables with capacity, uniqueness, or state-machine invariants (`team_members`, `team_requests`, future bookings/votes) must have `GRANT SELECT` only and mutate exclusively via RPCs.
- **`SECURITY DEFINER` RPC pattern**: Always `SET search_path = public`, validate `auth.uid() IS NOT NULL` and caller authorization inside the function, lock parent rows (`FOR UPDATE`) when checking capacity/state, `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon`, and `GRANT EXECUTE ... TO authenticated`.
- **Private contact isolation**: Store `email` and `phone` exclusively in `profile_private` (owner-only RLS). Never expose `email` or `phone` in `profiles`, directory views, or public queries (except post-approval Marketplace reveal via RPC/view).
- **File upload validation**: Check MIME type, `.ext`, size limit, AND magic header bytes (e.g. `%PDF-`) client-side before upload; enforce bucket MIME/size limits, `{user_id}/` folder RLS, and path-prefix checks inside RPCs.
- **Soft delete**: Use `is_deleted` / `is_hidden` flags for forum posts, answers, and moderation targets instead of hard deletes.
- **Server-side pagination**: Paginate all directories and feeds server-side (`.range()`, 20 per page) with filters pushed into the query/view.
- **Rate limits in RPCs**: Enforce per-user rate limits / cooldowns inside write RPCs for user-generated content and actions starting in Phase 3+.

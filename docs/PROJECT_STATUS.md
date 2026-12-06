# CampusConnect — Project Status & Agent Handoff

> Reference snapshot for the next AI agent or contributor. Read alongside [AGENTS.md](../AGENTS.md), [SPEC.md](./SPEC.md), and [CAMPUSCONNECT_PLAN.md](./CAMPUSCONNECT_PLAN.md).

---

## 1. Repository & Environment Topology

- **Git Repo Root**: `E:\Projects\CampusConnect\` (`origin`: `vinayak-5576/CampusConn`, branch `main`)
  - `AGENTS.md` & `README.md` at repo root
  - `docs/`: `CAMPUSCONNECT_PLAN.md`, `PROJECT_STATUS.md`, `SPEC.md`
  - `supabase/`: `config.jsonc` and `migrations/` (`0001`–`0007`)
  - `assets/`: reference PDF, Excel syllabus, and CSV snapshot
  - `web/`: Vite + React + TypeScript + Tailwind frontend (`package.json`, `src/`, `vercel.json`, `.env.local`)
- **Live Production URL**: `https://campus-conn.vercel.app` (Vercel **Root Directory** = `web`, SPA rewrite in `web/vercel.json`)
- **Supabase Project Ref**: `gbtrynputqvrqohnykkl` (configured in `web/.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, using publishable/anon key only)

---

## 2. What Has Been Achieved So Far

- **Phase 0 — Foundation (`0001_profiles.sql` – `0003_profiles_grants.sql`)**: RVCE-only Google OAuth lock (`@rvce.edu.in`), `profiles`, onboarding, profile editor, CampusConnect shell.
- **Phase 1a — Academic Library Framework (`0004_library.sql`, `0005_fix_year2_subjects.sql`)**: Curriculum `subjects` tree (Year 1 Physics/Chemistry cycles, Year 2 CSE/CSE-AIML/CSE-CY/CSE-DS), `resources`, `resource_items`, `resource_votes`, `resource_bookmarks`, `reports`, `resources_with_stats` view, atomic RPCs, private `resources` PDF bucket (TUS chunked uploads, `%PDF-` magic-byte validation, signed-URL preview/download).
- **Phase 1b — PrepTracker Supabase Migration (`0006_prep_progress.sql`)**: `prep_progress` table with owner-only RLS, debounced `1.5s`/`maxWait: 10s` sync, `baseRemoteUpdatedAt` conflict backup & restore, one-time `campusconnect_prep_guest` migration, and complete removal of `firebase`.
- **Phase 2 — Privacy Fix & Project Teammate Finder (`0007_teammates.sql`)**: Moved `email` and `phone` into owner-only `profile_private`, added `profiles.looking_for_team`, added `projects`, `teams` (column-level UPDATE grant), `team_members` (RPC-only), `team_requests` (RPC-only, unique pending index), `teams_directory` & `students_directory` views (20/page server-side pagination), 8 `SECURITY DEFINER` RPCs, `/teammates`, `/teammates/:teamId`, and live pending-count nav badge.

---

## 3. Critical Notes & Guardrails for the Next Agent

1. **Always add explicit `GRANT` statements in new SQL migrations**:
   Supabase CLI v3 (`npx supabase db push --remote`) runs as `cli_login_postgres`, so new tables do **not** automatically inherit `authenticated` role permissions. Every table/view/function created in future migrations MUST include explicit least-privilege `GRANT` statements for `authenticated` (and `REVOKE ALL FROM PUBLIC, anon` on `SECURITY DEFINER` RPCs).
2. **Next Migration Number**: Start Phase 3 at **`0008_doubts.sql`**. Run `npx supabase` commands from the repo root (`E:\Projects\CampusConnect\`).
3. **Never put custom exports inside `web/src/types/database.ts`**:
   Regenerate from repo root via `cmd /c "npx supabase gen types typescript --linked > web/src/types/database.ts"`. Put derived aliases in `web/src/lib/supabase.ts` or feature `types.ts` files.
4. **Zod v4 Note**:
   - `zod@^4.6.7` is installed. For numeric `<select>` fields in React Hook Form, use `z.number({ message: '...' })` with `{ valueAsNumber: true }` in `register(...)` rather than `z.coerce.number()`.
   - Zod v4 `.uuid()` rejects fixed seed UUIDs that don't have RFC 4122 version/variant bits; use an 8-4-4-4-12 hex regex when matching fixed seed IDs.

---

## 4. Remaining Roadmap

- **Phase 3 — Doubt-Solving Forum (`0008_doubts.sql`)**: `doubts`, `answers` (threaded `parent_id`), `votes`, `doubt-attachments` bucket, Realtime updates, accepted answer.
- **Phase 4 — Peer-to-Peer Marketplace (`0009_marketplace.sql`)**: `listings`, `listing_requests` state machine + overlap prevention, `messages` Realtime chat, profile completeness + post-approval contact reveal from `profile_private`.
- **Phase 5 — Polish & Deploy**: `notifications`, admin report moderation, loading/empty/error + mobile responsive audits, full seed script, RLS/storage security review.

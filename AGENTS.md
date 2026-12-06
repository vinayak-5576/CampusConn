Project: CampusConnect, a multi-user platform for RVCE students (academic library, teammate finder, doubt forum, P2P marketplace).
Layout: repo root (`E:\Projects\CampusConnect`) holds `AGENTS.md`, `README.md`, `docs/` (`SPEC.md`, `CAMPUSCONNECT_PLAN.md`, `PROJECT_STATUS.md`), `supabase/` (migrations & config), `assets/` (reference files), and `web/` (Vite + React frontend; `.env.local` lives in `web/`). Set Vercel Root Directory to `web`.
Source of truth: `docs/CAMPUSCONNECT_PLAN.md` and `docs/SPEC.md`.
Existing code: evolved from PrepTracker (React/Vite/TS/Tailwind); Firebase has been removed and PrepTracker now syncs via Supabase `prep_progress`.
Stack: React 18 + TypeScript + Vite + Tailwind + React Router v6 + TanStack Query + Zustand (UI state only) + Zod + Supabase (Auth, Postgres, Storage, Realtime).
Design system: Navy #14233B, Cream #F4EEE3, Coral #F2685B, dark/light mode, Lucide icons, desktop sidebar + mobile bottom tabs.

Rules:
- All DB changes go in `supabase/migrations/` as SQL files. Never assume manual dashboard changes.
- Every table has RLS enabled with explicit policies. Explain each policy.
- Never use the service-role key in client code.
- Use generated Supabase types (`web/src/types/database.ts`). No `any`.
- Every data fetch has loading, empty and error states.
- Validate all forms with Zod; enforce critical rules in the DB too.
- Multi-step writes go in Postgres functions (RPC), not multiple client calls.
- Before coding any feature: write a short plan and wait for user approval.
- After coding: list what to test manually, including a test with two different users.
- Keep `docs/SPEC.md` updated with schema and decisions.
- Do not touch unrelated files. Do not delete existing PrepTracker data files (`web/src/data/*`).

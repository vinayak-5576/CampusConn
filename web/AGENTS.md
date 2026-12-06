Project: CampusConnect, a multi-user platform for RVCE students (academic library, teammate finder, doubt forum, P2P marketplace).
App root: `web/` (`E:\Projects\CampusConnect\web`). Put `AGENTS.md`, `SPEC.md`, `supabase/`, and `.env.local` in `web/`. Set Vercel Root Directory to `web`.
Source of truth: `CAMPUSCONNECT_PLAN.md` in `web/`.
Existing code: this repo started as PrepTracker (single-user placement prep app, React/Vite/TS/Tailwind, Firebase). Step 1 (resetting `dsa.json` to 0%, disconnecting personal Firebase config, and per-uid isolation in `src/lib/storage.ts`) is already done; we are evolving it, not starting over.
Stack: React 18 + TypeScript + Vite + Tailwind + React Router v6 + TanStack Query + Zustand (UI state only) + Zod + Supabase (Auth, Postgres, Storage, Realtime).
Design system: Navy #14233B, Cream #F4EEE3, Coral #F2685B, dark/light mode, Lucide icons, desktop sidebar + mobile bottom tabs.

Rules:
- All DB changes go in `web/supabase/migrations/` as SQL files. Never assume manual dashboard changes.
- Every table has RLS enabled with explicit policies. Explain each policy.
- Never use the service-role key in client code.
- Use generated Supabase types (`src/types/database.ts`). No `any`.
- Every data fetch has loading, empty and error states.
- Validate all forms with Zod; enforce critical rules in the DB too.
- Multi-step writes go in Postgres functions (RPC), not multiple client calls.
- Before coding any feature: write a short plan and wait for user approval.
- After coding: list what to test manually, including a test with two different users.
- Keep `SPEC.md` updated with schema and decisions.
- Do not touch unrelated files. Do not delete existing PrepTracker data files (`src/data/*`).

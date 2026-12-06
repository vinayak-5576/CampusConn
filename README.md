# CampusConnect

A multi-user campus platform for **RVCE students**, restricted strictly to `@rvce.edu.in` Google accounts and backed by **Supabase** (Auth, Postgres with RLS, Storage) and **React + TypeScript + Tailwind**.

Live app: **[campus-conn.vercel.app](https://campus-conn.vercel.app)**

---

## Modules

1. **Academic Resource Library** (`/library`)
   - Curriculum-mapped folders by **Year**, **Cycle** (Physics / Chemistry for Year 1), and **Branch** (`CSE`, `ISE`, `CSE-AIML`, `CSE-CY`, `CSE-DS`, etc.), including option sub-folders.
   - Multi-PDF (chunked TUS resumable upload up to 10 MB, `%PDF-` signature check) and external link uploads, signed-URL PDF preview/download, upvotes, bookmarks, and reports.
   - Embedded **CSE • Exams & Placement Prep** engine (`/library/placement-prep/*`) with 682 DSA problems, Dev & AI Tools roadmaps, CS Fundamentals, Study Timer, Daily Activity Log, Excel/CSV/JSON exports, and cloud-synced `prep_progress`.
2. **Project Teammate Finder** (`/teammates`)
   - Browse & filter open teams (20/page) and opted-in solo students by skill, department, and year.
   - Portfolio projects on student profiles (`/profile`), atomic team creation, join requests, invites, inbox with pending count badge, capacity enforcement, ownership transfer, and leave/remove flows.
   - Private contact details (`email`, `phone`) isolated in `profile_private` with owner-only RLS.
3. **Doubt-Solving Forum** (`/doubts`) — *Planned (Phase 3)*
4. **Peer-to-Peer Marketplace** (`/marketplace`) — *Planned (Phase 4)*

---

## Repository Structure

```text
CampusConnect/
├─ .github/workflows/   # CI build check for web/
├─ assets/              # Reference PDFs, Excel syllabus & exported CSV snapshots
├─ docs/                # Build plan, technical spec & project handoff status
├─ supabase/            # Postgres migrations (0001–0007) & Supabase CLI config
├─ web/                 # Vite + React 18 + TypeScript + Tailwind frontend (Vercel Root)
├─ AGENTS.md            # Engineering rules and guardrails
└─ README.md            # Project overview and setup guide
```

---

## Tech Stack

- **Frontend**: React 18, TypeScript (strict), Vite 6, Tailwind CSS v3, React Router v6, TanStack Query v5, Zustand, React Hook Form + Zod v4, Lucide Icons, Recharts, `tus-js-client`
- **Backend**: Supabase (Google OAuth + Postgres domain trigger, RLS, `SECURITY DEFINER` RPCs, private Storage buckets)
- **Hosting**: Vercel (`Root Directory = web`)

---

## Local Setup

### 1. Configure Environment
Copy `web/.env.local.example` to `web/.env.local` and fill in your Supabase project keys (anon/public key only):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

### 2. Install & Run Frontend
```bash
cd web
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

### 3. Production Build
```bash
cd web
npm run build
```

### 4. Database Migrations & Type Generation (from repo root)
```bash
npx supabase db push --remote
npx supabase gen types typescript --linked > web/src/types/database.ts
```

---

## Documentation

- [docs/SPEC.md](./docs/SPEC.md) — Database schema, RLS policies, RPCs, storage rules, and routes
- [docs/CAMPUSCONNECT_PLAN.md](./docs/CAMPUSCONNECT_PLAN.md) — Phased build roadmap & checklists
- [docs/PROJECT_STATUS.md](./docs/PROJECT_STATUS.md) — Current implementation snapshot & guardrails
- [AGENTS.md](./AGENTS.md) — Repository engineering rules

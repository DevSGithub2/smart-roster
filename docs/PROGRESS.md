# Progress log

Every AI session reads this first and continues from "Next step".

---

## Step 0: Read & plan (2026-12-16)

**Built**

- Read the full assessment brief (`docs/AI_Internship_Assessment.pdf`, 7 pages). It agrees with
  CLAUDE.md §2, so no requirement was missing.
- Copied both PDFs from Downloads into `docs/`.
- Wrote `docs/ASSUMPTIONS.md`: 30+ assumptions grouped by calendar, operating rules, employee
  schedule, roles, leaves, hard vs soft, lifecycle and demo, each with where it's configured.

**Checklist IDs progressed:** S3 (assumptions documented; "configurable in app" is done in Step 9).

**Open issues**

- D1–D4 decided 2026-12-16 using the recommended options (see `docs/ASSUMPTIONS.md`).
- Seed numbers in CLAUDE.md §13 don't add up exactly. A fix is proposed in ASSUMPTIONS.md; confirm in Step 3.

---

## Step 1: Scaffold & deploy (2026-12-16) ✅

**Built**

- Next.js 16.5 (App Router, `src/`, TS strict) + Tailwind v4 + shadcn/ui (radix-nova, neutral
  base + indigo accent, dark mode via next-themes) + lucide icons.
- Tooling: ESLint (+ prettier config, `no-explicit-any` = error), Prettier (+ Tailwind class
  sorting), Vitest. Scripts: `dev build typecheck lint test format format:check`.
- Package manager: **npm** (pnpm isn't installed and Node 26 has no corepack; CLAUDE.md allows npm).
- Dashboard shell: `(dashboard)` route group with a sidebar (Plan / Manage sections) and a header
  (month picker, Generate/Validate/Publish placeholders, theme toggle), plus a mobile slide-out menu.
- The selected month lives in the URL (`?month=YYYY-MM`, default `2027-01`), so server-rendered pages can
  read it. Helpers are in `src/lib/month.ts` with tests.
- Overview page (stat-card placeholders + empty state) and placeholder pages for every sidebar link.
- `.env.example` (Supabase + optional Anthropic keys); `.gitignore` excludes `.env*` except the example.
- `README.md` stub with setup and scripts.

**Notes for later steps**

- `next.config.ts` has `cacheComponents: true` (the Next 16 default). Anything reading request data
  (`searchParams`, DB queries) must sit under `<Suspense>`, or use `"use cache"`. The sidebar and
  month picker already follow this.
- `npm run typecheck` runs `next typegen` first, because `LayoutProps`/`PageProps` are generated types.

**Verified:** typecheck ✓ · lint ✓ · tests 4/4 ✓ · format ✓ · `next build` ✓ (all routes static)
· `next start`: `/`, `/roster`, `/employees` return 200, an unknown path returns 404.

**Checklist IDs:** none from §2 yet (infrastructure step).

**GitHub:** public repo https://github.com/DevSGithub2/smart-roster (branch `main`).
The Datastraw PDFs in `docs/` are git-ignored on purpose (third-party documents) and exist only locally.

**Vercel:** project `dev-s7/smart-roster`, connected to the GitHub repo (every push to `main` redeploys).
Public URL: **https://smart-roster-five.vercel.app**. Checked: `/`, `/roster` and `/employees?month=2027-03` return 200
with no login, and an unknown path returns 404. (The `smart-roster-dev-s7.vercel.app` alias sits behind Vercel
Deployment Protection, so always share the `-five` URL.)

Step 1 is done.

**Next step:** **Step 2: Database schema** (Supabase project,
migrations for every table in CLAUDE.md §7, RLS, indexes, typed server client).

---

## Step 2: Database schema (2026-12-16) ✅

**Built**

- `supabase/migrations/20261216120000_initial_schema.sql`: 14 tables, 10 enums, checks, unique
  keys, FK delete rules, indexes, and RLS on every table (no policies, so the public key can access nothing).
  - Small deviations from CLAUDE.md §7, made for safety:
    - `employees.weekly_off_pattern` jsonb became typed `weekly_off_count` + `preferred_off_days weekday[]`, so the DB rejects bad values.
    - Added `coverage_overrides` (date-specific min staff, ASSUMPTIONS C4).
    - Added `custom_days` / `custom_holidays_off` for the `CUSTOM` calendar rule.
    - Added `rosters.published_with_errors` and `roster_entries.note`.
- Supabase project **smart-roster** (ref `pxihcyarblhbfnlnjoca`, region ap-south-1 Mumbai, free
  plan, org DevSGitHub) created via the CLI and linked (`supabase/config.jsonc`). Migration applied with `db push`.
- `src/server/db/database.types.ts` generated from the live schema (`npm run db:types`).
- `src/server/env.ts` (Zod-validated server env, checked lazily) and `src/server/db/client.ts`
  (typed `db()` client using the secret key, guarded by `server-only`).
- Secrets: `.env.local` (git-ignored) holds the URL, secret key and DB password. Vercel has
  `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (marked Secret) for Production and Preview.
- Supabase CLI is a dev dependency. Scripts: `db:push`, `db:types`.

**Verified**

- Locally on Postgres 17 (PGlite): applies cleanly, 24/24 constraint checks pass.
- Live: the secret key reads 14/14 tables and can insert and delete. The public (publishable) key is blocked
  from inserting and reads 0 rows, so RLS works.
- typecheck ✓ · lint ✓ · tests ✓.

**Gotcha:** `supabase projects api-keys` masks secret keys unless you pass `--reveal`.

**Checklist IDs:** R1 and B7 at the data-model level.

**Next step:** **Step 3: Seed data** (CLAUDE.md §13; confirm the seed numbers proposed in ASSUMPTIONS.md),
plus a "reset demo data" script.

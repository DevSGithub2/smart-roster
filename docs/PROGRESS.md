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

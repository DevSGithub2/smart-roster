# Smart Roster Management System

A web app that helps an operations manager **plan, generate, validate and manage monthly
rosters** for a support team working across many D2C brands, processes (CS, ACC, RET, NDR)
and pods. Built for the Datastraw Tech Internship assessment.

**Live app:** https://smart-roster-five.vercel.app (no login needed)

> 🚧 Work in progress. See [`docs/PROGRESS.md`](docs/PROGRESS.md) for the current build step and
> [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md) for every scheduling assumption.

## Tech stack

Next.js (App Router) + TypeScript (strict) · Tailwind CSS + shadcn/ui · Supabase (Postgres) ·
Zod · Vitest · deployed on Vercel. The scheduling engine is plain, deterministic TypeScript.

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + secret key
npx supabase login           # once, opens the browser
npx supabase link --project-ref <your-project-ref>
npm run db:push              # create the tables (supabase/migrations)
npm run db:seed              # load the demo dataset (replaces all data)
npm run dev                  # http://localhost:3000
```

| Script              | What it does                                                      |
| ------------------- | ----------------------------------------------------------------- |
| `npm run dev`       | Start the dev server                                              |
| `npm run build`     | Production build                                                  |
| `npm run typecheck` | Generate route types and run `tsc`                                |
| `npm run lint`      | ESLint                                                            |
| `npm test`          | Vitest (scheduler and helper unit tests)                          |
| `npm run format`    | Prettier                                                          |
| `npm run db:push`   | Apply new migrations to the linked Supabase project               |
| `npm run db:seed`   | Reset the database to the demo dataset                            |
| `npm run db:types`  | Regenerate `src/server/db/database.types.ts` from the live schema |

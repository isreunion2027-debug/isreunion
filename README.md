# Homecoming — Reunion 2026

Registration and payment-verification platform for the alumni reunion.
Next.js 16 (App Router) · Prisma 7 · PostgreSQL (Supabase) · Tailwind v4.

- Build plan and progress: [docs/PLAN.md](docs/PLAN.md)
- UI reference: [docs/design/reunion_demo.html](docs/design/reunion_demo.html)

## How payments work

Members register, pay by bKash / Nagad / Rocket / Bank, and submit the Transaction ID.
**Only admins** verify or reject payments in the admin panel; a registration becomes `CONFIRMED` only after that.

## Local development

```bash
npm install                      # also generates the Prisma client
cp .env.example .env             # then fill in values (see below)
npx prisma dev start isreunion   # local Postgres (or point DATABASE_URL/DIRECT_URL at Supabase)
npm run db:deploy                # apply migrations
npm run db:seed                  # event settings + payment methods (inactive)
npm run db:seed-admin            # first Super Admin from SEED_ADMIN_* in .env
npm run dev                      # http://localhost:3000
```

Without Supabase, uploaded photos are kept in the git-ignored `.data/` folder (development only).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (needs the database running) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm test` | Unit + integration tests (Vitest, local database only) |
| `npm run test:e2e` | Build, then browser tests (Playwright with the installed Google Chrome) |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |
| `npm run db:seed-admin` | Create the first Super Admin (sign in at `/admin-login`, then turn on 2FA) |

## Security notes

- All database access is server-side (`src/server`, `src/modules`); `src/lib/db.ts` is `server-only`.
- Supabase tables are locked to the Data API (RLS on, `anon`/`authenticated` revoked) by migration
  `20261218000100_supabase_lockdown`. Every new table must also enable RLS.
- Never put a secret in a `NEXT_PUBLIC_` variable. `SUPABASE_SERVICE_ROLE_KEY` is server-only.

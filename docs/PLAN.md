# Reunion Platform — Build Plan

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind v4 · Prisma 7 · Supabase (Postgres + Storage) · Better-Auth · Zod · Upstash · Vercel

**Payment model:** Manual payment (bKash / Nagad / Rocket / Bank). The member pays and submits the
Transaction ID. **Only admins** (Super Admin / Admin / Finance Manager) verify or reject it from the admin panel.
A registration becomes `CONFIRMED` only after an admin verifies the payment. The `providers/` interface keeps
SSLCommerz/bKash API checkout possible later without restructuring.

**UI reference:** [docs/design/reunion_demo.html](design/reunion_demo.html)

Legend: ✅ done · 🟡 in progress · ⬜ not started

---

## Phase 1 — Foundation
- ✅ 1.1 Scaffold Next.js 16 + TypeScript + Tailwind + ESLint (`src/`, App Router)
- ✅ 1.2 Install Prisma 7, pg driver adapter, Zod, server-only
- ✅ 1.3 `src/lib/env.ts` — Zod-validated environment variables (server-only)
- ✅ 1.4 `src/lib/db.ts` — Prisma client singleton (pooled connection)
- ✅ 1.5 Security headers (CSP, HSTS, frame, referrer, permissions) in `next.config.ts`
- ✅ 1.6 `.env.example`, `.gitignore`, folder structure, git init

## Phase 2 — Database
- ✅ 2.1 Prisma schema: auth tables, registrations, payments, payment methods, refunds, payment events, audit logs, event settings
- ✅ 2.2 Initial migration SQL (generated offline)
- ✅ 2.3 Supabase hardening migration: RLS on every table + revoke `anon`/`authenticated`
- ✅ 2.4 Seed: event settings + payment methods (+ super admin in Phase 6)
- ⬜ 2.5 Connect Supabase project and run `prisma migrate deploy` *(needs your Supabase URLs)*

## Phase 3 — Public website (from demo design)
- ✅ 3.1 Theme tokens (navy/gold), fonts (DM Sans + Hind Siliguri), layout, navbar, mobile menu, footer
- ✅ 3.2 Homepage: hero, live countdown, stats, features, how-to-join + fee card, photo card preview
- ✅ 3.3 About + Event pages (venue, schedule, rules, contact) — data from `event_settings` (cached, tag `event-settings`)
- ✅ 3.4 `error.tsx`, `not-found.tsx`, `robots.ts`, `sitemap.ts`, metadata; `/register` placeholder until Phase 4

## Phase 4 — Registration
- ✅ 4.1 Zod validation (shared client/server), BD phone normalisation, honeypot
- ✅ 4.2 Registration form (React Hook Form) + live total + fee card + success screen with code
- ✅ 4.3 Server Action: rate-limit → validate → open/deadline/guest-limit → one active registration per phone
      (advisory lock, race-safe) → unique code; fee & total computed server-side
- ✅ 4.4 Photo upload: browser shrinks to ≤1600px; server ≤4 MB (Vercel limit), magic-byte check, sharp decode,
      re-encode to WebP (EXIF/GPS stripped), random key, private Supabase bucket (local `.data/` in dev)
- ✅ 4.5 Vitest: 33 tests (validation, fake/oversized images, duplicates, double-submit race, limits)

## Phase 5 — Payment submission (member side)
- ✅ 5.1 `/payment`: lookup by code **and** phone; active methods + account numbers come from DB (admin controlled);
      "Pay now" from the registration success screen prefills code + phone (tab-only sessionStorage, never in the URL)
- ✅ 5.2 Submit Transaction ID + sender number → payment `PENDING` (amount from DB, never client);
      advisory lock blocks double submit; no new payment while one is pending/paid; resubmit allowed after rejection
- ✅ 5.3 Unique (provider, transactionId) — the same TrxID can't be reused; disabled methods refused server-side
- ✅ 5.4 `/status` page (code + phone), masked TrxID, rejection reason shown; inline success instead of a `/success` page
- ✅ 5.5 Playwright e2e (system Chrome, desktop + Pixel 7): all pages, mobile menu, full register-with-photo → pay → status flow

## Phase 6 — Admin authentication & RBAC
- ✅ 6.1 Better-Auth (email + password, Argon2id), DB sessions (8 h, revocable, no cookie cache), no public sign-up,
      HttpOnly `reunion-admin.*` cookies (`__Secure-` in production), disabled accounts blocked at session creation
- ✅ 6.2 TOTP two-factor (mandatory before any admin page), 10 one-time backup codes, 2FA lockout (5 tries / 15 min),
      login rate limit per IP and per email (5 / 15 min), audit log for login / failure / 2FA / logout
- ✅ 6.3 `permissions.ts` role → permission map; `requirePagePermission()` / `requirePermission()` / `requireApiPermission()` in the DAL
- ✅ 6.4 `/admin-login` (password → TOTP or backup code), `/admin/security` 2FA enrolment (QR + manual key),
      admin shell + dashboard placeholder, sign out, `proxy.ts` redirect (UX only — real checks stay in the DAL)
- ✅ 6.5 `npm run db:seed-admin` creates the first Super Admin from `SEED_ADMIN_*` env (never overwrites)
- ✅ 6.6 Tests: RBAC unit tests; Playwright login → forced 2FA enrolment → logout → TOTP login

## Phase 7 — Admin panel: payment control (core)
- ✅ 7.1 Admin sidebar (links shown per role) + dashboard: registrations, confirmed people, waiting verification, net collected, oldest pending
- ✅ 7.2 Payments queue (status tabs, search by code / TrxID / phone / name, paging) + detail page:
      verify ✔ (atomic: payment `PAID` + registration `CONFIRMED`, amount must match, advisory lock → two admins can't both verify)
      / reject ✖ with reason (member can pay again), same-sender warning, member photo
- ✅ 7.3 Payment methods: number, name, type, instructions, order, active. Placeholder / invalid numbers can't be activated;
      every change audited with old → new value
- ✅ 7.4 Event details + fee settings (fee, max people, open/close, deadline in BD time); public pages update at once (`updateTag`);
      new fee applies to new registrations only
- ✅ 7.5 Refunds (partial or full, never more than paid; full refund → registration `CANCELLED`) + audit log page (filter by area)
- ✅ 7.6 Registrations list (status tabs, search) + detail (photo via auth-only `/api/admin/registrations/[id]/photo`, payments);
      cancel / reject (blocked while a verified payment exists — refund first; waiting payments are cancelled with it)
- ✅ 7.7 Admin users (Super Admin only): create with one-time temporary password, change role, disable / enable,
      sign out everywhere, reset 2FA; cannot act on yourself; last Super Admin is protected. Change own password on Security page
- ✅ 7.8 Tests: 12 integration tests (incl. concurrent verify), 2 Playwright specs (verify/reject/settings/users/audit, 403 for a regular admin)

## Phase 8 — Photo card & extras
- ⬜ 8.1 Photo card PNG via `next/og` ImageResponse (only for `CONFIRMED`)
- ⬜ 8.2 Attendees list + CSV export, reports

## Phase 9 — Notifications
- ⬜ 9.1 Email (Resend) on submission / verification / rejection
- ⬜ 9.2 SMS (optional, BD SMS gateway)

## Phase 10 — Hardening & deploy
- 🟡 10.1 Tests (Vitest + Playwright): 65 unit+integration, 20 e2e (registration, payment, admin auth, admin panel, roles)
- ⬜ 10.1b Upstash Redis keys (rate limiting is in-memory until then — not reliable on Vercel)
- ⬜ 10.2 Sentry, Vercel deploy (region `sin1`), separate Preview/Production Supabase projects
- ⬜ 10.3 Supabase Pro (backups), Security Advisor check, launch checklist

---

## Deviations from the original structure (and why)
| Original | Now | Why |
|---|---|---|
| `src/middleware.ts` | `src/proxy.ts` | Next.js 16 renamed middleware → proxy |
| `api/auth/[...nextauth]` | *(not mounted)* | Better-Auth instead of Auth.js (revocable DB sessions + 2FA). Its HTTP handler is deliberately not exposed: login, 2FA and logout run through Server Actions (`auth.actions.ts`) that add our own rate limit + audit log, so there is no second, unthrottled login endpoint |
| `admin_sessions` table | `session` table (Better-Auth) | Same purpose, managed by Better-Auth |
| `photo_cards` table | — | Card is rendered on demand from the registration; nothing to store |
| — | `payment_methods` table | Admin controls which methods/numbers are shown |

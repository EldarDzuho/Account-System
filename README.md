# Saraya Accounts Console

A Next.js App Router control plane for Saraya platform accounts. It aligns Supabase auth, Prisma models, and Tailwind-powered UI for operations teams.

## Stack

- Next.js 14 (App Router) + React 18
- Tailwind CSS with Space Grotesk for bold typography
- Prisma ORM targeting Supabase Postgres
- Supabase Auth + Storage integration helpers
- Framer Motion, Lucide icons for motion-rich admin UI

## Getting Started

1. Copy `.env.example` to `.env` and fill in the Supabase + platform secrets supplied by infrastructure.
2. Install dependencies:
   ```pwsh
   npm install
   ```
3. Generate the Prisma client (after ensuring `DATABASE_URL` is set):
   ```pwsh
   npx prisma generate
   ```
4. Run the dev server:
   ```pwsh
   npm run dev
   ```
5. Visit `http://localhost:3000/admin` and provide an `x-admin-email` header that matches `ADMIN_EMAILS` when calling the APIs (Supabase session tokens are used in production).

## Database Schema

The Prisma schema (`prisma/schema.prisma`) defines:
- `Account` core profile referencing Supabase user ids
- `CoinWallet` + `XpProfile` singletons per account
- `Platform`, `PlatformMembership` for entitlements / API key rotation
- `ActivityEvent` and `AdminAuditLog` for observability

Run migrations with your preferred workflow (`prisma db push`, `prisma migrate dev`, or managed by Supabase SQL editor).

## API Surface

| Route | Method | Description |
| --- | --- | --- |
| `/api/accounts` | GET | Admin list of accounts + related wallet/xp data |
| `/api/accounts` | POST | Admin account creation + platform enrollment |
| `/api/accounts/[id]` | PATCH/DELETE | Update status, balances, or soft delete |
| `/api/platforms` | POST | Platform-facing hook to append activity + adjust balances |
| `/api/admin` | GET | Dashboard metrics + latest activity |

All admin endpoints expect either a Supabase bearer token or an `x-admin-email` header that matches `ADMIN_EMAILS` (useful for secure service-to-service calls).

## Frontend Experience

- Landing page markets the platform value prop with gradient surfaces.
- `/admin` renders a dynamic dashboard (Framer Motion cards, account table, create form, activity feed) pulling from the API endpoints above.
- Tailwind config (`tailwind.config.ts`) defines brand colors, glassmorphism surfaces, and a card shadow used consistently.

## Scripts

- `npm run dev` – Next.js dev server
- `npm run build` – production build
- `npm run start` – run compiled output
- `npm run lint` – lint with ESLint
- `npm run prisma:generate` – generate Prisma client
- `npm run prisma:push` – push schema to DB
- `npm run prisma:migrate` – apply migrations in production

## Deployment Notes

- Deploy via Coolify, ensuring environment variables are injected at deploy time.
- Supabase service role key must remain server-side only; never expose it to the browser.
- Rotate platform API keys and update corresponding env vars, then trigger `POST /api/platforms` calls to sync hashed values if needed.

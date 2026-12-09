# رفل جيم · Rafal Gym

منصة تدريب أونلاين: موقع تعريفي، استمارة اشتراك، تطبيق المتدرب، ولوحة أدمن.
Online coaching platform: landing site, sign-up flow, trainee app and admin panel.

- Next.js 16 (App Router, Cache Components)
- Supabase (Auth, Postgres, Storage)
- Prisma 7
- Arabic (default, RTL) and English

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the Supabase values
npm run db:deploy            # apply migrations
npm run admin:create         # create the first admin account
npm run dev
```

### Environment variables

| Name | What |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `SUPABASE_SECRET_KEY` | Supabase secret key (server only) |
| `DATABASE_URL` | Pooled connection (port 6543, `?pgbouncer=true`) |
| `DIRECT_URL` | Direct connection (port 5432), used by migrations |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Coach WhatsApp number, international format |

All data lives in Supabase. Row Level Security is on for every table; only the server reads and writes through Prisma.

## Scripts

- `npm run dev`: development server
- `npm run build`: production build
- `npm run typecheck` / `npm run lint`
- `npm run db:deploy`: apply migrations
- `npm run admin:create`: create an admin account

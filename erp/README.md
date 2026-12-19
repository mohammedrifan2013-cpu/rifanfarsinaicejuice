# RF ICE POPS ERP

Next.js application scaffold for the RF ICE POPS manufacturing, wholesale and retail ERP. The existing public website at the repository root is intentionally left unchanged; deploy this app with Vercel Root Directory set to `erp`.

## Stack
- Next.js + TypeScript
- Supabase Auth and PostgreSQL
- Currency: LKR

## Setup
1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env.local` and add the Supabase Project URL and publishable/anon key.
3. Create the first administrator user in Supabase Authentication. Then insert a matching profile row with role `admin` (see schema comments).
4. Deploy on Vercel with Root Directory `erp` and add the same environment variables.

Never expose a Supabase service-role key in browser code. This scaffold is not yet a complete ERP: transaction screens, role administration, stock posting, accounting workflows, audit review and production testing must be completed before live business use.

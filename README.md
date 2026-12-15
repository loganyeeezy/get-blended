# Get Blended

Haircut booking for a solo barber. Customers sign up, pick a service, day and time, and manage their bookings. The barber runs the shop from an admin page. Payment is in person.

Built with Next.js, Supabase and Vercel. Made for MIS325.

## Features

- **Customers:** sign up / log in (email + password, no email confirmation), book a service at an open time with an optional note, see upcoming and past bookings, cancel or reschedule up to 2 hours before, review completed visits.
- **Barber (admin):** see the week's bookings with customer name, phone and note; mark them done or cancelled; edit services and prices; set weekly hours and days off; upload gallery photos; set an optional shop location (Shop tab). No location is shown until one is entered.
- **Home page:** services and prices, gallery, reviews with average rating, opening hours.

Times are in `America/Chicago`. To change the name, time zone or rules, edit `lib/config.ts` (and `shop_tz()` in `supabase/schema.sql` for the time zone).

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query:** paste all of `supabase/schema.sql`, run it. Then do the same with `supabase/seed.sql` for sample services and hours.
3. **Authentication → Sign In / Providers → Email:** turn **off** "Confirm email".
4. **Project Settings → API:** copy the Project URL and the publishable (anon) key.

### 2. Run locally

```bash
cp .env.example .env.local   # then paste the URL and key into .env.local
npm install
npm run dev
```

Open http://localhost:3000.

### 3. Make yourself the barber

Sign up in the app, then in Supabase **SQL Editor** run (with your email):

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

Log out and back in; an **Admin** link appears in the header.

### 4. Deploy

1. Push this folder to a new GitHub repository.
2. In [Vercel](https://vercel.com): **Add New → Project**, import the repo.
3. Add the two environment variables from `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) and deploy.

## How it's built

| Path | What it does |
| --- | --- |
| `app/page.tsx` | Home page |
| `app/book/` | 3-step booking flow and its server action |
| `app/account/` | Customer bookings, cancel, reschedule, reviews |
| `app/admin/` | Barber pages: bookings, services, hours, gallery |
| `app/(auth)/` | Log in, sign up, log out |
| `lib/slots.ts` | Works out free start times for a day |
| `lib/time.ts` | Shop time zone and date formatting |
| `proxy.ts` | Refreshes the login session; sends signed-out visitors to log in |
| `supabase/schema.sql` | Tables, security rules, booking checks, photo storage |

The database enforces the rules too, not just the pages: Row Level Security limits who sees and changes what, a trigger checks every booking is in the future, inside opening hours, not on a day off and (for customers) changed only more than 2 hours ahead, and an exclusion constraint stops two bookings overlapping.

# Setup & Deployment Runbook

This guide walks through setting up local development, connecting the free Supabase database & authentication backend, and deploying the PWA to Vercel.

---

## 1. Prerequisites

- **Node.js** `22+` recommended (`20.9+` minimum; `@supabase/supabase-js` recommends Node 22+ for upcoming releases)
- **npm** `10+`
- A free [Supabase](https://supabase.com) account
- A free [Vercel](https://vercel.com) account (for production HTTPS hosting & mobile PWA installation)

---

## 2. Local Installation

```bash
npm install
cp .env.example .env.local
```

Start the local development server:

```bash
npm run dev
```

Open `http://localhost:3000`. Before configuring Supabase credentials, the app will render a helpful configuration notice instead of crashing.

---

## 3. Configure Supabase (Free Database + Auth)

1. Go to [supabase.com](https://supabase.com) and click **New Project**.
2. Choose a project name (e.g. `budget-app`), generate a strong database password, select the region closest to you, and choose the **Free** plan.
3. Once provisioned, open **Project Settings -> API** (or **Data API / API Keys**):
   - Copy the **Project URL** into `NEXT_PUBLIC_SUPABASE_URL` in `.env.local`.
   - Copy the **Publishable key** (or legacy `anon` public key) into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`.
4. **Apply Database Migrations**:
   - Open the **SQL Editor** in your Supabase dashboard.
   - Run every SQL file under `supabase/migrations/` in numerical order:
     1. [`supabase/migrations/0001_initial_profiles.sql`](../supabase/migrations/0001_initial_profiles.sql)
     2. [`supabase/migrations/0002_workspaces_and_accounts.sql`](../supabase/migrations/0002_workspaces_and_accounts.sql)
     3. [`supabase/migrations/0003_groups_and_shared_expenses.sql`](../supabase/migrations/0003_groups_and_shared_expenses.sql)
     4. [`supabase/migrations/0004_direct_ious.sql`](../supabase/migrations/0004_direct_ious.sql)
     5. [`supabase/migrations/0005_update_shared_expense_rpc.sql`](../supabase/migrations/0005_update_shared_expense_rpc.sql)
     6. [`supabase/migrations/0006_subscriptions_and_receipts.sql`](../supabase/migrations/0006_subscriptions_and_receipts.sql)
   - Verify that every table in `public` has **Row Level Security (RLS)** enabled.
5. **Configure Authentication URLs**:
   - Go to **Authentication -> URL Configuration**.
   - Set **Site URL** to `http://localhost:3000` for local testing (later update to your Vercel production URL).
   - Under **Redirect URLs**, add:
     - `http://localhost:3000/auth/callback`
     - `https://<your-vercel-domain>/auth/callback`
6. Restart `npm run dev` and test creating an account on `/login`.

> [!NOTE]
> By default, Supabase requires email confirmation on sign-up. For quick local development, you can inspect confirmation links in your inbox, or temporarily disable **Confirm email** under **Authentication -> Providers -> Email** while testing. Re-enable it before inviting real users.

---

## 4. Deploy to Vercel (Free HTTPS Hosting)

PWAs require HTTPS to register service workers and support installation on phones.

1. Push this repository to GitHub (or GitLab / Bitbucket).
2. Sign in to [vercel.com](https://vercel.com) and click **Add New -> Project**.
3. Import your repository. Vercel auto-detects Next.js.
4. Add the following **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` = `https://<your-project>.vercel.app`
5. Click **Deploy**.
6. Update Supabase **Authentication -> URL Configuration** with your live Vercel URL and `/auth/callback` redirect URL.

---

## 5. Testing PWA Installation

Once deployed over HTTPS (or locally on `localhost:3000`):

- **Desktop Chrome / Edge**: Open the app and click the **Install** icon in the address bar.
- **Android Chrome**: Open the app, tap the browser menu, and select **Install app** / **Add to Home screen**.
- **iOS Safari**: Open the app in Safari, tap **Share -> Add to Home Screen**.
- **Offline test**: Open DevTools -> Application -> Service Workers, verify the worker is active, toggle **Offline**, and navigate to a new page to see the `/offline` fallback screen.

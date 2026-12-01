# Setup guide: Zilzal Off Road dashboard

This is a one-time setup, about 20 minutes. You need your **Supabase**, **Vercel** and **Google** accounts.

> Never commit keys or emails to this repository. It is public. Secrets go only in Supabase, Vercel and Google settings.

---

## 1. Create the Supabase project

1. Go to <https://supabase.com/dashboard> → **New project**.
   - Name: `zilzal-dashboard`
   - Region: the one closest to the team (e.g. *Central EU (Frankfurt)* or *South Asia (Mumbai)*)
   - Save the database password somewhere safe (you won't need it for the app).
2. When the project is ready, open **SQL Editor** → **New query**. Paste the whole contents of
   [`supabase/migrations/0001_foundation.sql`](supabase/migrations/0001_foundation.sql) and click **Run**.
3. Make yourself the first admin. Run this in a new query, using **your own Google email** in lowercase:

   ```sql
   insert into public.members (email, role) values ('your.email@gmail.com', 'admin');
   ```

4. Go to **Project Settings → API** (or the **Connect** button) and copy:
   - **Project URL**: `https://xxxx.supabase.co`
   - **anon / publishable key**: this key is designed to be public. The security rules in the database protect the data.

## 2. Create the Google sign-in client

1. Go to <https://console.cloud.google.com/> → create a project named `Zilzal Dashboard`.
2. **APIs & Services → OAuth consent screen** (also called *Google Auth Platform → Branding*):
   - User type: **External**
   - App name `Zilzal Off Road Dashboard`, with your support email
   - Scopes: the defaults (`email`, `profile`, `openid`) are enough for Phase 1
   - Under **Audience**, click **Publish app**. Otherwise only listed test users can sign in.
     These basic scopes don't need Google verification.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized redirect URIs**: `https://xxxx.supabase.co/auth/v1/callback` (your Supabase project URL + `/auth/v1/callback`)
4. Copy the **Client ID** and **Client secret**.
5. Back in Supabase: **Authentication → Sign In / Providers → Google** → enable it, paste the Client ID and secret, and save.

## 3. Deploy on Vercel

1. Go to <https://vercel.com/new> → import the GitHub repo `zilzal-4x4`.
2. Framework: Next.js (auto-detected). Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your anon / publishable key |

3. Click **Deploy**. You'll get a URL like `https://zilzal-dashboard.vercel.app`.
4. In **Vercel → Project → Settings → Git**, set the **Production Branch** to the branch you want live (e.g. `main`).

> If you add or change environment variables later, **redeploy**. `NEXT_PUBLIC_*` values are baked in at build time.

## 4. Tell Supabase where the app lives

In Supabase, go to **Authentication → URL Configuration**:

- **Site URL**: `https://zilzal-dashboard.vercel.app` (your Vercel URL)
- **Redirect URLs**: add
  - `https://zilzal-dashboard.vercel.app/auth/callback`
  - `https://*-<your-vercel-team>.vercel.app/auth/callback` (optional, for preview deployments)
  - `http://localhost:3000/auth/callback` (optional, for local development)

## 5. Sign in and invite the team

1. Open the Vercel URL → **Sign in with Google** using the email from step 1.3.
2. Go to **Team** → add each teammate's Google email and choose a role:
   - **Admin**: manages team and settings, plus everything an editor can do
   - **Editor**: adds, changes and deletes content
   - **Viewer**: read-only
3. Send them the link. They sign in with Google, and that's it.
   On a phone, use *Add to Home Screen* to open it like an app.

Removing someone on the Team page cuts their access right away.

---

## Local development (optional)

```bash
cp .env.example .env.local   # then fill in the two values
npm install
npm run dev                  # http://localhost:3000
```

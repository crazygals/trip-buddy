# 🧳 Trip Buddy

A playful trip planner for you and your friends: shared itinerary, bill splitter with
"who owes whom", a group packing list, a mood board, a currency converter, a Google Photos
link and email reminders. Built with React + Vite + Tailwind and Supabase, and hosted free on GitHub Pages.

---

## 1. Supabase setup (one time, ~5 min)

1. Create a **new project** at https://supabase.com.
2. **SQL Editor → New query** → paste all of `supabase/01_schema.sql` → **Run**.
   - If you already ran an earlier copy without the `settlement` category, run this as well:
     ```sql
     alter table public.expenses drop constraint expenses_category_check;
     alter table public.expenses add constraint expenses_category_check
       check (category in ('food','transport','stay','activities','shopping','other','settlement'));
     ```
3. **Authentication → Sign In / Providers → Email**: make sure it's enabled.
   - *Confirm email* ON (default): friends must click a link before their first sign-in.
   - Turn it OFF if you want instant sign-up while testing.
4. **Authentication → URL Configuration**: set **Site URL** to your Pages URL,
   e.g. `https://YOUR-USERNAME.github.io/trip-buddy/`, and add the same URL under **Redirect URLs**.
   Without this, confirmation and password-reset emails send people to localhost.
5. **Project Settings → API**: copy the **Project URL** and the **anon public** key.

## 2. Run locally

```bash
cp .env.example .env      # paste your URL + anon key
npm install
npm run dev               # http://localhost:5173
```

## 3. Deploy to GitHub Pages

1. Push this folder to a GitHub repo (branch `main`).
2. Repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Repo → **Settings → Pages → Source: GitHub Actions**.
4. Push again (or run the workflow from the **Actions** tab). The site goes live at
   `https://YOUR-USERNAME.github.io/REPO-NAME/`.

The anon key is safe in a public site: Row Level Security makes sure each trip's data is only visible to its members.

---

## How it works

| Feature | Where |
|---|---|
| Trips, invite by code or email | `TripsPage`, `Settings`; invite links look like `…/#/join/ABC123` |
| Expenses + splits | `Expenses`, `ExpenseForm` → `save_expense()` RPC (saves expense and splits together) |
| Who owes whom | `lib/settle.js`: net balance per person, then fewest transfers. **Paid** records a settle-up entry |
| Itinerary | `Itinerary`: day tabs, up/down reorder, Google Maps + Waze links built from the place name |
| Packing | `Packing`: Mine / Group (claim "I'll bring it") / Everyone's lists, live progress |
| Reminders | `Reminders`: stored in `reminders`. **Emails are sent by the Edge Function in Step 3** |
| Mood board | `MoodBoard`: photos (private Storage bucket), links, sticky notes, colours |
| Converter | `Converter`: free daily rates from open.er-api.com, cached for offline use |
| Live sync | `hooks/useTripTable.js`: Supabase Realtime refetches when anyone changes something |

Foreign-currency expenses save the exchange rate at the moment they're logged, so balances don't drift later.

## Project structure

```
src/
  App.jsx               routes (HashRouter, so Pages refreshes never 404)
  components/           ui kit (Card, Button, Sheet, Sticker…), TripLayout + floating dock, forms
  hooks/                useAuth, useTripTable (realtime), useTripCtx
  lib/                  supabase client, settle-up maths, currency, formatting, constants
  pages/                Home (bento), Expenses, Itinerary, Packing, MoodBoard, Reminders, Converter, More, Settings
supabase/01_schema.sql  database, security rules, realtime, storage
```

---

## Feature pack (receipts, budget, polls, documents, map, weather, QR, recap, reminders)

Already applied to the live project. For a fresh project, run these in order in the SQL Editor:
1. `supabase/01_schema.sql`
2. `supabase/02_features.sql`
3. Deploy `supabase/functions/send-reminders/index.ts` as an Edge Function named `send-reminders`, with **Verify JWT turned off**.
4. Add Edge Function secret `RESEND_API_KEY` (or `BREVO_API_KEY`). Optional: `FROM_EMAIL`, `FROM_NAME`, `SITE_URL`.
5. `supabase/03_reminder_schedule.sql` (runs the function every 5 minutes)

Free services used, no keys needed: Open-Meteo (weather), OpenStreetMap/Nominatim (map + place search), open.er-api.com (currency).

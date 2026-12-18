# MOVA

Move. Meet. Belong.

MOVA is a mobile-first social sports network for **Tagum** and **Davao**. Home is a city feed of posts from people and groups, with a panel of upcoming events above it. Anyone can ask for company on a short run, host an event, join a group that is looking for people, or book a court nearby. Court owners get a separate account to manage their hours and bookings. People RSVP to a session with a real capacity and waitlist, and check in with a QR code. Attendance boards are kept **one sport at a time**. They count check-ins only. They are not official results, and pickleball attendance is **not DUPR**.

The app is Expo SDK 54 (React Native 0.81.5, React 19.1) with Expo Router. It runs in the browser through React Native Web, so you can preview it without a Mac. Phone builds are prepared for EAS, but the bundle ids and developer accounts are **not confirmed**.

## Run it in the browser

```bash
npm install
npx expo start --web --port 43123
```

Open http://127.0.0.1:43123. With no Supabase keys, the app boots in **demo mode**. The banner says so. Sample players are fictional and every one of them is marked demo.

Handy sample accounts, if you use the form instead of the buttons:

| Email | Password | Who |
| --- | --- | --- |
| maya_santos@demo.mova.app | demomova1 | Davao pickleball host |
| paolo_reyes@demo.mova.app | demomova1 | Tagum, on the Saturday waitlist |
| kenji_uy@demo.mova.app | demomova1 | Demo steward, sees the report queue |
| rosa_courts@demo.mova.app | demomova1 | Court owner in Tagum, opens the court dashboard |

Demo data lives in this browser (`localStorage`). **Reset demo data** in Settings restores the sample. Nothing is sent to a server.

## Checks

```bash
npm test
npm run typecheck
npx expo export --platform web
```

The static site lands in `dist/`.

GitHub Actions runs the same three checks on every pull request and on each push to `main` (`.github/workflows/checks.yml`).

## Plug in Supabase

1. Create a Supabase project.
2. In the SQL editor, run the migrations **in order**:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_functions.sql`
   - `supabase/migrations/0003_policies.sql`
   - `supabase/migrations/0004_storage.sql` (needs Supabase Storage)
   - then `0005` through `0012`, in number order
3. Copy `.env.example` to `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

The anon key is public by design. **Row Level Security** is on for every table. Do not put the service-role key in `.env` with an `EXPO_PUBLIC_` prefix, and do not paste it into the app. Restart Expo after changing `.env`.

Until both values are real `https` project credentials, `src/data/mode.ts` keeps the app in demo mode. Placeholder values such as `YOUR_PROJECT` and `your-anon-key` also stay in demo mode.

### Edge functions

Deploy from the Supabase CLI (or paste into the dashboard). Set the function secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the Supabase dashboard. The functions read those themselves.

- `supabase/functions/push` — opt-in Expo push. A repeated idempotency key does not send twice. The app never calls `exp.host` itself.
- `supabase/functions/delete-account` — the signed-in user can delete their auth user and their rows. The service role stays on the server.

Optional: a database webhook on `notifications` insert can POST to the push function with the user’s JWT so a waitlist promotion also tries a push. In-app notifications are written by the RSVP SQL function either way.

### Development seed

```bash
# .env also needs the server-only key, never committed
SUPABASE_SERVICE_ROLE_KEY=...
npm run seed:demo
```

That creates three accounts (`maya@demo.mova.app`, `paolo@demo.mova.app`, `liza@demo.mova.app`, password `demomova1`), marks `is_demo`, and adds one community whose name starts with `[DEMO]`. It refuses to run if the service-role key is missing. Do not point it at production.

Clients cannot flip `is_steward` or `is_demo` on their own profile. A trigger puts those columns back unless the caller is the service role.

## What the product does

The bottom bar has four places and a create button: **Home**, **Courts**, **+**, **Shop**, **You**.

- **Home** — pick Tagum or Davao. The "Upcoming" panel lists events with photos, and its **Pick a sport** dropdown changes only that panel. Below it, "Groups looking for people" and the city feed. The feed mixes every sport in the chosen city in a random order (`src/domain/feed.ts`); Shuffle draws a new order.
- **Invites** — the create screen starts with one dropdown: invite people to join me, host an event, share a post, or log an activity. An invite carries a day, a time, and a meeting place. Other players tap Join, and the person who asked gets a notification and sees who is coming. A group can post the same way, so a running club or a hiking group can ask for joiners.
- **Courts** — courts in the chosen city, filtered by sport. A court page shows each hour of the day as Open, Booked, Closed, or Passed. Pick a day, how many hours, and a start time, then pay. An hour can be booked once; the second person is refused (`src/domain/courts.ts`, and `public.confirm_court_booking` on the server). Your bookings are listed on the Courts tab and can be cancelled before they start.
- **Court owner account** — chosen at sign-up ("Account type"). The court dashboard lists the owner's courts, lets them add or edit a court (sports, address, opening hours, price), close or reopen single hours, and see or cancel bookings. A player account cannot open these tools, and an owner can only change their own courts. The account type cannot be changed from the app afterwards.
- **Photos** — profile photo, cover, group banner, event cover, and court photo all open the same editor: drag the photo, zoom, and the frame shows exactly what is saved (`src/domain/crop.ts`). In the browser the crop is drawn on a canvas. On a phone it uses `expo-image-manipulator`, which has not been run on a device yet.
- **Events** — place, map link, timezone (default Asia/Manila), capacity. RSVP is transactional: a full session waitlists, and cancelling a going spot promotes the earliest waitlist row in the same transaction (`public.rsvp_event` / `public.cancel_rsvp`, mirrored by `src/domain/rsvp.ts`).
- **QR attendance** — a going player gets a `mova1` code. Hosts and community moderators check it in. A second scan is a no-op.
- **Notifications** — in-app notifications and short notes. Push is opt-in and only leaves the server function.
- **Board** — one sport, one city, checked-in sessions. Private profiles are excluded. There is no combined ranking and no skill rating. The pickleball board says it is not DUPR. Verified match results are not invented.
- **Safety** — report, block, hide, community moderation, profile visibility (public / members / private), and account deletion.

## Host the web build for free

The export is a single-page static site.

- **Netlify:** `netlify.toml` builds with `npx expo export --platform web` and publishes `dist/`. `public/_redirects` rewrites every path to `index.html` so client routes work. Leave the Supabase variables empty and the site stays in demo mode, with a small Demo label. The demo site at https://mova-davao.netlify.app/ is not connected to this repository, so it changes only when a build is uploaded: `npm run deploy:netlify` builds and publishes it when `NETLIFY_AUTH_TOKEN` (a Netlify personal access token) is in the environment. Keep that token out of the repository and out of `.env` files with an `EXPO_PUBLIC_` prefix.
- **Vercel:** `vercel.json` does the same. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as build environment variables if you want the hosted site to talk to Supabase. Leave them empty to ship the demo.

There is no Mac requirement for the web preview.

## iPhone builds (not confirmed)

`eas.json` has development, preview, and production profiles. `app.json` uses the placeholder ids `app.mova.social` on iOS and Android. Those identifiers, the Apple Developer account, the Google Play account, and the EAS project id are **unconfirmed**. An iPhone 13 Pro Max install needs an EAS build (internal distribution or TestFlight) after an Apple Developer account exists. This repo does not submit to the stores.

```bash
npx eas login
npx eas init          # creates a real project id; do this when the account exists
npx eas build --platform ios --profile preview
```

## Brand files

The interface is white, light green, and black. White `#FFFFFF` is the page, light green `#DDF3BC` and `#F3FAE8` mark panels, pills, and the selected tab, and black `#111311` is text and primary buttons. The logo's lime `#A8E60F` is used only as a small accent (the + icon, shop headline). The values are in `src/ui/theme.ts`.

**App icon.** The icon is the owner's wave symbol. `assets/brand/mova-wave.svg` is its vector (lime `#BEE639`), drawn to match `assets/legacy/logo-original.png`. `node scripts/build-icons.mjs` renders `assets/icon.png`, `icon-rounded.png`, `adaptive-icon.png` (foreground inside Android's safe zone, on charcoal `#141414`), `adaptive-icon-monochrome.png` (Android 13 themed icon), `splash.png` (on charcoal) and `favicon.png` from it, with a heavier line so the icon reads at small sizes. The owner chose this lime on 14 December 2026.

**Wordmark.** These references from the owner are kept unedited:

- `assets/logo-original.png` — the wave mark above the MOVA wordmark, black and lime on white.
- `assets/icon-original.jpg` — the earlier wave app icon, kept for reference and no longer used.

`node scripts/build-brand.mjs` derives the wordmark and link preview from the wave logo by cropping and resizing. Nothing is redrawn.

| File | What it is |
| --- | --- |
| `assets/wordmark.png` | The logo cropped to its artwork, with the white paper made transparent. Header and sign-in. |
| `public/og.png` | The logo on white, for link previews. |

The earlier lime-figure logo is in `assets/legacy/figure/`, and the first wave symbol (the app icon's source) is in `assets/legacy/`.

Sample photos in `assets/samples/` are Unsplash images used only as editable stand-ins. They are not photos of MOVA members or Davao events. Replace any of them in the app (profile photo, cover, meetup cover, community banner, gallery). In demo mode the replacement stays on this device. In live mode it uploads to the `post-media` bucket.

| File | Unsplash photo |
| --- | --- |
| `court.jpg` | photo-1554068865-24cecd4e34b8 |
| `run.jpg` | photo-1476480862126-209bfaa8edc8 |
| `hike.jpg` | photo-1551632811-561732d1e306 |
| `ball.jpg` | photo-1546519638-68e109498ffc |
| `dance.jpg` | photo-1508700929628-666bc8bd84ea |
| `park.jpg` | photo-1441974231531-c6227db76b6e |
| `portrait-a.jpg` | photo-1544005313-94ddf0286df2 |
| `portrait-b.jpg` | photo-1506794778202-cad84cf45f1d |
| `shop-hero.jpg` | photo-1552674605-db6ffd4facb5 |
| `shop-train.jpg` | photo-1517836357463-d25dfeac3438 |
| `shop-ride.jpg` | photo-1541625602330-2277a4c46182 |
| `shop-gear.jpg` | photo-1483721310020-03333e577078 |

Unsplash License: https://unsplash.com/license

"See all" on the Home events panel opens the full list, which searches by day, sport, skill, and price. Join uses the transactional RSVP. Activity posts can carry a distance, a duration, photos, and heart, clap, or trophy reactions. A map block appears only when someone typed a place. It is not a GPS route. Profile has a cover, a photo, a summary grid, a week strip, and weekly stats. Migration `0005_light_features.sql` adds the columns, `saved_events`, and `gallery_items`, each with row-level security.

## Payments

A host picks Free, Per hour, Per person, or Entrance fee per person. Checkout multiplies that rate by the hours or people, then adds the fee from `src/domain/fees.ts`. The default fee is 7% of that subtotal, rounded to the nearest peso. Set `FEE_MODE=flat` on the checkout function to charge ₱15 instead. The checkout screen shows price, MOVA fee, and total. Organizer payouts are the price only.

GCash and Maya go through PayMongo or Xendit from `supabase/functions/checkout`. `supabase/functions/payment-webhook` confirms a provider event once; a repeated event id does not confirm again. The webhook checks PayMongo's `Paymongo-Signature` with `PAYMONGO_WEBHOOK_SECRET`, or Xendit's `x-callback-token` with `XENDIT_CALLBACK_TOKEN`, and only marks a payment paid when the provider's amount and currency match the payment. Put `PAYMONGO_SECRET_KEY` or `XENDIT_SECRET_KEY`, `PAYMENTS_PROVIDER`, the matching webhook secret, and `PAYMENTS_RETURN_URL` in the function secrets. They are listed in `.env.example` and must not be prefixed with `EXPO_PUBLIC_`.

With no keys, demo mode runs a simulated checkout and says so. Nothing is charged. On a live Supabase project with no provider keys, the checkout function refuses to mark anything paid unless the function secret `ALLOW_SIMULATED_PAYMENTS=true` is set; use that only on a test project. Every amount is priced on the server from the court, session, ticket tier, cart, or the MOVA Plus price; the app never sends an amount. Cancelling a paid session marks the payment refunded and promotes the waitlist, with MOVA Plus members ahead of earlier free spots. Free sessions stay free. MOVA Plus is ₱99 a month in the same file and does not sell a verified ranking. Venues marked Featured are a paid placement and are labeled. The shop is a MOVA Activewear storefront: a promo bar, a dark hero, category tiles, and light product cards. The nine photos in `assets/shop/` are the owner's product shots, used as-is for the Black color (the bottle is Steel). Other colors stay as a tinted card until an admin uploads that color. Prices on those nine are labeled Sample so they can be edited. Each product has stock per color and size. Apply `supabase/migrations/0007_pricing_products.sql` and `0008_shop_variants.sql` after `0006`. Race tickets are one dropdown for 3K, 5K, 10K, or 21K.

Apply `supabase/migrations/0006_money.sql` after the earlier migrations.

Migration `0012_security_hardening.sql` keeps push tokens and home location in an owner-only `profile_private` table, hides each player's check-in QR code from others, requires a paid payment before a seat in a paid session, limits community posts and sessions to members, and keeps payment records when an account is deleted. `supabase/tests/security.sql` checks these rules; run it against a scratch database with every migration applied:

```
psql "$SCRATCH_DATABASE_URL" -f supabase/tests/security.sql
```

It prints `security checks passed`, or stops at the first rule that failed.

A court booking is a payment with a day and a start hour. The checkout function reads the court's price and checks the hour on the server, and `confirm_court_booking` locks the court row and checks again before it writes the booking, so two people cannot hold the same hour. `supabase/migrations/0010_invites_court_owners.sql` adds the account type, invite posts and joins, court owners, opening hours, closed hours, and those functions. Apply it after `0009`.

## What works without Supabase

Demo mode is a full local session: posts, invites and joins, photos with cropping (kept on device as data URLs), comments, reactions, follows, communities and roles, events, transactional RSVP and waitlist promotion, court booking by the hour, the court owner dashboard, simulated checkout, QR codes, check-in, reports, blocks, moderation, privacy switches, and account deletion on this device. This is the mode that has been tested, in the browser.

## What is ready but needs a project

None of the live paths below have been run against a real Supabase project yet. They are written and typechecked only.

- Email sign-up and sign-in, with a profile row created by a trigger.
- Invites, court owner accounts, opening hours, and court bookings from migration `0010`.
- The same actions against Postgres, with RLS.
- Photo upload to the `post-media` bucket.
- The push function actually calling Expo, which also needs a physical build before a real `ExpoPushToken` exists. The settings switch stores the opt-in either way.
- Account deletion through the edge function, which also removes the auth user.
- Camera QR scanning. The code and the check-in screen work in the browser by pasting the code or tapping a name. A camera scanner belongs in a dev client, not the static web export.

## Layout

| Path | Role |
| --- | --- |
| `app/` | Expo Router screens |
| `src/domain/` | RSVP, boards, privacy, push decisions, time, court hours, feed order, photo crop. Covered by tests. |
| `src/ui/` | Theme, shared components, the feed card |
| `scripts/build-brand.mjs` | Rebuilds the icon, wordmark, splash, and link preview from the two references |
| `src/data/demoStore.ts` | Demo mode |
| `src/data/supabaseApi.ts` | Live mode |
| `supabase/migrations/` | Schema, functions, RLS, storage |
| `supabase/functions/` | Push and account deletion |
| `tests/domain.test.ts` | Rules, including “RLS on every table” and “no service-role secret in the client” |
| `tests/social.test.ts` | Feed order, invites, photo crop, court hours, booking an hour once, court owner permissions |

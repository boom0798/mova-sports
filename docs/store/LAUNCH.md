# Getting MOVA into Google Play and the App Store

The React Native app in this repo is what goes to the stores. The Netlify site is a preview of the same code.
Run `npm run store:check` at any time: it lists what still blocks a store build. A production build on EAS stops with the same list.

Steps marked **Jom** need the owner's own accounts, payments or signature, so only Jom can do them.

## 1. Decisions (Jom)

1. **App icon.** `assets/icon.png` and `assets/adaptive-icon.png` are missing on `main` (see `MISSING_ASSETS.md`). Merge pull request #2 (wave icon) or restore the original files. Without them no phone build can run.
2. **Which features ship first.** Pick the draft pull requests to merge before the first release.
3. **Paid features: hidden (decided 19 December 2026).** MOVA Plus, checkout, race tickets, courts and court booking, the shop, paid sessions and downpayments are hidden unless a build sets `EXPO_PUBLIC_PAID_FEATURES=on` (see `src/domain/features.ts`). Turn them on only once a payment provider is live, and with Apple's in-app purchase for MOVA Plus.
4. **App id.** `app.mova.social` is used for iOS and Android. It cannot be changed after the first upload.
5. **Support email, legal name and minimum age.** Put them in `src/legal/legal.json` (`contactEmail`, `operator`, `minimumAge`). The privacy policy, terms and deletion page read them.
6. **The 10% downpayment commission** (inside the downpayment or added on top), once payments go live.

## 2. Live backend (Jom, then Claude)

The store app must connect to a real backend, not the demo data.

1. **Jom:** create a Supabase project at supabase.com (the free plan is enough to start).
2. Apply every file in `supabase/migrations/` in order, and deploy the functions in `supabase/functions/` (`delete-account` is required by both stores). The README has the commands.
3. In the Supabase dashboard, set the function secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The service role key never goes in the app or the repo.
4. Create one test account for the store reviewers.

## 3. Expo (Jom)

1. Create a free account at expo.dev.
2. In this repo: `npx eas login`, then `npx eas init`. This writes the project id into `app.json`. Commit that change.
3. Add the backend values for production builds:
   - `npx eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<project>.supabase.co --visibility plaintext`
   - `npx eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon key> --visibility plaintext`
4. Run `npm run store:check` until it says ready.

## 4. Apple (Jom)

1. Enroll in the Apple Developer Program (yearly fee). An organization account needs a D-U-N-S number; an individual account shows the owner's own name on the store.
2. In App Store Connect, create the app with the bundle id `app.mova.social`.
3. `npx eas build --platform ios --profile production`, then `npx eas submit --platform ios`. The build goes to TestFlight first.

## 5. Google (Jom)

1. Create a Google Play Console account (one-time fee) and finish identity verification.
2. Create the app in Play Console.
3. `npx eas build --platform android --profile production`. Upload the first `.aab` by hand in Play Console (Google requires the first upload to be manual). After that, `npx eas submit --platform android` sends builds to the internal track.
4. **Personal accounts created after 13 November 2023** must run a closed test with at least 12 testers who stay opted in for 14 days in a row before Google allows a production release. Start this early.

## 6. Store pages (Claude prepares, Jom pastes and submits)

- Listing text: `docs/store/listing.md`.
- Privacy answers for Play's Data safety form and Apple's App Privacy: `docs/store/privacy-answers.md`.
- Notes and the test account for reviewers: `docs/store/review-notes.md`.
- Privacy policy, terms and deletion page: in the app at `/privacy`, `/terms` and `/delete-account`, and on the web once the Netlify site is redeployed from this code.
- Screenshots: Apple needs the 6.9-inch iPhone size (1290 × 2796 works); Play needs at least two phone screenshots and a 1024 × 500 feature graphic. Claude can capture these once the features to ship are merged.

## 7. Review (Jom)

1. Fill the age rating questionnaires (both stores ask about user content, chat and meeting people).
2. Submit for review. Apple usually answers within a few days; Google's first review can take longer.

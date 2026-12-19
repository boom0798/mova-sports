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

## 8. Protecting MOVA from being copied

AI tools can rebuild a simple app from its public pages in minutes. These steps make MOVA much harder to copy and give you legal ground if someone does.

In the code (this pull request and the ones it names):
- Prices, payment checks, waitlists and joins are decided on the server, not in the app. #3 and #6 move the remaining payment checks to the server and make private data (push tokens, home pins, check-in codes) readable only by their owner; merge them before launch.
- Only the public anon key is in the app. Service keys stay in Supabase function secrets.
- The web build has no source maps, and MOVA's own code has no debug logging.
- Paid features are hidden in the app. Once #3 is merged, the checkout function also refuses simulated payments unless a test project turns them on.
- Lists ask for at most 200 rows.
- The terms forbid copying, scraping or rebuilding the app, and the legal pages and Settings show a copyright notice. `LICENSE` says the code is proprietary.
- The preview site's `robots.txt` asks AI crawlers not to read it.

Steps for Jom:
1. **Make the GitHub repository private.** It is public now, so anyone can download the whole app. GitHub, repository Settings, Danger Zone, Change visibility. Private repositories on the free plan get a monthly allowance of GitHub Actions minutes, which the checks and screenshot runs use.
2. **Supabase row cap.** In the Supabase dashboard, API settings, set Max rows to 200 so nobody can download a whole table in one request.
3. **Deploy only the functions you need.** While paid features are hidden, deploy `delete-account` and `push`, and leave `checkout` and `payment-webhook` undeployed.
4. **Trademark the name.** Search the IPOPHL trademark database for "MOVA" in your classes first, then file. The name is short and may already be taken in some classes.
5. **Keep your history.** Dated commits on GitHub are your record of when you built each part. Keep the repository, even after making it private.
6. **Test it yourself now and then.** Give a fresh AI chat only the preview site's address and ask it to rebuild the app. Anything it copies easily is worth moving to the server.

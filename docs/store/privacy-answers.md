# Privacy answers for the store forms

These match `src/legal/content.ts`. If a feature is added or removed, check both.

## Google Play: Data safety

- Does the app collect or share user data? **Yes, collects.** No data is shared with third parties (Supabase and Expo act as service providers, which Google does not count as sharing).
- Is all data encrypted in transit? **Yes** (HTTPS).
- Can users ask for their data to be deleted? **Yes.** In the app (Settings, Delete account) and at the web page `/delete-account`.

| Data type | Collected | Required or optional | Why |
| --- | --- | --- | --- |
| Personal info: name | Yes | Required | App functionality, account management |
| Personal info: email address | Yes | Required | Account management |
| Personal info: user IDs | Yes | Required | App functionality, account management |
| Location: approximate location | Yes | Optional (home pin and partner area the user types or picks) | App functionality |
| Photos | Yes | Optional | App functionality |
| Messages: other in-app messages | Yes | Optional | App functionality |
| App activity: other user-generated content (posts, comments, RSVPs) | Yes | Optional | App functionality |
| Device or other IDs (push token) | Yes | Optional | App functionality (notifications) |

Not collected: financial info (until payments go live), contacts, health data, audio, files, web browsing, crash logs or analytics.

## Apple: App Privacy

- Tracking: **No.** MOVA does not track people across other companies' apps or websites.
- All data below is **linked to the user** and used for **App Functionality** only.

| Category | Type |
| --- | --- |
| Contact Info | Name, Email Address |
| User Content | Photos or Videos, Emails or Text Messages (in-app chat), Other User Content |
| Identifiers | User ID, Device ID (push token) |
| Location | Coarse Location (only what the user enters) |

## Account deletion link (Google asks for it)

`<web address of the live site>/delete-account`

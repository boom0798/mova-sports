# Missing assets

This copy of the MOVA source comes from Cursor Origin, PR #2 head `4840771` (branch `cursor/profile-cover-distance-9a7c`).

Four image files could not be copied over byte-for-byte, because the tool used to read them from Origin cut off files larger than about 256 KB, and no identical copy was found elsewhere. They are still in the Cursor Origin repo:
https://cursor.com/codebase/jomarie-granada/mova-sports

| File | Origin blob SHA | Size (bytes) | Used for |
| --- | --- | --- | --- |
| `assets/logo-original.png` | `2f2fecf5b80cfcd9454b1985b63fd27284cbbfde` | 1028927 | Brand source of truth (wave mark + MOVA wordmark); input to `scripts/build-brand.mjs` |
| `assets/icon.png` | `5e10fb9246116a83879c97759df18d97c1947936` | 700743 | App icon (`expo.icon` in `app.json`) |
| `assets/icon-rounded.png` | `b9eedc1bf73a84ef5aa2a41d98857abcb6065dd9` | 785429 | Rounded icon |
| `assets/adaptive-icon.png` | `3cb74f65dbf03885a59b339c2c984c432529084f` | 565270 | Android adaptive icon foreground (`expo.android.adaptiveIcon`) |

To restore them, download these exact files from the Origin repo and put them at the paths above. Please do not redraw, regenerate, or resize them. Until then, native (iOS/Android) builds and `scripts/build-brand.mjs` will fail because these files are missing. The web app does not use them.

Every other file in this repo matches its Origin blob SHA.

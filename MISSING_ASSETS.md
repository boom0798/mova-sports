# Missing assets

This copy of the MOVA source comes from Cursor Origin, PR #2 head `4840771` (branch `cursor/profile-cover-distance-9a7c`).

One image file could not be copied over byte-for-byte, because the tool used to read it from Origin cut off files larger than about 256 KB, and no identical copy was found elsewhere. It is still in the Cursor Origin repo:
https://cursor.com/codebase/jomarie-granada/mova-sports

| File | Origin blob SHA | Size (bytes) | Used for |
| --- | --- | --- | --- |
| `assets/logo-original.png` | `2f2fecf5b80cfcd9454b1985b63fd27284cbbfde` | 1028927 | Wave logo source; input to `scripts/build-brand.mjs` (wordmark and link preview) |

To restore it, download this exact file from the Origin repo and put it at the path above. Please do not redraw, regenerate, or resize it. Until then, `scripts/build-brand.mjs` fails. The app itself does not need it, because `assets/wordmark.png` and `public/og.png` are already in the repo.

The app icon files (`icon.png`, `icon-rounded.png`, `adaptive-icon.png`) were also missing from the copy. They are now built from the running-figure mark by `scripts/build-icons.mjs`, so they are no longer needed from Origin.

Every other file in this repo matches its Origin blob SHA.

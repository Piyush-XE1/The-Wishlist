# The Wishlist

The things you're hoping for, kept in one warm place. Objects, trips, someday plans: give each one a price, put money aside whenever you can, and watch it fill with light until it's yours.

**Get it:** download [`the-wishlist.apk`](https://github.com/Piyush-XE1/The-Wishlist/releases/latest/download/the-wishlist.apk) from the [latest release](https://github.com/Piyush-XE1/The-Wishlist/releases/latest) and install it on your Android phone. New versions install over the old one and keep your list.

**Keep your list safe:** everything is stored in the app on your phone. It survives updates, but uninstalling the app or clearing its data removes it, so use **Settings → Save a backup** now and then and keep the file somewhere off the phone (Drive, email). **Restore a backup** brings it back.

The same app also runs as a website, but browser storage is easier to lose, so the app is the recommended way to use it.

## What it does

The core is unchanged from the first version: wishes with a collection, kind, price, savings, picture (link or upload), note, priority, link and tags; custom collections; search (`/`), sorting, and moving wishes to **Got**. Everything is saved on the device in `localStorage` under the same keys as before, so existing lists carry straight over.

### Design: Golden film
Golden hour, shot on film. Day is the last half hour of sunlight; Night is the same roll developed dark, with halation round the highlights.
- A low sun, a red light leak drifting across the screen, dust in the air and film grain behind everything
- Your name and the title come into focus like a print developing; the total you've put aside glows and rolls like a counter
- **Next up** is a strip of film: each wish is a frame with sprocket holes, a ring of light that fills as you save, and the camera's orange date imprint
- Wishes sit on frosted glass; ones without a photo get a soft, out-of-focus picture in their collection's colour, different for every wish
- Progress is a light meter; a wish you get is dated by the camera with *Got it*; every deposit is printed in a dark film log with Undo
- Type: Fraunces (soft, wonky) for names and amounts, Bricolage Grotesque for reading, VT323 for date stamps; all bundled, so it works offline
- Bottom sheets you drag down to close; `prefers-reduced-motion` respected

### Your currency
Pick a currency on first run or in Settings (it's guessed from your phone's region). Every amount, the quick-add buttons, notification buttons and the widgets follow it.

### Staying connected
| | Android app | Website / installed web app |
|---|---|---|
| Per-wish reminders (once, daily, weekly, monthly) | ✓ exact alarms, survive reboots | ✓ while open, plus periodic background sync where supported |
| Notification actions | *Add ₹500* (a set amount in your currency), *Other amount* (type in the notification), *Tomorrow*, *Got it*, *Share* | *Add* a set amount, *Tomorrow*, *Open* |
| Weekly digest (inbox-style list of every wish's progress) and gentle check-ins | ✓ | ✓ |
| Notification channels you can tune in system settings | ✓ | — |
| Home screen widgets: **Next up**, **Put aside**, **The list** (added from Settings) | ✓ | — |
| Launcher shortcuts (New wish, Search, Got, plus your top wishes) | ✓ | ✓ (manifest shortcuts) |
| Share a link, text or photo from any app into a new wish | ✓ | ✓ (Web Share Target) |
| Quick Settings tile — *New wish* | ✓ | — |
| Haptics | ✓ | vibration where supported |
| App badge for wishes that are fully saved for | via notifications | ✓ Badging API |
| Offline | ✓ | ✓ service worker |
| Backup / restore (JSON) and a transfer link that moves your list between devices and between the app and the site | ✓ | ✓ |

## Develop

```sh
npm install
npm run dev
```

```sh
npm run build
npm test            # unit tests for the model, money and reminders (Vitest)
npm run test:e2e    # browser tests at phone, small-phone and desktop sizes (Playwright, after a build)
```

Project layout:
- `src/core/` — the wishlist model, storage and rules (`model.ts`, `useWishlist.ts`), plus settings and reminders
- `src/ui/` — the interface (`Scene` for the light, `Masthead` with the film strip, `Catalogue`, `Sheets`, `Settings`, shared pieces in `kit.tsx`; motion via [`motion`](https://motion.dev))
- `src/styles/app.css` — the whole design system
- `tests/e2e/` — end-to-end tests
- `src/native/` — notifications, deep links, share intake, haptics, backup and the bridge to Android
- `android/app/src/main/java/com/piyushxe1/thewishlist/` — widgets (`SpotlightWidget`, `PulseWidget`, `ListWidget`), the `WishBridge` Capacitor plugin, share handling and the Quick Settings tile
- `public/` — PWA manifest, service worker and icons

## Android APK

Requires Node.js 24+, Java 21 and the Android SDK.

```sh
npm run android:debug
```

The **Android APK** workflow (`.github/workflows/android.yml`) runs the unit and browser tests, then builds a signed release APK on every push to `main` or a `claude/**` branch and on pull requests, and uploads it as the `the-wishlist-android` artifact. **Releases are automatic:** when a push to `main` carries a `package.json` version that has no release yet, the workflow publishes release `v<version>` with `the-wishlist.apk` attached. So to ship an update, bump `version` in `package.json` and merge to `main`. Pushing a tag like `v2.0.1`, publishing a release on GitHub, or running the workflow manually with *Also publish this build as a GitHub release* does the same.

**Signing.** Without secrets, APKs are signed with the development keystore checked in at `android/app/wishlist-dev.keystore`, so every release installs over the previous one. Before publishing to Google Play, create your own keystore and add these repository secrets; the workflow will use it automatically:
`WISHLIST_KEYSTORE_BASE64` (the keystore, base64-encoded), `WISHLIST_KEYSTORE_PASSWORD`, `WISHLIST_KEY_ALIAS`, `WISHLIST_KEY_PASSWORD`. (Switching keys means users must uninstall the old build once.)

## Website

Optional. `.github/workflows/pages.yml` deploys the site to GitHub Pages only when you start it by hand (**Actions → Website → Run workflow**), so pushes to `main` don't try to deploy. To use it, first set **Settings → Pages → Build and deployment → Source: GitHub Actions**. If you host it elsewhere, build with `VITE_SITE_URL=https://your.site/ npm run build` so the app's “Open on the web” links point there.

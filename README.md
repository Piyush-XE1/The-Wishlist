# The Wishlist

A catalogue of the things you want, and a ledger of what you put aside for each. Objects, trips, someday plans: give each one a price tag, put money aside whenever you can, and stamp it when it's yours.

**Get it**
- **Android:** download [`the-wishlist.apk`](https://github.com/Piyush-XE1/The-Wishlist/releases/latest/download/the-wishlist.apk) from the [latest release](https://github.com/Piyush-XE1/The-Wishlist/releases/latest).
- **Web:** <https://piyush-xe1.github.io/The-Wishlist/> once GitHub Pages is enabled (see below). It installs as an app from the browser too.

## What it does

The core is unchanged from the first version: wishes with a collection, kind, price, savings, picture (link or upload), note, priority, link and tags; custom collections; search (`/`), sorting, and moving wishes to **Got**. Everything is saved on the device in `localStorage` under the same keys as before, so existing lists carry straight over.

### Design
The look is a printed catalogue rather than an app template: warm paper, black ink and one vermilion accent.
- A masthead with your name, the date and a running ledger (put aside, of, wanted) whose numbers roll like a counter
- Each wish is a numbered entry with a swing price tag; wishes without a photo get a typeset cover instead of a stock picture
- Progress is a measuring ruler that fills in red; a wish you get is stamped *Got it* with a rubber stamp
- Index tabs for collections, a deposit slip for putting money aside, receipts of every deposit with Undo
- Bricolage Grotesque, Instrument Serif and IBM Plex Mono; Day and Night looks; bottom sheets you drag down to close; `prefers-reduced-motion` respected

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
- `src/ui/` — the interface (`Masthead`, `Catalogue`, `Sheets`, `Settings`, shared pieces in `kit.tsx`; motion via [`motion`](https://motion.dev))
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

`.github/workflows/pages.yml` deploys the site to GitHub Pages on every push to `main`. Turn it on once in **Settings → Pages → Build and deployment → Source: GitHub Actions**. If you host it elsewhere, build with `VITE_SITE_URL=https://your.site/ npm run build` so the app's “Open on the web” links point there.

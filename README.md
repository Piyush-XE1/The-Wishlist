# ✦ The Wishlist

A personal place to keep the things you hope for — objects, experiences, someday plans and everything in between. Save toward them, get gentle reminders, and celebrate when they come true.

**Get it**
- **Android:** download [`the-wishlist.apk`](https://github.com/Piyush-XE1/The-Wishlist/releases/latest/download/the-wishlist.apk) from the [latest release](https://github.com/Piyush-XE1/The-Wishlist/releases/latest).
- **Web:** <https://piyush-xe1.github.io/The-Wishlist/> once GitHub Pages is enabled (see below). It installs as an app from the browser too.

## What it does

The core is unchanged from the first version: wishes with a collection, type, price or goal, savings, picture (link or upload), note, priority, link and tags; custom collections; search (`/`), sorting, and moving wishes to **Already mine**. Everything is saved on the device in `localStorage` under the same keys as before, so existing lists carry straight over.

### Design
- A living night sky: drifting aurora, a canvas of parallax stars with the occasional shooting star, film grain and a cursor spotlight
- Your wishes orbit a glowing orb in the hero, depth-sorted in 3D; the headline rises in letter by letter
- Glass cards with 3D tilt and glare, animated savings bars and rings, count-up stats, a marquee of wish titles
- Shared-layout animations for tabs, filters and segmented controls; spring-physics sheets that you can drag down to dismiss on phones
- Confetti and star bursts when a wish comes true or is fully saved for, milestone celebrations at 25/50/75%
- Night and Day themes (or follow the system), a phone dock, a first-run welcome, and full `prefers-reduced-motion` support

### Staying connected
| | Android app | Website / installed web app |
|---|---|---|
| Per-wish reminders (once, daily, weekly, monthly) | ✓ exact alarms, survive reboots | ✓ while open, plus periodic background sync where supported |
| Notification actions | *Add $25*, *Add amount* (type in the notification), *Tomorrow*, *It's mine*, *Share* | *Add $25*, *Tomorrow*, *Open* |
| Weekly digest (inbox-style list of every wish's progress) and gentle check-ins | ✓ | ✓ |
| Notification channels you can tune in system settings | ✓ | — |
| Home screen widgets: **Spotlight**, **Savings pulse**, **Wish list** — added from inside the app | ✓ | — |
| Launcher shortcuts (New wish, Search, Already mine, plus your top wishes) | ✓ | ✓ (manifest shortcuts) |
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
```

Project layout:
- `src/core/` — the wishlist model, storage and rules (`model.ts`, `useWishlist.ts`), plus settings and reminders
- `src/ui/` — the redesigned interface (motion via [`motion`](https://motion.dev))
- `src/native/` — notifications, deep links, share intake, haptics, backup and the bridge to Android
- `android/app/src/main/java/com/piyushxe1/thewishlist/` — widgets (`SpotlightWidget`, `PulseWidget`, `ListWidget`), the `WishBridge` Capacitor plugin, share handling and the Quick Settings tile
- `public/` — PWA manifest, service worker and icons

## Android APK

Requires Node.js 24+, Java 21 and the Android SDK.

```sh
npm run android:debug
```

The **Android APK** workflow (`.github/workflows/android.yml`) builds a signed release APK on every push to `main` or a `claude/**` branch and on pull requests, and uploads it as the `the-wishlist-android` artifact. **Releases are automatic:** when a push to `main` carries a `package.json` version that has no release yet, the workflow publishes release `v<version>` with `the-wishlist.apk` attached. So to ship an update, bump `version` in `package.json` and merge to `main`. Pushing a tag like `v2.0.1`, publishing a release on GitHub, or running the workflow manually with *Also publish this build as a GitHub release* does the same.

**Signing.** Without secrets, APKs are signed with the development keystore checked in at `android/app/wishlist-dev.keystore`, so every release installs over the previous one. Before publishing to Google Play, create your own keystore and add these repository secrets; the workflow will use it automatically:
`WISHLIST_KEYSTORE_BASE64` (the keystore, base64-encoded), `WISHLIST_KEYSTORE_PASSWORD`, `WISHLIST_KEY_ALIAS`, `WISHLIST_KEY_PASSWORD`. (Switching keys means users must uninstall the old build once.)

## Website

`.github/workflows/pages.yml` deploys the site to GitHub Pages on every push to `main`. Turn it on once in **Settings → Pages → Build and deployment → Source: GitHub Actions**. If you host it elsewhere, build with `VITE_SITE_URL=https://your.site/ npm run build` so the app's “Open on the web” links point there.

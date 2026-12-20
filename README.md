# The Wishlist

A personal place to keep the things you hope for — objects, experiences, someday plans, and everything in between.

## Run locally

```sh
npm install
npm run dev
```

Wish entries and collections are saved in the browser with `localStorage`. Add a price and track savings, attach an image or link, add notes and tags, create custom collections, search and sort, and move wishes to **Already mine** when they come true.

```sh
npm run build
```

## Android APK

The Capacitor Android project lives in `android/`. Run `npm run android:debug` with Node.js 24+, Java 21, and Android SDK API 36 installed to produce a debug APK locally. The **Android APK** GitHub Actions workflow builds the same APK on pushes to `main` and this working branch, pull requests to `main`, or a manual dispatch. Download it from the workflow run's `the-wishlist-android-debug` artifact.

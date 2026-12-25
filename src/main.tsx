import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/standard.css'
// Fraunces with every axis, so the soft, wonky cut (SOFT 100, WONK 1) is available offline.
import '@fontsource-variable/fraunces/full.css'
import '@fontsource/vt323/index.css'
import App from './App'
import { isNative } from './native/bridge'
import { initNotifications } from './native/notifications'
import { initPhotos, restoreSnapshotIfEmpty } from './native/photos'
import './styles/app.css'

// Listeners go in before the first render so a notification tapped while the app was closed is not missed.
void initNotifications()

if (!isNative && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js', { scope: './' }).then(async registration => {
      // Periodic background sync lets an installed web app deliver reminders while closed (Chromium).
      try {
        const periodic = (registration as (ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }) | undefined)?.periodicSync
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName })
        if (periodic && status.state === 'granted') await periodic.register('wish-reminders', { minInterval: 6 * 60 * 60 * 1000 })
      } catch { /* not supported */ }
    }).catch(() => { /* the site still works without offline support */ })
  })
}

// Before the first render: find the photo folder, and put the list back from the safety copy if storage was emptied.
// Neither may hold up the start for long.
const ready = Promise.all([initPhotos(), restoreSnapshotIfEmpty().then(restored => { if (restored) sessionStorage.setItem('wishlist-restored', '1') })])
void Promise.race([ready, new Promise(resolve => setTimeout(resolve, 1500))]).finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode><App /></React.StrictMode>,
  )
})

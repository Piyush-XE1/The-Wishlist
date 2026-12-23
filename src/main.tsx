import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-700.css'
import App from './App'
import { isNative } from './native/bridge'
import { initNotifications } from './native/notifications'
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
)

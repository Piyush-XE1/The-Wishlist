import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/fraunces/full-italic.css'
import '@fontsource-variable/manrope'
import App from './App'
import { isNative } from './native/bridge'
import { initNotifications } from './native/notifications'
import './styles/base.css'
import './styles/app.css'

// Listeners go in before the first render so a notification tapped while the app was closed is not missed.
void initNotifications()

if (!isNative && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js', { scope: './' }).then(async registration => {
      // Periodic background sync lets an installed web app deliver reminders while closed (Chromium).
      const periodic = (registration as ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }).periodicSync
      try {
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName })
        if (periodic && status.state === 'granted') await periodic.register('wish-reminders', { minInterval: 6 * 60 * 60 * 1000 })
      } catch { /* not supported */ }
    })
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
)

/* The Wishlist service worker: offline app shell, image cache, notification actions and
   reminders delivered by periodic background sync while the installed app is closed. */
const VERSION = 'wishlist-v3'
const SHELL = `${VERSION}-shell`
const IMAGES = `${VERSION}-images`
const STATE = `${VERSION}-state`
const scope = self.registration.scope

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(['./', './manifest.webmanifest', './icons/icon-192.png', './icons/badge-96.png'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => !key.startsWith(VERSION)).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    // Network first so updates land quickly; the cached shell keeps it working offline.
    event.respondWith(fetch(request).then(response => { const copy = response.clone(); caches.open(SHELL).then(cache => cache.put('./', copy)); return response }).catch(() => caches.match('./')))
    return
  }
  if (url.origin === location.origin) {
    // Hashed build assets never change: cache first.
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => { if (response.ok) { const copy = response.clone(); caches.open(SHELL).then(cache => cache.put(request, copy)) } return response })))
    return
  }
  if (request.destination === 'image') {
    event.respondWith(caches.open(IMAGES).then(async cache => {
      const hit = await cache.match(request)
      const network = fetch(request).then(response => { cache.put(request, response.clone()).then(() => trim(cache, 80)); return response }).catch(() => hit)
      return hit || network
    }))
  }
})
async function trim(cache, max) { const keys = await cache.keys(); for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key) }

// ---- reminders while closed ----
async function readState() { const hit = await (await caches.open(STATE)).match('state.json'); return hit ? hit.json() : { items: [], shown: {} } }
async function writeState(state) { await (await caches.open(STATE)).put('state.json', new Response(JSON.stringify(state), { headers: { 'content-type': 'application/json' } })) }

self.addEventListener('message', event => {
  if (event.data?.type === 'schedule') event.waitUntil(readState().then(state => writeState({ ...state, items: event.data.items })))
})

function step(at, repeat) {
  const date = new Date(at)
  if (repeat === 'day') date.setDate(date.getDate() + 1)
  else if (repeat === 'week') date.setDate(date.getDate() + 7)
  else if (repeat === 'month') date.setMonth(date.getMonth() + 1)
  else return Infinity
  return date.getTime()
}
async function deliverDue() {
  const state = await readState()
  const now = Date.now()
  for (const item of state.items) {
    let at = item.at
    while (item.repeat && item.repeat !== 'none' && step(at, item.repeat) <= now) at = step(at, item.repeat)
    const key = `${item.id}:${at}`
    if (at > now || state.shown[key] || now - at > 3 * 864e5) continue
    state.shown[key] = now
    await self.registration.showNotification(item.title, { body: item.body, icon: './icons/icon-192.png', badge: './icons/badge-96.png', tag: `wish-${item.id}`, data: item.extra, actions: item.actions === 'WISH_REMINDER' ? [{ action: 'save-quick', title: item.quickLabel || 'Put some aside' }, { action: 'snooze', title: 'Tomorrow' }] : [{ action: 'open', title: 'Open my list' }] })
  }
  await writeState(state)
}
self.addEventListener('periodicsync', event => { if (event.tag === 'wish-reminders') event.waitUntil(deliverDue()) })

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const extra = event.notification.data || {}
  const action = { actionId: event.action || 'tap', wishId: extra.wishId, kind: extra.kind }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = windows.find(client => client.url.startsWith(scope))
    if (open) { await open.focus(); open.postMessage({ type: 'notification-action', action }); return }
    const params = new URLSearchParams({ notify: action.actionId, ...(action.wishId ? { wish: action.wishId } : {}), ...(action.kind ? { kind: action.kind } : {}) })
    await self.clients.openWindow(`${scope}?${params}`)
  })())
})

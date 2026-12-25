import { App } from '@capacitor/app'
import { WishBridge, isNative } from './bridge'
import type { IncomingShare } from './bridge'

/** Where the website lives. Used for "open on the web" links from the app. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://piyush-xe1.github.io/The-Wishlist/'
// Each release carries one APK named with its version, so this opens the latest release page to download it from.
export const APK_URL = 'https://github.com/Piyush-XE1/The-Wishlist/releases/latest'
export const RELEASES_URL = 'https://github.com/Piyush-XE1/The-Wishlist/releases/latest'

export type AppIntent =
  | { type: 'open-wish'; id: string }
  | { type: 'new'; share?: IncomingShare }
  | { type: 'mine' }
  | { type: 'search' }
  | { type: 'savings'; id: string }
  | { type: 'import'; payload: string }

/** thewishlist://wish/w1, thewishlist://new, …  — used by widgets, shortcuts and the quick tile. */
export function parseDeepLink(raw: string): AppIntent | null {
  try {
    const url = new URL(raw)
    if (url.protocol === 'thewishlist:') {
      const [head, id] = `${url.host}${url.pathname}`.split('/').filter(Boolean)
      if (head === 'wish' && id) return { type: 'open-wish', id: decodeURIComponent(id) }
      if (head === 'save' && id) return { type: 'savings', id: decodeURIComponent(id) }
      if (head === 'new') return { type: 'new' }
      if (head === 'mine') return { type: 'mine' }
      if (head === 'search') return { type: 'search' }
      return null
    }
    return parseWebUrl(url)
  } catch { return null }
}

function parseWebUrl(url: URL): AppIntent | null {
  const p = url.searchParams
  if (url.hash.startsWith('#import=')) return { type: 'import', payload: url.hash.slice(8) }
  if (p.has('share-title') || p.has('share-text') || p.has('share-url')) {
    const text = p.get('share-text') ?? ''
    return { type: 'new', share: { title: p.get('share-title') ?? undefined, text, url: p.get('share-url') ?? text.match(/https?:\/\/\S+/)?.[0] } }
  }
  const action = p.get('action')
  if (p.get('open')) return { type: 'open-wish', id: p.get('open')! }
  if (action === 'new' || action === 'mine' || action === 'search') return { type: action }
  return null
}

/** Listen for every way the outside world can point into the app. */
export async function listenForIntents(handle: (intent: AppIntent) => void) {
  const cleanups: (() => void)[] = []
  if (isNative) {
    // On a cold start Android reports the launch link twice (launch URL and a retained appUrlOpen): act once.
    let last = { url: '', at: 0 }
    const openUrl = (url: string) => {
      if (url === last.url && Date.now() - last.at < 2500) return
      last = { url, at: Date.now() }
      const intent = parseDeepLink(url)
      if (intent) handle(intent)
    }
    const launch = await App.getLaunchUrl().catch(() => undefined)
    if (launch?.url) openUrl(launch.url)
    const opened = await App.addListener('appUrlOpen', event => openUrl(event.url))
    cleanups.push(() => void opened.remove())
    // Listen first, then collect anything that arrived before the listener existed — no gap for a share to fall into.
    const shared = await WishBridge.addListener('shareReceived', share => handle({ type: 'new', share }))
    cleanups.push(() => void shared.remove())
    const pending = await WishBridge.getPendingShare()
    if (pending.present) handle({ type: 'new', share: pending })
  } else {
    const intent = parseWebUrl(new URL(location.href))
    if (intent) {
      handle(intent)
      history.replaceState(null, '', location.pathname)
    }
  }
  return () => cleanups.forEach(fn => fn())
}

/** Turn a share (text / link / image) into wish form fields. */
export function shareToForm(share: IncomingShare) {
  const url = (share.url ?? share.text?.match(/https?:\/\/\S+/)?.[0] ?? '').replace(/[).,!?]+$/, '')
  const leftover = (share.text ?? '').replace(url, '').replace(/\s+/g, ' ').trim()
  let title = (share.title ?? '').trim() || leftover
  if (!title && url) {
    try { title = new URL(url).hostname.replace(/^www\./, '').split('.')[0]; title = title.charAt(0).toUpperCase() + title.slice(1) } catch { /* keep empty */ }
  }
  return { title: title.slice(0, 80), url, note: title === leftover ? '' : leftover.slice(0, 280), image: share.image ?? '' }
}

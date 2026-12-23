import { LocalNotifications } from '@capacitor/local-notifications'
import type { LocalNotificationSchema } from '@capacitor/local-notifications'
import { money, progressOf, quickAmounts, spotlightOrder } from '../core/model'
import type { Wish } from '../core/model'
import { nextOccurrence } from '../core/settings'
import type { Reminder, Settings } from '../core/settings'
import { isNative } from './bridge'

export type NotificationAction = { actionId: string; inputValue?: string; kind?: string; wishId?: string }
type Extra = { kind: 'reminder' | 'digest' | 'checkin' | 'granted'; wishId?: string }
type Planned = { id: number; at: Date; title: string; body: string; extra: Extra; actions: string; repeat?: Reminder['repeat']; lines?: string[] }

const DIGEST_ID = 1
const CHECKIN_ID = 2
const CHANNELS = { reminders: 'wish-reminders', digest: 'wish-digest', nudges: 'wish-nudges', joy: 'wish-celebrations' }
const ICON = './icons/icon-192.png'

/** A stable 32-bit notification id for a wish. Snoozes use the odd neighbour. */
export function reminderId(wishId: string) {
  let hash = 0
  for (const char of wishId) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return 10_000 + (Math.abs(hash) % 500_000_000) * 2
}

// ---------- incoming actions (queued until the app is ready) ----------
let handler: ((action: NotificationAction) => void) | null = null
const queue: NotificationAction[] = []
function dispatch(action: NotificationAction) { if (handler) handler(action); else queue.push(action) }
export function onNotificationAction(next: (action: NotificationAction) => void) {
  handler = next
  while (queue.length) next(queue.shift()!)
  return () => { if (handler === next) handler = null }
}

/** Channels, action buttons and listeners. Call once, before the UI renders. */
export async function initNotifications() {
  if (isNative) {
    void LocalNotifications.addListener('localNotificationActionPerformed', event => {
      const extra = (event.notification.extra ?? {}) as Extra
      dispatch({ actionId: event.actionId, inputValue: event.inputValue, kind: extra.kind, wishId: extra.wishId })
    })
    try {
      await Promise.all([
        LocalNotifications.createChannel({ id: CHANNELS.reminders, name: 'Wish reminders', description: 'The reminders you set on a wish', importance: 4, visibility: 1, vibration: true, lights: true, lightColor: '#E2401C' }),
        LocalNotifications.createChannel({ id: CHANNELS.digest, name: 'Weekly wish digest', description: 'A once-a-week look at how your wishes are coming along', importance: 3, visibility: 1 }),
        LocalNotifications.createChannel({ id: CHANNELS.nudges, name: 'Gentle check-ins', description: 'An occasional nudge when you have not visited in a while', importance: 2, visibility: 1 }),
        LocalNotifications.createChannel({ id: CHANNELS.joy, name: 'Celebrations', description: 'When a wish is fully saved for or comes true', importance: 3, visibility: 1, vibration: true }),
      ])
      await registerActions()
    } catch { /* older devices without channels */ }
  } else if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'notification-action') dispatch(event.data.action as NotificationAction)
    })
    // The service worker opens the app with ?notify=<action>&wish=<id> when no window was open.
    const params = new URLSearchParams(location.search)
    if (params.get('notify')) {
      dispatch({ actionId: params.get('notify')!, wishId: params.get('wish') ?? undefined, kind: params.get('kind') ?? undefined })
      params.delete('notify'); params.delete('wish'); params.delete('kind')
      history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`)
    }
  }
}

/** The one-tap amount offered on reminders, in the chosen currency. */
export const quickSave = () => quickAmounts()[1]

let registeredFor = ''
/** Action buttons. Registered again when the currency changes so "Add ₹500" matches. */
export async function registerActions() {
  if (!isNative) return
  const label = `Add ${money(quickSave())}`
  if (registeredFor === label) return
  registeredFor = label
  await LocalNotifications.registerActionTypes({ types: [
    { id: 'WISH_REMINDER', actions: [
      { id: 'save-quick', title: label },
      { id: 'save-custom', title: 'Other amount', input: true, inputButtonTitle: 'Add', inputPlaceholder: `How much? e.g. ${quickAmounts()[0]}` },
      { id: 'snooze', title: 'Tomorrow' },
    ] },
    { id: 'WISH_NOPRICE', actions: [{ id: 'mark-mine', title: 'Got it' }, { id: 'snooze', title: 'Tomorrow' }] },
    { id: 'WISH_DIGEST', actions: [{ id: 'open', title: 'Open my list' }, { id: 'add', title: 'New wish' }] },
    { id: 'WISH_CHECKIN', actions: [{ id: 'save-custom', title: 'Put some aside', input: true, inputButtonTitle: 'Add', inputPlaceholder: 'Amount' }, { id: 'add', title: 'New wish' }] },
    { id: 'WISH_GRANTED', actions: [{ id: 'mark-mine', title: 'Mark as got' }, { id: 'share', title: 'Share it' }] },
  ] })
}

export type PermissionResult = 'granted' | 'denied' | 'unsupported'
export async function permissionState(): Promise<PermissionResult | 'prompt'> {
  if (isNative) {
    const { display } = await LocalNotifications.checkPermissions()
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
  }
  if (!('Notification' in window)) return 'unsupported'
  return Notification.permission === 'default' ? 'prompt' : Notification.permission
}
export async function requestPermission(): Promise<PermissionResult> {
  if (isNative) {
    const { display } = await LocalNotifications.requestPermissions()
    return display === 'granted' ? 'granted' : 'denied'
  }
  if (!('Notification' in window)) return 'unsupported'
  return (await Notification.requestPermission()) === 'granted' ? 'granted' : 'denied'
}

// ---------- planning ----------
function plan(wishes: Wish[], settings: Settings, reminders: Record<string, Reminder & { snoozedUntil?: string }>): Planned[] {
  const out: Planned[] = []
  const now = new Date()
  const byId = new Map(wishes.map(wish => [wish.id, wish]))
  for (const [wishId, reminder] of Object.entries(reminders)) {
    const wish = byId.get(wishId)
    if (!wish || wish.purchased) continue
    const at = nextOccurrence(reminder, now)
    const priced = wish.price !== null
    const body = priced
      ? wish.saved >= wish.price! ? `Fully saved — ${money(wish.price!)} ready whenever you are.` : `${money(wish.saved)} of ${money(wish.price!)} saved · ${Math.round(progressOf(wish))}% there. Add a little today?`
      : wish.note || 'Still thinking about it? Today could be the day.'
    const base = { title: wish.title, body, extra: { kind: 'reminder' as const, wishId }, actions: priced ? 'WISH_REMINDER' : 'WISH_NOPRICE' }
    if (at) out.push({ ...base, id: reminderId(wishId), at, repeat: reminder.repeat })
    if (reminder.snoozedUntil && new Date(reminder.snoozedUntil) > now) out.push({ ...base, id: reminderId(wishId) + 1, at: new Date(reminder.snoozedUntil), title: `Reminder: ${wish.title}` })
  }
  const open = spotlightOrder(wishes)
  if (settings.weeklyDigest && open.length) {
    const at = new Date(now)
    at.setHours(settings.digestHour, 0, 0, 0)
    while (at.getDay() !== settings.digestWeekday - 1 || at <= now) at.setDate(at.getDate() + 1)
    const priced = open.filter(wish => wish.price)
    const closest = priced.sort((a, b) => progressOf(b) - progressOf(a))[0]
    out.push({
      id: DIGEST_ID, at, repeat: 'week', extra: { kind: 'digest' }, actions: 'WISH_DIGEST',
      title: settings.name ? `${settings.name}, your week in wishes` : 'Your week in wishes',
      body: closest ? `${closest.title} is ${Math.round(progressOf(closest))}% there. ${open.length} wishes waiting.` : `${open.length} wishes waiting for you.`,
      lines: open.slice(0, 5).map(wish => wish.price ? `${wish.title} — ${Math.round(progressOf(wish))}%` : `${wish.title} — someday`),
    })
  }
  if (settings.checkIns && open.length) {
    const wish = open[Math.floor(Math.random() * Math.min(3, open.length))]
    const at = new Date(now.getTime() + 4 * 24 * 3600_000)
    at.setHours(18, 30, 0, 0)
    out.push({
      id: CHECKIN_ID, at, extra: { kind: 'checkin', wishId: wish.id }, actions: 'WISH_CHECKIN',
      title: 'Still dreaming about it?',
      body: wish.price ? `${wish.title} is ${Math.round(progressOf(wish))}% of the way there. Even ${money(quickAmounts()[0])} counts.` : `${wish.title} is still on your list. Good things take time.`,
    })
  }
  return out
}

function toSchema(item: Planned, exact: boolean): LocalNotificationSchema {
  const at = item.at
  const on = item.repeat === 'day' ? { hour: at.getHours(), minute: at.getMinutes() }
    : item.repeat === 'week' ? { weekday: at.getDay() + 1, hour: at.getHours(), minute: at.getMinutes() }
      : item.repeat === 'month' ? { day: at.getDate(), hour: at.getHours(), minute: at.getMinutes() } : undefined
  const channelId = item.extra.kind === 'digest' ? CHANNELS.digest : item.extra.kind === 'checkin' ? CHANNELS.nudges : CHANNELS.reminders
  return {
    id: item.id, title: item.title, body: item.body, largeBody: item.lines ? undefined : item.body,
    inboxList: item.lines, summaryText: item.lines ? 'The Wishlist' : undefined,
    schedule: on ? { on, allowWhileIdle: true } : { at, allowWhileIdle: true },
    channelId, actionTypeId: item.actions, extra: item.extra, group: item.extra.kind === 'reminder' ? 'wish-reminders' : undefined,
    smallIcon: 'ic_stat_wish', largeIcon: 'ic_notification_large', iconColor: '#E2401C', autoCancel: true,
    // Exact only when already allowed: asking would open the system settings screen on every re-sync.
    foreground: item.extra.kind === 'reminder', isExactNotification: exact && item.extra.kind === 'reminder',
  }
}

// ---------- web scheduling (while the site or installed PWA is open, plus periodic sync) ----------
let webTimer = 0
async function webSchedule(items: Planned[]) {
  window.clearTimeout(webTimer)
  const registration = await navigator.serviceWorker?.getRegistration()
  registration?.active?.postMessage({ type: 'schedule', items: items.map(item => ({ ...item, at: item.at.getTime(), quickLabel: `Add ${money(quickSave())}` })) })
  const soonest = items.filter(item => item.at.getTime() - Date.now() < 2 ** 31 - 1).sort((a, b) => a.at.getTime() - b.at.getTime())[0]
  if (!soonest) return
  webTimer = window.setTimeout(() => { void showWeb(soonest); void webSchedule(items.filter(item => item !== soonest)) }, Math.max(0, soonest.at.getTime() - Date.now()))
}
async function showWeb(item: Pick<Planned, 'id' | 'title' | 'body' | 'extra' | 'actions'>) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const registration = await navigator.serviceWorker?.getRegistration()
  const actions = item.actions === 'WISH_REMINDER' ? [{ action: 'save-quick', title: `Add ${money(quickSave())}` }, { action: 'snooze', title: 'Tomorrow' }]
    : item.actions === 'WISH_DIGEST' || item.actions === 'WISH_CHECKIN' ? [{ action: 'open', title: 'Open my list' }, { action: 'add', title: 'New wish' }]
      : [{ action: 'mark-mine', title: 'Got it' }]
  const options = { body: item.body, icon: ICON, badge: './icons/badge-96.png', tag: `wish-${item.id}`, data: item.extra, actions, vibrate: [20, 60, 20] } as NotificationOptions
  if (registration) await registration.showNotification(item.title, options)
  else new Notification(item.title, options)
}

let lastSignature = ''
/** Reschedule everything from the current state. Safe to call often: nothing happens when the plan is unchanged. */
export async function syncNotifications(wishes: Wish[], settings: Settings, reminders: Record<string, Reminder>, force = false) {
  const items = settings.notifications ? plan(wishes, settings, reminders) : []
  // The check-in's time and wish move on every call; leave them out so an unchanged list is a no-op.
  const signature = JSON.stringify(items.map(item => item.id === CHECKIN_ID ? item.id : [item.id, item.at.getTime(), item.title, item.body, item.lines]))
  if (!force && signature === lastSignature) return
  lastSignature = signature
  if (!isNative) { await webSchedule(items); return }
  try {
    await registerActions().catch(() => undefined)
    const { display } = await LocalNotifications.checkPermissions()
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) })
    if (display !== 'granted' || !items.length) return
    let exact = false
    try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted' } catch { /* older Android: exact by default */ exact = true }
    await LocalNotifications.schedule({ notifications: items.map(item => toSchema(item, exact)) })
  } catch (error) { lastSignature = ''; console.warn('Could not schedule notifications', error) }
}

/** Shown right away — used for milestones reached from a notification and the settings test. */
export async function notifyNow(title: string, body: string, extra: Extra) {
  if (isNative) {
    await LocalNotifications.schedule({ notifications: [{
      id: 3 + Math.floor(Math.random() * 5000), title, body, isExactNotification: false, largeBody: body, channelId: CHANNELS.joy, extra,
      actionTypeId: extra.kind === 'granted' ? 'WISH_GRANTED' : undefined, smallIcon: 'ic_stat_wish', largeIcon: 'ic_notification_large', iconColor: '#E2401C',
    }] })
  } else await showWeb({ id: Date.now(), title, body, extra, actions: extra.kind === 'granted' ? 'WISH_GRANTED' : 'WISH_DIGEST' })
}

export async function openExactAlarmSettings() {
  if (!isNative) return
  try { await LocalNotifications.changeExactNotificationSetting() } catch { /* not needed on this Android version */ }
}

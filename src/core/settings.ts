// Personal settings and reminders. Stored next to the wishlist under their own keys so the
// core wish data stays exactly as it was.

export type Theme = 'system' | 'dark' | 'light'
export type Repeat = 'none' | 'day' | 'week' | 'month'
export type Reminder = { at: string; repeat: Repeat }

export type Settings = {
  name: string
  theme: Theme
  onboarded: boolean
  notifications: boolean
  weeklyDigest: boolean
  digestWeekday: number // 1 = Sunday … 7 = Saturday (matches the notification scheduler)
  digestHour: number
  checkIns: boolean
  haptics: boolean
  currency: string // ISO code; '' means "guess from the phone's language"
}

export const SETTINGS_KEY = 'wishlist-settings-v1'
export const REMINDERS_KEY = 'wishlist-reminders-v1'

export const defaultSettings: Settings = {
  name: '', theme: 'system', onboarded: false, notifications: false,
  weeklyDigest: true, digestWeekday: 1, digestHour: 10, checkIns: true, haptics: true, currency: '',
}

export function loadSettings(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    return { ...defaultSettings, ...(stored && typeof stored === 'object' ? stored : {}) }
  } catch { return defaultSettings }
}
export function saveSettings(settings: Settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch { /* storage full: settings are optional */ }
}
export type StoredReminder = Reminder & { snoozedUntil?: string }
export function loadReminders(): Record<string, StoredReminder> {
  try {
    const stored = JSON.parse(localStorage.getItem(REMINDERS_KEY) ?? '{}')
    return stored && typeof stored === 'object' ? stored : {}
  } catch { return {} }
}
export function saveReminders(reminders: Record<string, StoredReminder>) {
  try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders)) } catch { /* ignore */ }
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Next time a reminder fires, or null if it is in the past and does not repeat. */
export function nextOccurrence(reminder: Reminder, from = new Date()): Date | null {
  const at = new Date(reminder.at)
  if (Number.isNaN(at.getTime())) return null
  if (at > from) return at
  if (reminder.repeat === 'none') return null
  const next = new Date(at)
  const day = at.getDate()
  while (next <= from) {
    if (reminder.repeat === 'day') next.setDate(next.getDate() + 1)
    else if (reminder.repeat === 'week') next.setDate(next.getDate() + 7)
    else {
      // Monthly on the 31st falls back to the month's last day instead of spilling into the next month.
      next.setDate(1)
      next.setMonth(next.getMonth() + 1)
      next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
    }
  }
  return next
}

/** Value for a datetime-local input. */
export function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import type { Wish } from '../core/model'
import { isNative } from './bridge'

// In the Android app, uploaded photos live as files in the app's own storage, not inside localStorage
// (which holds only a few megabytes). A wish then stores "photo:<file name>" instead of a data: URL.
const DIR = 'photos'
const PREFIX = 'photo:'
let base = ''

export const isStoredPhoto = (image: string) => image.startsWith(PREFIX)

/** Learn where the photo folder is. Call once before the first render. */
export async function initPhotos() {
  if (!isNative) return
  try { await Filesystem.mkdir({ directory: Directory.Data, path: DIR, recursive: true }) } catch { /* already there */ }
  try { base = (await Filesystem.getUri({ directory: Directory.Data, path: DIR })).uri } catch { base = '' }
}

/** Something an <img> can show for any stored picture value. */
export function photoSrc(image: string) {
  if (!isStoredPhoto(image)) return image
  return base ? Capacitor.convertFileSrc(`${base}/${image.slice(PREFIX.length)}`) : ''
}

/** Keep a picture: in the app it becomes a file; on the web it stays as it is. */
export async function storePhoto(image: string): Promise<string> {
  if (!isNative || !image.startsWith('data:')) return image
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`
  await Filesystem.writeFile({ directory: Directory.Data, path: `${DIR}/${name}`, data: image.slice(image.indexOf(',') + 1) })
  return PREFIX + name
}

/** The picture as a self-contained data: URL, for backups that must work on another phone. */
export async function photoAsDataUrl(image: string): Promise<string> {
  if (!isStoredPhoto(image)) return image
  try {
    const { data } = await Filesystem.readFile({ directory: Directory.Data, path: `${DIR}/${image.slice(PREFIX.length)}` })
    return typeof data === 'string' ? `data:image/jpeg;base64,${data}` : ''
  } catch { return '' }
}

/** Move any data: pictures out of the list into files. Returns new image values by wish id. */
export async function moveDataPhotos(wishes: Wish[]): Promise<Record<string, string>> {
  const moved: Record<string, string> = {}
  if (!isNative) return moved
  for (const wish of wishes) {
    if (!wish.image.startsWith('data:')) continue
    try { moved[wish.id] = await storePhoto(wish.image) } catch { /* leave it in place and try next time */ }
  }
  return moved
}

/** Remove photo files no wish uses any more (left behind by deletes and replaced pictures). */
export async function cleanPhotos(wishes: Wish[]) {
  if (!isNative) return
  try {
    const used = new Set(wishes.filter(wish => isStoredPhoto(wish.image)).map(wish => wish.image.slice(PREFIX.length)))
    const { files } = await Filesystem.readdir({ directory: Directory.Data, path: DIR })
    for (const file of files) if (!used.has(file.name)) await Filesystem.deleteFile({ directory: Directory.Data, path: `${DIR}/${file.name}` }).catch(() => undefined)
  } catch { /* nothing to clean */ }
}

// ---------- the safety copy ----------
// Every change is also written to a file in the app's storage. Android's own backup includes that folder,
// and if the app's web storage is ever emptied, the list is put back from this copy on the next start.
const SNAPSHOT = 'wishlist-snapshot.json'
export const SNAPSHOT_KEYS = ['wishlist-items-v1', 'wishlist-categories-v1', 'wishlist-ledger-v1', 'wishlist-reminders-v1', 'wishlist-settings-v1']

export async function writeSnapshot() {
  if (!isNative) return
  const data: Record<string, string> = {}
  for (const key of SNAPSHOT_KEYS) { const value = localStorage.getItem(key); if (value !== null) data[key] = value }
  if (!data[SNAPSHOT_KEYS[0]]) return
  try { await Filesystem.writeFile({ directory: Directory.Data, path: SNAPSHOT, data: JSON.stringify({ savedAt: Date.now(), data }), encoding: Encoding.UTF8 }) } catch { /* try again on the next change */ }
}

/** On start: if the list is missing but a safety copy exists, put it back. Returns true when it did. */
export async function restoreSnapshotIfEmpty(): Promise<boolean> {
  if (!isNative || localStorage.getItem(SNAPSHOT_KEYS[0]) !== null) return false
  try {
    const { data } = await Filesystem.readFile({ directory: Directory.Data, path: SNAPSHOT, encoding: Encoding.UTF8 })
    const parsed = JSON.parse(typeof data === 'string' ? data : '') as { data?: Record<string, unknown> }
    if (!parsed.data || typeof parsed.data[SNAPSHOT_KEYS[0]] !== 'string') return false
    for (const key of SNAPSHOT_KEYS) { const value = parsed.data[key]; if (typeof value === 'string') localStorage.setItem(key, value) }
    return true
  } catch { return false }
}

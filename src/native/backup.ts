import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import type { Category, Wish } from '../core/model'
import type { Ledger } from '../core/useWishlist'
import type { StoredReminder } from '../core/settings'
import { isNative } from './bridge'
import { isStoredPhoto, photoAsDataUrl } from './photos'

export type Backup = {
  app: 'the-wishlist'; version: 1 | 2; exportedAt: string; wishes: Wish[]; categories: Category[]
  ledger?: Ledger; reminders?: Record<string, StoredReminder>
}

export async function exportBackup(wishes: Wish[], categories: Category[], ledger: Ledger, reminders: Record<string, StoredReminder>) {
  // Photos kept as files go inside the backup, so it restores fully on another phone.
  const portable = await Promise.all(wishes.map(async wish => isStoredPhoto(wish.image) ? { ...wish, image: await photoAsDataUrl(wish.image) } : wish))
  const backup: Backup = { app: 'the-wishlist', version: 2, exportedAt: new Date().toISOString(), wishes: portable, categories, ledger, reminders }
  const json = JSON.stringify(backup, null, 2)
  const name = `wishlist-${new Date().toISOString().slice(0, 10)}.json`
  if (isNative) {
    const file = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: 'My wishlist backup', files: [file.uri], dialogTitle: 'Save your wishlist' })
    return
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: name })
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 4000)
}

export function parseBackup(text: string): Backup {
  let data: Partial<Backup>
  try { data = JSON.parse(text) as Partial<Backup> } catch { throw new Error('This file is not a wishlist backup.') }
  if (data.app !== 'the-wishlist' || !Array.isArray(data.wishes) || !Array.isArray(data.categories)) throw new Error('This file is not a wishlist backup.')
  return data as Backup
}

// ----- Transfer links: the whole list (minus uploaded photos) packed into a URL fragment -----
function toBinary(bytes: Uint8Array) {
  // Chunked: spreading a large array into fromCharCode overflows the call stack.
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return out
}
const toBase64Url = (bytes: Uint8Array) => btoa(toBinary(bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const buffer = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer()
  return new Uint8Array(buffer)
}

export async function makeTransferLink(base: string, wishes: Wish[], categories: Category[]) {
  const slim = wishes.map(wish => wish.image.startsWith('data:') || isStoredPhoto(wish.image) ? { ...wish, image: '' } : wish)
  const bytes = new TextEncoder().encode(JSON.stringify({ w: slim, c: categories }))
  const packed = 'CompressionStream' in window ? 'z' + toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw'))) : 'j' + toBase64Url(bytes)
  return `${base.replace(/#.*$/, '')}#import=${packed}`
}

export async function readTransferPayload(payload: string): Promise<{ wishes: Wish[]; categories: Category[] }> {
  const bytes = fromBase64Url(payload.slice(1))
  const raw = payload[0] === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes
  let data: { w: Wish[]; c: Category[] }
  try { data = JSON.parse(new TextDecoder().decode(raw)) } catch { throw new Error('That link did not contain a wishlist.') }
  if (!Array.isArray(data.w) || !Array.isArray(data.c)) throw new Error('That link did not contain a wishlist.')
  return { wishes: data.w, categories: data.c }
}

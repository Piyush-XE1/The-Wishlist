import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import type { Category, Wish } from '../core/model'
import { isNative } from './bridge'

export type Backup = { app: 'the-wishlist'; version: 1; exportedAt: string; wishes: Wish[]; categories: Category[] }

export async function exportBackup(wishes: Wish[], categories: Category[]) {
  const backup: Backup = { app: 'the-wishlist', version: 1, exportedAt: new Date().toISOString(), wishes, categories }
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
  const data = JSON.parse(text) as Partial<Backup>
  if (data.app !== 'the-wishlist' || !Array.isArray(data.wishes) || !Array.isArray(data.categories)) throw new Error('This file is not a wishlist backup.')
  return data as Backup
}

// ----- Transfer links: the whole list (minus uploaded photos) packed into a URL fragment -----
const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const buffer = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer()
  return new Uint8Array(buffer)
}

export async function makeTransferLink(base: string, wishes: Wish[], categories: Category[]) {
  const slim = wishes.map(wish => wish.image.startsWith('data:') ? { ...wish, image: '' } : wish)
  const bytes = new TextEncoder().encode(JSON.stringify({ w: slim, c: categories }))
  const packed = 'CompressionStream' in window ? 'z' + toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw'))) : 'j' + toBase64Url(bytes)
  return `${base.replace(/#.*$/, '')}#import=${packed}`
}

export async function readTransferPayload(payload: string): Promise<{ wishes: Wish[]; categories: Category[] }> {
  const bytes = fromBase64Url(payload.slice(1))
  const raw = payload[0] === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes
  const data = JSON.parse(new TextDecoder().decode(raw)) as { w: Wish[]; c: Category[] }
  if (!Array.isArray(data.w) || !Array.isArray(data.c)) throw new Error('That link did not contain a wishlist.')
  return { wishes: data.w, categories: data.c }
}

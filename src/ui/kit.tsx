import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { AnimatePresence, motion, useDragControls, useIsPresent } from 'motion/react'
import type { PanInfo } from 'motion/react'
import { X } from 'lucide-react'
import { addedLabel, hasPicture } from '../core/model'
import type { Wish } from '../core/model'
import { photoSrc } from '../native/photos'

export const spring = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 } as const
export const settle = { type: 'spring', stiffness: 260, damping: 30 } as const
const wide = () => window.matchMedia('(min-width: 720px)').matches

// ---------- scroll lock shared by every open layer ----------
let locks = 0
function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    locks += 1
    document.body.classList.add('locked')
    return () => { locks -= 1; if (!locks) document.body.classList.remove('locked') }
  }, [active])
}

// ---------- bottom sheet (a centred card on wide screens) ----------
type SheetProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  kicker?: ReactNode
  children: ReactNode
  footer?: ReactNode
  full?: boolean
  label?: string
}
export function Sheet({ open, onClose, title, kicker, children, footer, full, label }: SheetProps) {
  const drag = useDragControls()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [isWide, setWide] = useState(wide)
  useScrollLock(open)
  useEffect(() => {
    if (!open) return
    setWide(wide())
    const before = document.activeElement as HTMLElement | null
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }
    window.addEventListener('keydown', key)
    const focus = window.setTimeout(() => { if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true }) }, 60)
    return () => { window.removeEventListener('keydown', key); window.clearTimeout(focus); before?.focus?.({ preventScroll: true }) }
  }, [open, onClose])
  const end = (_: unknown, info: PanInfo) => { if (info.offset.y > 110 || info.velocity.y > 600) onClose() }
  const motionIn = isWide ? { opacity: 1, y: 0, scale: 1 } : { y: 0 }
  const motionOut = isWide ? { opacity: 0, y: 18, scale: 0.98 } : { y: '105%' }

  return <AnimatePresence>
    {open && <Layer key="scrim" className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />}
    {open && <Layer key="sheet" ref={box} className={`sheet ${full ? 'full' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} aria-label={label} tabIndex={-1}
      initial={motionOut} animate={motionIn} exit={motionOut} transition={spring}
      drag={isWide ? false : 'y'} dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }} onDragEnd={end}>
      <div className="sheet-grip" onPointerDown={event => drag.start(event)} aria-hidden="true"><span /></div>
      <div className="sheet-head" onPointerDown={event => { if (!(event.target as HTMLElement).closest('button')) drag.start(event) }}>
        <div style={{ flex: 1, minWidth: 0 }}>{kicker && <span className="label">{kicker}</span>}<h2 id={id}>{title}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
      </div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </Layer>}
  </AnimatePresence>
}

/** A sheet layer that stops taking taps the moment it starts leaving, so a quick tap reaches whatever opens next. */
function Layer({ style, ...props }: ComponentProps<typeof motion.div>) {
  const present = useIsPresent()
  return <motion.div {...props} style={{ ...style, pointerEvents: present ? undefined : 'none' }} />
}

// ---------- toasts ----------
export type Toast = { id: number; message: string; tone: 'plain' | 'joy' | 'warn'; action?: { label: string; run: () => void } }
export function Toasts({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return <div className="toasts" role="status" aria-live="polite">
    <AnimatePresence initial={false}>
      {toasts.map(toast => <motion.div key={toast.id} layout className={`toast ${toast.tone}`}
        initial={{ opacity: 0, y: -28, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -16, transition: { duration: 0.18 } }} transition={settle}
        drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6} onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 80) dismiss(toast.id) }}>
        <span className="mark" aria-hidden="true" />
        <p>{toast.message}</p>
        {toast.action && <button onClick={() => { toast.action!.run(); dismiss(toast.id) }}>{toast.action.label}</button>}
      </motion.div>)}
    </AnimatePresence>
  </div>
}

// ---------- rolling numbers ----------
const DIGITS = '0123456789'.split('')
export function Odometer({ value, className }: { value: string; className?: string }) {
  const chars = value.split('')
  return <span className={`odo num ${className ?? ''}`} aria-label={value} role="img">
    {chars.map((char, index) => {
      const key = chars.length - index // keyed from the right so units stay units
      if (!/\d/.test(char)) return <span key={`f${key}`} className="odo-fixed" aria-hidden="true">{char}</span>
      return <span key={`d${key}`} className="odo-col" aria-hidden="true" style={{ transform: `translateY(-${Number(char) * 1.1}em)` }}>
        {DIGITS.map(digit => <span key={digit}>{digit}</span>)}
      </span>
    })}
  </span>
}

// ---------- the ruler ----------
export function Ruler({ value, big, label }: { value: number; big?: boolean; label?: string }) {
  const [shown, setShown] = useState(0)
  useEffect(() => { const frame = requestAnimationFrame(() => setShown(value)); return () => cancelAnimationFrame(frame) }, [value])
  const p = Math.max(0, Math.min(100, shown)) / 100
  return <div className={`ruler ${big ? 'big' : ''} ${value >= 100 ? 'done' : ''}`} style={{ '--p': p } as CSSProperties}
    role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label ?? 'Saved so far'}>
    <span className="ruler-track" /><span className="ruler-ticks" /><span className="ruler-fill" /><span className="ruler-mark" />
  </div>
}

// ---------- pictures ----------
/** Where the soft light falls on a wish with no photo: different for every title, the same every time. */
function coverLight(title: string) {
  let seed = 2166136261
  for (const char of title) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  const next = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507); return ((seed >>> 0) % 1000) / 1000 }
  const at = (min: number, max: number) => `${Math.round(min + next() * (max - min))}%`
  return { '--x1': at(10, 50), '--y1': at(15, 55), '--x2': at(55, 92), '--y2': at(5, 35), '--x3': at(30, 80), '--y3': at(65, 95) }
}

export function Photo({ wish, color, eager }: { wish: Pick<Wish, 'image' | 'title' | 'kind'>; color?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [wish.image])
  if (hasPicture(wish) && !broken) {
    return <img src={photoSrc(wish.image)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBroken(true)} draggable={false} />
  }
  // The first letter of the first word that matters: "A slow weekend in Kyoto" → S.
  const words = wish.title.trim().split(/\s+/)
  const word = words.find((item, index) => index === words.length - 1 || !/^(a|an|the|my|some|learn|to)$/i.test(item)) ?? ''
  const letter = (word.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase()
  return <div className="cover" style={{ '--c': color, ...coverLight(wish.title) } as CSSProperties} aria-hidden="true">
    <span className="cover-kind">{wish.kind}</span>
    <span className="cover-letter">{letter}</span>
  </div>
}

// ---------- the stamp ----------
export function Stamp({ fresh, big, children, sub }: { fresh?: boolean; big?: boolean; children: ReactNode; sub?: ReactNode }) {
  return <motion.span className={`stamp ${big ? 'big' : ''}`} aria-hidden="true"
    initial={fresh ? { scale: 1.9, opacity: 0, rotate: -14, filter: 'blur(6px)' } : false} animate={{ scale: 1, opacity: 1, rotate: -5, filter: 'blur(0px)' }}
    transition={{ type: 'spring', stiffness: 520, damping: 26, mass: 1 }}>
    {children}{sub && <small>{sub}</small>}
  </motion.span>
}

// ---------- the halo: a ring of light that fills as money is put aside ----------
export function Halo({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(0)
  useEffect(() => { const frame = requestAnimationFrame(() => setShown(value)); return () => cancelAnimationFrame(frame) }, [value])
  return <span className={`halo ${className ?? ''}`} aria-hidden="true" style={{ '--hp': Math.max(0, Math.min(100, shown)) } as CSSProperties}>{Math.round(value)}</span>
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (value: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)} />
}

export const added = (wish: Wish) => addedLabel(wish)

/** The camera's date imprint: '26 12 24. */
export const filmDate = (time: number | Date = Date.now()) => {
  const date = new Date(time)
  const two = (n: number) => String(n).padStart(2, '0')
  return `'${two(date.getFullYear() % 100)} ${two(date.getMonth() + 1)} ${two(date.getDate())}`
}

/** Short date for stamps and receipts: 23 DEC. */
export const shortDate = (time: number | Date = Date.now()) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

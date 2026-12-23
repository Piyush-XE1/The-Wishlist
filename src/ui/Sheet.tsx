import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { X } from 'lucide-react'
import { spring } from './fx'

type SheetProps = { open: boolean; onClose: () => void; kicker?: string; title: ReactNode; intro?: ReactNode; children: ReactNode; wide?: boolean; id: string; hero?: ReactNode }

export function Sheet({ open, onClose, kicker, title, intro, children, wide, id, hero }: SheetProps) {
  const drag = useDragControls()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.documentElement.classList.add('sheet-open')
    const previous = document.activeElement as HTMLElement | null
    window.setTimeout(() => panel.current?.querySelector<HTMLElement>('[autofocus], input, button')?.focus({ preventScroll: true }), 60)
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.classList.remove('sheet-open'); previous?.focus?.({ preventScroll: true }) }
  }, [open, onClose])

  return <AnimatePresence>
    {open && <motion.div className="sheet-layer" key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <motion.div className="sheet-backdrop" onClick={onClose} initial={{ backdropFilter: 'blur(0px)' }} animate={{ backdropFilter: 'blur(14px)' }} exit={{ backdropFilter: 'blur(0px)' }} />
      <motion.div ref={panel} className={`sheet ${wide ? 'sheet-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}
        initial={{ y: '100%', opacity: 0.4, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: '100%', opacity: 0, scale: 0.98 }} transition={spring}
        drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose() }}>
        <div className="sheet-handle" onPointerDown={event => drag.start(event)}><span /></div>
        {hero}
        <div className="sheet-body">
          <div className="sheet-topline">{kicker && <span className="kicker">{kicker}</span>}<button className="icon-button sheet-close" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
          <h2 id={`${id}-title`} className="sheet-title">{title}</h2>
          {intro && <p className="sheet-intro">{intro}</p>}
          {children}
        </div>
      </motion.div>
    </motion.div>}
  </AnimatePresence>
}

export type Toast = { id: number; message: string; tone?: 'joy' | 'plain' | 'warn'; action?: { label: string; run: () => void } }

export function Toasts({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return <div className="toasts" role="status" aria-live="polite">
    <AnimatePresence>
      {toasts.map(toast => <motion.div key={toast.id} layout className={`toast toast-${toast.tone ?? 'plain'}`}
        initial={{ opacity: 0, y: 30, scale: 0.9, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 12, scale: 0.94, transition: { duration: 0.2 } }} transition={spring}>
        <span className="toast-spark">✦</span><span className="toast-text">{toast.message}</span>
        {toast.action && <button className="toast-action" onClick={() => { toast.action!.run(); dismiss(toast.id) }}>{toast.action.label}</button>}
        <button className="toast-close" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification"><X size={15} /></button>
      </motion.div>)}
    </AnimatePresence>
  </div>
}

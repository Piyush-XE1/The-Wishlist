import type { CSSProperties } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, Plus } from 'lucide-react'
import { isFunded, money, progressOf } from '../core/model'
import type { Totals, Wish } from '../core/model'
import { Odometer, Photo, Ruler } from './kit'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
const say = (count: number) => WORDS[count] ?? String(count)
const roman = (n: number) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] ?? String(n)

function Lede({ totals }: { totals: Totals }) {
  if (!totals.open && !totals.granted) return <p className="lede">An empty page. <em>What would you love to have</em> one day?</p>
  if (!totals.open) return <p className="lede"><em>{say(totals.granted)}</em> {totals.granted === 1 ? 'wish' : 'wishes'} already yours, and room for the next one.</p>
  const things = `${totals.open === 1 ? 'thing' : 'things'} worth waiting for`
  const ready = totals.ready ? <> {totals.ready === 1 ? 'One is' : `${say(totals.ready)} are`} <em>fully saved</em>.</> : totals.granted ? <> {say(totals.granted)} already yours.</> : null
  return <p className="lede"><em>{say(totals.open)}</em> {things}.{ready}</p>
}

/** The front page: a dateline, the title set big, the running ledger and the wish that is next up. */
export function Masthead({ name, totals, total, compact }: { name: string; totals: Totals; total: number; compact: boolean }) {
  const today = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const title = 'wishlist'
  return <section className="masthead" aria-label="Summary">
    <div className="dateline label"><span>Vol. {roman(Math.min(10, Math.floor(total / 10) + 1))} · No. {String(total).padStart(3, '0')}</span><span>{today}</span></div>
    {!compact && <div className="title-block">
      <div className="title-kicker">{name ? (name.endsWith('s') ? `${name}’` : `${name}’s`) : 'the'}</div>
      <h1 className="title-main" aria-label={`${name ? `${name}’s` : 'The'} wishlist`}>
        {title.split('').map((char, index) => <motion.span key={index} className="ch" aria-hidden="true" initial={{ y: '0.35em', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 + index * 0.035, type: 'spring', stiffness: 380, damping: 26 }}>{char}</motion.span>)}
        <motion.span className="ch stop" aria-hidden="true" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 600, damping: 18 }}>.</motion.span>
      </h1>
      <Lede totals={totals} />
    </div>}
    <div className="ledger">
      <div className="ledger-row">
        <div className="ledger-cell"><span className="label">Put aside</span><Odometer className="ledger-value red" value={money(totals.saved)} /></div>
        <div className="ledger-cell"><span className="label">Of</span><Odometer className="ledger-value" value={money(totals.goal)} /></div>
        <div className="ledger-cell"><span className="label">Wanted</span><Odometer className="ledger-value" value={String(totals.open)} /></div>
        <div className="ledger-cell desk-cell"><span className="label">Got</span><Odometer className="ledger-value" value={String(totals.granted)} /></div>
      </div>
      <div className="ledger-foot"><Ruler value={totals.percent} label="Saved across every wish" /><span className="label num">{Math.round(totals.percent)}%</span></div>
    </div>
  </section>
}

/** The wish worth looking at right now, set like a catalogue's featured item. */
export function Feature({ wish, color, number, onOpen, onSave, onNew }: { wish: Wish | null; color?: string; number?: string; onOpen: (wish: Wish) => void; onSave: (wish: Wish) => void; onNew: () => void }) {
  if (!wish) return <section className="feature">
    <div className="feature-head"><span className="label">Next up</span></div>
    <div className="empty"><h3>Start with one wish.</h3><p>A chair, a trip, an afternoon learning something. Add it and put a little aside whenever you can.</p><button className="btn btn-red" onClick={onNew}><Plus size={18} /> Add a wish</button></div>
  </section>
  const priced = wish.price !== null
  const funded = isFunded(wish)
  return <section className="feature" aria-label="Next up">
    <div className="feature-head"><span className="label">Next up · No. {number}</span><span className="label">{wish.category}</span></div>
    <div className="feature-card">
      <button className="feature-photo" onClick={() => onOpen(wish)} aria-label={`Open ${wish.title}`} style={{ '--c': color } as CSSProperties}>
        <Photo wish={wish} color={color} eager />
        {funded && <span className="ready-band">Fully saved · ready when you are</span>}
      </button>
      <div>
        <h2 className="feature-title">{wish.title}</h2>
        {wish.note && <p className="feature-note">{wish.note}</p>}
        {priced ? <>
          <div className="feature-money num"><span><b>{money(wish.saved)}</b> put aside</span><span>{Math.round(progressOf(wish))}% of {money(wish.price!)}</span></div>
          <Ruler value={progressOf(wish)} big label={`${wish.title}: saved so far`} />
        </> : <p className="card-someday" style={{ marginTop: 14 }}>No price tag. A someday kind of wish.</p>}
        <div className="feature-actions">
          {priced && !funded && <button className="btn btn-ink" onClick={() => onSave(wish)}><Plus size={17} /> Put money aside</button>}
          <button className="btn" onClick={() => onOpen(wish)}>Open <ArrowUpRight size={16} /></button>
        </div>
      </div>
    </div>
  </section>
}

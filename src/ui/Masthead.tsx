import type { CSSProperties } from 'react'
import { motion } from 'motion/react'
import { Plus, Sparkles } from 'lucide-react'
import { createdTime, isFunded, money, progressOf } from '../core/model'
import type { Totals, Wish } from '../core/model'
import { Halo, Odometer, Photo, Ruler, filmDate } from './kit'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
const say = (count: number) => WORDS[count] ?? String(count)

function Lede({ totals }: { totals: Totals }) {
  if (!totals.open && !totals.granted) return <p className="lede">An empty page. <em>What would you love to have</em> one day?</p>
  if (!totals.open) return <p className="lede"><em>{say(totals.granted)}</em> {totals.granted === 1 ? 'wish' : 'wishes'} already yours, and room for the next one.</p>
  const things = `${totals.open === 1 ? 'thing' : 'things'} worth waiting for`
  const ready = totals.ready ? <> {totals.ready === 1 ? 'One is' : `${say(totals.ready)} are`} <em>fully saved</em>.</> : totals.granted ? <> {say(totals.granted)} already yours.</> : null
  return <p className="lede"><em>{say(totals.open)}</em> {things}.{ready}</p>
}

/** What the light is doing right now, the way a photographer would say it. */
export function lightNow(hour = new Date().getHours()) {
  if (hour < 5) return 'After dark'
  if (hour < 8) return 'First light'
  if (hour < 12) return 'Morning light'
  if (hour < 16) return 'High sun'
  if (hour < 19) return 'Golden hour'
  if (hour < 21) return 'Blue hour'
  return 'After dark'
}

/** The front page: the camera's date, the title catching the light, and how much light has been gathered so far. */
export function Masthead({ name, totals, total, compact }: { name: string; totals: Totals; total: number; compact: boolean }) {
  const title = 'wishlist'
  const whose = name ? (name.endsWith('s') ? `${name}’` : `${name}’s`) : 'the'
  return <section className="masthead" aria-label="Summary">
    <div className="dateline"><span className="date">{filmDate()} · FRAME {String(total).padStart(3, '0')}</span><span className="label">{lightNow()}</span></div>
    {!compact && <div className="title-block">
      <h1 className="hello" aria-label={`${name ? whose : 'The'} wishlist`}>
        <motion.span className="title-kicker" aria-hidden="true" initial={{ opacity: 0, filter: 'blur(10px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}>{whose}</motion.span>
        <span className="title-main" aria-hidden="true">
          {title.split('').map((char, index) => <motion.span key={index} className="ch" initial={{ opacity: 0, filter: 'blur(12px)', y: '0.12em' }} animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }} transition={{ delay: 0.15 + index * 0.06, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>{char}</motion.span>)}
          <motion.span className="ch stop" initial={{ opacity: 0, scale: 0.2 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.75, type: 'spring', stiffness: 420, damping: 16 }}>.</motion.span>
        </span>
      </h1>
      <Lede totals={totals} />
    </div>}
    <div className="ledger">
      <span className="label">Light gathered</span>
      <Odometer className="hero-amount" value={money(totals.saved)} />
      <div className="ledger-sub">
        <span className="date">OF <Odometer value={money(totals.goal)} /> · {totals.open} {totals.open === 1 ? 'FRAME' : 'FRAMES'} WANTED · {totals.granted} GOT</span>
      </div>
      <div className="ledger-foot"><Ruler value={totals.percent} big label="Saved across every wish" /><span className="date num">{Math.round(totals.percent)}%</span></div>
    </div>
  </section>
}

type StripProps = {
  wishes: Wish[]; colors: Map<string, string>; numbers: Map<string, string>
  onOpen: (wish: Wish) => void; onSave: (wish: Wish) => void; onNew: () => void
}

/** Next up: the wishes worth looking at now, as frames on a strip of film. */
export function Strip({ wishes, colors, numbers, onOpen, onSave, onNew }: StripProps) {
  if (!wishes.length) return <section className="strip-wrap">
    <div className="section-head"><span className="label">Next up</span></div>
    <div className="empty"><h3>Start with one wish.</h3><p>A chair, a trip, an afternoon learning something. Add it and put a little aside whenever you can.</p><button className="btn btn-red" onClick={onNew}><Plus size={18} /> Add a wish</button></div>
  </section>
  const first = wishes.find(wish => wish.price !== null && !isFunded(wish))
  return <section className="strip-wrap" aria-label="Next up">
    <div className="section-head"><span className="label">Next up</span><span className="date">{wishes.length} {wishes.length === 1 ? 'FRAME' : 'FRAMES'} ▸</span></div>
    <div className="perf top" aria-hidden="true" />
    <div className="strip">
      {wishes.map((wish, index) => <motion.button key={wish.id} className="frame" onClick={() => onOpen(wish)} aria-label={`Open ${wish.title}`} style={{ '--c': colors.get(wish.category) } as CSSProperties}
        initial={{ opacity: 0, filter: 'blur(14px) brightness(1.6)' }} animate={{ opacity: 1, filter: 'blur(0px) brightness(1)' }} transition={{ delay: 0.25 + index * 0.12, duration: 1.4, ease: [0.16, 1, 0.3, 1] }}>
        <Photo wish={wish} color={colors.get(wish.category)} eager={index < 2} />
        {wish.price !== null && <Halo value={progressOf(wish)} />}
        <span className="frame-title">{wish.title}</span>
        <span className="imprint">{isFunded(wish) ? 'READY' : filmDate(createdTime(wish) || Date.now())} · {numbers.get(wish.id)}</span>
      </motion.button>)}
    </div>
    <div className="perf bottom" aria-hidden="true" />
    {first && <div className="strip-cta">
      <button className="btn btn-sun" onClick={() => onSave(first)}><span>Gather light for {first.title}</span> <Sparkles size={17} /></button>
      <p className="hint">{money(first.saved)} gathered · {money(Math.max(0, first.price! - first.saved))} until it shines</p>
    </div>}
  </section>
}

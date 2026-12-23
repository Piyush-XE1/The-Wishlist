import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef } from 'react'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import type { Wish } from '../core/model'
import { FALLBACK_IMAGE } from '../core/model'
import { Magnetic, SplitText, ease } from './fx'

type HeroProps = { name: string; showPurchased: boolean; wishes: Wish[]; onNew: () => void; onWish: (wish: Wish) => void; grantedCount: number; onShowMine: () => void }

export function Hero({ name, showPurchased, wishes, onNew, onWish, grantedCount, onShowMine }: HeroProps) {
  const section = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  const lift = useTransform(scrollYProgress, [0, 1], [0, -120])
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0])
  const orbScale = useTransform(scrollYProgress, [0, 1], [1, 0.75])
  const tiltX = useSpring(useMotionValue(0), { stiffness: 80, damping: 18 })
  const tiltY = useSpring(useMotionValue(0), { stiffness: 80, damping: 18 })
  const orbit = (wishes.length ? wishes : []).slice(0, 7)
  const owner = name.trim() ? `${name.trim().toUpperCase()}’S WISH BOOK` : 'YOUR WISH BOOK'

  return <section ref={section} className="hero" onPointerMove={event => {
    if (event.pointerType !== 'mouse') return
    tiltX.set((event.clientY / innerHeight - 0.5) * -14)
    tiltY.set((event.clientX / innerWidth - 0.5) * 18)
  }}>
    <motion.div className="hero-copy" style={{ y: lift, opacity: fade }}>
      <motion.div className="hero-badge" initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.7, ease }}>
        <span className="badge-dot" /> {owner}
      </motion.div>
      <h1 className="hero-title" key={showPurchased ? 'mine' : 'wishes'}>
        {showPurchased
          ? <SplitText lines={[['The things'], ['that made it ', { em: 'home.' }]]} />
          : <SplitText lines={[['Good things'], ['are on their ', { em: 'way.' }]]} />}
      </h1>
      <motion.p className="hero-lede" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75, duration: 0.8, ease }}>
        {showPurchased ? 'Little reminders that good things do happen. Every one of these was a wish once.' : 'Big plans, small comforts, faraway places. Keep the things you look forward to — and watch them come true.'}
      </motion.p>
      <motion.div className="hero-actions" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.95, duration: 0.8, ease }}>
        {!showPurchased && <Magnetic><button className="button-glow" onClick={onNew}><Sparkles size={18} /> Make a wish <ArrowUpRight size={18} /></button></Magnetic>}
        {!showPurchased && grantedCount > 0 && <button className="button-ghost" onClick={onShowMine}>{grantedCount} already came true</button>}
      </motion.div>
      <motion.div className="hero-private" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 1 }}><span className="private-line" />Just for you. Change your mind whenever.</motion.div>
    </motion.div>

    <motion.div className="hero-stage" style={{ scale: orbScale, opacity: fade }} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, ease, delay: 0.2 }}>
      <motion.div className="orbit-tilt" style={{ rotateX: tiltX, rotateY: tiltY }}>
        <div className="orb"><div className="orb-core" /><div className="orb-shine" /><span className="orb-star">✦</span></div>
        <div className="orbit-path orbit-path-a" /><div className="orbit-path orbit-path-b" />
        <Orbit wishes={orbit} onWish={onWish} />
        <span className="float-spark spark-1">✦</span><span className="float-spark spark-2">✧</span><span className="float-spark spark-3">✦</span><span className="float-spark spark-4">·</span>
      </motion.div>
    </motion.div>

    <motion.div className="scroll-cue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} style={{ opacity: fade }}>
      <span>scroll</span><i />
    </motion.div>
  </section>
}

/** Wish photos circling the orb. Cards always face the viewer and are depth-sorted every frame. */
function Orbit({ wishes, onWish }: { wishes: Wish[]; onWish: (wish: Wish) => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const slow = useRef(false)
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0, angle = 0, last = performance.now(), speed = 0.16
    const place = (now: number) => {
      const box = stage.current?.getBoundingClientRect()
      if (box) {
        const delta = Math.min(64, now - last) / 1000
        last = now
        speed += ((slow.current ? 0.03 : 0.16) - speed) * 0.05
        if (!still) angle += delta * speed
        const rx = box.width * 0.44, ry = box.height * 0.16
        cards.current.forEach((card, index) => {
          if (!card) return
          const theta = angle + (index / wishes.length) * Math.PI * 2
          const depth = (Math.cos(theta) + 1) / 2 // 0 = back, 1 = front
          const x = Math.sin(theta) * rx, y = Math.cos(theta) * ry
          card.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(0.62 + depth * 0.48).toFixed(3)}) rotate(${(Math.sin(theta) * -6).toFixed(2)}deg)`
          card.style.zIndex = String(depth > 0.5 ? 60 + Math.round(depth * 40) : Math.round(depth * 40))
          card.style.opacity = (0.35 + depth * 0.65).toFixed(3)
          card.style.filter = depth < 0.45 ? `blur(${((0.45 - depth) * 5).toFixed(1)}px) saturate(.7)` : 'none'
        })
      }
      if (!still && !document.hidden) frame = requestAnimationFrame(place)
    }
    frame = requestAnimationFrame(place)
    const onVisible = () => { cancelAnimationFrame(frame); last = performance.now(); frame = requestAnimationFrame(place) }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('resize', onVisible)
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('resize', onVisible) }
  }, [wishes.length])
  return <div ref={stage} className="orbit" onPointerEnter={() => { slow.current = true }} onPointerLeave={() => { slow.current = false }}>
    {wishes.map((wish, index) => <button key={wish.id} ref={element => { cards.current[index] = element }} className="orbit-card" onClick={() => onWish(wish)} aria-label={`Open ${wish.title}`}>
      <img src={wish.image || FALLBACK_IMAGE} alt="" onError={event => { event.currentTarget.src = FALLBACK_IMAGE }} />
      <span>{wish.title}</span>
    </button>)}
  </div>
}

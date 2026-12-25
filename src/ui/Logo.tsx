import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { SplashScreen } from '@capacitor/splash-screen'
import { isNative } from '../native/bridge'
import { filmDate } from './kit'

// The mark: a ring of light three quarters full (a wish being saved for), the wish star inside it,
// and a small star waiting in the gap. Same drawing as the app icon.
const star = (cx: number, cy: number, R: number, r: number) =>
  `M${cx},${cy - R} Q${cx + r},${cy - r} ${cx + R},${cy} Q${cx + r},${cy + r} ${cx},${cy + R} Q${cx - r},${cy + r} ${cx - R},${cy} Q${cx - r},${cy - r} ${cx},${cy - R} Z`
const RING = 2 * Math.PI * 122
const ARC = 575

export function LogoMark({ size = 24, className = '' }: { size?: number; className?: string }) {
  return <svg className={`logo-mark ${className}`} width={size} height={size} viewBox="56 56 400 400" aria-hidden="true">
    <circle cx="256" cy="256" r="122" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="26" />
    <circle cx="256" cy="256" r="122" fill="none" stroke="currentColor" strokeWidth="26" strokeLinecap="round" strokeDasharray={`${ARC} 1000`} transform="rotate(-90 256 256)" />
    <path d={star(256, 256, 88, 14)} fill="currentColor" />
    <path d={star(170, 170, 26, 5)} fill="currentColor" />
  </svg>
}

const WORD = 'wishlist.'
/** Plays once when the app opens: picks up from the launch screen, fills the ring, develops the name, then opens onto the list. */
export function Intro({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion()
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const finish = () => { if (!done.current) { done.current = true; setLeaving(true) } }
  useEffect(() => {
    // The launch screen waits for this: hand over from it without a jump.
    if (isNative) void SplashScreen.hide({ fadeOutDuration: 220 }).catch(() => undefined)
    const timer = window.setTimeout(finish, reduce ? 700 : 2300)
    return () => window.clearTimeout(timer)
  }, [reduce])
  const ease = [0.22, 1, 0.36, 1] as const
  return <motion.div className="intro" role="presentation" onPointerDown={finish}
    initial={false} animate={leaving ? { opacity: 0, scale: 1.06, filter: 'blur(6px)' } : { opacity: 1 }}
    transition={{ duration: leaving ? 0.55 : 0, ease }}
    onAnimationComplete={() => { if (leaving) onDone() }}>
    <motion.div className="intro-sky" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7, ease }} />
    {!reduce && <motion.div className="intro-sweep" initial={{ x: '-120%' }} animate={{ x: '120%' }} transition={{ delay: 0.55, duration: 1.3, ease: [0.45, 0, 0.2, 1] }} />}
    <div className="intro-center">
      <motion.svg className="intro-mark" viewBox="0 0 512 512" aria-hidden="true"
        initial={{ scale: 1 }} animate={reduce ? {} : { scale: [1, 0.94, 1.08] }} transition={{ duration: 1.1, times: [0, 0.35, 1], ease }}>
        <defs>
          <radialGradient id="intro-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" /><stop offset=".32" stopColor="#FFF6D6" /><stop offset=".6" stopColor="#FFE3A0" stopOpacity=".6" /><stop offset="1" stopColor="#FFD07A" stopOpacity="0" /></radialGradient>
          <filter id="intro-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        </defs>
        <motion.circle cx="256" cy="256" r="196" fill="url(#intro-glow)" initial={{ opacity: 0.8, scale: 1 }} animate={reduce ? {} : { opacity: [0.8, 1, 0.9], scale: [1, 1.3, 1.15] }} transition={{ delay: 0.5, duration: 1.2, ease }} style={{ transformOrigin: '256px 256px' }} />
        <circle cx="256" cy="256" r="122" fill="none" stroke="#FFF3C2" strokeOpacity=".26" strokeWidth="22" />
        <motion.circle cx="256" cy="256" r="122" fill="none" stroke="#FFD07A" strokeWidth="30" strokeLinecap="round" filter="url(#intro-soft)" transform="rotate(-90 256 256)"
          strokeDasharray={`${RING} ${RING}`} initial={{ strokeDashoffset: RING - ARC }} animate={{ strokeDashoffset: reduce ? RING - ARC : 0 }} transition={{ delay: 0.15, duration: 0.9, ease }} />
        <motion.circle cx="256" cy="256" r="122" fill="none" stroke="#FFF8E2" strokeWidth="22" strokeLinecap="round" transform="rotate(-90 256 256)"
          strokeDasharray={`${RING} ${RING}`} initial={{ strokeDashoffset: RING - ARC }} animate={{ strokeDashoffset: reduce ? RING - ARC : 0 }} transition={{ delay: 0.15, duration: 0.9, ease }} />
        {/* The small star in the gap flies home into the ring as it closes. */}
        <motion.path d={star(170, 170, 24, 4.5)} fill="#FFF8E2" style={{ transformOrigin: '170px 170px' }}
          initial={{ opacity: 1, x: 0, y: 0, scale: 1 }} animate={reduce ? {} : { opacity: [1, 1, 0], x: 86, y: 86, scale: 0.2 }} transition={{ delay: 0.25, duration: 0.75, ease }} />
        <motion.g style={{ transformOrigin: '256px 256px' }} initial={{ rotate: 0, scale: 1 }} animate={reduce ? {} : { rotate: [0, -14, 90, 90], scale: [1, 0.9, 1.25, 1.12] }} transition={{ delay: 0.2, duration: 1.2, times: [0, 0.25, 0.75, 1], ease }}>
          <path d={star(256, 256, 92, 16)} fill="#FFC86A" filter="url(#intro-soft)" />
          <path d={star(256, 256, 84, 13)} fill="#fff" />
        </motion.g>
      </motion.svg>
      <h1 className="intro-word" aria-label="The Wishlist">
        <motion.span className="intro-kicker" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.75, duration: 0.6, ease }}>the</motion.span>
        <span className="intro-main">{[...WORD].map((ch, i) => <motion.span key={i} initial={reduce ? { opacity: 0 } : { opacity: 0, filter: 'blur(10px)', y: 14 }} animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{ delay: reduce ? 0 : 0.85 + i * 0.055, duration: 0.7, ease }}>{ch}</motion.span>)}</span>
      </h1>
      <motion.p className="intro-stamp" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.75, 1] }} transition={{ delay: reduce ? 0 : 1.45, duration: 0.5 }}>{filmDate()} · KEEP WISHING</motion.p>
    </div>
  </motion.div>
}

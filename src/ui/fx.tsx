import { useEffect, useRef, useState } from 'react'
import type { HTMLAttributes, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react'

export const spring = { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 } as const
export const softSpring = { type: 'spring', stiffness: 160, damping: 22 } as const
export const ease = [0.22, 1, 0.36, 1] as const

/** Headline that rises in word by word, letter by letter. Children may include <em> for accents. */
export function SplitText({ lines, className, delay = 0 }: { lines: (string | { em: string })[][]; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  let index = 0
  return <span className={className} aria-label={lines.map(line => line.map(part => typeof part === 'string' ? part : part.em).join('')).join(' ')}>
    {lines.map((line, lineIndex) => <span className="split-line" key={lineIndex} aria-hidden="true">
      {line.map((part, partIndex) => {
        const text = typeof part === 'string' ? part : part.em
        // Letters animate individually, but each word stays together so lines never break mid-word.
        const words = text.split(/(\s+)/).filter(Boolean).map((word, wordIndex) => /^\s+$/.test(word)
          ? <span key={wordIndex}>{'\u00a0'}</span>
          : <span key={wordIndex} className="split-word">{[...word].map((char, charIndex) => {
            const i = index++
            return <motion.span key={charIndex} className="split-char"
              initial={reduce ? false : { y: '110%', opacity: 0, rotate: 8, filter: 'blur(8px)' }}
              animate={{ y: '0%', opacity: 1, rotate: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.9, ease, delay: delay + i * 0.028 }}>{char}</motion.span>
          })}</span>)
        return typeof part === 'string' ? <span key={partIndex}>{words}</span> : <em key={partIndex} className="accent-text">{words}</em>
      })}
    </span>)}
  </span>
}

/** Number that counts up when it scrolls into view, and glides when it changes. */
export function CountUp({ value, format = (n: number) => Math.round(n).toString() }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const current = useRef(0)
  const [text, setText] = useState(format(0))
  useEffect(() => {
    if (!inView) return
    const controls = animate(current.current, value, { duration: 1.4, ease, onUpdate: latest => { current.current = latest; setText(format(latest)) } })
    return () => controls.stop()
  }, [inView, value, format])
  return <span ref={ref} className="count-up">{text}</span>
}

/** A button that leans toward the pointer. */
export function Magnetic({ children, strength = 0.35, className, ...rest }: { children: ReactNode; strength?: number } & HTMLAttributes<HTMLSpanElement>) {
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 })
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 })
  const move = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    x.set((event.clientX - box.left - box.width / 2) * strength)
    y.set((event.clientY - box.top - box.height / 2) * strength)
  }
  return <motion.span className={`magnetic ${className ?? ''}`} style={{ x, y }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0) }} {...(rest as object)}>{children}</motion.span>
}

/** Pointer-driven tilt and glare via CSS variables (--rx, --ry, --gx, --gy). */
export function useTilt<T extends HTMLElement>(max = 8) {
  const ref = useRef<T>(null)
  const onPointerMove = (event: ReactPointerEvent<T>) => {
    if (event.pointerType !== 'mouse' || !ref.current) return
    const box = ref.current.getBoundingClientRect()
    const px = (event.clientX - box.left) / box.width, py = (event.clientY - box.top) / box.height
    ref.current.style.setProperty('--rx', `${((0.5 - py) * max).toFixed(2)}deg`)
    ref.current.style.setProperty('--ry', `${((px - 0.5) * max).toFixed(2)}deg`)
    ref.current.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
    ref.current.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
    ref.current.style.setProperty('--glare', '1')
  }
  const onPointerLeave = () => {
    if (!ref.current) return
    ref.current.style.setProperty('--rx', '0deg'); ref.current.style.setProperty('--ry', '0deg'); ref.current.style.setProperty('--glare', '0')
  }
  return { ref, onPointerMove, onPointerLeave }
}

/** Circular progress with an animated gradient stroke. */
export function Ring({ percent, size = 120, stroke = 10, children, id }: { percent: number; size?: number; stroke?: number; children?: ReactNode; id: string }) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  return <div className="ring" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs><linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--c-violet)" /><stop offset="55%" stopColor="var(--c-rose)" /><stop offset="100%" stopColor="var(--c-gold)" /></linearGradient></defs>
      <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
      <motion.circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" stroke={`url(#ring-${id})`} strokeLinecap="round"
        strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }}
        whileInView={{ strokeDashoffset: circumference * (1 - Math.min(100, percent) / 100) }} viewport={{ once: false }}
        animate={{ strokeDashoffset: circumference * (1 - Math.min(100, percent) / 100) }}
        transition={{ duration: 1.6, ease }} style={{ rotate: -90, transformOrigin: '50% 50%' }} />
    </svg>
    <div className="ring-label">{children}</div>
  </div>
}

/** Fades and lifts content in as it scrolls into view. */
export function Reveal({ children, delay = 0, className, y = 28 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return <motion.div className={className} initial={{ opacity: 0, y, filter: 'blur(6px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
    viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, ease, delay }}>{children}</motion.div>
}

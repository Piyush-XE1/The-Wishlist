import { useEffect, useRef } from 'react'

type Star = { x: number; y: number; z: number; r: number; phase: number; speed: number; hue: number }
type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number }

/**
 * The living backdrop: aurora layers (CSS) over a canvas of twinkling, parallaxing stars with the
 * occasional shooting star. Pauses when the tab is hidden; renders one still frame for reduced motion.
 */
export function Sky({ theme }: { theme: 'dark' | 'light' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0, height = 0, dpr = 1, frame = 0, stars: Star[] = [], meteors: Meteor[] = []
    let pointerX = 0, pointerY = 0, easedX = 0, easedY = 0, nextMeteor = performance.now() + 2500
    const light = theme === 'light'

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = window.innerWidth; height = window.innerHeight
      canvas.width = width * dpr; canvas.height = height * dpr
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(260, (width * height) / 5200))
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height, z: Math.random() ** 2,
        r: Math.random() * 1.3 + 0.25, phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 1.8,
        hue: [262, 300, 40, 190][Math.floor(Math.random() * 4)],
      }))
    }

    const draw = (time: number) => {
      easedX += (pointerX - easedX) * 0.04
      easedY += (pointerY - easedY) * 0.04
      const scroll = window.scrollY
      ctx.clearRect(0, 0, width, height)
      for (const star of stars) {
        const depth = 0.15 + star.z
        let y = (star.y - scroll * depth * 0.18) % height
        if (y < 0) y += height
        const x = star.x + easedX * depth * 18
        const twinkle = still ? 0.8 : 0.55 + Math.sin(time * 0.001 * star.speed + star.phase) * 0.45
        const alpha = (light ? 0.35 : 0.9) * twinkle * (0.35 + star.z * 0.65)
        ctx.beginPath()
        ctx.fillStyle = light ? `hsla(${star.hue}, 60%, 55%, ${alpha})` : `hsla(${star.hue}, 90%, 88%, ${alpha})`
        ctx.arc(x, y + easedY * depth * 12, star.r * (0.6 + star.z), 0, Math.PI * 2)
        ctx.fill()
        if (star.z > 0.82 && !light) {
          ctx.fillStyle = `hsla(${star.hue}, 100%, 85%, ${alpha * 0.18})`
          ctx.beginPath(); ctx.arc(x, y + easedY * depth * 12, star.r * 5, 0, Math.PI * 2); ctx.fill()
        }
      }
      if (!still && !light && time > nextMeteor) {
        const fromLeft = Math.random() > 0.5
        meteors.push({ x: fromLeft ? Math.random() * width * 0.5 : width * (0.5 + Math.random() * 0.5), y: Math.random() * height * 0.35, vx: (fromLeft ? 1 : -1) * (7 + Math.random() * 5), vy: 3 + Math.random() * 2.5, life: 0, max: 55 + Math.random() * 30 })
        nextMeteor = time + 5000 + Math.random() * 9000
      }
      meteors = meteors.filter(meteor => meteor.life < meteor.max)
      for (const meteor of meteors) {
        meteor.life++; meteor.x += meteor.vx; meteor.y += meteor.vy
        const fade = Math.sin((meteor.life / meteor.max) * Math.PI)
        const tail = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * 14, meteor.y - meteor.vy * 14)
        tail.addColorStop(0, `rgba(255, 244, 220, ${0.95 * fade})`)
        tail.addColorStop(0.3, `rgba(190, 160, 255, ${0.45 * fade})`)
        tail.addColorStop(1, 'rgba(190, 160, 255, 0)')
        ctx.strokeStyle = tail; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * 14, meteor.y - meteor.vy * 14); ctx.stroke()
      }
      if (!still) frame = requestAnimationFrame(draw)
    }

    const onPointer = (event: PointerEvent) => { pointerX = event.clientX / width - 0.5; pointerY = event.clientY / height - 0.5 }
    const onVisibility = () => { cancelAnimationFrame(frame); if (!document.hidden && !still) frame = requestAnimationFrame(draw) }
    resize()
    draw(performance.now())
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    if (still) window.addEventListener('scroll', () => draw(0), { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onPointer); document.removeEventListener('visibilitychange', onVisibility) }
  }, [theme])

  return <div className="sky" aria-hidden="true">
    <div className="aurora aurora-a" /><div className="aurora aurora-b" /><div className="aurora aurora-c" />
    <canvas ref={canvasRef} className="sky-stars" />
    <div className="sky-grain" />
  </div>
}

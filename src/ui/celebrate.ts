// A tiny particle engine for moments worth celebrating: confetti, stars and sparks from any point.

type Particle = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number; color: string; shape: 'star' | 'rect' | 'dot'; life: number; max: number }
const COLORS = ['#b79bff', '#ff7ab6', '#ffd27a', '#7ff0d8', '#ffffff', '#8fb6ff']
let canvas: HTMLCanvasElement | null = null
let particles: Particle[] = []
let running = false

function ensureCanvas() {
  if (canvas) return canvas
  canvas = document.createElement('canvas')
  canvas.className = 'celebration-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas!.width = innerWidth * dpr; canvas!.height = innerHeight * dpr
    canvas!.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize)
  return canvas
}

function drawStar(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 ? size * 0.38 : size
    const angle = (i / 8) * Math.PI * 2
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  ctx.closePath(); ctx.fill()
}

function tick() {
  const ctx = canvas!.getContext('2d')!
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  particles = particles.filter(p => p.life < p.max)
  for (const p of particles) {
    p.life++; p.vy += 0.16; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr
    const alpha = Math.min(1, (p.max - p.life) / 25)
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color
    if (p.shape === 'star') drawStar(ctx, p.size)
    else if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
    else { ctx.beginPath(); ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2); ctx.fill() }
    ctx.restore()
  }
  if (particles.length) requestAnimationFrame(tick)
  else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight) }
}

/** Burst particles from a point (defaults to the centre of the screen). */
export function celebrate(options: { x?: number; y?: number; amount?: number; spread?: number; power?: number } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  ensureCanvas()
  const { x = innerWidth / 2, y = innerHeight / 2, amount = 90, spread = Math.PI * 2, power = 11 } = options
  for (let i = 0; i < amount; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread
    const speed = power * (0.35 + Math.random() * 0.75)
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      size: 4 + Math.random() * 7, color: COLORS[Math.floor(Math.random() * COLORS.length)],
      shape: (['star', 'rect', 'dot'] as const)[Math.floor(Math.random() * 3)], life: 0, max: 70 + Math.random() * 60,
    })
  }
  if (!running) { running = true; requestAnimationFrame(tick) }
}

/** The big one: fireworks from both sides and the middle. */
export function grandCelebration() {
  celebrate({ x: innerWidth * 0.2, y: innerHeight * 0.85, amount: 70, spread: 1.2, power: 16 })
  window.setTimeout(() => celebrate({ x: innerWidth * 0.8, y: innerHeight * 0.85, amount: 70, spread: 1.2, power: 16 }), 160)
  window.setTimeout(() => celebrate({ x: innerWidth / 2, y: innerHeight * 0.4, amount: 110, power: 12 }), 380)
}

export function burstFrom(element: Element | null, amount = 40) {
  const box = element?.getBoundingClientRect()
  celebrate(box ? { x: box.left + box.width / 2, y: box.top + box.height / 2, amount, power: 8 } : { amount })
}

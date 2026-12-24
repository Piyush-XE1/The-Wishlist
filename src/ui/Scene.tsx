import { memo } from 'react'
import type { CSSProperties } from 'react'

// Dust in the sunlight: a fixed handful of motes, so the scene looks the same on every visit.
const MOTES = Array.from({ length: 18 }, (_, index) => {
  const r = (n: number) => ((Math.sin((index + 1) * 12.9898 * n) * 43758.5453) % 1 + 1) % 1
  return {
    left: `${Math.round(r(1) * 100)}%`,
    '--s': `${Math.round(3 + r(2) * 9)}px`,
    '--d': `${Math.round(16 + r(3) * 22)}s`,
    '--delay': `-${Math.round(r(4) * 30)}s`,
    '--dx': `${Math.round((r(5) - 0.5) * 160)}px`,
    '--o': (0.35 + r(6) * 0.5).toFixed(2),
  } as CSSProperties
})

/** The light behind the whole app: a low sun, a red leak drifting across the film, dust and grain. */
export const Scene = memo(function Scene() {
  return <div className="scene" aria-hidden="true">
    <div className="sun" />
    <div className="leak" />
    <div className="leak b" />
    <div className="dust">{MOTES.map((style, index) => <i key={index} style={style} />)}</div>
    <div className="grain" />
  </div>
})

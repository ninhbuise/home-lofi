'use client'

// The pixel Lâm Viên Square (Đà Lạt) behind the page, seen from above the road, about 45°: the yellow dã quỳ dome, the
// green artichoke, the terraced steps and the plaza, the town on the hills behind (lib/pixel-draw.js draws it, an
// original drawing). Drawn at 320×180 and scaled up with sharp pixels, so it needs no video files; shows whenever a
// video scene isn't playing. It follows the Weather card: `phase` (night / dawn / day / dusk at the city's sunrise and
// sunset) and `mode` (the scene weather: clear, drizzle, rain, thunderstorm, snow, leaves). About 15 frames a second
// while the tab shows (requestAnimationFrame stops in a hidden tab); reduced motion: one still.
import { useEffect, useRef } from 'react'
import { H, W } from '../lib/pixel-scene'
import { createScene } from '../lib/pixel-draw'

const FPS = 15

export default function PixelScene({ phase = 'night', mode = 'clear', reduced = false }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const frame = createScene(canvas, { phase, mode })
    if (reduced) {
      frame(10)
      return
    }
    let raf, last = 0
    const t0 = performance.now()
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 1000 / FPS) return
      last = now
      frame((now - t0) / 1000)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, mode, reduced])

  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      aria-hidden="true"
      className="fixed top-0 left-0 w-full h-lvh"
      style={{ imageRendering: 'pixelated', objectFit: 'cover' }}
    />
  )
}

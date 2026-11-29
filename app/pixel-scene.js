'use client'

// The pixel Đà Lạt behind the page: drawn here at 320×180 and scaled up with sharp pixels, so it needs no video files.
// Shows whenever a video scene isn't playing (no SCENES_URL / files, or while one loads): pine hills in the mist,
// Langbiang's twin peaks, villas with terracotta roofs and the Chicken Church on the hill, Xuân Hương lake reflecting
// it all. It follows the Weather card: `phase` (night / dawn / day / dusk at the city's sunrise and sunset) and `mode`
// (the scene weather: clear, drizzle, rain, thunderstorm, snow, leaves). An original drawing (lib/pixel-scene.js).
// About 15 frames a second while the tab shows (requestAnimationFrame stops in a hidden tab); reduced motion: one still.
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

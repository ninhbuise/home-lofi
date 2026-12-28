'use client'

// The pixel Lâm Viên Square (Đà Lạt) behind the page, seen from the other shore of Xuân Hương lake: the yellow dome, the
// green artichoke bud, the pine hill, all of it mirrored in the water where swan boats go about (lib/pixel-draw.js draws
// it, an original drawing). Drawn at 320×180 and scaled up with sharp pixels, so it needs no video files; shows whenever a
// video scene isn't playing. It follows the Weather card: `phase` (night / dawn / day / dusk at the city's sunrise and
// sunset) and `mode` (the scene weather: clear, drizzle, rain, thunderstorm, snow, leaves), and with Live weather `code` (the WMO
// weather code: how cloudy, fog, light or heavy rain). About 15 frames a second
// while the tab shows (requestAnimationFrame stops in a hidden tab); reduced motion: one still.
import { useEffect, useRef } from 'react'
import { H, W } from '../lib/pixel-scene'
import { createScene, sceneAnchor } from '../lib/pixel-draw'

const FPS = 15

// className: where it sits (default: the full-screen background); the scene picker's previews pass their own, with
// `reduced` for one still frame.
export default function PixelScene({ scene, phase = 'night', mode = 'clear', code, reduced = false, className = 'fixed top-0 left-0 w-full h-lvh' }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const frame = createScene(canvas, { scene, phase, mode, code })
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
  }, [scene, phase, mode, code, reduced])

  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      aria-hidden="true"
      className={className}
      style={{ imageRendering: 'pixelated', objectFit: 'cover', objectPosition: `50% ${sceneAnchor(scene) * 100}%` }}
    />
  )
}

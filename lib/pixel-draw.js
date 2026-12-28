// The pixel scenes' engine (app/pixel-scene.js runs it): everything every scene shares, around the scene's own drawing.
// The sky (bands, stars, the sun or the moon, wisps and clouds), then the scene's layers (lib/scenes/<id>.js: canvases
// drawn once, and functions that draw what moves), then the weather over everything (fog haze, rain, snow, leaves,
// thunder). createScene(canvas, { scene, phase, mode, code }) builds what doesn't move once and returns frame(t), which
// draws the picture at t seconds. `makeLayer` (optional): how to make a blank canvas, for rendering outside a browser.
import { H, W, mix, palette, rng, weatherLook } from './pixel-scene.js'
import { disc, dither, paint, rgb, setLayerMaker, skyLayer } from './pixel-kit.js'
import { SCENE_DRAW } from './scenes/index.js'

// clouds: round heads over a flat foot, each drawn once (lit along the top, dithered shade below), then only moved
function makeClouds(look, to, p, phase) {
  const r = rng(99), base = phase === 'day' ? '#ffffff' : mix(p.skyBottom, '#ffffff', phase === 'night' ? 0.12 : 0.35)
  return Array.from({ length: look.clouds }, (_, i) => {
    const w = 22 + Math.floor(r() * 34), n = 3 + Math.floor(w / 9), foot = 13
    const x = r() * (W + 80) - 40, y = 2 + r() * (to - 4), speed = 0.6 + r() * 1.2 + (look.gloom > 0.3 ? 1 : 0)
    const heads = Array.from({ length: n }, (_, k) => {
      const rad = 1.8 + 3.6 * Math.sin((Math.PI * (k + 0.5)) / n) * (0.6 + r() * 0.6)
      return { x: 7 + (k / (n - 1)) * w, y: foot - rad * (0.5 + r() * 0.5), r: rad }
    })
    const col = look.gloom ? mix(base, phase === 'night' ? '#10121c' : '#5c6470', look.gloom * (0.6 + (i % 3) * 0.15)) : base
    const body = rgb(col), top = rgb(mix(col, '#ffffff', phase === 'day' ? 0.5 : 0.14)), under = rgb(mix(col, phase === 'day' ? '#7f9cc0' : p.skyTop, 0.3))
    const inside = (px, py) => py <= foot && heads.some((h) => (px - h.x) ** 2 + (py - h.y) ** 2 <= h.r * h.r)
    const sprite = paint(w + 15, foot + 1, (px, py) => inside(px, py) && [...(!inside(px, py - 1) ? top : dither(px, py, (py - foot + 5) / 5) ? under : body), 255])
    return { x, y: Math.round(y) - foot + 5, speed, sprite }
  })
}
function makeWisps(look, to) {
  if (look.gloom > 0.3) return []
  const r = rng(77)
  return Array.from({ length: 4 }, () => ({ x: r() * W, y: 4 + r() * Math.max(6, to), w: 30 + r() * 50, speed: 0.4 + r() * 0.6 }))
}
function makeDrops(n, light) {
  const r = rng(5)
  return Array.from({ length: n }, () => ({ x: r() * (W + 40), y: r() * H, v: (light ? 90 : 160) + r() * 60, end: 40 + r() * (H - 40) }))
}


// where the sun or the moon sits for a phase (a scene can move it: `body(phase)` -> { x, y })
function bodyOf(scene, phase) {
  const b =
    phase === 'night' ? { x: 250, y: 10, r: 5, c: '#fff1c2', glow: '#fff1c2' }
    : phase === 'day' ? { x: 236, y: 9, r: 5, c: '#fff4b0', glow: '#fffbe0' }
    : phase === 'dawn' ? { x: 290, y: 22, r: 6, c: '#ffd59a', glow: '#ffb27a' }
    : { x: 30, y: 20, r: 6, c: '#ffb07a', glow: '#ff8a5c' }
  return { ...b, ...scene.body?.(phase) }
}

// What to keep when a window is wider than 16:9 and the picture loses rows: 0 the top, 1 the bottom (a scene's `anchor`)
export const sceneAnchor = (id) => (SCENE_DRAW[id] ?? SCENE_DRAW['lam-vien-square']).anchor ?? 0.5

// `scene`: a lib/scenes id (unknown -> Lâm Viên Square). `code` (optional): the live WMO weather code, for a finer
// look within `mode` (lib/pixel-scene.js weatherLook)
export function createScene(canvas, { scene: id, phase = 'night', mode = 'clear', code } = {}, makeLayer) {
  if (makeLayer) setLayerMaker(makeLayer)
  const scene = SCENE_DRAW[id] ?? SCENE_DRAW['lam-vien-square']
  const g = canvas.getContext('2d')
  const look = weatherLook(mode, code)
  const p = palette(phase, mode, code)
  const dark = phase !== 'day'
  const wet = look.rain > 0
  const body = bodyOf(scene, phase)
  const GROUND = scene.ground ?? scene.horizon, BOLT = scene.bolt ?? scene.horizon + 4
  const sky = skyLayer(p, scene.horizon)
  const s = scene.build({ p, phase, mode, code, dark, look, wet, body })
  const clouds = makeClouds(look, scene.cloudTo ?? 18, p, phase)
  const wisps = makeWisps(look, scene.cloudTo ?? 18)
  const drops = makeDrops(look.rain, look.light)
  const r = rng(42)
  const stars = Array.from({ length: 50 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * (scene.starsTo ?? scene.horizon - 4)), tw: r() * 6, big: r() < 0.12 }))
  const flakes = Array.from({ length: look.snow }, () => ({ x: r() * W, y: r() * H, v: 8 + r() * 10, ph: r() * 6 }))
  const leaves = Array.from({ length: look.leaves }, () => ({ x: r() * W, y: r() * H, v: 10 + r() * 12, ph: r() * 6, c: ['#d9822b', '#b5522b', '#e0b44a'][Math.floor(r() * 3)] }))
  let strike = { at: 3 + r() * 6, bolt: null }

  return function frame(at) {
    const t = Math.max(0, at) // a browser's first frame can carry a time from just before the clock was started
    g.imageSmoothingEnabled = false
    g.drawImage(sky, 0, 0)
    // stars (fewer at twilight, hidden by cloud), then the moon or the sun
    if (phase !== 'day') {
      const show = (phase === 'night' ? 1 : 0.35) * (1 - look.gloom)
      g.fillStyle = '#fff6d8'
      for (const st of stars) {
        const a = show * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.3 + st.tw * 7)))
        if (a < 0.08) continue
        g.globalAlpha = a
        g.fillRect(st.x, st.y, 1, 1)
        if (st.big && a > 0.7) g.fillRect(st.x - 1, st.y, 3, 1), g.fillRect(st.x, st.y - 1, 1, 3)
      }
      g.globalAlpha = 1
    }
    g.globalAlpha = 0.12 * (1 - look.gloom)
    g.fillStyle = body.glow
    disc(g, body.x, body.y, body.r + 5)
    g.globalAlpha = 0.2 * (1 - look.gloom)
    disc(g, body.x, body.y, body.r + 2)
    g.globalAlpha = 1 - look.gloom * 0.8
    g.fillStyle = body.c
    disc(g, body.x, body.y, body.r)
    g.globalAlpha = 1

    // wisps, then clouds, drifting right and wrapping around
    g.fillStyle = phase === 'day' ? '#ffffff' : mix(p.skyBottom, '#ffffff', 0.3)
    for (const w of wisps) {
      const x = ((w.x + t * w.speed) % (W + 100)) - 50
      for (let k = 0; k < w.w; k += 2) {
        g.globalAlpha = 0.35 * Math.sin((k / w.w) * Math.PI)
        g.fillRect(Math.round(x + k), Math.round(w.y + Math.sin(k / 9) * 1.5 - k * 0.06), 3, 1)
      }
    }
    g.globalAlpha = 1
    for (const c of clouds) g.drawImage(c.sprite, Math.round(((c.x + t * c.speed) % (W + 90)) - 52), c.y)
    // the moon shines through a cloud that passes in front of it, instead of being bitten off
    if (phase === 'night') {
      g.globalAlpha = 0.3 * (1 - look.gloom)
      g.fillStyle = body.c
      disc(g, body.x, body.y, body.r)
      g.globalAlpha = 1
    }

    // the scene: still layers and moving parts, in order
    for (const l of s.layers) {
      if (typeof l === 'function') l(g, t)
      else g.drawImage(l, 0, 0)
    }

    // fog: a haze over everything, thicker toward the back (a scene with `ownHaze` lays it between its own layers)
    if (look.haze && !scene.ownHaze) {
      g.fillStyle = p.fog
      for (let y = 0; y < H; y += 4) {
        g.globalAlpha = look.haze * (y < GROUND ? 1 : 1 - ((y - GROUND) / (H - GROUND)) * 0.6) * (phase === 'night' ? 0.6 : 1)
        g.fillRect(0, y, W, 4)
      }
      g.globalAlpha = 1
    }

    // rain: slanted streaks, a splash where each lands
    if (drops.length) {
      g.fillStyle = mix(p.fog, '#ffffff', 0.3)
      g.globalAlpha = look.light ? 0.45 : 0.6
      const len = look.light ? 2 : 4
      for (const d of drops) {
        const y = (d.y + t * d.v) % (d.end + 10)
        const x = (d.x - y * 0.25) % (W + 40)
        if (y < d.end) {
          for (let k = 0; k < len; k++) g.fillRect(Math.round(x - k * 0.25), Math.round(y - k), 1, 1)
        } else g.fillRect(Math.round(x) - 1, Math.round(d.end), 3, 1)
      }
      g.globalAlpha = 1
    }
    g.fillStyle = '#ffffff'
    for (const fl of flakes) g.fillRect(Math.round((fl.x + Math.sin(t + fl.ph) * 4 + W) % W), Math.round((fl.y + t * fl.v) % H), 1, 1)
    for (const l of leaves) {
      const y = (l.y + t * l.v) % H
      const x = (l.x + t * 6 + Math.sin(t * 1.5 + l.ph) * 10 + W) % W
      const flat = Math.sin(t * 3 + l.ph) > 0
      g.fillStyle = l.c
      g.fillRect(Math.round(x), Math.round(y), flat ? 2 : 1, flat ? 1 : 2)
    }

    // thunder: now and then a flash and a jagged bolt down to the hills
    if (look.thunder) {
      if (t > strike.at) {
        const b = [{ x: 20 + r() * 280, y: 2 }]
        while (b.at(-1).y < BOLT) b.push({ x: b.at(-1).x + (r() - 0.5) * 12, y: b.at(-1).y + 3 + r() * 5 })
        strike = { at: t + 6 + r() * 10, from: t, bolt: b }
      }
      const since = t - (strike.from ?? -9)
      if (since < 0.35) {
        g.globalAlpha = since < 0.08 ? 0.45 : 0.18
        g.fillStyle = '#e8ecff'
        g.fillRect(0, 0, W, H)
        g.globalAlpha = 1
        g.fillStyle = '#ffffff'
        const b = strike.bolt
        for (let k = 1; k < b.length; k++) {
          const steps = Math.ceil(b[k].y - b[k - 1].y)
          for (let j = 0; j <= steps; j++) g.fillRect(Math.round(b[k - 1].x + ((b[k].x - b[k - 1].x) * j) / steps), Math.round(b[k - 1].y + j), 1, 1)
        }
      }
    }
  }
}

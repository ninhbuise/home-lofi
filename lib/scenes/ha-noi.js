// Hà Nội: Hoàn Kiếm Lake from its western path. The Turtle Tower (Tháp Rùa) on its islet in the jade water, the red
// Thê Húc bridge arching out to Ngọc Sơn temple under its banyans, the Pen Tower (Tháp Bút) on the shore, the old
// quarter's tube houses and trees along the far bank; in front, the stone path with its lamps, benches and people, and a
// willow trailing its strands over the water. Everything mirrored in the lake. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { crown, disc, ellipse, glints, glow, layer, mist, person, reflection, ripple, shrub, windowsGlow, COATS } from '../pixel-kit.js'

const HORIZON = 64 // where the far bank's roofs meet the sky (the sky's bands end here)
const SHORE = 78 // the far bank's waterline
const PATH = 150 // the near path's edge
const ISLE = { x: 226, y: 90 } // Ngọc Sơn's island: centre, waterline
const TURTLE = { x: 92, y: 110 } // Tháp Rùa's islet: centre, waterline

// the bridge's deck: s 0..1 from the island to the near shore, as a screen point (a gentle hump midway)
const deck = (s) => ({ x: 232 + s * 96, y: ISLE.y - 2 + s * 36 - Math.sin(Math.PI * s) * 7 })

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1581130) // Hà Nội's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#4a7a66')

  // ---- the far bank: tube houses of the old quarter, a taller block or two, a line of trees at the water
  const back = layer()
  const g = back.getContext('2d')
  const windows = []
  const walls = ['#e8d080', '#f0e0b8', '#d8c8b0', '#f2c890', '#c8d0c0', '#e0b8a0']
  for (let x = 0; x < W; ) {
    const w = 5 + Math.floor(r() * 5), h = 8 + Math.floor(r() * 12) + (r() < 0.1 ? 10 : 0)
    const top = SHORE - 4 - h
    const c = T(walls[Math.floor(r() * walls.length)])
    g.fillStyle = c
    g.fillRect(x, top, w, h + 4)
    g.fillStyle = mix(c, '#000000', 0.22)
    g.fillRect(x + w - 1, top, 1, h + 4)
    g.fillStyle = T(r() < 0.5 ? '#9a4a3a' : '#5a5a60')
    g.fillRect(x - 1, top - 1, w + 1, 1)
    for (let y = top + 2; y < SHORE - 6; y += 3) {
      g.fillStyle = mix(c, '#203040', 0.5)
      g.fillRect(x + 1, y, w - 3, 1) // a row of shutters
      if (r() < 0.5) windows.push({ x: x + 1 + Math.floor(r() * (w - 3)), y, seed: r() * 100, warm: r() })
    }
    x += w
  }
  const leaf = T('#3f6a3a')
  for (let x = -2; x < W + 4; x += 5 + Math.floor(r() * 4)) crown(g, x, SHORE - 5, 4 + Math.floor(r() * 2), mix(leaf, r() < 0.5 ? '#5a8a3a' : '#2a4a2a', 0.3), dark, r)
  g.fillStyle = T('#6a6a60')
  g.fillRect(0, SHORE - 1, W, 1) // the stone kerb on the far side

  // ---- Ngọc Sơn's island: banyans, the temple's two-tier roof with upturned corners, yellow walls
  const isle = layer()
  const ig = isle.getContext('2d')
  ig.fillStyle = T('#3a4a3a')
  ellipse(ig, ISLE.x, ISLE.y - 1, 26, 3)
  crown(ig, ISLE.x + 12, ISLE.y - 16, 10, mix(leaf, '#2a4a2a', 0.3), dark, r)
  crown(ig, ISLE.x - 16, ISLE.y - 12, 8, leaf, dark, r)
  const roof = T('#4a3a3a'), wallY = T('#e8c060')
  const tx = ISLE.x - 4
  ig.fillStyle = wallY
  ig.fillRect(tx - 9, ISLE.y - 8, 18, 6)
  ig.fillStyle = T('#8a2a20')
  for (let k = -7; k <= 7; k += 3) ig.fillRect(tx + k, ISLE.y - 6, 1, 4) // red columns
  const eaves = (y, half) => {
    ig.fillStyle = roof
    ig.fillRect(tx - half, y, half * 2 + 1, 2)
    ig.fillRect(tx - half + 2, y - 1, half * 2 - 3, 1)
    ig.fillRect(tx - half - 1, y - 1, 1, 1) // the upturned corners
    ig.fillRect(tx + half + 1, y - 1, 1, 1)
    ig.fillStyle = mix(roof, '#ffffff', 0.15)
    ig.fillRect(tx - half + 3, y - 2, half * 2 - 5, 1)
  }
  eaves(ISLE.y - 10, 12)
  ig.fillStyle = wallY
  ig.fillRect(tx - 5, ISLE.y - 14, 10, 3)
  eaves(ISLE.y - 15, 7)

  // ---- the Pen Tower on the near-right shore: a stone obelisk on a mound
  const pen = { x: 300, y: 122 }
  // a grassy bank curving out from the right edge, a stone edge at the water
  for (let x = 258; x < W; x++) {
    const top = Math.round(pen.y + 4 - Math.sqrt(Math.max(0, (x - 258) * 6)) + Math.sin(x / 3) * 0.6)
    ig.fillStyle = T('#7a7a6a')
    ig.fillRect(x, top + 1, 1, PATH - top)
    ig.fillStyle = T('#4f6a3a')
    ig.fillRect(x, top - 1, 1, 2)
    ig.fillStyle = T('#5a7a42')
    ig.fillRect(x, top + 2, 1, PATH - top - 2 - Math.max(0, 6 - (x - 258) / 4))
  }
  ig.fillStyle = T('#4a5a40')
  ellipse(ig, pen.x, pen.y + 1, 9, 2)
  for (let y = 0; y < 26; y++) {
    const hw = Math.max(0, 2.5 - y * 0.08)
    ig.fillStyle = T(y % 5 === 0 ? '#8a8a80' : '#a8a89a')
    ig.fillRect(Math.round(pen.x - hw), pen.y - y, Math.round(hw * 2) + 1, 1)
  }
  ig.fillStyle = T('#c8c8b8')
  ig.fillRect(pen.x, pen.y - 28, 1, 2)
  crown(ig, 288, pen.y - 4, 6, leaf, dark, r)
  crown(ig, 314, pen.y - 6, 7, mix(leaf, '#2a4a2a', 0.3), dark, r)

  // ---- Thê Húc bridge: red rails and posts over a darker deck, little trestles to the water
  const red = T('#d02a20', 0.7), redDark = T('#7a1410', 0.8)
  const drawBridge = (gg, flip) => {
    const N = 120
    for (let i = 0; i <= N; i++) {
      const { x, y } = deck(i / N)
      const wl = ISLE.y + (i / N) * 34 // the water under it
      const Y = (yy) => (flip ? 2 * wl - yy : yy)
      gg.fillStyle = redDark
      gg.fillRect(Math.round(x), Math.round(Y(y + 1)), 1, 1)
      gg.fillStyle = red
      gg.fillRect(Math.round(x), Math.round(Y(y)), 1, 1)
      gg.fillRect(Math.round(x), Math.round(Y(y - 3)), 1, 1) // the top rail
      if (i % 6 === 0) {
        gg.fillRect(Math.round(x), Math.round(Math.min(Y(y - 3), Y(y))), 1, 3) // a post
        gg.fillStyle = redDark
        const len = Math.max(0, Math.round(wl - y - 1))
        if (len) gg.fillRect(Math.round(x), Math.round(flip ? Y(wl) : y + 2), 1, len) // a trestle leg
      }
    }
  }
  const bridge = layer()
  drawBridge(bridge.getContext('2d'), false)
  const bridgeRefl = layer()
  const bg = bridgeRefl.getContext('2d')
  bg.globalAlpha = 0.5
  drawBridge(bg, true)
  bg.globalAlpha = 1
  const bridgeLights = Array.from({ length: 21 }, (_, i) => deck(i / 20))

  // ---- Tháp Rùa: three tiers of weathered stone with arched openings, a little tree on its islet
  const turtle = layer()
  const tg = turtle.getContext('2d')
  tg.fillStyle = T('#5a6a4a')
  ellipse(tg, TURTLE.x, TURTLE.y, 16, 3)
  shrub(tg, TURTLE.x - 12, TURTLE.y - 4, 4, leaf, dark)
  const stone = T('#d8d4c0'), moss = T('#8a9a7a'), hole = T('#2a2a2a')
  const tiers = [
    [7, 10, 3],
    [5, 7, 2],
    [3, 5, 1],
  ]
  const openings = []
  let y = TURTLE.y - 1
  for (const [hw, h, n] of tiers) {
    const top = y - h
    tg.fillStyle = stone
    tg.fillRect(TURTLE.x - hw, top, hw * 2 + 1, h)
    tg.fillStyle = moss
    tg.fillRect(TURTLE.x - hw, y - 2, hw * 2 + 1, 2) // damp and moss at its foot
    tg.fillRect(TURTLE.x + hw, top, 1, h)
    tg.fillStyle = mix(stone, '#ffffff', 0.2)
    tg.fillRect(TURTLE.x - hw - 1, top, hw * 2 + 3, 1) // the cornice
    for (let k = 0; k < n; k++) {
      const ox = TURTLE.x - hw + Math.round(((k + 0.5) * (hw * 2 + 1)) / n) - 1
      tg.fillStyle = hole
      tg.fillRect(ox, top + 3, 2, h - 5)
      tg.fillRect(ox, top + 2, 1, 1) // the pointed arch
      openings.push({ x: ox, y: top + 3, w: 2, h: h - 5 })
    }
    y = top
  }
  tg.fillStyle = stone
  tg.fillRect(TURTLE.x - 1, y - 3, 3, 3)
  tg.fillRect(TURTLE.x, y - 5, 1, 2)

  // ---- the near shore: lake wall, the stone path, benches, lamps; a willow on the left
  const near = layer()
  const ng = near.getContext('2d')
  ng.fillStyle = T('#6a6a64')
  ng.fillRect(0, PATH, W, 3)
  ng.fillStyle = T('#8a8a80')
  ng.fillRect(0, PATH, W, 1)
  ng.fillStyle = T('#a49c8c')
  ng.fillRect(0, PATH + 3, W, H - PATH - 3)
  for (let x = 0; x < W; x += 8) for (let yy = PATH + 5 + (x % 16 ? 0 : 3); yy < H; yy += 6) (ng.fillStyle = T('#958d7e')), ng.fillRect(x, yy, 7, 1)
  ng.fillStyle = T('#4a3a2a')
  for (const bx of [120, 200]) {
    ng.fillRect(bx, PATH + 8, 12, 2)
    ng.fillRect(bx, PATH + 5, 12, 1)
    ng.fillRect(bx + 1, PATH + 10, 1, 2), ng.fillRect(bx + 10, PATH + 10, 1, 2)
  }
  const lamps = []
  for (const lx of [70, 165, 250]) {
    ng.fillStyle = T('#2a2a2a')
    ng.fillRect(lx, PATH - 14, 1, 20)
    ng.fillRect(lx - 2, PATH - 13, 5, 1)
    lamps.push({ x: lx, y: PATH - 15 }, { x: lx - 2, y: PATH - 14 }, { x: lx + 2, y: PATH - 14 })
  }
  // the willow: a leaning trunk from the bottom left, branches over the water
  const trunk = T('#3a2a1e')
  ng.fillStyle = trunk
  for (let yy = H; yy > 30; yy--) {
    const x = 14 + (H - yy) * 0.18 + Math.sin(yy / 14) * 3
    ng.fillRect(Math.round(x), yy, yy > 120 ? 5 : yy > 70 ? 4 : 3, 1)
  }
  for (let k = 0; k < 4; k++) {
    let x = 34, yy = 40 + k * 10
    for (let i = 0; i < 30 + k * 8; i++) ng.fillRect(Math.round((x += 1)), Math.round((yy -= 0.25 - k * 0.04)), 1, 1)
  }
  const willowLeaf = T('#6a9a3a')
  // its crown: soft clumps of leaves along the branches
  for (let k = 0; k < 140; k++) {
    const x = 18 + r() * 96, yy = 18 + r() * 24 + (x - 18) * 0.06
    ng.fillStyle = r() < 0.5 ? willowLeaf : mix(willowLeaf, '#2a4a1a', 0.4)
    ng.fillRect(Math.round(x), Math.round(yy), 2 + Math.floor(r() * 3), 1 + Math.floor(r() * 2))
  }
  const strands = Array.from({ length: 44 }, () => {
    const x = 20 + r() * 90
    return { x, top: 20 + r() * 26 + (x - 20) * 0.05, len: 30 + r() * 50, ph: r() * 6, c: r() < 0.5 ? willowLeaf : mix(willowLeaf, '#2a4a1a', 0.35) }
  })

  const people = Array.from({ length: wet ? 4 : 9 }, () => ({ x: r() * W, y: PATH + 8 + r() * (H - PATH - 12), v: (r() < 0.5 ? -1 : 1) * (2 + r() * 3), coat: COATS[Math.floor(r() * COATS.length)], brolly: COATS[Math.floor(r() * COATS.length)], ph: r() * 6, hat: r() < 0.2 }))

  const refl = reflection([back], SHORE, water, { k: 0.45, fade: 0.3 })
  const isleRefl = reflection([isle], ISLE.y, water, { k: 0.45, fade: 0.3 })
  const turtleRefl = reflection([turtle], TURTLE.y + 1, water, { k: 0.4, fade: 0.3 })
  const lake = layer()
  const lg = lake.getContext('2d')
  lg.fillStyle = water
  lg.fillRect(0, SHORE, W, PATH - SHORE)
  const amp = 0.6 + (wet ? 0.8 : 0) + gl

  return {
    layers: [
      back,
      (gg, t) => dark && windowsGlow(gg, t, windows),
      lake,
      (gg, t) => ripple(gg, refl, SHORE, t, amp, PATH),
      (gg, t) => ripple(gg, isleRefl, ISLE.y, t, amp, Math.min(PATH, ISLE.y + 24)),
      (gg, t) => ripple(gg, turtleRefl, TURTLE.y + 1, t, amp, TURTLE.y + 40),
      (gg, t) => {
        const dx = Math.round(Math.sin(t * 1.4) * amp)
        gg.drawImage(bridgeRefl, dx, 0)
        glints(gg, t, { x0: body.x - 12, x1: body.x + 12, y0: SHORE + 2, y1: PATH, color: body.c, n: 22, seed: 4, a: (dark ? 0.4 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: SHORE + 2, y1: PATH, color: dark ? '#ffe2a0' : '#e8fff0', n: 26, seed: 8, a: 0.25 })
      },
      (gg, t) => mist(gg, t, [[SHORE - 4, 4, 1.2], [SHORE + 14, 5, -0.8]], p.fog, look.fog * (phase === 'dawn' ? 0.3 : 0.12)),
      isle,
      turtle,
      bridge,
      (gg, t) => {
        if (!dark) return
        // the bridge's lamps, the temple and the Turtle Tower lit warm
        for (const [i, b] of bridgeLights.entries()) {
          const on = 0.7 + 0.3 * Math.sin(t * 2 + i)
          gg.fillStyle = '#ffd890'
          gg.globalAlpha = on
          gg.fillRect(Math.round(b.x), Math.round(b.y - 4), 1, 1)
          gg.globalAlpha = 0.25 * on
          gg.fillRect(Math.round(b.x), Math.round(2 * (ISLE.y + (i / 20) * 34) - b.y + 4 + Math.sin(t * 2 + i)), 1, 2)
        }
        gg.globalAlpha = 1
        glow(gg, ISLE.x - 4, ISLE.y - 8, 8, '#ffcf70', 0.18)
        for (const o of openings) (gg.fillStyle = '#ffd27a'), gg.fillRect(o.x, o.y, o.w, o.h)
        glow(gg, TURTLE.x, TURTLE.y - 12, 12, '#ffd890', 0.14)
      },
      near,
      (gg, t) => {
        // lamps
        for (const l of lamps) {
          if (dark) glow(gg, l.x, l.y, 3, '#ffe2a0', 0.3)
          gg.fillStyle = dark ? '#fff2c8' : T('#e8e8e0')
          disc(gg, l.x, l.y, 1)
        }
        // people strolling the path
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10)
          person(gg, x, Math.round(m.y), { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark, hat: m.hat })
        }
        // the willow's strands swaying over the water
        for (const s of strands) {
          gg.fillStyle = s.c
          for (let k = 0; k < s.len; k += 2) {
            const sway = Math.sin(t * 0.9 + s.ph + k * 0.05) * (k / s.len) * (3 + (wet ? 2 : 0))
            gg.fillRect(Math.round(s.x + sway), Math.round(s.top + k), 1, 2)
          }
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: SHORE,
  starsTo: 48,
  cloudTo: 30,
  bolt: 54,
  body: (phase) => (phase === 'night' ? { x: 170, y: 14 } : phase === 'day' ? { x: 150, y: 14 } : phase === 'dawn' ? { x: 290, y: 44 } : { x: 120, y: 44 }),
  build,
}

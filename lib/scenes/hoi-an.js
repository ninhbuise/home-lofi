// Hội An from across the Thu Bồn river: the old town's mustard-yellow shophouses with their dark yin-yang tile roofs,
// wooden shopfronts, shutters and bougainvillea, strings of silk lanterns along the eaves and one across the top; the
// Japanese Covered Bridge (Chùa Cầu) arching over the canal on the left; the riverside walk with its strollers, and the
// river with painted-eye boats and, after dark, paper lanterns floating on the water. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { dither, glints, glow, layer, mist, person, reflection, ripple, shrub, COATS } from '../pixel-kit.js'

const HORIZON = 72
const WALK = 126 // the houses' feet: the riverside walk
const EDGE = 132 // the walk's edge: the river below
const LANTERN = ['#e8302a', '#f2a020', '#f6d040', '#c03aa0', '#3a8ae0', '#e8602a']

// a run of dark tiles: rows of half-round tiles (the yin-yang roof), stepped up from the eaves
function tiles(g, x, y, w, h, c) {
  for (let k = 0; k < h; k++) {
    const inset = Math.round(k * 0.6)
    for (let i = inset; i < w - inset; i++) {
      g.fillStyle = (i + k) % 3 === 0 ? mix(c, '#000000', 0.35) : (i % 3) === 1 ? mix(c, '#ffffff', 0.1) : c
      g.fillRect(x + i, y - k, 1, 1)
    }
  }
  g.fillStyle = mix(c, '#000000', 0.45)
  g.fillRect(x - 1, y + 1, w + 2, 1) // the eaves' shadow line
}

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1580541 + 3) // Hội An
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#3f5e4c')

  const town = layer()
  const g = town.getContext('2d')
  // trees, a pagoda roof and the next row of roofs behind
  for (let x = 0; x < W; x += 7 + Math.floor(r() * 6)) shrub(g, x, WALK - 46 - Math.floor(r() * 8), 5 + Math.floor(r() * 3), T('#3f5a34'), dark)
  const backWall = T('#c89a40'), backRoof = T('#4a3e3a')
  for (let x = 80; x < W; ) {
    const w = 16 + Math.floor(r() * 14), top = WALK - 38 - Math.floor(r() * 6)
    g.fillStyle = mix(backWall, '#000000', 0.15)
    g.fillRect(x, top, w, 8)
    tiles(g, x - 1, top - 1, w + 2, 4, backRoof)
    x += w + 2
  }
  {
    // an assembly hall's roof rising behind: two tiers, curled ends
    const px = 196, py = WALK - 50
    tiles(g, px - 16, py + 6, 32, 4, T('#3e3434'))
    tiles(g, px - 10, py, 20, 4, T('#3e3434'))
    g.fillStyle = T('#3e3434')
    g.fillRect(px - 18, py + 4, 2, 1), g.fillRect(px + 16, py + 4, 2, 1), g.fillRect(px - 12, py - 2, 2, 1), g.fillRect(px + 10, py - 2, 2, 1)
    g.fillStyle = T('#c8a040')
    g.fillRect(px - 1, py - 6, 2, 2) // a gilded finial
  }

  // ---- the shophouses
  const walls = ['#e8b830', '#e0a828', '#f0c040', '#d89a30', '#e8c060']
  const wood = T('#4a2e1e'), roofC = T('#5a4a44')
  const lanterns = [] // { x, y, c, ph }
  const windows = []
  const houses = []
  for (let x = 88; x < W + 10; ) {
    const w = 22 + Math.floor(r() * 12)
    houses.push({ x, w, two: r() < 0.8 })
    x += w + 1
  }
  for (const hs of houses) {
    const { x, w, two } = hs
    const wall = T(walls[Math.floor(r() * walls.length)])
    const top = two ? WALK - 34 : WALK - 18
    // walls, aged in patches
    g.fillStyle = wall
    g.fillRect(x, top, w, WALK - top)
    for (let yy = top; yy < WALK; yy++) for (let xx = x; xx < x + w; xx++) if (dither(xx, yy, 0.25) && Math.sin(xx * 0.3 + yy * 0.5) + Math.sin(xx * 0.11 - yy * 0.2) > 1.2) (g.fillStyle = mix(wall, '#5a4020', 0.25)), g.fillRect(xx, yy, 1, 1)
    // the shopfront: dark wood panels, an open door glowing after dark
    g.fillStyle = wood
    g.fillRect(x + 1, WALK - 10, w - 2, 10)
    for (let k = x + 3; k < x + w - 3; k += 4) (g.fillStyle = mix(wood, '#000000', 0.3)), g.fillRect(k, WALK - 9, 1, 9)
    const door = { x: x + Math.floor(w / 2) - 3, y: WALK - 8, w: 6, h: 8 }
    g.fillStyle = mix(wood, '#000000', 0.5)
    g.fillRect(door.x, door.y, door.w, door.h)
    windows.push({ ...door, seed: r() * 100, warm: 1, color: '#ffb84a' })
    // the awning over the shopfront: a tiled lean-to
    tiles(g, x - 1, WALK - 11, w + 2, 3, roofC)
    if (two) {
      // upstairs: shutters (blue-green or brown) and a balcony rail on some
      const sh = T(r() < 0.5 ? '#3a7a8a' : '#6a3a20')
      for (let k = x + 3; k + 4 < x + w - 1; k += 7) {
        g.fillStyle = mix(wall, '#000000', 0.5)
        g.fillRect(k, top + 5, 4, 8)
        g.fillStyle = sh
        g.fillRect(k - 1, top + 5, 1, 8), g.fillRect(k + 4, top + 5, 1, 8)
        g.fillStyle = mix(wall, '#000000', 0.25)
        g.fillRect(k - 1, top + 13, 6, 1) // the sill
        windows.push({ x: k, y: top + 5, w: 4, h: 8, seed: r() * 100, warm: r(), color: '#ffc860' })
      }
      if (r() < 0.5) {
        g.fillStyle = wood
        g.fillRect(x + 1, top + 15, w - 2, 1)
        for (let k = x + 1; k < x + w - 1; k += 2) g.fillRect(k, top + 16, 1, 3)
        g.fillRect(x + 1, top + 19, w - 2, 1)
      }
      // bougainvillea spilling over a wall
      if (r() < 0.45) {
        const bx = x + 2 + Math.floor(r() * (w - 8))
        for (let k = 0; k < 22; k++) {
          g.fillStyle = r() < 0.7 ? T('#e0408a') : T('#3f6a34')
          g.fillRect(bx + Math.floor(r() * 7), top + 1 + Math.floor(r() * 14), 1, 1)
        }
      }
      tiles(g, x - 2, top - 1, w + 4, 6, roofC)
    } else tiles(g, x - 2, top - 1, w + 4, 5, roofC)
    // lanterns hung under the awning
    for (let k = x + 2; k < x + w - 1; k += 4) lanterns.push({ x: k, y: WALK - 9, c: LANTERN[Math.floor(r() * LANTERN.length)], ph: r() * 6, big: false })
  }

  // ---- Chùa Cầu: the Japanese Covered Bridge over the canal, a pavilion of red-brown wood under a curved tile roof
  const bridge = { x0: 6, x1: 84, peak: WALK - 6 }
  const arch = (x) => {
    const u = (x - bridge.x0) / (bridge.x1 - bridge.x0)
    return Math.round(WALK + 2 - Math.sin(Math.PI * u) * 8)
  }
  const bw = T('#8a3a24'), bwDark = T('#5a2416')
  const bridgeL = layer()
  {
  const g = bridgeL.getContext('2d')
  for (let x = bridge.x0; x <= bridge.x1; x++) {
    const y = arch(x)
    // the stone piers and the arch below the deck
    g.fillStyle = T('#7a7266')
    g.fillRect(x, y, 1, 3)
    if (x < bridge.x0 + 6 || x > bridge.x1 - 6) g.fillRect(x, y, 1, EDGE - y + 2)
    // walls with openings
    g.fillStyle = bw
    g.fillRect(x, y - 9, 1, 9)
    if ((x - bridge.x0) % 6 > 2) (g.fillStyle = bwDark), g.fillRect(x, y - 7, 1, 5)
  }
  for (let x = bridge.x0 - 3; x <= bridge.x1 + 3; x++) {
    const y = arch(Math.max(bridge.x0, Math.min(bridge.x1, x))) - 10
    const curl = x < bridge.x0 || x > bridge.x1 ? -1 : 0
    for (let k = 0; k < 4; k++) {
      g.fillStyle = (x + k) % 3 === 0 ? mix(roofC, '#000000', 0.35) : roofC
      g.fillRect(x, y - k + curl, 1, 1)
    }
  }
  // the little temple on its north side: a raised roof in the middle
  const mx = Math.round((bridge.x0 + bridge.x1) / 2)
  tiles(g, mx - 9, arch(mx) - 14, 18, 4, roofC)
  g.fillStyle = bw
  g.fillRect(mx - 6, arch(mx) - 13, 12, 3)
  }
  for (let k = bridge.x0 + 4; k < bridge.x1 - 2; k += 5) lanterns.push({ x: k, y: arch(k) - 8, c: '#e8302a', ph: r() * 6, big: false })

  // ---- the walk and the river's edge
  const walk = layer()
  const wg = walk.getContext('2d')
  wg.fillStyle = T('#9a8e7a')
  wg.fillRect(0, WALK, W, EDGE - WALK)
  wg.fillStyle = T('#7a705e')
  wg.fillRect(0, EDGE - 1, W, 1)
  wg.fillStyle = T('#5a5244')
  wg.fillRect(0, EDGE, W, 2)
  // the canal under the bridge: water between the piers, up to the arch
  for (let x = bridge.x0 + 6; x <= bridge.x1 - 6; x++) {
    wg.fillStyle = water
    wg.fillRect(x, arch(x) + 3, 1, EDGE + 2 - arch(x) - 3)
    wg.fillStyle = mix(water, '#000000', 0.35)
    wg.fillRect(x, arch(x) + 3, 1, 2) // the arch's shadow
  }

  // a string of lanterns across the top of the picture
  const top = []
  for (let x = -4; x < W + 4; x += 9) {
    const u = x / W
    top.push({ x, y: Math.round(6 + Math.sin(Math.PI * u) * 16 + u * 4), c: LANTERN[Math.floor(r() * LANTERN.length)], ph: r() * 6, big: true })
  }

  const refl = reflection([town, walk, bridgeL], EDGE + 2, water, { k: dark ? 0.35 : 0.45, fade: 0.35 })
  const river = layer()
  const rg = river.getContext('2d')
  rg.fillStyle = water
  rg.fillRect(0, EDGE + 2, W, H - EDGE - 2)

  const boats = [
    { x: 40, y: 146, v: 1.2 },
    { x: 220, y: 166, v: -0.8 },
    { x: 150, y: 142, v: 0.5 },
  ]
  const floaters = Array.from({ length: dark ? 26 : 0 }, () => ({ x: r() * W, y: EDGE + 8 + r() * (H - EDGE - 10), v: 0.6 + r() * 1.2, c: LANTERN[Math.floor(r() * LANTERN.length)], ph: r() * 6 }))
  const people = Array.from({ length: wet ? 4 : 10 }, () => ({ x: r() * W, v: (r() < 0.5 ? -1 : 1) * (2 + r() * 3), y: WALK + 4 + Math.floor(r() * 4), coat: COATS[Math.floor(r() * COATS.length)], brolly: COATS[Math.floor(r() * COATS.length)], ph: r() * 6, hat: r() < 0.35 }))
  const amp = 0.5 + (wet ? 0.8 : 0) + gl

  // one silk lantern: a round body with a cap and a tassel, swaying; it glows after dark
  const drawLantern = (gg, l, t) => {
    const sway = Math.round(Math.sin(t * 1.3 + l.ph) * (l.big ? 1 : 0.6))
    const x = l.x + sway, y = l.y
    const c = dark ? mix(l.c, '#fff0c0', 0.25) : T(l.c, 0.6)
    if (dark) glow(gg, x + 1, y + 2, l.big ? 5 : 3, l.c, 0.3)
    gg.fillStyle = mix(l.c, '#000000', 0.5)
    gg.fillRect(x, y - 1, l.big ? 3 : 2, 1)
    gg.fillStyle = c
    if (l.big) {
      gg.fillRect(x - 1, y + 1, 5, 3)
      gg.fillRect(x, y, 3, 5)
    } else gg.fillRect(x, y, 2, 3)
    gg.fillStyle = mix(l.c, '#000000', 0.3)
    gg.fillRect(x + (l.big ? 1 : 0), y + (l.big ? 5 : 3), 1, l.big ? 2 : 1)
  }

  return {
    layers: [
      (gg, t) => mist(gg, t, [[WALK - 40, 5, 0.8]], p.fog, look.fog * 0.12),
      town,
      (gg, t) => {
        if (!dark) return
        for (const w of windows) {
          gg.globalAlpha = 0.75 + 0.15 * Math.sin(t * 1.5 + w.seed)
          gg.fillStyle = w.color
          gg.fillRect(w.x, w.y, w.w, w.h)
        }
        gg.globalAlpha = 1
      },
      walk,
      bridgeL,
      river,
      (gg, t) => ripple(gg, refl, EDGE + 2, t, amp),
      (gg, t) => {
        // the lanterns' light on the water after dark: wobbling streaks under each one
        if (dark) {
          for (const l of lanterns) {
            gg.fillStyle = l.c
            for (let k = 0; k < 5; k++) {
              gg.globalAlpha = 0.28 - k * 0.04
              gg.fillRect(l.x + Math.round(Math.sin(t * 2 + l.ph + k) * 1.2), EDGE + 4 + (WALK - l.y) + k * 3, 2, 2)
            }
          }
          gg.globalAlpha = 1
        }
        glints(gg, t, { x0: body.x - 10, x1: body.x + 10, y0: EDGE + 4, y1: H, color: body.c, n: 18, seed: 5, a: (dark ? 0.35 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: EDGE + 4, y1: H, color: dark ? '#ffcf70' : '#f0fff0', n: 24, seed: 7, a: 0.22 })
      },
      (gg, t) => {
        // lanterns floating down the river after dark
        for (const f of floaters) {
          const x = Math.round((((f.x - t * f.v) % (W + 10)) + W + 10) % (W + 10) - 5)
          const y = Math.round(f.y + Math.sin(t + f.ph) * 0.5)
          glow(gg, x + 1, y, 3, f.c, 0.3)
          gg.fillStyle = mix(f.c, '#fff0c0', 0.4)
          gg.fillRect(x, y - 1, 2, 2)
          gg.fillStyle = mix(f.c, '#000000', 0.4)
          gg.fillRect(x - 1, y + 1, 4, 1)
        }
        // wooden boats with painted eyes, a lantern on the bow after dark
        for (const b of boats) {
          const x = Math.round((((b.x + t * b.v) % (W + 40)) + W + 40) % (W + 40) - 20)
          const y = b.y + Math.round(Math.sin(t * 1.4 + b.x) * 0.5)
          const right = b.v > 0
          gg.fillStyle = mix(water, '#000000', 0.35)
          gg.fillRect(x + 1, y + 2, 16, 1)
          gg.fillStyle = T('#3a2418')
          gg.fillRect(x, y, 16, 2)
          gg.fillRect(right ? x + 16 : x - 1, y - 1, 1, 2)
          gg.fillRect(right ? x - 1 : x + 16, y - 1, 1, 1)
          gg.fillStyle = T('#2a6a5a')
          gg.fillRect(x + 1, y, 14, 1) // a painted stripe
          gg.fillStyle = '#f4f4f4'
          gg.fillRect(right ? x + 13 : x + 2, y, 1, 1) // the eye
          gg.fillStyle = T('#2a2a34')
          gg.fillRect(x + 7, y - 3, 1, 3)
          gg.fillStyle = T('#e8d8a0')
          gg.fillRect(x + 6, y - 4, 3, 1)
          if (dark) drawLantern(gg, { x: right ? x + 14 : x + 1, y: y - 5, c: '#e8302a', ph: b.x, big: false }, t)
        }
        // strollers on the walk
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10)
          if (x < bridge.x1 - 2) continue
          person(gg, x, m.y, { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark, hat: m.hat })
        }
        // all the lanterns: the eaves', the bridge's, and the string across the top
        for (const l of lanterns) drawLantern(gg, l, t)
        gg.fillStyle = T('#2a2a2a')
        for (let x = 0; x < W; x++) gg.fillRect(x, Math.round(6 + Math.sin((Math.PI * x) / W) * 16 + (x / W) * 4) - 2, 1, 1)
        for (const l of top) drawLantern(gg, l, t)
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: EDGE,
  starsTo: 50,
  cloudTo: 34,
  bolt: 70,
  body: (phase) => (phase === 'night' ? { x: 60, y: 30 } : phase === 'day' ? { x: 250, y: 34 } : phase === 'dawn' ? { x: 280, y: 56 } : { x: 40, y: 54 }),
  build,
}

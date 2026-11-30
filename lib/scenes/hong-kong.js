// Hong Kong: Victoria Harbour from the Tsim Sha Tsui promenade. Hong Kong Island across the water: Victoria Peak's
// green ridge behind, the dense skyline in front with its signatures: IFC's tall stepped crown, the Bank of China's
// faceted triangles crossed with white diagonals, Central Plaza's pyramid top and mast; a Star Ferry and a junk with
// red sails crossing the harbour; the railing, lamps and strollers in front. After dark the towers' crowns glow in
// colour, the Peak twinkles, and every few minutes the Symphony of Lights sweeps beams over the harbour.
import { H, W, mix, ridge, rng, tint } from '../pixel-scene.js'
import { beacons, beam, glints, glow, junk, layer, mist, onEvery, person, reflection, ripple, tower, windowsGlow, COATS } from '../pixel-kit.js'

const HORIZON = 92
const SHORE = 124 // the island's waterfront
const PROM = 168 // the promenade's railing
const IFC = { x: 72, w: 14, top: 14 }
const BOC = { x: 150, w: 16, top: 24 }
const CP = { x: 222, w: 12, top: 30 }

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1819729) // Hong Kong's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#2a5070')
  const windows = []
  const lightsC = layer()
  const lights = lightsC.getContext('2d')

  // ---- Victoria Peak: a steep green ridge, houses scattered on its flank
  const back = layer()
  const g = back.getContext('2d')
  const peak = ridge(41, W, 0, 10).map((n, x) => Math.round(36 + Math.pow(Math.abs(x - 200) / 160, 1.4) * 60 + n))
  const green = T('#2f5a3a')
  for (let x = 0; x < W; x++) {
    g.fillStyle = green
    g.fillRect(x, peak[x], 1, SHORE - peak[x])
    g.fillStyle = mix(green, '#ffffff', 0.08)
    g.fillRect(x, peak[x], 1, 2)
  }
  const peakLights = []
  for (let k = 0; k < 80; k++) {
    const x = Math.floor(r() * W), y = peak[x] + 4 + Math.floor(r() * (SHORE - peak[x] - 20))
    g.fillStyle = mix(green, '#ffffff', 0.2)
    g.fillRect(x, y, 2, 1)
    peakLights.push({ x, y, seed: r() * 100, warm: r() })
  }
  g.fillStyle = T('#c8c8c0')
  g.fillRect(196, peak[196] - 3, 8, 3) // the Peak Tower on the summit

  // ---- the skyline: a dense wall of towers, then the signatures
  const city = layer()
  const cg = city.getContext('2d')
  const glass = ['#7a8aa0', '#a0a8b8', '#5a6a88', '#c0c4cc', '#8a9aa8', '#6a7a98', '#b8b0a8']
  for (let x = -2; x < W; ) {
    const w = 6 + Math.floor(r() * 9), h = 20 + r() * 44
    tower(cg, x, w, Math.round(SHORE - h), SHORE, T(glass[Math.floor(r() * glass.length)]), r, windows, dark ? lights : null)
    x += w
  }
  // IFC: a tall shaft with setbacks near the top and fins rising from the corners
  const ifcC = T('#a8b8c8')
  tower(cg, IFC.x, IFC.w, IFC.top + 18, SHORE, ifcC, r, windows, dark ? lights : null)
  for (const [k, top] of [
    [1, IFC.top + 12],
    [2, IFC.top + 7],
    [3, IFC.top + 3],
  ]) {
    cg.fillStyle = mix(ifcC, '#ffffff', 0.1 * k)
    cg.fillRect(IFC.x + k * 2, top, IFC.w - k * 4, 6)
  }
  cg.fillStyle = mix(ifcC, '#ffffff', 0.3)
  cg.fillRect(IFC.x, IFC.top + 10, 1, 8), cg.fillRect(IFC.x + IFC.w - 1, IFC.top + 10, 1, 8)
  cg.fillRect(IFC.x + 3, IFC.top, 1, 6), cg.fillRect(IFC.x + IFC.w - 4, IFC.top, 1, 6)
  // the Bank of China: glass in triangles, white diagonal bracing, a slanted top with two masts
  const bocC = T('#6a8aa8'), bocLit = T('#9ab8d0')
  for (let y = BOC.top; y < SHORE; y++) {
    const slant = Math.max(0, Math.round((BOC.top + 10 - y) * 1.2)) // the top is cut on a slant
    for (let x = BOC.x + slant; x < BOC.x + BOC.w; x++) {
      const lx = x - BOC.x, ly = (y - BOC.top) % 16
      const diag = lx === ly || lx === 15 - ly
      const edge = lx === 0 || lx === BOC.w - 1 || ly === 0
      cg.fillStyle = diag || edge ? T('#e8eef4') : lx < BOC.w / 2 ? bocLit : bocC
      cg.fillRect(x, y, 1, 1)
    }
  }
  cg.fillStyle = T('#d0d8e0')
  cg.fillRect(BOC.x + 12, BOC.top - 10, 1, 10)
  cg.fillRect(BOC.x + 15, BOC.top - 7, 1, 7)
  // Central Plaza: a slim tower, its pyramid top and a mast
  const cpC = T('#c8b890')
  tower(cg, CP.x, CP.w, CP.top + 6, SHORE, cpC, r, windows, dark ? lights : null)
  for (let k = 0; k < 6; k++) (cg.fillStyle = mix(cpC, '#ffffff', 0.15)), cg.fillRect(CP.x + k, CP.top + 6 - k, CP.w - k * 2, 1)
  cg.fillStyle = mix(cpC, '#ffffff', 0.25)
  cg.fillRect(CP.x + 6, CP.top - 8, 1, 8)
  // the waterfront: the convention centre's wing roof, a low strip
  cg.fillStyle = T('#d8d8d0')
  for (let x = 250; x < 300; x++) cg.fillRect(x, SHORE - 6 + Math.round(Math.sin(((x - 250) / 50) * Math.PI) * -3), 1, 6)
  cg.fillStyle = T('#5a5a60')
  cg.fillRect(0, SHORE - 1, W, 1)
  // crowns that glow in colour after dark
  const crowns = [
    { x: IFC.x + 2, y: IFC.top + 3, w: IFC.w - 4 },
    { x: CP.x + 1, y: CP.top + 5, w: CP.w - 2 },
    { x: 108, y: SHORE - 58, w: 10 },
    { x: 186, y: SHORE - 50, w: 8 },
    { x: 270, y: SHORE - 46, w: 9 },
  ]

  // ---- the promenade: railing, lamps
  const prom = layer()
  const pg = prom.getContext('2d')
  pg.fillStyle = T('#8a8a88')
  pg.fillRect(0, PROM + 2, W, H - PROM - 2)
  pg.fillStyle = T('#a8a8a4')
  for (let x = 0; x < W; x += 6) pg.fillRect(x, PROM + 4, 5, 1)
  pg.fillStyle = T('#3a3a40')
  pg.fillRect(0, PROM - 3, W, 1)
  pg.fillRect(0, PROM, W, 1)
  for (let x = 0; x < W; x += 4) pg.fillRect(x, PROM - 3, 1, 5)
  const lamps = []
  for (let x = 30; x < W; x += 60) {
    pg.fillStyle = T('#2a2a30')
    pg.fillRect(x, PROM - 16, 1, 16)
    lamps.push({ x, y: PROM - 17 })
  }

  const refl = reflection(dark ? [back, city, lightsC] : [back, city], SHORE, water, { k: dark ? 0.35 : 0.45, fade: 0.35 })
  const harbour = layer()
  const hg = harbour.getContext('2d')
  hg.fillStyle = water
  hg.fillRect(0, SHORE, W, PROM - SHORE + 2)

  const ferries = [
    { x: 40, y: 146, v: 3.2 },
    { x: 260, y: 136, v: -2.4 },
  ]
  const junkB = { x: 160, y: 160, v: 1.6 }
  const people = Array.from({ length: wet ? 5 : 10 }, () => ({ x: r() * W, y: PROM + 6 + Math.floor(r() * (H - PROM - 8)), v: (r() < 0.5 ? -1 : 1) * (2 + r() * 3), coat: COATS[Math.floor(r() * COATS.length)], brolly: COATS[Math.floor(r() * COATS.length)], ph: r() * 6 }))
  const amp = 0.8 + (wet ? 0.8 : 0) + gl
  const beaconAt = [
    { x: BOC.x + 12, y: BOC.top - 11 },
    { x: CP.x + 6, y: CP.top - 9 },
    { x: IFC.x + 3, y: IFC.top - 1 },
  ]

  return {
    layers: [
      back,
      (gg, t) => dark && windowsGlow(gg, t, peakLights),
      (gg, t) => mist(gg, t, [[60, 6, 1.2], [80, 5, -0.8]], p.fog, look.fog * 0.2),
      city,
      (gg, t) => {
        if (!dark) return
        windowsGlow(gg, t, windows)
        for (const [i, c] of crowns.entries()) {
          gg.fillStyle = `hsl(${(t * 12 + i * 72) % 360}, 85%, 62%)`
          gg.globalAlpha = 0.8
          gg.fillRect(c.x, c.y, c.w, 2)
          gg.globalAlpha = 1
        }
        // the Bank of China's diagonals outlined in white light
        gg.globalAlpha = 0.5
        gg.fillStyle = '#ffffff'
        for (let y = BOC.top + 10; y < SHORE; y++) {
          const ly = (y - BOC.top) % 16
          gg.fillRect(BOC.x + ly, y, 1, 1)
          gg.fillRect(BOC.x + 15 - ly, y, 1, 1)
        }
        gg.globalAlpha = 1
        // the Symphony of Lights: a minute in every four, beams from the rooftops sweeping over the harbour
        if (onEvery(t, 240, 60)) {
          for (const [i, [x, y]] of [
            [IFC.x + 7, IFC.top],
            [BOC.x + 12, BOC.top - 10],
            [CP.x + 6, CP.top - 8],
            [108, SHORE - 58],
            [270, SHORE - 46],
          ].entries()) {
            beam(gg, x, y, -Math.PI / 2 + Math.sin(t * 0.9 + i * 1.3) * 1.2, 110, ['#5ab8ff', '#5aff8a', '#ff5ad0', '#ffe05a', '#ffffff'][i], 0.25)
          }
        }
      },
      (gg, t) => beacons(gg, t, beaconAt, dark),
      harbour,
      (gg, t) => ripple(gg, refl, SHORE, t, amp, PROM + 2),
      (gg, t) => {
        glints(gg, t, { x0: body.x - 12, x1: body.x + 12, y0: SHORE + 3, y1: PROM, color: body.c, n: 20, seed: 3, a: (dark ? 0.4 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: SHORE + 3, y1: PROM, color: dark ? '#ffd27a' : '#e8f4ff', n: 40, seed: 17, a: 0.26 })
      },
      (gg, t) => {
        // Star Ferries: green below, white above, two open decks, a funnel
        for (const f of ferries) {
          const x = Math.round((((f.x + t * f.v) % (W + 60)) + W + 60) % (W + 60) - 30)
          const y = f.y + Math.round(Math.sin(t * 1.2 + f.x) * 0.5)
          gg.fillStyle = mix(water, '#000000', 0.35)
          gg.fillRect(x + 1, y + 3, 26, 1)
          gg.fillStyle = T('#2a7a4a')
          gg.fillRect(x, y, 26, 3)
          gg.fillStyle = T('#f0f0ea')
          gg.fillRect(x + 2, y - 3, 22, 3)
          gg.fillRect(x + 5, y - 5, 16, 2)
          gg.fillStyle = dark ? '#ffe2a0' : T('#3a4a5a')
          for (let k = x + 3; k < x + 23; k += 2) gg.fillRect(k, y - 2, 1, 1)
          gg.fillStyle = T('#2a7a4a')
          gg.fillRect(x + 12, y - 7, 2, 2)
          if (dark) glow(gg, x + 13, y - 2, 8, '#ffe2a0', 0.12)
        }
        // the red-sailed junk
        const jx = Math.round((((junkB.x + t * junkB.v) % (W + 40)) + W + 40) % (W + 40) - 30)
        const jo = { hull: T('#3a2418'), sail: T('#c8302a', 0.8), cabin: T('#5a3a2a'), dark, t }
        junk(gg, jx, junkB.y + 1, { ...jo, flip: true, a: 0.3 })
        junk(gg, jx, junkB.y, jo)
      },
      prom,
      (gg, t) => {
        for (const l of lamps) {
          if (dark) glow(gg, l.x, l.y, 4, '#ffe2a0', 0.3)
          gg.fillStyle = dark ? '#fff0c0' : T('#e8e8e0')
          gg.fillRect(l.x - 1, l.y, 3, 2)
        }
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10)
          person(gg, x, m.y, { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark })
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: SHORE,
  starsTo: 40,
  cloudTo: 30,
  bolt: 60,
  body: (phase) => (phase === 'night' ? { x: 290, y: 16 } : phase === 'day' ? { x: 290, y: 14 } : phase === 'dawn' ? { x: 300, y: 50 } : { x: 30, y: 50 }),
  build,
}

// Tokyo: Mount Fuji far off over the city, Tokyo Tower's orange-and-white lattice rising from the skyline, the Skytree
// thin and tall on the left; in front an elevated railway where trains slide past, and under it a narrow street of
// izakaya lanterns, glowing vending machines and vertical shop signs, people under umbrellas; a cherry tree in the
// corner shedding petals. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { beacons, crown, glow, layer, mist, person, tower, windowsGlow, COATS } from '../pixel-kit.js'

const HORIZON = 100
const CITY = 124 // the skyline's foot
const RAIL = 140 // the viaduct's deck
const STREET = 150 // the shopfronts' upper edge
const TT = { x: 212, top: 20 } // Tokyo Tower
const ST = { x: 46, top: 6 } // the Skytree

function build({ p, phase, dark, look, wet }) {
  const r = rng(1850147) // Tokyo's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)

  // ---- Fuji: a wide cone, a snow cap with ragged edges, faded with distance
  const back = layer()
  const g = back.getContext('2d')
  const fx = 110, fBase = HORIZON + 4, fTop = 46
  const far = mix(T('#6a7aa0'), p.skyBottom, 0.45), snow = mix(T('#f4f6ff'), p.skyBottom, 0.3)
  for (let y = fTop; y < fBase; y++) {
    const t = (y - fTop) / (fBase - fTop)
    const hw = 8 + t * 92 + t * t * 20
    for (let x = Math.round(fx - hw); x <= Math.round(fx + hw); x++) {
      const capY = fTop + 14 + Math.sin(x * 0.9) * 2 + Math.sin(x * 0.37) * 3
      g.fillStyle = y < capY ? (x > fx + 2 ? mix(snow, far, 0.25) : snow) : x > fx ? mix(far, '#000000', 0.08) : far
      g.fillRect(x, y, 1, 1)
    }
  }
  g.fillStyle = mix(T('#4a5a7a'), p.skyBottom, 0.35)
  for (let x = 0; x < W; x++) g.fillRect(x, HORIZON + 2 + Math.round(Math.sin(x * 0.05) * 2), 1, 10) // low hills

  // ---- the skyline
  const city = layer()
  const cg = city.getContext('2d')
  const windows = []
  const greys = ['#9aa0b0', '#b8b8c0', '#8890a8', '#c8c0b8', '#a8b0b8', '#787890']
  for (let x = 0; x < W; ) {
    const w = 7 + Math.floor(r() * 11)
    const nearTower = Math.abs(x + w / 2 - TT.x) < 16
    const h = (nearTower ? 8 : 12) + r() * (nearTower ? 10 : 34)
    const c = tower(cg, x, w, Math.round(CITY - h), RAIL, T(greys[Math.floor(r() * greys.length)]), r, windows, null)
    if (r() < 0.25) (cg.fillStyle = mix(c, '#000000', 0.3)), cg.fillRect(x + 2, Math.round(CITY - h) - 2, 3, 2) // a rooftop unit
    x += w + (r() < 0.3 ? 1 : 0)
  }

  // low buildings packed in front, up to the viaduct
  for (let x = -2; x < W; ) {
    const w = 6 + Math.floor(r() * 8), top = CITY + 2 + Math.floor(r() * 8)
    tower(cg, x, w, top, RAIL, T(greys[Math.floor(r() * greys.length)], 1), r, windows, null, { chance: 0.3 })
    x += w
  }

  // ---- the Skytree: a slim tapering shaft, two ring decks, the antenna
  const towers = layer()
  const tg = towers.getContext('2d')
  const stc = T('#d8e4f0')
  for (let y = ST.top + 12; y <= RAIL; y++) {
    const t = (y - ST.top) / (RAIL - ST.top)
    const hw = 0.6 + t * t * 4
    tg.fillStyle = stc
    tg.fillRect(Math.round(ST.x - hw), y, Math.round(hw * 2) + 1, 1)
    if (y % 3 === 0) (tg.fillStyle = mix(stc, '#5a6a80', 0.4)), tg.fillRect(Math.round(ST.x - hw), y, Math.round(hw * 2) + 1, 1)
  }
  tg.fillStyle = mix(stc, '#ffffff', 0.2)
  tg.fillRect(ST.x - 3, 52, 7, 3)
  tg.fillRect(ST.x - 2, 34, 5, 2)
  tg.fillStyle = stc
  tg.fillRect(ST.x, ST.top, 1, 12)

  // ---- Tokyo Tower: four splayed legs braced with crosses, bands of orange and white, two decks
  const orange = T('#f05a1a', 0.85), white = T('#f4f0ea', 0.85)
  const ttBase = RAIL
  const hwAt = (y) => {
    const t = (y - TT.top) / (ttBase - TT.top)
    return 0.8 + Math.pow(t, 2.2) * 22
  }
  const band = (y) => (Math.floor(((y - TT.top) / (ttBase - TT.top)) * 11) % 2 ? white : orange)
  for (let y = TT.top + 6; y <= ttBase; y++) {
    const hw = hwAt(y)
    tg.fillStyle = band(y)
    tg.fillRect(Math.round(TT.x - hw), y, 2, 1)
    tg.fillRect(Math.round(TT.x + hw) - 1, y, 2, 1)
    if (hw > 4) tg.fillRect(Math.round(TT.x - hw * 0.35), y, 1, 1), tg.fillRect(Math.round(TT.x + hw * 0.35), y, 1, 1)
    // the cross-bracing: an X in each panel
    const panel = 7
    const k = (y - TT.top) % panel
    for (const s of [-1, 1]) {
      const fx2 = TT.x + s * hw * (1 - (2 * k) / panel)
      if (y < 106 || Math.abs(fx2 - TT.x) > hw * 0.5) tg.fillRect(Math.round(fx2), y, 1, 1)
    }
  }
  // the arch between the legs at the foot stays open
  tg.fillStyle = T('#3a3a48')
  tg.fillRect(TT.x - 10, 72, 21, 4) // the main deck
  tg.fillStyle = white
  tg.fillRect(TT.x - 10, 71, 21, 1)
  tg.fillStyle = T('#3a3a48')
  tg.fillRect(TT.x - 4, 46, 9, 3) // the top deck
  tg.fillStyle = orange
  tg.fillRect(TT.x, TT.top, 1, 6)
  const deckWin = []
  for (let x = TT.x - 9; x <= TT.x + 9; x += 2) deckWin.push({ x, y: 73, seed: x, warm: 0.8, color: '#fff2c0' })
  for (let x = TT.x - 3; x <= TT.x + 3; x += 2) deckWin.push({ x, y: 47, seed: x, warm: 0.8, color: '#fff2c0' })

  // ---- the viaduct: a concrete deck on arches, rails on top
  const rail = layer()
  const rg = rail.getContext('2d')
  const conc = T('#8a8a8a')
  rg.fillStyle = conc
  rg.fillRect(0, RAIL, W, 4)
  rg.fillStyle = mix(conc, '#000000', 0.3)
  rg.fillRect(0, RAIL + 4, W, 1)
  rg.fillStyle = mix(conc, '#ffffff', 0.2)
  rg.fillRect(0, RAIL, W, 1)
  rg.fillStyle = T('#3a3a40')
  rg.fillRect(0, RAIL - 1, W, 1)
  for (let x = 0; x < W; x += 3) rg.fillRect(x, RAIL - 2, 1, 1) // the catenary's posts would be busy; just sleepers
  rg.fillStyle = T('#2a2a34') // the shadow under the viaduct, the buildings behind it
  rg.fillRect(0, RAIL + 5, W, STREET - RAIL - 5)
  for (let x = 8; x < W; x += 40) {
    rg.fillStyle = conc
    rg.fillRect(x, RAIL + 4, 4, STREET - RAIL - 4)
    rg.fillStyle = mix(conc, '#000000', 0.25)
    rg.fillRect(x + 3, RAIL + 4, 1, STREET - RAIL - 4)
  }

  // ---- the street: low shopfronts, red lanterns, vending machines, vertical signs
  const street = layer()
  const sg = street.getContext('2d')
  const signs = [] // { x, y, h, c }
  const lanterns = []
  const vend = []
  for (let x = 0; x < W; ) {
    const w = 16 + Math.floor(r() * 14)
    const c = T(['#6a5a4a', '#5a5a64', '#7a6a5a', '#4a4a54'][Math.floor(r() * 4)])
    sg.fillStyle = c
    sg.fillRect(x, STREET, w, H - STREET)
    sg.fillStyle = mix(c, '#000000', 0.35)
    sg.fillRect(x, STREET, w, 2) // the awning
    sg.fillRect(x + w - 1, STREET, 1, H - STREET)
    // a noren curtain over the door, a window
    const door = x + 3 + Math.floor(r() * (w - 10))
    sg.fillStyle = T(['#2a3a6a', '#6a1a1a', '#1a1a1a'][Math.floor(r() * 3)])
    sg.fillRect(door, STREET + 6, 6, 4)
    sg.fillStyle = mix(c, '#000000', 0.55)
    sg.fillRect(door, STREET + 10, 6, H - STREET - 10)
    for (let k = 0; k < 6; k += 2) (sg.fillStyle = mix(c, '#000000', 0.2)), sg.fillRect(door + k, STREET + 8, 1, 2)
    if (r() < 0.6) lanterns.push({ x: x + 2, y: STREET + 4 }, { x: x + w - 4, y: STREET + 4 })
    if (r() < 0.35) vend.push({ x: x + w - 8, y: H - 14, c: r() < 0.5 ? '#e8e8f0' : '#e04040' })
    if (r() < 0.7) signs.push({ x: x + (r() < 0.5 ? 1 : w - 5), y: STREET + 3, h: 10 + Math.floor(r() * 10), c: ['#ff3a6a', '#3af0ff', '#ffe03a', '#7aff5a', '#ff8a2a', '#c060ff'][Math.floor(r() * 6)] })
    x += w
  }
  sg.fillStyle = T('#3a3a42')
  sg.fillRect(0, H - 4, W, 4) // the road's edge

  // ---- the cherry tree at the right
  const tree = layer()
  const trg = tree.getContext('2d')
  trg.fillStyle = T('#3a2420')
  for (let y = H; y > 96; y--) trg.fillRect(Math.round(298 + (H - y) * 0.08 + Math.sin(y / 9) * 2), y, y > 150 ? 4 : 3, 1)
  for (const [x0, y0, x1, y1] of [
    [304, 120, 272, 100],
    [304, 110, 320, 92],
    [302, 130, 280, 124],
  ]) {
    for (let k = 0; k <= 30; k++) trg.fillRect(Math.round(x0 + ((x1 - x0) * k) / 30), Math.round(y0 + ((y1 - y0) * k) / 30), 2, 1)
  }
  const blossom = T('#f4a8c4', 0.8)
  for (let k = 0; k < 12; k++) crown(trg, 268 + r() * 56, 92 + r() * 34, 5 + Math.floor(r() * 3), mix(blossom, k % 3 ? '#ffffff' : '#e06a9a', 0.2), dark, r)
  const petals = Array.from({ length: wet || look.snow ? 0 : 22 }, () => ({ x: 250 + r() * 90, y: r() * H, v: 8 + r() * 8, ph: r() * 6 }))

  const trains = [
    { x: 0, v: 46, cars: 6, stripe: '#7ac040' },
    { x: 200, v: -38, cars: 5, stripe: '#f0a030' },
  ]
  const beaconAt = [
    { x: ST.x, y: ST.top - 1 },
    { x: TT.x, y: TT.top - 1 },
  ]
  const people = Array.from({ length: wet ? 6 : 10 }, () => ({ x: r() * W, v: (r() < 0.5 ? -1 : 1) * (3 + r() * 3), coat: COATS[Math.floor(r() * COATS.length)], brolly: r() < 0.6 ? '#e8eef4' : COATS[Math.floor(r() * COATS.length)], ph: r() * 6 }))

  return {
    layers: [
      back,
      (gg, t) => mist(gg, t, [[HORIZON - 6, 6, 1]], p.fog, look.fog * 0.2),
      city,
      (gg, t) => dark && windowsGlow(gg, t, windows),
      towers,
      (gg, t) => {
        if (!dark) return
        // Tokyo Tower's Landmark Light: the whole lattice washed in warm orange; the Skytree pale blue (Iki)
        for (let y = TT.top + 6; y <= RAIL; y += 2) {
          const hw = hwAt(y)
          gg.globalAlpha = 0.5
          gg.fillStyle = '#ffb04a'
          gg.fillRect(Math.round(TT.x - hw), y, 2, 1)
          gg.fillRect(Math.round(TT.x + hw) - 1, y, 2, 1)
        }
        gg.globalAlpha = 1
        glow(gg, TT.x, 70, 18, '#ff9a3a', 0.1)
        glow(gg, ST.x, 52, 8, '#9ad8ff', 0.12)
        windowsGlow(gg, t, deckWin)
      },
      (gg, t) => beacons(gg, t, beaconAt, dark),
      rail,
      (gg, t) => {
        // trains: silver cars with a coloured stripe, windows lit after dark
        for (const tr of trains) {
          const len = tr.cars * 15
          const x0 = ((((tr.x + t * tr.v) % (W + len + 200)) + W + len + 200) % (W + len + 200)) - len - 100
          for (let c = 0; c < tr.cars; c++) {
            const x = Math.round(x0 + c * 15)
            if (x > W || x + 14 < 0) continue
            gg.fillStyle = T('#c8ccd0', 0.8)
            gg.fillRect(x, RAIL - 8, 14, 7)
            gg.fillStyle = T(tr.stripe, 0.7)
            gg.fillRect(x, RAIL - 3, 14, 1)
            for (let k = 1; k < 13; k += 3) {
              gg.fillStyle = dark ? '#fff4d0' : T('#3a4a5a')
              gg.fillRect(x + k, RAIL - 7, 2, 2)
            }
            gg.fillStyle = T('#2a2a30')
            gg.fillRect(x + 14, RAIL - 7, 1, 6)
          }
        }
      },
      street,
      (gg, t) => {
        // vertical signs: neon after dark, flickering now and then
        for (const [i, s] of signs.entries()) {
          const on = !dark || Math.sin(t * 7 + i * 3) > -0.95
          gg.fillStyle = dark ? (on ? s.c : mix(s.c, '#000000', 0.6)) : T(mix(s.c, '#ffffff', 0.3))
          gg.fillRect(s.x, s.y, 3, s.h)
          gg.fillStyle = dark ? '#ffffff' : T('#2a2a30')
          for (let k = 2; k < s.h - 1; k += 3) gg.fillRect(s.x + 1, s.y + k, 1, 2) // the characters
          if (dark && on) glow(gg, s.x + 1, s.y + s.h / 2, 4, s.c, 0.15)
        }
        for (const l of lanterns) {
          if (dark) glow(gg, l.x + 1, l.y + 2, 4, '#ff5a3a', 0.3)
          gg.fillStyle = dark ? '#ff7a4a' : T('#d83a2a')
          gg.fillRect(l.x, l.y, 3, 4)
          gg.fillStyle = T('#1a1a1a')
          gg.fillRect(l.x, l.y - 1, 3, 1), gg.fillRect(l.x, l.y + 4, 3, 1)
        }
        for (const v of vend) {
          gg.fillStyle = dark ? v.c : T(v.c)
          gg.fillRect(v.x, v.y, 6, 10)
          gg.fillStyle = dark ? '#ffffff' : T('#9ad0f0')
          gg.fillRect(v.x + 1, v.y + 1, 4, 4)
          if (dark) glow(gg, v.x + 3, v.y + 5, 6, '#e8f0ff', 0.12)
        }
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10)
          person(gg, x, H - 5, { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark })
        }
      },
      tree,
      (gg, t) => {
        gg.fillStyle = T('#ffc8dc', 0.6)
        for (const pt of petals) {
          const y = (pt.y + t * pt.v) % H
          const x = pt.x - ((t * 9 + Math.sin(t + pt.ph) * 6) % 120)
          gg.fillRect(Math.round(x), Math.round(y), Math.sin(t * 4 + pt.ph) > 0 ? 2 : 1, 1)
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: CITY,
  starsTo: 44,
  cloudTo: 36,
  bolt: 80,
  body: (phase) => (phase === 'night' ? { x: 270, y: 16 } : phase === 'day' ? { x: 270, y: 16 } : phase === 'dawn' ? { x: 290, y: 76 } : { x: 160, y: 72 }),
  build,
}

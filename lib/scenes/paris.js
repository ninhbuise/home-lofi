// Paris: the Eiffel Tower over the rooftops of the Left Bank: Haussmann buildings of pale stone with wrought-iron
// balconies, grey zinc mansards, dormers and chimney pots, plane trees along the quay; the Seine in front with a
// bateau-mouche and a barge. After dark the tower glows gold, sparkles for a while now and then, and its searchlight
// sweeps the sky. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { beacons, beam, crown, glints, glow, layer, mist, onEvery, reflection, ripple, windowsGlow } from '../pixel-kit.js'

const HORIZON = 104
const QUAY = 134 // the far bank's buildings stand on this line
const WATER = 142 // the quay wall's foot: the river below
const ET = { x: 196, top: 4, feet: 144 } // the Eiffel Tower

// the tower's half-width at height y: the famous curve, slim above, flaring to the four feet
const hwAt = (y) => {
  const t = (y - ET.top) / (ET.feet - ET.top)
  return 0.8 + 3 * t + 40 * Math.pow(t, 4.2)
}
const P1 = 96, P2 = 68, P3 = 30 // the three platforms

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(2988507) // Paris's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#4a6a6a')

  // ---- far roofs in the haze
  const back = layer()
  const g = back.getContext('2d')
  g.fillStyle = mix(T('#9aa0b0'), p.skyBottom, 0.5)
  for (let x = 0; x < W; ) {
    const w = 8 + Math.floor(r() * 10), h = 6 + Math.floor(r() * 8)
    g.fillRect(x, HORIZON + 8 - h, w, h + 20)
    if (r() < 0.2) g.fillRect(x + 3, HORIZON + 8 - h - 6, 2, 6) // a spire or a dome lantern
    x += w
  }
  // the Invalides' gilded dome far left
  g.fillStyle = mix(T('#c8a040'), p.skyBottom, 0.25)
  for (let dy = 0; dy < 8; dy++) g.fillRect(48 - Math.round(Math.sqrt(64 - (8 - dy) ** 2) * 0.9), HORIZON - 4 + dy, Math.round(Math.sqrt(64 - (8 - dy) ** 2) * 1.8) + 1, 1)
  g.fillRect(48, HORIZON - 9, 1, 5)

  // ---- the Eiffel Tower: a lattice (dithered iron with cross-girders), the open arch under the first platform
  const tw = layer()
  const tg = tw.getContext('2d')
  const iron = T('#7a5a42', 0.85), ironLit = T('#a07a58', 0.85)
  const pts = [] // lattice pixels, for the night sparkle
  for (let y = ET.top + 8; y <= ET.feet; y++) {
    const hw = hwAt(y)
    const legW = y > P1 ? Math.max(2, hw * 0.3) : hw
    for (let x = Math.round(ET.x - hw); x <= Math.round(ET.x + hw); x++) {
      const d = Math.abs(x - ET.x)
      const inLeg = d > hw - legW || y <= P1
      if (!inLeg) {
        // the great arch between the legs: open, but the arch's rim is iron
        const archY = P1 + 4 + Math.pow(1 - d / (hw - legW + 0.01), 0.5) * -4 + (1 - Math.pow(d / (hw - legW + 0.01), 2)) * 0
        if (Math.abs(y - (P1 + 2 + (d / Math.max(1, hw - legW)) ** 2 * 6)) > 0.6) continue
      }
      const edge = d > hw - 1
      const lattice = (x + y) % 3 === 0 || (x - y) % 3 === 0 || edge
      if (!lattice && hw > 2) continue
      tg.fillStyle = x < ET.x ? ironLit : iron
      tg.fillRect(x, y, 1, 1)
      if (r() < 0.25) pts.push({ x, y, ph: r() * 6 })
    }
  }
  // platforms: dark bands with a light rail; the top: the lantern and the antenna
  for (const [y, k] of [
    [P1, 1.15],
    [P2, 1.25],
    [P3, 1.6],
  ]) {
    const hw = Math.round(hwAt(y) * k)
    tg.fillStyle = mix(iron, '#000000', 0.25)
    tg.fillRect(ET.x - hw, y, hw * 2 + 1, y === P3 ? 2 : 3)
    tg.fillStyle = ironLit
    tg.fillRect(ET.x - hw, y - 1, hw * 2 + 1, 1)
  }
  tg.fillStyle = iron
  tg.fillRect(ET.x - 1, ET.top + 4, 3, 4)
  tg.fillRect(ET.x, ET.top - 2, 1, 6)

  // ---- the Haussmann buildings on the far bank, in front of the tower's feet
  const town = layer()
  const hg = town.getContext('2d')
  const windows = []
  const stone = ['#e8dcc4', '#efe4d0', '#e0d2b8', '#f0e8d8', '#d8ccb4']
  for (let x = -4; x < W; ) {
    const w = 18 + Math.floor(r() * 14), h = 14 + Math.floor(r() * 5)
    const top = QUAY - h
    const c = T(stone[Math.floor(r() * stone.length)])
    hg.fillStyle = c
    hg.fillRect(x, top, w, h)
    hg.fillStyle = mix(c, '#000000', 0.12)
    hg.fillRect(x + w - 1, top, 1, h)
    // tall windows in rows; iron balconies on the 2nd and the top floor
    for (let y = top + 2, floor = 0; y < QUAY - 3; y += 3, floor++) {
      for (let k = x + 2; k < x + w - 2; k += 3) {
        hg.fillStyle = mix(c, '#2a3040', 0.55)
        hg.fillRect(k, y, 1, 2)
        if (r() < 0.45) windows.push({ x: k, y, w: 1, h: 2, seed: r() * 100, warm: r() })
      }
      if (floor === 1 || y + 6 >= QUAY - 3) (hg.fillStyle = T('#2a2a2a')), hg.fillRect(x + 1, y + 2, w - 2, 1)
    }
    // ground floor: shopfronts with awnings
    hg.fillStyle = mix(c, '#3a3a3a', 0.4)
    hg.fillRect(x, QUAY - 3, w, 3)
    hg.fillStyle = T(['#a83a3a', '#2a5a3a', '#2a3a6a'][Math.floor(r() * 3)])
    hg.fillRect(x + 2, QUAY - 4, w - 4, 1)
    // the mansard: grey-blue zinc sloping back, dormers, chimneys with orange pots
    const zinc = T('#7a8494')
    for (let k = 0; k < 5; k++) {
      hg.fillStyle = k === 0 ? mix(zinc, '#000000', 0.2) : zinc
      hg.fillRect(x + k, top - 1 - k, w - k * 2, 1)
    }
    for (let k = x + 3; k < x + w - 4; k += 5) {
      hg.fillStyle = mix(c, '#ffffff', 0.1)
      hg.fillRect(k, top - 4, 2, 3)
      hg.fillStyle = mix(c, '#2a3040', 0.55)
      hg.fillRect(k, top - 3, 2, 2)
      if (r() < 0.35) windows.push({ x: k, y: top - 3, w: 2, h: 2, seed: r() * 100, warm: r() })
    }
    for (let k = 0; k < 2; k++) {
      const cx = x + 2 + Math.floor(r() * (w - 6))
      hg.fillStyle = mix(c, '#7a6a5a', 0.4)
      hg.fillRect(cx, top - 8, 3, 3)
      hg.fillStyle = T('#c8643c')
      hg.fillRect(cx, top - 9, 1, 1), hg.fillRect(cx + 2, top - 9, 1, 1)
    }
    x += w
  }
  // plane trees along the quay
  for (let x = 0; x < W; x += 12 + Math.floor(r() * 5)) {
    hg.fillStyle = T('#6a5a4a')
    hg.fillRect(x, QUAY - 6, 1, 6)
    crown(hg, x, QUAY - 9, 4, T('#4f7a3a'), dark, r)
  }
  // the quay wall: big stone blocks, the lamps along the top
  hg.fillStyle = T('#b8ac94')
  hg.fillRect(0, QUAY, W, WATER - QUAY)
  hg.fillStyle = T('#988c76')
  for (let x = 0; x < W; x += 6) hg.fillRect(x, QUAY + 2 + ((x / 6) % 2) * 3, 1, 3)
  hg.fillRect(0, QUAY + 4, W, 1)
  hg.fillStyle = T('#d0c4ac')
  hg.fillRect(0, QUAY, W, 1)
  const lamps = []
  for (let x = 20; x < W; x += 34) {
    hg.fillStyle = T('#2a3a2a')
    hg.fillRect(x, QUAY - 7, 1, 7)
    lamps.push({ x, y: QUAY - 8 })
  }

  const refl = reflection([back, tw, town], WATER, water, { k: dark ? 0.35 : 0.45, fade: 0.35 })
  const river = layer()
  const rv = river.getContext('2d')
  rv.fillStyle = water
  rv.fillRect(0, WATER, W, H - WATER)

  const boats = [
    { x: 30, y: 158, v: 3, len: 44, kind: 'mouche' },
    { x: 260, y: 170, v: -1.8, len: 40, kind: 'barge' },
  ]
  const amp = 0.6 + (wet ? 0.8 : 0) + gl

  return {
    layers: [
      back,
      (gg, t) => mist(gg, t, [[HORIZON, 6, 1]], p.fog, look.fog * 0.18),
      (gg, t) => {
        // the searchlight: two beams turning, brighter swinging toward us
        if (!dark) return
        for (const off of [0, Math.PI]) {
          const a = t * 0.5 + off
          const toward = Math.sin(a)
          const ang = Math.atan2(-0.08 - toward * 0.05, Math.cos(a))
          beam(gg, ET.x, ET.top + 6, ang, 150 * Math.abs(Math.cos(a)) + 20, '#fff2c8', 0.12 + Math.max(0, toward) * 0.12, 2)
        }
      },
      tw,
      (gg, t) => {
        if (!dark) return
        // gold light over the whole lattice, and the sparkle: ten seconds of flickering white, every minute
        gg.globalAlpha = 0.55
        gg.fillStyle = '#ffb848'
        for (const q of pts) gg.fillRect(q.x, q.y, 1, 1)
        gg.globalAlpha = 1
        glow(gg, ET.x, 96, 20, '#ffaa40', 0.08)
        if (onEvery(t, 60, 10)) {
          gg.fillStyle = '#ffffff'
          for (const q of pts) if (Math.sin(t * 23 + q.ph * 17) > 0.86) gg.fillRect(q.x, q.y, 1, 1)
        }
      },
      (gg, t) => beacons(gg, t, [{ x: ET.x, y: ET.top - 3 }], dark),
      town,
      (gg, t) => dark && windowsGlow(gg, t, windows),
      river,
      (gg, t) => ripple(gg, refl, WATER, t, amp),
      (gg, t) => {
        glints(gg, t, { x0: body.x - 12, x1: body.x + 12, y0: WATER + 3, y1: H, color: body.c, n: 20, seed: 3, a: (dark ? 0.4 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: WATER + 3, y1: H, color: dark ? '#ffd27a' : '#f0fff8', n: 30, seed: 11, a: 0.24 })
        if (dark) for (const l of lamps) glints(gg, t, { x0: l.x - 2, x1: l.x + 3, y0: WATER + 2, y1: WATER + 20, color: '#ffd27a', n: 4, seed: l.x, a: 0.35 })
      },
      (gg, t) => {
        for (const l of lamps) {
          if (dark) glow(gg, l.x, l.y, 3, '#ffd890', 0.3)
          gg.fillStyle = dark ? '#fff0c0' : T('#d8d8c8')
          gg.fillRect(l.x - 1, l.y, 3, 2)
        }
        // the bateau-mouche: a long low boat under a glass roof, people at the rail; a black barge with its cabin
        for (const b of boats) {
          const x = Math.round((((b.x + t * b.v) % (W + b.len * 2)) + W + b.len * 2) % (W + b.len * 2) - b.len)
          gg.fillStyle = mix(water, '#000000', 0.35)
          gg.fillRect(x + 1, b.y + 3, b.len, 2)
          if (b.kind === 'mouche') {
            gg.fillStyle = T('#e8e8e8')
            gg.fillRect(x, b.y, b.len, 3)
            gg.fillStyle = T('#2a3a5a')
            gg.fillRect(x, b.y + 2, b.len, 1)
            gg.fillStyle = dark ? '#ffe2a0' : T('#9ab8d0')
            gg.fillRect(x + 4, b.y - 3, b.len - 10, 3)
            gg.fillStyle = T('#d0d0d0')
            gg.fillRect(x + 3, b.y - 4, b.len - 8, 1)
            for (let k = x + 6; k < x + b.len - 8; k += 3) (gg.fillStyle = T(['#e05a5a', '#5a8ae0', '#f2c230', '#f4f4f4'][((k % 4) + 4) % 4])), gg.fillRect(k, b.y - 2, 1, 2)
            if (dark) glow(gg, x + b.len / 2, b.y - 1, 10, '#ffd890', 0.12)
          } else {
            gg.fillStyle = T('#1a1a20')
            gg.fillRect(x, b.y, b.len, 3)
            gg.fillStyle = T('#a83a2a')
            gg.fillRect(x, b.y, b.len, 1)
            gg.fillStyle = T('#e8e0d0')
            gg.fillRect(x + b.len - 10, b.y - 4, 8, 4)
            gg.fillStyle = dark ? '#ffd27a' : T('#3a4a5a')
            gg.fillRect(x + b.len - 9, b.y - 3, 2, 1), gg.fillRect(x + b.len - 5, b.y - 3, 2, 1)
            gg.fillStyle = T('#3a6a3a')
            gg.fillRect(x + 4, b.y - 1, 3, 1) // pot plants on deck
          }
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: WATER,
  starsTo: 60,
  cloudTo: 40,
  bolt: 100,
  body: (phase) => (phase === 'night' ? { x: 92, y: 20 } : phase === 'day' ? { x: 270, y: 18 } : phase === 'dawn' ? { x: 290, y: 90 } : { x: 120, y: 88 }),
  build,
}

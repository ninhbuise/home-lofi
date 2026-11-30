// Hạ Long Bay: limestone karsts rising from emerald water in layers that fade into the mist, the two Fighting Cock
// rocks (Hòn Gà Chọi) facing each other in the middle, junks with rust-red batwing sails drifting between them, a
// fisherman in his round basket boat, gulls by day; every rock and sail mirrored in the bay. An original drawing.
import { H, W, mix, ridge, rng, tint } from '../pixel-scene.js'
import { dither, ellipse, glints, glow, layer, mist, reflection, ripple } from '../pixel-kit.js'

const HORIZON = 84 // the sea's horizon

// One karst: a steep-sided tower with a rounded, lumpy top. Its top edge for each column, from a superellipse and a
// little noise; filled with grey limestone, streaked, green where plants cling (the top and ledges), dark and eaten
// away at the waterline.
function karst(g, { cx, w, h, base, seed, rock, plant, far = 0, lean = 0 }) {
  const noise = ridge(seed, w + 2, 0, Math.max(2, h * 0.18))
  const r = rng(seed)
  const tops = []
  for (let i = 0; i < w; i++) {
    const u = (i / (w - 1)) * 2 - 1
    const shape = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3)), 0.45)
    tops.push(Math.round(base - h * shape + noise[i] - lean * u * h * 0.15))
  }
  const dark = mix(rock, '#101818', 0.45), lit = mix(rock, '#ffffff', 0.12)
  for (let i = 0; i < w; i++) {
    const x = Math.round(cx - w / 2 + i)
    const top = tops[i]
    const u = (i / (w - 1)) * 2 - 1
    for (let y = top; y < base; y++) {
      const d = y - top
      let c = u < -0.35 ? lit : u > 0.45 ? dark : rock // lit from the left
      if ((x * 7 + Math.floor(y / 3)) % 11 === 0) c = mix(c, '#202a2a', 0.3) // vertical streaks of rain-stain
      // plants cover most of it: a thick cap, then patches that thin out down the cliffs, bare rock in streaks
      const cover = d < 3 + (noise[i + 1] & 3) ? 1 : 0.85 - (d / h) * 0.75 - (Math.abs(u) > 0.7 ? 0.25 : 0)
      const patch = Math.sin(x * 0.7 + y * 0.35 + seed) + Math.sin(x * 0.23 - y * 0.6) * 0.8
      const green = cover >= 1 || (patch > 1.2 - cover * 2.2 && dither(x, y, 0.85))
      if (green) c = mix(plant, (x + y) % 3 ? '#000000' : '#ffffff', (x + y) % 3 ? 0.15 : 0.1)
      if (y >= base - 2) c = mix(rock, '#0a1010', 0.6) // the notch the sea has eaten
      if (far) c = mix(c, far.to, far.k)
      g.fillStyle = c
      g.fillRect(x, y, 1, 1)
    }
    if (r() < 0.04 && !far) (g.fillStyle = mix(plant, '#000000', 0.2)), g.fillRect(x, top - 1, 1, 1) // a shrub on the crest
  }
}

// a junk: a dark wooden hull with an upswept stern, a cabin, three batwing sails with battens
function junk(g, x, y, { hull, sail, cabin, dark, t, flip = false, a = 1 }) {
  const Y = (yy) => (flip ? 2 * y - yy : yy)
  g.globalAlpha = a
  g.fillStyle = hull
  for (let i = 0; i < 22; i++) {
    const rise = i < 3 ? 3 - i : i > 18 ? i - 18 : 0
    g.fillRect(x + i, Y(y - 1 - rise), 1, 2 + rise)
  }
  g.fillStyle = cabin
  g.fillRect(x + 6, Y(y - 4), 10, 3)
  if (dark && !flip) {
    g.fillStyle = '#ffd27a'
    for (let k = 7; k < 16; k += 2) g.fillRect(x + k, y - 3, 1, 1)
  }
  for (const [mx, mh, sw] of [
    [5, 14, 7],
    [11, 18, 9],
    [17, 12, 6],
  ]) {
    g.fillStyle = mix(hull, '#000000', 0.2)
    for (let k = 0; k < mh; k++) g.fillRect(x + mx, Y(y - 4 - k), 1, 1)
    // the sail: a batwing, wider at the top, curved, ribbed
    for (let k = 1; k < mh - 1; k++) {
      const t2 = k / mh
      const half = Math.round(sw * (0.4 + 0.6 * t2) * (1 - Math.pow(t2, 6) * 0.4))
      const curve = Math.round(Math.sin(t2 * Math.PI) * 1.5)
      g.fillStyle = k % 3 === 0 ? mix(sail, '#000000', 0.35) : k % 3 === 1 ? sail : mix(sail, '#ffffff', 0.08)
      g.fillRect(x + mx - half + curve + 1, Y(y - 4 - k), half, 1)
    }
  }
  g.globalAlpha = 1
}

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1580541) // Hạ Long's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#2f8a78')
  const rock = T('#8a8c80'), plant = T('#3f6a34')
  const haze = { to: mix(p.skyBottom, p.fog, 0.3), k: 0 }

  // three ranks of karsts: far (pale with distance), middle, and the near giants framing the bay
  const ranks = [
    { base: HORIZON, k: 0.62, items: [] },
    { base: HORIZON + 7, k: 0.35, items: [] },
    { base: HORIZON + 26, k: 0, items: [] },
  ]
  for (let x = -10; x < W + 10; ) {
    const w = 14 + Math.floor(r() * 24)
    ranks[0].items.push({ cx: x + w / 2, w, h: 10 + r() * 22 })
    x += w * (0.6 + r() * 0.5)
  }
  for (const [cx, w, h] of [
    [30, 34, 44],
    [92, 22, 30],
    [210, 26, 36],
    [262, 30, 28],
  ])
    ranks[1].items.push({ cx, w, h })
  ranks[2].items.push({ cx: 18, w: 54, h: 92, lean: -0.4 }, { cx: 300, w: 60, h: 84, lean: 0.5 })
  const layers = ranks.map((rank, ri) => {
    const c = layer()
    const g = c.getContext('2d')
    for (const it of rank.items) karst(g, { ...it, base: rank.base, seed: Math.floor(it.cx * 31 + ri * 997 + 7), rock, plant, far: rank.k ? { ...haze, k: rank.k } : 0 })
    return c
  })

  // the Fighting Cocks: two rocks on narrow necks, leaning in to face each other, on the middle rank
  {
    const g = layers[1].getContext('2d')
    const base = ranks[1].base
    const cock = (x0, dir, h) => {
      for (let y = 0; y < h; y++) {
        const t = y / h
        const neck = t < 0.35 ? 2 + t * 3 : 3 + Math.sin(((t - 0.35) / 0.65) * Math.PI) * 5
        const off = dir * Math.round(t * t * 4)
        for (let i = -Math.round(neck); i <= Math.round(neck); i++) {
          let c = i < -neck / 3 ? mix(rock, '#ffffff', 0.12) : i > neck / 3 ? mix(rock, '#101818', 0.4) : rock
          if (t > 0.8 || dither(i, y, 0.3)) c = mix(plant, '#000000', 0.1)
          if (y < 2) c = mix(rock, '#0a1010', 0.6)
          g.fillStyle = mix(c, haze.to, ranks[1].k)
          g.fillRect(x0 + off + i, base - 1 - y, 1, 1)
        }
      }
    }
    cock(146, 1, 26)
    cock(176, -1, 22)
  }

  const refls = ranks.map((rank, i) => reflection([layers[i]], rank.base, water, { k: 0.4 + ranks[i].k * 0.3, fade: 0.25 }))
  const sea = layer()
  const sg = sea.getContext('2d')
  sg.fillStyle = water
  sg.fillRect(0, HORIZON, W, H - HORIZON)
  sg.fillStyle = mix(water, p.skyBottom, 0.35) // the far water picks up the sky
  sg.fillRect(0, HORIZON, W, 6)

  const junks = [
    { x: 60, y: 124, v: 1.4, sail: '#b8502a' },
    { x: 220, y: 102, v: -0.9, sail: '#a04020' },
    { x: 130, y: 160, v: 1.0, sail: '#c86030' },
  ]
  const basket = { x: 240, y: 138 }
  const gulls = Array.from({ length: look.gloom > 0.3 || dark ? 0 : 5 }, () => ({ x: r() * W, y: 20 + r() * 40, v: 6 + r() * 6, ph: r() * 6 }))
  const amp = 0.6 + (wet ? 0.8 : 0) + gl

  return {
    layers: [
      sea,
      (g, t) => ripple(g, refls[0], ranks[0].base, t, amp, ranks[0].base + 30),
      layers[0],
      (g, t) => mist(g, t, [[HORIZON - 8, 5, 1], [HORIZON - 2, 3, -0.6]], p.fog, look.fog * 0.3),
      (g, t) => ripple(g, refls[1], ranks[1].base, t, amp, ranks[1].base + 46),
      layers[1],
      (g, t) => mist(g, t, [[HORIZON + 2, 5, -1.2]], p.fog, look.fog * 0.25),
      (g, t) => {
        glints(g, t, { x0: body.x - 14, x1: body.x + 14, y0: HORIZON + 2, y1: H, color: body.c, n: 30, seed: 2, a: (dark ? 0.45 : 0.35) * (1 - gl) })
        glints(g, t, { y0: HORIZON + 4, y1: H, color: dark ? '#9ad0d0' : '#dffff4', n: 34, seed: 6, a: 0.25 })
      },
      (g, t) => ripple(g, refls[2], ranks[2].base, t, amp, H),
      layers[2],
      (g, t) => {
        // junks drifting, bobbing, mirrored; the far ones smaller and paler would need scaling, so they keep their size
        for (const j of junks) {
          const x = Math.round((((j.x + t * j.v) % (W + 40)) + W + 40) % (W + 40) - 30)
          const y = j.y + Math.round(Math.sin(t * 1.2 + j.x) * 0.6)
          const o = { hull: T('#4a2e1e'), sail: T(j.sail, 0.8), cabin: T('#6a4a30'), dark, t }
          junk(g, x, y + 1, { ...o, flip: true, a: 0.3 })
          junk(g, x, y, o)
          if (dark) glow(g, x + 11, y - 3, 6, '#ffcf70', 0.18)
        }
        // the basket boat: a round coracle, a fisherman in a nón lá, his line
        const bx = basket.x + Math.round(Math.sin(t * 0.3) * 6), by = basket.y + Math.round(Math.sin(t * 1.5) * 0.6)
        g.fillStyle = T('#3a2a1a')
        ellipse(g, bx, by, 4, 1.5)
        g.fillStyle = T('#5a3a2a')
        g.fillRect(bx - 3, by - 1, 7, 1)
        g.fillStyle = T('#2a3a5a')
        g.fillRect(bx, by - 4, 2, 3)
        g.fillStyle = T('#e8d8a0')
        g.fillRect(bx - 1, by - 5, 4, 1), g.fillRect(bx, by - 6, 2, 1)
        g.fillStyle = T('#d0d0c0')
        g.globalAlpha = 0.5
        for (let k = 0; k < 6; k++) g.fillRect(bx + 3 + k, by - 4 + Math.floor(k / 2), 1, 1)
        g.globalAlpha = 1
        // gulls, wings up and down
        g.fillStyle = '#ffffff'
        for (const s of gulls) {
          const x = Math.round((s.x + t * s.v) % (W + 20)) - 10, y = Math.round(s.y + Math.sin(t + s.ph) * 3)
          const up = Math.sin(t * 8 + s.ph) > 0
          g.fillRect(x, y, 1, 1)
          g.fillRect(x - 1, y + (up ? -1 : 1), 1, 1), g.fillRect(x + 1, y + (up ? -1 : 1), 1, 1)
          g.fillRect(x - 2, y + (up ? -1 : 0), 1, 1), g.fillRect(x + 2, y + (up ? -1 : 0), 1, 1)
        }
      },
      (g, t) => mist(g, t, [[HORIZON + 30, 6, 0.8]], p.fog, look.fog * (phase === 'dawn' ? 0.3 : 0.15)),
    ],
  }
}

export default {
  horizon: HORIZON,
  starsTo: 60,
  cloudTo: 36,
  bolt: 70,
  body: (phase) => (phase === 'night' ? { x: 236, y: 16 } : phase === 'day' ? { x: 200, y: 14 } : phase === 'dawn' ? { x: 244, y: 70 } : { x: 120, y: 66 }),
  build,
}

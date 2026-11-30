// Hồ Chí Minh City from across the Sài Gòn river (Thủ Thiêm side): the skyline of District 1 with its two signatures,
// the Bitexco tower (the lotus bud with its helipad) and Landmark 81 (the stepped bundle of tubes, the tallest), the
// riverside road with its tamarind trees, lamps and motorbikes, and the wide river: the city reflected in it, dinner
// cruise boats strung with lights, a sampan, clumps of water hyacinth drifting down. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { beacons, disc, ellipse, glints, glow, layer, mist, reflection, ripple, shrub, windowsGlow } from '../pixel-kit.js'

const HORIZON = 96 // the far bank
const BANK = 101 // the embankment's edge: the river below
const BITEXCO = { cx: 128, top: 26 }
const L81 = { cx: 252, top: 8 }

// an ordinary tower: a box, shaded on the right, floor lines, a window grid (lit ones collected for the night)
function tower(g, x, w, top, c, dark, r, windows, lights) {
  const base = HORIZON + 1
  g.fillStyle = c
  g.fillRect(x, top, w, base - top)
  g.fillStyle = mix(c, '#000000', 0.25)
  g.fillRect(x + w - Math.max(1, Math.round(w / 4)), top, Math.max(1, Math.round(w / 4)), base - top)
  g.fillStyle = mix(c, '#ffffff', 0.18)
  g.fillRect(x, top, 1, base - top)
  g.fillRect(x, top, w, 1)
  const win = mix(c, '#0a1020', 0.45)
  for (let y = top + 2; y < base - 1; y += 2) {
    for (let wx = x + 1; wx < x + w - 1; wx += 2) {
      g.fillStyle = win
      g.fillRect(wx, y, 1, 1)
      if (r() < 0.42) {
        const lw = { x: wx, y, seed: r() * 100, warm: r(), color: r() < 0.3 ? '#cfe6ff' : undefined }
        windows.push(lw)
        if (dark) {
          lights.fillStyle = lw.color ?? (lw.warm > 0.5 ? '#ffd27a' : '#ffb35c')
          lights.fillRect(wx, y, 1, 1)
        }
      }
    }
  }
}

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1566083) // Hồ Chí Minh City's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)

  // ---- far haze: low blocks of the districts beyond
  const back = layer()
  const g = back.getContext('2d')
  g.fillStyle = mix(p.skyBottom, T('#5a6680'), 0.55)
  for (let x = 0; x < W; ) {
    const w = 6 + Math.floor(r() * 12), h = 4 + Math.floor(r() * 12)
    g.fillRect(x, HORIZON - h, w, h + 1)
    x += w
  }

  // ---- the skyline: ordinary towers first, then the two signatures in front
  const windows = []
  const lightsC = layer()
  const lights = lightsC.getContext('2d')
  const glassTints = ['#8fa8c0', '#b8c4cc', '#d8d0c0', '#7f98b0', '#c8ccd4', '#a0b8b0']
  const spots = []
  for (let x = 2; x < W - 4; ) {
    const w = 8 + Math.floor(r() * 10)
    const nearSig = Math.abs(x + w / 2 - BITEXCO.cx) < 14 || Math.abs(x + w / 2 - L81.cx) < 17
    const h = nearSig ? 10 + r() * 14 : 14 + r() * 34 * (0.5 + 0.5 * Math.sin((x / W) * Math.PI))
    spots.push({ x, w, top: Math.round(HORIZON - h) })
    x += w + Math.floor(r() * 3)
  }
  for (const s of spots) {
    const c = T(glassTints[Math.floor(r() * glassTints.length)])
    tower(g, s.x, s.w, s.top, c, dark, r, windows, lights)
    // crowns: a few towers get a spire or a lit cap
    if (r() < 0.3) {
      g.fillStyle = mix(c, '#ffffff', 0.2)
      g.fillRect(s.x + Math.floor(s.w / 2), s.top - 4, 1, 4)
    } else if (r() < 0.3) {
      g.fillStyle = mix(c, '#000000', 0.3)
      g.fillRect(s.x + 1, s.top - 2, s.w - 2, 2)
    }
  }
  // Vietcombank-style tower with a pointed glass top, left of Bitexco
  {
    const x = 92, w = 12, top = 44
    const c = T('#6f90b0')
    tower(g, x, w, top, c, dark, r, windows, lights)
    g.fillStyle = mix(c, '#ffffff', 0.15)
    for (let k = 0; k < 6; k++) g.fillRect(x + 5 - k, top - 6 + k, w - 2 * (5 - k), 1)
  }

  // Bitexco: a lotus bud, widest a third of the way down, its top cut on a slant, the helipad sticking out left
  const bx = BITEXCO.cx, btop = BITEXCO.top
  const half = (y) => {
    const t = (y - btop) / (HORIZON - btop)
    return 2.5 + 5.5 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.75 * t))
  }
  const bGlass = T('#7fa6c8'), bLit = T('#c8e0f0'), bDark = T('#3f5a78')
  for (let y = btop - 6; y <= HORIZON; y++) {
    const hw = half(Math.max(btop, y))
    for (let x = Math.round(bx - hw); x <= Math.round(bx + hw); x++) {
      if (y < btop + (x - bx) * 0.7) continue // the slanted top, higher on the left
      const across = (x - (bx - hw)) / (2 * hw)
      let c = across < 0.3 ? bLit : across > 0.75 ? bDark : bGlass
      if ((y - btop) % 3 === 0) c = mix(c, '#1a2a40', 0.35) // floors
      if (Math.round(x - bx) === 0) c = mix(c, '#ffffff', 0.12) // the central fin
      g.fillStyle = c
      g.fillRect(x, y, 1, 1)
      if (dark && (y - btop) % 3 === 1 && r() < 0.25) windows.push({ x, y, seed: r() * 100, warm: r(), color: '#dff0ff' })
    }
  }
  const heli = { x: Math.round(bx - half(btop + 20) - 3), y: btop + 20 }
  g.fillStyle = bDark
  ellipse(g, heli.x, heli.y + 1, 6, 1.5)
  g.fillStyle = T('#c8d0d8')
  ellipse(g, heli.x, heli.y, 6, 1.5)
  g.fillStyle = T('#e8b84a')
  g.fillRect(heli.x - 1, heli.y, 3, 1) // the H

  // Landmark 81: four stepped sections, each narrower and taller, pale glass with white fins, a spire
  const lc = T('#b8c8d8'), lcLit = T('#e8f0f8'), lcDark = T('#7088a0')
  const sections = [
    [13, 44],
    [10, 28],
    [7, 17],
    [4, 11],
  ]
  for (const [hw, top] of sections) {
    for (let x = L81.cx - hw; x <= L81.cx + hw; x++) {
      const across = (x - (L81.cx - hw)) / (2 * hw)
      g.fillStyle = across < 0.25 ? lcLit : across > 0.7 ? lcDark : lc
      g.fillRect(x, top, 1, HORIZON + 1 - top)
      if ((x - L81.cx) % 3 === 0) {
        g.fillStyle = mix(lcLit, '#ffffff', 0.3)
        g.fillRect(x, top, 1, HORIZON + 1 - top)
      }
    }
    g.fillStyle = mix(lcDark, '#000000', 0.3)
    g.fillRect(L81.cx - hw, top, hw * 2 + 1, 1)
  }
  g.fillStyle = lcLit
  g.fillRect(L81.cx, L81.top - 4, 1, 7)
  for (let y = 48; y < HORIZON; y += 3) for (let x = L81.cx - 12; x <= L81.cx + 12; x += 2) if (r() < 0.35) windows.push({ x, y, seed: r() * 100, warm: r() })
  if (dark) for (const w of windows) if (w.color === '#dff0ff' || w.y >= 48) (lights.fillStyle = w.color ?? '#ffd27a'), lights.fillRect(w.x, w.y, 1, 1)

  // ---- the riverside: tamarind trees, the road, lamps, the embankment wall
  const bank = layer()
  const b = bank.getContext('2d')
  b.fillStyle = T('#3a3a40')
  b.fillRect(0, HORIZON, W, BANK - HORIZON)
  b.fillStyle = T('#6a6a70')
  b.fillRect(0, BANK - 1, W, 1)
  b.fillStyle = T('#8a8a88')
  b.fillRect(0, BANK, W, 1)
  const leaf = T('#3f6a3a')
  for (let x = 4; x < W; x += 9 + Math.floor(r() * 6)) {
    b.fillStyle = T('#3a2a20')
    b.fillRect(x, HORIZON - 2, 1, 4)
    shrub(b, x, HORIZON - 4, 3 + Math.floor(r() * 2), leaf, dark)
  }
  const lamps = []
  for (let x = 10; x < W; x += 26) {
    b.fillStyle = T('#2a2a30')
    b.fillRect(x, HORIZON - 6, 1, 7)
    lamps.push({ x, y: HORIZON - 7 })
  }

  // ---- the river: the city upside down in it
  const water = T('#3a5660')
  const refl = reflection(dark ? [back, lightsC, bank] : [back, bank], BANK + 1, water, { k: dark ? 0.35 : 0.5, fade: 0.4 })
  const riverC = layer()
  const rv = riverC.getContext('2d')
  rv.fillStyle = water
  rv.fillRect(0, BANK + 1, W, H - BANK - 1)

  // moving things: motorbikes on the road, boats and water hyacinth on the river
  const bikes = Array.from({ length: wet ? 10 : 18 }, () => ({ x: r() * W, dir: r() < 0.5 ? 1 : -1, v: 8 + r() * 10, c: ['#d04040', '#3a6ad0', '#f0f0f0', '#202020', '#e0a020'][Math.floor(r() * 5)] }))
  const hyacinth = Array.from({ length: 14 }, () => ({ x: r() * W, y: BANK + 6 + r() * (H - BANK - 10), w: 3 + Math.floor(r() * 5), v: 1 + r() * 1.5 }))
  const cruises = [
    { x: 40, y: 128, v: 2.2, len: 34, c: '#f4f0e8' },
    { x: 230, y: 150, v: -1.6, len: 26, c: '#e8e0c8' },
  ]
  const sampan = { x: 180, y: 116, v: -1.2 }
  const ripAmp = 0.8 + (wet ? 0.8 : 0) + gl
  const beaconAt = [
    { x: L81.cx, y: L81.top - 5 },
    { x: bx - 2, y: btop - 2 },
  ]

  return {
    layers: [
      back,
      (gg, t) => dark && windowsGlow(gg, t, windows),
      (gg, t) => {
        // Landmark 81's LED strips after dark, a colour slowly running up
        if (!dark) return
        for (let k = -12; k <= 12; k += 3) {
          const hue = (t * 20 + k * 6) % 360
          gg.fillStyle = `hsl(${hue}, 70%, 70%)`
          gg.globalAlpha = 0.55
          const top = [...sections].reverse().find(([hw]) => Math.abs(k) <= hw)?.[1] ?? 44 // the highest section this strip reaches
          gg.fillRect(L81.cx + k, top + 1, 1, HORIZON - top - 1)
        }
        gg.globalAlpha = 1
        glow(gg, L81.cx, L81.top - 2, 3, '#bfe0ff', 0.25)
      },
      (gg, t) => beacons(gg, t, beaconAt, dark),
      (gg, t) => mist(gg, t, [[HORIZON - 10, 4, 1.5]], p.fog, look.fog * 0.12),
      riverC,
      (gg, t) => ripple(gg, refl, BANK + 1, t, ripAmp),
      (gg, t) => {
        // the moon's or the sun's path on the water, glints, lamp streaks
        glints(gg, t, { x0: body.x - 10, x1: body.x + 10, y0: BANK + 4, y1: H, color: body.c, n: 26, seed: 3, a: (dark ? 0.4 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: BANK + 3, y1: H, color: dark ? '#ffd27a' : '#ffffff', n: dark ? 50 : 30, seed: 9, a: dark ? 0.35 : 0.25 })
      },
      bank,
      (gg, t) => {
        // lamps along the road
        for (const l of lamps) {
          if (dark) {
            glow(gg, l.x, l.y, 3, '#ffcf7a', 0.25)
            gg.fillStyle = '#ffe9b0'
          } else gg.fillStyle = mix(p.stone, '#000000', 0.5)
          gg.fillRect(l.x - 1, l.y, 3, 1)
        }
        // motorbikes: a body and a rider; after dark a headlight in front and a tail light behind
        for (const m of bikes) {
          const x = Math.round((((m.x + t * m.v * m.dir) % W) + W) % W)
          const y = m.dir > 0 ? BANK - 3 : BANK - 2
          gg.fillStyle = dark ? '#1a1a22' : m.c
          gg.fillRect(x, y, 3, 1)
          gg.fillStyle = dark ? '#2a2a34' : '#3a3a48'
          gg.fillRect(x + 1, y - 2, 1, 2)
          if (dark) {
            gg.fillStyle = '#fff6d0'
            gg.fillRect(m.dir > 0 ? x + 3 : x - 1, y, 1, 1)
            gg.globalAlpha = 0.3
            gg.fillRect(m.dir > 0 ? x + 4 : x - 3, y, 2, 1)
            gg.globalAlpha = 1
            gg.fillStyle = '#ff4040'
            gg.fillRect(m.dir > 0 ? x - 1 : x + 3, y, 1, 1)
          }
        }
      },
      (gg, t) => {
        // water hyacinth drifting down the river
        for (const hy of hyacinth) {
          const x = ((hy.x - t * hy.v) % (W + 10) + W + 10) % (W + 10) - 5
          gg.fillStyle = T('#2f5a2a')
          gg.fillRect(Math.round(x), Math.round(hy.y), hy.w, 1)
          gg.fillStyle = T('#5a8a3a')
          gg.fillRect(Math.round(x) + 1, Math.round(hy.y) - 1, hy.w - 2, 1)
          if (!dark && hy.w > 5) (gg.fillStyle = '#b89ae0'), gg.fillRect(Math.round(x) + 2, Math.round(hy.y) - 1, 1, 1)
        }
        // a sampan, a rower in a nón lá
        {
          const x = Math.round(((sampan.x + t * sampan.v) % (W + 30) + W + 30) % (W + 30) - 15)
          gg.fillStyle = T('#4a3020')
          gg.fillRect(x, sampan.y, 12, 1)
          gg.fillRect(x + 1, sampan.y + 1, 10, 1)
          gg.fillStyle = T('#2a2a34')
          gg.fillRect(x + 7, sampan.y - 3, 1, 3)
          gg.fillStyle = T('#e8d8a0')
          gg.fillRect(x + 6, sampan.y - 4, 3, 1)
          gg.fillStyle = T('#6a4a30')
          gg.fillRect(x + 9, sampan.y - 2, 1, 1), gg.fillRect(x + 10, sampan.y - 1, 1, 1)
        }
        // dinner cruises: a white two-deck boat, its windows and a string of lights along the top
        for (const c of cruises) {
          const x = Math.round(((c.x + t * c.v) % (W + c.len * 2) + W + c.len * 2) % (W + c.len * 2) - c.len)
          const hull = T(c.c, 0.8)
          gg.fillStyle = mix(water, '#000000', 0.35)
          gg.fillRect(x + 1, c.y + 4, c.len, 2) // its shadow on the water
          gg.fillStyle = T('#2a3a5a')
          gg.fillRect(x, c.y + 2, c.len, 2)
          gg.fillRect(x + c.len, c.y + 2, 2, 1)
          gg.fillStyle = hull
          gg.fillRect(x + 1, c.y - 1, c.len - 2, 3)
          gg.fillRect(x + 4, c.y - 4, c.len - 10, 3)
          gg.fillStyle = mix(hull, '#000000', 0.3)
          gg.fillRect(x + 4, c.y - 1, c.len - 9, 1)
          gg.fillRect(x + 4, c.y - 4, c.len - 10, 1)
          for (let k = 0; k < c.len - 2; k += 2) {
            gg.fillStyle = dark ? (k % 4 ? '#ffd27a' : '#ff9ad0') : mix(hull, '#3a4a6a', 0.5)
            gg.fillRect(x + 2 + k, c.y, 1, 1)
            if (dark && k < c.len - 10) {
              gg.fillStyle = ['#ff6a6a', '#ffe16a', '#6ae0ff', '#a0ff8a'][(k / 2 + Math.floor(t * 2)) % 4]
              gg.fillRect(x + 4 + k, c.y - 5, 1, 1)
            }
          }
          if (dark) {
            gg.globalAlpha = 0.25
            gg.fillStyle = '#ffd27a'
            for (let k = 0; k < c.len; k += 3) gg.fillRect(x + k + Math.round(Math.sin(t * 2 + k) * 1), c.y + 6 + (k % 2), 2, 1)
            gg.globalAlpha = 1
          }
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: BANK,
  starsTo: 40,
  cloudTo: 30,
  bolt: 60,
  body: (phase) => (phase === 'night' ? { x: 196, y: 14 } : phase === 'day' ? { x: 60, y: 16 } : phase === 'dawn' ? { x: 290, y: 60 } : { x: 34, y: 58 }),
  build,
}

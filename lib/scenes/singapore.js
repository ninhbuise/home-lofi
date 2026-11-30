// Singapore: Marina Bay. Across the water Marina Bay Sands' three towers carrying the long SkyPark like a ship, the
// ArtScience Museum opening like a lotus, the Supertrees of Gardens by the Bay, the Central Business District's towers
// on the left; in front the Merlion on its promenade, spouting into the bay, bumboats crossing. After dark, the
// windows, the glowing Supertrees, and now and then a laser show from the SkyPark. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { beacons, beam, glints, glow, layer, mist, onEvery, person, reflection, ripple, tower, windowsGlow, COATS } from '../pixel-kit.js'

const HORIZON = 100
const BAY = 128 // the far shore: the water below
const MBS = { towers: [204, 228, 252], w: 12, top: 56 }
const PROM = 152 // the Merlion's promenade

function build({ p, phase, dark, look, wet, body }) {
  const r = rng(1880252) // Singapore's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const water = T('#2f6a74')
  const windows = []
  const lightsC = layer()
  const lights = lightsC.getContext('2d')

  // ---- the CBD on the left: tall glass towers, a few with stepped or slanted crowns
  const city = layer()
  const g = city.getContext('2d')
  g.fillStyle = mix(T('#7a8aa0'), p.skyBottom, 0.5)
  for (let x = 0; x < W; ) {
    const w = 8 + Math.floor(r() * 12), h = 6 + Math.floor(r() * 12)
    g.fillRect(x, BAY - h, w, h)
    x += w
  }
  const glass = ['#7a98b8', '#a8b8c8', '#5a7898', '#c0c8d0', '#8aa8b0', '#6a8aa8']
  for (let x = 0; x < 150; ) {
    const w = 9 + Math.floor(r() * 9), h = 24 + r() * 60 * (1 - Math.abs(x - 70) / 110)
    const top = Math.round(BAY - h)
    const c = tower(g, x, w, top, BAY, T(glass[Math.floor(r() * glass.length)]), r, windows, dark ? lights : null)
    const crownK = r()
    if (crownK < 0.3) for (let k = 0; k < 4; k++) (g.fillStyle = mix(c, '#ffffff', 0.1)), g.fillRect(x + k, top - 1 - k, w - k * 2, 1) // a stepped crown
    else if (crownK < 0.5) (g.fillStyle = mix(c, '#ffffff', 0.15)), g.fillRect(x + Math.floor(w / 2), top - 6, 1, 6) // a mast
    x += w + Math.floor(r() * 2)
  }

  // ---- the ArtScience Museum: white petals fanning up from a round base, like fingers of an open hand
  const lotus = { x: 166, y: BAY - 2 }
  const petals = 9
  const white = T('#f2f0ea', 0.8)
  for (let k = 0; k < petals; k++) {
    const a = Math.PI + (k / (petals - 1)) * Math.PI // left to right across the top
    const len = 9 + Math.sin((k / (petals - 1)) * Math.PI) * 7
    for (let s = 2; s < len; s++) {
      const x = lotus.x + Math.cos(a) * s * 1.2, y = lotus.y + Math.sin(a) * s * 0.9
      g.fillStyle = s > len - 2 ? mix(white, '#ffffff', 0.3) : k % 2 ? white : mix(white, '#8a90a0', 0.2)
      g.fillRect(Math.round(x), Math.round(y), 2, 1)
    }
  }
  g.fillStyle = mix(white, '#5a6070', 0.35)
  g.fillRect(lotus.x - 6, lotus.y - 1, 13, 3)

  // ---- Marina Bay Sands: three towers, each a pair of legs leaning together, and the SkyPark on top
  const mbsC = T('#c8d0d8'), mbsLit = T('#eef2f6'), mbsDark = T('#8a98a8')
  for (const tx of MBS.towers) {
    for (let y = MBS.top; y < BAY; y++) {
      const t = (y - MBS.top) / (BAY - MBS.top)
      const flare = Math.round(t * t * 4) // the east leg curves out toward the foot
      for (let x = tx; x < tx + MBS.w + flare; x++) {
        const gap = x === tx + 5 + Math.round(flare / 2) // the slot between the two legs
        g.fillStyle = gap ? mbsDark : x < tx + 2 ? mbsLit : x > tx + MBS.w + flare - 3 ? mbsDark : mbsC
        if ((y - MBS.top) % 2 === 0 && !gap) g.fillStyle = mix(g.fillStyle, '#3a4a5a', 0.25)
        g.fillRect(x, y, 1, 1)
        if (dark && (y - MBS.top) % 2 === 1 && !gap && r() < 0.35) {
          windows.push({ x, y, seed: r() * 100, warm: r() })
          lights.fillStyle = '#ffd27a'
          lights.fillRect(x, y, 1, 1)
        }
      }
    }
  }
  // the SkyPark: a long hull, thicker in the middle, cantilevered past the north tower; trees and the pool on top
  const sp = { x0: 196, x1: 300, y: MBS.top - 4 }
  for (let x = sp.x0; x <= sp.x1; x++) {
    const u = (x - sp.x0) / (sp.x1 - sp.x0)
    const th = 2 + Math.round(Math.sin(Math.PI * Math.min(1, u * 1.3)) * 2)
    g.fillStyle = mbsC
    g.fillRect(x, sp.y, 1, th)
    g.fillStyle = mbsDark
    g.fillRect(x, sp.y + th, 1, 1)
    if (x % 3 === 0 && x < 280) (g.fillStyle = T('#4a8a4a')), g.fillRect(x, sp.y - 1, 1, 1)
  }
  g.fillStyle = T('#5ac8e8')
  g.fillRect(272, sp.y - 1, 26, 1) // the infinity pool's edge

  // ---- the Supertrees on the right: trunks flaring into funnel canopies
  const trees = [
    [288, 22],
    [300, 30],
    [312, 26],
    [278, 16],
  ]
  for (const [x, h] of trees) {
    const top = BAY - h
    for (let y = top + 4; y < BAY; y++) {
      const hw = 1 + ((BAY - y) / h) * 0.6
      g.fillStyle = T('#5a6a7a')
      g.fillRect(Math.round(x - hw), y, Math.round(hw * 2) + 1, 1)
    }
    for (let k = 0; k < 5; k++) {
      g.fillStyle = T(k % 2 ? '#6a7a5a' : '#7a5a8a')
      g.fillRect(x - 1 - k, top + 4 - k, 3 + k * 2, 1)
    }
  }

  // ---- the promenade and the Merlion: a lion's head with a mane, a scaly fish body curling into the tail
  const front = layer()
  const fg = front.getContext('2d')
  fg.fillStyle = T('#a8a49a')
  fg.fillRect(0, PROM, 110, H - PROM)
  fg.fillStyle = T('#8a867c')
  fg.fillRect(0, PROM, 110, 2)
  for (let x = 0; x < 110; x += 8) fg.fillRect(x, PROM + 2, 1, H - PROM)
  fg.fillStyle = T('#5a5a5a')
  fg.fillRect(110, PROM, 2, H - PROM) // the edge
  const ml = { x: 50, y: PROM - 2 }
  const mw = T('#f0eee6', 0.8), ms = T('#c8c6be', 0.8)
  // the tail, curling up behind
  for (let k = 0; k < 14; k++) {
    const x = ml.x - 6 - k * 0.6, y = ml.y - 4 - Math.sin((k / 14) * Math.PI) * 8 - k * 0.6
    fg.fillStyle = k % 2 ? mw : ms
    fg.fillRect(Math.round(x), Math.round(y), 3, 2)
  }
  // the body: a scaly column
  for (let y = ml.y - 16; y < ml.y; y++) {
    for (let x = ml.x - 5; x <= ml.x + 3; x++) {
      fg.fillStyle = (x + y) % 3 === 0 ? ms : x < ml.x - 2 ? mix(mw, '#ffffff', 0.2) : mw
      fg.fillRect(x, y, 1, 1)
    }
  }
  // the head, facing the bay (right), the mane
  fg.fillStyle = mw
  fg.fillRect(ml.x - 4, ml.y - 26, 9, 10)
  fg.fillStyle = ms
  for (let k = 0; k < 10; k += 2) fg.fillRect(ml.x - 5, ml.y - 26 + k, 2, 1), fg.fillRect(ml.x - 3 + k / 2, ml.y - 27, 1, 1)
  fg.fillStyle = mw
  fg.fillRect(ml.x + 5, ml.y - 22, 3, 4) // the muzzle
  fg.fillStyle = T('#3a3a3a')
  fg.fillRect(ml.x + 3, ml.y - 24, 1, 1) // the eye
  fg.fillRect(ml.x + 6, ml.y - 19, 2, 1) // the mouth
  fg.fillStyle = T('#8a867c')
  fg.fillRect(ml.x - 7, ml.y, 14, 2) // the plinth
  const mouth = { x: ml.x + 8, y: ml.y - 19 }

  const refl = reflection(dark ? [city, lightsC] : [city], BAY, water, { k: dark ? 0.35 : 0.45, fade: 0.35 })
  const bay = layer()
  const bg = bay.getContext('2d')
  bg.fillStyle = water
  bg.fillRect(0, BAY, W, H - BAY)

  const jet = Array.from({ length: 40 }, () => ({ s: r(), ph: r() }))
  const boats = [
    { x: 150, y: 146, v: 2.5, c: '#c83a2a' },
    { x: 280, y: 166, v: -1.8, c: '#2a6aa0' },
  ]
  const people = Array.from({ length: wet ? 3 : 7 }, () => ({ x: r() * 100, y: PROM + 6 + Math.floor(r() * (H - PROM - 10)), v: (r() < 0.5 ? -1 : 1) * (1.5 + r() * 2), coat: COATS[Math.floor(r() * COATS.length)], brolly: COATS[Math.floor(r() * COATS.length)], ph: r() * 6 }))
  const amp = 0.6 + (wet ? 0.8 : 0) + gl

  return {
    layers: [
      (gg, t) => mist(gg, t, [[HORIZON + 4, 8, 1]], p.fog, look.fog * 0.18),
      city,
      (gg, t) => {
        if (!dark) return
        windowsGlow(gg, t, windows)
        // the Supertrees glow, slowly changing colour; the SkyPark's underside lit
        for (const [i, [x, h]] of trees.entries()) glow(gg, x, BAY - h + 2, 5, `hsl(${(t * 15 + i * 70) % 360}, 80%, 65%)`, 0.35)
        gg.globalAlpha = 0.6
        gg.fillStyle = '#ffe8b0'
        gg.fillRect(sp.x0, sp.y + 4, sp.x1 - sp.x0, 1)
        gg.globalAlpha = 1
        glow(gg, lotus.x, lotus.y - 6, 9, '#ffd0f0', 0.12)
      },
      (gg, t) => beacons(gg, t, [{ x: 70, y: 40 }], dark),
      bay,
      (gg, t) => ripple(gg, refl, BAY, t, amp),
      (gg, t) => {
        glints(gg, t, { x0: body.x - 12, x1: body.x + 12, y0: BAY + 3, y1: H, color: body.c, n: 22, seed: 3, a: (dark ? 0.4 : 0.3) * (1 - gl) })
        glints(gg, t, { y0: BAY + 3, y1: H, color: dark ? '#ffd27a' : '#e8fff8', n: 34, seed: 13, a: 0.24 })
        // the laser show: a minute in every three, green and blue beams fanning from the SkyPark
        if (dark && onEvery(t, 180, 60)) {
          for (let k = 0; k < 6; k++) {
            const a = -Math.PI / 2 + Math.sin(t * 0.8 + k * 1.1) * 1.1
            beam(gg, 220 + k * 12, sp.y - 1, a, 90, k % 2 ? '#5aff8a' : '#5ab8ff', 0.3)
          }
        }
      },
      (gg, t) => {
        // bumboats
        for (const b of boats) {
          const x = Math.round((((b.x + t * b.v) % (W + 40)) + W + 40) % (W + 40) - 20)
          gg.fillStyle = mix(water, '#000000', 0.35)
          gg.fillRect(x + 1, b.y + 2, 16, 1)
          gg.fillStyle = T(b.c)
          gg.fillRect(x, b.y, 16, 2)
          gg.fillStyle = T('#f0e8d0')
          gg.fillRect(x + 3, b.y - 3, 10, 1)
          gg.fillStyle = T('#5a3a2a')
          gg.fillRect(x + 3, b.y - 2, 1, 2), gg.fillRect(x + 12, b.y - 2, 1, 2)
          if (dark) for (let k = x + 1; k < x + 16; k += 3) (gg.fillStyle = ['#ff6a6a', '#ffe16a', '#6ae0ff'][((k % 3) + 3) % 3]), gg.fillRect(k, b.y - 4, 1, 1)
        }
      },
      front,
      (gg, t) => {
        // the Merlion's jet: an arc of water into the bay, splashing
        gg.fillStyle = dark ? '#cfe8ff' : '#ffffff'
        for (const d of jet) {
          const s = (d.s + t * 0.6) % 1
          const x = mouth.x + s * 44, y = mouth.y - Math.sin(s * Math.PI * 0.75) * 8 + s * s * 34
          gg.globalAlpha = 0.6 * (1 - s * 0.3)
          gg.fillRect(Math.round(x), Math.round(y), 2, 1)
        }
        gg.globalAlpha = 0.4
        for (let k = 0; k < 6; k++) gg.fillRect(mouth.x + 40 + Math.round(Math.sin(t * 5 + k) * 3), PROM + 2 + (k % 3), 2, 1)
        gg.globalAlpha = 1
        if (dark) glow(gg, 50, PROM - 16, 12, '#e8f0ff', 0.12)
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % 100) + 100) % 100) + 4
          if (Math.abs(x - 50) < 8) continue
          person(gg, x, m.y, { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark })
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: BAY,
  starsTo: 46,
  cloudTo: 40,
  bolt: 90,
  body: (phase) => (phase === 'night' ? { x: 150, y: 18 } : phase === 'day' ? { x: 130, y: 16 } : phase === 'dawn' ? { x: 300, y: 84 } : { x: 120, y: 82 }),
  build,
}

// The pixel Lâm Viên Square's drawing (app/pixel-scene.js runs it): everything that touches a canvas.
// Seen from above the road, about 45°, looking up the square toward the town: the road with motorbikes at the bottom,
// the lower plaza (grass squares, a big red flower in the paving), the terraced steps with the red-carpet stairs, the
// upper plaza with the wide yellow dã quỳ dome (its round blue skylight), the low wave-roofed hall with a small teal
// dome, the green spiral artichoke and its tall lamp on the right; behind, villas and hotels on the hills, the pine
// hill with the TV tower, mountains far right. An original drawing. createScene(canvas, { phase, mode }) draws the parts
// that don't move once and returns frame(t), which draws the picture at t seconds. `makeLayer` (optional): how to make
// a blank canvas for a layer, for rendering outside a browser.
import { H, HORIZON, PLAZA, W, mix, palette, ridge, rng, twinPeaks, weatherLook } from './pixel-scene.js'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // 4×4 ordered dither for the sky's bands
const DOME = { cx: 120, base: 107, rx: 25, h: 19 } // the dã quỳ
const CHOKE = { cx: 292, base: 121, rx: 9, h: 27 } // the artichoke
const TOWER = { x: 96 }
const STEPS = [112, 140] // the terraced steps, top to bottom
const LOWER = [146, 168] // the lower plaza
const ROAD = 170

// a blank canvas to draw a layer on (the browser's, or a stand-in's for rendering outside one)
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const layer = (w = W, h = H) => makeCanvas(w, h)

// filled pixel shapes (whole pixels only, no anti-aliasing)
function disc(g, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
function ellipse(g, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
function pine(g, x, top, h) {
  for (let y = 0; y < h; y++) {
    const half = Math.floor((y + 1) / 2.2)
    g.fillRect(x - half, top + y, half * 2 + 1, 1)
  }
}

// the left pine hill's top edge: high on the left, down to the plaza by HILL_END (none beyond it)
const HILL_END = 150
const hillNoise = ridge(23, W, 0, 6)
const hillTop = (x) => (x >= HILL_END ? H : Math.round(38 + (x / HILL_END) ** 1.4 * 58 + hillNoise[Math.max(0, x)] * (1 - x / HILL_END)))

// The parts that don't move, drawn once per phase + weather
function build(phase, mode) {
  const p = palette(phase, mode)
  const dark = phase !== 'day'
  const r = rng(1584071) // Đà Lạt's id: the same square every time

  // sky: 10 bands from top to bottom color, dithered into each other (down to the town, which covers the rest)
  const SKY_H = PLAZA
  const sky = layer(W, SKY_H)
  const sg = sky.getContext('2d')
  const img = sg.createImageData(W, SKY_H)
  const BANDS = 10
  const rgb = Array.from({ length: BANDS + 1 }, (_, i) => mix(p.skyTop, p.skyBottom, i / BANDS)).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  for (let y = 0; y < SKY_H; y++) {
    const t = Math.min(1, y / HORIZON) * BANDS
    const b = Math.floor(t), f = t - b
    for (let x = 0; x < W; x++) {
      const c = rgb[f * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(BANDS, b + 1) : b]
      img.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4)
    }
  }
  sg.putImageData(img, 0, 0)

  // ---- behind the square: mountains, the town on the hills, the pine hill and the TV tower
  const land = layer(W, PLAZA)
  const g = land.getContext('2d')
  const fillDown = (line, color, x0 = 0, x1 = W) => {
    g.fillStyle = color
    for (let x = x0; x < x1; x++) g.fillRect(x, line[x], 1, PLAZA - line[x])
  }
  fillDown(twinPeaks(ridge(11, W, 54, 4), 262, 16, 12), p.far)
  const ground = ridge(37, W, 58, 6)
  fillDown(ground, mix(p.near, p.far, 0.35))

  const windows = []
  let hillDrawn = false
  const wallTints = ['#ffffff', '#f6ead2', '#f3d9d2', '#f4e7b0', '#e6e6ea']
  const roofTints = ['#c8643c', '#d9773f', '#b0473a', '#8a8f99', '#c25a3a']
  function house(x, base, w, h) {
    g.fillStyle = mix(wallTints[Math.floor(r() * wallTints.length)], p.wall, 0.55)
    g.fillRect(x, base - h, w, h)
    g.fillStyle = mix(roofTints[Math.floor(r() * roofTints.length)], p.roof, 0.45)
    const peak = Math.max(1, Math.round(w / 3))
    for (let k = 0; k < peak; k++) g.fillRect(x - 1 + k, base - h - 1 - k, w + 2 - k * 2, 1)
    g.fillStyle = mix(p.wall, '#20263a', 0.55)
    for (let wy = base - h + 1; wy < base - 1; wy += 2) for (let wx = x + 1; wx < x + w - 1; wx += 2) {
      g.fillRect(wx, wy, 1, 1)
      if (r() < 0.55) windows.push({ x: wx, y: wy, seed: r() * 100, warm: r(), early: !hillDrawn })
    }
  }
  function blob(x, y, rad) {
    g.fillStyle = mix(p.near, p.pines, 0.35)
    disc(g, x, y, rad)
    g.fillStyle = mix(p.near, '#ffffff', dark ? 0.04 : 0.15)
    disc(g, x - 1, y - 1, Math.max(0, rad - 1))
  }
  // villas row by row up the hills, small at the back, bigger in front, trees between
  for (let base = 60; base <= 99; base += 4) {
    const s = (base - 60) / 39
    for (let x = Math.floor(r() * 4); x < W; ) {
      const w = Math.round(3 + s * 5 + r() * 2), h = Math.round(2 + s * 3 + r() * 2)
      const behind = (xx) => xx < HILL_END && base < hillTop(xx) + h + 2 // the hill would hide it
      const onHill = behind(x) || behind(x + w)
      const hotels = x + w > 258 && base > 72
      if (!onHill && !hotels && base > ground[x] + 2) {
        if (r() < 0.25) blob(x + 2, base - 2, 1 + Math.round(s * 2))
        else house(x, base, w, h)
      }
      x += w + 1 + Math.floor(r() * (3 + s * 3))
    }
  }
  // white hotels on the right
  for (const [x, y, w, h] of [
    [258, 74, 30, 25],
    [288, 78, 32, 21],
  ]) {
    g.fillStyle = mix('#ffffff', p.wall, 0.45)
    g.fillRect(x, y, w, h)
    g.fillStyle = mix(p.wall, '#000000', 0.25)
    g.fillRect(x, y, w, 1)
    for (let wy = y + 2; wy < y + h - 1; wy += 3) for (let wx = x + 2; wx < x + w - 1; wx += 3) {
      g.fillStyle = mix(p.wall, '#20263a', 0.5)
      g.fillRect(wx, wy, 2, 1)
      if (r() < 0.6) windows.push({ x: wx, y: wy, seed: r() * 100, warm: r(), wide: true })
    }
  }
  // the pine hill on the left, its edge bristling with treetops, a few roofs at its foot
  const top = Array.from({ length: W }, (_, x) => hillTop(x))
  g.fillStyle = p.hills
  for (let x = 0; x < HILL_END; x++) g.fillRect(x, top[x], 1, PLAZA - top[x])
  g.fillStyle = p.pines
  for (let x = 0; x < HILL_END - 4; x += 2 + Math.floor(r() * 2)) pine(g, x, top[x] - 3, 4 + Math.floor(r() * 3))
  for (let k = 0; k < 320; k++) {
    const x = Math.floor(r() * (HILL_END - 6))
    if (top[x] > PLAZA - 4) continue
    const y = top[x] + 2 + Math.floor(r() * (PLAZA - top[x] - 2))
    g.fillStyle = r() < 0.5 ? mix(p.hills, '#ffffff', dark ? 0.04 : 0.12) : mix(p.hills, '#000000', 0.25)
    disc(g, x, y, Math.floor(r() * 2))
  }
  hillDrawn = true
  for (let k = 0; k < 6; k++) house(6 + Math.floor(r() * 80), 93 + Math.floor(r() * 5), 6 + Math.floor(r() * 3), 4)
  const lit = windows.filter((w) => !w.early || w.y < top[Math.min(W - 1, w.x)] - 1)
  // the TV tower: a lattice mast on the hill, braced in X's, an antenna on top
  const tb = top[TOWER.x] + 2, tt = 14
  g.fillStyle = mix('#b8bcc8', p.far, dark ? 0.5 : 0.15)
  for (let y = tt; y <= tb; y++) {
    const half = Math.round(((y - tt) / (tb - tt)) * 4)
    g.fillRect(TOWER.x - half, y, 1, 1)
    g.fillRect(TOWER.x + half, y, 1, 1)
    if ((y - tt) % 5 === 0) g.fillRect(TOWER.x - half, y, half * 2 + 1, 1)
    else if (half > 1) g.fillRect(TOWER.x + Math.round(half * (((y - tt) % 5) / 2.5 - 1)), y, 1, 1)
  }
  g.fillRect(TOWER.x, tt - 7, 1, 7)

  // ---- the square
  const fg = layer()
  const f = fg.getContext('2d')
  const stoneLit = mix(p.stone, '#ffffff', 0.12), stoneDark = mix(p.stone, '#000000', 0.22)
  // the upper plaza (and a raised terrace on the right for the artichoke)
  f.fillStyle = p.stone
  f.fillRect(0, PLAZA, W, STEPS[0] - PLAZA)
  f.fillRect(262, STEPS[0], W - 262, 14)
  f.fillStyle = mix(p.grass, '#000000', 0.15)
  f.fillRect(262, STEPS[0] + 15, W - 262, STEPS[1] - STEPS[0] - 15)
  f.fillStyle = p.stone
  f.fillStyle = stoneDark
  for (let x = 0; x < W; x += 6) f.fillRect(x, PLAZA + ((x / 6) % 2 ? 4 : 8), 3, 1)
  f.fillRect(262, STEPS[0] + 14, W - 262, 1)
  // the wave-roofed hall and its small teal dome, behind the plaza on the right
  for (let x = 166; x < 252; x++) {
    const roof = Math.round(102 + Math.sin(((x - 166) / 86) * Math.PI * 2) * 1.5)
    f.fillStyle = mix('#ffffff', p.wall, 0.4)
    f.fillRect(x, roof + 2, 1, 108 - roof - 2)
    f.fillStyle = mix(p.glass, '#ffffff', 0.15)
    f.fillRect(x, roof, 1, 2)
  }
  f.fillStyle = mix(p.wall, '#20263a', 0.6)
  f.fillRect(168, 106, 82, 1)
  f.fillStyle = mix('#2f8f8f', p.glass, 0.3)
  ellipse(f, 214, 106, 11, 5)
  f.fillStyle = mix('#7fd8d0', p.glass, 0.3)
  ellipse(f, 211, 104, 5, 2)
  f.fillStyle = p.stone
  f.fillRect(196, 107, 38, 4)

  // red flower hedges around the dome's base, then the dã quỳ dome: golden petal gores, lit from the left, and its
  // round blue skylight on top
  f.fillStyle = mix('#d23a3a', p.roof, dark ? 0.5 : 0.1)
  f.fillRect(DOME.cx - 44, DOME.base - 3, 18, 3)
  f.fillRect(DOME.cx + 26, DOME.base - 3, 18, 3)
  f.fillStyle = 'rgba(0,0,0,0.25)'
  ellipse(f, DOME.cx + 4, DOME.base + 1, DOME.rx + 3, 3)
  const GORES = 9
  for (let y = DOME.base - DOME.h; y <= DOME.base; y++) {
    const v = (DOME.base - y) / DOME.h // 0 at the base, 1 at the top
    const half = Math.round(DOME.rx * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - 0.08 * v))
    for (let x = -half; x <= half; x++) {
      const a = Math.asin(Math.max(-1, Math.min(1, x / Math.max(1, half)))) // -π/2 .. π/2 across the dome
      const gore = (a / Math.PI + 0.5) * GORES
      const seam = Math.abs(gore - Math.round(gore)) < 0.09 + v * 0.05
      const lit = 0.5 - a / Math.PI // the light comes from the left
      let c = mix(mix(p.bud, '#5a3600', 0.45), mix(p.bud, '#fff4b8', 0.5), 0.15 + 0.7 * lit)
      if (Math.floor(gore) % 2) c = mix(c, '#5a3600', 0.12)
      if (seam) c = dark ? '#ffe9a8' : mix(p.bud, '#5a3600', 0.5)
      f.fillStyle = c
      f.fillRect(DOME.cx + x, y, 1, 1)
    }
  }
  f.fillStyle = mix(p.bud, '#5a3600', 0.55)
  ellipse(f, DOME.cx, DOME.base - DOME.h + 3, 8, 3)
  f.fillStyle = dark ? '#7fd0ff' : '#5ab8e8'
  ellipse(f, DOME.cx, DOME.base - DOME.h + 3, 7, 2)
  f.fillStyle = dark ? '#c8f0ff' : '#bfe8ff'
  f.fillRect(DOME.cx - 4, DOME.base - DOME.h + 2, 3, 1)

  // the artichoke: an egg of green glass in spiral bands, on its terrace, its tall lamp beside it
  f.fillStyle = 'rgba(0,0,0,0.25)'
  ellipse(f, CHOKE.cx + 3, CHOKE.base + 1, CHOKE.rx + 2, 2)
  for (let y = CHOKE.base - CHOKE.h; y <= CHOKE.base; y++) {
    const v = (CHOKE.base - y) / CHOKE.h
    const half = Math.round(CHOKE.rx * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) ** 0.8)
    for (let x = -half; x <= half; x++) {
      const band = Math.floor((x + y * 0.7) / 2.5) % 2 === 0
      const lit = 0.5 - x / (2 * Math.max(1, half))
      let c = mix(mix(p.glass, '#062a1a', 0.45), mix(p.glass, '#c8ffe0', 0.45), 0.15 + 0.7 * lit)
      if (band) c = mix(c, dark ? '#bfffd8' : '#0d3a26', dark ? 0.35 : 0.25)
      f.fillStyle = c
      f.fillRect(CHOKE.cx + x, y, 1, 1)
    }
  }
  f.fillStyle = mix(p.stone, '#000000', 0.55)
  f.fillRect(304, 82, 1, 40)
  f.fillRect(301, 82, 7, 1)

  // the terraced steps: grass terraces, stair blocks in stripes, the red carpet up the middle
  f.fillStyle = mix(p.grass, '#000000', 0.15)
  f.fillRect(0, STEPS[0], 262, STEPS[1] - STEPS[0])
  for (const [x0, x1] of [
    [34, 92],
    [98, 152],
    [166, 236],
    [242, 262],
  ]) {
    for (let y = STEPS[0] + 2; y < STEPS[1] - 1; y++) {
      f.fillStyle = (y - STEPS[0]) % 2 ? stoneDark : stoneLit
      f.fillRect(x0, y, x1 - x0, 1)
    }
    f.fillStyle = mix(p.stone, '#000000', 0.4)
    f.fillRect(x0 - 1, STEPS[0] + 2, 1, STEPS[1] - STEPS[0] - 3)
    f.fillRect(x1, STEPS[0] + 2, 1, STEPS[1] - STEPS[0] - 3)
  }
  for (let y = STEPS[0] + 2; y < STEPS[1] - 1; y++) {
    f.fillStyle = (y - STEPS[0]) % 2 ? mix('#a8302c', p.roof, 0.4) : mix('#d0483c', p.roof, 0.35)
    f.fillRect(117, y, 16, 1)
  }
  // little hedges and planters on the terraces
  for (const [x, y] of [
    [8, 118],
    [8, 130],
    [156, 118],
    [156, 130],
    [238, 124],
    [94, 124],
  ]) {
    f.fillStyle = mix(p.grass, '#000000', 0.35)
    f.fillRect(x, y, 4, 3)
    f.fillStyle = mix(p.grass, '#ffffff', dark ? 0.03 : 0.12)
    f.fillRect(x, y, 4, 1)
  }

  // the promenade, then the lower plaza: grass squares in a grid both sides, a big red flower in the middle
  f.fillStyle = stoneLit
  f.fillRect(0, STEPS[1], W, LOWER[0] - STEPS[1])
  f.fillStyle = stoneDark
  f.fillRect(0, STEPS[1], W, 1)
  f.fillStyle = mix('#efe6dc', p.stone, 0.5)
  f.fillRect(0, LOWER[0], W, LOWER[1] - LOWER[0])
  f.fillStyle = mix(p.grass, '#ffffff', dark ? 0 : 0.05)
  for (let y = LOWER[0] + 1; y < LOWER[1] - 1; y += 4) {
    for (let x = 1; x < W; x += 6) {
      if (x > 112 && x < 204) continue
      f.fillRect(x, y, 5, 3)
    }
  }
  f.fillStyle = mix('#f2d6d0', p.stone, 0.45)
  f.fillRect(114, LOWER[0] + 1, 90, LOWER[1] - LOWER[0] - 2)
  const fc = { x: 159, y: 157 }
  f.fillStyle = mix('#d8504a', p.roof, dark ? 0.45 : 0.15)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    for (let rr = 2; rr < 18; rr += 0.5) {
      const w = Math.round(Math.sin((rr / 18) * Math.PI) * 3)
      const x = fc.x + Math.cos(a) * rr, y = fc.y + Math.sin(a) * rr * 0.5
      f.fillRect(Math.round(x - w / 2), Math.round(y), w + 1, 1)
    }
  }
  f.fillStyle = mix('#ffd8a0', p.stone, 0.3)
  ellipse(f, fc.x, fc.y, 3, 1)

  // the road: kerb, asphalt, lane dashes; street lamps along the kerb
  f.fillStyle = stoneDark
  f.fillRect(0, LOWER[1], W, ROAD - LOWER[1])
  f.fillStyle = p.road
  f.fillRect(0, ROAD, W, H - ROAD)
  f.fillStyle = mix(p.road, '#ffffff', 0.45)
  for (let x = 2; x < W; x += 10) f.fillRect(x, 175, 5, 1)
  const lamps = []
  f.fillStyle = mix(p.stone, '#000000', 0.55)
  for (const x of [20, 70, 120, 200, 250, 300]) {
    f.fillRect(x, LOWER[1] - 9, 1, 10)
    lamps.push({ x, y: LOWER[1] - 10, pool: LOWER[1] + 2 })
  }
  for (const x of [60, 160, 230]) {
    f.fillRect(x, PLAZA - 2, 1, 8)
    lamps.push({ x, y: PLAZA - 3, pool: PLAZA + 7 })
  }
  lamps.push({ x: 302, y: 82, pool: 124, tall: true }, { x: 307, y: 82, pool: 124, tall: true })

  // people on the plazas and the promenade
  const people = []
  const coats = ['#e05a5a', '#5a8ae0', '#f2c230', '#f4f4f4', '#6ad09a', '#c77ae0', '#3a3a4a', '#ff9a5a']
  for (const [y0, y1, n] of [
    [PLAZA + 3, STEPS[0] - 1, 7],
    [STEPS[1] + 1, LOWER[0] - 1, 5],
    [LOWER[0] + 2, LOWER[1] - 2, 6],
  ]) {
    for (let k = 0; k < n; k++) {
      const x = 10 + r() * 300, y = y0 + r() * (y1 - y0)
      if (Math.abs(x - DOME.cx) < DOME.rx + 4 && y < DOME.base + 3) continue
      people.push({ x, y, ph: r() * 6, sp: 0.15 + r() * 0.25, coat: coats[Math.floor(r() * coats.length)], brolly: coats[Math.floor(r() * coats.length)] })
    }
  }
  // traffic: motorbikes both ways, now and then a car
  const traffic = Array.from({ length: 14 }, (_, k) => ({
    lane: k % 2, // 0 = left-bound (upper lane), 1 = right-bound
    x: r() * (W + 60),
    v: 16 + r() * 20,
    car: r() < 0.15,
    coat: coats[Math.floor(r() * coats.length)],
    body: ['#d23a3a', '#3a6ad2', '#f4f4f4', '#2a2a2a', '#e0b030'][Math.floor(r() * 5)],
  }))

  return { p, sky, land, fg, windows: lit, lamps, people, traffic, towerTop: { x: TOWER.x, y: tt - 8 } }
}

function makeClouds(look) {
  const r = rng(99)
  return Array.from({ length: look.clouds }, (_, i) => {
    const w = 22 + Math.floor(r() * 34)
    return {
      x: r() * (W + 80) - 40,
      y: 4 + r() * 22,
      puffs: Array.from({ length: 3 + Math.floor(w / 11) }, (_, k) => ({ dx: (k / (2 + w / 11)) * w, dy: (r() - 0.5) * 3, r: 3 + Math.floor(r() * 4) })),
      speed: 0.6 + r() * 1.2 + (look.gloom > 0.3 ? 1 : 0),
      shade: i % 3,
    }
  })
}
// thin high streaks, the fair-weather sky over Đà Lạt
function makeWisps(look) {
  if (look.gloom > 0.3) return []
  const r = rng(77)
  return Array.from({ length: 5 }, () => ({ x: r() * W, y: 8 + r() * 30, w: 30 + r() * 50, speed: 0.4 + r() * 0.6 }))
}
function makeDrops(n, light) {
  const r = rng(5)
  return Array.from({ length: n }, () => ({ x: r() * (W + 40), y: r() * H, v: (light ? 90 : 160) + r() * 60, end: 60 + r() * (H - 60) }))
}

export function createScene(canvas, { phase = 'night', mode = 'clear' } = {}, makeLayer) {
  if (makeLayer) makeCanvas = makeLayer
  const g = canvas.getContext('2d')
  const look = weatherLook(mode)
  const s = build(phase, mode)
  const { p } = s
  const clouds = makeClouds(look)
  const wisps = makeWisps(look)
  const drops = makeDrops(look.rain, look.light)
  const r = rng(42)
  const stars = Array.from({ length: 70 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * 44), tw: r() * 6, big: r() < 0.12 }))
  const flakes = Array.from({ length: look.snow }, () => ({ x: r() * W, y: r() * H, v: 8 + r() * 10, ph: r() * 6 }))
  const leaves = Array.from({ length: look.leaves }, () => ({ x: r() * W, y: r() * H, v: 10 + r() * 12, ph: r() * 6, c: ['#d9822b', '#b5522b', '#e0b44a'][Math.floor(r() * 3)] }))
  const dark = phase !== 'day'
  const wet = look.rain > 0
  const crowd = s.people.slice(0, wet ? (phase === 'night' ? 5 : 9) : phase === 'night' ? 10 : s.people.length)
  let strike = { at: 3 + r() * 6, bolt: null }

  return function frame(t) {
    g.imageSmoothingEnabled = false
    g.drawImage(s.sky, 0, 0)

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
    const body =
      phase === 'night' ? { x: 236, y: 16, r: 6, c: '#fff1c2', glow: '#fff1c2' }
      : phase === 'day' ? { x: 210, y: 14, r: 6, c: '#fff4b0', glow: '#fffbe0' }
      : phase === 'dawn' ? { x: 300, y: 40, r: 8, c: '#ffd59a', glow: '#ffb27a' }
      : { x: 24, y: 30, r: 8, c: '#ffb07a', glow: '#ff8a5c' }
    g.globalAlpha = 0.12 * (1 - look.gloom)
    g.fillStyle = body.glow
    disc(g, body.x, body.y, body.r + 6)
    g.globalAlpha = 0.2 * (1 - look.gloom)
    disc(g, body.x, body.y, body.r + 2)
    g.globalAlpha = 1 - look.gloom * 0.8
    g.fillStyle = body.c
    disc(g, body.x, body.y, body.r)
    if (phase === 'night') {
      g.fillStyle = mix(body.c, '#b9a98a', 0.5)
      g.fillRect(body.x - 2, body.y - 2, 2, 1)
      g.fillRect(body.x + 1, body.y + 1, 2, 2)
    }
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
    for (const c of clouds) {
      const x = ((c.x + t * c.speed) % (W + 90)) - 45
      const base = phase === 'day' ? '#ffffff' : phase === 'night' ? mix(p.skyBottom, '#ffffff', 0.12) : mix(p.skyBottom, '#ffffff', 0.35)
      const col = look.gloom ? mix(base, phase === 'night' ? '#10121c' : '#5c6470', look.gloom * (0.6 + c.shade * 0.15)) : base
      g.fillStyle = mix(col, '#000000', 0.12)
      for (const pf of c.puffs) disc(g, x + pf.dx, c.y + pf.dy + 1, pf.r)
      g.fillStyle = col
      for (const pf of c.puffs) disc(g, x + pf.dx, c.y + pf.dy, pf.r)
    }

    g.drawImage(s.land, 0, 0)

    // the town's windows after dark (warm, flickering, a few off); the tower's red light, blinking
    if (dark) {
      for (const w of s.windows) {
        if (Math.sin(t * 0.05 + w.seed) < -0.5) continue
        g.globalAlpha = 0.8 + 0.2 * Math.sin(t * (2 + w.warm * 3) + w.seed)
        g.fillStyle = w.warm > 0.5 ? '#ffd27a' : '#ffb35c'
        g.fillRect(w.x, w.y, w.wide ? 2 : 1, 1)
      }
      g.globalAlpha = 1
    }
    if (Math.sin(t * 3) > 0) {
      g.fillStyle = '#ff3b3b'
      g.fillRect(s.towerTop.x, s.towerTop.y, 1, 1)
      if (dark) {
        g.globalAlpha = 0.3
        disc(g, s.towerTop.x, s.towerTop.y, 2)
        g.globalAlpha = 1
      }
    }

    // mist drifting through the town on the hills
    const fogA = look.fog * (phase === 'day' ? 0.2 : 0.15)
    g.fillStyle = p.fog
    for (const [y, hgt, sp] of [
      [56, 5, 3],
      [68, 6, -2],
      [82, 6, 1.5],
    ]) {
      for (let x = -16; x < W + 16; x += 4) {
        const a = fogA * (0.55 + 0.45 * Math.sin((x + t * sp * 6) / 23 + y))
        if (a <= 0.02) continue
        g.globalAlpha = a
        g.fillRect(x, y + Math.round(Math.sin((x + t * sp * 4) / 31) * 2), 4, hgt)
      }
    }
    g.globalAlpha = 1

    g.drawImage(s.fg, 0, 0)

    // after dark: the domes glow from inside, lights along the steps, the lamps and their pools of light
    if (dark) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 0.8)
      g.fillStyle = '#ffd36e'
      g.globalAlpha = 0.08 * pulse
      ellipse(g, DOME.cx, DOME.base - 8, DOME.rx + 12, 16)
      g.fillStyle = '#7fd0ff'
      g.globalAlpha = 0.25 * pulse
      ellipse(g, DOME.cx, DOME.base - DOME.h + 1, 9, 3)
      g.fillStyle = '#9dffd0'
      g.globalAlpha = 0.09 * pulse
      ellipse(g, CHOKE.cx, CHOKE.base - 13, 15, 18)
      g.globalAlpha = 1
      g.fillStyle = '#ffe2a0'
      for (let x = 34; x < 262; x += 6) {
        if (Math.sin(t * 1.5 + x) > -0.2) g.fillRect(x, STEPS[1] - 1, 1, 1)
      }
    }
    for (const l of s.lamps) {
      if (dark) {
        g.globalAlpha = 0.16
        g.fillStyle = '#ffcf7a'
        ellipse(g, l.x, l.pool, l.tall ? 10 : 7, l.tall ? 3 : 2)
        disc(g, l.x, l.y, 2)
        g.globalAlpha = 1
        g.fillStyle = '#ffe9b0'
      } else g.fillStyle = mix(p.stone, '#000000', 0.5)
      g.fillRect(l.x - 1, l.y, 3, 1)
    }

    // people strolling: a coat, a head, an umbrella when it rains
    for (const m of crowd) {
      const x = Math.round(m.x + Math.sin(t * m.sp * 0.4 + m.ph) * 14)
      const y = Math.round(m.y + Math.cos(t * m.sp * 0.3 + m.ph) * 1.5)
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(x, y + 2, 2, 1)
      g.fillStyle = dark ? mix(m.coat, '#000000', 0.45) : m.coat
      g.fillRect(x, y, 1, 2)
      g.fillStyle = dark ? '#8a6a5a' : '#f1c9a5'
      g.fillRect(x, y - 1, 1, 1)
      if (wet) {
        g.fillStyle = dark ? mix(m.brolly, '#000000', 0.35) : m.brolly
        g.fillRect(x - 1, y - 3, 3, 1)
        g.fillRect(x, y - 4, 1, 1)
      }
    }

    // the road: motorbikes (a rider on a bike) and the odd car, headlights and tail lights after dark
    for (const v of s.traffic) {
      const dir = v.lane ? 1 : -1
      const x = Math.round(dir > 0 ? ((v.x + t * v.v) % (W + 60)) - 30 : W + 30 - ((v.x + t * v.v) % (W + 60)))
      const y = v.lane ? 177 : 172
      if (v.car) {
        g.fillStyle = dark ? mix(v.body, '#000000', 0.4) : v.body
        g.fillRect(x - 3, y - 1, 7, 2)
        g.fillStyle = mix(v.body, '#9fd0ff', 0.5)
        g.fillRect(x - 1, y - 2, 3, 1)
      } else {
        g.fillStyle = '#222228'
        g.fillRect(x - 1, y, 3, 1)
        g.fillStyle = dark ? mix(v.coat, '#000000', 0.4) : v.coat
        g.fillRect(x, y - 2, 1, 2)
        g.fillStyle = dark ? '#8a6a5a' : '#3a3a40' // a helmet
        g.fillRect(x, y - 3, 1, 1)
      }
      if (dark) {
        const front = x + dir * (v.car ? 4 : 2), back = x - dir * (v.car ? 4 : 2)
        g.fillStyle = '#fff2b0'
        g.fillRect(front, y, 1, 1)
        g.globalAlpha = 0.25
        g.fillRect(front + (dir > 0 ? 1 : -5), y, 5, 1)
        g.globalAlpha = 1
        g.fillStyle = '#ff4040'
        g.fillRect(back, y, 1, 1)
      }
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
        const b = [{ x: 40 + r() * 240, y: 8 }]
        while (b.at(-1).y < 52) b.push({ x: b.at(-1).x + (r() - 0.5) * 12, y: b.at(-1).y + 4 + r() * 6 })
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

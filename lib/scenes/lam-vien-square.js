// Lâm Viên Square, Đà Lạt, from the other shore of Xuân Hương lake: the big yellow dã quỳ dome on its terrace with the
// stairs down to the plaza, the low glass leaf beside it, the green artichoke bud on the right; behind them the pine
// hill with villas, the brick tower of the old Lycée Yersin, radio masts; all of it mirrored in the lake, where swan
// boats go about. In front our own shore: a big pine, a bench with two people, a lamp, a tree and a bush that flower
// with the months (cherry in winter, jacaranda in spring, wild sunflower in autumn, hydrangea the rest of the year).
// East is on the left, so the sun rises there. An original drawing. A scene for lib/pixel-draw.js: build(env) -> { layers }.
import { H, HORIZON, SHORE, W, mix, ridge, rng, tint } from '../pixel-scene.js'
import { beacons, disc, dither, ellipse, frac, glints, glow, layer, lerp, mist, pine, reflection, rgb, ripple, shrub, windowsGlow, COATS } from '../pixel-kit.js'

const DOME = { x: 134, y: 99, a: 45, c: 35 } // the dome: middle, foot, half its width, its height
const LEAF = { x: 203, y: 100, a: 21, c: 10 } // the low glass leaf
const BUD = { x: 252, y: 107, w: 16, h: 39 } // the artichoke bud: middle, foot, half its width, its height
const near = (x) => 158 + Math.round(3.2 * Math.sin(x / 47 + 0.6) + 1.6 * Math.sin(x / 17) + (x > 214 ? (x - 214) * 0.035 : 0)) // our own shore's edge

// what flowers this month: the tree on the right, the bush at our feet
const season = (m) => (m === 11 || m < 2 ? { tree: ['#f29abf', '#ffc9de', '#d86a9a'], bush: ['#f4b81e', '#ffd95a'] } : m < 5 ? { tree: ['#9a7ae0', '#c4b0f6', '#7452c0'], bush: ['#7aa0ea', '#c0d0ff'] } : m > 8 ? { tree: null, bush: ['#f4b81e', '#ffd95a'] } : { tree: null, bush: ['#7aa0ea', '#f0a8d0'] })

// The dome, pixel by pixel: half an egg-round shell seen from the front. The flower's middle, a round blue skylight, leans
// towards the lake; petals sweep down from it to both sides, each ends in a point, and between the points one sees glass.
function domePixels(p, dark, glum) {
  const { a, c } = DOME, w = a * 2 + 1, h = c + 1, out = new Uint8ClampedArray(w * h * 4), LEAN = 0.4, EYE = 0.33, N = 5, SWEEP = 0.95
  const L = [-0.5, -0.55, 0.67], gold = rgb(p.bud), lit = rgb(mix(p.bud, '#fff3b8', 0.55)), deep = rgb(mix(p.bud, '#5a2e00', 0.5)), seam = rgb(mix(p.bud, '#2a1400', 0.72)), glass = rgb(mix(p.glass, '#0a3a44', 0.5)), pane = rgb(dark ? '#ffd98a' : mix(p.glass, '#d8fff4', 0.5)), sky = rgb(dark ? '#58b4ee' : '#49a8d8'), skyLit = rgb(dark ? '#c8eeff' : '#c4f0ff'), rim = rgb(mix('#f4f0e4', p.stone, 0.35))
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = (px - a) / a, z = (c - py) / c, q = 1 - x * x - z * z
    if (q < 0) continue
    const y = -Math.sqrt(q), nx = x / a, ny = y / a, nz = z / c, nl = Math.hypot(nx, ny, nz), diff = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / nl)
    // the same point as the flower sees it: how far from its middle, and which way (0 = towards us, both sides alike)
    const fz = z * Math.cos(LEAN) - y * Math.sin(LEAN), fy = y * Math.cos(LEAN) + z * Math.sin(LEAN), far = Math.acos(Math.min(1, fz)), way = Math.abs(Math.atan2(x, -fy))
    let col
    if (far < EYE - 0.035) {
      const rib = frac((way / Math.PI) * 9) < 0.16 || Math.abs(far - EYE * 0.55) < 0.022
      col = lerp(sky, skyLit, Math.min(1, diff * 0.9 + (x < -0.08 ? 0.25 : 0)))
      if (rib) col = lerp(col, rim, 0.55)
    } else if (far < EYE + 0.02) col = lerp(rim, [255, 255, 255], diff * 0.5)
    else {
      const s = ((way - SWEEP * (far - EYE)) * N) / Math.PI + 1, k = Math.floor(s), across = s - k // 0 at the petal's inner edge, 1 at its outer one
      const point = k <= 0 ? 0.03 + 0.5 * Math.min(1, way / Math.max(0.05, SWEEP * (far - EYE))) ** 2 : 0.05 + 0.4 * (1 - across) ** 1.6 // how high above the ground this petal ends here
      if (z < point - 0.02) {
        const u = Math.atan2(x, -y) * 9, d = frac(u + z * 5) < 0.2 || frac(u - z * 5) < 0.2
        col = dark ? lerp([255, 176, 74], pane, Math.max(0, 1 - z * 2.6)) : lerp(glass, pane, 0.1 + diff * 0.35)
        if (d) col = lerp(col, dark ? [150, 78, 26] : [225, 245, 240], dark ? 0.5 : 0.35)
        if (z < 0.05) col = lerp(col, [20, 24, 24], 0.45)
      } else {
        col = lerp(deep, gold, 0.4 + 0.6 * Math.min(1, across * 1.5))
        col = lerp(col, lit, Math.max(0, diff - 0.42) * 1.25)
        col = lerp(col, deep, Math.max(0, 0.5 - diff) * 0.9)
        if ((px + py * 2) % 4 === 0) col = lerp(col, deep, 0.16) // the small panes it is covered with
        if (across > 0.86 && far > EYE + 0.06) col = lerp(col, deep, 0.5) // the shadow under the next petal
        if (z < point + 0.045) col = lerp(col, lit, 0.55) // the bright hem
        else if (across < 0.13 && far > EYE + 0.04) col = seam
        if (dark) col = lerp(lerp(col, [40, 22, 30], glum), [255, 200, 104], Math.max(0, 0.62 - z) * 0.55) // lit from the ground
      }
    }
    out.set([col[0], col[1], col[2], 255], (py * w + px) * 4)
  }
  return { w, h, data: out }
}
// the bud: leaves of green and yellow glass wound round it in a spiral, the uppermost one stands up
function budPixels(p, dark, lamp) {
  const { w: R, h } = BUD, w = R * 2 + 3, out = new Uint8ClampedArray(w * (h + 1) * 4), of = (c, k, c2) => rgb(lamp ? mix(lamp, c2, k) : mix(p.glass, c, k)), g1 = of('#0f5a34', 0.35, '#141c30'), g2 = of('#b6c83a', lamp ? 0.25 : 0.62, '#fff8e0'), g3 = of('#0a2a20', 0.6, '#10142a'), hi = of('#f4ffd8', 0.72, '#ffffff')
  const half = (t) => R * (t < 0.62 ? Math.sin(Math.min(1, (t + 0.05) / 0.67) * 1.5708) ** 0.8 : 1 - 0.34 * ((t - 0.62) / 0.38) ** 2)
  for (let py = 0; py <= h; py++) for (let px = 0; px < w; px++) {
    const t = py / h, dx = px - R - 1 - (1 - t) ** 2 * 3.5, wd = half(t) + (frac(t * 5.1 + 0.2) > 0.72 && dx > 0 ? 1.2 : 0) // the leaves' tips stand off on the right
    if (Math.abs(dx) > wd) continue
    const u = Math.asin(Math.max(-1, Math.min(1, dx / (wd + 0.4)))), b = t * 5.4 - u * 0.62 - 0.25 * Math.cos(u * 1.2), k = Math.floor(b), f = b - k, leaf = Math.floor(u * 1.9 + k * 0.5 + 10), light = Math.max(0, 0.72 * Math.cos(u + 0.65) + 0.28 * (1 - t))
    let col = lerp(g1, (k + leaf) % 2 ? g2 : g1, 0.8)
    col = lerp(g3, col, 0.35 + 0.65 * light)
    if (f < 0.17) col = lerp(col, hi, 0.62 * (0.4 + light)) // the edge of a leaf
    else if (f > 0.84) col = lerp(col, g3, 0.6) // the shade under the next
    else if (frac(u * 3.8 + k * 0.5) < 0.14) col = lerp(col, g3, 0.35)
    if (t > 0.965) col = lerp(col, [30, 34, 30], 0.6)
    if (lamp) col = lerp(col, rgb(mix(lamp, '#ffffff', 0.35)), 0.1 + 0.3 * t * (1 - Math.abs(u) * 0.5))
    out.set([col[0], col[1], col[2], 255], (py * w + px) * 4)
  }
  return { w, h: h + 1, data: out }
}
// a picture made of numbers, put onto a layer
const stamp = (g, d, x, y) => {
  const c = layer(d.w, d.h), q = c.getContext('2d'), i = q.createImageData(d.w, d.h)
  i.data.set(d.data)
  q.putImageData(i, 0, 0)
  g.drawImage(c, x, y)
}

// a swan boat; `s` 0 small (far), 1 large (near); looks to the right, `flip` to the left
const SWAN = [
  ['..11', '...1', '1111', '.11.'],
  ['......33..', '.....1132.', '.....11...', '......1...', '.44...1...', '.441..11..', '1111111111', '.11111111.', '..000000..'],
]
function swan(g, x, y, s, flip, dark) {
  const m = SWAN[s], w = m[0].length, C = { 0: dark ? '#4a5070' : '#9fb4bc', 1: dark ? '#a8acc8' : '#ffffff', 2: '#f08a2a', 3: dark ? '#a8acc8' : '#ffffff', 4: dark ? '#7a3a4a' : '#e0504a' }
  m.forEach((row, j) => [...row].forEach((k, i) => {
    if (k === '.') return
    g.fillStyle = C[k]
    g.fillRect(x + (flip ? w - 1 - i : i), y - m.length + j, 1, 1)
  }))
}

// somebody who walks along our own shore, as large as the two on the bench; `y` = the ground under the feet
function walker(g, x, y, m, t, wet, dim) {
  const d = m.v < 0 ? -1 : 1, a = Math.sin(t * 5.2 + m.s), up = Math.abs(a) > 0.75 ? 0 : 1, top = y - 15 + up
  const put = (dx, dy, w, h, c) => {
    g.fillStyle = dim(c)
    g.fillRect(d > 0 ? x + dx : x - dx - w + 1, dy, w, h)
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.fillRect(x - 3, y, 8, 1)
  // legs: they swing past each other
  for (const [k, c] of [[-a, mix(m.legs, '#000000', 0.3)], [a, m.legs]]) {
    put(Math.round(1 + k * 0.8), y - 6, 2, 3, c)
    put(Math.round(1 + k * 1.9), y - 3, 2, 3, c)
    put(Math.round(1 + k * 1.9), y - 1, 3, 1, '#1c1c22')
  }
  put(0, top + 4, 4, 6, m.coat)
  put(0, top + 4, 1, 6, mix(m.coat, '#000000', 0.22))
  put(Math.round(1 - a * 1.4), top + 5, 1, 4, mix(m.coat, '#000000', 0.35)) // an arm
  if (m.scarf) put(0, top + 4, 4, 1, m.scarf)
  put(0, top, 4, 4, '#241a18')
  put(2, top + 1, 2, 3, '#e8bf9a')
  if (m.hat) {
    // a nón lá
    put(1, top - 2, 2, 1, '#f0e2b0')
    put(0, top - 1, 4, 1, '#e8d8a0')
    put(-1, top, 6, 1, '#d2bf84')
  }
  if (m.pole) {
    // the pole over the shoulder bends with each step, flowers from the gardens in the baskets
    const sag = Math.round(a * 0.7)
    put(-9, top + 3, 22, 1, '#8a6a3a')
    for (const [bx, c] of [[-11, ['#f29abf', '#ffffff', '#e05a7a']], [10, ['#f4b81e', '#ffe08a', '#e8803a']]]) {
      put(bx + 2, top + 4, 1, 4 + sag, '#6a5a3a')
      put(bx, top + 10 + sag, 5, 3, '#a8814a')
      put(bx, top + 10 + sag, 5, 1, '#c8a064')
      for (let i = 0; i < 5; i++) put(bx + i, top + 8 + sag + (i % 2), 1, 2, i % 2 ? '#4a8a4a' : c[i % 3])
    }
  }
  if (wet) {
    put(2, top - 5, 1, 10, '#4a4a52')
    for (let i = 0; i < 4; i++) put(-4 + i, top - 4 - i, 13 - i * 2, 1, i === 3 ? mix(m.brolly, '#ffffff', 0.25) : m.brolly)
  }
}
// a brown dog that trots beside them
function dog(g, x, y, left, t, dim) {
  const a = Math.sin(t * 9), put = (dx, dy, w, h, c) => {
    g.fillStyle = dim(c)
    g.fillRect(left ? x - dx - w + 1 : x + dx, dy, w, h)
  }
  g.fillStyle = 'rgba(0,0,0,0.22)'
  g.fillRect(x - (left ? 7 : 0), y, 8, 1)
  for (const [dx, k] of [[0, a], [1, -a], [5, -a], [6, a]]) put(dx + Math.round(k * 0.7), y - 2, 1, 2, '#8a5a34')
  put(0, y - 5, 7, 3, '#b87a48')
  put(1, y - 3, 5, 1, '#e8d2b0')
  put(6, y - 7, 3, 3, '#b87a48')
  put(8, y - 5, 2, 1, '#e8d2b0')
  put(6, y - 8, 1, 2, '#7a4a28')
  put(-1, y - 6 - (a > 0 ? 1 : 0), 1, 2, '#b87a48')
}

function build({ p, phase, dark, look, wet }) {
  const r = rng(1584071) // Đà Lạt's id: the same square every time
  const gl = look.gloom, T = (c, k) => tint(c, phase, gl, k), night = phase === 'night', flowers = season(new Date().getMonth())
  const windows = [], shoreLights = [] // what shines on the far side: { x, y, c, len, a }

  // ---- far away: pale hills, then the long pine hill behind the square, dark, with single trees standing out of it
  const back = layer(), g = back.getContext('2d')
  const far = ridge(37, W, 55, 6), hill = ridge(23, W, 0, 5).map((n, x) => Math.round(55 + n - 7 * Math.exp(-(((x - 120) / 95) ** 2)) + 6 * Math.exp(-(((x - 214) / 26) ** 2)) - 3 * Math.exp(-(((x - 300) / 30) ** 2))))
  g.fillStyle = mix(p.far, p.skyBottom, 0.35)
  far.forEach((y, x) => g.fillRect(x, y - 4, 1, SHORE - y))
  for (let x = 0; x < W; x++) {
    g.fillStyle = mix(p.pines, p.far, 0.3)
    g.fillRect(x, hill[x], 1, SHORE - hill[x])
  }
  const rowOf = (base, col, size, step) => {
    for (let x = -3; x < W + 3; x += step + Math.floor(r() * step)) {
      const y = base(Math.max(0, Math.min(W - 1, x))), s = size + Math.floor(r() * 3)
      g.fillStyle = mix(col, r() < 0.5 ? '#000000' : p.far, 0.12 + r() * 0.12)
      if (r() < 0.22) pine(g, x, y - s + 1, s + 2)
      else {
        // the three-needled pine of the highlands: a bare stem, the crown in a few flat clouds, never the same twice
        g.fillRect(x, y - s + 1, 1, s + 1)
        for (let j = 0, top = y - s; j < 3; j++) ellipse(g, x + Math.round((r() - 0.5) * 2.6), top + j * 1.4, 1.2 + r() * 1.6 - (j === 0 ? 0.5 : 0), 0.9)
      }
    }
  }
  rowOf((x) => hill[x] + 1, mix(p.pines, p.far, 0.3), 5, 2)
  rowOf((x) => hill[x] + 4, mix(p.pines, p.far, 0.18), 4, 3)
  // the slope below: rows of tree crowns, lighter towards the lake
  for (let k = 0; k < 6; k++) {
    const c = mix(mix(p.pines, p.far, 0.2 - k * 0.03), p.near, k * 0.11)
    for (let x = -2; x < W + 2; x += 3) {
      const y = hill[Math.max(0, Math.min(W - 1, x))] + 6 + k * 6 + Math.floor(r() * 4)
      if (y > SHORE - 9) continue
      g.fillStyle = mix(c, '#000000', 0.16)
      disc(g, x, y + 1, 2 + Math.floor(r() * 2))
      g.fillStyle = r() < 0.3 ? mix(c, '#ffffff', dark ? 0.05 : 0.12) : c
      disc(g, x, y, 1 + Math.floor(r() * 2))
    }
  }

  // ---- villas among the trees, more of them on the right where the town begins
  const walls = ['#ffffff', '#f6ead2', '#f3d9d2', '#f4e7b0', '#e6e6ea'], roofs = ['#c8643c', '#d9773f', '#b0473a', '#8a8f99', '#c25a3a']
  const villa = (x, base, w, h) => {
    const wall = mix(walls[Math.floor(r() * walls.length)], p.wall, 0.6), roof = mix(roofs[Math.floor(r() * roofs.length)], p.roof, 0.5), rows = Math.max(1, Math.round(w / 3.4))
    g.fillStyle = wall
    g.fillRect(x, base - h, w, h)
    g.fillStyle = mix(wall, '#1a1e30', 0.28)
    g.fillRect(x + w - Math.max(1, Math.round(w / 5)), base - h, Math.max(1, Math.round(w / 5)), h)
    for (let k = 0; k < rows; k++) {
      g.fillStyle = mix(roof, '#ffffff', 0.12)
      g.fillRect(x - 1 + k, base - h - 1 - k, Math.ceil((w + 2 - k * 2) / 2), 1)
      g.fillStyle = mix(roof, '#1a1020', 0.25)
      g.fillRect(x - 1 + k + Math.ceil((w + 2 - k * 2) / 2), base - h - 1 - k, Math.floor((w + 2 - k * 2) / 2), 1)
    }
    for (let y = base - h + 1; y < base - 1; y += 2) for (let wx = x + 1; wx < x + w - 1; wx += 2) {
      g.fillStyle = mix(wall, '#20263a', 0.55)
      g.fillRect(wx, y, 1, 1)
      if (r() < 0.55) windows.push({ x: wx, y, seed: r() * 100, warm: r() })
    }
  }
  for (const [n, x0, x1, y0, y1] of [[7, 4, 66, 72, 92], [5, 182, 232, 70, 88], [13, 262, 316, 68, 96]]) {
    const L = Array.from({ length: n }, () => ({ x: Math.round(x0 + r() * (x1 - x0)), y: Math.round(y0 + r() * (y1 - y0)), w: 5 + Math.floor(r() * 6), h: 3 + Math.floor(r() * 4) })).sort((a, b) => a.y - b.y)
    for (const v of L) {
      villa(v.x, v.y, v.w, v.h)
      g.fillStyle = mix(p.near, p.pines, 0.45)
      disc(g, v.x - 2, v.y, 2)
      disc(g, v.x + v.w + 1, v.y + 1, 2)
    }
  }
  // the old Lycée Yersin on its hill: a long curved house of brick, its slender tower with a pointed roof
  {
    const brick = mix(T('#a8573c'), p.far, 0.16), x = 50, y = 71
    g.fillStyle = brick
    g.fillRect(x - 21, y - 5, 40, 6)
    g.fillStyle = mix(brick, '#ffffff', 0.22)
    g.fillRect(x - 21, y - 5, 40, 1)
    g.fillStyle = mix(brick, '#20141a', 0.5)
    for (let k = -19; k < 18; k += 3) {
      g.fillRect(x + k, y - 3, 1, 3)
      if (r() < 0.5) windows.push({ x: x + k, y: y - 3, seed: r() * 100, warm: r() })
    }
    g.fillStyle = brick
    g.fillRect(x + 7, y - 24, 4, 25)
    g.fillStyle = mix(brick, '#20141a', 0.35)
    g.fillRect(x + 10, y - 24, 1, 25)
    g.fillStyle = mix(T('#5a4a52'), p.far, 0.2)
    for (let k = 0; k < 7; k++) g.fillRect(x + 9 - Math.round((k + 1) * 0.36), y - 31 + k, Math.max(1, Math.round((k + 1) * 0.7)), 1)
    g.fillStyle = mix(p.wall, '#ffffff', 0.2)
    g.fillRect(x + 8, y - 21, 2, 2) // its clock
    windows.push({ x: x + 8, y: y - 21, w: 2, h: 2, seed: 3, warm: 1 })
  }
  // radio masts: red and white, braced, a red light on top
  const masts = [{ x: 281, top: 20, base: 62 }, { x: 306, top: 34, base: 60 }]
  for (const m of masts) for (let y = m.top; y <= m.base; y++) {
    const half = Math.round(((y - m.top) / (m.base - m.top)) * 2.4)
    g.fillStyle = mix(Math.floor((y - m.top) / 7) % 2 ? '#e8e6e6' : '#d0483c', p.far, dark ? 0.55 : 0.2)
    g.fillRect(m.x - half, y, 1, 1)
    g.fillRect(m.x + half, y, 1, 1)
    if ((y - m.top) % 4 === 0) g.fillRect(m.x - half, y, half * 2 + 1, 1)
  }

  // ---- the square: the terrace with its wall, lawns that fall to the right, the plaza, the road and the promenade
  const plaza = layer(), f = plaza.getContext('2d'), stone = mix(p.stone, '#ffffff', dark ? 0 : 0.12)
  for (let x = 40; x < W; x++) {
    const top = Math.round(x < 186 ? 99 : 99 + ((x - 186) / 60) * 5), left = Math.min(1, (x - 40) / 12)
    f.fillStyle = x < 186 ? stone : mix(p.grass, p.near, 0.25)
    f.fillRect(x, top, 1, SHORE - top)
    f.fillStyle = x < 186 ? mix(stone, '#30343e', 0.3) : mix(p.grass, '#ffffff', dark ? 0.03 : 0.14)
    if (left >= 1) f.fillRect(x, top + (x < 186 ? 2 : 0), 1, x < 186 ? 3 : 1)
  }
  f.fillStyle = stone // white paths that wind down the lawn
  for (let x = 186; x < 300; x++) f.fillRect(x, Math.round(103 + 2.4 * Math.sin((x - 186) / 15)), 1, 1)
  // the great stairs, pink in the middle; seats of stone fan out beside them
  for (let y = 0; y < 6; y++) for (let x = -22 - y; x <= 22 + y; x++) {
    f.fillStyle = Math.abs(x) < 6 ? mix(T('#d89a8c'), stone, y % 2 ? 0.25 : 0.05) : Math.abs(x) < 16 ? mix(stone, '#4a4e5a', y % 2 ? 0.42 : 0.24) : mix(stone, '#ffffff', y % 2 ? 0.02 : 0.12)
    f.fillRect(DOME.x + x, 100 + y, 1, 1)
  }
  f.fillStyle = mix(stone, '#ffffff', dark ? 0.02 : 0.1)
  f.fillRect(44, 106, 200, 2)
  for (const x of [66, 80, 94, 176]) { // planters with round shrubs on the terrace
    f.fillStyle = mix(stone, '#30343e', 0.35)
    f.fillRect(x - 3, 98, 7, 1)
    shrub(f, x, 96, 2, mix(p.grass, p.pines, 0.35), dark)
  }
  f.fillStyle = p.road // the road along the lake, then grass and a kerb
  f.fillRect(0, 108, W, 2)
  f.fillStyle = mix(p.grass, p.near, 0.3)
  f.fillRect(0, 110, W, 2)
  f.fillStyle = mix(stone, '#30343e', 0.35)
  f.fillRect(0, SHORE - 1, W, 1)

  // the glass leaf: a low shell, higher on the left, white ribs
  for (let y = 0; y <= LEAF.c; y++) for (let x = -LEAF.a; x <= LEAF.a; x++) {
    const u = x / LEAF.a, top = LEAF.c * Math.sqrt(Math.max(0, 1 - ((u + 0.18) / (u < -0.18 ? 0.82 : 1.18)) ** 2))
    if (y > top) continue
    const rib = (x + y * 2 + 40) % 7 === 0 || (x - y * 2 + 60) % 7 === 0, c = lerp(rgb(mix(p.glass, '#0c4a4a', 0.4)), rgb(mix(p.glass, '#dffff6', 0.6)), dark ? 0.35 : 0.15 + 0.5 * Math.max(0, -u + y / LEAF.c - 0.2))
    const k = rib ? lerp(c, [230, 246, 240], 0.4) : y > top - 1 ? lerp(c, [240, 250, 246], 0.6) : c
    f.fillStyle = `rgb(${k.map(Math.round).join()})`
    f.fillRect(LEAF.x + x, LEAF.y - y, 1, 1)
  }
  // the dome with a dark ring of shrubs at its foot, the letters of the town in front of it, the bud
  const d = domePixels(p, dark, night ? 0.24 : 0.08), b = budPixels(p, dark), LED = ['#4fe07a', '#3fc8f0', '#9a6cf8', '#f864b8', '#f8b83c'], glowing = dark ? LED.map((c) => { const q = layer(b.w, b.h); stamp(q.getContext('2d'), budPixels(p, dark, c), 0, 0); return q }) : []
  stamp(f, d, DOME.x - DOME.a, DOME.y - DOME.c)
  for (let x = -DOME.a - 3; x <= DOME.a + 3; x += 3) shrub(f, DOME.x + x, DOME.y - 1, 1, mix(p.grass, p.pines, 0.5), dark)
  f.fillStyle = mix(stone, '#ffffff', 0.2)
  f.fillRect(DOME.x - DOME.a - 5, DOME.y + 1, DOME.a * 2 + 11, 1)
  f.fillStyle = '#000000'
  f.globalAlpha = 0.22
  ellipse(f, BUD.x + 5, BUD.y, BUD.w + 3, 1)
  f.globalAlpha = 1
  // trees of the promenade; they leave the view to the square free
  for (const [x0, x1] of [[-2, 58], [222, 236], [272, 322]]) for (let x = x0; x < x1; x += 5 + Math.floor(r() * 4)) {
    const s = 3 + Math.floor(r() * 3)
    f.fillStyle = mix(p.pines, '#000000', 0.1)
    if (r() < 0.4) pine(f, x, 109 - s * 3, s * 3)
    else {
      f.fillRect(x, 105, 1, 5)
      shrub(f, x, 105 - s, s, mix(p.near, p.pines, 0.2 + r() * 0.4), dark)
    }
  }
  // lamps along the promenade: posts by day, light and its long streak on the water after dark
  for (let x = 12; x < W; x += 26) {
    f.fillStyle = mix(stone, '#20242e', 0.6)
    f.fillRect(x, 103, 1, 7)
    shoreLights.push({ x, y: 102, c: '#ffd9a0', len: 34, a: 0.62 })
  }

  // ---- the lake: the sky in it, lighter towards the far side, then the far side upside down
  const water = phase === 'dusk' || phase === 'dawn' ? tint('#5a6488', 'day', gl) : T('#54786a'), lake = layer(), w = lake.getContext('2d')
  const A = rgb(mix(mix(water, p.skyBottom, phase === 'dusk' || phase === 'dawn' ? 0.42 : 0.55), '#ffffff', dark ? 0 : 0.05)), B = rgb(mix(mix(water, p.skyTop, 0.42), '#06121a', 0.18))
  for (let y = SHORE; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(1, (y - SHORE) / 46), q = Math.floor(k * 7) / 7, c = lerp(A, B, dither(x, y, k * 7 - Math.floor(k * 7)) ? Math.min(1, q + 1 / 7) : q)
    w.fillStyle = `rgb(${c.map(Math.round).join()})`
    w.fillRect(x, y, 1, 1)
  }
  // the bud stands on a layer of its own: after dark its lamps change colour, and so does what the water shows of it
  const budDay = layer()
  stamp(budDay.getContext('2d'), b, BUD.x - BUD.w - 1, BUD.y - BUD.h)
  const sunk = glowing.map((c) => {
    const o = layer(b.w, b.h), v = o.getContext('2d')
    for (let y = 0; y < b.h; y++) {
      v.globalAlpha = 0.62 * (1 - y / b.h) + 0.12
      v.drawImage(c, 0, b.h - 1 - y, b.w, 1, 0, y, b.w, 1)
    }
    return o
  })
  const refl = reflection(dark ? [back, plaza] : [back, plaza, budDay], SHORE, mix(water, p.skyBottom, 0.22), { k: 0.3, fade: 0.9 })
  const waves = Array.from({ length: 90 }, () => ({ x: r() * W, y: SHORE + 3 + r() ** 0.8 * 44, l: 2 + Math.floor(r() * 7), s: r() * 6 }))

  // ---- our own shore: a kerb of stones, grass, a path of slabs
  const front = layer(), trees = layer(), lawn = mix(p.grass, p.near, 0.35)
  let n = front.getContext('2d')
  for (let x = 0; x < W; x++) {
    const y = near(x)
    n.fillStyle = mix(p.stone, '#20242c', (Math.floor(x / 5) * 7) % 3 ? 0.42 : 0.3)
    n.fillRect(x, y, 1, 2)
    n.fillStyle = lawn
    n.fillRect(x, y + 2, 1, H - y)
    const path = 173 + Math.round(1.5 * Math.sin(x / 60))
    n.fillStyle = mix(p.stone, '#2a2c34', (x + 3) % 19 === 0 ? 0.5 : 0.22 + ((Math.floor((x + 3) / 19) * 13) % 5) * 0.02)
    n.fillRect(x, path, 1, H - path)
    n.fillStyle = mix(p.stone, '#1a1c22', 0.55)
    n.fillRect(x, path, 1, 1)
  }
  for (let k = 0; k < 420; k++) {
    const x = Math.floor(r() * W), y = near(x) + 3 + Math.floor(r() * 11)
    n.fillStyle = mix(lawn, r() < 0.5 ? '#ffffff' : '#000000', dark ? 0.06 + r() * 0.1 : 0.08 + r() * 0.16)
    n.fillRect(x, y, 1, 1 + Math.floor(r() * 2))
  }
  // a bush in flower at the water, left of the bench and on the far right
  const bush = (x, y, k) => {
    for (let i = 0; i < k * 9; i++) shrub(n, x + (r() - 0.5) * k * 6.6, y - r() * k * 2.8 * (1 - ((i % 9) / 9 - 0.5) ** 2), 2 + Math.floor(r() * 2), mix(p.grass, p.pines, 0.45 + r() * 0.3), dark)
    for (let i = 0; i < k * 7; i++) {
      const fx = Math.round(x + (r() - 0.5) * k * 6.4), fy = Math.round(y - 1 - r() * k * 2.9), c = T(flowers.bush[i % 3 ? 0 : 1], 0.8)
      n.fillStyle = c
      n.fillRect(fx - 1, fy, 3, 1)
      n.fillRect(fx, fy - 1, 1, 3)
      n.fillStyle = mix(c, '#5a3000', 0.45)
      n.fillRect(fx, fy, 1, 1)
    }
  }
  bush(66, 168, 4)
  bush(290, 172, 6)
  // the bench with two people who look over the water, a bicycle against the lamp post
  const bx = 118, by = 166
  n.fillStyle = 'rgba(0,0,0,0.25)'
  n.fillRect(bx - 1, by + 5, 24, 1)
  const dim = (c) => T(c, 0.75) // things on our own shore, in this light
  const wood = T('#3f7a5a'), sit = (x, coat, hair) => {
    n.fillStyle = T(hair)
    n.fillRect(x, by - 9, 3, 3)
    n.fillStyle = T('#e8bf9a')
    n.fillRect(x + (x > bx + 10 ? 0 : 2), by - 7, 1, 1)
    n.fillStyle = T(coat)
    n.fillRect(x - 1, by - 6, 5, 5)
  }
  sit(bx + 6, '#d8574e', '#2a1c18')
  sit(bx + 12, '#4a78b8', '#1c1a20')
  for (const y of [by - 3, by - 1]) {
    n.fillStyle = mix(wood, '#ffffff', dark ? 0.05 : 0.16)
    n.fillRect(bx, y, 22, 1)
  }
  n.fillStyle = wood
  n.fillRect(bx - 1, by + 1, 24, 1)
  n.fillStyle = mix(wood, '#101418', 0.5)
  for (const x of [bx + 1, bx + 20]) n.fillRect(x, by - 4, 1, 9)
  const lx = 206, lamp = { x: lx, y: 128 }
  n.fillStyle = T('#2c3a38', 0.6)
  n.fillRect(lx, 130, 1, 41)
  n.fillRect(lx - 1, 168, 3, 3)
  n.fillRect(lx - 2, 130, 5, 1)
  n.fillRect(lx - 1, 124, 3, 1)
  n.fillStyle = dark ? '#ffe9b8' : mix('#f4f4ec', p.stone, 0.3)
  n.fillRect(lx - 2, 125, 5, 5)
  {
    const c = T('#c84a3a'), k = T('#22262a', 0.5), x = lx + 6, y = 168
    for (const o of [0, 11]) for (let a = 0; a < 12; a++) {
      n.fillStyle = k
      n.fillRect(Math.round(x + o + 3.2 * Math.cos((a / 12) * 6.283)), Math.round(y + 3.2 * Math.sin((a / 12) * 6.283)), 1, 1)
    }
    n.fillStyle = c
    for (let i = 0; i <= 5; i++) n.fillRect(x + 3 + i, y - 4, 1, 1), n.fillRect(x + i, y - i, 1, 1), n.fillRect(x + 4 + Math.round(i / 5), y - i, 1, 1)
    for (let i = 0; i <= 4; i++) n.fillRect(x + 9 + Math.round(i / 2), y - 6 + i + 1, 1, 1)
    n.fillStyle = k
    n.fillRect(x + 2, y - 6, 3, 1)
    n.fillRect(x + 8, y - 7, 3, 1)
    n.fillStyle = T('#a8814a')
    n.fillRect(x + 10, y - 6, 4, 2) // a basket
  }

  // ---- the two trees stand between us and the path: people pass behind them
  n = trees.getContext('2d')
  // the big pine on the left: a trunk of plates, branches that hang into the picture, needles in clouds
  const bark = T('#5a4436'), needles = mix(p.pines, '#000000', dark ? 0.15 : 0.05)
  for (let y = 0; y < H; y++) {
    const x = Math.round(13 + 2.4 * Math.sin(y / 40) - y * 0.022), half = 3 + Math.round((y / H) ** 2 * 2.6)
    for (let k = -half; k <= half; k++) {
      const plate = (Math.floor((y + k * 2) / 6) + k) % 3
      n.fillStyle = mix(bark, k < -half / 2 ? '#ffffff' : '#000000', k < -half / 2 ? (dark ? 0.04 : 0.14) : 0.12 + (k / half) * 0.22 + (plate === 0 ? 0.16 : 0))
      n.fillRect(x + k, y, 1, 1)
    }
  }
  const tuft = (x, y, s, c) => {
    for (let k = 0; k < s * 9; k++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * s
      n.fillStyle = mix(c, r() < 0.35 ? '#ffffff' : '#000000', r() * (dark ? 0.12 : 0.2))
      n.fillRect(Math.round(x + Math.cos(a) * d * 1.7), Math.round(y + Math.sin(a) * d * 0.62), 2, 1)
    }
  }
  const branch = (x0, y0, x1, y1, sag, s) => {
    const N = Math.round(Math.abs(x1 - x0) / 1.2)
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * Math.sin(t * 3.1416)
      n.fillStyle = mix(bark, '#000000', 0.25)
      n.fillRect(Math.round(x), Math.round(y), 2, t < 0.4 ? 2 : 1)
      if (t > 0.22 && i % 5 === 0) tuft(x + (r() - 0.5) * 6, y - 1 + (r() - 0.35) * 5, s * (0.7 + r() * 0.5), needles)
    }
    tuft(x1, y1, s, needles)
  }
  branch(14, 40, 74, 22, -5, 5)
  branch(13, 22, 104, 6, -3, 6)
  branch(12, 60, 34, 51, -3, 4)
  branch(12, 52, -8, 44, 0, 5)
  branch(14, 8, 62, -2, 0, 6)

  // ---- the tree on the right that flowers with the months: a dark stem at the edge, twigs across the corner
  const stem = T('#4a3630'), petal = flowers.tree ?? [mix(p.near, '#ffffff', dark ? 0.02 : 0.1), mix(p.near, '#e8ff9a', dark ? 0.08 : 0.3), mix(p.near, '#000000', 0.25)]
  const blooms = [], twig = (x0, y0, x1, y1, wide, k) => {
    const N = Math.round(Math.hypot(x1 - x0, y1 - y0))
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = x0 + (x1 - x0) * t + Math.sin(t * 9 + x0) * 0.8, y = y0 + (y1 - y0) * t + Math.sin(t * 7 + y0) * 0.8
      n.fillStyle = mix(stem, i % 3 ? '#000000' : '#ffffff', 0.1)
      n.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(wide * (1 - t * 0.6))), Math.max(1, Math.round(wide * (1 - t * 0.6))))
      if (k && t > 0.18) for (let j = 0; j < k; j++) if (r() < 0.62) blooms.push([x + (r() - 0.5) * 9, y + (r() - 0.5) * 7])
    }
  }
  twig(316, 178, 311, 70, 6, 0)
  twig(311, 72, 318, -4, 5, 1)
  twig(311, 74, 262, 30, 3, 2)
  twig(300, 62, 250, 58, 2, 2)
  twig(288, 52, 270, 8, 2, 2)
  twig(314, 40, 288, 4, 2, 2)
  for (const [x, y] of blooms) {
    const c = petal[Math.floor(r() * 3)]
    n.fillStyle = flowers.tree ? T(c, 0.8) : c
    if (r() < 0.55) n.fillRect(Math.round(x) - 1, Math.round(y), 3, 1), n.fillRect(Math.round(x), Math.round(y) - 1, 1, 3)
    else n.fillRect(Math.round(x), Math.round(y), 2, 1)
  }
  const loose = flowers.tree && !gl ? Array.from({ length: 9 }, () => ({ x: 250 + r() * 70, y: r() * 60, v: 5 + r() * 5, s: r() * 6 })) : []

  // ---- what moves
  const folk = Array.from({ length: wet ? 7 : night ? 14 : 30 }, (_, i) => ({ x: 70 + r() * 150, y: i % 4 ? 107 : 99, v: (r() - 0.5) * 1.6, c: COATS[Math.floor(r() * COATS.length)], s: r() * 9 }))
  // who walks along our own shore: someone from the flower gardens with two baskets on a pole, a pair of friends, a dog
  const near2 = [
    { x: 236, v: 3.1, coat: '#8a5ab0', legs: '#2c2c3a', brolly: '#e05a5a', s: 0, hat: true, pole: !wet },
    { x: 60, v: -2.6, coat: '#f2c230', legs: '#35507a', brolly: '#5a8ae0', s: 2, scarf: '#d8574e' },
    { x: 72, v: -2.6, coat: '#4f9a7c', legs: '#4a3a34', brolly: '#f0b040', s: 3.4 },
    { x: 86, v: -2.6, s: 1, dog: true },
  ]
  const cars = Array.from({ length: 7 }, (_, i) => ({ x: r() * (W + 40), v: (i % 2 ? 1 : -1) * (7 + r() * 6), c: ['#e8e8ec', '#d0483c', '#f2b830', '#4a78b8', '#50a070'][i % 5], bike: i % 3 === 0 }))
  const boats = wet || night ? [] : [{ x: 176, y: 141, s: 1, v: 1.5, w: 34, q: 0 }, { x: 78, y: 134, s: 1, v: -1.1, w: 26, q: 2 }, { x: 232, y: 125, s: 0, v: 0.8, w: 20, q: 4 }, { x: 120, y: 121, s: 0, v: -0.7, w: 24, q: 1 }]
  const kites = phase === 'day' && !wet ? [{ x: 92, y: 40, c: '#e8503c', s: 0 }, { x: 172, y: 34, c: '#4a8ae0', s: 2.4 }] : []
  const halo = (q, x, y, rx, ry, c, a) => {
    q.fillStyle = c
    q.globalAlpha = a / 7
    for (let i = 7; i > 0; i--) ellipse(q, x, y, (rx * i) / 7, (ry * i) / 7)
    q.globalAlpha = 1
  }
  // the bud's lamps: colour i, and how far it has gone over to the next one, j
  const shift = (t) => {
    const k = frac(t / 7 / LED.length) * LED.length, i = Math.floor(k) % LED.length
    return { i, j: (i + 1) % LED.length, more: Math.max(0, (k - i - 0.6) / 0.4) }
  }
  const led = (t) => {
    const { i, j, more } = shift(t)
    return mix(LED[i], LED[j], more)
  }
  const streak = (q, t, x, c, len, a, wide = 1) => {
    q.fillStyle = c
    for (let y = SHORE + 1; y < SHORE + len; y++) {
      const k = (y - SHORE) / len, on = Math.sin(y * 1.7 + t * 2.6 + x) + Math.sin(y * 0.6 - t * 1.7 + x * 0.3)
      if (on < -0.7) continue
      q.globalAlpha = a * (1 - k) ** 1.2 * (0.55 + 0.45 * Math.min(1, Math.max(0, on)))
      const w2 = wide + Math.round(k * 2)
      q.fillRect(Math.round(x - w2 / 2 + Math.sin(y * 0.8 + t * 1.9) * (0.4 + k)), y, w2, 1)
    }
    q.globalAlpha = 1
  }
  const fogA = look.fog * (phase === 'day' ? 0.12 : phase === 'dawn' ? 0.4 : 0.2)
  return {
    layers: [
      back,
      (q, t) => {
        if (dark) windowsGlow(q, t, windows)
        beacons(q, t, masts.map((m) => ({ x: m.x, y: m.top - 1 })), dark)
        mist(q, t, [[66, 4, 2], [78, 5, -1.5]], p.fog, fogA * 0.8)
        if (!dark && !wet) for (let k = 0; k < 7; k++) {
          // herons on their way to the reeds, in a loose line
          const x = Math.round(((t * 5 + 60) % 520) - 60 - Math.ceil(k / 2) * 6), y = Math.round(44 - ((t * 5 + 60) % 520) * 0.05 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2), up = Math.sin(t * 5 + k * 1.3) > 0
          q.fillStyle = mix(p.skyTop, '#20303c', 0.55)
          q.fillRect(x, y, 1, 1)
          q.fillRect(x - 1, y + (up ? -1 : 0), 1, 1)
          q.fillRect(x + 1, y + (up ? -1 : 0), 1, 1)
        }
        for (const k of kites) {
          const x = Math.round(k.x + Math.sin(t * 0.5 + k.s) * 7), y = Math.round(k.y + Math.sin(t * 0.8 + k.s) * 4)
          q.fillStyle = k.c
          for (let j = -2; j < 4; j++) q.fillRect(x - (j < 0 ? 2 + j : j < 3 ? 2 - Math.round(j * 0.7) : 0), y + j, 1 + 2 * (j < 0 ? 2 + j : j < 3 ? 2 - Math.round(j * 0.7) : 0), 1)
          q.fillStyle = mix(k.c, '#ffffff', 0.5)
          q.fillRect(x, y - 2, 1, 5)
          for (let j = 4; j < 9; j++) q.fillRect(x + Math.round(Math.sin(t * 3 + j) * 0.9), y + j, 1, 1)
        }
      },
      plaza,
      budDay,
      (q, t) => {
        // cars and motorbikes on the lake road, people on the plaza and the terrace
        for (const c of cars) {
          const x = Math.round((((c.x + t * c.v) % (W + 40)) + W + 40) % (W + 40)) - 20
          q.fillStyle = dark ? mix(c.c, '#10121c', 0.45) : c.c
          if (c.bike) q.fillRect(x, 107, 2, 2)
          else q.fillRect(x, 108, 5, 1), q.fillRect(x + 1, 107, 3, 1)
          if (dark) {
            q.fillStyle = '#fff4c8'
            q.fillRect(c.v > 0 ? x + 5 : x - 1, 108, 1, 1)
            q.fillStyle = '#ff5a4a'
            q.fillRect(c.v > 0 ? x - 1 : x + 5, 108, 1, 1)
          }
        }
        for (const m of folk) {
          const x = Math.round(m.x + Math.sin(t * 0.12 * m.v + m.s) * 12)
          q.fillStyle = dark ? '#2a2a34' : '#3a3a48'
          q.fillRect(x, m.y - 1, 1, 1)
          q.fillStyle = dark ? mix(m.c, '#10121c', 0.35) : m.c
          q.fillRect(x, m.y - 2, 1, 1)
          if (wet) q.fillRect(x - 1, m.y - 3, 3, 1)
        }
        if (dark) {
          // the dome glows warm, its skylight blue; the bud changes its colour slowly
          const pulse = 0.85 + 0.15 * Math.sin(t * 0.8), c = led(t)
          halo(q, DOME.x, DOME.y - 12, DOME.a + 26, DOME.c + 6, '#ffc25e', 0.34 * pulse)
          halo(q, DOME.x, DOME.y - DOME.c + 3, 24, 9, '#7fd0ff', 0.4 * pulse)
          halo(q, BUD.x, BUD.y - 18, BUD.w + 18, 34, c, 0.3)
          const { i, j, more } = shift(t)
          q.drawImage(glowing[i], BUD.x - BUD.w - 1, BUD.y - BUD.h)
          q.globalAlpha = more
          if (more) q.drawImage(glowing[j], BUD.x - BUD.w - 1, BUD.y - BUD.h)
          q.globalAlpha = 1
          for (const l of shoreLights) glow(q, l.x, l.y, 3, '#ffcf8a', 0.3), (q.fillStyle = '#fff0c8'), q.fillRect(l.x, l.y, 1, 1)
        }
      },
      lake,
      (q, t) => {
        q.globalAlpha = night ? 0.7 : 0.82
        ripple(q, refl, SHORE, t, wet || gl > 0.4 ? 1.5 : 0.8, 164)
        q.globalAlpha = 1
        // small waves: a dark line under a light one
        for (const v of waves) {
          const x = Math.round(v.x + Math.sin(t * 0.5 + v.s) * 3)
          q.globalAlpha = 0.2 + 0.14 * Math.sin(t * 1.3 + v.s * 3)
          q.fillStyle = mix(p.skyBottom, '#ffffff', 0.35)
          q.fillRect(x, Math.round(v.y), v.l, 1)
          q.fillStyle = '#04141a'
          q.fillRect(x + 1, Math.round(v.y) + 1, v.l, 1)
        }
        q.globalAlpha = 1
        if (dark) {
          for (const l of shoreLights) streak(q, t, l.x, l.c, l.len, l.a)
          streak(q, t, DOME.x - 16, '#ffd06a', 40, 0.4, 9)
          streak(q, t, DOME.x + 14, '#ffd06a', 38, 0.36, 9)
          const { i, j, more } = shift(t)
          for (const [c, a] of [[sunk[i], 1 - more], [sunk[j], more]]) for (let y = 0; a > 0.02 && y < b.h; y++) {
            const at = 2 * SHORE - BUD.y + y
            q.globalAlpha = a
            q.drawImage(c, 0, y, b.w, 1, BUD.x - BUD.w - 1 + Math.round(Math.sin(at * 0.9 + t * 2.2) * 0.8 + Math.sin(at * 0.31 - t * 1.3) * 0.5), at, b.w, 1)
          }
          q.globalAlpha = 1
          streak(q, t, BUD.x, led(t), 40, 0.3, 9)
        } else glints(q, t, { y0: SHORE + 4, y1: 156, color: '#ffffff', n: 46, seed: 3, a: gl ? 0.12 : 0.34 })
        for (const v of boats) {
          const x = Math.round(v.x + Math.sin(t * 0.05 * v.v + v.q) * v.w), left = Math.cos(t * 0.05 * v.v + v.q) * v.v < 0, wd = v.s ? 10 : 4
          q.globalAlpha = 0.35
          q.fillStyle = dark ? '#8a90b8' : '#ffffff'
          for (let k = 1; k < 4; k++) q.fillRect(left ? x + wd + k * 3 : x - k * 4, v.y - 1 + (k % 2), 3, 1)
          q.globalAlpha = 0.28
          q.fillRect(x + 1, v.y, wd - 1, v.s ? 3 : 1)
          q.globalAlpha = 1
          swan(q, x, v.y + Math.round(Math.sin(t * 1.4 + v.q) * 0.4), v.s, left, dark)
        }
        mist(q, t, [[107, 4, 2.4], [114, 4, -1.8], [122, 3, 1.4]], p.fog, fogA)
      },
      front,
      (q, t) => {
        for (const m of near2) {
          if (night && (m.hat || m.dog)) continue
          const x = Math.round((((m.x + t * m.v) % (W + 40)) + W + 40) % (W + 40)) - 20
          if (!m.dog) walker(q, x, 178, m, t, wet, dim)
          else if (!wet) dog(q, x, 178, m.v < 0, t, dim)
        }
        if (dark) {
          halo(q, lamp.x, lamp.y - 1, 15, 15, '#ffcf8a', 0.55)
          halo(q, lamp.x, 171, 40, 8, '#ffd9a0', 0.4)
        }
      },
      trees,
      (q, t) => {
        for (const l of loose) {
          const y = (l.y + t * l.v) % 170, x = l.x - y * 0.35 + Math.sin(t * 1.3 + l.s) * 5
          q.fillStyle = T(flowers.tree[1], 0.8)
          q.fillRect(Math.round(x), Math.round(y), Math.sin(t * 3 + l.s) > 0 ? 2 : 1, 1)
        }
      },
    ],
  }
}

const body = (phase) => ({ night: { x: 88, y: 17 }, day: { x: 126, y: 15 }, dawn: { x: 56, y: 47 }, dusk: { x: 226, y: 50 } })[phase]
export default { horizon: HORIZON, ground: SHORE, starsTo: 52, cloudTo: 34, bolt: 58, body, build }

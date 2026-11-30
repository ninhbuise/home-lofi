// The pixel Lâm Viên Square's drawing (app/pixel-scene.js runs it): everything that touches a canvas.
// A drone's view, about 40° down, of the square's big yellow dome: golden petals swirling around the round blue
// skylight, green glass showing beneath them (most of all in the V at the front), a ring of round shrubs at its foot,
// the paved plaza with its grid and planters, people strolling; behind, the pine hill, villas and radio masts. The dome
// is a real hemisphere, ray-cast pixel by pixel, so the light and the petals wrap around it. An original drawing.
// createScene(canvas, { phase, mode }) draws the parts that don't move once and returns frame(t), which draws the
// picture at t seconds. `makeLayer` (optional): how to make a blank canvas for a layer, for rendering outside a browser.
import { H, HORIZON, PLAZA, W, mix, palette, ridge, rng, weatherLook } from './pixel-scene.js'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // 4×4 ordered dither for the sky's bands
// the view: orthographic, looking down at TILT; ground point (x, y, 0) -> screen (CX + x, CY - y·sin)
const TILT = (40 * Math.PI) / 180
const SIN = Math.sin(TILT), COS = Math.cos(TILT)
const CX = 160, CY = 120, R = 68 // the dome's centre on the ground, and its radius
const PETALS = 8, TWIST = 1.05 // the petals' pinwheel: how many, how far each one swirls from the base to the skylight
const SKY_E = 1.1 // the skylight starts at this elevation (radians)
const FRONT = -Math.PI / 2 // the azimuth facing us

// a blank canvas to draw a layer on (the browser's, or a stand-in's for rendering outside one)
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const layer = (w = W, h = H) => makeCanvas(w, h)

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const frac = (v) => v - Math.floor(v)
const ground = (x, y) => [CX + x, CY - y * SIN] // a plaza point (x right, y away from us) on screen

// filled pixel shapes (whole pixels only, no anti-aliasing)
function disc(g, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
function ellipse(g, cx, cy, rx, ry) {
  for (let dy = -Math.ceil(ry); dy <= ry; dy++) {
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
// a round shrub, lit from the upper left
function shrub(g, x, y, r, base, dark) {
  g.fillStyle = mix(base, '#000000', 0.3)
  disc(g, x, y, r)
  g.fillStyle = base
  disc(g, x - 0.5, y - 0.5, Math.max(0, r - 1))
  g.fillStyle = mix(base, '#ffffff', dark ? 0.05 : 0.25)
  g.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), 1, 1)
}

// The dome, pixel by pixel: for each screen pixel the nearest point of the hemisphere along the view, its normal, and
// from its azimuth / elevation what it is: skylight, its rim, a golden petal (ridges, lattice, the swirl), or the
// green glass beneath. Returns an ImageData-sized RGBA array covering the dome's box.
function domePixels(p, dark) {
  const x0 = CX - R - 1, y0 = CY - R - 1, x1 = CX + R + 1, y1 = Math.ceil(CY + R * SIN + 1) // the back of the top reaches CY - R
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const out = new Uint8ClampedArray(w * h * 4)
  const L = [-0.45, -0.55, 0.7] // light: from the left, in front, above
  const ln = Math.hypot(...L)
  const gold = rgb(p.bud), goldLit = rgb(mix(p.bud, '#fff6c8', 0.55)), goldDark = rgb(mix(p.bud, '#4a2a00', 0.5))
  const ridge = dark ? rgb('#ffe7a0') : rgb(mix(p.bud, '#fff8d8', 0.75))
  const glass = rgb(mix(p.glass, '#0a4a4a', 0.35)), glassLit = rgb(dark ? '#5fe6c8' : mix(p.glass, '#bff6ff', 0.55))
  const sky = rgb(dark ? '#5ab8f0' : '#4fb8e0'), skyLit = rgb(dark ? '#bfeaff' : '#c8f2ff'), rim = rgb(mix('#f0f0f0', p.stone, 0.4))
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      // the ray through this pixel: x = sx, and z·cos + y·sin = v (constant along the view)
      const sx = x0 + px - CX, v = CY - (y0 + py)
      const t2 = R * R - sx * sx - v * v
      if (t2 < 0) continue
      const t = -Math.sqrt(t2) // the nearest of the two intersections
      const X = sx, Y = v * SIN + t * COS, Z = v * COS - t * SIN
      if (Z < 0) continue // below the plaza
      const n = [X / R, Y / R, Z / R]
      const diff = Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ln)
      const e = Math.asin(Math.min(1, Z / R)) // elevation: 0 at the foot, π/2 at the top
      const phi = Math.atan2(Y, X) // azimuth
      const u = (phi * R * Math.cos(e)) / 5, s = (e * R) / 5 // lattice coordinates (~5 px cells)
      const lattice = frac(s * 1.15) < 0.16 || frac(u + s * 0.58) < 0.16 || frac(u - s * 0.58) < 0.16
      const panes = frac(u / 1.6 + s * 0.4) < 0.12 || frac(u / 1.6 - s * 0.4) < 0.12 // the glass: bigger diamond panes
      let c
      if (e > 1.47) {
        // the crown: a small steel ring and cap at the very top
        c = lerp(rim, [255, 255, 255], diff * 0.4)
        if (e < 1.5) c = lerp(c, [40, 50, 60], 0.35)
      } else if (e > SKY_E + 0.05) {
        // the skylight: blue glass between steel ribs running up to the crown and one ring halfway
        const rib = frac((phi * 16) / (2 * Math.PI)) < 0.11
        const ring = Math.abs(e - (SKY_E + 1.47) / 2) < 0.018
        c = lerp(sky, skyLit, Math.min(1, diff * 0.9 + (lattice ? 0.1 : 0)))
        c = lerp(c, dark ? [10, 30, 60] : [20, 70, 110], Math.max(0, 0.6 - diff) * 0.35) // the far side, in shade
        if (lattice && !dark) c = lerp(c, [255, 255, 255], 0.08) // the panes catching the sky
        if (rib || ring) c = lerp(rim, [255, 255, 255], diff * 0.3)
      } else if (e > SKY_E - 0.03) c = e > SKY_E ? lerp(rim, [255, 255, 255], 0.3) : lerp(rim, [30, 30, 40], 0.4) // a two-tone rim
      else {
        // which petal (the swirl), how far across it, and where its lower edge hangs
        const sw = ((phi + TWIST * (Math.PI / 2 - e)) * PETALS) / (2 * Math.PI)
        const across = frac(sw)
        let d = Math.abs(phi - FRONT)
        if (d > Math.PI) d = 2 * Math.PI - d
        const opening = 0.72 * Math.max(0, 1 - d / 0.5) // the V at the front, where the glass shows
        const bottom = 0.1 + 0.07 * Math.sin(Math.PI * across) // each petal's lower edge hangs lowest in its middle
        if (e < Math.max(bottom, opening)) {
          // the green glass beneath: triangular panes, glowing from inside after dark
          c = lerp(glass, glassLit, dark ? 0.4 : 0.15 + 0.6 * diff)
          if (panes) c = lerp(c, dark ? [255, 240, 190] : [16, 36, 36], dark ? 0.3 : 0.3)
          else if (!dark && frac(u / 1.6 + s * 0.4) < 0.3 && frac(u / 1.6 - s * 0.4) > 0.7) c = lerp(c, [230, 255, 250], 0.18) // a glint in each pane's corner
          if (e < 0.025) c = lerp(c, [20, 30, 30], 0.5) // the sill at the foot
        } else {
          // a petal: shaded across its width (the overlap), lit by the light, a ridge at its leading edge
          c = lerp(goldDark, gold, 0.35 + 0.65 * across)
          c = lerp(c, goldLit, Math.max(0, diff - 0.35) * 0.9)
          c = lerp(c, [30, 18, 0], Math.max(0, 0.45 - diff) * 0.6)
          c = lerp(c, goldLit, Math.max(0, e - 0.7) * 0.12) // a little paler toward the top
          if (lattice) c = lerp(c, goldDark, 0.18)
          if (Math.abs(across - 0.5) < 0.025) c = lerp(c, goldDark, 0.3) // the crease down each petal's middle
          if (frac(s * 1.15) < 0.16 && frac(u * 0.5) < 0.12) c = lerp(c, goldLit, 0.45) // rivets where the seams cross
          if (across > 0.9) c = lerp(c, [40, 22, 0], 0.35 * ((across - 0.9) / 0.1)) // the shadow under the next petal
          if (across < 0.06 || e < bottom + 0.025) c = ridge
          if (dark) c = lerp(c, [255, 200, 110], Math.max(0, 0.5 - e) * 0.5) // uplit from the ring
        }
      }
      out.set([c[0], c[1], c[2], 255], (py * w + px) * 4)
    }
  }
  return { x0, y0, w, h, data: out }
}

// The parts that don't move, drawn once per phase + weather
function build(phase, mode, code) {
  const p = palette(phase, mode, code)
  const dark = phase !== 'day'
  const r = rng(1584071) // Đà Lạt's id: the same square every time

  // sky: 10 bands from top to bottom color, dithered into each other
  const sky = layer(W, PLAZA)
  const sg = sky.getContext('2d')
  const img = sg.createImageData(W, PLAZA)
  const BANDS = 10
  const bands = Array.from({ length: BANDS + 1 }, (_, i) => rgb(mix(p.skyTop, p.skyBottom, i / BANDS)))
  for (let y = 0; y < PLAZA; y++) {
    const t = Math.min(1, y / HORIZON) * BANDS
    const b = Math.floor(t), f = t - b
    for (let x = 0; x < W; x++) {
      const c = bands[f * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(BANDS, b + 1) : b]
      img.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4)
    }
  }
  sg.putImageData(img, 0, 0)

  // ---- behind the plaza: the pine hill on the left, villas on the right, radio masts
  const land = layer(W, PLAZA)
  const g = land.getContext('2d')
  const hill = ridge(23, W, 0, 5).map((n, x) => Math.round(10 + (x / 190) ** 1.6 * 44 + n))
  const hillAt = (x) => (x >= 0 && x < W ? hill[x] : PLAZA + 99) // the pine hill's top (it sinks below the plaza on the right)
  // a house only where the hill won't cover part of it (half-hidden houses left stray windows and roofs on the hill)
  const clear = (x0, x1, base) => {
    for (let x = x0; x <= x1; x++) if (hillAt(x) < base + 1) return false
    return true
  }
  g.fillStyle = mix(p.near, p.far, 0.3)
  const back = ridge(37, W, 24, 4)
  for (let x = 0; x < W; x++) g.fillRect(x, back[x], 1, PLAZA - back[x])
  const windows = []
  const wallTints = ['#ffffff', '#f6ead2', '#f3d9d2', '#f4e7b0', '#e6e6ea']
  const roofTints = ['#c8643c', '#d9773f', '#b0473a', '#8a8f99', '#c25a3a']
  for (let base = 30; base <= PLAZA; base += 5) {
    const s = (base - 30) / (PLAZA - 30)
    for (let x = 150 + Math.floor(r() * 6); x < W; ) {
      const w = Math.round(4 + s * 7 + r() * 3), h = Math.round(3 + s * 4 + r() * 2)
      const tree = r() < 0.3
      if (!clear(x - 2, x + w + 2, base)) {
        // half behind the hill: leave it out
      } else if (tree) {
        g.fillStyle = mix(p.near, p.pines, 0.3)
        disc(g, x + 2, base - 2, 1 + Math.round(s * 2))
        g.fillStyle = mix(p.near, '#ffffff', dark ? 0.04 : 0.15)
        disc(g, x + 1, base - 3, Math.round(s * 2))
      } else {
        const wall = mix(wallTints[Math.floor(r() * wallTints.length)], p.wall, 0.55)
        const roof = mix(roofTints[Math.floor(r() * roofTints.length)], p.roof, 0.45)
        const big = w >= 8 && h >= 5
        // the wall, its shaded right side (the light comes from the left), the shadow under the eaves
        g.fillStyle = wall
        g.fillRect(x, base - h, w, h)
        g.fillStyle = mix(wall, '#1a1e30', 0.28)
        g.fillRect(x + w - Math.max(1, Math.round(w / 5)), base - h, Math.max(1, Math.round(w / 5)), h)
        g.fillStyle = mix(wall, '#1a1e30', 0.4)
        g.fillRect(x, base - h, w, 1)
        // the roof: stepped, the left slope lit, the right in shade, a pale ridge on top
        const rows = Math.max(1, Math.round(w / 3))
        for (let k = 0; k < rows; k++) {
          const y = base - h - 1 - k, x0 = x - 1 + k, ww = w + 2 - k * 2
          g.fillStyle = mix(roof, '#ffffff', 0.12)
          g.fillRect(x0, y, Math.ceil(ww / 2), 1)
          g.fillStyle = mix(roof, '#1a1020', 0.25)
          g.fillRect(x0 + Math.ceil(ww / 2), y, Math.floor(ww / 2), 1)
        }
        g.fillStyle = mix(roof, '#1a1020', 0.4) // the eaves' edge
        g.fillRect(x - 1, base - h - 1, w + 2, 1)
        if (rows > 1) {
          g.fillStyle = mix(roof, '#fff0d8', 0.35)
          g.fillRect(x + rows - 1, base - h - rows, Math.max(1, w + 2 - rows * 2), 1)
        }
        // a chimney on some roofs
        if (big && r() < 0.45) {
          const cx = x + 2 + Math.floor(r() * (w - 4))
          g.fillStyle = mix(wall, '#3a2a2a', 0.45)
          g.fillRect(cx, base - h - rows - 1, 1, 2)
        }
        // windows: framed panes in rows, every other one lit after dark
        const winC = mix(p.wall, '#20263a', 0.55), frame = mix(wall, '#ffffff', 0.35)
        for (let wy = base - h + 1; wy < base - 1; wy += 2) for (let wx = x + 1; wx < x + w - 1 - (w >= 6 ? 1 : 0); wx += 2) {
          g.fillStyle = winC
          g.fillRect(wx, wy, 1, 1)
          if (big) {
            g.fillStyle = frame
            g.fillRect(wx, wy + 1, 1, 1) // a sill under it
          }
          if (r() < 0.55) windows.push({ x: wx, y: wy, seed: r() * 100, warm: r() })
        }
        if (big) {
          // a balcony along the upper floor: a dark rail with posts
          if (h >= 6 && r() < 0.5) {
            g.fillStyle = mix(wall, '#2a2030', 0.55)
            g.fillRect(x, base - h + 3, w - 1, 1)
          }
          // a door at the foot, with a step
          const dx = x + Math.floor(w / 2) - 1
          g.fillStyle = mix(roof, '#20140a', 0.5)
          g.fillRect(dx, base - 2, 2, 2)
          if (dark && r() < 0.6) windows.push({ x: dx, y: base - 2, seed: r() * 100, warm: 1, door: true })
        }
      }
      x += w + 1 + Math.floor(r() * 4)
    }
  }
  g.fillStyle = p.hills
  for (let x = 0; x < W; x++) if (hill[x] < PLAZA) g.fillRect(x, hill[x], 1, PLAZA - hill[x])
  g.fillStyle = p.pines
  for (let x = 0; x < 196; x += 2 + Math.floor(r() * 2)) if (hill[x] < PLAZA - 4) pine(g, x, hill[x] - 4, 5 + Math.floor(r() * 4))
  for (let k = 0; k < 260; k++) {
    const x = Math.floor(r() * 190)
    if (hill[x] > PLAZA - 4) continue
    g.fillStyle = r() < 0.5 ? mix(p.hills, '#ffffff', dark ? 0.04 : 0.12) : mix(p.hills, '#000000', 0.25)
    disc(g, x, hill[x] + 2 + Math.floor(r() * (PLAZA - hill[x] - 2)), 1 + Math.floor(r() * 2))
  }
  // a pale road climbing the hill
  g.fillStyle = mix(p.stone, p.hills, 0.35)
  for (let x = 0; x < 120; x++) g.fillRect(x, Math.round(46 - x * 0.12), 1, 2)
  // radio masts: lattice, braced, red lights on top (blinking, in frame)
  const masts = [
    { x: 178, top: 2, base: 30 },
    { x: 304, top: 6, base: 30 },
  ]
  g.fillStyle = mix('#b8bcc8', p.far, dark ? 0.5 : 0.15)
  for (const m of masts) {
    for (let y = m.top; y <= m.base; y++) {
      const half = Math.round(((y - m.top) / (m.base - m.top)) * 2)
      g.fillRect(m.x - half, y, 1, 1)
      g.fillRect(m.x + half, y, 1, 1)
      if ((y - m.top) % 4 === 0) g.fillRect(m.x - half, y, half * 2 + 1, 1)
    }
  }

  // ---- the plaza: light paving, a grid of darker bands on the diagonal, pink where they cross
  const fg = layer()
  const f = fg.getContext('2d')
  const pav = f.createImageData(W, H - PLAZA)
  const stone = rgb(p.stone), band = rgb(mix(p.stone, '#4a4e5a', 0.35)), cross = rgb(mix('#e0a0a0', p.stone, 0.45))
  const GRID = 46
  for (let y = PLAZA; y < H; y++) {
    const wy = (CY - y) / SIN
    for (let x = 0; x < W; x++) {
      const wx = x - CX
      const a = frac((wx + wy) / (GRID * Math.SQRT2) + 0.5), b = frac((wx - wy) / (GRID * Math.SQRT2) + 0.5)
      const inA = a < 0.08, inB = b < 0.08
      let c = inA && inB ? cross : inA || inB ? band : stone
      c = lerp(c, rgb(p.near), 0.25 * Math.max(0, 1 - (y - PLAZA) / 50)) // a little haze toward the back
      if (!inA && !inB && (x + y * 3) % 7 === 0) c = lerp(c, [255, 255, 255], 0.06)
      pav.data.set([c[0], c[1], c[2], 255], ((y - PLAZA) * W + x) * 4)
    }
  }
  f.putImageData(pav, 0, PLAZA)
  f.fillStyle = mix(p.near, '#000000', 0.2)
  f.fillRect(0, PLAZA, W, 1)

  // planters on the plaza: a stone kerb, a grass top, little round shrubs
  const planters = [
    [-150, 40, 34, 14],
    [-128, -16, 30, 12],
    [-160, -78, 40, 14],
    [118, 50, 30, 12],
    [138, -8, 34, 14],
    [150, -84, 40, 14],
  ]
  for (const [x, y, w, d] of planters) {
    const [sx, sy] = ground(x, y)
    const hh = Math.round(d * SIN)
    f.fillStyle = mix(p.stone, '#000000', 0.35)
    f.fillRect(Math.round(sx - w / 2), Math.round(sy + 1), w, 2)
    f.fillStyle = mix(p.stone, '#ffffff', 0.1)
    f.fillRect(Math.round(sx - w / 2) - 1, Math.round(sy - hh), w + 2, hh + 1)
    f.fillStyle = p.grass
    f.fillRect(Math.round(sx - w / 2) + 1, Math.round(sy - hh + 1), w - 2, hh - 1)
    for (let k = 0; k < 3; k++) shrub(f, sx - w / 3 + (k * w) / 3, sy - hh / 2, 2, mix(p.grass, p.pines, 0.4), dark)
  }

  // the ring at the dome's foot: a pink stone kerb, then round shrubs packed all the way round (the dome hides the
  // back half when it's drawn on top)
  const kerb = mix('#e8b8b0', p.stone, 0.4)
  f.fillStyle = mix(kerb, '#000000', 0.3)
  ellipse(f, CX, CY + 2, R + 25, (R + 25) * SIN)
  f.fillStyle = kerb
  ellipse(f, CX, CY, R + 24, (R + 24) * SIN)
  f.fillStyle = mix(p.grass, '#000000', 0.3)
  ellipse(f, CX, CY, R + 21, (R + 21) * SIN)
  const bushes = []
  for (const rr of [R + 18, R + 12, R + 6]) {
    for (let a = 0; a < Math.PI * 2; a += 4.2 / rr) {
      const [sx, sy] = ground(Math.cos(a) * rr, Math.sin(a) * rr)
      bushes.push([sx + (r() - 0.5), sy, 2 + Math.round(r())])
    }
  }
  bushes.sort((a, b) => a[1] - b[1])
  const leaf = mix(p.grass, p.pines, 0.35)
  for (const [x, y, rad] of bushes) shrub(f, x, y, rad, mix(leaf, r() < 0.5 ? '#9ab84a' : '#3a6a3a', 0.25), dark)
  f.fillStyle = mix(kerb, '#ffffff', 0.15) // the inner kerb, where the dome meets the ring
  for (let a = Math.PI * 0.05; a < Math.PI * 0.95; a += 0.01) {
    const [sx, sy] = ground(Math.cos(a + Math.PI) * (R + 2), Math.sin(a + Math.PI) * (R + 2))
    f.fillRect(Math.round(sx), Math.round(sy), 1, 1)
  }

  // uplights set in the inner kerb, all the way round the front (they glow after dark, in frame)
  const uplights = []
  for (let a = Math.PI * 0.08; a < Math.PI * 0.92; a += Math.PI / 14) {
    const [sx, sy] = ground(Math.cos(a + Math.PI) * (R + 3), Math.sin(a + Math.PI) * (R + 3))
    uplights.push({ x: Math.round(sx), y: Math.round(sy) })
    f.fillStyle = mix(p.stone, '#000000', 0.4)
    f.fillRect(Math.round(sx), Math.round(sy), 1, 1)
  }

  // the dome itself, and its shadow to the lower right
  f.globalAlpha = 0.18
  f.fillStyle = '#000000'
  ellipse(f, CX + 14, CY + 6, R + 4, (R + 4) * SIN)
  f.globalAlpha = 1
  const d = domePixels(p, dark)
  const domeLayer = layer(d.w, d.h)
  const dg = domeLayer.getContext('2d')
  const di = dg.createImageData(d.w, d.h)
  di.data.set(d.data)
  dg.putImageData(di, 0, 0)
  f.drawImage(domeLayer, d.x0, d.y0)

  // lamps on the plaza
  const lamps = []
  f.fillStyle = mix(p.stone, '#000000', 0.55)
  for (const [x, y] of [
    [-110, 70],
    [110, 74],
    [-118, -48],
    [124, -46],
  ]) {
    const [sx, sy] = ground(x, y)
    f.fillRect(Math.round(sx), Math.round(sy - 12), 1, 12)
    lamps.push({ x: Math.round(sx), y: Math.round(sy - 13), pool: Math.round(sy + 1) })
  }

  // people strolling the plaza (world positions, kept off the ring)
  const people = []
  const coats = ['#e05a5a', '#5a8ae0', '#f2c230', '#f4f4f4', '#6ad09a', '#c77ae0', '#3a3a4a', '#ff9a5a']
  while (people.length < 18) {
    const x = (r() - 0.5) * 300, y = (r() - 0.5) * 2 * 100 - 20
    if (Math.hypot(x, y) < R + 30) continue
    const [sx, sy] = ground(x, y)
    if (sy < PLAZA + 4 || sy > H - 2) continue
    people.push({ x: sx, y: sy, ph: r() * 6, sp: 0.15 + r() * 0.25, coat: coats[Math.floor(r() * coats.length)], brolly: coats[Math.floor(r() * coats.length)] })
  }

  return { p, sky, land, fg, windows, lamps, people, masts, uplights }
}

function makeClouds(look) {
  const r = rng(99)
  return Array.from({ length: look.clouds }, (_, i) => {
    const w = 22 + Math.floor(r() * 34)
    return {
      x: r() * (W + 80) - 40,
      y: 2 + r() * 16,
      puffs: Array.from({ length: 3 + Math.floor(w / 11) }, (_, k) => ({ dx: (k / (2 + w / 11)) * w, dy: (r() - 0.5) * 3, r: 3 + Math.floor(r() * 4) })),
      speed: 0.6 + r() * 1.2 + (look.gloom > 0.3 ? 1 : 0),
      shade: i % 3,
    }
  })
}
function makeWisps(look) {
  if (look.gloom > 0.3) return []
  const r = rng(77)
  return Array.from({ length: 4 }, () => ({ x: r() * W, y: 4 + r() * 18, w: 30 + r() * 50, speed: 0.4 + r() * 0.6 }))
}
function makeDrops(n, light) {
  const r = rng(5)
  return Array.from({ length: n }, () => ({ x: r() * (W + 40), y: r() * H, v: (light ? 90 : 160) + r() * 60, end: 40 + r() * (H - 40) }))
}

// `code` (optional): the live WMO weather code, for a finer look within `mode` (lib/pixel-scene.js weatherLook)
export function createScene(canvas, { phase = 'night', mode = 'clear', code } = {}, makeLayer) {
  if (makeLayer) makeCanvas = makeLayer
  const g = canvas.getContext('2d')
  const look = weatherLook(mode, code)
  const s = build(phase, mode, code)
  const { p } = s
  const clouds = makeClouds(look)
  const wisps = makeWisps(look)
  const drops = makeDrops(look.rain, look.light)
  const r = rng(42)
  const stars = Array.from({ length: 50 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * 26), tw: r() * 6, big: r() < 0.12 }))
  const flakes = Array.from({ length: look.snow }, () => ({ x: r() * W, y: r() * H, v: 8 + r() * 10, ph: r() * 6 }))
  const leaves = Array.from({ length: look.leaves }, () => ({ x: r() * W, y: r() * H, v: 10 + r() * 12, ph: r() * 6, c: ['#d9822b', '#b5522b', '#e0b44a'][Math.floor(r() * 3)] }))
  const dark = phase !== 'day'
  const wet = look.rain > 0
  const crowd = s.people.slice(0, wet ? (phase === 'night' ? 6 : 10) : phase === 'night' ? 10 : s.people.length)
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
      phase === 'night' ? { x: 250, y: 10, r: 5, c: '#fff1c2', glow: '#fff1c2' }
      : phase === 'day' ? { x: 236, y: 9, r: 5, c: '#fff4b0', glow: '#fffbe0' }
      : phase === 'dawn' ? { x: 290, y: 22, r: 6, c: '#ffd59a', glow: '#ffb27a' }
      : { x: 30, y: 20, r: 6, c: '#ffb07a', glow: '#ff8a5c' }
    g.globalAlpha = 0.12 * (1 - look.gloom)
    g.fillStyle = body.glow
    disc(g, body.x, body.y, body.r + 5)
    g.globalAlpha = 0.2 * (1 - look.gloom)
    disc(g, body.x, body.y, body.r + 2)
    g.globalAlpha = 1 - look.gloom * 0.8
    g.fillStyle = body.c
    disc(g, body.x, body.y, body.r)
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

    // the villas' windows after dark; the masts' red lights, blinking
    if (dark) {
      for (const w of s.windows) {
        if (Math.sin(t * 0.05 + w.seed) < -0.5) continue
        g.globalAlpha = 0.8 + 0.2 * Math.sin(t * (2 + w.warm * 3) + w.seed)
        g.fillStyle = w.warm > 0.5 ? '#ffd27a' : '#ffb35c'
        g.fillRect(w.x, w.y, w.door ? 2 : 1, w.door ? 2 : 1)
      }
      g.globalAlpha = 1
    }
    s.masts.forEach((m, i) => {
      if (Math.sin(t * 3 + i * 1.7) <= 0) return
      g.fillStyle = '#ff3b3b'
      g.fillRect(m.x, m.top - 1, 1, 1)
      if (dark) {
        g.globalAlpha = 0.3
        disc(g, m.x, m.top - 1, 2)
        g.globalAlpha = 1
      }
    })

    // mist drifting over the hill and the villas
    const fogA = look.fog * (phase === 'day' ? 0.2 : 0.15)
    g.fillStyle = p.fog
    for (const [y, hgt, sp] of [
      [28, 5, 3],
      [42, 6, -2],
      [54, 5, 1.5],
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

    // after dark the dome glows: warm around it, the skylight and the glass softly pulsing
    if (dark) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 0.8)
      g.fillStyle = '#ffd36e'
      g.globalAlpha = 0.07 * pulse
      ellipse(g, CX, CY - 20, R + 18, R * 0.8)
      g.fillStyle = '#7fd0ff'
      g.globalAlpha = 0.12 * pulse
      ellipse(g, CX, CY - R * Math.sin(SKY_E) * COS - 4, R * Math.cos(SKY_E) + 4, R * Math.cos(SKY_E) * SIN + 3)
      g.globalAlpha = 1
      // the uplights: a bright dot and a fan of light up the dome
      for (const u of s.uplights) {
        g.fillStyle = '#ffe2a0'
        g.globalAlpha = 0.14 * pulse
        for (let k = 1; k < 7; k++) g.fillRect(u.x - Math.floor(k / 3), u.y - k, 1 + 2 * Math.floor(k / 3), 1)
        g.globalAlpha = 1
        g.fillStyle = '#fff4cf'
        g.fillRect(u.x, u.y, 1, 1)
      }
    }
    // the light catching the skylight by day: a slow glint sliding across
    if (!dark && !look.gloom) {
      const gx = CX - 30 + ((t * 6) % 70)
      g.globalAlpha = 0.35
      g.fillStyle = '#ffffff'
      g.fillRect(Math.round(gx), Math.round(CY - R * COS + 8), 6, 1)
      g.globalAlpha = 1
    }
    for (const l of s.lamps) {
      if (dark) {
        g.globalAlpha = 0.16
        g.fillStyle = '#ffcf7a'
        ellipse(g, l.x, l.pool, 9, 3)
        disc(g, l.x, l.y, 2)
        g.globalAlpha = 1
        g.fillStyle = '#ffe9b0'
      } else g.fillStyle = mix(p.stone, '#000000', 0.5)
      g.fillRect(l.x - 1, l.y, 3, 1)
    }

    // people strolling: legs, a coat, a head, an umbrella when it rains (bigger here: we're close)
    for (const m of crowd) {
      const x = Math.round(m.x + Math.sin(t * m.sp * 0.4 + m.ph) * 16)
      const y = Math.round(m.y + Math.cos(t * m.sp * 0.3 + m.ph) * 3)
      const step = Math.sin(t * 6 + m.ph) > 0
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(x, y + 1, 3, 1)
      g.fillStyle = dark ? '#2a2a34' : '#3a3a48'
      g.fillRect(x + (step ? 0 : 1), y - 1, 1, 2)
      g.fillStyle = dark ? mix(m.coat, '#000000', 0.45) : m.coat
      g.fillRect(x, y - 4, 2, 3)
      g.fillStyle = dark ? '#8a6a5a' : '#f1c9a5'
      g.fillRect(x, y - 6, 2, 2)
      if (wet) {
        g.fillStyle = dark ? mix(m.brolly, '#000000', 0.35) : m.brolly
        g.fillRect(x - 2, y - 8, 6, 1)
        g.fillRect(x - 1, y - 9, 4, 1)
        g.fillRect(x + 1, y - 7, 1, 1)
      }
    }

    // fog: a haze over everything, thicker toward the back
    if (look.haze) {
      g.fillStyle = p.fog
      for (let y = 0; y < H; y += 4) {
        g.globalAlpha = look.haze * (y < PLAZA ? 1 : 1 - ((y - PLAZA) / (H - PLAZA)) * 0.6) * (phase === 'night' ? 0.6 : 1)
        g.fillRect(0, y, W, 4)
      }
      g.globalAlpha = 1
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
        const b = [{ x: 20 + r() * 280, y: 2 }]
        while (b.at(-1).y < 34) b.push({ x: b.at(-1).x + (r() - 0.5) * 12, y: b.at(-1).y + 3 + r() * 5 })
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

// Moscow: Red Square. On the right St Basil's Cathedral, its tent spire ringed by onion domes in stripes, spirals and
// checks of red, green, blue and gold over brick drums; on the left the Kremlin's red wall with its swallowtail merlons,
// the Spasskaya Tower with its clock, green spire and ruby star, the golden domes of the Kremlin's cathedrals behind;
// the cobbled square in front with lamps and people in fur hats, white when it snows. An original drawing.
import { H, W, mix, rng, tint } from '../pixel-scene.js'
import { dither, glow, layer, mist, person, windowsGlow, COATS } from '../pixel-kit.js'

const HORIZON = 112
const GROUND = 142 // where the buildings stand on the square
const SB = { x: 238 } // St Basil's
const SP = { x: 96, top: 22 } // the Spasskaya Tower

// an onion dome: a bulb widest a little below its middle, a pointed tip, a narrow neck; patterned and lit from the left
function onion(g, cx, top, r, a, b, pattern, T) {
  const h = Math.round(r * 2.3)
  for (let dy = 0; dy < h; dy++) {
    const u = dy / h
    const f = u < 0.62 ? Math.pow(Math.sin(((u / 0.62) * Math.PI) / 2), 1.6) : 1 - ((u - 0.62) / 0.38) * 0.45
    const hw = Math.max(0, r * f)
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const dx = x - cx
      let k
      if (pattern === 'spiral') k = Math.floor((dx + dy * 0.9) / 2) % 2
      else if (pattern === 'check') k = (Math.floor(dx / 2) + Math.floor(dy / 2)) % 2
      else if (pattern === 'stripe') k = Math.floor((dx + r) / 2) % 2
      else if (pattern === 'scale') k = (dx + (dy % 2)) % 3 === 0 ? 1 : 0
      else k = 0
      let c = Math.abs(k) ? b : a
      const lit = -dx / (hw + 0.5)
      c = mix(c, lit > 0.3 ? '#ffffff' : '#000000', lit > 0.3 ? 0.2 : lit < -0.4 ? 0.3 : 0)
      g.fillStyle = T(c, 0.8)
      g.fillRect(x, top + dy, 1, 1)
    }
  }
  g.fillStyle = T('#e8c050', 0.8)
  g.fillRect(cx, top - 4, 1, 4) // the gold finial and its cross
  g.fillRect(cx - 1, top - 3, 3, 1)
  return top + h
}
// a drum under a dome: a brick cylinder with a row of white arched windows
function drum(g, cx, top, base, hw, T) {
  for (let x = cx - hw; x <= cx + hw; x++) {
    const lit = -(x - cx) / (hw + 0.5)
    g.fillStyle = T(mix('#b8483a', lit > 0.3 ? '#ffffff' : '#000000', lit > 0.3 ? 0.12 : lit < -0.4 ? 0.3 : 0))
    g.fillRect(x, top, 1, base - top)
  }
  g.fillStyle = T('#f0e8d8')
  g.fillRect(cx - hw, top, hw * 2 + 1, 1)
  for (let x = cx - hw + 1; x < cx + hw; x += 3) {
    g.fillRect(x, top + 3, 1, 4)
    g.fillStyle = T('#2a2a3a')
    g.fillRect(x, top + 4, 1, 2)
    g.fillStyle = T('#f0e8d8')
  }
}

function build({ p, phase, dark, look, wet }) {
  const r = rng(524901) // Moscow's id
  const gl = look.gloom
  const T = (c, k) => tint(c, phase, gl, k)
  const snowy = look.snow > 0
  const brick = T('#a83a2c'), brickDark = T('#7a2a20'), white = T('#f0e8d8')
  const windows = []
  const back = layer()

  // ---- far off: the city's roofs in the haze, closing the gaps between the buildings
  {
    const g = back.getContext('2d')
    g.fillStyle = mix(T('#9a8a88'), p.skyBottom, 0.45)
    for (let x = 0; x < W; ) {
      const w = 10 + Math.floor(r() * 14), h = 14 + Math.floor(r() * 10)
      g.fillRect(x, GROUND - h, w, h)
      x += w
    }
  }

  // ---- behind the wall: the Kremlin's cathedrals, golden domes, the white Ivan the Great bell tower
  const g = back.getContext('2d')
  g.fillStyle = mix(T('#c8bca8'), p.skyBottom, 0.3)
  g.fillRect(8, 104, 64, 20)
  for (const [cx, top, rr] of [
    [18, 96, 4],
    [30, 92, 5],
    [56, 98, 4],
  ]) {
    g.fillStyle = mix(T('#e8e0d0'), p.skyBottom, 0.25)
    g.fillRect(cx - rr + 1, top + rr * 2, rr * 2 - 1, 10)
    onion(g, cx, top, rr, '#e8b840', '#e8b840', 'plain', (c) => mix(T(c), p.skyBottom, 0.2))
  }
  // Ivan the Great: a tall white tower in tiers
  for (const [hw, top, bottom] of [
    [5, 86, 124],
    [4, 74, 86],
    [3, 64, 74],
  ]) {
    g.fillStyle = mix(T('#f0ece0'), p.skyBottom, 0.15)
    g.fillRect(44 - hw, top, hw * 2 + 1, bottom - top)
    g.fillStyle = mix(T('#7a6a5a'), p.skyBottom, 0.2)
    for (let y = top + 2; y < bottom - 1; y += 5) g.fillRect(44 - 1, y, 2, 3)
  }
  onion(g, 44, 56, 3, '#e8b840', '#e8b840', 'plain', T)

  // ---- the Kremlin wall: red brick, swallowtail merlons, a white cap stripe
  const wall = layer()
  const wg = wall.getContext('2d')
  const wallTop = 124
  wg.fillStyle = brick
  wg.fillRect(0, wallTop, 176, GROUND - wallTop)
  for (let y = wallTop; y < GROUND; y += 2) for (let x = (y / 2) % 2 ? 0 : 2; x < 176; x += 4) (wg.fillStyle = brickDark), wg.fillRect(x, y, 1, 1)
  for (let x = 0; x < 176; x += 5) {
    wg.fillStyle = brick
    wg.fillRect(x, wallTop - 4, 3, 4)
    wg.fillStyle = mix(brick, '#000000', 0.2)
    wg.fillRect(x + 2, wallTop - 4, 1, 4)
  }
  // the Senate's green dome peeping over the wall
  onion(wg, 140, 110, 6, '#3a8a5a', '#3a8a5a', 'plain', T)
  wg.fillStyle = T('#e8dcc0')
  wg.fillRect(124, 118, 32, 6)

  // ---- the Spasskaya Tower
  const tw = layer()
  const tg = tw.getContext('2d')
  const tiers = [
    [11, 96, GROUND], // the gate block
    [9, 80, 96], // the clock stage
    [7, 66, 80],
    [5, 56, 66],
  ]
  for (const [hw, top, bottom] of tiers) {
    for (let x = SP.x - hw; x <= SP.x + hw; x++) {
      const lit = x < SP.x - hw / 3
      tg.fillStyle = lit ? mix(brick, '#ffffff', 0.08) : x > SP.x + hw / 3 ? brickDark : brick
      tg.fillRect(x, top, 1, bottom - top)
    }
    tg.fillStyle = white
    tg.fillRect(SP.x - hw - 1, top, hw * 2 + 3, 1) // a white cornice
    for (let x = SP.x - hw; x <= SP.x + hw; x += 3) tg.fillRect(x, top - 2, 1, 2) // little pinnacles
  }
  // the gate's arch, white trims and windows on the gate block
  tg.fillStyle = T('#1a1418')
  tg.fillRect(SP.x - 3, GROUND - 12, 7, 12)
  tg.fillRect(SP.x - 2, GROUND - 13, 5, 1)
  tg.fillStyle = white
  for (const y of [104, 114]) for (let x = SP.x - 8; x <= SP.x + 8; x += 4) tg.fillRect(x, y, 2, 4)
  // the clock: a dark blue face, a gold ring, gold hands
  const clock = { x: SP.x, y: 88 }
  tg.fillStyle = T('#e8c050')
  for (let a = 0; a < Math.PI * 2; a += 0.2) tg.fillRect(Math.round(clock.x + Math.cos(a) * 5), Math.round(clock.y + Math.sin(a) * 5), 1, 1)
  tg.fillStyle = T('#1a2a4a')
  for (let dy = -4; dy <= 4; dy++) {
    const dx = Math.floor(Math.sqrt(16 - dy * dy))
    tg.fillRect(clock.x - dx, clock.y + dy, dx * 2 + 1, 1)
  }
  // the green tent spire, the ruby star
  for (let y = SP.top + 4; y < 56; y++) {
    const hw = ((y - SP.top) / (56 - SP.top)) * 5
    for (let x = Math.round(SP.x - hw); x <= Math.round(SP.x + hw); x++) {
      tg.fillStyle = T(x < SP.x ? '#4a9a6a' : (x + y) % 3 ? '#2f7a50' : '#3a8a5a')
      tg.fillRect(x, y, 1, 1)
    }
  }
  const star = { x: SP.x, y: SP.top + 1 }
  const drawStar = (gg, c) => {
    gg.fillStyle = c
    gg.fillRect(star.x - 2, star.y, 5, 1)
    gg.fillRect(star.x - 1, star.y - 1, 3, 3)
    gg.fillRect(star.x, star.y - 3, 1, 2)
    gg.fillRect(star.x - 2, star.y + 2, 1, 1), gg.fillRect(star.x + 2, star.y + 2, 1, 1)
  }
  drawStar(tg, T('#c8202a', 0.6))

  // ---- St Basil's: the brick body with its galleries, drums, the tent, the domes
  const sb = layer()
  const bg = sb.getContext('2d')
  bg.fillStyle = brick
  bg.fillRect(SB.x - 44, 118, 88, GROUND - 118)
  for (let y = 118; y < GROUND; y += 2) for (let x = SB.x - 44 + ((y / 2) % 2 ? 0 : 2); x < SB.x + 44; x += 4) (bg.fillStyle = brickDark), bg.fillRect(x, y, 1, 1)
  bg.fillStyle = white
  bg.fillRect(SB.x - 44, 118, 88, 1)
  for (let x = SB.x - 42; x < SB.x + 42; x += 6) {
    bg.fillStyle = white
    bg.fillRect(x, 124, 4, 1)
    bg.fillRect(x, 125, 1, 6), bg.fillRect(x + 3, 125, 1, 6)
    bg.fillStyle = T('#2a2030')
    bg.fillRect(x + 1, 126, 2, 5)
    windows.push({ x: x + 1, y: 126, w: 2, h: 5, seed: r() * 100, warm: r() })
  }
  bg.fillStyle = T('#5a3a2a')
  bg.fillRect(SB.x - 44, GROUND - 4, 88, 4)
  // the central tent: an octagonal drum, then a tall tent patterned in white lozenges, a small gold dome
  drum(bg, SB.x, 92, 118, 7, T)
  for (let y = 40; y < 92; y++) {
    const hw = 1 + ((y - 40) / 52) * 6
    for (let x = Math.round(SB.x - hw); x <= Math.round(SB.x + hw); x++) {
      const loz = (Math.abs(x - SB.x) + y) % 5 === 0
      bg.fillStyle = loz ? white : x < SB.x - hw / 3 ? mix(brick, '#ffffff', 0.08) : x > SB.x + hw / 3 ? brickDark : brick
      bg.fillRect(x, y, 1, 1)
    }
  }
  onion(bg, SB.x, 32, 3, '#e8c050', '#e8c050', 'plain', T)
  // the eight chapels' domes: drums of different heights, each dome its own pattern
  const domes = [
    { dx: -36, top: 96, r: 6, a: '#e8c050', b: '#c8902a', pat: 'scale' },
    { dx: 36, top: 96, r: 6, a: '#3a8a4a', b: '#e8c050', pat: 'stripe' },
    { dx: -24, top: 82, r: 7, a: '#c83a2a', b: '#f0e8d8', pat: 'spiral' },
    { dx: 24, top: 82, r: 7, a: '#2a6ab0', b: '#f0e8d8', pat: 'spiral' },
    { dx: -12, top: 70, r: 6, a: '#3a9a4a', b: '#e8d040', pat: 'spiral' },
    { dx: 13, top: 72, r: 6, a: '#3a9a5a', b: '#c83a2a', pat: 'check' },
  ]
  domes.sort((a, b) => a.top - b.top)
  for (const d of domes) {
    const cx = SB.x + d.dx
    const neck = onion(bg, cx, d.top, d.r, d.a, d.b, d.pat, T)
    drum(bg, cx, neck, 118, d.r - 2, T)
  }
  // redraw the domes over the drums of the ones behind
  for (const d of domes) onion(bg, SB.x + d.dx, d.top, d.r, d.a, d.b, d.pat, T)

  // ---- the square: cobbles in perspective rows, lamps; white under snow
  const sq = layer()
  const qg = sq.getContext('2d')
  const cob = snowy ? T('#e8eef4') : T('#5a5458')
  for (let y = GROUND; y < H; y++) {
    const row = Math.floor(Math.pow((y - GROUND) / (H - GROUND), 0.7) * 14)
    for (let x = 0; x < W; x++) {
      const k = (x + row * 2) % (3 + Math.floor(row / 4)) === 0
      qg.fillStyle = k ? mix(cob, '#000000', snowy ? 0.06 : 0.25) : row % 2 ? cob : mix(cob, '#ffffff', 0.05)
      if (snowy && dither(x, y, 0.15)) qg.fillStyle = mix(cob, '#9aa8c0', 0.2)
      qg.fillRect(x, y, 1, 1)
    }
  }
  if (snowy) {
    qg.fillStyle = T('#f4f8ff')
    qg.fillRect(0, 123, 176, 1) // snow on the merlons' feet
  }
  const lamps = []
  for (const lx of [24, 150, 196, 290]) {
    qg.fillStyle = T('#1a1a1a')
    qg.fillRect(lx, GROUND + 4, 1, 16)
    qg.fillRect(lx - 3, GROUND + 4, 7, 1)
    lamps.push({ x: lx - 3, y: GROUND + 5 }, { x: lx + 3, y: GROUND + 5 })
  }

  const people = Array.from({ length: wet ? 6 : 12 }, () => ({ x: r() * W, y: GROUND + 14 + Math.floor(r() * (H - GROUND - 18)), v: (r() < 0.5 ? -1 : 1) * (2 + r() * 3), coat: ['#3a3a4a', '#6a2a2a', '#2a3a5a', '#5a4a3a', '#e05a5a', '#f4f4f4'][Math.floor(r() * 6)], brolly: COATS[Math.floor(r() * COATS.length)], ph: r() * 6 }))

  return {
    layers: [
      back,
      (gg, t) => mist(gg, t, [[HORIZON, 6, 1]], p.fog, look.fog * 0.15),
      wall,
      (gg) => {
        // carve the swallowtail notches out of the merlons: the sky shows through
        gg.fillStyle = p.skyBottom
        for (let x = 0; x < 176; x += 5) gg.fillRect(x + 1, 120, 1, 1)
      },
      tw,
      sb,
      (gg, t) => {
        if (!dark) return
        windowsGlow(gg, t, windows)
        // floodlights on the cathedral and the tower, the star glowing ruby
        glow(gg, SB.x, 96, 30, '#ffd890', 0.08)
        glow(gg, SP.x, 90, 16, '#ffd890', 0.08)
        drawStar(gg, '#ff3a3a')
        glow(gg, star.x, star.y, 5, '#ff3a3a', 0.35)
        gg.fillStyle = '#fff2c0'
        gg.fillRect(clock.x - 3, clock.y - 4, 7, 9) // the lit clock face
        gg.fillStyle = '#1a2a4a'
        gg.fillRect(clock.x, clock.y - 3, 1, 3), gg.fillRect(clock.x, clock.y, 3, 1)
      },
      sq,
      (gg, t) => {
        for (const l of lamps) {
          if (dark) glow(gg, l.x, l.y, 4, '#ffe2a0', 0.3)
          gg.fillStyle = dark ? '#fff0c0' : T('#e8e8e0')
          gg.fillRect(l.x - 1, l.y, 3, 2)
        }
        for (const m of people) {
          const x = Math.round((((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10)
          person(gg, x, m.y, { coat: m.coat, brolly: m.brolly, step: Math.sin(t * 6 + m.ph) > 0, wet, dark })
          // a fur hat (ushanka)
          if (!wet) (gg.fillStyle = dark ? '#3a2a20' : T('#5a4030')), gg.fillRect(x - 1, m.y - 7, 4, 2)
        }
      },
    ],
  }
}

export default {
  horizon: HORIZON,
  ground: GROUND,
  starsTo: 70,
  cloudTo: 40,
  bolt: 100,
  body: (phase) => (phase === 'night' ? { x: 160, y: 22 } : phase === 'day' ? { x: 170, y: 20 } : phase === 'dawn' ? { x: 300, y: 96 } : { x: 150, y: 92 }),
  build,
}

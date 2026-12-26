// Every pixel scene builds and draws a few frames in every light and weather, on a stand-in canvas that records
// nothing but checks the calls stay inside the picture's numbers (no NaN reaching fillRect).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { H, PLACES, W } from '../pixel-scene.js'
import { createScene } from '../pixel-draw.js'
import { SCENE_DRAW } from './index.js'

function fake(w, h) {
  const bad = []
  const ctx = {
    fillStyle: '#000000',
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    fillRect: (...a) => a.every(Number.isFinite) || bad.push(a),
    createImageData: (ww, hh) => ({ width: ww, height: hh, data: new Uint8ClampedArray(ww * hh * 4) }),
    getImageData: (x, y, ww, hh) => ({ width: ww, height: hh, data: new Uint8ClampedArray(ww * hh * 4) }),
    putImageData() {},
    drawImage: (c, ...a) => (c && a.every(Number.isFinite)) || bad.push(['drawImage', ...a]),
  }
  return { width: w, height: h, bad, getContext: () => ctx }
}

test('every place has a drawing and every drawing a place', () => {
  assert.deepEqual(Object.keys(SCENE_DRAW).sort(), PLACES.map((p) => p.id).sort())
})

test('every scene draws in every phase and weather', () => {
  const made = []
  const mk = (w, h) => {
    const c = fake(w, h)
    made.push(c)
    return c
  }
  for (const { id } of PLACES) {
    for (const phase of ['night', 'dawn', 'day', 'dusk']) {
      for (const [mode, code] of [['clear', 0], ['clear', 3], ['drizzle', 45], ['rain', 65], ['thunderstorm', 95], ['snow', 75], ['leaves', undefined]]) {
        const canvas = fake(W, H)
        const frame = createScene(canvas, { scene: id, phase, mode, code }, mk)
        for (const t of [-0.02, 0, 7.3, 61]) frame(t) // (a browser's first frame can be a little before 0)
        assert.deepEqual(canvas.bad.slice(0, 3), [], `${id} ${phase} ${mode}`)
      }
    }
  }
  assert.deepEqual(made.flatMap((c) => c.bad).slice(0, 3), [])
})

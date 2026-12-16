import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hotFor, alertStep, alertText, bucketize, HOLD_MS, REPEAT_MS } from './thermal.js'

const L = { cpu: 90, gpu: 85 }
// one sample every 30 s from t0, cpu/gpu values from arrays
const run = (cpu, gpu, t0 = 0) => cpu.map((c, i) => ({ t: t0 + i * 30_000, cpu: c, gpu: gpu[i] }))
const fill = (n, v) => Array(n).fill(v)

test('hotFor: run at/over the limit up to now; a gap or a cool reading breaks it', () => {
  const s = run([80, 91, 92, 93], [70, 70, 70, 70])
  assert.equal(hotFor(s, 'cpu', 90, 90_000), 60_000)
  assert.equal(hotFor(s, 'gpu', 85, 90_000), 0)
  assert.equal(hotFor(run([91, null, 92], [0, 0, 0]), 'cpu', 90, 60_000), 0)
})

test('alertStep: hot after 5 min, repeat hourly, cool after 5 min below limit - 5', () => {
  const a0 = { hot: false, since: null, last: 0, coolSince: null }
  const short = run(fill(5, 95), fill(5, 60)) // 2 min
  assert.equal(alertStep(short, a0, 120_000, L).send, null)
  const s = run(fill(12, 95), fill(12, 60)) // 5.5 min
  const r = alertStep(s, a0, 330_000, L)
  assert.equal(r.send, 'hot')
  assert.deepEqual(r.which, ['cpu'])
  assert.equal(alertStep(s, r.state, 330_000 + 30_000, L).send, null)
  assert.equal(alertStep(s, r.state, 330_000 + REPEAT_MS, L).send, 'still')
  // 88: under 90 but not 5 below -> stays hot, no post
  const warm = run(fill(20, 88), fill(20, 60))
  assert.equal(alertStep(warm, r.state, 19 * 30_000, L).send, null)
  const cool = run(fill(12, 80), fill(12, 60))
  const c = alertStep(cool, r.state, 11 * 30_000, L)
  assert.equal(c.send, 'cool')
  assert.equal(c.state.hot, false)
  assert.ok(HOLD_MS === 300_000)
})

test('alertText names the hot parts and current readings', () => {
  const s = run(fill(12, 93), fill(12, 86))
  const t = alertText('hot', ['cpu', 'gpu'], s, {}, 330_000, L)
  assert.match(t.title, /running hot/)
  assert.match(t.message, /CPU ≥ 90°C for 6 min, GPU ≥ 85°C for 6 min\. Now: CPU 93°C · GPU 86°C/)
})

test('bucketize keeps the hottest reading per bucket', () => {
  const b = bucketize([{ t: 0, cpu: 70, gpu: null }, { t: 60_000, cpu: 75, gpu: 60 }, { t: 130_000, cpu: 71, gpu: 61 }], 120_000)
  assert.deepEqual(b, [{ t: 0, cpu: 75, gpu: 60 }, { t: 120_000, cpu: 71, gpu: 61 }])
})

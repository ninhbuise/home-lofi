import { test } from 'node:test'
import assert from 'node:assert/strict'
import { H, HORIZON, PALETTE_KEYS, PLACES, W, mix, palette, phaseOf, ridge, rng, sceneFor, tint, twinPeaks, weatherLook } from './pixel-scene.js'

const SUNRISE = Date.parse('2026-11-29T05:49:00+07:00')
const SUNSET = Date.parse('2026-11-29T17:19:00+07:00')
const at = (hhmm) => Date.parse(`2026-11-29T${hhmm}:00+07:00`)

test('phaseOf: dawn and dusk around the city sunrise / sunset, day and night between', () => {
  assert.equal(phaseOf(at('03:00'), SUNRISE, SUNSET), 'night')
  assert.equal(phaseOf(at('05:30'), SUNRISE, SUNSET), 'dawn')
  assert.equal(phaseOf(at('06:15'), SUNRISE, SUNSET), 'dawn')
  assert.equal(phaseOf(at('12:00'), SUNRISE, SUNSET), 'day')
  assert.equal(phaseOf(at('17:00'), SUNRISE, SUNSET), 'dusk')
  assert.equal(phaseOf(at('18:30'), SUNRISE, SUNSET), 'night')
  // no sun times: the weather's day flag
  assert.equal(phaseOf(at('12:00'), null, null, false), 'night')
  assert.equal(phaseOf(at('03:00'), undefined, undefined, true), 'day')
})

test('weatherLook: each scene weather, anything else is a calm clear sky', () => {
  assert.ok(weatherLook('rain').rain > weatherLook('drizzle').rain)
  assert.equal(weatherLook('thunderstorm').thunder, true)
  assert.ok(weatherLook('snow').snow > 0)
  assert.ok(weatherLook('leaves').leaves > 0)
  assert.deepEqual(weatherLook('signature'), weatherLook('clear'))
  assert.deepEqual(weatherLook(undefined), weatherLook('clear'))
})

test('weatherLook: the live weather code tunes the look within its scene weather', () => {
  assert.ok(weatherLook('clear', 3).clouds > weatherLook('clear', 0).clouds) // overcast vs clear sky
  assert.equal(weatherLook('drizzle', 45).rain, 0) // fog: no rain, a haze instead
  assert.ok(weatherLook('drizzle', 45).haze > 0)
  assert.ok(weatherLook('rain', 65).rain > weatherLook('rain', 61).rain)
  assert.deepEqual(weatherLook('rain', 999), weatherLook('rain'))
  assert.deepEqual(weatherLook('clear', undefined), weatherLook('clear'))
})

test('palette: every color for every phase, darker skies in a storm', () => {
  for (const phase of ['night', 'dawn', 'day', 'dusk']) {
    const p = palette(phase, 'clear')
    assert.deepEqual(Object.keys(p), PALETTE_KEYS)
    for (const c of Object.values(p)) assert.match(c, /^#[0-9a-f]{6}$/)
  }
  const lum = (c) => [1, 3, 5].reduce((a, i) => a + parseInt(c.slice(i, i + 2), 16), 0)
  assert.ok(lum(palette('day', 'thunderstorm').skyTop) < lum(palette('day', 'clear').skyTop))
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080')
})

test('rng and ridge: the same town every time, inside the picture', () => {
  assert.deepEqual([rng(7)(), rng(7)()], [rng(7)(), rng(7)()].reverse().reverse())
  assert.notEqual(rng(7)(), rng(8)())
  const line = ridge(11, W, 22, 5)
  assert.equal(line.length, W)
  assert.deepEqual(line, ridge(11, W, 22, 5))
  for (const y of line) assert.ok(y > 5 && y < HORIZON, String(y))
  const peaks = twinPeaks(line, 262, 16, 12)
  assert.ok(Math.min(...peaks) < Math.min(...line)) // the summits stand above the range
  assert.ok(H > HORIZON)
})

test('tint: night is darker and bluer than day, gloom greys it', () => {
  const lum = (c) => [1, 3, 5].reduce((a, i) => a + parseInt(c.slice(i, i + 2), 16), 0)
  assert.equal(tint('#e8b830', 'day'), '#e8b830')
  assert.ok(lum(tint('#e8b830', 'night')) < lum(tint('#e8b830', 'day')))
  assert.notEqual(tint('#e8b830', 'day', 0.5), '#e8b830')
})

test('sceneFor: a city near a pixel scene calls it up, elsewhere nothing', () => {
  assert.equal(sceneFor(11.94646, 108.44193), 'lam-vien-square') // Đà Lạt (the default location)
  assert.equal(sceneFor(10.82302, 106.62965), 'ho-chi-minh-city')
  assert.equal(sceneFor(21.0245, 105.84117), 'ha-noi')
  assert.equal(sceneFor(20.95045, 107.07336), 'ha-long')
  assert.equal(sceneFor(15.87944, 108.335), 'hoi-an')
  assert.equal(sceneFor(51.50853, -0.12574), null) // London
  assert.equal(sceneFor(35.6895, 139.69171), 'tokyo')
  assert.equal(sceneFor(48.85341, 2.3488), 'paris')
  assert.equal(sceneFor(55.75222, 37.61556), 'moscow')
  assert.equal(sceneFor(1.28967, 103.85007), 'singapore')
  assert.equal(sceneFor(22.27832, 114.17469), 'hong-kong')
  assert.equal(sceneFor(16.06778, 108.22083), null) // Đà Nẵng: Hội An is 25 km off
  assert.equal(sceneFor(undefined, 1), null)
  for (const p of PLACES) assert.equal(sceneFor(p.lat, p.lon), p.id)
})

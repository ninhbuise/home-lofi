import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openMeteoUrl } from './upstream.js'

const DA_LAT = { lat: 11.95, lon: 108.44, tz: 'Asia/Ho_Chi_Minh', id: '1584071', name: 'Da Lat' }

test('openMeteoUrl: the forecast and air quality with every field the Weather card reads', () => {
  const f = openMeteoUrl('/weather', DA_LAT)
  assert.equal(f.origin + f.pathname, 'https://api.open-meteo.com/v1/forecast')
  assert.equal(f.searchParams.get('latitude'), '11.95')
  assert.equal(f.searchParams.get('timezone'), 'Asia/Ho_Chi_Minh')
  for (const k of ['temperature_2m', 'apparent_temperature', 'weather_code', 'is_day', 'wind_gusts_10m']) assert.ok(f.searchParams.get('current').split(',').includes(k), k)
  for (const k of ['sunrise', 'sunset', 'uv_index_max']) assert.ok(f.searchParams.get('daily').split(',').includes(k), k)
  const a = openMeteoUrl('/air-quality', DA_LAT)
  assert.equal(a.host, 'air-quality-api.open-meteo.com')
  assert.ok(a.searchParams.get('current').includes('us_aqi'))
  assert.throws(() => openMeteoUrl('/nope', DA_LAT))
})

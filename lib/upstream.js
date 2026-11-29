// Server-only: the weather for validated params (see parseWeatherParams), and the city search.
// Open-Meteo (free, no key: open-meteo.com) by default, whose answers are the shapes lib/weather.js reads. Or your own
// weather API in WEATHER_API_URL (/weather, /air-quality, /geo_search answering { data: <Open-Meteo shape> }).

const BASE = process.env.WEATHER_API_URL || ''
const OPTS = { next: { revalidate: 300 }, signal: () => AbortSignal.timeout(8000) }

// what the Weather card and its details panel read (lib/weather.js shapeDetail, sunToday, /api/weather)
const FORECAST = {
  current: 'temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,surface_pressure,cloud_cover',
  hourly: 'temperature_2m,weather_code,precipitation_probability',
  daily: 'weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,uv_index_max,sunrise,sunset',
  forecast_days: '7',
}
const AIR = { current: 'us_aqi,uv_index,pm2_5,pm10,ozone' }
const OPEN_METEO = {
  '/weather': ['https://api.open-meteo.com/v1/forecast', FORECAST],
  '/air-quality': ['https://air-quality-api.open-meteo.com/v1/air-quality', AIR],
}

// the Open-Meteo request for an endpoint + params (pure, for the tests)
export function openMeteoUrl(path, p) {
  const [base, fields] = OPEN_METEO[path] ?? []
  if (!base) throw new Error(`no Open-Meteo endpoint for ${path}`)
  const url = new URL(base)
  url.search = new URLSearchParams({ latitude: p.lat, longitude: p.lon, timezone: p.tz, ...fields })
  return url
}

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, next: OPTS.next, signal: OPTS.signal() })
  if (!res.ok) throw new Error(`upstream ${res.status}`)
  return res.json()
}

export async function upstream(path, p) {
  if (!BASE) return getJson(openMeteoUrl(path, p))
  const url = new URL(path, BASE)
  url.search = new URLSearchParams({
    latitudeRequest: p.lat,
    longitudeRequest: p.lon,
    manualTimezone: p.tz,
    locationIdRequest: p.id,
  })
  return (await getJson(url)).data
}

// city search -> Open-Meteo geocoding results ({ id, name, admin1, country, latitude, longitude, timezone }[])
export async function geoSearch(q) {
  if (!BASE) {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
    url.search = new URLSearchParams({ name: q, count: '10', language: 'en', format: 'json' })
    return (await getJson(url)).results ?? []
  }
  const res = await fetch(new URL('/geo_search', BASE), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ geoQuery: q }),
    signal: OPTS.signal(),
  })
  if (!res.ok) throw new Error(`upstream ${res.status}`)
  return (await res.json()).data?.results ?? []
}

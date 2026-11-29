import { parseGeoQuery, shapeGeo, memoCache } from '../../../lib/weather'
import { geoSearch } from '../../../lib/upstream'

const cache = memoCache(500, 24 * 60 * 60 * 1000)

export async function GET(request) {
  const q = parseGeoQuery(request.nextUrl.searchParams.get('q'))
  if (!q) return Response.json({ error: 'invalid query' }, { status: 400 })

  const key = q.toLowerCase()
  const hit = cache.get(key)
  if (hit) return Response.json(hit)

  try {
    const results = shapeGeo(await geoSearch(q))
    cache.set(key, results)
    return Response.json(results)
  } catch {
    return Response.json({ error: 'search unavailable' }, { status: 502 })
  }
}

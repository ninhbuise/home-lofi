import { accessUser } from '../../../../lib/access'
import { thermalHistory } from '../../../../lib/thermal'

const HEADERS = { 'cache-control': 'no-store, private' }

// The Hub's temperature chart: GET -> lib/thermal.js thermalHistory() { bucket, limits, points: [{ t, cpu, gpu }], hot,
// since }. Owner only (Cloudflare Access, lib/access.js), anyone else a 404.
export async function GET(request) {
  if (!(await accessUser(request))) return Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })
  return Response.json(thermalHistory(), { headers: HEADERS })
}

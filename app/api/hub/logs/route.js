import { accessUser } from '../../../../lib/access'
import { hubServices, unitLogs } from '../../../../lib/hub'

const HEADERS = { 'cache-control': 'no-store, private' }

// A service's journal for the Hub's Logs tab: GET ?id=<hub-services.json id>&lines=200[&after=<cursor>]
// -> { lines: [{ t, p, msg }], cursor }. Only ids from the file (never a unit name from the request), only the owner.
export async function GET(request) {
  const user = await accessUser(request)
  if (!user) return Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })
  const q = request.nextUrl.searchParams
  const svc = (await hubServices()).find((s) => s.id === q.get('id'))
  if (!svc) return Response.json({ error: 'unknown service' }, { status: 400, headers: HEADERS })
  try {
    return Response.json(await unitLogs(svc, { lines: q.get('lines'), after: q.get('after') }), { headers: HEADERS })
  } catch {
    return Response.json({ error: 'journal unavailable' }, { status: 502, headers: HEADERS })
  }
}

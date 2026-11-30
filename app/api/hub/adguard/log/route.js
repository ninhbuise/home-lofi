import { accessUser } from '../../../../../lib/access'
import { adguardOn, queryLog } from '../../../../../lib/adguard'

const HEADERS = { 'cache-control': 'no-store, private' }

// The Hub's AdGuard query log: GET ?search=<domain or client>&blocked=1&older=<time> -> { lines, older }
// (older: pass it back for the next page, null at the end). Only the owner.
export async function GET(request) {
  if (!adguardOn() || !(await accessUser(request))) return Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })
  const q = request.nextUrl.searchParams
  try {
    return Response.json(await queryLog({ search: q.get('search') || undefined, older: q.get('older') || undefined, blocked: q.get('blocked') === '1' }), { headers: HEADERS })
  } catch {
    return Response.json({ error: 'AdGuard Home did not answer' }, { status: 502, headers: HEADERS })
  }
}

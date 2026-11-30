import { accessUser } from '../../../../lib/access'
import { act, adguardOn, overview } from '../../../../lib/adguard'
import { sameOriginJson } from '../../../../lib/gate'

const HEADERS = { 'cache-control': 'no-store, private' }
const notFound = () => Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })

// The Hub's AdGuard tab (lib/adguard.js). Only the owner signed in through Cloudflare Access; 404 without AdGuard set up.
// GET -> { protection, version, queries, blocked, ms, topClients, topBlocked, topQueried, perHour, blockedPerHour,
//          devices: [{ id, name, ids, source, queries, blocked }], rules: [{ domain, kind }] }
export async function GET(request) {
  if (!adguardOn() || !(await accessUser(request))) return notFound()
  try {
    return Response.json(await overview(), { headers: HEADERS })
  } catch {
    return Response.json({ error: 'AdGuard Home did not answer' }, { status: 502, headers: HEADERS })
  }
}

// POST { action: 'protection', on } | { action: 'block-client' | 'unblock-client', id }
//    | { action: 'block-domain' | 'allow-domain' | 'forget-domain', domain } -> { ok } | { error }
// Only from the Hub page itself (a same-origin JSON request), never another site riding on the login.
export async function POST(request) {
  if (!adguardOn() || !(await accessUser(request))) return notFound()
  if (!sameOriginJson(request)) return Response.json({ error: 'forbidden' }, { status: 403, headers: HEADERS })
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'a JSON body' }, { status: 400, headers: HEADERS })
  }
  try {
    const err = await act(body)
    return err ? Response.json({ error: err }, { status: 400, headers: HEADERS }) : Response.json({ ok: true }, { headers: HEADERS })
  } catch {
    return Response.json({ error: 'AdGuard Home did not answer' }, { status: 502, headers: HEADERS })
  }
}

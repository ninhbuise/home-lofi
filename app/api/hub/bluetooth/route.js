import { accessUser } from '../../../../lib/access'
import { act, overview } from '../../../../lib/bluetooth'
import { sameOriginJson } from '../../../../lib/gate'

const HEADERS = { 'cache-control': 'no-store, private' }
const notFound = () => Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })

// The Hub's Speaker tab (lib/bluetooth.js). Only the owner signed in through Cloudflare Access, anyone else a 404.
// GET -> { available, powered, scanning, scanLeft, speaker, hold, output, devices }
export async function GET(request) {
  if (!(await accessUser(request))) return notFound()
  return Response.json(await overview(), { headers: HEADERS })
}

// POST { action: 'scan' | 'stop-scan' } | { action: 'power', on } | { action: 'pair' | 'connect' | 'disconnect' | 'forget', mac }
// -> { ok } | { error }. Only from the Hub page itself (a same-origin JSON request).
export async function POST(request) {
  if (!(await accessUser(request))) return notFound()
  if (!sameOriginJson(request)) return Response.json({ error: 'forbidden' }, { status: 403, headers: HEADERS })
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'a JSON body' }, { status: 400, headers: HEADERS })
  }
  const err = await act(body)
  return err ? Response.json({ error: err }, { status: 400, headers: HEADERS }) : Response.json({ ok: true }, { headers: HEADERS })
}

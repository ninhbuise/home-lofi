import { gateOk } from '../../../lib/gate'
import { accessUser } from '../../../lib/access'
import { hostStats, agentStats } from '../../../lib/host'
import { widgetStats } from '../../../lib/widgets'
import { internalServices, liveOf } from '../../../lib/internal'
import { pcStatus } from '../../../lib/pc'

const HEADERS = { 'cache-control': 'no-store, private' }

export async function GET(request) {
  // the proxy's gate, or the owner signed in through Cloudflare Access (when Access covers /api/private too)
  const viaAccess = gateOk(request.headers.get('x-home-gate')) ? null : await accessUser(request)
  if (!gateOk(request.headers.get('x-home-gate')) && !viaAccess) return Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })
  const [stats, list, widgets, hosts, pc] = await Promise.all([hostStats(), internalServices(), widgetStats(), agentStats(), pcStatus()])
  // a service with "widget": "<id>" in the JSON gets that widget's live numbers as stats: [[label, value], ...]
  const lives = await liveOf(list)
  const withStats = list.map(({ widget, ...s }, i) => ({ ...s, live: lives[i], ...(widget && widgets[widget] && { stats: widgets[widget] }) }))
  return Response.json({ user: viaAccess || request.headers.get('remote-user') || null, name: process.env.SERVER_NAME || 'Server', stats, hosts, pc, services: withStats, widgets }, { headers: HEADERS })
}

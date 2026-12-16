import { accessUser } from '../../../../lib/access'
import { gpuStats, hubServices, unitStatus } from '../../../../lib/hub'
import { batteryStats, hostStats } from '../../../../lib/host'
import { adguardOn } from '../../../../lib/adguard'
import { diskStats } from '../../../../lib/disks'

const HEADERS = { 'cache-control': 'no-store, private' }

// The Hub's overview: GET -> { user, name, host (lib/host.js hostStats), gpu, battery (lib/host.js batteryStats, null without one), services: [{ id, name, icon, unit,
// state, sub, since, restarts, mem, cpuSec }], disks (lib/disks.js diskStats) }. Only the owner signed in through Cloudflare Access (lib/access.js),
// anyone else a 404.
export async function GET(request) {
  const user = await accessUser(request)
  if (!user) return Response.json({ error: 'not found' }, { status: 404, headers: HEADERS })
  const list = await hubServices()
  const [host, gpu, battery, disks, states] = await Promise.all([hostStats(), gpuStats(), batteryStats(), diskStats(), Promise.all(list.map(unitStatus))])
  const services = list.map(({ scope, ...s }, i) => ({ ...s, scope, ...states[i] }))
  return Response.json({ user, name: process.env.SERVER_NAME || 'Server', host, gpu, battery, disks, services, adguard: adguardOn() }, { headers: HEADERS })
}

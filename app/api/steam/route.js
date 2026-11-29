import { STEAM_ID } from '../../../lib/data'
import { steamStatus } from '../../../lib/steam'

// Public Steam status for the Steam card (lib/steam.js): status, the game being played, games owned, hours.
export async function GET() {
  // no STEAM_ID in .env: no Steam card
  if (!STEAM_ID) return Response.json({ error: 'off' }, { status: 404, headers: { 'cache-control': 'no-store' } })
  try {
    return Response.json(await steamStatus(), { headers: { 'cache-control': 'public, max-age=60' } })
  } catch {
    return Response.json({ error: true }, { status: 502, headers: { 'cache-control': 'no-store' } })
  }
}

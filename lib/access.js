// Cloudflare Access: who is signed in, for the owner's Hub (/hub, /api/hub/*). Server-only.
// Cloudflare checks the login (email code, GitHub...) before a request on a protected path reaches the tunnel, then
// adds `Cf-Access-Jwt-Assertion`: a JWT signed with the team's keys. This verifies it here too, so a request that skips
// Cloudflare (anything on this machine can reach 127.0.0.1:3000) or a path Access doesn't cover gets nothing. Fail closed.
//
// .env: CF_ACCESS_TEAM = the team domain (myteam.cloudflareaccess.com), CF_ACCESS_AUD = the Access application's
// "Application Audience (AUD) Tag". HUB_EMAILS (optional, comma-separated): only these emails, on top of the Access policy.
import { createPublicKey, verify } from 'node:crypto'

const env = process.env
const SKEW = 60 // s of clock difference allowed on exp / nbf
const KEYS_TTL = 3600_000

export const teamUrl = (team = env.CF_ACCESS_TEAM) => {
  const t = (team ?? '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')
  return t ? `https://${t.includes('.') ? t : `${t}.cloudflareaccess.com`}` : ''
}
export const accessOn = () => Boolean(teamUrl() && env.CF_ACCESS_AUD)

const b64json = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'))

// token + { kid: KeyObject } -> the claims, or null. Pure (no network) so node:test can check every rule.
export function verifyJwt(token, keys, { aud, iss, now = Date.now() / 1000 }) {
  if (typeof token !== 'string' || token.length > 8192) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  let head, claims
  try {
    head = b64json(parts[0])
    claims = b64json(parts[1])
  } catch {
    return null
  }
  if (head?.alg !== 'RS256' || !claims || typeof claims !== 'object') return null
  const key = keys[head.kid]
  if (!key) return null
  const ok = verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))
  if (!ok) return null
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!aud || !auds.includes(aud)) return null
  if (claims.iss !== iss) return null
  if (typeof claims.exp !== 'number' || claims.exp + SKEW < now) return null
  if (typeof claims.nbf === 'number' && claims.nbf - SKEW > now) return null
  return claims
}

// HUB_EMAILS: empty = whoever the Access policy lets in
export function emailAllowed(email, list = env.HUB_EMAILS) {
  const allowed = (list ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return typeof email === 'string' && email.length > 0 && (!allowed.length || allowed.includes(email.toLowerCase()))
}

// the team's signing keys, { kid: KeyObject }, kept an hour; fetched again early when a token names a new kid
let cache = { url: '', at: 0, keys: {} }
async function teamKeys(url, kid) {
  const fresh = cache.url === url && Date.now() - cache.at < KEYS_TTL
  if (fresh && (!kid || cache.keys[kid])) return cache.keys
  // a new kid at most once a minute (an attacker's made-up kid can't make every request ask Cloudflare)
  if (cache.url === url && Date.now() - cache.at < 60_000) return cache.keys
  const r = await fetch(`${url}/cdn-cgi/access/certs`, { cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!r.ok) throw new Error(`access certs ${r.status}`)
  const keys = {}
  for (const jwk of (await r.json()).keys ?? []) {
    try {
      if (jwk.kid && jwk.kty === 'RSA') keys[jwk.kid] = createPublicKey({ key: jwk, format: 'jwk' })
    } catch {}
  }
  cache = { url, at: Date.now(), keys }
  return keys
}

// the signed-in owner's email, or null (not set up, no token, a bad one, someone else)
export async function accessUser(request) {
  if (!accessOn()) return null
  const token = request.headers.get('cf-access-jwt-assertion')
  if (!token) return null
  const iss = teamUrl()
  try {
    const kid = b64json(token.split('.')[0])?.kid
    const claims = verifyJwt(token, await teamKeys(iss, kid), { aud: env.CF_ACCESS_AUD, iss })
    return claims && emailAllowed(claims.email) ? claims.email : null
  } catch {
    return null
  }
}

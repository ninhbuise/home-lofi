import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { emailAllowed, teamUrl, verifyJwt } from './access.js'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
const ISS = 'https://myteam.cloudflareaccess.com'
const AUD = 'aud-tag-123'
const NOW = 1_800_000_000
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
function jwt(claims, { kid = 'k1', alg = 'RS256', key = privateKey } = {}) {
  const head = b64({ alg, kid, typ: 'JWT' })
  const body = b64(claims)
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), key).toString('base64url')}`
}
const good = { aud: [AUD], iss: ISS, email: 'me@example.com', exp: NOW + 600, nbf: NOW - 10, iat: NOW - 10 }
const opts = { aud: AUD, iss: ISS, now: NOW }
const keys = { k1: publicKey }

test('verifyJwt: a token Cloudflare signed for this app passes', () => {
  assert.equal(verifyJwt(jwt(good), keys, opts)?.email, 'me@example.com')
  assert.equal(verifyJwt(jwt({ ...good, aud: AUD }), keys, opts)?.email, 'me@example.com') // aud as a plain string
})

test('verifyJwt: anything else fails closed', () => {
  assert.equal(verifyJwt(jwt(good, { key: other.privateKey }), keys, opts), null) // someone else's key
  assert.equal(verifyJwt(jwt(good, { kid: 'nope' }), keys, opts), null) // a key the team doesn't have
  assert.equal(verifyJwt(jwt(good, { alg: 'none' }), keys, opts), null)
  assert.equal(verifyJwt(jwt(good, { alg: 'HS256' }), keys, opts), null)
  assert.equal(verifyJwt(jwt({ ...good, aud: ['another-app'] }), keys, opts), null)
  assert.equal(verifyJwt(jwt({ ...good, iss: 'https://evil.cloudflareaccess.com' }), keys, opts), null)
  assert.equal(verifyJwt(jwt({ ...good, exp: NOW - 120 }), keys, opts), null) // expired
  assert.equal(verifyJwt(jwt({ ...good, exp: undefined }), keys, opts), null)
  assert.equal(verifyJwt(jwt({ ...good, nbf: NOW + 120 }), keys, opts), null) // not yet
  assert.equal(verifyJwt(jwt(good), keys, { ...opts, aud: '' }), null) // no AUD configured
  // a payload changed after signing
  const [h, , s] = jwt(good).split('.')
  assert.equal(verifyJwt(`${h}.${b64({ ...good, email: 'evil@example.com' })}.${s}`, keys, opts), null)
  for (const bad of [undefined, '', 'a.b', 'a.b.c', 'x'.repeat(9000), 42]) assert.equal(verifyJwt(bad, keys, opts), null)
})

test('verifyJwt: a minute of clock skew is fine', () => {
  assert.ok(verifyJwt(jwt({ ...good, exp: NOW - 30 }), keys, opts))
  assert.ok(verifyJwt(jwt({ ...good, nbf: NOW + 30 }), keys, opts))
})

test('teamUrl: the team domain in any spelling', () => {
  assert.equal(teamUrl('myteam.cloudflareaccess.com'), ISS)
  assert.equal(teamUrl('https://myteam.cloudflareaccess.com/'), ISS)
  assert.equal(teamUrl('myteam'), ISS)
  assert.equal(teamUrl(''), '')
  assert.equal(teamUrl(undefined), '')
})

test('emailAllowed: HUB_EMAILS narrows the policy, empty leaves it to Access', () => {
  assert.equal(emailAllowed('me@example.com', ''), true)
  assert.equal(emailAllowed('Me@Example.com', 'me@example.com, other@example.com'), true)
  assert.equal(emailAllowed('stranger@example.com', 'me@example.com'), false)
  assert.equal(emailAllowed('', ''), false)
  assert.equal(emailAllowed(undefined, ''), false)
})

test('accessUser: the request header, the team keys fetched from Cloudflare, HUB_EMAILS', async (t) => {
  const { accessUser } = await import('./access.js')
  const saved = { ...process.env }
  const realFetch = globalThis.fetch
  t.after(() => ((process.env = saved), (globalThis.fetch = realFetch)))
  const asked = []
  globalThis.fetch = async (url) => (asked.push(String(url)), Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }))
  const req = (token) => new Request('http://x/api/hub/status', { headers: token ? { 'cf-access-jwt-assertion': token } : {} })
  const now = Math.floor(Date.now() / 1000)
  const token = jwt({ ...good, exp: now + 600, nbf: now - 10 })

  delete process.env.CF_ACCESS_TEAM
  assert.equal(await accessUser(req(token)), null) // not set up: nobody
  Object.assign(process.env, { CF_ACCESS_TEAM: 'myteam', CF_ACCESS_AUD: AUD, HUB_EMAILS: '' })
  assert.equal(await accessUser(req()), null) // no token
  assert.equal(await accessUser(req(token)), 'me@example.com')
  assert.deepEqual(asked, ['https://myteam.cloudflareaccess.com/cdn-cgi/access/certs'])
  assert.equal(await accessUser(req(jwt({ ...good, exp: now + 600 }, { key: other.privateKey }))), null)
  process.env.HUB_EMAILS = 'someone-else@example.com'
  assert.equal(await accessUser(req(token)), null)
})

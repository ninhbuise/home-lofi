import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backPath, safeBack, signInUrl } from './data.js'

test('signInUrl: no Authelia portal -> Cloudflare Access through /hub, back to the same page', () => {
  assert.equal(signInUrl('https://home.ilpanda.dev/'), '/hub?rd=%2F')
  assert.equal(signInUrl('https://home.ilpanda.dev/?station=lofi#x'), '/hub?rd=%2F%3Fstation%3Dlofi%23x')
  assert.equal(backPath('not a url'), '/')
})

test('safeBack: only paths on this site', () => {
  for (const ok of ['/', '/?station=lofi', '/hub#dapan']) assert.equal(safeBack(ok), ok)
  for (const bad of [null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)', 'evil.com', '/\nx']) assert.equal(safeBack(bad), null, String(bad))
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanClientId, cleanDomain, editAccess, editRules, ruleList, shapeDevices, shapeLogItem, shapeStats } from './adguard.js'

test('cleanDomain: a host from what people type or paste, nothing else', () => {
  assert.equal(cleanDomain('Ads.Example.com'), 'ads.example.com')
  assert.equal(cleanDomain('https://tracker.example.com/pixel?x=1'), 'tracker.example.com')
  assert.equal(cleanDomain('*.example.com'), 'example.com')
  assert.equal(cleanDomain('example.com.'), 'example.com')
  for (const bad of ['', 'localhost', 'no spaces.com', '||evil.com^', 'a'.repeat(300) + '.com', null, 42, '@@x.com']) assert.equal(cleanDomain(bad), null, String(bad))
})

test('cleanClientId: IPs, CIDRs, MACs and client names only', () => {
  assert.equal(cleanClientId(' 192.168.1.50 '), '192.168.1.50')
  assert.equal(cleanClientId('192.168.1.0/24'), '192.168.1.0/24')
  assert.equal(cleanClientId('AA:BB:CC:DD:EE:FF'), 'aa:bb:cc:dd:ee:ff')
  assert.equal(cleanClientId('fe80::1'), 'fe80::1')
  assert.equal(cleanClientId('kids-tablet'), 'kids-tablet')
  for (const bad of ['', 'a b', '1.2.3.4; rm', null, '<script>']) assert.equal(cleanClientId(bad), null, String(bad))
})

test('editRules / ruleList: block replaces allow and back, forget removes both, other rules stay', () => {
  const start = ['! my notes', '||keep.com^', '@@||x.com^']
  assert.deepEqual(editRules(start, 'block-domain', 'x.com'), ['! my notes', '||keep.com^', '||x.com^'])
  assert.deepEqual(editRules(start, 'allow-domain', 'keep.com'), ['! my notes', '@@||x.com^', '@@||keep.com^'])
  assert.deepEqual(editRules(start, 'forget-domain', 'x.com'), ['! my notes', '||keep.com^'])
  assert.deepEqual(editRules(['||a.com^'], 'block-domain', 'a.com'), ['||a.com^']) // no duplicates
  assert.deepEqual(ruleList(start), [{ domain: 'keep.com', kind: 'block' }, { domain: 'x.com', kind: 'allow' }])
})

test('shapeStats: totals, average in ms, tops as pairs', () => {
  const s = shapeStats(
    { num_dns_queries: 120, num_blocked_filtering: 30, avg_processing_time: 0.02345, top_clients: [{ '192.168.1.5': 80 }], top_blocked_domains: [{ 'ads.x.com': 9 }], top_queried_domains: [], dns_queries: Array(30).fill(1), blocked_filtering: [] },
    { protection_enabled: true, version: 'v1.0.0' },
  )
  assert.equal(s.protection, true)
  assert.equal(s.ms, 23.5)
  assert.deepEqual(s.topClients, [['192.168.1.5', 80]])
  assert.deepEqual(s.topBlocked, [['ads.x.com', 9]])
  assert.equal(s.perHour.length, 24)
  assert.equal(shapeStats(null, null).queries, 0)
})

test('shapeDevices: saved, discovered and stats-only devices merged once each, blocked first', () => {
  const devices = shapeDevices(
    { clients: [{ name: 'panda-server', ids: ['127.0.0.1', '192.168.1.22'] }], auto_clients: [{ ip: '192.168.1.22', name: 'dup' }, { ip: '192.168.1.40', name: 'iphone', source: 'rdns' }] },
    { disallowed_clients: ['192.168.1.66', '192.168.1.40'] },
    [['192.168.1.22', 50], ['192.168.1.40', 7], ['192.168.1.77', 3]],
  )
  assert.deepEqual(
    devices.map((d) => [d.id, d.name, d.source, d.queries, d.blocked]),
    [
      ['192.168.1.40', 'iphone', 'rdns', 7, true],
      ['192.168.1.66', null, 'blocked', 0, true],
      ['127.0.0.1', 'panda-server', 'saved', 50, false],
      ['192.168.1.77', null, 'query log', 3, false],
    ],
  )
})

test('editAccess: block adds once, unblock removes, the rest of the list kept', () => {
  const access = { allowed_clients: [], disallowed_clients: ['10.0.0.9'], blocked_hosts: ['version.bind'] }
  assert.deepEqual(editAccess(access, 'block-client', '10.0.0.5').disallowed_clients, ['10.0.0.9', '10.0.0.5'])
  assert.deepEqual(editAccess(access, 'block-client', '10.0.0.9').disallowed_clients, ['10.0.0.9'])
  assert.deepEqual(editAccess(access, 'unblock-client', '10.0.0.9'), { allowed_clients: [], disallowed_clients: [], blocked_hosts: ['version.bind'] })
})

test('shapeLogItem: blocked by a filter, allowed, plain', () => {
  const base = { time: '2026-11-29T11:56:57Z', client: '192.168.1.22', client_info: { name: 'panda-server' }, question: { name: 'doubleclick.net', type: 'A' }, elapsedMs: '0.42', cached: false }
  const b = shapeLogItem({ ...base, reason: 'FilteredBlackList', rules: [{ text: '||doubleclick.net^' }] })
  assert.deepEqual([b.blocked, b.allowed, b.rule, b.ms, b.name], [true, false, '||doubleclick.net^', 0.4, 'panda-server'])
  assert.equal(shapeLogItem({ ...base, reason: 'NotFilteredAllowList' }).allowed, true)
  const ok = shapeLogItem({ ...base, reason: 'NotFilteredNotFound', answer: [{ type: 'CNAME', value: 'x' }, { type: 'A', value: '1.2.3.4' }] })
  assert.deepEqual([ok.blocked, ok.answer], [false, '1.2.3.4'])
})

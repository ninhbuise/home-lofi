import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanServices, cleanUrl, MAX_SERVICES, parseGpu, parseJournal, parseShow } from './hub.js'

test('cleanUrl: http(s) pages only', () => {
  assert.equal(cleanUrl('https://panda.example.ts.net'), 'https://panda.example.ts.net/')
  assert.equal(cleanUrl('http://100.64.0.1:3001'), 'http://100.64.0.1:3001/')
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'http://user:pw@host/', '/relative', 'not a url', '', 42, null, `https://x.dev/${'a'.repeat(300)}`])
    assert.equal(cleanUrl(bad), null, String(bad))
})

test('cleanServices: a url is kept only when it is a web page', () => {
  const [ok, bad] = cleanServices([
    { id: 'jf', unit: 'jellyfin.service', url: 'https://jf.example.net' },
    { id: 'x', unit: 'x.service', url: 'javascript:alert(1)' },
  ])
  assert.equal(ok.url, 'https://jf.example.net/')
  assert.equal('url' in bad, false)
})

test('cleanServices: well-formed entries only, defaults filled in', () => {
  const out = cleanServices([
    { id: 'dapan', name: 'Dapan', unit: 'dapan.service', scope: 'user', icon: 'fa-brands fa-discord' },
    { id: 'tts', unit: 'dapan-tts' }, // no .service, no name / scope / icon
    { id: 'sys', unit: 'ssh.service', scope: 'system' },
    { id: 'dapan', unit: 'other.service' }, // duplicate id
    { id: 'Bad Id', unit: 'x.service' },
    { id: 'inject', unit: 'x.service; rm -rf /' },
    { id: 'flag', unit: '--all' },
    { id: 'icon', unit: 'y.service', icon: 'x" onload="alert(1)' },
    null,
    'dapan',
  ])
  assert.deepEqual(out, [
    { id: 'dapan', name: 'Dapan', unit: 'dapan.service', scope: 'user', icon: 'fa-brands fa-discord' },
    { id: 'tts', name: 'tts', unit: 'dapan-tts.service', scope: 'user', icon: 'fa-solid fa-cube' },
    { id: 'sys', name: 'sys', unit: 'ssh.service', scope: 'system', icon: 'fa-solid fa-cube' },
    { id: 'icon', name: 'icon', unit: 'y.service', scope: 'user', icon: 'fa-solid fa-cube' },
  ])
  assert.deepEqual(cleanServices({ id: 'x' }), [])
  assert.equal(cleanServices(Array.from({ length: 50 }, (_, i) => ({ id: `s${i}`, unit: `s${i}.service` }))).length, MAX_SERVICES)
})

test('parseShow: systemctl show -> status', () => {
  const s = parseShow('MainPID=121344\nNRestarts=2\nMemoryCurrent=39542784\nCPUUsageNSec=30825607000\nLoadState=loaded\nActiveState=active\nSubState=running\nActiveEnterTimestamp=@1795925171\n')
  assert.deepEqual(s, { state: 'active', sub: 'running', pid: 121344, since: 1795925171000, restarts: 2, mem: 39542784, cpuSec: 31 })
  const off = parseShow('MainPID=0\nNRestarts=0\nMemoryCurrent=[not set]\nCPUUsageNSec=[not set]\nLoadState=loaded\nActiveState=inactive\nSubState=dead\nActiveEnterTimestamp=\n')
  assert.deepEqual(off, { state: 'inactive', sub: 'dead', pid: null, since: null, restarts: 0, mem: null, cpuSec: null })
  assert.equal(parseShow('LoadState=not-found\nActiveState=inactive\n').state, 'missing')
  assert.equal(parseShow('MemoryCurrent=18446744073709551615\n').mem, null) // systemd's "infinity"
})

test('parseJournal: lines, priorities, the last cursor; colors and bad lines dropped', () => {
  const text = [
    JSON.stringify({ __CURSOR: 'c1', __REALTIME_TIMESTAMP: '1795925171239893', PRIORITY: '6', MESSAGE: '\u001b[32m INFO\u001b[0m dapan: ready' }),
    'not json',
    JSON.stringify({ __CURSOR: 'c2', __REALTIME_TIMESTAMP: '1795925172000000', PRIORITY: '3', MESSAGE: [104, 105, 255] }),
    JSON.stringify({ __CURSOR: 'c3', __REALTIME_TIMESTAMP: '1795925173000000', MESSAGE: null }),
    '',
  ].join('\n')
  const { lines, cursor } = parseJournal(text)
  assert.equal(cursor, 'c3')
  assert.deepEqual(lines[0], { t: 1795925171240, p: 6, msg: ' INFO dapan: ready' })
  assert.equal(lines[1].p, 3)
  assert.ok(lines[1].msg.startsWith('hi'))
  assert.deepEqual(lines[2], { t: 1795925173000, p: 6, msg: '' })
  assert.deepEqual(parseJournal(''), { lines: [], cursor: null })
})

test('parseGpu: nvidia-smi CSV', () => {
  assert.deepEqual(parseGpu('NVIDIA GeForce GTX 1050, 7, 751, 4096, 33\n'), { name: 'NVIDIA GeForce GTX 1050', util: 7, mem: { used: 751 * 2 ** 20, total: 4096 * 2 ** 20 }, temp: 33 })
  assert.equal(parseGpu(''), null)
  assert.equal(parseGpu('No devices were found'), null)
})

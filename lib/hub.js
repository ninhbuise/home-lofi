// The owner's Hub (/hub): systemd status and journal logs of the services listed in hub-services.json, plus the GPU.
// Server-only: import it only from app/api/hub/**. Read-only on purpose: nothing here starts, stops or writes anything,
// and only units named in the file can be asked about. Commands run without a shell (execFile, fixed arguments).
//
// hub-services.json (HUB_SERVICES_FILE, default next to the app): [{ "id", "name", "unit", "scope", "icon" }]
//   id: a-z 0-9 - (the tab's key) · unit: the systemd unit (dapan.service) · scope: "user" (systemctl --user, default)
//   or "system" · icon: a Font Awesome class (optional) · url: the service's web page, http(s) only (optional: shown in
//   the Hub's quick-link bar). Read again whenever it changes: no restart to add a service.
import { execFile } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const ID = /^[a-z0-9][a-z0-9-]{0,31}$/
const UNIT = /^[A-Za-z0-9][A-Za-z0-9@._:-]{0,99}$/
const ICON = /^fa-[a-z]+( fa-[a-z0-9-]+)+$/
export const MAX_SERVICES = 30
export const MAX_LINES = 500

// a web page to link to: http(s) only (no javascript:, data:...), no credentials in it, a sane length; else null
export function cleanUrl(v) {
  if (typeof v !== 'string' || v.length > 300) return null
  try {
    const u = new URL(v)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password ? u.href : null
  } catch {
    return null
  }
}

// the standalone server (next build's output: `node .next/standalone/server.js`) runs from .next/standalone, so the
// default is the project folder above it, where the file lives
const projectDir = () => {
  const cwd = /*turbopackIgnore: true*/ process.cwd()
  return path.basename(cwd) === 'standalone' && path.basename(path.dirname(cwd)) === '.next' ? path.dirname(path.dirname(cwd)) : cwd
}
const file = () => process.env.HUB_SERVICES_FILE || path.join(projectDir(), 'hub-services.json')

// the file's JSON -> the services it lists that are well formed (a bad entry is left out, not trusted)
export function cleanServices(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const s of list) {
    if (!s || typeof s !== 'object' || !ID.test(s.id ?? '') || seen.has(s.id)) continue
    const unit = typeof s.unit === 'string' && UNIT.test(s.unit) ? s.unit : null
    if (!unit) continue
    seen.add(s.id)
    const url = cleanUrl(s.url)
    out.push({
      id: s.id,
      name: typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 40) : s.id,
      unit: unit.includes('.') ? unit : `${unit}.service`,
      scope: s.scope === 'system' ? 'system' : 'user',
      icon: typeof s.icon === 'string' && ICON.test(s.icon) ? s.icon : 'fa-solid fa-cube',
      ...(url && { url }),
    })
    if (out.length >= MAX_SERVICES) break
  }
  return out
}

let cached = { mtime: -1, list: [] }
export async function hubServices() {
  try {
    const { mtimeMs } = await stat(/*turbopackIgnore: true*/ file())
    if (mtimeMs !== cached.mtime) cached = { mtime: mtimeMs, list: cleanServices(JSON.parse(await readFile(/*turbopackIgnore: true*/ file(), 'utf8'))) }
    return cached.list
  } catch {
    return []
  }
}

function run(cmd, args, { timeout = 5000, maxBuffer = 4 << 20 } = {}) {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { timeout, maxBuffer, env: { ...process.env, SYSTEMD_COLORS: '0', SYSTEMD_PAGER: '' } }, (err, stdout) =>
      // systemctl show exits 0 even for an unknown unit; journalctl exits 1 with no entries: keep any output
      err && !stdout ? reject(err) : resolve(stdout),
    ),
  )
}
const scopeArg = (s) => (s.scope === 'user' ? ['--user'] : [])

// `systemctl show -p ...` key=value lines -> the status the Hub shows
const PROPS = ['ActiveState', 'SubState', 'MainPID', 'ActiveEnterTimestamp', 'NRestarts', 'MemoryCurrent', 'CPUUsageNSec', 'LoadState']
const num = (v) => (/^\d+$/.test(v ?? '') ? Number(v) : null) // "[not set]" and the max uint64 placeholder -> null
export function parseShow(text) {
  const kv = Object.fromEntries(
    text
      .split('\n')
      .map((l) => l.split(/=(.*)/s))
      .filter((p) => p.length > 1),
  )
  const since = Number(/^@(\d+)/.exec(kv.ActiveEnterTimestamp ?? '')?.[1]) * 1000 // --timestamp=unix: "@1764370000"
  const mem = num(kv.MemoryCurrent)
  return {
    state: kv.LoadState === 'not-found' ? 'missing' : kv.ActiveState || 'unknown',
    sub: kv.SubState || null,
    pid: num(kv.MainPID) || null,
    since: since > 0 ? since : null,
    restarts: num(kv.NRestarts),
    mem: mem != null && mem < 2 ** 50 ? mem : null,
    cpuSec: num(kv.CPUUsageNSec) != null && num(kv.CPUUsageNSec) < 2 ** 62 ? Math.round(num(kv.CPUUsageNSec) / 1e9) : null,
  }
}

export async function unitStatus(s) {
  try {
    return parseShow(await run('systemctl', [...scopeArg(s), 'show', s.unit, '--no-pager', '--timestamp=unix', `--property=${PROPS.join(',')}`]))
  } catch {
    return { state: 'unknown' }
  }
}

// ANSI colors (tracing, cargo) and other control characters out of a log line
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b[@-Z\\-_]|[\x00-\x08\x0b-\x1f\x7f]/g
// journal MESSAGE: a string, or an array of bytes when it isn't valid UTF-8
const message = (m) => (Array.isArray(m) ? Buffer.from(m).toString('utf8') : typeof m === 'string' ? m : '').replace(ANSI, '')

// `journalctl -o json` output -> { lines: [{ t (ms), p (0-7), msg }], cursor } (cursor: the last line's, to ask after)
export function parseJournal(text) {
  const lines = []
  let cursor = null
  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue
    let e
    try {
      e = JSON.parse(raw)
    } catch {
      continue
    }
    cursor = e.__CURSOR ?? cursor
    lines.push({ t: Math.round(Number(e.__REALTIME_TIMESTAMP) / 1000) || null, p: Number(e.PRIORITY ?? 6), msg: message(e.MESSAGE).slice(0, 4000) })
  }
  return { lines, cursor }
}

const CURSOR = /^[A-Za-z0-9=;_-]{1,512}$/
// the newest `lines` lines, or with `after` (a cursor from before) only the ones since
export async function unitLogs(s, { lines = 200, after } = {}) {
  const n = Math.min(MAX_LINES, Math.max(1, Number(lines) || 200))
  const args = [...scopeArg(s), '-u', s.unit, '-o', 'json', '--no-pager', '-n', String(n)]
  if (after && CURSOR.test(after)) args.push(`--after-cursor=${after}`)
  const out = parseJournal(await run('journalctl', args, { timeout: 8000 }))
  return { lines: out.lines, cursor: out.cursor ?? (CURSOR.test(after ?? '') ? after : null) }
}

// nvidia-smi's CSV -> { name, util %, mem { used, total } bytes, temp °C }, or null without an NVIDIA GPU
export function parseGpu(text) {
  const [name, util, used, total, temp] = (text.split('\n')[0] ?? '').split(',').map((s) => s.trim())
  if (!name || !Number.isFinite(Number(total))) return null
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : null)
  return { name, util: n(util), mem: { used: n(used) * 2 ** 20, total: n(total) * 2 ** 20 }, temp: n(temp) }
}
export async function gpuStats() {
  try {
    return parseGpu(await run('nvidia-smi', ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'], { timeout: 4000 }))
  } catch {
    return null
  }
}

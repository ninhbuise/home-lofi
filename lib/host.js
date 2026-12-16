// Host stats for /api/private. Server-only: import it only from app/api/private/route.js.
// Inside a normal Docker container /proc and /sys show HOST values, so no mounts are needed.
// Every field is independently null on error (e.g. macOS dev has no /proc).
import { readFile, readdir, statfs } from 'node:fs/promises'

const read = (p) => readFile(p, 'utf8')
const ls = (d) => readdir(d).catch(() => [])
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)))

// First line of /proc/stat -> { idle, total } jiffies (user..steal; guest is already counted in user/nice).
export function parseCpu(text) {
  const [label, ...rest] = text.split('\n')[0].trim().split(/\s+/)
  const n = rest.slice(0, 8).map(Number)
  if (label !== 'cpu' || n.length < 4 || n.some(Number.isNaN)) throw new Error('bad /proc/stat')
  return { idle: n[3] + (n[4] || 0), total: n.reduce((a, b) => a + b, 0) }
}

// % busy between two parseCpu samples
export function cpuBusy(a, b) {
  const dt = b.total - a.total
  // clamp: iowait may go backwards (kernel docs), which can push the raw value past 0-100
  return dt > 0 ? Math.min(100, Math.max(0, Math.round(100 * (1 - (b.idle - a.idle) / dt)))) : null
}

// /proc/meminfo -> { used, total } bytes, used = MemTotal - MemAvailable
export function parseMem(text) {
  const kb = (k) => Number(text.match(new RegExp(`^${k}:\\s+(\\d+)`, 'm'))?.[1]) * 1024
  const total = kb('MemTotal'), avail = kb('MemAvailable')
  if (!total || Number.isNaN(avail)) throw new Error('bad /proc/meminfo')
  return { used: total - avail, total }
}

// ponytail: one module-scope sample shared by all requests; a sample <250ms old is waited out so the delta isn't noise,
// one >10s old is replaced so the first poll after idle shows current load, not an hours-long average.
let prev = null
async function cpu() {
  if (!prev || Date.now() - prev.t > 10000) prev = { ...parseCpu(await read('/proc/stat')), t: Date.now() }
  const p = prev // local copy: concurrent polls must not measure against each other's fresh sample
  await sleep(p.t + 250 - Date.now())
  const cur = { ...parseCpu(await read('/proc/stat')), t: Date.now() }
  prev = cur
  return cpuBusy(p, cur)
}

// CPU sensors (hwmon `name` / thermal_zone `type`), same preference as the systeminformation lib the old Homepage used
const CPU_SENSOR = /^(coretemp|k10temp|zenpower|cpu_thermal|cpu-thermal|x86_pkg_temp|soc_thermal)$/

// Hottest CPU sensor; if the box exposes none, hottest sensor of any kind (NVMe, board...).
async function temp() {
  const files = [] // [path, isCpu]
  for (const z of await ls('/sys/class/thermal')) {
    if (!z.startsWith('thermal_zone')) continue
    const type = await read(`/sys/class/thermal/${z}/type`).catch(() => '')
    files.push([`/sys/class/thermal/${z}/temp`, CPU_SENSOR.test(type.trim())])
  }
  for (const h of await ls('/sys/class/hwmon')) {
    const name = await read(`/sys/class/hwmon/${h}/name`).catch(() => '')
    for (const f of await ls(`/sys/class/hwmon/${h}`)) if (/^temp\d+_input$/.test(f)) files.push([`/sys/class/hwmon/${h}/${f}`, CPU_SENSOR.test(name.trim())])
  }
  return pickTemp(await Promise.all(files.map(([f, isCpu]) => read(f).then((v) => [Number(v), isCpu], () => [0, isCpu]))))
}

// [[millidegrees, isCpu]] -> °C (1 decimal): hottest CPU reading, else hottest of all; unreadable/0 ignored
export function pickTemp(readings) {
  const vals = readings.filter(([v]) => v > 0)
  const pick = vals.some(([, isCpu]) => isCpu) ? vals.filter(([, isCpu]) => isCpu) : vals
  return pick.length ? Math.round(Math.max(...pick.map(([v]) => v)) / 100) / 10 : null
}

async function disk() {
  // ponytail: the container's / sits on the host's docker disk; set DISK_PATH to a bind mount if that differs.
  const s = await statfs(process.env.DISK_PATH || '/')
  return { used: (s.blocks - s.bfree) * s.bsize, total: s.blocks * s.bsize }
}

// {"watts","cpu","ram","extra","at"} from POWER_URL (the power-meter container: CPU package + RAM from Intel RAPL,
// 10 s average). Docker hides RAPL from this container, hence the sidecar. Missing/old/bad reading -> null.
export function freshPower(j, nowS = Date.now() / 1000) {
  return j && Number.isFinite(j.watts) && nowS - j.at < 60 ? { watts: j.watts, cpu: j.cpu ?? null, ram: j.ram ?? null, extra: j.extra ?? null } : null
}

async function power() {
  if (!process.env.POWER_URL) return null
  const r = await fetch(process.env.POWER_URL, { cache: 'no-store', signal: AbortSignal.timeout(1000) })
  return freshPower(await r.json())
}

// the same reading for lib/thermal.js's 30 s samples
export const cpuTemp = () => temp()

const FIELDS = {
  cpu,
  mem: async () => parseMem(await read('/proc/meminfo')),
  temp,
  disk,
  uptime: async () => Math.round(Number((await read('/proc/uptime')).split(' ')[0])),
  load: async () => (await read('/proc/loadavg')).split(' ').slice(0, 3).map(Number),
  power,
}

export async function hostStats() {
  const keys = Object.keys(FIELDS)
  const vals = await Promise.all(keys.map((k) => FIELDS[k]().catch(() => null)))
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]]))
}

// Other machines' stats from their host agents (agent/ in this repo). HOST_AGENTS is a JSON list of
// {"name","url","token"}; the agent answers HTTP basic auth home:<token> with the same shape as hostStats().
export function parseAgents(text) {
  try {
    const list = JSON.parse(text || '[]')
    return Array.isArray(list) ? list.filter((a) => typeof a?.name === 'string' && /^https?:\/\//.test(a.url) && typeof a.token === 'string') : []
  } catch {
    return []
  }
}

const num = (v) => (Number.isFinite(v) ? v : null)
const pair = (x) => (Number.isFinite(x?.used) && Number.isFinite(x?.total) ? { used: x.used, total: x.total } : null)

// agent JSON -> hostStats() shape, keeping only known fields; null when older than 60 s (agent stopped)
export function agentShape(j, nowS = Date.now() / 1000) {
  if (!j || !(nowS - j.at < 60)) return null
  const load = Array.isArray(j.load) && j.load.length === 3 && j.load.every(Number.isFinite) ? j.load : null
  return { cpu: num(j.cpu), mem: pair(j.mem), temp: num(j.temp), disk: pair(j.disk), uptime: num(j.uptime), load, power: freshPower(j.power && { ...j.power, at: j.at }, nowS) }
}

// [{ name, stats }]; stats null = offline / unreachable / bad answer
export function agentStats() {
  return Promise.all(
    parseAgents(process.env.HOST_AGENTS).map(async ({ name, url, token }) => {
      try {
        const r = await fetch(url, {
          cache: 'no-store',
          headers: { authorization: `Basic ${Buffer.from(`home:${token}`).toString('base64')}` },
          signal: AbortSignal.timeout(2000),
        })
        return { name, stats: r.ok ? agentShape(await r.json()) : null }
      } catch {
        return { name, stats: null }
      }
    }),
  )
}

// /sys/class/power_supply/<BAT>/uevent -> { percent, status, health, watts, minutes, cycles } or null (no battery).
// Batteries report charge_* (µAh, with voltage µV) or energy_* (µWh); health = full / design %, minutes = to full
// while charging, to empty while discharging (null when idle or unknown). cycle_count 0 = the EC doesn't count -> null.
export function parseBattery(text) {
  const kv = Object.fromEntries(text.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('='); return [l.slice(13, i).toLowerCase(), l.slice(i + 1)] }))
  if (kv.type !== 'Battery' || kv.present === '0') return null
  const n = (k) => (kv[k] != null && kv[k] !== '' && Number.isFinite(Number(kv[k])) ? Number(kv[k]) : null)
  const volt = n('voltage_now') ?? n('voltage_min_design')
  const wh = (e, c) => n(e) ?? (n(c) != null && volt ? (n(c) * volt) / 1e6 : null) // µWh
  const now = wh('energy_now', 'charge_now'), full = wh('energy_full', 'charge_full'), design = wh('energy_full_design', 'charge_full_design')
  const watts = n('power_now') != null ? n('power_now') / 1e6 : n('current_now') != null && volt ? (n('current_now') * volt) / 1e12 : null
  const status = kv.status || 'Unknown'
  let minutes = null
  if (watts > 0.1 && now != null) {
    if (status === 'Discharging') minutes = Math.round((now / 1e6 / watts) * 60)
    else if (status === 'Charging' && full != null) minutes = Math.round((Math.max(0, full - now) / 1e6 / watts) * 60)
  }
  const percent = n('capacity') ?? (now != null && full ? Math.round((100 * now) / full) : null)
  return {
    percent: percent == null ? null : Math.min(100, Math.max(0, percent)),
    status,
    health: full && design ? Math.round((100 * full) / design) : null,
    watts: watts == null ? null : Math.round(watts * 10) / 10,
    minutes,
    cycles: n('cycle_count') || null,
    ac: null,
  }
}

// The first battery in /sys/class/power_supply, plus whether mains power is online; null when there is none.
export async function batteryStats() {
  try {
    const names = await ls('/sys/class/power_supply')
    let bat = null, ac = null
    for (const d of names) {
      const text = await read(`/sys/class/power_supply/${d}/uevent`).catch(() => '')
      if (/POWER_SUPPLY_TYPE=Mains/.test(text)) ac = ac || /POWER_SUPPLY_ONLINE=1/.test(text)
      else if (!bat) bat = parseBattery(text)
    }
    return bat && { ...bat, ac }
  } catch {
    return null
  }
}

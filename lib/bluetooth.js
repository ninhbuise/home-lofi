import { execFile, spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// The Hub's Speaker tab: the server's Bluetooth (bluetoothctl -> BlueZ) and the speaker it plays through.
// The speaker = the MAC in ~/.config/marshall-bt.mac, which ~/.local/bin/marshall-bt (user unit marshall-bt.service)
// keeps connected and makes PipeWire's default sink, so the music speaker and Spotify Connect both play to it.
// ~/.config/marshall-bt.hold = "leave it disconnected" (set by Disconnect, so the loop doesn't reconnect it at once;
// cleared by Connect / Pair). Commands go through execFile with fixed argv, the MAC checked against MAC_RE first.

const CONF = join(homedir(), '.config')
const MAC_FILE = join(CONF, 'marshall-bt.mac')
const HOLD_FILE = join(CONF, 'marshall-bt.hold')
export const MAC_RE = /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/
const SCAN_S = 60

function run(cmd, args, timeout = 10_000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, env: process.env }, (err, stdout, stderr) =>
      resolve({ ok: !err, out: `${stdout ?? ''}`, err: `${stderr ?? ''}`.trim() || err?.message || '' }),
    )
  })
}
const ctl = (args, timeout) => run('bluetoothctl', args, timeout)

// `bluetoothctl devices` -> [{ mac, name }]; nameless ones (BlueZ shows the address with dashes) left out, and
// "... [LE]" ones too: a speaker's app-control channel (e.g. "STANMORE IV [LE]"), not its audio, so nothing to pair
export function parseDevices(out) {
  const list = []
  for (const line of out.split('\n')) {
    const m = /^Device ([0-9A-F:]{17}) (.+)$/.exec(line.trim())
    if (m && m[2] !== m[1].replaceAll(':', '-') && !/\[LE\]$/.test(m[2])) list.push({ mac: m[1], name: m[2] })
  }
  return list
}

// `bluetoothctl info MAC` -> { name, icon, paired, trusted, connected, rssi, battery }
export function parseInfo(out) {
  const f = {}
  for (const line of out.split('\n')) {
    const m = /^\s*([A-Za-z ]+):\s*(.*)$/.exec(line)
    if (m && !(m[1] in f)) f[m[1]] = m[2]
  }
  const yes = (k) => f[k] === 'yes'
  const rssi = f.RSSI ? Number(/\((-?\d+)\)/.exec(f.RSSI)?.[1] ?? f.RSSI) : null
  const battery = f['Battery Percentage'] ? Number(/\((\d+)\)/.exec(f['Battery Percentage'])?.[1]) : null
  return {
    name: f.Alias || f.Name || null,
    icon: f.Icon || null,
    paired: yes('Paired') || yes('Bonded'),
    trusted: yes('Trusted'),
    connected: yes('Connected'),
    rssi: Number.isFinite(rssi) ? rssi : null,
    battery: Number.isFinite(battery) ? battery : null,
  }
}

// `bluetoothctl show` -> { powered, discovering }
export function parseShow(out) {
  return { powered: /Powered: yes/.test(out), discovering: /Discovering: yes/.test(out) }
}

const readMac = () => readFile(MAC_FILE, 'utf8').then((s) => s.trim().toUpperCase(), () => null)
const held = () => readFile(HOLD_FILE).then(() => true, () => false)
const hold = (on) => (on ? mkdir(CONF, { recursive: true }).then(() => writeFile(HOLD_FILE, '')) : rm(HOLD_FILE, { force: true }))

// discovery lives as long as the bluetoothctl that asked for it
let scan = null // { child, until }
function startScan() {
  if (scan) return
  const child = spawn('bluetoothctl', ['--timeout', String(SCAN_S), 'scan', 'on'], { stdio: 'ignore' })
  scan = { child, until: Date.now() + SCAN_S * 1000 }
  child.on('exit', () => scan?.child === child && (scan = null))
  child.on('error', () => scan?.child === child && (scan = null))
}
function stopScan() {
  scan?.child.kill('SIGTERM')
  scan = null
}

// the sink PipeWire plays to now (wpctl inspect) -> its description
async function output() {
  const r = await run('wpctl', ['inspect', '@DEFAULT_AUDIO_SINK@'], 5000)
  if (!r.ok) return null
  const desc = /node\.description = "([^"]*)"/.exec(r.out)?.[1] ?? /node\.nick = "([^"]*)"/.exec(r.out)?.[1]
  return { name: desc ?? null, bluetooth: /node\.name = "bluez_output\./.test(r.out) }
}

// GET -> { available, powered, scanning, scanLeft, speaker, hold, output, devices: [{ mac, name, icon, paired, ... }] }
export async function overview() {
  const show = await ctl(['show'])
  if (!show.ok || /No default controller/i.test(show.out)) return { available: false }
  const [list, speaker, isHeld, out] = await Promise.all([ctl(['devices']), readMac(), held(), output()])
  const named = parseDevices(list.out)
  if (speaker && !named.some((d) => d.mac === speaker)) named.unshift({ mac: speaker, name: speaker })
  const devices = await Promise.all(
    named.map(async (d) => {
      const i = parseInfo((await ctl(['info', d.mac])).out)
      return { ...d, ...i, name: i.name || d.name, speaker: d.mac === speaker }
    }),
  )
  // the speaker, then paired, then audio gear, then the strongest signal
  const rank = (d) => (d.speaker ? 0 : d.paired ? 1 : d.icon?.startsWith('audio') ? 2 : 3)
  devices.sort((a, b) => rank(a) - rank(b) || (b.rssi ?? -999) - (a.rssi ?? -999) || a.name.localeCompare(b.name))
  const { powered, discovering } = parseShow(show.out)
  return {
    available: true,
    powered,
    scanning: Boolean(scan) || discovering,
    scanLeft: scan ? Math.max(0, Math.round((scan.until - Date.now()) / 1000)) : 0,
    speaker,
    hold: isHeld,
    output: out,
    devices,
  }
}

const fail = (r, what) => (r.ok && !/Failed|not available|Error/i.test(r.out) ? null : `${what} failed: ${(r.out.match(/(Failed[^\n]*|[^\n]*not available[^\n]*|Error[^\n]*)/i)?.[0] ?? r.err).trim() || 'no answer'}`)

// POST body -> null (done) | an error string
export async function act(body) {
  const { action } = body ?? {}
  if (action === 'scan') return startScan(), null
  if (action === 'stop-scan') return stopScan(), null
  if (action === 'power') {
    const r = await ctl(['power', body.on ? 'on' : 'off'])
    return fail(r, 'Power')
  }

  const mac = `${body?.mac ?? ''}`.toUpperCase()
  if (!MAC_RE.test(mac)) return 'a device address (AA:BB:CC:DD:EE:FF)'

  if (action === 'pair') {
    // pair + trust + connect, then it's the speaker the server keeps connected
    await ctl(['pairable', 'on'])
    let r = await ctl(['--agent', 'NoInputNoOutput', '--timeout', '30', 'pair', mac], 35_000)
    if (!/already paired|Pairing successful/i.test(r.out)) {
      const e = fail(r, 'Pairing')
      if (e) return `${e} (is the speaker in pairing mode?)`
    }
    stopScan()
    await ctl(['trust', mac])
    await mkdir(CONF, { recursive: true })
    await writeFile(MAC_FILE, `${mac}\n`)
    await hold(false)
    r = await ctl(['--timeout', '20', 'connect', mac], 25_000)
    return fail(r, 'Paired, but connecting')
  }
  if (action === 'connect') {
    await hold(false)
    if (mac !== (await readMac())) {
      await ctl(['trust', mac])
      await writeFile(MAC_FILE, `${mac}\n`)
    }
    return fail(await ctl(['--timeout', '20', 'connect', mac], 25_000), 'Connecting')
  }
  if (action === 'disconnect') {
    if (mac === (await readMac())) await hold(true)
    return fail(await ctl(['disconnect', mac]), 'Disconnecting')
  }
  if (action === 'forget') {
    if (mac === (await readMac())) await rm(MAC_FILE, { force: true }), await hold(false)
    return fail(await ctl(['remove', mac]), 'Forgetting')
  }
  return 'unknown action'
}

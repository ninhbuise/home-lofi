// The Hub's Disks section: each physical drive (SSD / HDD, model, size), its mounted partitions' space, and how
// busy it is right now. Server-only: import it only from app/api/hub/**. Read-only: `lsblk` (no shell, fixed
// arguments), statfs on the mount points lsblk names, /proc/diskstats and the drive's own hwmon temperature if the
// kernel exposes one (the drivetemp module).
import { execFile } from 'node:child_process'
import { readFile, readdir, statfs } from 'node:fs/promises'

const DEV = /^[a-z][a-z0-9]{0,31}$/ // sda, nvme0n1, mmcblk0
const SKIP = /^(loop|ram|zram|sr|fd|dm-|md)/ // virtual devices, optical drives

// `lsblk -J -b` -> [{ name, model, size, rota, tran, parts: [{ name, fstype, size, mounts: [path] }] }]
export function parseLsblk(text) {
  let j
  try {
    j = JSON.parse(text)
  } catch {
    return []
  }
  const mounts = (d) => (Array.isArray(d.mountpoints) ? d.mountpoints : [d.mountpoint]).filter((m) => typeof m === 'string' && m.startsWith('/'))
  const walk = (d, out = []) => {
    out.push(d)
    for (const c of Array.isArray(d.children) ? d.children : []) walk(c, out)
    return out
  }
  return (Array.isArray(j?.blockdevices) ? j.blockdevices : [])
    .filter((d) => d?.type === 'disk' && DEV.test(d.name ?? '') && !SKIP.test(d.name))
    .map((d) => ({
      name: d.name,
      model: typeof d.model === 'string' ? d.model.trim() : null,
      size: Number(d.size) || null,
      rota: d.rota === true || d.rota === '1' || d.rota === 1,
      tran: typeof d.tran === 'string' ? d.tran : null,
      // the disk itself (a partitionless filesystem) and every partition / LVM / crypt layer under it that's mounted
      parts: walk(d)
        .filter((p) => mounts(p).length)
        .map((p) => ({ name: p.name, fstype: p.fstype ?? null, size: Number(p.size) || null, mounts: mounts(p) })),
    }))
}

// /proc/diskstats -> { sda: { read, written, busyMs } } (bytes since boot; sectors are always 512 bytes there)
export function parseDiskstats(text) {
  const out = {}
  for (const line of text.split('\n')) {
    const f = line.trim().split(/\s+/)
    if (f.length < 14 || !DEV.test(f[2])) continue
    out[f[2]] = { read: Number(f[5]) * 512, written: Number(f[9]) * 512, busyMs: Number(f[12]) }
  }
  return out
}

// two parseDiskstats samples `ms` apart -> { sda: { readBps, writeBps, busy % } }
export function diskRates(a, b, ms) {
  const out = {}
  if (!(ms > 0)) return out
  for (const [name, cur] of Object.entries(b)) {
    const prev = a[name]
    if (!prev) continue
    const rate = (x, y) => Math.max(0, Math.round(((y - x) * 1000) / ms))
    out[name] = {
      readBps: rate(prev.read, cur.read),
      writeBps: rate(prev.written, cur.written),
      busy: Math.min(100, Math.max(0, Math.round((100 * (cur.busyMs - prev.busyMs)) / ms))),
    }
  }
  return out
}

function lsblk() {
  return new Promise((resolve, reject) =>
    execFile('lsblk', ['-J', '-b', '-o', 'NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS,MODEL,ROTA,TRAN'], { timeout: 4000, maxBuffer: 1 << 20 }, (err, out) =>
      err ? reject(err) : resolve(out),
    ),
  )
}

// one module-scope sample shared by every poll (the Hub polls every 5 s): rates are measured since the last poll,
// or over a short wait on the first one / after a long idle, as CPU % is in lib/host.js
let prev = null
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)))
async function rates() {
  const sample = async () => ({ at: Date.now(), s: parseDiskstats(await readFile('/proc/diskstats', 'utf8')) })
  if (!prev || Date.now() - prev.at > 30000) {
    prev = await sample()
    await sleep(300)
  }
  const p = prev
  const cur = await sample()
  if (cur.at - p.at < 200) return diskRates(p.s, cur.s, 0) // a concurrent poll just sampled: no fresh delta
  prev = cur
  return diskRates(p.s, cur.s, cur.at - p.at)
}

// °C from the drive's hwmon (drivetemp / nvme), or null
async function temp(name) {
  for (const dir of [`/sys/block/${name}/device/hwmon`, `/sys/block/${name}/device`]) {
    const hw = (await readdir(dir).catch(() => [])).filter((h) => /^hwmon\d+$/.test(h))
    for (const h of hw) {
      const v = Number(await readFile(`${dir}/${h}/temp1_input`, 'utf8').catch(() => ''))
      if (v > 0) return Math.round(v / 100) / 10
    }
  }
  return null
}

async function space(path) {
  try {
    const s = await statfs(path)
    return { used: (s.blocks - s.bfree) * s.bsize, free: s.bavail * s.bsize, total: s.blocks * s.bsize }
  } catch {
    return null
  }
}

// [{ name, model, size, kind: 'ssd' | 'hdd' | 'nvme', tran, temp, io: { readBps, writeBps, busy } | null,
//    parts: [{ name, fstype, mount, used, free, total }] }], or [] where lsblk isn't available
export async function diskStats() {
  let disks
  try {
    disks = parseLsblk(await lsblk())
  } catch {
    return []
  }
  const io = await rates().catch(() => ({}))
  return Promise.all(
    disks.map(async (d) => ({
      name: d.name,
      model: d.model,
      size: d.size,
      kind: d.name.startsWith('nvme') ? 'nvme' : d.rota ? 'hdd' : 'ssd',
      tran: d.tran,
      temp: await temp(d.name),
      io: io[d.name] ?? null,
      parts: await Promise.all(d.parts.map(async (p) => ({ name: p.name, fstype: p.fstype, mount: p.mounts[0], ...(await space(p.mounts[0])) }))),
    })),
  )
}

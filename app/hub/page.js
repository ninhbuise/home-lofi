'use client'

// The owner's Hub: Overview (host + GPU tiles, each service's systemd status) and one Logs tab per service in
// hub-services.json (lib/hub.js). Data: /api/hub/status every 5 s, /api/hub/logs every 2 s while following, both only
// while the tab is visible. A 404 from either = not signed in through Cloudflare Access (or Access isn't set up).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { safeBack } from '../../lib/data'
import AdGuard from './adguard'
import Speaker from './speaker'

const STATUS_MS = 5000
const LOGS_MS = 2000
const KEEP = 3000 // log lines kept in the page

const gb = (b) => (b == null ? '--' : b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1)} GB` : `${Math.round(b / 2 ** 20)} MB`)
const pct = (u, t) => (u != null && t ? Math.round((100 * u) / t) : null)
function ago(ms) {
  if (!ms) return '--'
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  return dur(s)
}
function dur(s) {
  if (s == null) return '--'
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m` : `${s}s`
}
const time = (t) => (t ? new Date(t).toLocaleTimeString('en-GB', { hour12: false }) : '')
const day = (t) => (t ? new Date(t).toLocaleDateString('en-CA') : '')

// systemd state -> [dot, text]
const STATE = {
  active: ['bg-emerald-400', 'text-emerald-300'],
  activating: ['bg-amber-300', 'text-amber-200'],
  reloading: ['bg-amber-300', 'text-amber-200'],
  deactivating: ['bg-amber-300', 'text-amber-200'],
  failed: ['bg-red-400', 'text-red-300'],
}
const stateOf = (s) => STATE[s] ?? ['bg-lofi-muted', 'text-lofi-muted']

// journal priority (0 emerg .. 7 debug) -> the line's color
const lineColor = (p) => (p <= 3 ? 'text-red-300' : p === 4 ? 'text-amber-200' : p >= 7 ? 'text-lofi-muted' : 'text-lofi-text')
const LEVELS = [
  ['all', 'All'],
  ['warn', 'Warnings'],
  ['err', 'Errors'],
]
const levelOk = (lvl, p) => lvl === 'all' || (lvl === 'warn' ? p <= 4 : p <= 3)

// visible-tab polling: run `fn` now and every `ms`, and again when the tab comes back
function usePoll(fn, ms, on = true) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!on) return
    const tick = () => document.visibilityState === 'visible' && ref.current()
    tick()
    const t = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => (clearInterval(t), document.removeEventListener('visibilitychange', tick))
  }, [ms, on])
}

export default function Hub() {
  const [st, setSt] = useState() // undefined loading, null locked, else /api/hub/status
  const [tab, setTab] = useState('overview')

  usePoll(
    () =>
      fetch('/api/hub/status', { cache: 'no-store' })
        .then((r) => (r.status === 404 ? null : r.ok ? r.json() : Promise.reject()))
        .then(setSt, () => setSt((p) => p ?? null)),
    STATUS_MS,
  )

  // the tab follows the address (#dapan), so a log tab can be bookmarked or reloaded
  useEffect(() => {
    const read = () => setTab(decodeURIComponent(location.hash.slice(1)) || 'overview')
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const go = (id) => {
    history.replaceState(null, '', id === 'overview' ? location.pathname : `#${id}`)
    setTab(id)
  }

  // a "Sign in" elsewhere on the site came here (/hub?rd=/) for Cloudflare's login: signed in now, so back it goes
  const back = typeof location === 'undefined' ? null : safeBack(new URLSearchParams(location.search).get('rd'))
  useEffect(() => {
    if (st && back) location.replace(back)
  }, [st, back])

  if (st && back) return <Shell><p className="text-lofi-muted font-mono text-sm animate-pulse">Signed in, taking you back…</p></Shell>
  if (st === undefined) return <Shell><p className="text-lofi-muted font-mono text-sm animate-pulse">Loading the Hub…</p></Shell>
  if (st === null) return <Locked />

  const adguard = st.adguard && tab === 'adguard'
  const speaker = tab === 'bluetooth'
  const svc = adguard || speaker ? null : st.services.find((s) => s.id === tab)
  return (
    <Shell user={st.user} name={st.name}>
      <QuickLinks services={st.services} />
      <nav className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" aria-label="Hub sections">
        <TabButton on={!svc && !adguard && !speaker} onClick={() => go('overview')} icon="fa-solid fa-gauge-high" label="Overview" />
        {st.adguard && <TabButton on={adguard} onClick={() => go('adguard')} icon="fa-solid fa-shield-halved" label="AdGuard" />}
        <TabButton on={speaker} onClick={() => go('bluetooth')} icon="fa-solid fa-volume-high" label="Speaker" />
        {st.services.map((s) => (
          <TabButton key={s.id} on={svc?.id === s.id} onClick={() => go(s.id)} icon={s.icon} label={s.name} dot={stateOf(s.state)[0]} />
        ))}
      </nav>
      {adguard ? <AdGuard /> : speaker ? <Speaker /> : svc ? <Logs key={svc.id} svc={svc} /> : <Overview st={st} onLogs={go} />}
    </Shell>
  )
}

function Shell({ user, name, children }) {
  return (
    <div className="min-h-screen bg-lofi-base text-lofi-text">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className="w-9 h-9 shrink-0 grid place-items-center rounded-xl bg-lofi-surface/60 border border-white/10 text-lofi-muted hover:text-white transition-colors" aria-label="Back home">
              <i className="fa-solid fa-arrow-left" aria-hidden="true" />
            </a>
            <div className="min-w-0">
              <h1 className="text-xl font-medium text-white flex items-center gap-2.5">
                <i className="fa-solid fa-network-wired text-lofi-primary" aria-hidden="true" /> Server Hub
              </h1>
              {name && <p className="text-xs text-lofi-muted font-mono truncate">{name}</p>}
            </div>
          </div>
          {user && (
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-lofi-muted truncate max-w-[40vw]" title="Signed in through Cloudflare Access">
                <i className="fa-solid fa-user-shield mr-1.5 text-lofi-primary" aria-hidden="true" />
                {user}
              </span>
              <a href="/cdn-cgi/access/logout" className="text-lofi-primary bg-lofi-primary/10 hover:bg-lofi-primary/20 px-3 py-1.5 rounded-full border border-lofi-primary/20 transition-colors">
                Sign out
              </a>
            </div>
          )}
        </header>
        {children}
      </div>
    </div>
  )
}

function Locked() {
  return (
    <Shell>
      <section className="glass-panel rounded-3xl p-8 max-w-lg mx-auto mt-16 text-center flex flex-col items-center gap-4">
        <i className="fa-solid fa-lock text-3xl text-lofi-primary" aria-hidden="true" />
        <h2 className="text-lg text-white font-medium">The Hub is private</h2>
        <p className="text-sm text-lofi-muted">
          Sign in through Cloudflare Access to see the server&apos;s health and logs. If you are signed in and still see this, Access isn&apos;t set up for this path yet (README, &quot;Server Hub&quot;).
        </p>
        <a href={location.pathname + location.search} className="text-sm font-mono text-lofi-primary bg-lofi-primary/10 hover:bg-lofi-primary/20 px-5 py-2 rounded-full border border-lofi-primary/20 transition-colors">
          Sign in
        </a>
      </section>
    </Shell>
  )
}

// the services' own web pages (`url` in hub-services.json, http(s) only: lib/hub.js), each in a new tab; none, no bar
function QuickLinks({ services }) {
  const links = services.filter((s) => s.url)
  if (!links.length) return null
  return (
    <nav aria-label="Quick links" className="glass-panel rounded-2xl px-3 py-2.5 flex items-center gap-2 overflow-x-auto">
      <span className="shrink-0 text-[11px] font-mono text-lofi-muted uppercase tracking-wider px-1 flex items-center gap-1.5">
        <i className="fa-solid fa-bolt text-lofi-primary" aria-hidden="true" /> Open
      </span>
      {links.map((s) => (
        <a
          key={s.id}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          title={`${s.name} · ${s.state}`}
          className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm bg-lofi-base/50 border border-white/10 text-lofi-text hover:text-white hover:border-lofi-primary/40 hover:bg-lofi-primary/10 transition-colors"
        >
          <i className={`${s.icon} text-xs text-lofi-primary`} aria-hidden="true" />
          {s.name}
          <span className={`w-1.5 h-1.5 rounded-full ${stateOf(s.state)[0]}`} aria-hidden="true" />
          <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-lofi-muted" aria-hidden="true" />
        </a>
      ))}
    </nav>
  )
}

function TabButton({ on, onClick, icon, label, dot }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? 'page' : undefined}
      className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-sm border transition-colors ${on ? 'bg-lofi-primary/15 border-lofi-primary/40 text-white' : 'bg-lofi-surface/40 border-white/10 text-lofi-muted hover:text-white'}`}
    >
      <i className={`${icon} text-xs`} aria-hidden="true" />
      {label}
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />}
    </button>
  )
}

// battery: icon by charge, the line under the %: state · time left/to full · watts · health
const batIcon = (p) => (p == null ? 'fa-battery-empty' : p >= 90 ? 'fa-battery-full' : p >= 60 ? 'fa-battery-three-quarters' : p >= 35 ? 'fa-battery-half' : p >= 10 ? 'fa-battery-quarter' : 'fa-battery-empty')
function batterySub(b) {
  const state = b.status === 'Not charging' ? (b.ac ? 'plugged in, holding' : 'not charging') : b.status === 'Unknown' && b.ac ? 'plugged in' : b.status.toLowerCase()
  const t = b.minutes == null ? null : `${dur(b.minutes * 60)} ${b.status === 'Charging' ? 'to full' : 'left'}`
  return [state, t, b.watts ? `${b.watts} W` : null, b.health != null ? `health ${b.health}%` : null].filter(Boolean).join(' · ')
}

function Tile({ icon, label, value, sub, p, bar }) {
  return (
    <div className="glass-panel rounded-2xl p-4 flex flex-col gap-2 min-w-0">
      <p className="text-xs text-lofi-muted font-mono flex items-center gap-2">
        <i className={`fa-solid ${icon} text-lofi-primary`} aria-hidden="true" /> {label}
      </p>
      <p className="text-2xl text-white font-medium tabular-nums truncate">{value}</p>
      {sub && <p className="text-xs text-lofi-muted font-mono truncate">{sub}</p>}
      {p != null && (
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="presentation">
          <div className={`h-full rounded-full ${bar ?? (p >= 90 ? 'bg-red-400' : p >= 75 ? 'bg-amber-300' : 'bg-lofi-primary')}`} style={{ width: `${p}%` }} />
        </div>
      )}
    </div>
  )
}

function Overview({ st, onLogs }) {
  const { host: h, gpu, battery: bat } = st
  const mem = pct(h.mem?.used, h.mem?.total)
  const disk = pct(h.disk?.used, h.disk?.total)
  return (
    <>
      <section aria-label="Health" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <Tile icon="fa-microchip" label="CPU" value={h.cpu == null ? '--' : `${h.cpu}%`} sub={h.load ? `load ${h.load.map((l) => l.toFixed(2)).join(' · ')}` : null} p={h.cpu} />
        <Tile icon="fa-memory" label="Memory" value={mem == null ? '--' : `${mem}%`} sub={`${gb(h.mem?.used)} of ${gb(h.mem?.total)}`} p={mem} />
        <Tile icon="fa-hard-drive" label="Disk" value={disk == null ? '--' : `${disk}%`} sub={`${gb(h.disk?.used)} of ${gb(h.disk?.total)}`} p={disk} />
        <Tile icon="fa-temperature-half" label="CPU temp" value={h.temp == null ? '--' : `${h.temp}°C`} sub={h.power ? `${Math.round(h.power.watts)} W` : null} />
        {gpu && <Tile icon="fa-display" label="GPU" value={gpu.util == null ? '--' : `${gpu.util}%`} sub={gpu.name} p={gpu.util} />}
        {gpu && <Tile icon="fa-layer-group" label="VRAM" value={`${pct(gpu.mem.used, gpu.mem.total) ?? '--'}%`} sub={`${gb(gpu.mem.used)} of ${gb(gpu.mem.total)}${gpu.temp != null ? ` · ${gpu.temp}°C` : ''}`} p={pct(gpu.mem.used, gpu.mem.total)} />}
        {bat && (
          <Tile
            icon={bat.status === 'Charging' ? 'fa-bolt' : batIcon(bat.percent)}
            label="Battery"
            value={bat.percent == null ? '--' : `${bat.percent}%`}
            sub={batterySub(bat)}
            p={bat.percent}
            bar={bat.percent <= 15 ? 'bg-red-400' : bat.percent <= 30 ? 'bg-amber-300' : 'bg-emerald-400'}
          />
        )}
        <Tile icon="fa-clock-rotate-left" label="Uptime" value={dur(h.uptime)} />
      </section>

      <Thermal />

      {st.disks?.length > 0 && <Disks disks={st.disks} />}

      <section aria-labelledby="hub-services" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
        <h2 id="hub-services" className="text-white font-medium flex items-center gap-2">
          <i className="fa-solid fa-server text-lofi-primary" aria-hidden="true" /> Services
        </h2>
        {st.services.length === 0 ? (
          <p className="text-sm text-lofi-muted">
            No services listed. Add them to <code className="font-mono text-lofi-text">hub-services.json</code> (see hub-services.example.json); the Hub picks up changes without a restart.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-white/5">
            {st.services.map((s) => {
              const [dot, text] = stateOf(s.state)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <span className="flex items-center gap-3 min-w-0 grow basis-48">
                    <span className={`w-2 h-2 shrink-0 rounded-full ${dot} ${s.state === 'active' ? 'shadow-[0_0_6px_currentColor]' : ''}`} aria-hidden="true" />
                    <i className={`${s.icon} text-lofi-muted w-4 text-center`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="text-white block truncate">{s.name}</span>
                      <span className="text-[11px] text-lofi-muted font-mono block truncate">
                        {s.unit}
                        {s.scope === 'system' ? ' · system' : ''}
                      </span>
                    </span>
                  </span>
                  <span className={`text-xs font-mono ${text} w-32`}>
                    {s.state}
                    {s.sub && s.sub !== s.state ? ` (${s.sub})` : ''}
                  </span>
                  <span className="text-xs font-mono text-lofi-muted w-24" title="Running for">
                    <i className="fa-regular fa-clock mr-1.5" aria-hidden="true" />
                    {s.state === 'active' ? ago(s.since) : '--'}
                  </span>
                  <span className="text-xs font-mono text-lofi-muted w-20" title="Memory">
                    <i className="fa-solid fa-memory mr-1.5" aria-hidden="true" />
                    {gb(s.mem)}
                  </span>
                  <span className="text-xs font-mono text-lofi-muted w-20" title="Restarts">
                    <i className="fa-solid fa-rotate mr-1.5" aria-hidden="true" />
                    {s.restarts ?? '--'}
                  </span>
                  <button type="button" onClick={() => onLogs(s.id)} className="text-xs font-mono text-lofi-primary hover:underline ml-auto">
                    Logs <i className="fa-solid fa-arrow-right ml-1" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

const DISK_KIND = { hdd: ['fa-compact-disc', 'HDD'], ssd: ['fa-hard-drive', 'SSD'], nvme: ['fa-memory', 'NVMe'] }
const speed = (b) => (b == null ? '--' : b >= 2 ** 20 ? `${(b / 2 ** 20).toFixed(1)} MB/s` : b >= 1024 ? `${Math.round(b / 1024)} KB/s` : `${b} B/s`)
const size = (b) => (b >= 10 ** 12 ? `${(b / 10 ** 12).toFixed(1)} TB` : `${Math.round(b / 10 ** 9)} GB`) // as printed on the drive

// each physical drive (lib/disks.js): what it is, live read / write and busy %, and every mounted partition's space
// Temperature, last 24 h (lib/thermal.js via /api/hub/thermal, every minute): CPU and GPU lines on one °C axis, each
// limit dashed in its line's color, a crosshair + tooltip on hover / touch, and the numbers as a table for screen readers.
const SERIES = [
  { key: 'cpu', name: 'CPU', color: '#338ced' },
  { key: 'gpu', name: 'GPU', color: '#e76624' },
]
const THERMAL_MS = 60_000
const hhmm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

function Thermal() {
  const [d, setD] = useState(null)
  usePoll(() => fetch('/api/hub/thermal', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setD(j)).catch(() => {}), THERMAL_MS)
  const box = useRef(null)
  const [w, setW] = useState(600)
  const [hover, setHover] = useState(null) // index into points
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [d != null])
  if (!d) return null
  const pts = d.points
  const H = 180, padL = 30, padR = 8, padT = 8, padB = 22
  const end = pts.length ? pts[pts.length - 1].t : Date.now()
  const start = end - 24 * 3600_000
  const vals = pts.flatMap((p) => [p.cpu, p.gpu]).filter((v) => v != null)
  const lo = Math.min(40, Math.floor((Math.min(...vals, 100) - 5) / 10) * 10), hi = 100
  const x = (t) => padL + ((t - start) / (end - start)) * (w - padL - padR)
  const y = (v) => padT + ((hi - v) / (hi - lo)) * (H - padT - padB)
  // a path per series, broken at missing readings and at gaps longer than 2 buckets (server was off)
  const path = (k) => {
    let out = '', prev = null
    for (const p of pts) {
      if (p[k] == null) { prev = null; continue }
      out += `${prev && p.t - prev.t <= 2 * d.bucket ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[k]).toFixed(1)}`
      prev = p
    }
    return out
  }
  const stat = (k) => {
    const v = pts.map((p) => p[k]).filter((n) => n != null)
    if (!v.length) return null
    const over = pts.filter((p) => p[k] != null && p[k] >= d.limits[k]).length
    return { now: v[v.length - 1], max: Math.max(...v), avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), over: Math.round((over * d.bucket) / 60_000) }
  }
  const stats = Object.fromEntries(SERIES.map((s) => [s.key, stat(s.key)]))
  const ticks = []
  for (let v = Math.ceil(lo / 20) * 20; v <= hi; v += 20) ticks.push(v)
  const xTicks = []
  for (let t = Math.ceil(start / (6 * 3600_000)) * 6 * 3600_000; t <= end; t += 6 * 3600_000) xTicks.push(t)
  const onMove = (e) => {
    if (!pts.length) return
    const r = e.currentTarget.getBoundingClientRect()
    const t = start + ((e.clientX - r.left - padL) / (w - padL - padR)) * (end - start)
    let best = 0
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].t - t) < Math.abs(pts[best].t - t)) best = i
    setHover(best)
  }
  const hp = hover != null ? pts[hover] : null
  return (
    <section aria-labelledby="hub-thermal" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 id="hub-thermal" className="text-white font-medium flex items-center gap-2 mr-auto">
          <i className="fa-solid fa-temperature-half text-lofi-primary" aria-hidden="true" /> Temperature · 24 h
          {d.hot && (
            <span className="text-xs font-mono text-red-300 flex items-center gap-1">
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> running hot since {hhmm(d.since)}
            </span>
          )}
        </h2>
        {SERIES.map((s) => {
          const st = stats[s.key]
          return (
            <span key={s.key} className="text-xs font-mono text-lofi-muted flex items-center gap-2">
              <span className="w-3 h-0.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
              <span className="text-lofi-text">{s.name}</span>
              {st ? `${st.now}°C · max ${st.max} · avg ${st.avg} · ${dur(st.over * 60)} ≥ ${d.limits[s.key]}°` : '--'}
            </span>
          )
        })}
      </div>
      <div ref={box} className="relative w-full">
        {pts.length < 2 ? (
          <p className="text-sm text-lofi-muted py-8 text-center">Collecting readings (one every 30 s)…</p>
        ) : (
          <svg width={w} height={H} className="block touch-none select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} aria-hidden="true">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.07)" />
                <text x={padL - 6} y={y(v) + 3} textAnchor="end" className="fill-lofi-muted" fontSize="10" fontFamily="monospace">{v}°</text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t} x={x(t)} y={H - 6} textAnchor="middle" className="fill-lofi-muted" fontSize="10" fontFamily="monospace">{hhmm(t)}</text>
            ))}
            {SERIES.map((s) => (
              <line key={s.key} x1={padL} x2={w - padR} y1={y(d.limits[s.key])} y2={y(d.limits[s.key])} stroke={s.color} strokeOpacity="0.55" strokeDasharray="4 4" />
            ))}
            {SERIES.map((s) => (
              <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {hp && (
              <g>
                <line x1={x(hp.t)} x2={x(hp.t)} y1={padT} y2={H - padB} stroke="rgba(255,255,255,0.35)" />
                {SERIES.map((s) => hp[s.key] != null && <circle key={s.key} cx={x(hp.t)} cy={y(hp[s.key])} r="4" fill={s.color} stroke="#2a2a4a" strokeWidth="2" />)}
              </g>
            )}
          </svg>
        )}
        {hp && (
          <div
            className="absolute top-1 pointer-events-none glass-panel rounded-xl px-3 py-2 text-xs font-mono text-lofi-text whitespace-nowrap"
            style={x(hp.t) > w / 2 ? { right: w - x(hp.t) + 10 } : { left: x(hp.t) + 10 }}
          >
            <p className="text-lofi-muted">{hhmm(hp.t)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                {s.name} {hp[s.key] ?? '--'}°C
              </p>
            ))}
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Temperature over the last 24 hours</caption>
        <thead><tr><th>Sensor</th><th>Now</th><th>Max</th><th>Average</th><th>Minutes at or over limit</th><th>Limit</th></tr></thead>
        <tbody>
          {SERIES.map((s) => (
            <tr key={s.key}><td>{s.name}</td><td>{stats[s.key]?.now ?? '--'}</td><td>{stats[s.key]?.max ?? '--'}</td><td>{stats[s.key]?.avg ?? '--'}</td><td>{stats[s.key]?.over ?? '--'}</td><td>{d.limits[s.key]}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Disks({ disks }) {
  return (
    <section aria-labelledby="hub-disks" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <h2 id="hub-disks" className="text-white font-medium flex items-center gap-2">
        <i className="fa-solid fa-hard-drive text-lofi-primary" aria-hidden="true" /> Disks
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {disks.map((d) => {
          const [icon, kind] = DISK_KIND[d.kind] ?? DISK_KIND.ssd
          return (
            <li key={d.name} className="rounded-2xl bg-lofi-base/40 border border-white/5 p-4 flex flex-col gap-3 min-w-0">
              <div className="flex items-start gap-3">
                <span className={`w-9 h-9 shrink-0 grid place-items-center rounded-xl ${d.kind === 'hdd' ? 'bg-amber-300/10 text-amber-200' : 'bg-lofi-primary/10 text-lofi-primary'}`}>
                  <i className={`fa-solid ${icon}`} aria-hidden="true" />
                </span>
                <span className="min-w-0 grow">
                  <span className="text-white block truncate" title={d.model ?? d.name}>
                    {d.model || d.name}
                  </span>
                  <span className="text-[11px] text-lofi-muted font-mono block truncate">
                    {kind} · {d.size ? size(d.size) : '--'} · /dev/{d.name}
                    {d.tran ? ` · ${d.tran.toUpperCase()}` : ''}
                    {d.temp != null ? ` · ${d.temp}°C` : ''}
                  </span>
                </span>
                {d.io && (
                  <span className="shrink-0 text-right text-[11px] font-mono text-lofi-muted leading-relaxed" title="Right now">
                    <span className="block">
                      <i className="fa-solid fa-arrow-down mr-1 text-emerald-300" aria-hidden="true" />
                      {speed(d.io.readBps)}
                    </span>
                    <span className="block">
                      <i className="fa-solid fa-arrow-up mr-1 text-sky-300" aria-hidden="true" />
                      {speed(d.io.writeBps)}
                    </span>
                    <span className={`block ${d.io.busy >= 80 ? 'text-amber-200' : ''}`}>{d.io.busy}% busy</span>
                  </span>
                )}
              </div>
              {d.parts.length === 0 ? (
                <p className="text-xs text-lofi-muted font-mono">Not mounted</p>
              ) : (
                d.parts.map((p) => {
                  const used = pct(p.used, p.total)
                  return (
                    <div key={p.name + p.mount} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3 text-xs font-mono">
                        <span className="text-lofi-text truncate" title={`${p.name} · ${p.fstype ?? ''}`}>
                          {p.mount} <span className="text-lofi-muted">{p.fstype}</span>
                        </span>
                        <span className="text-lofi-muted shrink-0 tabular-nums">
                          {gb(p.free)} free of {gb(p.total)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="meter" aria-label={`${p.mount} used`} aria-valuenow={used ?? 0} aria-valuemin={0} aria-valuemax={100}>
                        <div className={`h-full rounded-full ${used >= 90 ? 'bg-red-400' : used >= 75 ? 'bg-amber-300' : 'bg-lofi-primary'}`} style={{ width: `${used ?? 0}%` }} />
                      </div>
                    </div>
                  )
                })
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Logs({ svc }) {
  const [lines, setLines] = useState([])
  const [err, setErr] = useState(null)
  const [follow, setFollow] = useState(true)
  const [filter, setFilter] = useState('')
  const [level, setLevel] = useState('all')
  const cursor = useRef(null)
  const box = useRef(null)
  const pinned = useRef(true) // scrolled to the bottom: new lines keep it there
  const busy = useRef(false)

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const q = new URLSearchParams({ id: svc.id, lines: cursor.current ? '500' : '300' })
      if (cursor.current) q.set('after', cursor.current)
      const r = await fetch(`/api/hub/logs?${q}`, { cache: 'no-store' })
      if (r.status === 404) return setErr('Signed out: reload to sign in again.')
      const j = await r.json()
      if (!r.ok) return setErr(j.error ?? 'The journal did not answer')
      setErr(null)
      cursor.current = j.cursor ?? cursor.current
      if (j.lines.length) setLines((prev) => [...prev, ...j.lines].slice(-KEEP))
    } catch {
      setErr('The Hub did not answer')
    } finally {
      busy.current = false
    }
  }, [svc.id])

  usePoll(load, LOGS_MS, follow)

  // stay at the bottom while new lines come in, unless scrolled up to read
  useEffect(() => {
    const el = box.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [lines, filter, level])

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    return lines.filter((l) => levelOk(level, l.p) && (!f || l.msg.toLowerCase().includes(f)))
  }, [lines, filter, level])

  const download = () => {
    const text = shown.map((l) => `${day(l.t)} ${time(l.t)} ${l.msg}`).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    a.download = `${svc.id}-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.log`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const [dot, text] = stateOf(svc.state)
  return (
    <section aria-label={`${svc.name} logs`} className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3 min-h-[70vh]">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-white font-medium flex items-center gap-2.5 mr-auto">
          <i className={`${svc.icon} text-lofi-primary`} aria-hidden="true" /> {svc.name}
          <span className={`text-xs font-mono ${text} flex items-center gap-1.5`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
            {svc.state}
            {svc.state === 'active' && ` · ${ago(svc.since)}`}
          </span>
        </h2>
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-lofi-muted text-xs" aria-hidden="true" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter"
            aria-label="Filter lines"
            className="w-40 sm:w-56 h-9 bg-lofi-base/60 border border-white/10 rounded-xl pl-8 pr-3 text-sm text-white placeholder:text-lofi-muted font-mono focus:outline-none focus:border-lofi-primary/50"
          />
        </div>
        <div className="flex rounded-xl border border-white/10 overflow-hidden text-xs font-mono" role="group" aria-label="Level">
          {LEVELS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setLevel(id)} aria-pressed={level === id} className={`px-3 h-9 ${level === id ? 'bg-lofi-primary/20 text-white' : 'text-lofi-muted hover:text-white'}`}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setFollow((f) => !f)}
          aria-pressed={follow}
          className={`h-9 px-3 rounded-xl border text-xs font-mono flex items-center gap-2 ${follow ? 'border-emerald-400/40 text-emerald-300 bg-emerald-400/10' : 'border-white/10 text-lofi-muted hover:text-white'}`}
        >
          <i className={`fa-solid ${follow ? 'fa-circle-play' : 'fa-circle-pause'}`} aria-hidden="true" />
          {follow ? 'Live' : 'Paused'}
        </button>
        <button type="button" onClick={download} className="h-9 px-3 rounded-xl border border-white/10 text-xs font-mono text-lofi-muted hover:text-white" title="Download the lines shown">
          <i className="fa-solid fa-download" aria-hidden="true" />
        </button>
      </div>
      {err && <p className="text-xs font-mono text-red-300">{err}</p>}
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
        className="grow h-[65vh] overflow-auto rounded-2xl bg-black/40 border border-white/5 p-3 font-mono text-[12px] leading-relaxed"
        role="log"
        aria-live="off"
      >
        {shown.length === 0 ? (
          <p className="text-lofi-muted">{lines.length ? 'No lines match.' : 'No log lines yet.'}</p>
        ) : (
          shown.map((l, i) => (
            <div key={i} className="flex gap-3 hover:bg-white/5 rounded px-1">
              <span className="text-lofi-muted shrink-0 select-none" title={day(l.t)}>
                {time(l.t)}
              </span>
              <span className={`${lineColor(l.p)} whitespace-pre-wrap break-all`}>{l.msg}</span>
            </div>
          ))
        )}
      </div>
      <p className="text-[11px] font-mono text-lofi-muted">
        {shown.length.toLocaleString('en-US')} of {lines.length.toLocaleString('en-US')} lines · {svc.unit}
      </p>
    </section>
  )
}

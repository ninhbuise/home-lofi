'use client'

// The Hub's AdGuard tab: protection on / off, the day's numbers and a 24-hour chart, the devices on the network
// (block or unblock one: AdGuard stops answering its lookups), the domains blocked most (allow one), the owner's own
// block / allow rules, and the live query log (filter by domain or device, blocked only, block or allow from a line).
// Data: /api/hub/adguard every 10 s, /api/hub/adguard/log every 4 s while live, both only while the tab is visible.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const OVERVIEW_MS = 10_000
const LOG_MS = 4000

const num = (n) => (n ?? 0).toLocaleString('en-US')
const time = (t) => (t ? new Date(t).toLocaleTimeString('en-GB', { hour12: false }) : '')
const BTN = 'h-8 px-3 rounded-lg border text-xs font-mono transition-colors disabled:opacity-40'
const QUIET = `${BTN} border-white/10 text-lofi-muted hover:text-white`
const RED = `${BTN} border-red-400/30 text-red-300 hover:bg-red-400/10`
const GREEN = `${BTN} border-emerald-400/30 text-emerald-300 hover:bg-emerald-400/10`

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

async function post(body) {
  const r = await fetch('/api/hub/adguard', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
}

export default function AdGuard() {
  const [d, setD] = useState() // undefined loading, null failed
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null) // the control being sent
  const [filter, setFilter] = useState('') // the query log's search (a domain or a device)

  const load = useCallback(
    () =>
      fetch('/api/hub/adguard', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 404 ? 'Signed out: reload to sign in again.' : 'AdGuard Home did not answer'))))
        .then((v) => (setD(v), setErr(null)), (e) => (setErr(e.message), setD((p) => p ?? null))),
    [],
  )
  usePoll(load, OVERVIEW_MS)

  const run = async (key, body) => {
    setBusy(key)
    try {
      await post(body)
      setErr(null)
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(null)
    }
  }

  if (d === undefined) return <p className="text-lofi-muted font-mono text-sm animate-pulse">Asking AdGuard Home…</p>
  if (!d) return <p className="text-red-300 font-mono text-sm">{err}</p>

  const pct = d.queries ? Math.round((100 * d.blocked) / d.queries) : 0
  return (
    <div className="flex flex-col gap-5">
      {err && <p className="text-xs font-mono text-red-300">{err}</p>}

      <section className="glass-panel rounded-3xl p-5 flex flex-wrap items-center gap-5">
        <div className="flex items-center gap-3 mr-auto">
          <i className={`fa-solid fa-shield-halved text-2xl ${d.protection ? 'text-emerald-300' : 'text-lofi-muted'}`} aria-hidden="true" />
          <div>
            <p className="text-white font-medium">Protection {d.protection ? 'on' : 'off'}</p>
            <p className="text-[11px] text-lofi-muted font-mono">AdGuard Home {d.version ?? ''} · last 30 days</p>
          </div>
          <button type="button" onClick={() => run('protection', { action: 'protection', on: !d.protection })} disabled={busy === 'protection'} className={d.protection ? RED : GREEN}>
            {d.protection ? 'Turn off' : 'Turn on'}
          </button>
        </div>
        {[
          ['fa-magnifying-glass', 'Queries', num(d.queries)],
          ['fa-ban', 'Blocked', `${num(d.blocked)} · ${pct}%`],
          ['fa-gauge-high', 'Avg reply', `${d.ms} ms`],
        ].map(([icon, label, value]) => (
          <div key={label} className="min-w-28">
            <p className="text-[11px] text-lofi-muted font-mono flex items-center gap-1.5">
              <i className={`fa-solid ${icon} text-lofi-primary`} aria-hidden="true" /> {label}
            </p>
            <p className="text-xl text-white tabular-nums">{value}</p>
          </div>
        ))}
        <Chart all={d.perHour} blocked={d.blockedPerHour} />
      </section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Devices devices={d.devices} busy={busy} run={run} onPick={setFilter} />
        <div className="flex flex-col gap-5">
          <TopBlocked list={d.topBlocked} busy={busy} run={run} onPick={setFilter} />
          <Rules rules={d.rules} busy={busy} run={run} />
        </div>
      </div>

      <Log filter={filter} setFilter={setFilter} busy={busy} run={run} />
    </div>
  )
}

// the last 24 hours: all queries as bars, the blocked share darker red inside each
function Chart({ all = [], blocked = [] }) {
  const max = Math.max(1, ...all)
  return (
    <div className="flex items-end gap-0.5 h-12 w-full sm:w-64" role="img" aria-label="Queries per hour, last 24 hours">
      {all.map((n, i) => (
        <div key={i} className="flex-1 flex flex-col justify-end h-full" title={`${num(n)} queries, ${num(blocked[i])} blocked`}>
          <div className="bg-lofi-primary/40 rounded-t-sm relative" style={{ height: `${Math.max(2, (100 * n) / max)}%` }}>
            <div className="absolute bottom-0 inset-x-0 bg-red-400/70 rounded-t-sm" style={{ height: `${n ? (100 * (blocked[i] ?? 0)) / n : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Devices({ devices, busy, run, onPick }) {
  return (
    <section aria-labelledby="ag-devices" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <h2 id="ag-devices" className="text-white font-medium flex items-center gap-2">
        <i className="fa-solid fa-laptop-house text-lofi-primary" aria-hidden="true" /> Devices
        <span className="text-xs text-lofi-muted font-mono">{devices.length}</span>
      </h2>
      <p className="text-[11px] text-lofi-muted">Block = AdGuard stops answering that device's lookups, which cuts most of its internet. To kick a device off the Wi-Fi itself, use the modem's MAC filter.</p>
      <ul className="flex flex-col divide-y divide-white/5 max-h-96 overflow-auto">
        {devices.map((v) => (
          <li key={v.id} className="flex items-center gap-3 py-2">
            <span className={`w-2 h-2 shrink-0 rounded-full ${v.blocked ? 'bg-red-400' : v.queries ? 'bg-emerald-400' : 'bg-lofi-muted'}`} aria-hidden="true" />
            <button type="button" onClick={() => onPick(v.ids[0])} className="min-w-0 grow text-left" title="Show its queries in the log">
              <span className={`block truncate ${v.name ? 'text-white' : 'text-amber-200'}`}>{v.name ?? 'Unknown device'}</span>
              <span className="block text-[11px] text-lofi-muted font-mono truncate">
                {v.ids.join(' · ')} · {v.source}
              </span>
            </button>
            <span className="text-xs font-mono text-lofi-muted tabular-nums w-16 text-right">{num(v.queries)}</span>
            {v.ids.includes('127.0.0.1') ? (
              <span className="w-20" />
            ) : v.blocked ? (
              <button type="button" disabled={busy === `c:${v.id}`} onClick={() => run(`c:${v.id}`, { action: 'unblock-client', id: v.id })} className={`${GREEN} w-20`}>
                Unblock
              </button>
            ) : (
              <button type="button" disabled={busy === `c:${v.id}`} onClick={() => confirm(`Block ${v.name ?? v.id}? AdGuard will stop answering its lookups.`) && run(`c:${v.id}`, { action: 'block-client', id: v.id })} className={`${RED} w-20`}>
                Block
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function TopBlocked({ list, busy, run, onPick }) {
  return (
    <section aria-labelledby="ag-top" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <h2 id="ag-top" className="text-white font-medium flex items-center gap-2">
        <i className="fa-solid fa-ban text-lofi-primary" aria-hidden="true" /> Blocked most
      </h2>
      {list.length === 0 ? (
        <p className="text-sm text-lofi-muted">Nothing blocked yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/5">
          {list.map(([domain, n]) => (
            <li key={domain} className="flex items-center gap-3 py-1.5">
              <button type="button" onClick={() => onPick(domain)} className="min-w-0 grow text-left font-mono text-xs text-lofi-text truncate" title="Show it in the log">
                {domain}
              </button>
              <span className="text-xs font-mono text-lofi-muted tabular-nums">{num(n)}</span>
              <button type="button" disabled={busy === `d:${domain}`} onClick={() => run(`d:${domain}`, { action: 'allow-domain', domain })} className={GREEN} title="Never block it">
                Allow
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Rules({ rules, busy, run }) {
  const [domain, setDomain] = useState('')
  const send = (action) => domain.trim() && run(`add:${action}`, { action, domain }).then(() => setDomain(''))
  return (
    <section aria-labelledby="ag-rules" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <h2 id="ag-rules" className="text-white font-medium flex items-center gap-2">
        <i className="fa-solid fa-list-check text-lofi-primary" aria-hidden="true" /> My rules
      </h2>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), send('block-domain'))}>
        <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="tiktok.com, ads.example.com…" aria-label="A domain" className="grow min-w-40 h-8 bg-lofi-base/60 border border-white/10 rounded-lg px-3 text-sm text-white placeholder:text-lofi-muted font-mono focus:outline-none focus:border-lofi-primary/50" />
        <button type="submit" disabled={!domain.trim() || busy?.startsWith('add:')} className={RED}>
          Block
        </button>
        <button type="button" disabled={!domain.trim() || busy?.startsWith('add:')} onClick={() => send('allow-domain')} className={GREEN}>
          Allow
        </button>
      </form>
      {rules.length === 0 ? (
        <p className="text-sm text-lofi-muted">No rules of your own yet. A blocked domain also blocks its subdomains.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/5">
          {rules.map((r) => (
            <li key={r.domain} className="flex items-center gap-3 py-1.5">
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${r.kind === 'block' ? 'bg-red-400/15 text-red-300' : 'bg-emerald-400/15 text-emerald-300'}`}>{r.kind === 'block' ? 'BLOCK' : 'ALLOW'}</span>
              <span className="grow font-mono text-xs truncate">{r.domain}</span>
              <button type="button" disabled={busy === `f:${r.domain}`} onClick={() => run(`f:${r.domain}`, { action: 'forget-domain', domain: r.domain })} className={QUIET} title="Remove the rule">
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Log({ filter, setFilter, busy, run }) {
  const [lines, setLines] = useState([])
  const [older, setOlder] = useState(null)
  const [onlyBlocked, setOnlyBlocked] = useState(false)
  const [live, setLive] = useState(true)
  const [err, setErr] = useState(null)
  const [q, setQ] = useState(filter) // the search being typed; applied after a pause
  useEffect(() => setQ(filter), [filter])
  useEffect(() => {
    const t = setTimeout(() => setFilter(q.trim()), 400)
    return () => clearTimeout(t)
  }, [q, setFilter])

  const params = useMemo(() => {
    const p = new URLSearchParams()
    if (filter) p.set('search', filter)
    if (onlyBlocked) p.set('blocked', '1')
    return p
  }, [filter, onlyBlocked])

  const load = useCallback(() => {
    return fetch(`/api/hub/adguard/log?${params}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('The log did not load'))))
      .then((j) => (setLines(j.lines), setOlder(j.older), setErr(null)), (e) => setErr(e.message))
  }, [params])
  usePoll(load, LOG_MS, live)
  useEffect(() => void load(), [load])

  const more = () =>
    fetch(`/api/hub/adguard/log?${params}&older=${encodeURIComponent(older)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => (setLive(false), setLines((p) => [...p, ...j.lines]), setOlder(j.older)))

  return (
    <section aria-labelledby="ag-log" className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="ag-log" className="text-white font-medium flex items-center gap-2 mr-auto">
          <i className="fa-solid fa-list text-lofi-primary" aria-hidden="true" /> Query log
        </h2>
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-lofi-muted text-xs" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Domain or device IP" aria-label="Filter the log" className="w-48 sm:w-60 h-8 bg-lofi-base/60 border border-white/10 rounded-lg pl-8 pr-7 text-sm text-white placeholder:text-lofi-muted font-mono focus:outline-none focus:border-lofi-primary/50" />
          {q && (
            <button type="button" onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-lofi-muted hover:text-white text-xs" aria-label="Clear the filter">
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          )}
        </div>
        <button type="button" onClick={() => setOnlyBlocked((b) => !b)} aria-pressed={onlyBlocked} className={onlyBlocked ? RED : QUIET}>
          Blocked only
        </button>
        <button type="button" onClick={() => setLive((l) => !l)} aria-pressed={live} className={live ? GREEN : QUIET}>
          <i className={`fa-solid ${live ? 'fa-circle-play' : 'fa-circle-pause'} mr-1.5`} aria-hidden="true" />
          {live ? 'Live' : 'Paused'}
        </button>
      </div>
      {err && <p className="text-xs font-mono text-red-300">{err}</p>}
      <div className="overflow-auto max-h-[60vh] rounded-2xl bg-black/30 border border-white/5">
        <table className="w-full text-xs font-mono">
          <thead className="text-lofi-muted text-left sticky top-0 bg-lofi-base/95">
            <tr>
              <th className="px-3 py-2 font-normal">Time</th>
              <th className="px-3 py-2 font-normal">Device</th>
              <th className="px-3 py-2 font-normal">Domain</th>
              <th className="px-3 py-2 font-normal">Result</th>
              <th className="px-3 py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-lofi-muted">
                  No queries{filter ? ` for "${filter}"` : ''} yet.
                </td>
              </tr>
            ) : (
              lines.map((l, i) => (
                <tr key={`${l.t}-${i}`} className="border-t border-white/5 hover:bg-white/5">
                  <td className="px-3 py-1.5 text-lofi-muted whitespace-nowrap">{time(l.t)}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    <button type="button" onClick={() => setQ(l.client)} className="hover:text-lofi-primary" title={l.client}>
                      {l.name ?? l.client}
                    </button>
                  </td>
                  <td className="px-3 py-1.5 max-w-[22rem]">
                    <button type="button" onClick={() => setQ(l.domain)} className="truncate block max-w-full text-left hover:text-lofi-primary" title={`${l.domain} (${l.type})${l.answer ? ` → ${l.answer}` : ''}`}>
                      {l.domain}
                    </button>
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap" title={l.rule ?? l.reason}>
                    {l.blocked ? <span className="text-red-300">Blocked</span> : l.allowed ? <span className="text-emerald-300">Allowed</span> : <span className="text-lofi-muted">{l.cached ? 'cached' : `${l.ms} ms`}</span>}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {l.blocked ? (
                      <button type="button" disabled={busy === `d:${l.domain}`} onClick={() => run(`d:${l.domain}`, { action: 'allow-domain', domain: l.domain })} className="text-emerald-300 hover:underline disabled:opacity-40">
                        allow
                      </button>
                    ) : (
                      <button type="button" disabled={busy === `d:${l.domain}`} onClick={() => run(`d:${l.domain}`, { action: 'block-domain', domain: l.domain })} className="text-red-300/80 hover:underline disabled:opacity-40">
                        block
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {older && (
        <button type="button" onClick={more} className={`${QUIET} self-center`}>
          Older
        </button>
      )}
    </section>
  )
}

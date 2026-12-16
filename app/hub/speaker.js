'use client'

// The Hub's Speaker tab: the server's Bluetooth and the speaker it plays through (lib/bluetooth.js). Scan, then Pair a
// device in pairing mode: it becomes the speaker, the server keeps it connected (marshall-bt.service) and plays the
// music speaker + Spotify Connect to it. Connect / Disconnect (stays off until Connect) / Forget (unpair).
// Data: /api/hub/bluetooth every 3 s while the tab is visible.
import { useCallback, useEffect, useRef, useState } from 'react'

const POLL_MS = 3000
const BTN = 'h-8 px-3 rounded-lg border text-xs font-mono transition-colors disabled:opacity-40'
const QUIET = `${BTN} border-white/10 text-lofi-muted hover:text-white`
const RED = `${BTN} border-red-400/30 text-red-300 hover:bg-red-400/10`
const GREEN = `${BTN} border-emerald-400/30 text-emerald-300 hover:bg-emerald-400/10`

function usePoll(fn, ms) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && ref.current()
    tick()
    const t = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => (clearInterval(t), document.removeEventListener('visibilitychange', tick))
  }, [ms])
}

async function post(body) {
  const r = await fetch('/api/hub/bluetooth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
}

const devIcon = (icon) =>
  icon?.startsWith('audio') ? 'fa-solid fa-volume-high' : icon === 'phone' ? 'fa-solid fa-mobile-screen' : icon === 'computer' ? 'fa-solid fa-laptop' : icon?.startsWith('input') ? 'fa-solid fa-keyboard' : icon?.includes('video') || icon?.includes('display') ? 'fa-solid fa-tv' : 'fa-brands fa-bluetooth-b'

export default function Speaker() {
  const [d, setD] = useState() // undefined loading, null failed
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null) // `${action}:${mac}` being sent

  const load = useCallback(
    () =>
      fetch('/api/hub/bluetooth', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 404 ? 'Signed out: reload to sign in again.' : 'Bluetooth did not answer'))))
        .then((v) => setD(v), (e) => (setErr(e.message), setD((p) => p ?? null))),
    [],
  )
  usePoll(load, POLL_MS)

  const run = async (action, mac, extra) => {
    setBusy(`${action}:${mac ?? ''}`)
    setErr(null)
    try {
      await post({ action, mac, ...extra })
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(null)
    }
  }
  const is = (action, mac) => busy === `${action}:${mac ?? ''}`

  if (d === undefined) return <p className="text-lofi-muted font-mono text-sm animate-pulse">Asking Bluetooth…</p>
  if (!d) return <p className="text-red-300 font-mono text-sm">{err}</p>
  if (!d.available) return <p className="text-lofi-muted font-mono text-sm">No Bluetooth adapter (is bluetooth.service running?)</p>

  const spk = d.devices.find((x) => x.speaker)
  const others = d.devices.filter((x) => !x.speaker)
  const state = !spk ? 'none paired' : spk.connected ? 'connected' : d.hold ? 'disconnected (stays off)' : 'not connected, retrying every 15 s'
  return (
    <div className="flex flex-col gap-5">
      {err && <p className="text-xs font-mono text-red-300">{err}</p>}

      <section className="glass-panel rounded-3xl p-5 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3 mr-auto min-w-0">
          <i className={`fa-solid fa-volume-high text-2xl ${spk?.connected ? 'text-emerald-300' : 'text-lofi-muted'}`} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-white font-medium truncate">{spk ? spk.name : 'No speaker'}</p>
            <p className="text-[11px] text-lofi-muted font-mono">
              {state}
              {spk?.battery != null && ` · battery ${spk.battery}%`}
              {spk && ` · ${spk.mac}`}
            </p>
            <p className="text-[11px] text-lofi-muted font-mono">
              Playing to: <span className={d.output?.bluetooth ? 'text-emerald-300' : 'text-amber-200'}>{d.output?.name ?? 'unknown'}</span>
            </p>
          </div>
        </div>
        {spk && (
          <div className="flex gap-2">
            {spk.connected ? (
              <button type="button" className={QUIET} disabled={!!busy} onClick={() => run('disconnect', spk.mac)}>
                {is('disconnect', spk.mac) ? 'Disconnecting…' : 'Disconnect'}
              </button>
            ) : (
              <button type="button" className={GREEN} disabled={!!busy} onClick={() => run('connect', spk.mac)}>
                {is('connect', spk.mac) ? 'Connecting…' : 'Connect'}
              </button>
            )}
            <button
              type="button"
              className={RED}
              disabled={!!busy}
              onClick={() => confirm(`Unpair ${spk.name}? You'll need pairing mode to add it back.`) && run('forget', spk.mac)}
            >
              {is('forget', spk.mac) ? 'Forgetting…' : 'Forget'}
            </button>
          </div>
        )}
      </section>

      <section className="glass-panel rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <p className="text-white font-medium">Devices</p>
            <p className="text-[11px] text-lofi-muted font-mono">
              Bluetooth {d.powered ? 'on' : 'off'} · put the speaker in pairing mode (hold its Bluetooth button), scan, then Pair
            </p>
          </div>
          {!d.powered && (
            <button type="button" className={GREEN} disabled={!!busy} onClick={() => run('power', null, { on: true })}>
              Turn on
            </button>
          )}
          {d.scanning ? (
            <button type="button" className={QUIET} disabled={!!busy} onClick={() => run('stop-scan')}>
              <i className="fa-solid fa-circle-notch fa-spin mr-1.5" aria-hidden="true" />
              Scanning{d.scanLeft ? ` ${d.scanLeft}s` : ''} · Stop
            </button>
          ) : (
            <button type="button" className={GREEN} disabled={!!busy || !d.powered} onClick={() => run('scan')}>
              <i className="fa-solid fa-magnifying-glass mr-1.5" aria-hidden="true" />
              Scan
            </button>
          )}
        </div>

        {others.length === 0 ? (
          <p className="text-xs text-lofi-muted font-mono">{d.scanning ? 'Looking…' : 'Nothing found yet: press Scan.'}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-white/5">
            {others.map((x) => (
              <li key={x.mac} className="flex flex-wrap items-center gap-3 py-2.5">
                <i className={`${devIcon(x.icon)} w-5 text-center ${x.icon?.startsWith('audio') ? 'text-lofi-primary' : 'text-lofi-muted'}`} aria-hidden="true" />
                <div className="mr-auto min-w-0">
                  <p className="text-sm text-white truncate">{x.name}</p>
                  <p className="text-[11px] text-lofi-muted font-mono">
                    {x.mac}
                    {x.paired && ' · paired'}
                    {x.connected && ' · connected'}
                    {x.rssi != null && ` · ${x.rssi} dBm`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {x.paired ? (
                    <>
                      <button type="button" className={GREEN} disabled={!!busy} onClick={() => run('connect', x.mac)} title="Connect and use as the speaker">
                        {is('connect', x.mac) ? 'Connecting…' : 'Use as speaker'}
                      </button>
                      {x.connected && (
                        <button type="button" className={QUIET} disabled={!!busy} onClick={() => run('disconnect', x.mac)}>
                          Disconnect
                        </button>
                      )}
                      <button type="button" className={RED} disabled={!!busy} onClick={() => confirm(`Unpair ${x.name}?`) && run('forget', x.mac)}>
                        Forget
                      </button>
                    </>
                  ) : (
                    <button type="button" className={GREEN} disabled={!!busy} onClick={() => run('pair', x.mac)}>
                      {is('pair', x.mac) ? 'Pairing…' : 'Pair'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

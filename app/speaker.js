'use client'
// The home speaker (the Marshall on the server's 3.5 mm jack), driven through the music server (~/projects/music,
// this site's /music via next.config.mjs rewrites). Shown inside the Music tab when Connect (app/library.js) picks it. Owner only: the music server itself checks the Cloudflare Access
// login (the CF_Authorization cookie this browser sends), so a guest's requests get 401 whatever this page shows.
// Search finds library songs first, then Spotify's (those play from YouTube through yt-dlp on the server).
import { useEffect, useRef, useState } from 'react'
import { signInUrl } from '../lib/data'

const API = '/music/api/'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export async function call(path, body) {
  const r = await fetch(API + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Music': '1' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) throw Object.assign(new Error('Sign in to control the speaker'), { auth: true })
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new Error((data && data.error) || (await r.text().catch(() => '')) || `music server: ${r.status}`)
  return data
}

const coverOf = (t) => (t?.art ? t.art : t && !t.source ? `${API}cover/${encodeURIComponent(t.id)}` : null)
const streamOf = (f) => ({ id: f.id, title: f.title, artist: f.artist, album: f.album, duration: f.duration, source: f.source, art: f.art })

// corner: the Connect button (top right), so the device can be changed from every state
export function SpeakerPanel({ corner }) {
  const [st, setSt] = useState(undefined) // the speaker's state; null = unreachable
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)
  const [, tick] = useState(0)
  const seen = useRef(0)

  const refresh = () =>
    call('speaker').then(
      (s) => ((seen.current = Date.now()), setSt(s), setErr(null)),
      (e) => (setSt(null), setErr(e)),
    )
  useEffect(() => {
    refresh()
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), 3000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (st?.state !== 'playing') return
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [st?.state])

  const act = async (action, extra = {}) => {
    setBusy(action)
    try {
      const s = await call('speaker', { action, ...extra })
      seen.current = Date.now()
      setSt(s)
      setErr(null)
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(null)
    }
  }

  if (st === undefined) return <div className="relative grow">{corner}<p className="text-xs font-mono text-lofi-muted text-center py-10">Reaching the speaker…</p></div>
  if (st === null) {
    return (
      <div className="relative grow flex flex-col items-center justify-center gap-2 text-center">
        {corner}
        <i className="fa-solid fa-volume-xmark text-2xl text-lofi-muted" aria-hidden="true" />
        <p className="text-xs text-lofi-muted">{err?.message || 'The music server is not answering'}</p>
        {err?.auth && (
          <a href={signInUrl(location.href)} className="text-[11px] font-mono text-lofi-primary hover:underline">
            <i className="fa-solid fa-lock text-[10px] mr-1.5" aria-hidden="true" />
            Sign in
          </a>
        )}
      </div>
    )
  }

  const t = st.track
  const playing = st.state === 'playing'
  const pos = t ? Math.min(t.duration || Infinity, st.pos + (playing ? (Date.now() - seen.current) / 1000 : 0)) : 0
  const art = coverOf(t)
  return (
    <>
      {art && <div className="absolute inset-0 -z-10 bg-cover bg-center scale-125 blur-2xl opacity-30" style={{ backgroundImage: `url(${art})` }} aria-hidden="true" />}
      <div className="relative flex items-center gap-4 mb-2 pr-8">
        {corner}
        <span className="relative shrink-0 w-16 h-16 rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 bg-lofi-surface flex items-center justify-center">
          {art ? <img src={art} alt="" width={64} height={64} className={`w-full h-full object-cover ${playing ? '' : 'grayscale-[50%] opacity-75'}`} /> : <i className="fa-solid fa-compact-disc text-xl text-lofi-muted" aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <p className="text-[9px] font-mono uppercase tracking-widest text-lofi-muted mb-1 truncate">
            {playing ? 'Playing on the speaker' : t ? 'Paused · speaker' : 'Speaker idle'}
            {st.queue.length > 1 && ` · ${st.index + 1}/${st.queue.length}`}
          </p>
          <p className="text-base font-medium text-white truncate">{t ? t.title : 'Nothing queued'}</p>
          <p className="text-xs text-lofi-muted truncate">{t ? [t.artist, t.source ? 'Spotify → YouTube' : t.codec?.toUpperCase()].filter(Boolean).join(' · ') : 'Search below to play something'}</p>
        </div>
      </div>
      {t?.duration > 0 && (
        <div className="flex items-center gap-2 text-[10px] font-mono text-lofi-muted tabular-nums" aria-hidden="true">
          <span>{mmss(pos)}</span>
          <span className="grow h-1 rounded-full bg-white/10 overflow-hidden">
            <span className="block h-full bg-lofi-primary transition-[width] duration-1000 ease-linear" style={{ width: `${(pos / t.duration) * 100}%` }} />
          </span>
          <span>{mmss(t.duration)}</span>
        </div>
      )}
      <div className="mt-1 flex items-center gap-3">
        <div className="flex items-center gap-1 shrink-0">
          <Btn label="Previous" icon="fa-backward-step" onClick={() => act('prev')} busy={busy === 'prev'} />
          <Btn big label={playing ? 'Pause' : 'Play'} icon={playing ? 'fa-pause' : 'fa-play ml-0.5'} onClick={() => act('toggle')} busy={busy === 'toggle'} />
          <Btn label="Next" icon="fa-forward-step" onClick={() => act('next')} busy={busy === 'next'} />
        </div>
        <label className="grow flex items-center gap-2 min-w-0">
          <i className={`fa-solid ${st.volume === 0 ? 'fa-volume-xmark' : 'fa-volume-low'} text-xs text-lofi-muted`} aria-hidden="true" />
          <span className="sr-only">Speaker volume</span>
          <input type="range" min={0} max={100} step={1} defaultValue={st.volume} key={st.volume} onPointerUp={(e) => act('volume', { volume: +e.currentTarget.value })} onKeyUp={(e) => act('volume', { volume: +e.currentTarget.value })} className="grow min-w-0 accent-[var(--color-lofi-primary,#f0abfc)]" />
          <span className="w-7 text-right text-[10px] font-mono text-lofi-muted tabular-nums">{st.volume}</span>
        </label>
      </div>
      {(err || st.error) && <p className="mt-1 text-[10px] font-mono text-red-400 truncate" role="status">{err?.message || st.error}</p>}
      <Search onPlay={(body) => act(body.action, body)} />
    </>
  )
}

function Btn({ label, icon, onClick, busy, big }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`${big ? 'w-10 h-10 bg-lofi-primary text-lofi-base hover:scale-105' : 'w-9 h-9 text-lofi-muted hover:text-white'} rounded-full flex items-center justify-center transition`}>
      <i className={`fa-solid ${busy ? 'fa-spinner fa-spin' : icon} ${big ? 'text-sm' : ''}`} aria-hidden="true" />
    </button>
  )
}

// a search box at the bottom of the card; results open over the card (library first, then Spotify)
function Search({ onPlay }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null) // { library, spotify, error } | 'loading'
  const ctrl = useRef(null)
  useEffect(() => {
    if (!q.trim()) return setRes(null)
    const t = setTimeout(async () => {
      ctrl.current?.abort()
      const c = (ctrl.current = new AbortController())
      setRes('loading')
      try {
        const r = await fetch(`${API}find?q=${encodeURIComponent(q)}`, { signal: c.signal, cache: 'no-store' })
        if (!r.ok) throw new Error(r.status === 401 ? 'Sign in first' : `search failed (${r.status})`)
        setRes(await r.json())
      } catch (e) {
        if (e.name !== 'AbortError') setRes({ library: [], spotify: [], error: e.message })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q])
  const close = () => (setQ(''), setRes(null))
  const pick = (body) => (onPlay(body), close())
  const rows = res && res !== 'loading' ? [...res.library.map((t) => ({ t, lib: true })), ...res.spotify.map((t) => ({ t, lib: false }))] : []

  return (
    <div className="mt-auto pt-2 relative">
      <label className="flex items-center gap-2 h-8 px-3 rounded-full bg-white/5 border border-white/10 focus-within:border-lofi-primary/60">
        <i className="fa-solid fa-magnifying-glass text-[10px] text-lofi-muted" aria-hidden="true" />
        <span className="sr-only">Find a song for the speaker</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && close()} placeholder="Song, artist… (library, then Spotify)" className="grow min-w-0 bg-transparent text-xs text-white placeholder:text-lofi-muted outline-none" />
        {q && (
          <button onClick={close} aria-label="Clear search" className="text-lofi-muted hover:text-white">
            <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
          </button>
        )}
      </label>
      {res && (
        <div role="dialog" aria-label="Search results" className="absolute left-0 right-0 bottom-10 max-h-[210px] overflow-y-auto rounded-2xl bg-lofi-base/95 backdrop-blur border border-white/10 shadow-2xl p-1.5">
          {res === 'loading' && <p className="text-[11px] font-mono text-lofi-muted p-2">Searching…</p>}
          {res !== 'loading' && res.error && <p className="text-[11px] font-mono text-red-400 p-2">{res.error}</p>}
          {res !== 'loading' && !rows.length && !res.error && <p className="text-[11px] font-mono text-lofi-muted p-2">Nothing found</p>}
          <ul>
            {rows.map(({ t, lib }) => {
              const body = (action) => (lib ? { action, ids: [t.id] } : { action, streams: [streamOf(t)] })
              const art = lib ? coverOf(t) : t.art
              return (
                <li key={t.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white/5">
                  <span className="shrink-0 w-7 h-7 rounded bg-lofi-surface overflow-hidden flex items-center justify-center">
                    {art ? <img src={art} alt="" width={28} height={28} className="w-full h-full object-cover" /> : <i className="fa-solid fa-music text-[10px] text-lofi-muted" aria-hidden="true" />}
                  </span>
                  <button onClick={() => pick(body('play'))} className="grow min-w-0 text-left" title="Play now">
                    <span className="block text-xs text-white truncate">{t.title}</span>
                    <span className="block text-[10px] text-lofi-muted truncate">
                      {lib ? <i className="fa-solid fa-compact-disc mr-1" aria-label="Library" /> : <i className="fa-brands fa-spotify text-[#1db954] mr-1" aria-label="Spotify" />}
                      {t.artist}
                      {t.duration ? ` · ${mmss(t.duration)}` : ''}
                    </span>
                  </button>
                  <button onClick={() => pick(body('add'))} aria-label={`Add ${t.title} to the queue`} title="Add to queue" className="shrink-0 w-7 h-7 rounded-full text-lofi-muted hover:text-white hover:bg-white/10">
                    <i className="fa-solid fa-plus text-[10px]" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

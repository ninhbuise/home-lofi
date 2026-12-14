'use client'
// The Music tab: the owner's lossless library (~/projects/music, this site's /music via next.config.mjs rewrites)
// played in this browser, on this device. Owner only: the music server checks the Cloudflare Access login itself (the
// CF_Authorization cookie), so a guest's requests get 401 whatever this page shows.
// The <audio> element and the queue live here, outside React, so switching tabs never stops the music.
// One source makes sound at a time: page.js passes onStart (pauses the radio, stops the home station) and calls
// libraryPause() when one of those starts.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Bone } from './skeleton'

const API = '/music/api/'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const coverOf = (t) => (t ? `${API}cover/${encodeURIComponent(t.id)}` : null)

async function get(path) {
  const r = await fetch(API + path, { cache: 'no-store' })
  if (r.status === 401) throw Object.assign(new Error('Sign in to play your music'), { auth: true })
  if (!r.ok) throw new Error(`music server: ${r.status}`)
  return r.json()
}

// ---- the player (one per page) ----
let audio = null
let st = { queue: [], index: -1, playing: false, loading: false, pos: 0, dur: 0, volume: 70, error: null, transcoded: false }
let onStartCb = null
const subs = new Set()
const emit = (patch) => ((st = { ...st, ...patch }), subs.forEach((f) => f()))
const subscribe = (f) => (subs.add(f), () => subs.delete(f))

function el() {
  if (audio || typeof window === 'undefined') return audio
  audio = new Audio()
  audio.preload = 'auto'
  try {
    const v = +localStorage.getItem('libraryVolume')
    if (v >= 0 && v <= 100 && localStorage.getItem('libraryVolume') !== null) st.volume = v
  } catch {}
  audio.volume = st.volume / 100
  audio.addEventListener('playing', () => emit({ playing: true, loading: false, error: null }))
  audio.addEventListener('pause', () => emit({ playing: false }))
  audio.addEventListener('waiting', () => emit({ loading: true }))
  audio.addEventListener('timeupdate', () => emit({ pos: (st.transcoded ? st.offset || 0 : 0) + audio.currentTime }))
  audio.addEventListener('ended', () => (st.index < st.queue.length - 1 ? load(st.index + 1, 0, true) : emit({ playing: false, pos: 0 })))
  audio.addEventListener('error', () => audio.src && emit({ playing: false, loading: false, error: 'This song could not be played' }))
  return audio
}

// the browser plays FLAC / ALAC / MP3 / AAC / Ogg / WAV as is; anything else (APE, WavPack, DSD…) comes as FLAC
function canPlay(t, a) {
  const ext = (t.path || '').split('.').pop().toLowerCase()
  const c = t.codec || ''
  const mime = c === 'flac' ? 'audio/flac' : c === 'alac' ? 'audio/mp4; codecs="alac"' : c === 'mp3' ? 'audio/mpeg'
    : c === 'aac' ? 'audio/mp4; codecs="mp4a.40.2"' : c === 'vorbis' ? 'audio/ogg; codecs="vorbis"' : c === 'opus' ? 'audio/ogg; codecs="opus"'
    : c.startsWith('pcm_') && ext === 'wav' ? 'audio/wav' : c.startsWith('pcm_') ? 'audio/aiff' : ''
  return Boolean(mime) && a.canPlayType(mime) !== ''
}

function load(i, at = 0, play = true) {
  const a = el()
  const t = st.queue[i]
  if (!a || !t) return
  const transcoded = !canPlay(t, a)
  // a transcoded stream can't seek by itself: the server starts it at t= instead
  a.src = `${API}stream/${encodeURIComponent(t.id)}${transcoded ? `?flac=1${at > 0 ? `&t=${at.toFixed(2)}` : ''}` : ''}`
  emit({ index: i, pos: at, dur: t.duration || 0, transcoded, offset: transcoded ? at : 0, error: null, loading: play })
  if (!transcoded && at > 0) a.currentTime = at
  if (play) start()
}

function start() {
  const a = el()
  if (!a?.src) return
  onStartCb?.()
  a.play().catch((e) => e.name !== 'AbortError' && emit({ loading: false, error: e.name === 'NotAllowedError' ? 'Tap play to start' : e.message }))
}

export const library = {
  play(tracks, i = 0) {
    emit({ queue: tracks })
    load(i)
  },
  add(tracks) {
    const empty = st.index < 0
    emit({ queue: [...st.queue, ...tracks] })
    if (empty) load(0)
  },
  next(t) {
    // play right after the current song
    if (st.index < 0) return library.play([t])
    const q = [...st.queue]
    q.splice(st.index + 1, 0, t)
    emit({ queue: q })
  },
  toggle() {
    const a = el()
    if (!a || st.index < 0) return
    if (a.paused) start()
    else a.pause()
  },
  skip(d) {
    if (d < 0 && st.pos > 3) return library.seek(0)
    const i = st.index + d
    if (i >= 0 && i < st.queue.length) load(i, 0, true)
  },
  seek(s) {
    const a = el()
    if (!a || st.index < 0) return
    if (st.transcoded) load(st.index, s, !a.paused)
    else ((a.currentTime = s), emit({ pos: s }))
  },
  volume(v) {
    const a = el()
    if (a) a.volume = v / 100
    emit({ volume: v })
    try {
      localStorage.setItem('libraryVolume', String(v))
    } catch {}
  },
  pause: () => audio && !audio.paused && audio.pause(),
}
export const libraryPause = library.pause

export function useLibrary(onStart) {
  useEffect(() => void (onStart && (onStartCb = onStart)))
  return useSyncExternalStore(subscribe, () => st, () => st)
}

// ---- the panel: the Spotify tab's layout (big cover, equalizer, thin progress, centred controls, Up next) ----
export function MusicPanel({ onStart }) {
  const s = useLibrary(onStart)
  const [lib, setLib] = useState(undefined) // { tracks } | null = unreachable
  const [err, setErr] = useState(null)
  const [shuffling, setShuffling] = useState(false)
  const [find, setFind] = useState(false) // the search popup
  useEffect(() => {
    get('library').then(
      (r) => (setLib(r), setErr(null)),
      (e) => (setLib(null), setErr(e)),
    )
  }, [])

  const shuffleAll = async () => {
    setShuffling(true)
    try {
      const r = lib?.tracks?.length ? lib : await get('library')
      const all = [...r.tracks]
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[all[i], all[j]] = [all[j], all[i]]
      }
      if (all.length) library.play(all.slice(0, 300))
    } catch (e) {
      setErr(e)
    } finally {
      setShuffling(false)
    }
  }

  // first answer on its way: the now-playing row's shape, as on the Spotify tab
  if (lib === undefined && s.index < 0) {
    return (
      <div aria-busy="true" className="flex items-center gap-4 mb-3">
        <span className="sr-only">Opening your library…</span>
        <span aria-hidden="true" className="shrink-0 w-20 h-20 rounded-xl bg-white/8 sk-pulse" />
        <div aria-hidden="true" className="min-w-0 flex-1">
          <p className="text-[9px] font-mono mb-1"><Bone w="11ch" /></p>
          <p className="text-base font-medium"><Bone w="14ch" /></p>
          <p className="text-xs"><Bone w="10ch" /></p>
        </div>
      </div>
    )
  }
  if (lib === null && s.index < 0) {
    return (
      <div className="grow flex flex-col items-center justify-center gap-2 text-center">
        <i className="fa-solid fa-compact-disc text-2xl text-lofi-muted" aria-hidden="true" />
        <p className="text-xs text-lofi-muted">{err?.message || 'The music server is not answering'}</p>
        {err?.auth && (
          <a href="/music" className="text-[11px] font-mono text-lofi-primary hover:underline">
            <i className="fa-solid fa-lock text-[10px] mr-1.5" aria-hidden="true" />
            Sign in
          </a>
        )}
      </div>
    )
  }

  const t = s.queue[s.index]
  const art = coverOf(t)
  const count = lib?.tracks?.length ?? 0
  const next = s.queue.slice(s.index + 1, s.index + 3)
  const error = s.error || (lib && err?.message)
  const findBtn = (
    <button onClick={() => setFind(true)} aria-label="Find a song in your library" title="Search your library" className="absolute top-0 right-0 w-8 h-8 rounded-full flex items-center justify-center text-lofi-muted hover:text-white hover:bg-white/10 transition">
      <i className="fa-solid fa-magnifying-glass text-xs" aria-hidden="true" />
    </button>
  )

  // nothing queued: the Spotify tab's resting look, with Shuffle all and search
  if (!t) {
    return (
      <div className="relative grow flex flex-col items-center justify-center gap-3 text-center">
        {findBtn}
        <span className="w-20 h-20 rounded-xl bg-lofi-surface ring-1 ring-white/10 shadow-2xl flex items-center justify-center">
          <i className="fa-solid fa-compact-disc text-2xl text-lofi-muted" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-medium text-white">Your library</p>
          <p className="text-xs text-lofi-muted">{count ? `${count} songs · lossless, on this device` : 'Empty: add music at /music'}</p>
        </div>
        {count > 0 && (
          <button onClick={shuffleAll} disabled={shuffling} className="h-9 px-5 rounded-full bg-lofi-primary text-lofi-base text-xs font-bold flex items-center gap-2 hover:scale-105 transition disabled:opacity-60">
            <i className={`fa-solid ${shuffling ? 'fa-spinner fa-spin' : 'fa-shuffle'}`} aria-hidden="true" />
            Shuffle all
          </button>
        )}
        {error && <p className="text-[10px] font-mono text-red-400" role="status">{error}</p>}
        {find && <Search onClose={() => setFind(false)} />}
      </div>
    )
  }

  return (
    <>
      {/* ambient: the cover, blurred and faint, behind the whole card */}
      {art && <div className="absolute inset-0 -z-10 bg-cover bg-center scale-125 blur-2xl opacity-30" style={{ backgroundImage: `url(${art})` }} aria-hidden="true" />}
      <div className="relative flex items-center gap-4 mb-3 pr-8">
        {findBtn}
        <span className="relative shrink-0 w-20 h-20 rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 bg-lofi-surface transition-transform duration-300 hover:scale-105">
          <img src={art} alt="" width={80} height={80} className={`w-full h-full object-cover transition-[filter,opacity] duration-500 ${s.playing ? '' : 'grayscale-[50%] opacity-75'}`} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-widest text-lofi-muted mb-1">
            {s.playing && (
              <span className="flex items-end gap-px h-2.5" aria-hidden="true">
                {['60%', '100%', '45%'].map((h, i) => (
                  <span key={i} className="w-[2px] rounded-full bg-lofi-primary origin-bottom animate-eq" style={{ height: h, animationDelay: `${i * -0.23}s` }} />
                ))}
              </span>
            )}
            <span className="truncate">
              {s.loading ? 'Loading' : s.playing ? 'Now playing' : 'Paused'} · {quality(t)}
            </span>
          </p>
          <p className="text-base font-medium text-white truncate" title={t.album || undefined}>
            {t.title}
          </p>
          <p className="text-xs text-lofi-muted truncate">{t.artist}</p>
        </div>
      </div>
      {s.dur > 0 && (
        <div className="flex items-center gap-2 text-[10px] font-mono text-lofi-muted tabular-nums">
          <span>{mmss(s.pos)}</span>
          <input type="range" min={0} max={Math.round(s.dur)} step={1} value={Math.min(Math.round(s.pos), Math.round(s.dur))} onChange={(e) => library.seek(+e.currentTarget.value)} aria-label="Position" className="seek-bar grow min-w-0" style={{ '--v': `${Math.min(100, (s.pos / s.dur) * 100)}%` }} />
          <span>{mmss(s.dur)}</span>
        </div>
      )}
      <div className="mt-2 flex items-center gap-3">
        <div className="flex items-center gap-1 shrink-0">
          <Btn label="Previous" icon="fa-backward-step" onClick={() => library.skip(-1)} />
          <Btn big label={s.playing ? 'Pause' : 'Play'} icon={s.loading ? 'fa-spinner fa-spin' : s.playing ? 'fa-pause' : 'fa-play ml-0.5'} onClick={library.toggle} />
          <Btn label="Next" icon="fa-forward-step" onClick={() => library.skip(1)} />
        </div>
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button onClick={() => library.volume(s.volume ? 0 : 70)} aria-label={s.volume ? 'Mute' : 'Unmute'} title={s.volume ? 'Mute' : 'Unmute'} className="w-7 h-7 shrink-0 flex items-center justify-center text-lofi-muted hover:text-white transition-colors">
            <i className={`fa-solid ${s.volume === 0 ? 'fa-volume-xmark' : s.volume < 50 ? 'fa-volume-low' : 'fa-volume-high'} text-xs`} aria-hidden="true" />
          </button>
          <input type="range" min={0} max={100} step={1} value={s.volume} onChange={(e) => library.volume(+e.currentTarget.value)} aria-label="Volume" className="radio-volume vol-grey min-w-0 flex-1" style={{ '--v': `${s.volume}%` }} />
          <span className="w-8 shrink-0 text-right text-[10px] font-mono text-lofi-muted tabular-nums" aria-hidden="true">
            {s.volume}%
          </span>
        </div>
      </div>
      {error && <p className="mt-1 text-[10px] font-mono text-red-400 text-center" role="status">{error}</p>}
      {next.length > 0 && !error && (
        <div className="mt-auto pt-2 min-w-0">
          <p className="text-[9px] font-mono uppercase tracking-widest text-lofi-muted mb-1">Up next</p>
          <ul className="space-y-1">
            {next.map((n, i) => (
              <li key={n.id + i}>
                <button onClick={() => library.skip(i + 1)} title="Play now" className="w-full flex items-center gap-2 min-w-0 text-[11px] text-left rounded-md -mx-1 px-1 py-0.5 hover:bg-white/5 transition-colors">
                  <img src={coverOf(n)} alt="" width={18} height={18} loading="lazy" className="w-[18px] h-[18px] rounded shrink-0 object-cover bg-lofi-surface" />
                  <span className="text-white/80 truncate">{n.title}</span>
                  <span className="text-lofi-muted truncate shrink-[2]">· {n.artist}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {find && <Search onClose={() => setFind(false)} />}
    </>
  )
}

const quality = (t) => (t.lossless ? `${(t.codec || '').toUpperCase()}${t.bits ? ` ${t.bits}/${+(t.rate / 1000).toFixed(1)}` : ''}` : (t.codec || '').toUpperCase())

// a control button, like the Spotify tab's; the big one is the play / pause
function Btn({ label, icon, onClick, big }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`${big ? 'w-10 h-10 bg-lofi-primary text-lofi-base hover:scale-105' : 'w-9 h-9 text-lofi-muted hover:text-white'} rounded-full flex items-center justify-center transition`}>
      <i className={`fa-solid ${icon} ${big ? 'text-sm' : ''}`} aria-hidden="true" />
    </button>
  )
}

// the search popup over the card (the 🔍 at the top right): library songs, play now or next
function Search({ onClose }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null) // { tracks, error } | 'loading'
  const ctrl = useRef(null)
  useEffect(() => {
    if (!q.trim()) return setRes(null)
    const t = setTimeout(async () => {
      ctrl.current?.abort()
      const c = (ctrl.current = new AbortController())
      setRes('loading')
      try {
        const r = await fetch(`${API}search?limit=30&q=${encodeURIComponent(q)}`, { signal: c.signal, cache: 'no-store' })
        if (!r.ok) throw new Error(r.status === 401 ? 'Sign in first' : `search failed (${r.status})`)
        setRes({ tracks: (await r.json()) || [] })
      } catch (e) {
        if (e.name !== 'AbortError') setRes({ tracks: [], error: e.message })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q])
  const rows = res && res !== 'loading' ? res.tracks : []

  return (
    <div role="dialog" aria-label="Search your library" className="absolute inset-0 z-30 flex flex-col gap-2 p-3 rounded-2xl bg-lofi-base/95 backdrop-blur border border-white/10 shadow-2xl text-left">
      <label className="shrink-0 flex items-center gap-2 h-8 px-3 rounded-full bg-white/5 border border-white/10 focus-within:border-lofi-primary/60">
        <i className="fa-solid fa-magnifying-glass text-[10px] text-lofi-muted" aria-hidden="true" />
        <span className="sr-only">Find a song in your library</span>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onClose()} placeholder="Song, artist, album…" className="grow min-w-0 bg-transparent text-xs text-white placeholder:text-lofi-muted outline-none" />
        <button onClick={onClose} aria-label="Close search" className="text-lofi-muted hover:text-white">
          <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
        </button>
      </label>
      <div className="grow min-h-0 overflow-y-auto">
        {res === 'loading' && <p className="text-[11px] font-mono text-lofi-muted p-2">Searching…</p>}
        {res !== 'loading' && res?.error && <p className="text-[11px] font-mono text-red-400 p-2">{res.error}</p>}
        {res !== 'loading' && res && !rows.length && !res.error && <p className="text-[11px] font-mono text-lofi-muted p-2">Nothing found</p>}
        {rows.length > 1 && (
          <button onClick={() => (library.play(rows), onClose())} className="w-full text-left text-[11px] font-mono text-lofi-primary px-1.5 py-1 rounded-lg hover:bg-white/5">
            <i className="fa-solid fa-play text-[9px] mr-1.5" aria-hidden="true" />
            Play all {rows.length}
          </button>
        )}
        <ul>
          {rows.map((t, i) => (
            <li key={t.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white/5">
              <img src={coverOf(t)} alt="" width={28} height={28} loading="lazy" className="shrink-0 w-7 h-7 rounded object-cover bg-lofi-surface" />
              <button onClick={() => (library.play(rows, i), onClose())} className="grow min-w-0 text-left" title="Play now">
                <span className="block text-xs text-white truncate">{t.title}</span>
                <span className="block text-[10px] text-lofi-muted truncate">
                  {t.artist}
                  {t.album ? ` · ${t.album}` : ''}
                  {t.duration ? ` · ${mmss(t.duration)}` : ''}
                </span>
              </button>
              <button onClick={() => (library.next(t), onClose())} aria-label={`Play ${t.title} next`} title="Play next" className="shrink-0 w-7 h-7 rounded-full text-lofi-muted hover:text-white hover:bg-white/10">
                <i className="fa-solid fa-plus text-[10px]" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

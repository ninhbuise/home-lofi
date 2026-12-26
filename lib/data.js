// Public-only content. Scenes = files in public/scenes/<id>.{webm,mp4,webp}.
import { PLACES } from './pixel-scene.js'

// The pixel scenes (lib/pixel-scene.js PLACES, drawn in code by lib/scenes/*.js): they need no video files. Add your
// own video scene ids here (README, Scenes) to get more in the gallery.
export const SCENES = PLACES.map((p) => p.id)

// Scenes that also have day versions (<SCENES_URL>/day/..., same layout as the night files): played from sunrise to
// sunset at the Weather card's location, the rest of the time (and for every other scene) the night files.
// Add an id once its day/ files are uploaded; a missing day file still falls back to the night one.
// the scene a browser starts on before anyone picks one: Lâm Viên Square in Đà Lạt, the default weather location
export const DEFAULT_SCENE = 'lam-vien-square'

export const DAY_SCENES = [...SCENES] // the pixel scenes follow the sun by themselves

// Where scene videos are served from: '/scenes' = this app's public/scenes, or a static host / CDN
// (e.g. https://static.example.com/scenes). Build-time (NEXT_PUBLIC_), see docker-compose.yml build args.
export const SCENES_URL = (process.env.NEXT_PUBLIC_SCENES_URL || '/scenes').replace(/\/$/, '')

// a browser with no saved location starts in Đà Lạt (and so does the daily summaries' weather, lib/morning.js, until
// the owner picks one: the synced location)
export const DEFAULT_LOC = { id: 1584071, name: 'Da Lat', region: 'Lam Dong', country: 'Vietnam', lat: 11.94646, lon: 108.44193, tz: 'Asia/Ho_Chi_Minh' }

// your Steam profile (SteamID64): the Steam card's link and its live status (lib/steam.js). Server-only, from STEAM_ID
// in .env; no card without it.
export const STEAM_ID = process.env.STEAM_ID || ''

// The Hosted Applications card: add your own groups and apps here. Each item: { name, href, icon (image URL) or fa
// (Font Awesome class), status (a STATUS_CHECKS key), widget, deco }.
export const SERVICES = [
  {
    section: 'Developer',
    items: [
      { name: 'GitHub', href: 'https://github.com/ninhbuise', fa: 'fa-brands fa-github' },
      { name: 'Daily Dev', href: 'https://app.daily.dev/', fa: 'fa-solid fa-newspaper' },
      { name: 'Hacker News', href: 'https://news.ycombinator.com/', fa: 'fa-brands fa-hacker-news' },
      { name: 'Simon Willison', href: 'https://simonwillison.net/', fa: 'fa-solid fa-feather' },
    ],
  },
  {
    section: 'Entertainment',
    items: [
      { name: 'YouTube', href: 'https://www.youtube.com/', fa: 'fa-brands fa-youtube' },
      { name: 'Vuniper', href: 'https://vuniper.com/movies', fa: 'fa-solid fa-clapperboard' },
      { name: 'Spotify', href: 'https://open.spotify.com/', fa: 'fa-brands fa-spotify' },
      { name: 'IMDb', href: 'https://www.imdb.com/', fa: 'fa-brands fa-imdb' },
      { name: 'RogerEbert', href: 'https://www.rogerebert.com/', fa: 'fa-solid fa-film' },
    ],
  },
  {
    // ~/projects/games (one Go server for all of them), reached on this site's own /games (next.config.mjs rewrites):
    // each card opens that game's page, where a room is made and friends are invited by device ID
    section: 'Games',
    items: [
      { name: 'Chess', href: '/games/chess', host: '2 players', fa: 'fa-solid fa-chess-knight' },
      { name: 'Tycoon', href: '/games/tycoon', host: '2–6 players', fa: 'fa-solid fa-city' },
      { name: 'Blackjack', href: '/games/xidach', host: '1–6 players', fa: 'fa-solid fa-clover' },
      { name: 'Tiến Lên (Thirteen)', href: '/games/tienlen', host: '2–4 players', fa: 'fa-solid fa-diamond' },
      { name: 'Four Colors', href: '/games/colors', host: '2–6 players', fa: 'fa-solid fa-palette' },
      { name: 'Poker', href: '/games/poker', host: '2–6 players', fa: 'fa-solid fa-coins' },
      { name: 'Caro (Gomoku)', href: '/games/caro', host: '2 players', fa: 'fa-solid fa-table-cells' },
      { name: 'Xiangqi (Chinese chess)', href: '/games/xiangqi', host: '2 players', fa: 'fa-solid fa-chess-board' },
      { name: 'Battlefield Chess', href: '/games/warfield', host: '2 players', fa: 'fa-solid fa-person-military-rifle' },
      { name: 'Sea Battle', href: '/games/battleship', host: '2 players', fa: 'fa-solid fa-ship' },
    ],
  },
  {
    // ~/apps/3d-print-viewer (own Caddy on :8320, public as 3d.ilpanda.dev); anyone can view, /admin/ needs its password
    section: '3D printing',
    items: [{ name: '3D Print Viewer', href: 'https://3d.ilpanda.dev/', fa: 'fa-solid fa-cube' }],
  },
  {
    // places and objects made with Grimoire, on this site's own /3d (~/apps/3d-builds, next.config.mjs rewrites).
    // Every new build gets a card: ~/apps/3d-builds/publish.sh <scene folder> <name>, then a line here
    section: '3D builds',
    items: [
      { name: 'Evening Tea House', href: '/3d/tea-house', host: 'walk-through', fa: 'fa-solid fa-mug-hot' },
      { name: 'Garden Café', href: '/3d/garden-cafe', host: 'walk-through', fa: 'fa-solid fa-seedling' },
      { name: 'Tiệm Của Đậu', href: '/3d/pet-shop', host: 'walk-through', fa: 'fa-solid fa-paw' },
      { name: 'Nhà Ba Gian', href: '/3d/three-bay-house', host: 'walk-through', fa: 'fa-solid fa-house' },
    ],
  },
]

// Authelia portal guarding /api/private (sign in / sign out links on the page)
// (build-time: NEXT_PUBLIC_AUTH_URL; empty = no portal, the links stay on this page)
export const AUTH_URL = (process.env.NEXT_PUBLIC_AUTH_URL || '').replace(/\/$/, '')

// A "Sign in" link that comes back to `href`: the Authelia portal when there is one, else /hub, which Cloudflare Access
// protects (its login first, then the Hub sends the browser back to `rd`). Only this site's own paths go in `rd`.
export const backPath = (href) => {
  try {
    const u = new URL(href)
    return u.pathname + u.search + u.hash
  } catch {
    return '/'
  }
}
export const signInUrl = (href) => (AUTH_URL ? `${AUTH_URL}/?rd=${encodeURIComponent(href)}` : `/hub?rd=${encodeURIComponent(backPath(href))}`)
// rd from the address -> a path on this site, or null (never another site: //evil.com, /\evil.com, https://...)
export const safeBack = (rd) => (typeof rd === 'string' && /^\/(?![/\\])/.test(rd) && !/[\u0000-\u001f]/.test(rd) ? rd : null)

// Public "is it up" checks: [URL, ok(json)?]. Without ok(), any HTTP status < 400 (after redirects) counts as up.
// Only up/down + response time is shown, never versions or internals.
// e.g. grafana: ['https://grafana.example.com/api/health', (j) => j?.database === 'ok']
export const STATUS_CHECKS = {}

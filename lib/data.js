// Public-only content. Scenes = files in public/scenes/<id>.{webm,mp4,webp}.

export const SCENES = [
  'amsterdam', 'athens', 'bali', 'bangkok', 'barcelona', 'berlin', 'boston', 'boston-acorn-street',
  'boston-faneuil-hall', 'boston-fenway', 'boston-old-state-house', 'boston-public-garden', 'budapest',
  'buenos-aires', 'cairo', 'cape-town', 'chicago', 'chongqing', 'copenhagen', 'dubai', 'dublin', 'florence',
  'ha-long', 'hamburg', 'ho-chi-minh-city', 'hong-kong', 'istanbul', 'kyoto', 'lam-vien-square', 'las-vegas',
  'lisbon', 'london', 'los-angeles', 'madrid', 'marrakech', 'melbourne', 'mexico-city', 'miami', 'munich',
  'new-delhi', 'new-orleans', 'new-york', 'osaka', 'paris', 'prague', 'rio', 'rome', 'rome-colosseum',
  'san-francisco', 'seattle', 'seoul', 'singapore', 'stockholm', 'sydney', 'tokyo', 'vancouver', 'venice',
]

// Scenes that also have day versions (<SCENES_URL>/day/..., same layout as the night files): played from sunrise to
// sunset at the Weather card's location, the rest of the time (and for every other scene) the night files.
// Add an id once its day/ files are uploaded; a missing day file still falls back to the night one.
// the scene a browser starts on before anyone picks one: Lâm Viên Square in Đà Lạt, the default weather location
export const DEFAULT_SCENE = 'lam-vien-square'

export const DAY_SCENES = ['amsterdam', 'bangkok', 'barcelona', 'berlin', 'cairo', 'dubai', 'ha-long', 'ho-chi-minh-city', 'hong-kong', 'istanbul', 'kyoto', 'lam-vien-square', 'lisbon', 'london', 'marrakech', 'mexico-city', 'new-delhi', 'new-york', 'paris', 'prague', 'rio', 'rome', 'seattle', 'seoul', 'singapore', 'sydney', 'tokyo', 'venice']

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

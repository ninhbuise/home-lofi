const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // microphone: this page's own (Talk to Jade, app/jade.js), no frame's
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
]

export default {
  output: 'standalone',
  // the radio's YouTube client (lib/youtube.js): plain Node require on the server, not bundled
  // undici: TAVARIAN_PROXY's ProxyAgent (lib/tavarian.js), also plain Node; web-push (lib/push.js): Node crypto + https
  // ws + opusscript (lib/jade-relay.js, Talk to Jade): an outgoing WebSocket with our own headers, and libopus in WASM
  // (opusscript reads its .wasm next to itself at runtime)
  serverExternalPackages: ['youtubei.js', 'undici', 'web-push', 'ws', 'opusscript'],
  poweredByHeader: false,
  // dev only: lets LAN devices hit `next dev`
  allowedDevOrigins: ['10.*.*.*', '172.*.*.*', '192.168.*.*', '*.local'],
  // the games (~/projects/games, a Go server on loopback): this site's /games is theirs, pages, API and live stream
  // alike, so friends reach them on the same address with nothing else opened to the outside (GAMES_URL to move it)
  async rewrites() {
    const games = (process.env.GAMES_URL || 'http://127.0.0.1:8300').replace(/\/$/, '')
    // the music library (~/projects/music, Go on loopback): same idea; it checks home-lofi's Cloudflare Access login itself
    const music = (process.env.MUSIC_URL || 'http://127.0.0.1:8310').replace(/\/$/, '')
    // 3D builds (~/apps/3d-builds, Caddy on loopback): static pages made with Grimoire, one per name
    const builds = (process.env.BUILDS_URL || 'http://127.0.0.1:8330').replace(/\/$/, '')
    return [
      { source: '/3d/:path*', destination: `${builds}/3d/:path*` },
      { source: '/music', destination: `${music}/music` },
      { source: '/music/:path*', destination: `${music}/music/:path*` },
      { source: '/games', destination: `${games}/games` },
      { source: '/games/:path*', destination: `${games}/games/:path*` },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // the push worker (public/sw.js): always the newest (a browser checks it on every visit anyway), whole-site scope
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Content-Type', value: 'application/javascript; charset=utf-8' }] },
    ]
  },
}

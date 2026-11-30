// AdGuard Home for the owner's Hub (/hub's AdGuard tab): stats, devices, the query log, and the everyday controls
// (protection on / off, block or unblock a device, block or allow a domain). Server-only: import it only from
// app/api/hub/**. Talks to AdGuard Home's own API (ADGUARD_URL, ADGUARD_USER, ADGUARD_PASS: the same as the Server
// card's widget). The pure helpers below shape its answers and build the rule edits, so node:test can check them.

const env = process.env
const TIMEOUT = 6000

export const adguardOn = () => Boolean(env.ADGUARD_URL && env.ADGUARD_USER && env.ADGUARD_PASS)

async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${env.ADGUARD_URL.replace(/\/+$/, '')}/control${path}`, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT),
    headers: {
      authorization: 'Basic ' + Buffer.from(`${env.ADGUARD_USER}:${env.ADGUARD_PASS}`).toString('base64'),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`adguard ${path}: HTTP ${r.status}`)
  const text = await r.text()
  return text ? JSON.parse(text) : null
}

// ---- pure helpers

// a domain as typed (or pasted as a URL) -> the bare host, or null
export function cleanDomain(input) {
  if (typeof input !== 'string') return null
  let d = input.trim().toLowerCase()
  if (!d || d.length > 253) return null
  d = d.replace(/^[a-z]+:\/\//, '').replace(/[/?#:].*$/, '').replace(/^\*\./, '').replace(/\.$/, '')
  return /^(?=.{1,253}$)([a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(d) ? d : null
}
// a client id AdGuard accepts in the access list: an IP, a CIDR, a MAC, or a ClientID / name (letters, digits, -)
export function cleanClientId(input) {
  if (typeof input !== 'string') return null
  const v = input.trim()
  if (/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(v)) return v
  if (/^[0-9a-f:]{2,39}(\/\d{1,3})?$/i.test(v) && v.includes(':')) return v.toLowerCase()
  if (/^[a-z0-9][a-z0-9-]{0,62}$/i.test(v)) return v
  return null
}

const blockRule = (d) => `||${d}^`
const allowRule = (d) => `@@||${d}^`
// the user rules after blocking / allowing a domain (replacing the opposite rule) or forgetting both
export function editRules(rules, action, domain) {
  const rest = rules.filter((r) => r !== blockRule(domain) && r !== allowRule(domain))
  if (action === 'block-domain') return [...rest, blockRule(domain)]
  if (action === 'allow-domain') return [...rest, allowRule(domain)]
  return rest // 'forget-domain'
}
// the user rules the Hub made: [{ domain, kind: 'block' | 'allow' }]
export function ruleList(rules = []) {
  return rules.flatMap((r) => {
    const m = /^(@@)?\|\|([^\^|]+)\^$/.exec(r)
    return m ? [{ domain: m[2], kind: m[1] ? 'allow' : 'block' }] : []
  })
}

// AdGuard's [{ key: count }] tops -> [[key, count]]
const tops = (list = []) => list.map((o) => Object.entries(o)[0]).filter(Boolean)

// /control/stats + /control/status -> the overview
export function shapeStats(stats, status) {
  return {
    protection: Boolean(status?.protection_enabled),
    version: status?.version ?? null,
    queries: stats?.num_dns_queries ?? 0,
    blocked: stats?.num_blocked_filtering ?? 0,
    ms: Math.round((stats?.avg_processing_time ?? 0) * 10000) / 10,
    topClients: tops(stats?.top_clients).slice(0, 10),
    topBlocked: tops(stats?.top_blocked_domains).slice(0, 10),
    topQueried: tops(stats?.top_queried_domains).slice(0, 10),
    perHour: (stats?.dns_queries ?? []).slice(-24),
    blockedPerHour: (stats?.blocked_filtering ?? []).slice(-24),
  }
}

// /control/clients + /control/access/list + top clients -> one device list: names, addresses, how it was found,
// queries in the stats window, blocked or not
export function shapeDevices(clients, access, topClients = []) {
  const counts = new Map(topClients)
  const disallowed = new Set(access?.disallowed_clients ?? [])
  const seen = new Set()
  const out = []
  for (const c of clients?.clients ?? []) {
    for (const id of c.ids ?? []) seen.add(id)
    out.push({ id: c.ids?.[0] ?? c.name, name: c.name, ids: c.ids ?? [], source: 'saved', queries: (c.ids ?? []).reduce((a, id) => a + (counts.get(id) ?? 0), 0), blocked: (c.ids ?? []).some((id) => disallowed.has(id)) })
  }
  for (const a of clients?.auto_clients ?? []) {
    if (seen.has(a.ip)) continue
    seen.add(a.ip)
    out.push({ id: a.ip, name: a.name || null, ids: [a.ip], source: a.source ?? 'auto', queries: counts.get(a.ip) ?? 0, blocked: disallowed.has(a.ip) })
  }
  // addresses seen in the stats that AdGuard knows nothing else about
  for (const [ip, n] of counts) {
    if (seen.has(ip)) continue
    seen.add(ip)
    out.push({ id: ip, name: null, ids: [ip], source: 'query log', queries: n, blocked: disallowed.has(ip) })
  }
  // blocked ids that never showed up anywhere else
  for (const id of disallowed) if (!seen.has(id)) out.push({ id, name: null, ids: [id], source: 'blocked', queries: 0, blocked: true })
  return out.sort((a, b) => Number(b.blocked) - Number(a.blocked) || b.queries - a.queries || String(a.id).localeCompare(String(b.id)))
}

// the access list after blocking / unblocking a device
export function editAccess(access, action, id) {
  const list = (access?.disallowed_clients ?? []).filter((x) => x !== id)
  return {
    allowed_clients: access?.allowed_clients ?? [],
    disallowed_clients: action === 'block-client' ? [...list, id] : list,
    blocked_hosts: access?.blocked_hosts ?? [],
  }
}

// one /control/querylog item -> a log line
export function shapeLogItem(e) {
  const reason = e.reason ?? ''
  return {
    t: e.time,
    client: e.client,
    name: e.client_info?.name || null,
    domain: e.question?.name ?? '',
    type: e.question?.type ?? '',
    blocked: reason.startsWith('Filtered') && reason !== 'FilteredSafeSearch' ? true : false,
    allowed: reason === 'NotFilteredAllowList',
    reason,
    rule: e.rules?.[0]?.text ?? null,
    ms: Math.round(Number(e.elapsedMs) * 10) / 10 || 0,
    cached: Boolean(e.cached),
    answer: e.answer?.find((a) => a.type === 'A' || a.type === 'AAAA')?.value ?? null,
  }
}

// ---- calls

export async function overview() {
  const [stats, status, clients, access, filtering] = await Promise.all([api('/stats'), api('/status'), api('/clients'), api('/access/list'), api('/filtering/status')])
  const s = shapeStats(stats, status)
  return { ...s, devices: shapeDevices(clients, access, tops(stats?.top_clients)), rules: ruleList(filtering?.user_rules) }
}

const LOG_LIMIT = 100
// the newest log lines (or older than `older`), optionally only one client / matching `search`, only blocked
export async function queryLog({ search, older, blocked } = {}) {
  const q = new URLSearchParams({ limit: String(LOG_LIMIT) })
  if (search) q.set('search', String(search).slice(0, 100))
  if (older && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(older)) q.set('older_than', older)
  if (blocked) q.set('response_status', 'blocked')
  const j = await api(`/querylog?${q}`)
  const lines = (j?.data ?? []).map(shapeLogItem)
  return { lines, older: lines.length === LOG_LIMIT ? j.oldest : null }
}

// the controls: { action, on | id | domain } -> null on success, or an error message
export async function act(body) {
  const action = body?.action
  if (action === 'protection') {
    if (typeof body.on !== 'boolean') return 'on: true or false'
    await api('/protection', { method: 'POST', body: { enabled: body.on } })
    return null
  }
  if (action === 'block-client' || action === 'unblock-client') {
    const id = cleanClientId(body.id)
    if (!id) return 'id: an IP, CIDR, MAC or client name'
    if (action === 'block-client' && (id === '127.0.0.1' || id === '::1')) return "this server can't block itself"
    await api('/access/set', { method: 'POST', body: editAccess(await api('/access/list'), action, id) })
    return null
  }
  if (action === 'block-domain' || action === 'allow-domain' || action === 'forget-domain') {
    const domain = cleanDomain(body.domain)
    if (!domain) return 'domain: a host name like ads.example.com'
    const { user_rules: rules = [] } = await api('/filtering/status')
    await api('/filtering/set_rules', { method: 'POST', body: { rules: editRules(rules, action, domain) } })
    return null
  }
  return 'unknown action'
}

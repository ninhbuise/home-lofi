// The owner's Hub: server health and service logs, behind Cloudflare Access (lib/access.js). Never indexed.
export const metadata = { title: 'Hub · Homelab', robots: { index: false, follow: false } }

export default function HubLayout({ children }) {
  return children
}

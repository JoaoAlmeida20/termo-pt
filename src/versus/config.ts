/**
 * WebSocket base URL of the versus server, e.g. wss://termo-pt-versus.<account>.workers.dev
 * - production: VITE_VERSUS_URL at build time (unset → versus is hidden)
 * - dev: the local `wrangler dev` on the same host as the page (works from phones on the LAN)
 */
export function versusServerUrl(): string | null {
  const configured = import.meta.env.VITE_VERSUS_URL as string | undefined
  if (configured) return configured.replace(/\/+$/, '')
  if (import.meta.env.DEV) return `ws://${location.hostname}:8787`
  return null
}

export function inviteLink(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}?versus=${code}`
}

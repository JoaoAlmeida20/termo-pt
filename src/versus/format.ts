/** 12345 → "12,3 s"; 72345 → "1:12,3" (pt-PT decimal comma). */
export function formatDuration(ms: number): string {
  const tenths = Math.floor(ms / 100)
  const minutes = Math.floor(tenths / 600)
  const seconds = Math.floor((tenths % 600) / 10)
  const t = tenths % 10
  if (minutes === 0) return `${seconds},${t} s`
  return `${minutes}:${String(seconds).padStart(2, '0')},${t}`
}

/** Live clock format: "0:07" / "1:12". */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Muted suffix after a player's name: "(tu)", "(anfitrião)" or "(tu, anfitrião)". */
export function playerTags(player: { id: string; isHost: boolean }, meId: string | null): string {
  const tags = [player.id === meId ? 'tu' : '', player.isHost ? 'anfitrião' : ''].filter(Boolean)
  return tags.length ? `(${tags.join(', ')})` : ''
}

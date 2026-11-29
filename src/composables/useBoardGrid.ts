import { ref, computed, onMounted, onUnmounted, type Ref } from 'vue'

export function useViewport() {
  const width = ref(window.innerWidth)
  const height = ref(window.innerHeight)
  const update = () => {
    width.value = window.innerWidth
    height.value = window.innerHeight
  }
  onMounted(() => window.addEventListener('resize', update))
  onUnmounted(() => window.removeEventListener('resize', update))
  return { width, height }
}

/**
 * Several read-only boards that fill the screen. Tries each row count and keeps the
 * one with the largest tiles (within the height and width left over), preferring
 * fewer rows when the difference is small. `chrome` is the vertical space taken by
 * everything that isn't boards. Returns CSS variables for a centred, wrapping flex
 * container (`--grid-w` caps its width so it wraps at `--cols`, and a short last row
 * sits in the middle).
 */
export function useBoardGrid(opts: {
  count: Ref<number>
  maxGuesses: Ref<number>
  wordLength: Ref<number>
  chrome: Ref<number>
  maxTile?: number
  /** Height of the name (and status) lines above each board. */
  labelHeight?: number
}) {
  const vp = useViewport()
  return computed(() => {
    const n = Math.max(1, opts.count.value)
    const w = vp.width.value
    const wl = opts.wordLength.value
    const colGap = w >= 600 ? 28 : 14
    const rowGap = 16
    const tileGap = 3
    const nameRow = opts.labelHeight ?? 24
    const width = Math.min(w, 1400) - 32
    const tileFor = (cols: number) => {
      const rows = Math.ceil(n / cols)
      const byWidth = (width - (cols - 1) * colGap) / cols / wl - tileGap
      const byHeight =
        (vp.height.value - opts.chrome.value - rows * nameRow - (rows - 1) * rowGap) / rows / opts.maxGuesses.value - tileGap
      return Math.min(opts.maxTile ?? 40, byWidth, byHeight)
    }
    // Rows of balanced width (8 → 4 + 4, not 5 + 3), from one row upwards:
    // another row has to buy clearly bigger tiles. Never a single column of boards.
    const pick = (maxCols: number) => {
      let cols = 0
      let tile = -Infinity
      for (let rows = 1; rows <= n; rows++) {
        const c = Math.ceil(n / rows)
        if (c === cols || c > maxCols || (c < 2 && n > 1)) continue
        const t = tileFor(c)
        if (cols === 0 || t > tile * 1.15) {
          cols = c
          tile = t
        }
      }
      return { cols, tile }
    }
    // Wide screens: at most 4 boards a row (5 → 3 + 2, 6 → 3 + 3) unless the
    // screen is too short for that to keep the tiles about as large.
    let { cols, tile } = pick(n)
    if (w >= 600 && n > 4) {
      const capped = pick(4)
      if (capped.tile >= tile * 0.85) ({ cols, tile } = capped)
    }
    const t = Math.max(12, Math.floor(tile))
    const boardW = wl * (t + tileGap) - tileGap
    return {
      '--cols': cols,
      '--col-gap': `${colGap}px`,
      '--row-gap': `${rowGap}px`,
      '--tile-size': `${t}px`,
      '--tile-gap': `${tileGap}px`,
      '--board-w': `${boardW}px`,
      '--grid-w': `${cols * boardW + (cols - 1) * colGap}px`,
    }
  })
}

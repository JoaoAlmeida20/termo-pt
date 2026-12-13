// Sizing for several boards of the same shape in a box of known size. Pure, so the
// Sortido shape table can be checked against it in tests.

export interface BoardFit {
  cols: number
  rows: number
  tile: number
  /** Between tiles. */
  gap: number
  /** Above and below each board. */
  pad: number
  colGap: number
  rowGap: number
  boardW: number
  /** Width of the widest row of boards. */
  gridW: number
}

const MIN_TILE = 8
const ROW_GAP = 8

/** Gaps grow with the tiles: today's 4px / 10px at normal sizes, tighter when cramped. */
function spacing(tile: number) {
  return {
    gap: Math.min(4, Math.max(2, Math.round(tile * 0.12))),
    pad: Math.min(10, Math.max(2, Math.round(tile * 0.2))),
    colGap: Math.max(8, Math.round(tile * 0.6)),
  }
}

function measure(count: number, cols: number, wordLength: number, maxGuesses: number, tile: number) {
  const rows = Math.ceil(count / cols)
  const { gap, pad, colGap } = spacing(tile)
  const boardW = wordLength * tile + (wordLength - 1) * gap
  const boardH = maxGuesses * tile + (maxGuesses - 1) * gap + 2 * pad
  return {
    rows,
    gap,
    pad,
    colGap,
    boardW,
    w: cols * boardW + (cols - 1) * colGap,
    h: rows * boardH + (rows - 1) * ROW_GAP,
  }
}

/** Largest whole-pixel tile for `cols` columns that fits `width` × `height`. */
function largestTile(count: number, cols: number, wordLength: number, maxGuesses: number, width: number, height: number, maxTile: number) {
  let lo = MIN_TILE
  let hi = maxTile
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const m = measure(count, cols, wordLength, maxGuesses, mid)
    if (m.w <= width && m.h <= height) lo = mid
    else hi = mid - 1
  }
  return lo
}

/**
 * Tries every column count (balanced rows: 4 → 2 + 2, 3 → 2 + 1 or 3 in a row;
 * never one column for several boards) and keeps the largest tiles, preferring
 * fewer rows when the difference is small. Everything fits `width` × `height`
 * unless even MIN_TILE doesn't.
 */
export function fitBoards(opts: {
  count: number
  wordLength: number
  maxGuesses: number
  width: number
  height: number
  maxTile: number
}): BoardFit {
  const { count, wordLength, maxGuesses, width, height, maxTile } = opts
  let cols = count > 1 ? 0 : 1
  let tile = count > 1 ? 0 : largestTile(1, 1, wordLength, maxGuesses, width, height, maxTile)
  for (let rows = 1; rows <= count; rows++) {
    const c = Math.ceil(count / rows)
    if (c === cols || (c < 2 && count > 1)) continue
    const t = largestTile(count, c, wordLength, maxGuesses, width, height, maxTile)
    if (cols === 0 || t > tile * 1.03) {
      cols = c
      tile = t
    }
  }
  const m = measure(count, cols, wordLength, maxGuesses, tile)
  return { cols, rows: m.rows, tile, gap: m.gap, pad: m.pad, colGap: m.colGap, rowGap: ROW_GAP, boardW: m.boardW, gridW: m.w }
}

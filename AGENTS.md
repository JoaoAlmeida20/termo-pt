# AGENTS.md

European Portuguese Wordle clone: Vue 3 + Vite static site (GitHub Pages) with daily modes
(Termo, Dueto, Quarteto, and Sortido, whose shape changes every day) and an online Versus mode
backed by a Cloudflare Worker (`worker/`). Words have 5 letters, except in Sortido and Versus (3 to 8).

## Commands

| | |
|---|---|
| `npm run dev` | app at http://localhost:5173/termo-pt/ |
| `npm test` | app tests (vitest) |
| `npm run build` | typecheck + build |
| `cd worker && npm run dev` | versus server at ws://localhost:8787 (the dev app connects to it automatically) |
| `cd worker && npx vitest run` | lobby state machine tests |
| `npm run shots` | screenshot pass over the UI (see below) |

In `npm run dev` only, the mode menu also has TREINO: a playground with random words for any
number of words, word length and tries (sliders button in the header). Use it to playtest shapes.

## Checking the UI visually

No browser extension needed. `scripts/ui/` drives the running dev app with Playwright
in a headless installed browser (Edge, then Chrome; override with `PW_CHANNEL`).

1. Start `npm run dev` (and `npm run dev` in `worker/` for versus).
2. `npm run shots` saves screenshots to `ui-shots/` (git-ignored), named
   `<viewport>-<theme>-<state>.png`. It covers each daily mode (fresh, mid-game, won, lost),
   the menu and modals, and a 2-player versus match. Narrow it with
   `-- --only=daily|versus --viewports=small,mobile,desktop --themes=light,dark`.
3. Open the PNGs to inspect them.

`npm run shots:rooms` covers versus at every room size (2 to 8 players, `-- --sizes=4,8` to narrow,
`-- --letters=8` for another word length):
lobby, round, a mid-round joiner (the "room full" error at 8) and round results, on phone and desktop,
as JPEGs plus a `manifest.json` in `ui-shots/rooms/`. It takes several minutes.

For a specific scenario, write a one-off script that imports `scripts/ui/harness.mjs`.
It provides `launch`, `openPage` (one browser context per player, with theme and localStorage
preset), `shot`, `guess`, `switchMode`, `todaysAnswers` and `validWords` (from the app's own
seeding), `solveVersus` (next guess from the revealed colours), and `joinByLink`. Use several
contexts for multiplayer, and take screenshots mid-animation where timing matters.

## Things that must not change by accident

- `src/engine/seed.ts` and each mode's `seedSuffix` pick everyone's daily words.
- `src/game/sortido.ts` picks everyone's Sortido shape (`SORTIDO_EDITIONS`, the draw order,
  `recommendedTries` in `src/engine/game.ts`). Change it only by adding an edition from a future
  date; `sortido.test.ts` holds published shapes and checks every shape fits a 360×640 phone.
- The localStorage keys in `src/game/modes.ts` and `src/storage/storage.ts` hold players'
  saved games and stats.
- `src/versus/protocol.ts` is shared by the client and the worker. Bump `PROTOCOL_VERSION`
  on wire changes, and deploy the worker and the site together.
- Word lists in `src/data/` are copies of `corpus/words-*.txt` (5 letters, plus `-<n>` for 3, 4, 6, 7
  and 8). See `corpus/README.md`.

## UI copy

Portuguese from Portugal (pt-PT). Keep labels, hints and toasts short and plain; avoid
verbose or repetitive descriptions. Reuse the existing visual language for status (e.g. the
green check means done or ready everywhere) instead of adding new badges.

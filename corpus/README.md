# corpus

Word lists that feed the game. The app bundles `src/data/answers.txt` and
`src/data/valid.txt` at build time (`?raw` imports in `src/data/words.ts`);
these are the two lists below, copied verbatim.

## Canonical lists (this folder)

- `words-answer.txt` (1,795) — daily words, picked per date by a hashed PRNG.
- `words-valid.txt` (6,972) — accepted guesses (accent-insensitive).

Lineage: byte-identical to `experiments/2026-10-16-autostudy/output/words-*.txt`
(revision 2, promoted 2026-11-26) and to `src/data/*.txt`. Previously the
`2026-03-21-c5-subtlex` lists (3,641 / 5,969).

## Other word lengths (3, 4, 6, 7, 8)

Versus and Sortido use other lengths. The autostudy pipeline builds them with
the same rules into `experiments/2026-10-16-autostudy/output/len-<n>/` (see its
README). Canonical copies are `words-answer-<n>.txt` / `words-valid-<n>.txt`
here, and the app ships them as `src/data/answers-<n>.txt` / `valid-<n>.txt`
(loaded lazily), all byte-identical:

```
cp output/len-<n>/words-answer.txt ../../words-answer-<n>.txt
cp output/len-<n>/words-valid.txt  ../../words-valid-<n>.txt
cp output/len-<n>/words-answer.txt ../../../src/data/answers-<n>.txt
cp output/len-<n>/words-valid.txt  ../../../src/data/valid-<n>.txt
```

Sortido picks its daily words by position in these lists, so changing one
changes its words from then on (same as the 5-letter lists).

## Experiments

`experiments/{YYYY-MM-DD}-{name}/` — one self-contained folder per research
iteration (inputs, script, outputs, README with status). Nothing outside
`experiments/` lives in this folder except the canonical lists.

| run | input | status |
|---|---|---|
| `2026-03-21-c5-subtlex` | SUBTLEX-PT | superseded (canonical 2026-03-21 → 2026-11-26) |
| `2026-05-24-c5-escolex` | ESCOLEX | archived, not promoted |
| `2026-10-16-autostudy` | 10+ corpora, rules only (rev. 2; rev. 1 used an LLM review) | **promoted** 2026-11-26 (current canonical) |

Large inputs (`.xlsx`, `.pdf`) are git-ignored repo-wide; each README says where
to get them.

## Promoting a list

From an experiment folder whose lists share the canonical format (one lowercase
accented word per line, LF):

```
cp output/words-answer.txt output/words-valid.txt ../../               # canonical
cp output/words-answer.txt ../../../src/data/answers.txt                # what the app ships
cp output/words-valid.txt  ../../../src/data/valid.txt
```

Then sanity-check against the app's accent logic:
`npx vitest run corpus/experiments/2026-10-16-autostudy/tests`

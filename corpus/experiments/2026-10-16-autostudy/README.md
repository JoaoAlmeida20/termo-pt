# Word-list experiment (2026-10)

Self-contained experiment for better European-Portuguese (pt-PT) 5-letter lists:
inputs, sources and outputs all live inside this folder; the scripts do
**not** touch `corpus/words-*.txt` or `src/data/*.txt`.

**Status: promoted 2026-11-26** — revision 2's `output/words-*.txt` are the
canonical lists (`corpus/words-*.txt`, `src/data/*.txt`), copied verbatim.

Researched autonomously by agent, then revised. Technical reports (open in a browser):

- `REPORT-2026-11-26.html` — **revision 2 (current)**: plurals accepted, LLM review
  disabled, deterministic verb-form / proper-noun / foreign-loan rules, familiarity ≥ 2.75
- `REPORT-2026-10-17.html` — revision 1 (original agent study; LLM review, no plurals)

## Outputs (`output/`)

| file | what |
|---|---|
| `words-answer.txt` | **recommended answers** (1,795): rules only, familiarity ≥ 2.75, incl. 361 plurals |
| `words-valid.txt` | **recommended valid guesses** (6,972): one spelling per accent-stripped key |
| `variants/auto-strict/` | same rules, familiarity ≥ 3.5 — 1,050 answers |
| `answers-scored.tsv` | answers ranked by EP familiarity, with shape and BR-lean flag |
| `metrics.json`, `eval_br.txt` | evaluation results |
| `blind_ab.json` | revision-1 blind A/B (historical; judged plurals as bad, not re-run) |

Same format as the canonical lists (one word per line, UTF-8, lowercase, accented),
so promoting is a copy (see `corpus/README.md`).

## Other word lengths

The same rules build lists for any length: `WORD_LEN=<n>` in the environment
(default 5) selects it for every per-length script, whose work files are
suffixed `_c<n>`. `LENGTHS="5 6 7" scripts/run_all.sh` picks the lengths
(default 3..8, the ones the game uses; ~4 min). 5 letters writes `output/` as before (and must stay
byte-identical to the canonical lists); other lengths write
`output/len-<n>/words-{answer,valid}.txt` with no strict variant. The
evaluation steps (`eval_br.py`, `40_evaluate.py`) and the gold sets are
5-letter only.

| letters | answers | valid |
|---|---|---|
| 3 | 191 | 480 |
| 4 | 714 | 2,132 |
| 5 | 1,795 | 6,972 |
| 6 | 2,405 | 14,681 |
| 7 | 2,977 | 27,213 |
| 8 | 3,209 | 42,304 |

9 and 10 letters also build (2,726 / 54,033 and 2,061 / 60,849) but were left
out of the game: long words are clumsy to type and recall.

## Pipeline

```
scripts/fetch_sources.sh      download sources into sources/ (git-ignored, ~600 MB)
scripts/run_all.sh            rebuild everything (~1 min per length)
  01_local_corpora.py         inputs/*.xlsx (SUBTLEX-PT + ESCOLEX) -> work/*.tsv
  hunspell_expand.py          unmunch Hunspell pt_PT / pt_BR (with Natura morphology)
  05_wiktionary.py            kaikki.org Wiktionary -> per-word tags
  10_features.py              join all sources -> work/features_c<n>.tsv
  20_select.py                rules -> output/ (5 letters) or output/len-<n>/
  eval_br.py                  BR detector on gold + LanguageTool held-out pairs
  40_evaluate.py              coverage / leakage / collisions -> metrics.json
  (not run) 30_review_merge.py  merge frozen LLM review batches -> eval/llm_review.tsv
  (not run) 50_blind_score.py   revision-1 blind A/B judgement -> blind_ab.json
tests/app_compat.test.ts      lists vs the app's own accent logic (npx vitest run corpus/experiments/2026-10-16-autostudy/tests)
```

`20_select.py` options: `--fam` (default 2.75), `--floor`, `--out DIR`,
`--review eval/llm_review.tsv` (opt-in: re-applies the frozen LLM verdicts; run
`30_review_merge.py` first), `--no-fem` (drop feminine forms from answers),
`--no-preao`.

Requirements: Python 3.11+, `pandas`+`openpyxl` (step 01 only), `spylls==0.1.7`.
Scripts run with `python -P` (downloaded data is treated as untrusted).

## Sources

SUBTLEX-PT (+ its P-PAL column) · ESCOLEX (both in `inputs/`, git-ignored) · LibreOffice/Natura Hunspell pt_PT (AO90)
and VERO pt_BR · Natura full wordlists (AO / pre-AO) · OpenSubtitles 2018 pt vs pt_br
(hermitdave) · Linguateca AC/DC totalpt vs totalbr · CLUL CORLEX · Leipzig
newscrawl pt vs br, web pt · kaikki.org English-Wiktionary Portuguese ·
LanguageTool `dialect_alternations.txt` (evaluation only).

## Evaluation data (`eval/`)

- `gold_br.txt`, `gold_ep.txt`, `gold_neutral.txt` — small hand-made gold sets
LLM artefacts are frozen outputs from revision 1 (prompts were not saved); the
default pipeline doesn't use them.

- `llm_batches/` — 10 × ~407-word LLM review batches (+ 25 cross-batch duplicates
  each for self-consistency) and `out_10.tsv` (4 words reviewed by hand)
- `llm_review.tsv` — merged verdicts (keep/obscure/br/foreign/vulgar/inflected/proper/error + familiarity 1-5)
- `blind/` — blind A/B sample (523 words from 3 lists, unlabelled) and two judges' verdicts

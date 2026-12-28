# Longform Engine (2,000-chapter ready) — pure Muse workflow

Stdlib-only Python engine (`sqlite3` + FTS5) backing `vi-story-creator` without external vector/graph DBs. Writing and critic stay **100% on Muse** (no cross-model `agy`/`codex` review required); quality is enforced by 0-token deterministic gates + machine-readable `critic_report.json`.

## Modules
- `story_db.py`: append-only `events` log + deterministic materialized projections (`entities`, temporal `relations`, character-scoped `knowledge`, `facts`, `open_threads`, `summaries` + FTS5, `motif_log`, `critic_reports`). Includes `migrate_from_world_state_json()` compatible with both English and Vietnamese/Muse schemas.
- `canon_validator.py`: 0-token hard canon checks (exit `0` pass, `3` warn, `2` block): timeline monotonicity, dead character acting, lost/wrong-owner item, unlearned secret leakage, ending/motif cooldowns, overdue open threads. Validates structured `critic_report.json` (forbids empty/rubber-stamp `PASS`).
- `bca.py`: Budgeted Context Assembler (`<= 8,000` tokens across L0 global anchors, L1 last 3 chapters, L2 targeted subgraph, L3 hierarchical macro summaries + FTS5 deep recall) + rollup tracker (`cluster10` / `arc` 50ch / `volume` 250ch).
- `style_metrics.py`: 0-token Vietnamese prose/slop analyzer (`dist2`, `mattr`, `burstiness`, `dialogue_ratio`, repeated 4-grams, cliché hits, composite `slop_score`).

## CLI Quick Reference
```bash
python3 -m longform.cli init story.sqlite3 --title "Ten Sach" --genre xianxia
python3 -m longform.cli migrate-from-json story.sqlite3 theo-doi/world-state.json
python3 -m longform.cli check-canon story.sqlite3 plan.json
python3 -m longform.cli context-pack story.sqlite3 --chapter 31 --chars luc-tram-chu --recall "So Gia Pha"
python3 -m longform.cli style-check chuong-031.md
python3 -m longform.cli critic-save story.sqlite3 critic-031.json --chapter-md chuong-031.md
python3 -m longform.cli emit-events story.sqlite3 --file delta-031.json
python3 -m longform.cli rollups-pending story.sqlite3 --latest-chapter 30
python3 -m longform.cli export-snapshot story.sqlite3 --out theo-doi/world-state.json
```

## Pacing & Critic Discipline (Pure Muse)
- Default **1–2 chapters per turn** (explicit opt-in for larger batches).
- Require complete `init` (style card, character voice cards, 10-chapter cluster outline with ≥2 original divergences from reference tropes, `story.sqlite3`).
- Every chapter must pass `ledger_validator.py` + `canon_validator.py` + `style_metrics.py` + `critic_report.json` (1–5 scores + verbatim `quote` + `fix_hint`).

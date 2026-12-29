# Longform Engine (2,000-chapter ready) — pure Muse workflow

Với sách dài mới dùng SQLite, đọc [quy trình theo trải nghiệm độc giả](READER.md) trong repo trước khi thiết kế, viết hoặc duyệt chương. Dùng profile-set, finalize-chapter và audit-book. Chọn nhịp và tiêu chí theo từng sách.

Stdlib-only Python engine (`sqlite3` + FTS5) backing `vi-story-creator` without external vector/graph DBs. Writing and critic stay **100% on Muse** (no cross-model `agy`/`codex` review required); quality is enforced by 0-token deterministic gates + machine-readable `critic_report.json`.

## Modules
- `story_db.py`: append-only `events` log + deterministic materialized projections (`entities`, temporal `relations`, character-scoped `knowledge`, `facts`, `open_threads`, `summaries` + FTS5, `motif_log`, `critic_reports`). Includes `migrate_from_world_state_json()` compatible with both English and Vietnamese/Muse schemas.
- `canon_validator.py`: 0-token hard canon checks (exit `0` pass, `3` warn, `2` block): timeline monotonicity, dead character acting, lost/wrong-owner item, unlearned secret leakage, ending/motif cooldowns, overdue open threads. Validates structured `critic_report.json` (forbids empty/rubber-stamp `PASS`).
- `bca.py`: Budgeted Context Assembler (`<= 8,000` tokens across L0 global anchors, L1 last 3 chapters, L2 targeted subgraph, L3 hierarchical macro summaries + FTS5 deep recall) + rollup tracker (`cluster10` / `arc` 50ch / `volume` 250ch).
- `style_metrics.py`: 0-token Vietnamese prose/slop analyzer (`dist2`, `mattr`, `burstiness`, `dialogue_ratio`, repeated 4-grams, cliché hits, composite `slop_score`).

## Sảng văn

Giữ nguyên thể loại nền. Bật nhịp sảng văn cho từng truyện bằng `python3 -m longform.cli meta-set story.sqlite3 pacing_profile sang-van`. Đổi giá trị thành `default` để tắt.

- Trong dàn ý, ghi rõ nhân vật bị ép điều gì, quân bài nào đã gieo, nhân vật tự quyết định ra sao và thắng lợi làm thay đổi quyền lợi nào. Luân phiên thắng bằng nghề, mưu, sức mạnh hoặc quan hệ. Cho đối thủ có lý do để chống trả.
- Ví dụ, người học việc bị gạt khỏi kỳ thi vì không đủ tiền mua nguyên liệu. Cậu dùng kỹ thuật đã học để cứu mẻ phôi bị bỏ đi, giao hàng trước hạn và nhận quyền dự thi. Chương sau cậu có quyền chọn đối thủ. Chỉ phát hiện mẻ phôi còn dùng được thì chưa tính là thắng.
- Đưa diễn biến vào `beat_summary`. Đánh dấu `is_payoff: true` trong kế hoạch canon khi định trả nút. Sau khi đọc lại văn bản, ghi giá trị thực vào sự kiện `chapter_pacing` mỗi chương. Khi chấm `payoff_balance`, chỉ ra hành động và kết quả cụ thể, kể cả khi kết chương còn treo.
- Từ chương 3, `check-canon` cảnh báo `SANG_VAN_PAYOFF_DUE` nếu hai chương trước và kế hoạch hiện tại đều chưa trả nút. Thiếu dữ liệu hai chương trước sẽ báo `PACING_HISTORY_GAP` khi chương hiện tại chưa dự kiến trả nút. Đây là nhắc nhở dựa trên nhãn do người viết khai báo, không đo cảm xúc độc giả.

## CLI Quick Reference

Use separate beat and canon files. From chapter 2 onward, pass the previous markdown to include its last 1,200 characters. The beat file must contain the current chapter number and a non-empty `beat_summary`. Strict critic saves require non-empty markdown matching the report number for standard `chuong-NNN.md` filenames.

```bash
python3 -m longform.cli init story.sqlite3 --title "Ten Sach" --genre xianxia
python3 -m longform.cli migrate-from-json story.sqlite3 theo-doi/world-state.json
python3 -m longform.cli check-arc dan-y/dan-y-arc-1.md
python3 -m longform.cli check-beat story.sqlite3 beat-031.json
python3 -m longform.cli check-canon story.sqlite3 canon-031.json
python3 -m longform.cli meta-set story.sqlite3 glossary_lock "Cảnh giới A->B; Nhân vật A=ông ta; Lão B=lão; Nhân vật chính=hắn"
python3 -m longform.cli context-pack story.sqlite3 --chapter 31 --previous-md chuong-030.md --beat-json beat-031.json --chars luc-tram-chu --recall "So Gia Pha"
python3 -m longform.cli style-check chuong-031.md --ancient --strict
python3 -m longform.cli check-boundaries chuong/
python3 -m longform.cli check-timeline evidence-timeline.json --chapter-md chuong-005.md
python3 -m longform.cli check-critique critique.json --genre horror --draft nhap/chuong-005.md --edited chuong/chuong-005.md
python3 -m longform.cli ab-prepare ab-out nhap/chuong-005.md chuong/chuong-005.md --genre horror
python3 -m longform.cli ab-resolve ab-out vote1.json vote2.json --author writer-session
python3 -m longform.cli cross-repeats chuong/
python3 -m longform.cli habit-report chuong/
python3 -m longform.cli critic-save story.sqlite3 critic-031.json --chapter-md chuong-031.md --strict-craft --require-logic-audit
python3 -m longform.cli pacing-report story.sqlite3
python3 -m longform.cli emit-events story.sqlite3 --file delta-031.json
python3 -m longform.cli rollups-pending story.sqlite3 --latest-chapter 30
python3 -m longform.cli export-snapshot story.sqlite3 --out theo-doi/world-state.json
```

## Story-Craft, Pacing & Critic Contract (Pure Muse)
- **70/30 Genre Rule**: max ~30% `ledger` / bookkeeping scenes; >=70% cultivation, alchemy, mystery, combat, survival, exploration, or high-stakes social play.
- **Anti-monotony gate**: emit `chapter_pacing` (`conflict_type`, `is_payoff`, `uses_golden_finger`) every chapter. `check-canon` blocks **`LEDGER_MONOTONY`** (`>=2` consecutive `ledger` chapters before another `ledger`), warns on `>=3` consecutive same non-ledger conflict, warns **`MISSING_CLUSTER_PAYOFF`** if 0 payoffs per 10 chapters, and warns **`FROZEN_GOLDEN_FINGER`** if golden finger goes unused for 10 chapters.
- **6-field Arc Outline (`check-arc`)**: every `dan-y-arc-*.md` (>=80 words) must specify `Mục tiêu`, `Phản diện`, `Bàn tay vàng`, `Cảnh giới`, `Bản đồ`, and `Payoff` / `Cao trào`.
- **Ancient & quality checks (`style-check --ancient --strict`)**: flags modern narration pronouns (`anh`/`cô ấy`...), anachronisms (`dầu máy`, `ô tô`, `xi măng`...), office register (`kế hoạch`, `phân công`, `thông tin`...), **4th-wall/edit leaks (`META_TEXT`: `ch.25`, `như đã kể`, `chương 4` outside title)**, **adjacent stutters (`STUTTER_TYPO`: `lá lá`, `linh linh`, `ấu ấu`)**, mid-sentence caps (`MID_SENTENCE_CAP`: `, Nàng`), **raw JSON day labels (`RAW_DAY_LABEL`: `Sáng ngày sáu`, `Đêm ngày mười ba` — use natural phrasing like *sáng hôm sau*, *hai ngày sau*)**, **editorial checklist leaks (`CHECKLIST_LEAK`)**, **intra-chapter backward/repeated timeline jumps (`TIMELINE_JUMP_BACK`)**, and **intra-chapter duplicate/stitched paragraph beats (`DUPLICATE_PARAGRAPH_BEAT`)**. `--strict` exits `2` on `META_TEXT`, `ANACHRONISM`, `STUTTER_TYPO`, `TIMELINE_JUMP_BACK`, and `DUPLICATE_PARAGRAPH_BEAT`.
- **Pure-Muse Anti-Regression & Deterministic Logic Gates**:
  - **`check-timeline` (`evidence_timeline.py`)**: deterministic timestamp/artifact graph blocking `VIEWED_BEFORE_CREATED`, `USED_AFTER_EXPIRY`, `CITED_BEFORE_KNOWING`, and `INVALID_WINDOW` (accepts numeric minutes or `HH:MM` / `D<n> HH:MM`).
  - **`check-critique` (`genre_guard.py`)**: caps critique bloat (`max_items=5`, `max_words=1500`), enforces `GENRE_GUARDRAILS` (blocks comedy→ledger/contract drift, horror→post-hook verification drift, romance→investigation takeover, mystery→narration patching), and locks `protected_beats` verbatim across draft→edit.
  - **`ab-prepare` / `ab-resolve` (`ab_gate.py`)**: sealed **AB/BA order-consistent pairwise blind gate** — accepts an edited draft or alternative beat **only** when it beats Option A under BOTH swapped display orders; ties/position-bias roll back automatically (`INCONSISTENT_ROLLBACK`).
  - **Pre-lock opening gate (`production.preflight_opening`)**: runs strict V3 style checks on `nhap/chuong-001.md` before `freeze()` locks Ch.1 byte-for-byte.
- **Cross-chapter boundary echo gate (`check-boundaries`)**: exits `2` when the closing sentence(s) of ch.N are echoed verbatim or near-verbatim (`>= 0.70` bigram overlap) at the start of ch.N+1.
- **Canon math & countdown checks (`check-canon` + L2)**: supports optional `planned_spend: [{char_id, amount, note}]` (blocks **`INSUFFICIENT_BALANCE`** exit `2` when `balance < sum(amount) per character`) and checks open `pending_commitments.due_day` against `story_day` (warns **`COMMITMENT_OVERDUE_DAY`**). `context-pack` L2 prints **`Current Story Day`** and exact **`due in Xd` / `OVERDUE`** countdowns.
- **Habit ticks (`habit-report`)**: catches overused props/catchphrases across chapters (e.g., `gõ nhịp`, `cười hiền`, `tiền trao cháo múc`, `nửa chiếc bánh`, and balance checkoff tics like `ghi nhớ rồi gạt đi`, `không đếm lại`).
- **Static Canon & Pronoun Lock (`--glossary-lock` / `meta-set`)**: injected into `context-pack` L0 (realm hierarchy, power/mark rules, and per-character third-person pronouns like `Nhân vật A=ông ta`, `Lão B=lão`, `NVC=hắn`). Keep examples genre-neutral to avoid cross-story bleed. Also supports `voice_card.pronoun`. L0 also enforces single-pass chronology, fragmentary subtext in echoed/overheard voices, fresh chapter openings, and canon math checks before bids/purchases.
- **Dynamic Commitments & Sliding-Window Avoid Repeating (`commitment_add`/`commitment_done`, `avoid_repeat_add`)**: surfaced in `context-pack` L2 so deferred payments/promises aren't dropped and recent props/catchphrases/scene types are banned for the next 3–5 chapters.
- **NPC `last_seen_day`, Stashed Items & Recent Hooks (L2)**: `entities.last_seen_day` tracks the latest `story_day` per entity so `context-pack` shows `last_seen=ch.X (Yd ago)` (preventing *"sáng hôm sau"* errors after multi-day gaps). L2 also surfaces **`Tracked Active Items`** (active props with non-empty `location`) and **`Unresolved Recent Hooks`** (open threads from the last 2 chapters) — plus a **`[MYSTERY CAP]`** notice when unhinted open threads exceed 6 — so stashed items and fresh cliffhangers (especially Ch.N→Ch.N+1) are addressed or explicitly deferred instead of silently dropped.
- **5-item Action Continuity Check (combat / chase / survival scenes)**: verify (1) **prop handoff** (who holds each weapon/item vs on the ground), (2) **spatial direction** (entry vs exit / dead-end consistency), (3) **no duplicate beats / future leakage** when stitching drafts, (4) **body-part state** (left vs right hand/wound consistency across scenes), and (5) **object state & spatial scale** (full vs empty, intact vs broken, depth/distance proportions matching elapsed movement).
- **Social & Transaction Logic Check**: in auctions/markets/unexpected encounters, verify (1) any NPC appearing outside their usual setting has an independent reason to be there, and (2) prices only rise under real competing bids (nobody outbids themselves after winning).
- **Natural Time & Scene-Type Paragraph Rhythm**: express time naturally (*sáng hôm sau*, *hai ngày sau*) rather than exposing raw `story_day` counters; keep punchy 1-line paragraphs for `action/tension` bursts, while grouping 2–3 sentences per paragraph during `dialogue/daily/investigation` scenes.
- **Pre-draft Scene Beat Gate (`check-beat`)**: requires `beat_audit` (`npc_interests`, `setup_payoff`, `canon_compliance`, `epistemic_source`) BEFORE writing prose — catches NPC handouts, knowledge leaks, and teleporting before wasting draft tokens.
- **Economy Scale (`--economy-scale`)**: anchored directly inside `context-pack` L0 (e.g. *đồng/bạc* for mundane meals vs *linh thạch* for cultivation trade). Positive L0 rule: *state only the price paid/received in a transaction; leave running totals to SQLite unless the character faces a shortage.* Emit `item_state: lost` when dropped and `item_transfer` when sold.
- **Strict 6-score + 7-point Adversarial Reader Critic (`--strict-craft --require-logic-audit`)**: scores `pacing, prose, continuity, voice, hook, payoff_balance` + mandatory `logic_audit` (`villain_iq`, `npc_handouts`, `scene_physics`, `system_rules`, `economy_sanity`, `knowledge_pacing`, `motif_freshness`), each `{ok: bool, note: str}`. Any `ok: false` blocks `pass: true`. When `--chapter-md` is passed, **every `issues[].quote` must match verbatim in the chapter file** (whitespace-normalized), and `--strict-craft` blocks `pass: true` if any `STRICT_BLOCK_FLAGS` remain.
- Default **1–2 chapters per turn** (explicit opt-in for larger batches).

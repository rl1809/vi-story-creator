"""Budgeted Context Assembler (BCA) & 4-tier hierarchical summary helper.

Keeps per-chapter writer context bounded to <= 8,000 tokens regardless of whether
it is Chapter 10 or Chapter 1,999, pulling only relevant entities, temporal relations,
character-scoped beliefs (`knowledge`), due `open_threads`, and FTS5 deep recall.
"""
from __future__ import annotations

import json
import sqlite3

from . import craft
from .story_db import search_summaries, uses_sang_van

CHARS_PER_TOKEN_EST = 3.2  # conservative Vietnamese estimate


def est_tokens(text: str) -> int:
    return round(len(text or "") / CHARS_PER_TOKEN_EST)


def _trim_to_budget(text: str, max_tokens: int) -> str:
    max_chars = int(max_tokens * CHARS_PER_TOKEN_EST)
    if len(text) <= max_chars:
        return text
    marker = "\n… [truncated to budget]"
    return text[:max(0, max_chars - len(marker))].rstrip() + marker[:max_chars]


def _summary_line(row: sqlite3.Row) -> str:
    span = f"ch.{row['range_start']}" if row["range_start"] == row["range_end"] else f"ch.{row['range_start']}–{row['range_end']}"
    title = f" — {row['title']}" if row["title"] else ""
    return f"- [{row['level']} {span}{title}]: {row['text'].strip()}"


def assemble_context_pack(
    db: sqlite3.Connection,
    *,
    chapter: int,
    active_chars: list[str] | None = None,
    active_items: list[str] | None = None,
    active_locations: list[str] | None = None,
    beat_summary: str = "",
    prev_tail: str = "",
    beat: dict | None = None,
    global_anchors: str = "",
    recall_query: str = "",
    max_tokens: int = 8000,
    ending_cooldown_ch: int = 3,
    motif_cooldown_ch: int = 30,
) -> dict:
    """Assemble a strictly token-budgeted Markdown context pack for Chapter `chapter`."""
    ch = int(chapter)
    chars = list(dict.fromkeys(active_chars or []))
    items = list(dict.fromkeys(active_items or []))

    # L0: Global Anchors (~1k tok cap)
    econ_row = db.execute("SELECT value FROM meta WHERE key='economy_scale'").fetchone()
    gloss_row = db.execute("SELECT value FROM meta WHERE key='glossary_lock'").fetchone()
    l0_lines = [f"## L0 · Global Anchors (ch.{ch})", global_anchors.strip() or "(use book style card & world rules)"]
    spec = craft.profile(db)
    l0_lines.extend(craft.guide(db, ch))
    if uses_sang_van(db):
        l0_lines.append("- Sảng văn: Gieo sức ép cụ thể, để nhân vật tự xoay chuyển bằng lợi thế đã gieo. "
                        "Trong mỗi 3 chương nên có một thắng lợi nhìn thấy được. Cho thấy ai mất gì, "
                        "ai đổi thái độ và quyền lựa chọn mới của nhân vật. Đổi kiểu thắng, tránh lặp cảnh vả mặt.")
    if econ_row and econ_row["value"].strip():
        l0_lines.append(f"- Economy Scale: {econ_row['value']}")
    if gloss_row and gloss_row["value"].strip():
        l0_lines.append(f"- Glossary & Pronoun Lock: {gloss_row['value']}")
    l0_lines.append("- Style Rule: State only the price paid/received in a transaction; leave running totals to SQLite unless the character faces a shortage. Use natural time phrases (not raw day counters like 'Sáng ngày sáu'). Keep 1-line beats for action/tension; group 2-3 sentences per paragraph in dialogue/daily/investigation.")
    l0_lines.append("- Stitch & Chronology Rule: Write each chapter strictly forward in one pass — never jump back to morning/noon after afternoon/evening unless explicitly framed as a flashback, never repeat a purchase/wound-dressing/meal/announcement beat twice, and open without echoing the previous chapter's final line verbatim.")
    if not spec:
        l0_lines.append("- Subtext & Canon Math Rule: Keep echoed/overheard/past voices fragmentary and sensory (never let them read out full names, places, motives, and culprits as exposition). Before any bid/purchase, check `bal` in L2; compute realm-tier gaps and countdown days/locations strictly from L2.")
    l0 = _trim_to_budget("\n".join(l0_lines), int(max_tokens * 0.14))

    # L1: Immediate History (last 3 chapters + tail of ch. N-1, ~3k tok cap)
    recent_rows = db.execute(
        """SELECT level, range_start, range_end, title, text FROM summaries
           WHERE level='chapter' AND range_end < ? AND range_end >= ?
           ORDER BY range_start""",
        (ch, max(1, ch - 3)),
    ).fetchall()
    l1_parts = ["## L1 · Immediate History"]
    if prev_tail.strip():
        l1_parts.append(f"\n### Tail of ch.{ch - 1}\n{prev_tail.strip()}")
    if beat_summary.strip():
        l1_parts.append(f"\n### Current Beat (ch.{ch})\n{beat_summary.strip()}")
    if beat and spec:
        l1_parts.append("response là hành động của phía tạo sức ép hoặc thay đổi của hoàn cảnh, tránh kể lại choice.")
        l1_parts.append("Dự kiến: " + json.dumps({k: beat[k] for k in craft.CRAFT_KEYS if k in beat}, ensure_ascii=False))
    l1_parts.extend(_summary_line(r) for r in recent_rows)
    l1 = _trim_to_budget("\n".join(l1_parts), int(max_tokens * 0.36))

    # L2: Targeted Subgraph (active chars, items, temporal relations, character knowledge, due threads, cooldowns)
    l2_parts = ["## L2 · Active World State (Targeted Subgraph)"]
    max_day_row = db.execute("SELECT MAX(story_day) FROM events WHERE chapter < ? AND story_day IS NOT NULL", (ch,)).fetchone()
    cur_day = max_day_row[0] if max_day_row else None
    if cur_day is not None:
        day_s = int(cur_day) if cur_day == int(cur_day) else round(cur_day, 1)
        l2_parts.append(f"- Current Story Day (end of ch.{ch - 1}): day {day_s}")
    ent_cols = {r[1] for r in db.execute("PRAGMA table_info(entities)").fetchall()}
    has_lsd = "last_seen_day" in ent_cols
    if chars:
        ph = ",".join("?" for _ in chars)
        sel_cols = "id, name, status, realm, location, balance, voice_card_json, last_seen_ch" + (", last_seen_day" if has_lsd else "")
        c_rows = db.execute(
            f"SELECT {sel_cols} FROM entities WHERE id IN ({ph})",
            chars,
        ).fetchall()
        if c_rows:
            l2_parts.append("### Active Characters")
            for r in c_rows:
                vc = json.loads(r["voice_card_json"] or "{}")
                extras = []
                if vc.get("pronoun"):
                    extras.append(f"pronoun={vc['pronoun']}")
                if has_lsd and cur_day is not None and r["last_seen_day"] is not None:
                    gap = cur_day - r["last_seen_day"]
                    gap_s = f"{int(gap) if gap == int(gap) else round(gap, 1)}d ago" if gap >= 0 else "future"
                    extras.append(f"last_seen=ch.{r['last_seen_ch']} ({gap_s})")
                if vc.get("style"):
                    extras.append(f"voice: {vc['style']}")
                vnote = (" | " + " | ".join(extras)) if extras else ""
                l2_parts.append(
                    f"- {r['name']} (`{r['id']}`): status={r['status']}, realm={r['realm'] or '?'}, loc={r['location'] or '?'}, bal={r['balance']}{vnote}"
                )
        rel_rows = db.execute(
            f"""SELECT src_id, dst_id, rel_type, weight, valid_from_ch, note FROM relations
                WHERE valid_to_ch IS NULL AND (src_id IN ({ph}) OR dst_id IN ({ph}))
                LIMIT 25""",
            (*chars, *chars),
        ).fetchall()
        if rel_rows:
            l2_parts.append("### Active Relations")
            for r in rel_rows:
                note = f" — {r['note']}" if r["note"] else ""
                l2_parts.append(f"- `{r['src_id']}` —[{r['rel_type']} w={r['weight']}]→ `{r['dst_id']}` (from ch.{r['valid_from_ch']}){note}")
        kn_rows = db.execute(
            f"""SELECT k.char_id, k.fact_id, k.certainty, f.text FROM knowledge k
                JOIN facts f ON f.fact_id = k.fact_id
                WHERE k.char_id IN ({ph}) AND k.learned_ch < ?
                ORDER BY k.learned_ch DESC LIMIT 20""",
            (*chars, ch),
        ).fetchall()
        if kn_rows:
            l2_parts.append("### Known Facts (DO NOT leak unlearned secrets)")
            for r in kn_rows:
                l2_parts.append(f"- `{r['char_id']}` knows `{r['fact_id']}` ({r['certainty']}): {r['text']}")

    if items:
        ph = ",".join("?" for _ in items)
        i_rows = db.execute(
            f"SELECT id, name, status, owner_id, location FROM entities WHERE id IN ({ph})",
            items,
        ).fetchall()
        if i_rows:
            l2_parts.append("### Active Items")
            for r in i_rows:
                l2_parts.append(f"- {r['name']} (`{r['id']}`): status={r['status']}, owner=`{r['owner_id']}`, loc={r['location'] or '?'}")

    # Remind writer about active stashed/important items & recently opened hooks so nothing drops between chapters
    stashed_rows = db.execute(
        """SELECT id, name, owner_id, location FROM entities
           WHERE kind='item' AND status='active' AND location != ''
           ORDER BY last_seen_ch DESC LIMIT 8""",
    ).fetchall()
    if stashed_rows:
        l2_parts.append("### Tracked Active Items (Don't Forget Stashed Props)")
        for r in stashed_rows:
            l2_parts.append(f"- `{r['id']}` ({r['name']}) @ {r['location']} [owner=`{r['owner_id']}`]")

    recent_hooks = db.execute(
        """SELECT thread_id, title, introduced_ch FROM open_threads
           WHERE status='open' AND introduced_ch < ? AND introduced_ch >= ?
           ORDER BY introduced_ch DESC LIMIT 6""",
        (ch, max(1, ch - 2)),
    ).fetchall()
    open_cnt = db.execute("SELECT count(*) FROM open_threads WHERE status='open'").fetchone()[0]
    if recent_hooks or open_cnt > 6:
        l2_parts.append("### Unresolved Recent Hooks (Address or Explicitly Defer)")
        if open_cnt > 6:
            l2_parts.append(f"- [MYSTERY CAP] {open_cnt} unhinted open threads — hint/resolve existing hooks before adding new major mysteries.")
        for r in recent_hooks:
            l2_parts.append(f"- `{r['thread_id']}` (from ch.{r['introduced_ch']}): {r['title']}")

    due_rows = db.execute(
        """SELECT thread_id, title, tier, introduced_ch, due_ch_max FROM open_threads
           WHERE status IN ('open','hinted') AND (due_ch_max IS NULL OR due_ch_max <= ?)
           ORDER BY COALESCE(due_ch_max, 999999), introduced_ch LIMIT 12""",
        (ch + 10,),
    ).fetchall()
    if due_rows:
        l2_parts.append("### Open Threads (Due / Near-Due)")
        for r in due_rows:
            due_s = f"due<=ch.{r['due_ch_max']}" if r["due_ch_max"] is not None else "open"
            l2_parts.append(f"- `{r['thread_id']}` [{r['tier']}, {due_s}]: {r['title']} (ch.{r['introduced_ch']})")

    recent_ends = [
        r["tag"] for r in db.execute(
            "SELECT DISTINCT tag FROM motif_log WHERE kind='ending' AND chapter < ? AND chapter >= ?",
            (ch, max(1, ch - ending_cooldown_ch)),
        )
    ]
    recent_motifs = [
        r["tag"] for r in db.execute(
            "SELECT DISTINCT tag FROM motif_log WHERE kind='motif' AND chapter < ? AND chapter >= ?",
            (ch, max(1, ch - motif_cooldown_ch)),
        )
    ]
    if recent_ends or recent_motifs:
        l2_parts.append("### Cooldowns (Avoid Repeating)")
        if recent_ends:
            l2_parts.append(f"- Endings banned (last {ending_cooldown_ch}ch): {', '.join(recent_ends)}")
        if recent_motifs:
            l2_parts.append(f"- Motifs on cooldown (last {motif_cooldown_ch}ch): {', '.join(recent_motifs)}")

    has_cmt = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pending_commitments'").fetchone()
    if has_cmt:
        cmts = db.execute(
            """SELECT commitment_id, text, due_ch, due_day, amount_note FROM pending_commitments
               WHERE status='open' ORDER BY COALESCE(due_ch, 999999), COALESCE(due_day, 999999), introduced_ch LIMIT 10""",
        ).fetchall()
        if cmts:
            l2_parts.append("### Pending Commitments (Promises / Deferred Payments / Appointments)")
            for r in cmts:
                parts = []
                if r["due_ch"] is not None:
                    parts.append(f"due ch.{r['due_ch']}")
                if r["due_day"] is not None:
                    if cur_day is not None:
                        rem = r["due_day"] - cur_day
                        rem_s = int(rem) if rem == int(rem) else round(rem, 1)
                        parts.append(f"OVERDUE by {-rem_s}d" if rem < 0 else f"due in {rem_s}d")
                    else:
                        parts.append(f"due day {r['due_day']}")
                due = ", ".join(parts) if parts else "open"
                amt = f" [{r['amount_note']}]" if r["amount_note"] else ""
                l2_parts.append(f"- `{r['commitment_id']}` ({due}){amt}: {r['text']}")

    has_ar = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='avoid_repeating'").fetchone()
    if has_ar:
        ars = db.execute(
            """SELECT kind, phrase, expires_ch FROM avoid_repeating
               WHERE chapter < ? AND expires_ch >= ? ORDER BY chapter DESC LIMIT 15""",
            (ch, ch),
        ).fetchall()
        if ars:
            items_s = ", ".join(f"{r['phrase']} ({r['kind']}, until ch.{r['expires_ch']})" for r in ars)
            l2_parts.append(f"### Sliding-Window Avoid Repeating\n- {items_s}")

    has_pacing = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='chapter_pacing'").fetchone()
    if has_pacing:
        p_rows = db.execute(
            "SELECT chapter, conflict_type, is_payoff, uses_golden_finger FROM chapter_pacing WHERE chapter < ? ORDER BY chapter DESC LIMIT 10",
            (ch,),
        ).fetchall()
        if p_rows:
            last5 = ", ".join(f"ch.{r['chapter']}:{r['conflict_type']}" for r in reversed(p_rows[:5]))
            last_pay = next((r["chapter"] for r in p_rows if r["is_payoff"]), None)
            last_gf = next((r["chapter"] for r in p_rows if r["uses_golden_finger"]), None)
            l2_parts.append("### Pacing Heartbeat")
            l2_parts.append(f"- Recent conflicts: {last5}")
            if not spec or spec.get("golden_finger"):
                l2_parts.append(
                    f"- Last payoff: {'ch.' + str(last_pay) if last_pay else 'NONE in last 10ch!'} | "
                    f"Last golden finger: {'ch.' + str(last_gf) if last_gf else 'NONE in last 10ch!'}"
                )
            else:
                l2_parts.append(f"- Last payoff: {last_pay or '—'}")
    l2 = _trim_to_budget("\n".join(l2_parts), int(max_tokens * 0.30))

    # L3: Hierarchical Arc/Cluster/Volume Summaries + FTS5 Deep Recall (~1.6k tok cap)
    l3_parts = ["## L3 · Macro Arc & Deep Recall"]
    for lvl in ("volume", "arc", "cluster10"):
        row = db.execute(
            """SELECT level, range_start, range_end, title, text FROM summaries
               WHERE level=? AND range_end < ?
               ORDER BY range_end DESC LIMIT 1""",
            (lvl, ch),
        ).fetchone()
        if row:
            l3_parts.append(_summary_line(row))
    if recall_query.strip():
        hits = search_summaries(db, recall_query, limit=4)
        if hits:
            l3_parts.append("### Deep Recall (FTS5)")
            for h in hits:
                l3_parts.append(f"- [{h['level']} ch.{h['range_start']}–{h['range_end']}]: {h['text'][:240]}")
    l3 = _trim_to_budget("\n".join(l3_parts), int(max_tokens * 0.20))

    markdown = "\n\n".join(part for part in (l0, l1, l2, l3) if part.strip())
    tokens = est_tokens(markdown)
    if tokens > max_tokens:
        markdown = _trim_to_budget(markdown, max_tokens)
        tokens = est_tokens(markdown)

    return {
        "chapter": ch,
        "markdown": markdown,
        "estimated_tokens": tokens,
        "max_tokens": int(max_tokens),
        "sections": {
            "l0_tokens": est_tokens(l0),
            "l1_tokens": est_tokens(l1),
            "l2_tokens": est_tokens(l2),
            "l3_tokens": est_tokens(l3),
        },
        "active_locations": list(active_locations or []),
    }


def pending_rollup_ranges(db: sqlite3.Connection, *, latest_chapter: int) -> list[dict]:
    """Return missing `cluster10` (10ch), `arc` (50ch), or `volume` (250ch) rollup ranges."""
    rollups = []
    for level, size in (("cluster10", 10), ("arc", 50), ("volume", 250)):
        full_blocks = int(latest_chapter) // size
        for b in range(full_blocks):
            start = b * size + 1
            end = (b + 1) * size
            exists = db.execute(
                "SELECT 1 FROM summaries WHERE level=? AND range_start=? AND range_end=?",
                (level, start, end),
            ).fetchone()
            if not exists:
                rollups.append({"level": level, "range_start": start, "range_end": end})
    return rollups

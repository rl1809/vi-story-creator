"""0-token deterministic canon & continuity validator for 2,000-chapter novels.

Exit codes / severities:
- `block` (exit 2): hard contradiction (dead char acts, missing item used, timeline regression,
  unlearned secret referenced, ending/motif cooldown violation when strict).
- `warn` (exit 3): overdue open threads, balance below zero without deficit flag, missing summary.
"""
from __future__ import annotations

import json
import re
import sqlite3
from decimal import Decimal

from .story_db import uses_sang_van
from . import craft

DEFAULT_ENDING_COOLDOWN_CH = 3
DEFAULT_MOTIF_COOLDOWN_CH = 30
MAX_OVERDUE_THREADS_WARN = 3
MAX_LEDGER_STREAK = 2

VALID_CONFLICT_TYPES = (
    "ledger",
    "cultivation",
    "alchemy",
    "combat",
    "mystery",
    "social",
    "survival",
    "exploration",
    "relationship", "internal", "ethical", "professional", "family", "political", "discovery", "environment",
)
REQUIRED_CRAFT_SCORES = ("pacing", "prose", "continuity", "voice", "hook", "payoff_balance")

LOGIC_AUDIT_KEYS = (
    "villain_iq",
    "npc_handouts",
    "scene_physics",
    "system_rules",
    "economy_sanity",
    "knowledge_pacing",
    "motif_freshness",
)

BEAT_AUDIT_KEYS = (
    "npc_interests",
    "setup_payoff",
    "canon_compliance",
    "epistemic_source",
)

ARC_OUTLINE_SECTIONS = (
    ("goal", r"mục tiêu|muc tieu", "Mục tiêu chính của Arc"),
    ("antagonist", r"phản diện|phan dien|đối thủ|đối lực|trở lực|xung đột", "Đối lực"),
    ("golden_finger", r"bàn tay vàng|ban tay vang|cơ chế cốt lõi|kim thủ chỉ|lời hứa độc giả|động lực truyện", "Lời hứa độc giả"),
    ("realm", r"cảnh giới|canh gioi|đột phá|dot pha|thực lực|chuyển biến|bước ngoặt", "Chuyển biến"),
    ("map", r"bản đồ|ban do|không gian|khong gian|địa bàn", "Bản đồ / không gian mở rộng"),
    ("payoff", r"payoff|cao trào|cao trao|kết arc|ket arc|phần thưởng", "Cao trào & payoff cuối Arc"),
)

RUBBER_STAMP_RE = re.compile(
    r"(?:chấp nhận được|giữ được vì|giữ nguyên|không cần sửa|tạm chấp nhận)",
    re.IGNORECASE | re.UNICODE,
)


def _has_table(db: sqlite3.Connection, table: str) -> bool:
    row = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()
    return bool(row)


def validate_chapter_plan(
    db: sqlite3.Connection,
    *,
    chapter: int,
    story_day: float | None = None,
    active_chars: list[str] | None = None,
    used_items: list[dict] | None = None,
    referenced_secrets: list[dict] | None = None,
    motif_tags: list[str] | None = None,
    ending_tag: str = "",
    opening_new_major_thread: bool = False,
    is_flashback: bool = False,
    conflict_type: str = "",
    is_payoff: bool = False,
    uses_golden_finger: bool = False,
    planned_spend: list[dict] | None = None,
    max_ledger_streak: int = MAX_LEDGER_STREAK,
    ending_cooldown_ch: int = DEFAULT_ENDING_COOLDOWN_CH,
    motif_cooldown_ch: int = DEFAULT_MOTIF_COOLDOWN_CH,
    max_overdue_threads: int = MAX_OVERDUE_THREADS_WARN,
) -> dict:
    """Check a chapter plan/delta against materialized projections up to `chapter - 1`.

    `used_items`: list of `{"item_id": "...", "actor_id": "..."}` (actor optional).
    `referenced_secrets`: list of `{"char_id": "...", "fact_id": "..."}`.
    """
    issues: list[dict] = []

    def add(severity: str, code: str, message: str, **extra) -> None:
        issues.append({"severity": severity, "code": code, "message": message, **extra})

    # 1. Timeline monotonicity (skip for explicit flashbacks)
    if story_day is not None and not is_flashback:
        row = db.execute(
            "SELECT MAX(story_day) FROM events WHERE chapter < ? AND story_day IS NOT NULL",
            (int(chapter),),
        ).fetchone()
        prev_day = row[0] if row else None
        if prev_day is not None and float(story_day) < float(prev_day):
            add(
                "block", "TIMELINE_REGRESSION",
                f"story_day {story_day} < previous max day {prev_day} (set is_flashback=True if intentional)",
                prev_day=prev_day, story_day=story_day,
            )

    # 2. Dead/missing characters cannot act outside flashbacks
    if not is_flashback:
        for cid in active_chars or []:
            row = db.execute("SELECT name, status FROM entities WHERE id=? AND kind='character'", (cid,)).fetchone()
            if row and row["status"] in ("dead", "deceased", "erased"):
                add(
                    "block", "DEAD_CHAR_ACTS",
                    f"Character '{row['name']}' ({cid}) has status='{row['status']}' and cannot act in ch.{chapter}",
                    char_id=cid, status=row["status"],
                )

    # 3. Item existence, state, and ownership
    for entry in used_items or []:
        iid = str(entry.get("item_id") or "")
        actor = str(entry.get("actor_id") or "")
        row = db.execute("SELECT name, status, owner_id FROM entities WHERE id=? AND kind='item'", (iid,)).fetchone()
        if not row:
            add("block", "UNKNOWN_ITEM", f"Item '{iid}' is not registered in world state", item_id=iid)
            continue
        if row["status"] in ("destroyed", "lost", "consumed", "sold"):
            add(
                "block", "UNAVAILABLE_ITEM",
                f"Item '{row['name']}' ({iid}) is '{row['status']}' and cannot be used in ch.{chapter}",
                item_id=iid, status=row["status"],
            )
        if actor and row["owner_id"] and row["owner_id"] != actor:
            add(
                "block", "ITEM_OWNER_MISMATCH",
                f"Item '{row['name']}' ({iid}) belongs to '{row['owner_id']}', not '{actor}'",
                item_id=iid, owner_id=row["owner_id"], actor_id=actor,
            )

    # 4. Knowledge / Anti-omniscience check (NarraWorld-style belief tracking)
    for ref in referenced_secrets or []:
        cid = str(ref.get("char_id") or "")
        fid = str(ref.get("fact_id") or "")
        row = db.execute(
            "SELECT learned_ch, certainty FROM knowledge WHERE char_id=? AND fact_id=?",
            (cid, fid),
        ).fetchone()
        if not row or int(row["learned_ch"]) > int(chapter):
            add(
                "block", "SECRET_NOT_LEARNED",
                f"Character '{cid}' references secret '{fid}' before learning it",
                char_id=cid, fact_id=fid,
            )

    # 5. Ending & motif cooldown checks (anti-fatigue across 2,000 chapters)
    if ending_tag:
        recent_end = db.execute(
            "SELECT chapter FROM motif_log WHERE kind='ending' AND tag=? AND chapter < ? AND chapter >= ? ORDER BY chapter DESC LIMIT 1",
            (ending_tag, int(chapter), int(chapter) - int(ending_cooldown_ch)),
        ).fetchone()
        if recent_end:
            add(
                "block", "ENDING_COOLDOWN",
                f"Ending type '{ending_tag}' was already used in ch.{recent_end['chapter']} (cooldown {ending_cooldown_ch}ch)",
                ending_tag=ending_tag, last_ch=recent_end["chapter"],
            )

    for mtag in motif_tags or []:
        recent_m = db.execute(
            "SELECT chapter FROM motif_log WHERE kind='motif' AND tag=? AND chapter < ? AND chapter >= ? ORDER BY chapter DESC LIMIT 1",
            (mtag, int(chapter), int(chapter) - int(motif_cooldown_ch)),
        ).fetchone()
        if recent_m:
            add(
                "warn", "MOTIF_COOLDOWN",
                f"Motif '{mtag}' was used in ch.{recent_m['chapter']} (cooldown {motif_cooldown_ch}ch)",
                motif_tag=mtag, last_ch=recent_m["chapter"],
            )

    # 6. Overdue open threads (Chekhov's gun protection)
    overdue = db.execute(
        """SELECT thread_id, title, due_ch_max FROM open_threads
           WHERE status IN ('open','hinted') AND due_ch_max IS NOT NULL AND due_ch_max <= ?
           ORDER BY due_ch_max""",
        (int(chapter),),
    ).fetchall()
    if len(overdue) > max_overdue_threads and opening_new_major_thread:
        add(
            "block", "TOO_MANY_OVERDUE_THREADS",
            f"{len(overdue)} overdue open threads (> {max_overdue_threads}); pay off existing threads before opening a new major one",
            overdue_ids=[r["thread_id"] for r in overdue],
        )
    elif overdue:
        add(
            "warn", "THREADS_DUE",
            f"{len(overdue)} open thread(s) due by ch.{chapter}",
            overdue_ids=[r["thread_id"] for r in overdue],
        )

    # 7. Story-craft pacing: conflict diversity, payoff cadence, golden-finger activity
    ctype = str(conflict_type or "").strip().lower()
    if ctype and ctype not in VALID_CONFLICT_TYPES:
        add("warn", "UNKNOWN_CONFLICT_TYPE", f"conflict_type '{ctype}' not in {VALID_CONFLICT_TYPES}")
    if _has_table(db, "chapter_pacing"):
        recent_p = db.execute(
            "SELECT chapter, conflict_type, is_payoff, uses_golden_finger FROM chapter_pacing WHERE chapter < ? ORDER BY chapter DESC LIMIT 9",
            (int(chapter),),
        ).fetchall()
        if uses_sang_van(db) and int(chapter) >= 3 and is_payoff is not True:
            recent = [r for r in recent_p if r["chapter"] >= int(chapter) - 2]
            if len(recent) < 2:
                add("warn", "PACING_HISTORY_GAP", "Thiếu chapter_pacing trong hai chương trước.")
            elif not any(r["is_payoff"] for r in recent):
                add("warn", "SANG_VAN_PAYOFF_DUE",
                    "Hai chương trước chưa có thắng lợi. Cân nhắc trả một nút đã gieo trong chương này.")
        if ctype == "ledger":
            streak = 0
            for r in recent_p:
                if r["conflict_type"] == "ledger":
                    streak += 1
                else:
                    break
            if streak >= int(max_ledger_streak):
                add(
                    "block", "LEDGER_MONOTONY",
                    f"Already {streak} consecutive 'ledger' chapter(s) before ch.{chapter}; pivot to cultivation/mystery/combat/survival/social",
                    streak=streak,
                )
        elif ctype:
            streak = 0
            for r in recent_p:
                if r["conflict_type"] == ctype:
                    streak += 1
                else:
                    break
            if streak >= 3:
                add(
                    "warn", "CONFLICT_MONOTONY",
                    f"Already {streak} consecutive '{ctype}' chapters before ch.{chapter}; consider rotating conflict type",
                    streak=streak,
                )
        spec = craft.profile(db)
        if spec and int(chapter) >= spec["payoff_window"] and not is_payoff:
            last = db.execute("SELECT MAX(chapter) FROM chapter_pacing WHERE is_payoff=1 AND chapter<?", (chapter,)).fetchone()[0]
            if int(chapter) - (last or 0) >= spec["payoff_window"]:
                add("warn", "READER_PAYOFF_DUE", "Trả một lời hứa bằng chuyển biến có ý nghĩa với độc giả.")
        if int(chapter) >= 10 and int(chapter) % 10 == 0 and len(recent_p) >= 9:
            if not spec and not is_payoff and not any(r["is_payoff"] for r in recent_p):
                add(
                    "warn", "MISSING_CLUSTER_PAYOFF",
                    f"No payoff chapter in ch.{int(chapter)-9}..{int(chapter)-1}; deliver a clear win/reward in ch.{chapter}",
                )
            if (not spec or spec.get("golden_finger")) and not uses_golden_finger and not any(r["uses_golden_finger"] for r in recent_p):
                add(
                    "warn", "FROZEN_GOLDEN_FINGER",
                    f"Golden finger unused across ch.{int(chapter)-9}..{int(chapter)-1}; weave it into ch.{chapter}",
                )

    # 8. Planned spend vs current balance (blocks impossible bids/purchases)
    totals: dict[str, Decimal] = {}
    if planned_spend is not None and not isinstance(planned_spend, list):
        add("block", "INVALID_SPEND", "planned_spend must be a list")
        planned_spend = []
    for i, sp in enumerate(planned_spend or []):
        cid = sp.get("char_id") if isinstance(sp, dict) else None
        amt = sp.get("amount") if isinstance(sp, dict) else None
        if (not isinstance(cid, str) or not cid.strip() or type(amt) not in (int, float)
                or not Decimal(str(amt)).is_finite() or amt < 0):
            add("block", "INVALID_SPEND", f"Invalid planned_spend[{i}] character or amount")
            continue
        totals[cid] = totals.get(cid, Decimal(0)) + Decimal(str(amt))
    for cid, total in totals.items():
        row = db.execute("SELECT name, balance FROM entities WHERE id=? AND kind='character'", (cid,)).fetchone()
        if row is None:
            add("block", "UNKNOWN_SPENDER", f"Unknown spending character: {cid}", char_id=cid)
        elif Decimal(str(row["balance"])) < total:
            add(
                "block", "INSUFFICIENT_BALANCE",
                f"Character '{row['name']}' ({cid}) has balance {row['balance']} < total planned spend {total}",
                char_id=cid, balance=row["balance"], planned_amount=float(total),
            )

    # 9. Pending commitment due_day countdown check
    if story_day is not None and not is_flashback and _has_table(db, "pending_commitments"):
        for r in db.execute(
            "SELECT commitment_id, text, due_day FROM pending_commitments WHERE status='open' AND due_day IS NOT NULL"
        ).fetchall():
            if float(story_day) > float(r["due_day"]):
                add(
                    "warn", "COMMITMENT_OVERDUE_DAY",
                    f"Commitment '{r['commitment_id']}' due on day {r['due_day']} is overdue at story_day {story_day}: {r['text']}",
                    commitment_id=r["commitment_id"], due_day=r["due_day"], story_day=story_day,
                )

    blocks = [x for x in issues if x["severity"] == "block"]
    warns = [x for x in issues if x["severity"] == "warn"]
    exit_code = 2 if blocks else (3 if warns else 0)
    return {
        "ok": not blocks,
        "exit_code": exit_code,
        "chapter": int(chapter),
        "blocks": len(blocks),
        "warnings": len(warns),
        "issues": issues,
    }


def check_negative_balances(db: sqlite3.Connection) -> list[dict]:
    rows = db.execute(
        "SELECT id, name, balance FROM entities WHERE kind='character' AND balance < 0"
    ).fetchall()
    return [
        {
            "severity": "warn",
            "code": "NEGATIVE_BALANCE",
            "char_id": r["id"],
            "message": f"Character '{r['name']}' has negative balance ({r['balance']}); explain deficit or debt",
        }
        for r in rows
    ]


def validate_beat_plan(db: sqlite3.Connection | None, plan: dict) -> dict:
    """Pre-draft Scene Beat gate: verify NPC incentives, setups, canon, and epistemic sources BEFORE prose."""
    errors = []
    warnings = []
    if not isinstance(plan, dict):
        return {"ok": False, "exit_code": 2, "errors": ["plan must be a JSON object"], "warnings": []}
    ba = plan.get("beat_audit")
    if not isinstance(ba, dict):
        errors.append("missing `beat_audit` object before drafting")
    else:
        missing = [k for k in BEAT_AUDIT_KEYS if k not in ba]
        if missing:
            errors.append("beat_audit missing keys: " + ", ".join(missing))
        for k in BEAT_AUDIT_KEYS:
            if k not in ba:
                continue
            entry = ba[k]
            if not isinstance(entry, dict) or not isinstance(entry.get("ok"), bool):
                errors.append(f"beat_audit.{k} must be {{'ok': bool, 'note': str}}")
            elif not str(entry.get("note") or "").strip():
                errors.append(f"beat_audit.{k}.note must state concrete reasoning")
            elif entry["ok"] is False:
                errors.append(f"beat_audit.{k} flagged ok=false — fix beat before writing prose")

    if db is not None and craft.profile(db):
        try:
            warnings.extend(craft.check_design(db, plan))
        except ValueError as exc:
            errors.append(str(exc))
            return {"ok": False, "exit_code": 2, "errors": errors, "warnings": warnings}
    ch = int(plan.get("chapter") or 0)
    beat_text = str(plan.get("beat_summary") or "").lower()
    if db is not None and ch > 0 and beat_text and _has_table(db, "avoid_repeating"):
        ars = db.execute(
            "SELECT phrase, expires_ch FROM avoid_repeating WHERE chapter < ? AND expires_ch >= ?",
            (ch, ch),
        ).fetchall()
        for r in ars:
            ph = str(r["phrase"] or "").strip().lower()
            if ph and ph in beat_text:
                warnings.append(f"beat_summary reuses avoid_repeating phrase '{r['phrase']}' (until ch.{r['expires_ch']})")
    exit_code = 2 if errors else (3 if warnings else 0)
    return {"ok": not errors, "exit_code": exit_code, "errors": errors, "warnings": warnings}


def validate_arc_outline(md_text: str, *, min_words: int = 80) -> dict:
    """Validate that an Arc outline (50ch) has real plot depth across 6 required pillars."""
    raw = str(md_text or "").strip()
    low = raw.lower()
    words = len(re.findall(r"\w+", raw, re.UNICODE))
    missing = []
    for key, pattern, label in ARC_OUTLINE_SECTIONS:
        if not re.search(pattern, low, re.UNICODE):
            missing.append({"key": key, "label": label})
    errors = []
    if words < min_words:
        errors.append(f"arc outline too thin ({words} words < {min_words})")
    if missing:
        errors.append("missing sections: " + ", ".join(m["label"] for m in missing))
    return {"ok": not errors, "words": words, "missing": missing, "errors": errors, "exit_code": 0 if not errors else 2}


def pacing_report(db: sqlite3.Connection) -> dict:
    """Summarize conflict diversity, max ledger streak, payoff & golden-finger cadence."""
    if not _has_table(db, "chapter_pacing"):
        return {"chapters_tracked": 0, "distribution": {}, "max_ledger_streak": 0, "payoff_chapters": [], "golden_finger_chapters": []}
    rows = db.execute("SELECT * FROM chapter_pacing ORDER BY chapter").fetchall()
    dist: dict[str, int] = {}
    payoffs = []
    gf = []
    max_ledger = 0
    cur_ledger = 0
    for r in rows:
        ct = r["conflict_type"] or "unset"
        dist[ct] = dist.get(ct, 0) + 1
        if ct == "ledger":
            cur_ledger += 1
            max_ledger = max(max_ledger, cur_ledger)
        else:
            cur_ledger = 0
        if r["is_payoff"]:
            payoffs.append(r["chapter"])
        if r["uses_golden_finger"]:
            gf.append(r["chapter"])
    ledger_share = round(dist.get("ledger", 0) / max(1, len(rows)), 3)
    return {
        "chapters_tracked": len(rows),
        "distribution": dist,
        "ledger_share": ledger_share,
        "max_ledger_streak": max_ledger,
        "payoff_chapters": payoffs,
        "golden_finger_chapters": gf,
    }


def validate_critic_report(
    report: dict,
    *,
    strict_craft: bool = False,
    require_logic_audit: bool = False,
    chapter_text: str | None = None,
) -> dict:
    """Validate structured `critic_report.json` — forbids empty/rubber-stamp PASS and unverified quotes."""
    errors = []
    if not isinstance(report, dict):
        return {"ok": False, "errors": ["critic report must be a JSON object"]}
    for key in ("chapter", "pass", "scores", "issues", "model"):
        if key not in report:
            errors.append(f"missing required field: {key}")
    if type(report.get("pass")) is not bool:
        errors.append("pass must be a JSON boolean")
    if type(report.get("chapter")) is not int or report["chapter"] < 1:
        errors.append("chapter must be a positive integer")
    scores = report.get("scores")
    if not isinstance(scores, dict) or not scores:
        errors.append("scores must be a non-empty object")
    else:
        for k, v in scores.items():
            if not isinstance(v, (int, float)) or isinstance(v, bool) or not (1 <= float(v) <= 5):
                errors.append(f"score '{k}' must be numeric in [1, 5]")
        if strict_craft:
            missing_scores = [k for k in REQUIRED_CRAFT_SCORES if k not in scores]
            if missing_scores:
                errors.append(f"strict craft mode requires scores: {', '.join(missing_scores)}")
    if require_logic_audit or ("logic_audit" in report):
        la = report.get("logic_audit")
        if not isinstance(la, dict):
            errors.append("logic_audit must be an object covering 7 adversarial checks")
        else:
            missing_la = [k for k in LOGIC_AUDIT_KEYS if k not in la]
            if missing_la:
                errors.append(f"logic_audit missing checks: {', '.join(missing_la)}")
            for k in LOGIC_AUDIT_KEYS:
                if k not in la:
                    continue
                entry = la[k]
                if not isinstance(entry, dict) or not isinstance(entry.get("ok"), bool):
                    errors.append(f"logic_audit.{k} must be {{'ok': bool, 'note': str}}")
                elif not str(entry.get("note") or "").strip():
                    errors.append(f"logic_audit.{k}.note must give concrete evidence")
                elif report.get("pass") is True and entry["ok"] is False:
                    errors.append(f"cannot mark pass=true while logic_audit.{k}.ok is false")
    issues = report.get("issues")
    norm_chapter = re.sub(r"\s+", " ", str(chapter_text)).strip() if chapter_text is not None else None
    if not isinstance(issues, list):
        errors.append("issues must be a list")
    else:
        for idx, it in enumerate(issues):
            quote = str(it.get("quote") or "").strip() if isinstance(it, dict) else ""
            if not quote:
                errors.append(f"issues[{idx}] must include a non-empty verbatim `quote`")
            elif norm_chapter is not None:
                norm_q = re.sub(r"\s+", " ", quote).strip()
                if norm_q not in norm_chapter:
                    errors.append(f"issues[{idx}].quote is not verbatim in chapter markdown: '{quote[:60]}...'")
            hint = str(it.get("fix_hint") or "").strip() if isinstance(it, dict) else ""
            if not hint:
                errors.append(f"issues[{idx}] must include a non-empty `fix_hint`")
            elif report.get("pass") is True and RUBBER_STAMP_RE.search(hint) and it.get("severity", "warn") != "note":
                errors.append(
                    f"issues[{idx}] fix_hint rationalizes keeping a flaw ('{hint[:40]}...'); "
                    "either fix the draft or mark severity='note'"
                )
    if report.get("pass") is True and isinstance(scores, dict):
        low = [k for k, v in scores.items() if isinstance(v, (int, float)) and float(v) < 3.0]
        if low:
            errors.append(f"cannot mark pass=true with score < 3.0 on: {', '.join(low)}")
    if not str(report.get("model") or "").strip():
        errors.append("model must identify which reviewer model evaluated the chapter")
    return {"ok": not errors, "errors": errors}


def save_critic_report(db: sqlite3.Connection, report: dict, *, metrics: dict | None = None, now: float | None = None) -> None:
    import time

    check = validate_critic_report(report)
    if not check["ok"]:
        raise ValueError("invalid critic report: " + "; ".join(check["errors"]))
    m = metrics or {}
    db.execute(
        """INSERT INTO critic_reports(
            chapter, pass, slop_score, dist2, mattr, burstiness, dialogue_ratio, issues_json, model, reviewed_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(chapter) DO UPDATE SET
          pass=excluded.pass, slop_score=excluded.slop_score, dist2=excluded.dist2,
          mattr=excluded.mattr, burstiness=excluded.burstiness, dialogue_ratio=excluded.dialogue_ratio,
          issues_json=excluded.issues_json, model=excluded.model, reviewed_at=excluded.reviewed_at""",
        (
            int(report["chapter"]),
            1 if report["pass"] else 0,
            float(m.get("slop_score") or 0.0),
            float(m.get("dist2") or 0.0),
            float(m.get("mattr") or 0.0),
            float(m.get("burstiness") or 0.0),
            float(m.get("dialogue_ratio") or 0.0),
            json.dumps(report.get("issues") or [], ensure_ascii=False),
            str(report["model"]),
            time.time() if now is None else float(now),
        ),
    )

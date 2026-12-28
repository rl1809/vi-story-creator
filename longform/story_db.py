"""Event-Sourced SQLite Story World State & Temporal Knowledge Graph for 2,000-chapter novels.

Design goals:
- `events` is an append-only immutable log (single source of truth).
- Projections (`entities`, `relations`, `knowledge`, `inventory`, `open_threads`, `motif_log`)
  can be deterministically rebuilt from `events` at any target chapter (time-travel safe).
- Zero external dependencies (Python stdlib `sqlite3` + FTS5 only).
- Supports importing existing flat `world-state.json` files cleanly for migration.
"""
from __future__ import annotations

import json
import sqlite3
import time
import unicodedata
import uuid
from contextlib import contextmanager
from pathlib import Path

VALID_EVENT_TYPES = (
    "char_register",
    "char_realm",
    "char_status",
    "char_move",
    "item_register",
    "item_transfer",
    "item_state",
    "currency_delta",
    "relation_change",
    "secret_register",
    "secret_revealed",
    "thread_open",
    "thread_hint",
    "thread_payoff",
    "thread_drop",
    "motif_used",
    "chapter_ending",
    "chapter_pacing",
    "commitment_add",
    "commitment_done",
    "avoid_repeat_add",
    "story_day_advance",
    "fact_assert",
)

SCHEMA_SQL = [
    """CREATE TABLE IF NOT EXISTS chapter_reviews(
        chapter INTEGER PRIMARY KEY, digest TEXT NOT NULL, packet TEXT NOT NULL,
        seed TEXT UNIQUE, due INTEGER, paid TEXT UNIQUE
    )""",
    """CREATE TABLE IF NOT EXISTS meta(
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS events(
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id TEXT UNIQUE NOT NULL,
        chapter INTEGER NOT NULL,
        scene INTEGER NOT NULL DEFAULT 0,
        story_day REAL,
        event_type TEXT NOT NULL,
        subject_id TEXT NOT NULL DEFAULT '',
        object_id TEXT NOT NULL DEFAULT '',
        payload_json TEXT NOT NULL DEFAULT '{}',
        evidence_quote TEXT NOT NULL DEFAULT '',
        created_at REAL NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS entities(
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        aliases_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        realm TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        owner_id TEXT NOT NULL DEFAULT '',
        balance REAL NOT NULL DEFAULT 0,
        voice_card_json TEXT NOT NULL DEFAULT '{}',
        meta_json TEXT NOT NULL DEFAULT '{}',
        first_ch INTEGER NOT NULL DEFAULT 0,
        last_seen_ch INTEGER NOT NULL DEFAULT 0,
        last_seen_day REAL
    )""",
    """CREATE TABLE IF NOT EXISTS relations(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        src_id TEXT NOT NULL,
        dst_id TEXT NOT NULL,
        rel_type TEXT NOT NULL,
        weight REAL NOT NULL DEFAULT 0,
        valid_from_ch INTEGER NOT NULL,
        valid_to_ch INTEGER,
        note TEXT NOT NULL DEFAULT '',
        source_event_id TEXT NOT NULL DEFAULT ''
    )""",
    """CREATE TABLE IF NOT EXISTS knowledge(
        char_id TEXT NOT NULL,
        fact_id TEXT NOT NULL,
        learned_ch INTEGER NOT NULL,
        certainty TEXT NOT NULL DEFAULT 'known',
        source_event_id TEXT NOT NULL DEFAULT '',
        PRIMARY KEY(char_id, fact_id)
    )""",
    """CREATE TABLE IF NOT EXISTS facts(
        fact_id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        introduced_ch INTEGER NOT NULL DEFAULT 0,
        category TEXT NOT NULL DEFAULT 'general'
    )""",
    """CREATE TABLE IF NOT EXISTS open_threads(
        thread_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        tier TEXT NOT NULL DEFAULT 'arc',
        introduced_ch INTEGER NOT NULL,
        due_ch_min INTEGER,
        due_ch_max INTEGER,
        status TEXT NOT NULL DEFAULT 'open',
        payoff_ch INTEGER,
        notes TEXT NOT NULL DEFAULT ''
    )""",
    """CREATE TABLE IF NOT EXISTS summaries(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        level TEXT NOT NULL,
        range_start INTEGER NOT NULL,
        range_end INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        text TEXT NOT NULL,
        entity_ids_json TEXT NOT NULL DEFAULT '[]',
        created_at REAL NOT NULL,
        UNIQUE(level, range_start, range_end)
    )""",
    """CREATE VIRTUAL TABLE IF NOT EXISTS summaries_fts USING fts5(
        level UNINDEXED,
        range_start UNINDEXED,
        range_end UNINDEXED,
        title,
        text,
        entity_ids_json,
        tokenize='unicode61 remove_diacritics 2'
    )""",
    """CREATE TABLE IF NOT EXISTS motif_log(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chapter INTEGER NOT NULL,
        kind TEXT NOT NULL,
        tag TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT ''
    )""",
    """CREATE TABLE IF NOT EXISTS critic_reports(
        chapter INTEGER PRIMARY KEY,
        pass INTEGER NOT NULL,
        slop_score REAL NOT NULL DEFAULT 0,
        dist2 REAL NOT NULL DEFAULT 0,
        mattr REAL NOT NULL DEFAULT 0,
        burstiness REAL NOT NULL DEFAULT 0,
        dialogue_ratio REAL NOT NULL DEFAULT 0,
        issues_json TEXT NOT NULL DEFAULT '[]',
        model TEXT NOT NULL DEFAULT '',
        reviewed_at REAL NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS chapter_pacing(
        chapter INTEGER PRIMARY KEY,
        conflict_type TEXT NOT NULL DEFAULT '',
        is_payoff INTEGER NOT NULL DEFAULT 0,
        uses_golden_finger INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT ''
    )""",
    """CREATE TABLE IF NOT EXISTS pending_commitments(
        commitment_id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        due_ch INTEGER,
        due_day REAL,
        amount_note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        introduced_ch INTEGER NOT NULL DEFAULT 0,
        resolved_ch INTEGER
    )""",
    """CREATE TABLE IF NOT EXISTS avoid_repeating(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chapter INTEGER NOT NULL,
        kind TEXT NOT NULL DEFAULT 'phrase',
        phrase TEXT NOT NULL,
        expires_ch INTEGER NOT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS idx_events_ch ON events(chapter, scene, seq)",
    "CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type, chapter)",
    "CREATE INDEX IF NOT EXISTS idx_rel_active ON relations(src_id, dst_id, valid_to_ch)",
    "CREATE INDEX IF NOT EXISTS idx_threads_status ON open_threads(status, due_ch_max)",
    "CREATE INDEX IF NOT EXISTS idx_motif_ch ON motif_log(kind, tag, chapter)",
]


def _slug(raw: str, prefix: str = "e") -> str:
    txt = unicodedata.normalize("NFKD", str(raw or "").replace("đ", "d").replace("Đ", "D"))
    txt = "".join(ch for ch in txt if not unicodedata.combining(ch)).strip().lower()
    out = []
    for ch in txt:
        if ch.isascii() and ch.isalnum():
            out.append(ch)
        elif out and out[-1] != "-":
            out.append("-")
    slug = "".join(out).strip("-")
    return slug or f"{prefix}-{uuid.uuid4().hex[:8]}"


@contextmanager
def open_story_db(db_path: str | Path, *, read_only: bool = False):
    p = Path(db_path)
    if read_only:
        conn = sqlite3.connect(p.resolve().as_uri() + "?mode=ro", uri=True)
    else:
        p.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(p))
    conn.row_factory = sqlite3.Row
    try:
        if not read_only:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA foreign_keys=ON")
        yield conn
        if not read_only:
            conn.commit()
    except Exception:
        if not read_only:
            conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db: sqlite3.Connection, *, book_id: str = "", title: str = "", genre: str = "") -> None:
    for sql in SCHEMA_SQL:
        db.execute(sql)
    # Safe additive migration for existing SQLite files created before `last_seen_day`
    cols = {r[1] for r in db.execute("PRAGMA table_info(entities)").fetchall()}
    if "last_seen_day" not in cols:
        db.execute("ALTER TABLE entities ADD COLUMN last_seen_day REAL")
    now = time.time()
    for k, v in (
        ("schema_version", "1"),
        ("book_id", book_id or _slug(title, "book")),
        ("title", title),
        ("genre", genre),
        ("created_at", str(now)),
    ):
        db.execute("INSERT OR IGNORE INTO meta(key, value) VALUES(?,?)", (k, v))


def append_event(
    db: sqlite3.Connection,
    *,
    chapter: int,
    event_type: str,
    subject_id: str = "",
    object_id: str = "",
    payload: dict | None = None,
    scene: int = 0,
    story_day: float | None = None,
    evidence_quote: str = "",
    event_id: str | None = None,
    now: float | None = None,
) -> str:
    if event_type not in VALID_EVENT_TYPES:
        raise ValueError(f"unsupported event_type: {event_type!r}")
    eid = event_id or f"ch{int(chapter):04d}-{uuid.uuid4().hex[:10]}"
    ts = time.time() if now is None else float(now)
    db.execute(
        """INSERT OR IGNORE INTO events(
            event_id, chapter, scene, story_day, event_type,
            subject_id, object_id, payload_json, evidence_quote, created_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?)""",
        (
            eid, int(chapter), int(scene), story_day, event_type,
            str(subject_id), str(object_id),
            json.dumps(payload or {}, ensure_ascii=False),
            str(evidence_quote or "")[:400], ts,
        ),
    )
    return eid


def _ensure_entity(
    db: sqlite3.Connection,
    eid: str,
    kind: str,
    ch: int,
    name: str = "",
    story_day: float | None = None,
) -> None:
    if not eid:
        return
    sday = float(story_day) if story_day is not None else None
    db.execute(
        """INSERT OR IGNORE INTO entities(id, kind, name, first_ch, last_seen_ch, last_seen_day)
           VALUES(?,?,?,?,?,?)""",
        (eid, kind, name or eid, ch, ch, sday),
    )
    if sday is not None:
        db.execute(
            """UPDATE entities
               SET last_seen_ch = MAX(last_seen_ch, ?),
                   last_seen_day = CASE WHEN last_seen_day IS NULL OR ? > last_seen_day THEN ? ELSE last_seen_day END
               WHERE id=?""",
            (ch, sday, sday, eid),
        )
    else:
        db.execute(
            "UPDATE entities SET last_seen_ch = MAX(last_seen_ch, ?) WHERE id=?",
            (ch, eid),
        )


def _apply_event_to_projections(db: sqlite3.Connection, row: sqlite3.Row) -> None:
    ch = int(row["chapter"])
    sday = row["story_day"]
    etype = row["event_type"]
    subj = row["subject_id"]
    obj = row["object_id"]
    eid = row["event_id"]
    data = json.loads(row["payload_json"] or "{}")

    # Early Muse packets used these field names. Preserve original events on replay.
    if etype in ("fact_assert", "secret_register") and not data.get("text"):
        data["text"] = data.get("fact")
    if etype == "relation_change" and not data.get("note"):
        data["note"] = data.get("change")
    if etype == "commitment_add":
        data["text"] = data.get("text") or data.get("commitment")
        if data.get("due") and not data.get("due_ch") and not data.get("due_day"):
            data["text"] = f"{data.get('text') or subj} (hạn: {data['due']})"

    if etype == "char_register":
        _ensure_entity(db, subj, "character", ch, str(data.get("name") or subj), story_day=sday)
        aliases = data.get("aliases") or []
        voice = data.get("voice_card") or {}
        meta = {k: v for k, v in data.items() if k not in ("name", "aliases", "voice_card", "status", "realm", "location", "balance")}
        db.execute(
            """UPDATE entities SET
                 name = COALESCE(NULLIF(?, ''), name),
                 aliases_json = CASE WHEN ? != '[]' THEN ? ELSE aliases_json END,
                 status = COALESCE(NULLIF(?, ''), status),
                 realm = COALESCE(NULLIF(?, ''), realm),
                 location = COALESCE(NULLIF(?, ''), location),
                 voice_card_json = CASE WHEN ? != '{}' THEN ? ELSE voice_card_json END,
                 meta_json = CASE WHEN ? != '{}' THEN ? ELSE meta_json END,
                 balance = CASE WHEN ? IS NOT NULL THEN ? ELSE balance END
               WHERE id=?""",
            (
                str(data.get("name") or ""),
                json.dumps(aliases, ensure_ascii=False), json.dumps(aliases, ensure_ascii=False),
                str(data.get("status") or ""),
                str(data.get("realm") or ""),
                str(data.get("location") or ""),
                json.dumps(voice, ensure_ascii=False), json.dumps(voice, ensure_ascii=False),
                json.dumps(meta, ensure_ascii=False), json.dumps(meta, ensure_ascii=False),
                data.get("balance"), float(data["balance"]) if data.get("balance") is not None else 0.0,
                subj,
            ),
        )
    elif etype == "char_realm":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        db.execute("UPDATE entities SET realm=? WHERE id=?", (str(data.get("realm") or obj), subj))
    elif etype == "char_status":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        db.execute("UPDATE entities SET status=? WHERE id=?", (str(data.get("status") or obj), subj))
    elif etype == "char_move":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        loc = str(data.get("location") or obj)
        if loc:
            _ensure_entity(db, _slug(loc, "loc"), "location", ch, loc, story_day=sday)
        db.execute("UPDATE entities SET location=? WHERE id=?", (loc, subj))
    elif etype == "item_register":
        _ensure_entity(db, subj, "item", ch, str(data.get("name") or subj), story_day=sday)
        owner = str(data.get("owner_id") or obj or "")
        st = str(data.get("status") or "active")
        loc = str(data.get("location") or "")
        db.execute(
            "UPDATE entities SET name=COALESCE(NULLIF(?, ''), name), owner_id=?, status=?, location=? WHERE id=?",
            (str(data.get("name") or ""), owner, st, loc, subj),
        )
    elif etype == "item_transfer":
        _ensure_entity(db, subj, "item", ch, story_day=sday)
        new_owner = str(data.get("to") or obj)
        db.execute("UPDATE entities SET owner_id=?, status='active' WHERE id=?", (new_owner, subj))
    elif etype == "item_state":
        _ensure_entity(db, subj, "item", ch, story_day=sday)
        db.execute(
            "UPDATE entities SET status=?, location=COALESCE(NULLIF(?, ''), location) WHERE id=?",
            (str(data.get("status") or obj), str(data.get("location") or ""), subj),
        )
    elif etype == "currency_delta":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        delta = float(data.get("delta") or 0.0)
        db.execute("UPDATE entities SET balance = balance + ? WHERE id=?", (delta, subj))
    elif etype == "relation_change":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        _ensure_entity(db, obj, "character", ch, story_day=sday)
        rel_type = str(data.get("rel_type") or "neutral")
        weight = float(data.get("weight") or 0.0)
        note = str(data.get("note") or "")
        db.execute(
            "UPDATE relations SET valid_to_ch=? WHERE src_id=? AND dst_id=? AND valid_to_ch IS NULL",
            (ch - 1 if ch > 0 else 0, subj, obj),
        )
        db.execute(
            """INSERT INTO relations(src_id, dst_id, rel_type, weight, valid_from_ch, valid_to_ch, note, source_event_id)
               VALUES(?,?,?,?,?,NULL,?,?)""",
            (subj, obj, rel_type, weight, ch, note, eid),
        )
    elif etype == "secret_register" or etype == "fact_assert":
        fid = subj or _slug(str(data.get("text") or ""), "fact")
        db.execute(
            """INSERT INTO facts(fact_id, text, introduced_ch, category)
               VALUES(?,?,?,?) ON CONFLICT(fact_id) DO UPDATE SET text=excluded.text""",
            (fid, str(data.get("text") or ""), ch, str(data.get("category") or ("secret" if etype == "secret_register" else "general"))),
        )
    elif etype == "secret_revealed":
        _ensure_entity(db, subj, "character", ch, story_day=sday)
        fid = str(obj or data.get("fact_id") or "")
        if fid:
            db.execute(
                "INSERT OR IGNORE INTO facts(fact_id, text, introduced_ch, category) VALUES(?,?,?,'secret')",
                (fid, str(data.get("text") or fid), ch),
            )
            db.execute(
                """INSERT INTO knowledge(char_id, fact_id, learned_ch, certainty, source_event_id)
                   VALUES(?,?,?,?,?)
                   ON CONFLICT(char_id, fact_id) DO UPDATE SET
                     learned_ch = MIN(knowledge.learned_ch, excluded.learned_ch),
                     certainty = excluded.certainty""",
                (subj, fid, ch, str(data.get("certainty") or "known"), eid),
            )
    elif etype == "thread_open":
        tid = subj or _slug(str(data.get("title") or ""), "thr")
        db.execute(
            """INSERT INTO open_threads(thread_id, title, tier, introduced_ch, due_ch_min, due_ch_max, status, notes)
               VALUES(?,?,?,?,?,?,'open',?)
               ON CONFLICT(thread_id) DO UPDATE SET
                 title=excluded.title, due_ch_min=excluded.due_ch_min, due_ch_max=excluded.due_ch_max, notes=excluded.notes""",
            (
                tid, str(data.get("title") or tid), str(data.get("tier") or "arc"),
                ch, data.get("due_ch_min"), data.get("due_ch_max"), str(data.get("notes") or ""),
            ),
        )
    elif etype == "thread_hint":
        db.execute(
            "UPDATE open_threads SET status='hinted', notes=TRIM(notes || ' ' || ?) WHERE thread_id=? AND status='open'",
            (f"[ch{ch}] {data.get('note') or ''}".strip(), subj),
        )
    elif etype == "thread_payoff":
        db.execute(
            "UPDATE open_threads SET status='paid', payoff_ch=?, notes=TRIM(notes || ' ' || ?) WHERE thread_id=?",
            (ch, str(data.get("note") or ""), subj),
        )
    elif etype == "thread_drop":
        db.execute(
            "UPDATE open_threads SET status='dropped', payoff_ch=?, notes=TRIM(notes || ' ' || ?) WHERE thread_id=?",
            (ch, str(data.get("note") or ""), subj),
        )
    elif etype == "motif_used":
        db.execute(
            "INSERT INTO motif_log(chapter, kind, tag, note) VALUES(?, 'motif', ?, ?)",
            (ch, str(data.get("tag") or subj), str(data.get("note") or "")),
        )
    elif etype == "chapter_ending":
        db.execute(
            "INSERT INTO motif_log(chapter, kind, tag, note) VALUES(?, 'ending', ?, ?)",
            (ch, str(data.get("tag") or subj), str(data.get("note") or "")),
        )
    elif etype == "chapter_pacing":
        db.execute(
            """INSERT INTO chapter_pacing(chapter, conflict_type, is_payoff, uses_golden_finger, note)
               VALUES(?,?,?,?,?)
               ON CONFLICT(chapter) DO UPDATE SET
                 conflict_type=excluded.conflict_type,
                 is_payoff=excluded.is_payoff,
                 uses_golden_finger=excluded.uses_golden_finger,
                 note=excluded.note""",
            (
                ch,
                str(data.get("conflict_type") or subj).strip().lower(),
                1 if data.get("is_payoff") else 0,
                1 if data.get("uses_golden_finger") else 0,
                str(data.get("note") or ""),
            ),
        )
    elif etype == "commitment_add":
        cid = subj or _slug(str(data.get("text") or ""), "cmt")
        db.execute(
            """INSERT INTO pending_commitments(commitment_id, text, due_ch, due_day, amount_note, status, introduced_ch, resolved_ch)
               VALUES(?,?,?,?,?,'open',?,NULL)
               ON CONFLICT(commitment_id) DO UPDATE SET
                 text=excluded.text, due_ch=excluded.due_ch, due_day=excluded.due_day,
                 amount_note=excluded.amount_note, status='open', resolved_ch=NULL""",
            (
                cid,
                str(data.get("text") or cid),
                data.get("due_ch"),
                data.get("due_day"),
                str(data.get("amount_note") or ""),
                ch,
            ),
        )
    elif etype == "commitment_done":
        db.execute(
            "UPDATE pending_commitments SET status='done', resolved_ch=? WHERE commitment_id=?",
            (ch, subj),
        )
    elif etype == "avoid_repeat_add":
        phrase = str(data.get("phrase") or obj or subj).strip()
        window = int(data.get("window_ch") or 3)
        if phrase:
            db.execute(
                "INSERT INTO avoid_repeating(chapter, kind, phrase, expires_ch) VALUES(?,?,?,?)",
                (ch, str(data.get("kind") or "phrase"), phrase, ch + max(1, window)),
            )


def rebuild_projections(db: sqlite3.Connection, *, up_to_chapter: int | None = None) -> dict:
    """Deterministically rebuild all materialized projections from append-only `events`."""
    for tbl in (
        "entities", "relations", "knowledge", "facts",
        "open_threads", "motif_log", "chapter_pacing",
        "pending_commitments", "avoid_repeating",
    ):
        db.execute(f"DELETE FROM {tbl}")
    if up_to_chapter is None:
        rows = db.execute("SELECT * FROM events ORDER BY chapter, scene, seq").fetchall()
    else:
        rows = db.execute(
            "SELECT * FROM events WHERE chapter <= ? ORDER BY chapter, scene, seq",
            (int(up_to_chapter),),
        ).fetchall()
    for row in rows:
        _apply_event_to_projections(db, row)
    return {
        "events_replayed": len(rows),
        "entities": db.execute("SELECT count(*) FROM entities").fetchone()[0],
        "relations": db.execute("SELECT count(*) FROM relations WHERE valid_to_ch IS NULL").fetchone()[0],
        "open_threads": db.execute("SELECT count(*) FROM open_threads WHERE status IN ('open','hinted')").fetchone()[0],
        "knowledge": db.execute("SELECT count(*) FROM knowledge").fetchone()[0],
    }


def upsert_summary(
    db: sqlite3.Connection,
    *,
    level: str,
    range_start: int,
    range_end: int,
    text: str,
    title: str = "",
    entity_ids: list[str] | None = None,
    now: float | None = None,
) -> None:
    if level not in ("chapter", "cluster10", "arc", "volume", "saga"):
        raise ValueError(f"invalid summary level: {level!r}")
    eids_json = json.dumps(list(dict.fromkeys(entity_ids or [])), ensure_ascii=False)
    ts = time.time() if now is None else float(now)
    db.execute(
        """INSERT INTO summaries(level, range_start, range_end, title, text, entity_ids_json, created_at)
           VALUES(?,?,?,?,?,?,?)
           ON CONFLICT(level, range_start, range_end) DO UPDATE SET
             title=excluded.title, text=excluded.text, entity_ids_json=excluded.entity_ids_json, created_at=excluded.created_at""",
        (level, int(range_start), int(range_end), title, text, eids_json, ts),
    )
    db.execute(
        "DELETE FROM summaries_fts WHERE level=? AND range_start=? AND range_end=?",
        (level, int(range_start), int(range_end)),
    )
    db.execute(
        "INSERT INTO summaries_fts(level, range_start, range_end, title, text, entity_ids_json) VALUES(?,?,?,?,?,?)",
        (level, int(range_start), int(range_end), title, text, eids_json),
    )


def search_summaries(db: sqlite3.Connection, query: str, *, level: str | None = None, limit: int = 8) -> list[dict]:
    tokens = [t.strip() for t in str(query or "").split() if t.strip()]
    if not tokens:
        return []
    fts_q = " OR ".join(f'"{t.replace(chr(34), "")}"' for t in tokens[:8])
    sql = "SELECT level, range_start, range_end, title, text FROM summaries_fts WHERE summaries_fts MATCH ?"
    params: list = [fts_q]
    if level:
        sql += " AND level = ?"
        params.append(level)
    sql += " LIMIT ?"
    params.append(int(limit))
    rows = db.execute(sql, params).fetchall()
    return [dict(r) for r in rows]


def migrate_from_world_state_json(db: sqlite3.Connection, ws: dict, *, base_chapter: int = 1) -> dict:
    """Import an existing flat `theo-doi/world-state.json` safely into append-only events.

    Supports both English keys and the real Vietnamese/Muse schema (`inventory_locations`,
    `open_threads` dict/list, `relationships` list with `a`/`b`/`since_chapter`, `event_flags`,
    `economy_table`, `banned_endings`, `absence_flags`, `target_chapters`).
    """
    cur_ch = int(ws.get("current_chapter") or ws.get("chapter") or base_chapter)
    cur_day = ws.get("current_day") or ws.get("day")
    try:
        day_num = float(cur_day) if cur_day is not None else None
    except (TypeError, ValueError):
        day_num = None
    count = 0

    for mkey in ("target_chapters", "economy_table", "absence_flags"):
        if mkey in ws and ws[mkey] is not None:
            val = json.dumps(ws[mkey], ensure_ascii=False) if isinstance(ws[mkey], (dict, list)) else str(ws[mkey])
            db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES(?,?)", (mkey, val))

    chars = ws.get("characters") or ws.get("nhan_vat") or {}
    if isinstance(chars, dict):
        for key, val in chars.items():
            v = val if isinstance(val, dict) else {"status": str(val)}
            append_event(
                db, chapter=int(v.get("last_chapter") or cur_ch), story_day=day_num, event_type="char_register",
                subject_id=_slug(key, "char"),
                payload={
                    "name": v.get("name") or key,
                    "status": v.get("status") or "active",
                    "realm": v.get("realm") or v.get("canh_gioi") or "",
                    "location": v.get("location") or v.get("vi_tri") or "",
                    "balance": v.get("balance"),
                    "aliases": v.get("aliases") or [],
                    "voice_card": v.get("voice_card") or {},
                    "age": v.get("age"),
                    "role": v.get("role") or "",
                },
                evidence_quote="migrated from world-state.json",
            )
            count += 1
    elif isinstance(chars, list):
        for item in chars:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or item.get("id") or "char")
            append_event(
                db, chapter=cur_ch, story_day=day_num, event_type="char_register",
                subject_id=_slug(str(item.get("id") or name), "char"),
                payload=item, evidence_quote="migrated from world-state.json",
            )
            count += 1

    props = ws.get("inventory_locations") or ws.get("items") or ws.get("props") or ws.get("dao_cu") or {}
    if isinstance(props, dict):
        for key, val in props.items():
            v = val if isinstance(val, dict) else {"location": str(val)}
            owner = str(v.get("owner") or v.get("owner_id") or "")
            append_event(
                db, chapter=int(v.get("last_chapter") or cur_ch), story_day=day_num, event_type="item_register",
                subject_id=_slug(key, "item"),
                payload={
                    "name": v.get("name") or key,
                    "owner_id": _slug(owner, "char") if owner else "",
                    "status": v.get("status") or "active",
                    "location": v.get("location") or v.get("vi_tri") or "",
                },
                evidence_quote="migrated from world-state.json",
            )
            count += 1

    threads = ws.get("open_threads") or ws.get("tuyen_mo") or []
    thread_items = (
        [(k, v) for k, v in threads.items()] if isinstance(threads, dict)
        else [(None, v) for v in threads] if isinstance(threads, list)
        else []
    )
    for idx, (tkey, t) in enumerate(thread_items, 1):
        if isinstance(t, str):
            tid = _slug(tkey, "thr") if tkey else f"legacy-thr-{idx}"
            append_event(
                db, chapter=cur_ch, event_type="thread_open",
                subject_id=tid, payload={"title": t, "tier": "arc"},
                evidence_quote="migrated from world-state.json",
            )
        elif isinstance(t, dict):
            tid = _slug(str(tkey or t.get("id") or t.get("thread_id") or t.get("title") or f"thr-{idx}"), "thr")
            intro_ch = int(t.get("introduced_ch") or t.get("planted") or cur_ch)
            due_max = t.get("due_ch_max") or t.get("due_chapter") or t.get("due") or t.get("deadline_ch")
            append_event(
                db, chapter=intro_ch, event_type="thread_open",
                subject_id=tid,
                payload={
                    "title": t.get("title") or t.get("summary") or tid,
                    "tier": t.get("tier") or ("volume" if (isinstance(due_max, int) and due_max >= 200) else "arc"),
                    "due_ch_min": t.get("due_ch_min"),
                    "due_ch_max": due_max,
                    "notes": t.get("notes") or t.get("status") or "",
                },
                evidence_quote="migrated from world-state.json",
            )
        count += 1

    rels = ws.get("relationships") or ws.get("relations") or ws.get("canh_quan_he") or []
    if isinstance(rels, list):
        for r in rels:
            if not isinstance(r, dict):
                continue
            raw_src = str(r.get("src") or r.get("from") or r.get("a") or "").strip()
            raw_dst = str(r.get("dst") or r.get("to") or r.get("b") or "").strip()
            if raw_src and raw_dst:
                src = _slug(raw_src, "char")
                dst = _slug(raw_dst, "char")
                append_event(
                    db, chapter=int(r.get("since_chapter") or cur_ch), event_type="relation_change",
                    subject_id=src, object_id=dst,
                    payload={
                        "rel_type": r.get("type") or r.get("rel_type") or "related",
                        "weight": r.get("weight") or 0,
                        "note": r.get("note") or r.get("status") or "",
                    },
                    evidence_quote="migrated from world-state.json",
                )
                count += 1

    flags = ws.get("event_flags") or {}
    if isinstance(flags, dict):
        for fkey, fval in flags.items():
            append_event(
                db, chapter=cur_ch, event_type="fact_assert",
                subject_id=_slug(fkey, "flag"),
                payload={"text": str(fval), "category": "event_flag"},
                evidence_quote="migrated from world-state.json",
            )
            count += 1

    banned = ws.get("banned_endings") or []
    if isinstance(banned, list):
        for idx, b in enumerate(banned, 1):
            append_event(
                db, chapter=cur_ch, event_type="chapter_ending",
                subject_id=f"banned-ending-{idx}",
                payload={"tag": _slug(str(b), "end"), "note": str(b)},
                evidence_quote="migrated from world-state.json banned_endings",
            )
            count += 1

    stats = rebuild_projections(db)
    return {"imported_events": count, **stats}


def export_world_state_snapshot(db: sqlite3.Connection) -> dict:
    """Export a human-readable read-only `world-state.json` projection."""
    max_ch = db.execute("SELECT COALESCE(MAX(chapter), 0) FROM events").fetchone()[0]
    max_day = db.execute("SELECT MAX(story_day) FROM events WHERE story_day IS NOT NULL").fetchone()[0]
    chars = {}
    items = {}
    for r in db.execute("SELECT * FROM entities ORDER BY kind, id"):
        if r["kind"] == "character":
            chars[r["id"]] = {
                "name": r["name"], "status": r["status"], "realm": r["realm"],
                "location": r["location"], "balance": r["balance"],
                "last_seen_ch": r["last_seen_ch"],
            }
        elif r["kind"] == "item":
            items[r["id"]] = {
                "name": r["name"], "status": r["status"],
                "owner_id": r["owner_id"], "location": r["location"],
            }
    rels = [
        {
            "src": r["src_id"], "dst": r["dst_id"], "rel_type": r["rel_type"],
            "weight": r["weight"], "valid_from_ch": r["valid_from_ch"], "note": r["note"],
        }
        for r in db.execute("SELECT * FROM relations WHERE valid_to_ch IS NULL ORDER BY src_id, dst_id")
    ]
    threads = [
        dict(r) for r in db.execute("SELECT * FROM open_threads WHERE status IN ('open','hinted') ORDER BY due_ch_max, introduced_ch")
    ]
    return {
        "source": "story.sqlite3 (read-only projection)",
        "current_chapter": max_ch,
        "current_day": max_day,
        "characters": chars,
        "items": items,
        "relations": rels,
        "open_threads": threads,
    }


def uses_sang_van(db: sqlite3.Connection) -> bool:
    """Optional pacing profile, independent of the setting/genre."""
    return db.execute(
        "SELECT 1 FROM meta WHERE key='pacing_profile' AND value='sang-van'"
    ).fetchone() is not None

"""CLI entrypoint for `vi-story-creator` 2,000-chapter longform engine."""
from __future__ import annotations

import argparse
import json
import re
import sqlite3
import sys
from pathlib import Path

from . import blind, craft, genres, review

from .ab_gate import prepare_ab_gate, resolve_ab_gate
from .bca import assemble_context_pack, pending_rollup_ranges
from .evidence_timeline import load_and_check_timeline
from .genre_guard import validate_critique_packet
from .canon_validator import (
    pacing_report,
    save_critic_report,
    validate_arc_outline,
    validate_beat_plan,
    validate_chapter_plan,
    validate_critic_report,
)
from .story_db import (
    append_event,
    export_world_state_snapshot,
    init_db,
    migrate_from_world_state_json,
    open_story_db,
    rebuild_projections,
    upsert_summary,
)
from .style_metrics import (
    STRICT_BLOCK_FLAGS,
    analyze_chapter_prose,
    find_boundary_echo,
    find_cross_chapter_repeats,
    find_habit_ticks,
)


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(description="Longform SQLite story engine (2,000-chapter ready)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    read = sub.add_parser("blind-pack")
    read.add_argument("out", type=Path)
    read.add_argument("folders", type=Path, nargs="+")
    read.add_argument("--start", type=int, default=1)
    read.add_argument("--count", type=int, required=True)
    compare = sub.add_parser("blind-result")
    compare.add_argument("out", type=Path)
    compare.add_argument("report", type=Path)
    compare.add_argument("--writer", required=True)
    guide = sub.add_parser("genre-guide")
    guide.add_argument("pack", nargs="?", choices=sorted(genres.PACKS))
    for name in ("profile-set", "finalize-chapter", "audit-book"):
        command = sub.add_parser(name)
        command.add_argument("db")
        if name == "audit-book":
            command.add_argument("directory", type=Path)
            command.add_argument("--count", type=int, required=True)
            command.add_argument("--lifespans", type=Path)
            command.add_argument("--release", nargs=3, metavar=("PACK", "REPORT", "WRITER"))
        else:
            command.add_argument("json_file", type=Path)
            if name == "finalize-chapter":
                command.add_argument("markdown", type=Path)

    p_init = sub.add_parser("init")
    p_init.add_argument("db")
    p_init.add_argument("--title", default="")
    p_init.add_argument("--genre", default="")
    p_init.add_argument("--economy-scale", default="", help="Currency scale anchor injected into L0 context")
    p_init.add_argument("--glossary-lock", default="", help="Static canon & character pronoun lock injected into L0")

    p_ms = sub.add_parser("meta-set")
    p_ms.add_argument("db")
    p_ms.add_argument("key")
    p_ms.add_argument("value")

    p_cb = sub.add_parser("check-beat")
    p_cb.add_argument("db")
    p_cb.add_argument("plan_json")

    p_mig = sub.add_parser("migrate-from-json")
    p_mig.add_argument("db")
    p_mig.add_argument("world_state_json")
    p_mig.add_argument("--chapter", type=int, default=1)

    p_em = sub.add_parser("emit-events")
    p_em.add_argument("db")
    p_em.add_argument("--file", default="-", help="JSON list of events, or '-' for stdin")

    p_pr = sub.add_parser("project")
    p_pr.add_argument("db")
    p_pr.add_argument("--up-to", type=int, default=None)

    p_ex = sub.add_parser("export-snapshot")
    p_ex.add_argument("db")
    p_ex.add_argument("--out", default="")

    p_chk = sub.add_parser("check-canon")
    p_chk.add_argument("db")
    p_chk.add_argument("plan_json")

    p_bca = sub.add_parser("context-pack")
    p_bca.add_argument("db")
    p_bca.add_argument("--chapter", type=int, required=True)
    p_bca.add_argument("--chars", default="")
    p_bca.add_argument("--items", default="")
    p_bca.add_argument("--previous-md", help="Use the last 1200 characters of the previous chapter")
    p_bca.add_argument("--beat-json", help="Current chapter plan containing beat_summary")
    p_bca.add_argument("--recall", default="")
    p_bca.add_argument("--max-tokens", type=int, default=8000)

    p_sm = sub.add_parser("style-check")
    p_sm.add_argument("chapter_md")
    p_sm.add_argument("--ancient", action="store_true", help="Flag modern narration pronouns, anachronisms & office terms")
    p_sm.add_argument("--strict", action="store_true", help="Exit 2 on META_TEXT, ANACHRONISM, or STUTTER_TYPO")

    p_xr = sub.add_parser("cross-repeats")
    p_xr.add_argument("chapters_dir")
    p_xr.add_argument("--n", type=int, default=5)
    p_xr.add_argument("--min-chapters", type=int, default=3)
    p_xr.add_argument("--limit", type=int, default=20)

    p_ht = sub.add_parser("habit-report")
    p_ht.add_argument("chapters_dir")
    p_ht.add_argument("--min-total", type=int, default=8)

    p_be = sub.add_parser("check-boundaries")
    p_be.add_argument("chapters_dir")
    p_be.add_argument("--min-words", type=int, default=4)
    p_be.add_argument("--threshold", type=float, default=0.70)

    p_tl = sub.add_parser("check-timeline")
    p_tl.add_argument("timeline_json")
    p_tl.add_argument("--chapter-md", default="")

    p_cg = sub.add_parser("check-critique")
    p_cg.add_argument("critique_json")
    p_cg.add_argument("--genre", default="")
    p_cg.add_argument("--draft", default="")
    p_cg.add_argument("--edited", default="")
    p_cg.add_argument("--max-items", type=int, default=5)
    p_cg.add_argument("--max-words", type=int, default=1500)

    p_abp = sub.add_parser("ab-prepare")
    p_abp.add_argument("out_dir")
    p_abp.add_argument("option_a")
    p_abp.add_argument("option_b")
    p_abp.add_argument("--genre", default="")
    p_abp.add_argument("--question", default="Bản nào khiến bạn muốn đọc tiếp chương kế hơn và giữ đúng chất thể loại hơn?")

    p_abr = sub.add_parser("ab-resolve")
    p_abr.add_argument("out_dir")
    p_abr.add_argument("vote1_json")
    p_abr.add_argument("vote2_json")
    p_abr.add_argument("--author", default="")

    p_cr = sub.add_parser("critic-save")
    p_cr.add_argument("db")
    p_cr.add_argument("critic_json")
    p_cr.add_argument("--chapter-md", default="")
    p_cr.add_argument("--strict-craft", action="store_true", help="Require 6 scores including hook & payoff_balance")
    p_cr.add_argument("--require-logic-audit", action="store_true", help="Require 7-question adversarial logic_audit")

    p_arc = sub.add_parser("check-arc")
    p_arc.add_argument("arc_md")
    p_arc.add_argument("--min-words", type=int, default=80)

    p_pc = sub.add_parser("pacing-report")
    p_pc.add_argument("db")

    p_su = sub.add_parser("summary-put")
    p_su.add_argument("db")
    p_su.add_argument("--level", choices=["chapter", "cluster10", "arc", "volume", "saga"], required=True)
    p_su.add_argument("--start", type=int, required=True)
    p_su.add_argument("--end", type=int, required=True)
    p_su.add_argument("--title", default="")
    p_su.add_argument("--text", required=True)

    p_rl = sub.add_parser("rollups-pending")
    p_rl.add_argument("db")
    p_rl.add_argument("--latest-chapter", type=int, required=True)
    return ap


def _csv(val: str) -> list[str]:
    return [x.strip() for x in str(val or "").split(",") if x.strip()]


def main(argv: list[str] | None = None) -> int:
    a = build_parser().parse_args(argv)
    if a.cmd in ("blind-pack", "blind-result"):
        try:
            if a.cmd == "blind-pack":
                blind.prepare(a.out, a.folders, a.start, a.count)
                result = {"directory": str(a.out / "doc")}
            else:
                result = blind.evaluate(a.out, json.loads(a.report.read_text(encoding="utf-8")), a.writer)
        except (KeyError, TypeError, AttributeError, OSError, ValueError) as exc:
            print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
            return 2
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "genre-guide":
        result = genres.suggest(a.pack) if a.pack else {k: genres.suggest(k) for k in genres.PACKS}
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "check-timeline":
        res = load_and_check_timeline(a.timeline_json, chapter_md=a.chapter_md or None)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return int(res["exit_code"])
    if a.cmd == "check-critique":
        packet = json.loads(Path(a.critique_json).read_text(encoding="utf-8"))
        draft_txt = Path(a.draft).read_text(encoding="utf-8") if a.draft else None
        edited_txt = Path(a.edited).read_text(encoding="utf-8") if a.edited else None
        res = validate_critique_packet(
            packet, genre=a.genre, draft_text=draft_txt, edited_text=edited_txt,
            max_items=a.max_items, max_words=a.max_words,
        )
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return int(res["exit_code"])
    if a.cmd == "ab-prepare":
        res = prepare_ab_gate(a.out_dir, a.option_a, a.option_b, question=a.question, genre=a.genre)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "ab-resolve":
        v1 = json.loads(Path(a.vote1_json).read_text(encoding="utf-8"))
        v2 = json.loads(Path(a.vote2_json).read_text(encoding="utf-8"))
        res = resolve_ab_gate(a.out_dir, v1, v2, author_id=a.author)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0
    if a.cmd in ("profile-set", "finalize-chapter", "audit-book"):
        try:
            with open_story_db(a.db, read_only=a.cmd == "audit-book") as db:
                if a.cmd == "audit-book":
                    limits = json.loads(a.lifespans.read_text(encoding="utf-8")) if a.lifespans else None
                    result = review.audit(db, a.directory, a.count, lifespans=limits)
                    if a.release:
                        pack, path, writer = a.release
                        report = json.loads(Path(path).read_text(encoding="utf-8"))
                        result["release"] = blind.release(Path(pack), report, writer, a.directory, a.count, result)
                else:
                    db.execute("BEGIN IMMEDIATE")
                    init_db(db)
                    data = json.loads(a.json_file.read_text(encoding="utf-8"))
                    if a.cmd == "profile-set":
                        craft.configure(db, data)
                        result = {"profile": data}
                    else:
                        result = review.finalize(db, a.markdown, data)
        except (KeyError, TypeError, ValueError, AttributeError, OSError, sqlite3.Error) as exc:
            print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
            return 2
        print(json.dumps({"ok": True, **result}, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "meta-set" and a.key.strip() == "reader_contract":
        print(json.dumps({"ok": False, "error": "use profile-set to configure the reader contract"}))
        return 2
    if (a.cmd in ("emit-events", "critic-save", "migrate-from-json") or
            (a.cmd == "summary-put" and a.level == "chapter")) and Path(a.db).is_file():
        with open_story_db(a.db, read_only=True) as db:
            if db.execute("SELECT 1 FROM sqlite_master WHERE name='meta'").fetchone() and craft.profile(db):
                print(json.dumps({"ok": False, "error": "use finalize-chapter for books with a reader contract"}))
                return 2
    if a.cmd == "style-check":
        res = analyze_chapter_prose(Path(a.chapter_md).read_text(encoding="utf-8"), ancient=a.ancient)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        if a.strict and any(f in res["flags"] for f in STRICT_BLOCK_FLAGS):
            return 2
        return 0
    if a.cmd == "cross-repeats":
        cdir = Path(a.chapters_dir)
        chapters = {}
        for fp in sorted(cdir.glob("chuong-*.md")):
            m = re.search(r"(\d+)", fp.stem)
            if m:
                chapters[int(m.group(1))] = fp.read_text(encoding="utf-8")
        hits = find_cross_chapter_repeats(chapters, n=a.n, min_chapters=a.min_chapters, limit=a.limit)
        print(json.dumps({"ok": not hits, "chapters_scanned": len(chapters), "repeats": hits}, ensure_ascii=False, indent=2))
        return 3 if hits else 0
    if a.cmd == "habit-report":
        cdir = Path(a.chapters_dir)
        chapters = {}
        for fp in sorted(cdir.glob("chuong-*.md")):
            m = re.search(r"(\d+)", fp.stem)
            if m:
                chapters[int(m.group(1))] = fp.read_text(encoding="utf-8")
        hits = find_habit_ticks(chapters, min_total=a.min_total)
        print(json.dumps({"ok": not hits, "chapters_scanned": len(chapters), "ticks": hits}, ensure_ascii=False, indent=2))
        return 3 if hits else 0
    if a.cmd == "check-boundaries":
        cdir = Path(a.chapters_dir)
        chapters = {}
        for fp in sorted(cdir.glob("chuong-*.md")):
            m = re.search(r"(\d+)", fp.stem)
            if m:
                chapters[int(m.group(1))] = fp.read_text(encoding="utf-8")
        hits = find_boundary_echo(chapters, min_words=a.min_words, overlap_threshold=a.threshold)
        print(json.dumps({"ok": not hits, "chapters_scanned": len(chapters), "echoes": hits}, ensure_ascii=False, indent=2))
        return 2 if hits else 0
    if a.cmd == "init":
        with open_story_db(a.db) as db:
            init_db(db, title=a.title, genre=a.genre)
            if a.economy_scale.strip():
                db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('economy_scale', ?)", (a.economy_scale.strip(),))
            if a.glossary_lock.strip():
                db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('glossary_lock', ?)", (a.glossary_lock.strip(),))
        print(json.dumps({"ok": True, "db": a.db}, ensure_ascii=False))
        return 0
    if a.cmd == "meta-set":
        with open_story_db(a.db) as db:
            init_db(db)
            db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES(?, ?)", (a.key.strip(), a.value.strip()))
        print(json.dumps({"ok": True, "key": a.key.strip()}, ensure_ascii=False))
        return 0
    if a.cmd == "check-beat":
        plan = json.loads(Path(a.plan_json).read_text(encoding="utf-8"))
        with open_story_db(a.db, read_only=True) as db:
            res = validate_beat_plan(db, plan)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return int(res["exit_code"])
    if a.cmd == "migrate-from-json":
        ws = json.loads(Path(a.world_state_json).read_text(encoding="utf-8"))
        with open_story_db(a.db) as db:
            init_db(db, title=str(ws.get("title") or Path(a.world_state_json).stem))
            res = migrate_from_world_state_json(db, ws, base_chapter=a.chapter)
        print(json.dumps({"ok": True, **res}, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "emit-events":
        raw = sys.stdin.read() if a.file == "-" else Path(a.file).read_text(encoding="utf-8")
        events = json.loads(raw)
        if isinstance(events, dict):
            events = events.get("events") or []
        with open_story_db(a.db) as db:
            init_db(db)
            ids = [append_event(db, **ev) for ev in events]
            stats = rebuild_projections(db)
        print(json.dumps({"ok": True, "appended": len(ids), **stats}, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "project":
        with open_story_db(a.db) as db:
            stats = rebuild_projections(db, up_to_chapter=a.up_to)
        print(json.dumps({"ok": True, **stats}, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "export-snapshot":
        with open_story_db(a.db, read_only=True) as db:
            snap = export_world_state_snapshot(db)
        text = json.dumps(snap, ensure_ascii=False, indent=2)
        if a.out:
            Path(a.out).write_text(text, encoding="utf-8")
        else:
            print(text)
        return 0
    if a.cmd == "check-canon":
        plan = json.loads(Path(a.plan_json).read_text(encoding="utf-8"))
        with open_story_db(a.db, read_only=True) as db:
            res = validate_chapter_plan(db, **plan)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return int(res["exit_code"])
    if a.cmd == "context-pack":
        tail = Path(a.previous_md).read_text(encoding="utf-8").rstrip()[-1200:] if a.previous_md else ""
        if a.previous_md:
            number = re.fullmatch(r"chuong-(\d+)", Path(a.previous_md).stem)
            if not tail or a.chapter <= 1 or (number and int(number[1]) != a.chapter - 1):
                print(json.dumps({"ok": False, "errors": ["Expected non-empty previous chapter"]}))
                return 2
        beat = {}
        if a.beat_json:
            beat = json.loads(Path(a.beat_json).read_text(encoding="utf-8"))
            if (not isinstance(beat, dict) or beat.get("chapter") != a.chapter
                    or not isinstance(beat.get("beat_summary"), str) or not beat["beat_summary"].strip()):
                print(json.dumps({"ok": False, "errors": ["Expected current chapter and beat_summary"]}))
                return 2
        with open_story_db(a.db, read_only=True) as db:
            res = assemble_context_pack(
                db, chapter=a.chapter, active_chars=_csv(a.chars),
                active_items=_csv(a.items), recall_query=a.recall,
                max_tokens=a.max_tokens, prev_tail=tail, beat=beat, beat_summary=beat.get("beat_summary", ""),
            )
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "check-arc":
        res = validate_arc_outline(Path(a.arc_md).read_text(encoding="utf-8"), min_words=a.min_words)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return int(res["exit_code"])
    if a.cmd == "pacing-report":
        with open_story_db(a.db, read_only=True) as db:
            res = pacing_report(db)
        print(json.dumps({"ok": True, **res}, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "critic-save":
        report = json.loads(Path(a.critic_json).read_text(encoding="utf-8"))
        ch_text = Path(a.chapter_md).read_text(encoding="utf-8") if a.chapter_md else None
        chk = validate_critic_report(
            report,
            strict_craft=a.strict_craft,
            require_logic_audit=a.require_logic_audit,
            chapter_text=ch_text,
        )
        if a.strict_craft and not (ch_text or "").strip():
            chk["ok"] = False
            chk["errors"].append("--strict-craft requires a non-empty --chapter-md")
        if chk["ok"] and a.strict_craft:
            number = re.fullmatch(r"chuong-(\d+)", Path(a.chapter_md).stem)
            if number and int(number[1]) != report["chapter"]:
                chk["ok"] = False
                chk["errors"].append("critic chapter differs from markdown filename")
        metrics = analyze_chapter_prose(ch_text, ancient=True) if ch_text is not None else {}
        if chk["ok"] and a.strict_craft and report.get("pass") is True and ch_text is not None:
            hard_flags = [f for f in metrics.get("flags", []) if f in STRICT_BLOCK_FLAGS]
            if hard_flags:
                chk["ok"] = False
                chk["errors"].append(f"cannot mark pass=true while chapter has blocking style flags: {', '.join(hard_flags)}")
        if not chk["ok"]:
            print(json.dumps({"ok": False, **chk}, ensure_ascii=False, indent=2))
            return 2
        with open_story_db(a.db) as db:
            init_db(db)
            save_critic_report(db, report, metrics=metrics)
        print(json.dumps({"ok": True, "chapter": report["chapter"]}, ensure_ascii=False))
        return 0
    if a.cmd == "summary-put":
        with open_story_db(a.db) as db:
            init_db(db)
            upsert_summary(db, level=a.level, range_start=a.start, range_end=a.end, title=a.title, text=a.text)
        print(json.dumps({"ok": True}, ensure_ascii=False))
        return 0
    if a.cmd == "rollups-pending":
        with open_story_db(a.db, read_only=True) as db:
            items = pending_rollup_ranges(db, latest_chapter=a.latest_chapter)
        print(json.dumps({"ok": True, "pending": items}, ensure_ascii=False, indent=2))
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

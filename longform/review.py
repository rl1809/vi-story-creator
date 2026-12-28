"""Atomic acceptance of a chapter and read-only verification of a delivery."""
import hashlib
import json
import re
from pathlib import Path

from . import craft, editorial, studio
from .chronology import check_lifespans
from .canon_validator import (validate_beat_plan, validate_chapter_plan, validate_critic_report,
                              save_critic_report, check_negative_balances)
from .craft import require
from .story_db import append_event, rebuild_projections, upsert_summary
from .style_metrics import STRICT_BLOCK_FLAGS, analyze_chapter_prose, find_boundary_echo


def read_chapter(path):
    raw = path.read_bytes()
    return raw.decode("utf-8"), hashlib.sha256(raw).hexdigest()


def unique_events(packet, seen):
    rows=packet["studio"]["facts"]
    require(len(packet["events"])==len(rows), "untracked event")
    for fact,event in zip(rows,packet["events"]):
        key=" ".join(studio.words(fact["id"]))
        body=" ".join(studio.words(fact["quote"]))
        require(key and key not in seen and body not in seen.values(), f"repeated event: {key}")
        require(event["event_type"]=="fact_assert" and event["subject_id"]==fact["id"], "event mismatch")
        seen[key]=body


def finalize(db, path, packet):
    """Caller holds a write transaction and rolls it back on any error."""
    spec = craft.profile(db)
    require(spec, "run profile-set first")
    craft.fields(packet, "summary")
    beat, canon, critic = (packet[k] for k in ("beat", "canon", "critic"))
    n = db.execute("SELECT COALESCE(MAX(chapter),0)+1 FROM chapter_reviews").fetchone()[0]
    require(all(type(p.get("chapter")) is int and p["chapter"] == n for p in (beat, canon, critic)),
            f"expected chapter {n} throughout")
    require(path.name == f"chuong-{n:03d}.md", "wrong chapter filename")
    text, digest = read_chapter(path)
    require(text.strip(), "empty draft")
    if n > 1:
        last, stamp = read_chapter(path.with_name(f"chuong-{n-1:03d}.md"))
        require(db.execute("SELECT digest FROM chapter_reviews WHERE chapter=?", (n-1,)).fetchone()[0] == stamp,
                "previous chapter changed")
        require(not find_boundary_echo({n-1: last, n: text}), "opening repeats previous ending")
    require(not db.execute("SELECT 1 FROM events WHERE chapter>=?", (n,)).fetchone(), "unreviewed events")
    rebuild_projections(db)
    design = validate_beat_plan(db, beat)
    require(design["ok"], design["errors"])
    craft.fields(canon, "conflict_type")
    require(type(canon.get("is_payoff")) is bool and type(canon.get("uses_golden_finger", False)) is bool,
            "invalid pacing booleans")
    payoff = canon["is_payoff"]
    require(payoff == bool(beat.get("paid")), "is_payoff must match paid")
    check = validate_chapter_plan(db, **canon)
    require(check["ok"], check["issues"])
    result = validate_critic_report(critic, strict_craft=True, require_logic_audit=True, chapter_text=text)
    require(result["ok"] and critic["pass"], result["errors"] or "critic rejected chapter")
    craft.check_reader(critic, text, payoff)
    metrics = analyze_chapter_prose(text, ancient=spec.get("ancient", False))
    blocks = set(metrics["flags"]).intersection(STRICT_BLOCK_FLAGS)
    require(not blocks, sorted(blocks))
    events = packet["events"]
    require(isinstance(events, list), "expected events list")
    studio.verify_packet(spec, packet, text)
    if spec.get("production"):
        seen={" ".join(studio.words(r[0])):" ".join(studio.words(r[1])) for r in
              db.execute("SELECT subject_id,evidence_quote FROM events WHERE event_type='fact_assert'")}
        unique_events(packet,seen)
    findings = editorial.preflight(db, spec, packet, text, path.parent)
    findings.extend(editorial.release_cues(spec, n, text))
    for event in events:
        require(event.get("chapter") == n and event["event_type"] != "chapter_pacing", "invalid event chapter or pacing")
        craft.fields(event, "evidence_quote")
        payload = event.get("payload", {})
        if event["event_type"] in ("fact_assert", "secret_register", "commitment_add"):
            fallback = "commitment" if event["event_type"] == "commitment_add" else "fact"
            craft.fields(payload, "text" if payload.get("text") else fallback)
        if event["event_type"] == "relation_change":
            craft.fields(event, "subject_id object_id")
        quote = " ".join(event["evidence_quote"].split())
        require(len(quote.split()) >= 4 and quote in " ".join(text.split()), f"missing event evidence: {quote}")
        before = db.total_changes
        append_event(db, **event)
        require(db.total_changes > before, "duplicate event")
    append_event(db, chapter=n, story_day=canon.get("story_day"), event_type="chapter_pacing",
                 payload={k: canon.get(k) for k in ("conflict_type", "is_payoff", "uses_golden_finger")})
    rebuild_projections(db)
    deadlines = editorial.due_warnings(db, n, canon.get("story_day"))
    if spec.get("editorial"):
        require(not editorial.due_warnings(db, n, canon.get("story_day"), allow_today=True), deadlines)
    findings.extend(deadlines)
    upsert_summary(db, level="chapter", range_start=n, range_end=n, text=packet["summary"])
    save_critic_report(db, critic, metrics=metrics)
    db.execute("INSERT INTO chapter_reviews VALUES(?,?,?,?,?,?)",
               (n, digest, json.dumps(packet, ensure_ascii=False), beat.get("seed"), beat.get("due"), beat.get("paid")))
    return {"chapter": n, "sha256": digest, "warnings": findings + check_lifespans(text, spec.get("lifespans", {})) + design["warnings"] + check["issues"] +
            metrics["flags"] + check_negative_balances(db)}


def audit(db, directory: Path, count, *, lifespans=None):
    require(count > 0, "expected count > 0")
    rows = db.execute("SELECT * FROM chapter_reviews ORDER BY chapter").fetchall()
    require([r["chapter"] for r in rows] == list(range(1, count+1)), "missing or extra reviews")
    require({p.name for p in directory.glob("chuong-*.md")} == {f"chuong-{n:03d}.md" for n in range(1, count+1)},
            "missing or extra chapters")
    spec = craft.profile(db)
    require(spec, "missing reader contract")
    trail, endings, warnings = [], {}, []
    chapters, packets, reading, setups = {}, {}, [], {}
    world = dict(spec.get("initial_state", {}))
    seen = {}
    score_history = []
    last_paid = 0
    for row in rows:
        n = row["chapter"]
        text, stamp = read_chapter(directory / f"chuong-{n:03d}.md")
        for hit in check_lifespans(text, lifespans if lifespans is not None else spec.get("lifespans", {})):
            warnings.append({"chapter": n, **hit})
        require(stamp == row["digest"], f"changed after review: {n}")
        packet = json.loads(row["packet"])
        studio.verify_packet(spec, packet, text)
        if spec.get("production"):
            unique_events(packet,seen)
        chapters[n], packets[n] = text, packet
        warnings.extend(editorial.release_cues(spec, n, text))
        reading.extend(editorial.prose_flags(n, text, lifespans if lifespans is not None else spec.get("lifespans", {})))
        if spec.get("editorial") or "editor" in packet:
            warnings.extend({"chapter": n, **w} for w in editorial.check_scene(spec, text, packet["editor"], world))
        beat = packet["beat"]
        if spec.get("editorial") and row["paid"]:
            require(row["paid"] in setups, "missing earlier setup")
            editorial.evidence(chapters[setups[row["paid"]]], packet["editor"]["setup_quote"])
        if row["seed"]:
            setups[row["seed"]] = n
        reader = packet["critic"]["reader"]
        craft.check_reader(packet["critic"], text, bool(row["paid"]))
        state = db.execute("""SELECT c.pass, p.is_payoff, s.text FROM critic_reports c
            JOIN chapter_pacing p ON p.chapter=c.chapter
            JOIN summaries s ON s.level='chapter' AND s.range_start=c.chapter AND s.range_end=c.chapter
            WHERE c.chapter=?""", (n,)).fetchone()
        require(state and state["pass"] and state["is_payoff"] == bool(row["paid"])
                and state["text"] == packet["summary"], f"review state diverged: {n}")
        score_history.append(reader["scores"])
        if row["paid"]:
            last_paid = n
        if n - last_paid == spec["payoff_window"]:
            warnings.append(f"No recorded payoff through chapter {n} since {last_paid}")
        trail.append({"chapter": n, "words": len(text.split()), "emotion": [beat["emotion_in"], beat["emotion_out"]],
                      "choice": beat["choice"], "consequence": reader["consequence"],
                      "pressure_goal": beat["pressure_goal"], "response": beat["response"],
                      "resistance": reader["resistance"], "paid": row["paid"],
                      "promise_effect": reader["promise_effect"], "weak_spot": reader["weak_spot"],
                      "next_question": reader["next_question"]})
        words = re.findall(r"\w+", text.lower())[-65:]
        for i in range(len(words)-6):
            phrase = " ".join(words[i:i+7])
            if phrase in endings and endings[phrase] != n:
                warnings.append(f"Repeated closing image {endings[phrase]} → {n}: {phrase}")
                break
            endings[phrase] = n
    if count >= 3 and all(scores == score_history[0] for scores in score_history):
        warnings.append("Identical reader scores throughout. Re-read the weakest chapter independently.")
    pending = [dict(r) for r in craft.outstanding(db, count+1)]
    warnings.extend(f"Overdue: {r['seed']}" for r in pending if r["due"] <= count)
    warnings.extend(editorial.due_warnings(db, count, packets[count]["canon"].get("story_day")))
    warnings.extend(editorial.cluster(chapters, packets))
    if count >= 5 and all(p["critic"]["scores"].get("continuity") == 5 for p in packets.values()):
        warnings.append("Review continuity independently: uniformly maximum scores")
    return {"chapters": trail, "pending": pending, "warnings": warnings, "state": world, "reread": reading}

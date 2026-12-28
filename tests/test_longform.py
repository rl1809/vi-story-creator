"""Unit tests + 200-chapter synthetic stress test for the longform 2,000-chapter engine."""
import io
from contextlib import redirect_stdout
import json
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from longform import (
    BEAT_AUDIT_KEYS,
    LOGIC_AUDIT_KEYS,
    analyze_chapter_prose,
    append_event,
    assemble_context_pack,
    export_world_state_snapshot,
    find_boundary_echo,
    find_cross_chapter_repeats,
    find_habit_ticks,
    init_db,
    migrate_from_world_state_json,
    open_story_db,
    pacing_report,
    pending_rollup_ranges,
    rebuild_projections,
    save_critic_report,
    search_summaries,
    upsert_summary,
    validate_arc_outline,
    validate_beat_plan,
    validate_chapter_plan,
    validate_critic_report,
)
from longform.story_db import _slug
from longform.cli import main


class TestLongformEngine(unittest.TestCase):
    def _mem_db(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        return Path(td.name) / "story.sqlite3"

    def test_event_sourced_time_travel_and_temporal_relations(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="Demo", genre="xianxia")
            append_event(db, chapter=1, story_day=1, event_type="char_register", subject_id="han-dat", payload={"name": "Hàn Dật", "realm": "Đấu Giả 1*"})
            append_event(db, chapter=1, story_day=1, event_type="char_register", subject_id="cao-ly", payload={"name": "Cao Ly"})
            append_event(db, chapter=1, story_day=1, event_type="relation_change", subject_id="han-dat", object_id="cao-ly", payload={"rel_type": "ally", "weight": 0.8})
            append_event(db, chapter=10, story_day=20, event_type="relation_change", subject_id="han-dat", object_id="cao-ly", payload={"rel_type": "enemy", "weight": -0.9})
            append_event(db, chapter=12, story_day=25, event_type="char_status", subject_id="cao-ly", payload={"status": "dead"})

            # Time travel to chapter 5 -> still ally & alive!
            rebuild_projections(db, up_to_chapter=5)
            rel5 = db.execute("SELECT rel_type FROM relations WHERE valid_to_ch IS NULL").fetchone()
            self.assertEqual(rel5["rel_type"], "ally")
            st5 = db.execute("SELECT status FROM entities WHERE id='cao-ly'").fetchone()
            self.assertEqual(st5["status"], "active")

            # Rebuild full -> enemy & dead!
            rebuild_projections(db)
            rel_now = db.execute("SELECT rel_type FROM relations WHERE valid_to_ch IS NULL").fetchone()
            self.assertEqual(rel_now["rel_type"], "enemy")
            st_now = db.execute("SELECT status FROM entities WHERE id='cao-ly'").fetchone()
            self.assertEqual(st_now["status"], "dead")

    def test_canon_validator_catches_all_hard_traps(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="TrapBook")
            append_event(db, chapter=1, story_day=10, event_type="char_register", subject_id="a", payload={"name": "A"})
            append_event(db, chapter=2, story_day=12, event_type="char_status", subject_id="a", payload={"status": "dead"})
            append_event(db, chapter=2, story_day=12, event_type="item_register", subject_id="ring", payload={"name": "Nhẫn", "owner_id": "b", "status": "lost"})
            append_event(db, chapter=2, story_day=12, event_type="secret_register", subject_id="sec1", payload={"text": "Bí mật cổ"})
            append_event(db, chapter=3, story_day=14, event_type="chapter_ending", subject_id="cliff", payload={"tag": "cliffhanger_voice"})
            append_event(db, chapter=3, story_day=14, event_type="motif_used", subject_id="m1", payload={"tag": "auction"})
            for i in range(4):
                append_event(db, chapter=1, event_type="thread_open", subject_id=f"thr-{i}", payload={"title": f"T{i}", "due_ch_max": 3})
            rebuild_projections(db)

            res = validate_chapter_plan(
                db,
                chapter=4,
                story_day=5,  # trap 1: timeline regression
                active_chars=["a"],  # trap 2: dead char acts
                used_items=[{"item_id": "ring", "actor_id": "c"}],  # trap 3 & 4: lost + wrong owner
                referenced_secrets=[{"char_id": "c", "fact_id": "sec1"}],  # trap 5: unlearned secret
                ending_tag="cliffhanger_voice",  # trap 6: ending cooldown
                motif_tags=["auction"],  # trap 7: motif cooldown (warn)
                opening_new_major_thread=True,  # trap 8: too many overdue threads
            )
            codes = {x["code"] for x in res["issues"]}
            self.assertEqual(res["exit_code"], 2)
            for expected in (
                "TIMELINE_REGRESSION", "DEAD_CHAR_ACTS", "UNAVAILABLE_ITEM",
                "ITEM_OWNER_MISMATCH", "SECRET_NOT_LEARNED", "ENDING_COOLDOWN",
                "MOTIF_COOLDOWN", "TOO_MANY_OVERDUE_THREADS",
            ):
                self.assertIn(expected, codes)

    def test_200_chapter_synthetic_stress_test(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="Stress200", genre="xianxia")
            for ch in range(1, 201):
                append_event(db, chapter=ch, story_day=float(ch), event_type="char_register", subject_id="mc", payload={"name": "Nhân Vật Chính", "realm": f"Tầng {ch}"})
                if ch % 20 == 0:
                    append_event(db, chapter=ch, story_day=float(ch), event_type="char_register", subject_id=f"npc-{ch}", payload={"name": f"NPC {ch}"})
                    append_event(db, chapter=ch, story_day=float(ch), event_type="relation_change", subject_id="mc", object_id=f"npc-{ch}", payload={"rel_type": "rival", "weight": -0.5})
                if ch == 50:
                    append_event(db, chapter=ch, story_day=float(ch), event_type="char_status", subject_id="npc-20", payload={"status": "dead"})
                if ch == 120:
                    append_event(db, chapter=ch, story_day=float(ch), event_type="secret_revealed", subject_id="mc", object_id="ancient-seal", payload={"text": "Ấn cổ nằm dưới vực"})
                append_event(db, chapter=ch, story_day=float(ch), event_type="chapter_ending", subject_id=f"end-{ch % 6}", payload={"tag": f"end_{ch % 6}"})
                upsert_summary(db, level="chapter", range_start=ch, range_end=ch, title=f"Ch {ch}", text=f"Diễn biến chương {ch} về luyện dược, đấu khí và cổ ấn." * 4, entity_ids=["mc"])
            upsert_summary(db, level="arc", range_start=151, range_end=200, title="Arc 4", text="Tóm tắt arc 4.")
            rebuild_projections(db)

            t0 = time.perf_counter()
            pack = assemble_context_pack(
                db, chapter=201, active_chars=["mc", "npc-180"], recall_query="cổ ấn",
                beat_summary="Chạm trán ở hẻm núi", prev_tail="Cánh cửa đá khẽ mở.", max_tokens=8000,
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000
            self.assertLessEqual(pack["estimated_tokens"], 8000)
            self.assertLess(elapsed_ms, 50.0, f"BCA too slow: {elapsed_ms:.1f}ms")
            self.assertIn("ancient-seal", pack["markdown"])

            # Verify dead npc-20 from ch.50 is still caught at ch.201!
            chk = validate_chapter_plan(db, chapter=201, story_day=201, active_chars=["npc-20"])
            self.assertEqual(chk["exit_code"], 2)
            self.assertEqual(chk["issues"][0]["code"], "DEAD_CHAR_ACTS")

            # Verify FTS5 recall & rollup detection
            hits = search_summaries(db, "luyện dược", limit=3)
            self.assertEqual(len(hits), 3)
            rollups = pending_rollup_ranges(db, latest_chapter=200)
            self.assertTrue(any(r["level"] == "cluster10" for r in rollups))

    def test_style_metrics_and_critic_schema(self):
        slop_text = (
            "Hắn không khỏi hít sâu một hơi, trong lòng dâng lên một cảm giác khó tả. "
            "Ánh mắt lóe lên một tia sáng lóe lên, khóe miệng nhếch lên. " * 10
        )
        good_text = (
            "\"Cầm lấy đi.\" Lão đặt chén thuốc nứt xuống mép bàn.\n\n"
            "Hàn Dật không vội chạm vào. Hơi đắng bám tận đầu lưỡi, khác hẳn thứ dược liệu rẻ tiền ngoài phường.\n\n"
            "\"Giá bao nhiêu?\"\n\n"
            "\"Ba đồng bạc, không mặc cả.\" Ngón tay gầy gõ khẽ lên vách lò, đếm nhịp như sợ lửa tắt."
        )
        m_slop = analyze_chapter_prose(slop_text)
        m_good = analyze_chapter_prose(good_text)
        self.assertGreater(m_slop["slop_score"], m_good["slop_score"])
        self.assertIn("HIGH_SLOP_PHRASES", m_slop["flags"])

        bad_critic = {"chapter": 1, "pass": True, "scores": {"pacing": 4}, "issues": [{"quote": "", "fix_hint": ""}], "model": "muse"}
        self.assertFalse(validate_critic_report(bad_critic)["ok"])
        good_critic = {
            "chapter": 1, "pass": True,
            "scores": {"pacing": 4, "prose": 4, "continuity": 5, "voice": 4},
            "issues": [{"quote": "khóe miệng nhếch lên", "fix_hint": "thay bằng cử chỉ cụ thể"}],
            "model": "muse",
        }
        self.assertTrue(validate_critic_report(good_critic)["ok"])

        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db)
            save_critic_report(db, good_critic, metrics=m_good)
            row = db.execute("SELECT pass, model FROM critic_reports WHERE chapter=1").fetchone()
            self.assertEqual(row["pass"], 1)
            self.assertEqual(row["model"], "muse")

    def test_migrate_from_flat_world_state_json(self):
        dbp = self._mem_db()
        ws = {
            "current_chapter": 30,
            "current_day": 45,
            "characters": {"luc-minh": {"name": "Lục Minh", "status": "active", "realm": "Luyện Khí 5"}},
            "items": {"the-17": {"name": "Thẻ Thứ 17", "owner": "luc-minh", "status": "active"}},
            "open_threads": [{"id": "a-quy", "title": "A Quý không đổi lời", "due_ch_max": 35}],
            "relations": [{"src": "luc-minh", "dst": "a-quy", "type": "suspect", "weight": -0.2}],
        }
        with open_story_db(dbp) as db:
            init_db(db, title="Lục Gia")
            stats = migrate_from_world_state_json(db, ws)
            self.assertGreaterEqual(stats["imported_events"], 4)
            snap = export_world_state_snapshot(db)
            self.assertEqual(snap["current_chapter"], 30)
            self.assertIn("luc-minh", snap["characters"])
            self.assertIn("the-17", snap["items"])
            self.assertEqual(json.loads(json.dumps(snap))["open_threads"][0]["thread_id"], "a-quy")

    def test_vietnamese_ascii_slug_and_muse_schema_migration(self):
        self.assertEqual(_slug("Lục Trầm Chu"), "luc-tram-chu")
        self.assertEqual(_slug("Đào Đường Cổ Đạo"), "dao-duong-co-dao")
        self.assertEqual(_slug("Sổ Gia Phả Lục Gia"), "so-gia-pha-luc-gia")

        dbp = self._mem_db()
        ws = {
            "current_chapter": 30,
            "current_day": 108,
            "target_chapters": 2000,
            "characters": {
                "Lục Trầm Chu": {"status": "active", "location": "Tổ trạch"},
                "Đặng Thanh Đào": {"status": "active", "location": "Thương hội"},
            },
            "inventory_locations": {
                "Sổ Gia Phả Lục Gia": {"owner": "Lục Trầm Chu", "location": "Thư phòng"},
            },
            "open_threads": {
                "F001": {"summary": "Nợ cũ năm xưa", "planted": 2, "due_chapter": 35, "status": "open"},
                "F002": {"summary": "Ấn ký mất tích", "planted": 5, "due": 40, "status": "open"},
            },
            "relationships": [
                {"a": "Lục Trầm Chu", "b": "Đặng Thanh Đào", "type": "ally", "status": "trusting", "since_chapter": 6},
                {"a": "Lục Trầm Chu", "b": "", "type": "invalid_missing_dst"},
            ],
            "event_flags": {"flag_ch10": "Đã mở từ đường"},
            "banned_endings": ["Cắt cảnh bằng tiếng gọi bí ẩn"],
        }
        with open_story_db(dbp) as db:
            init_db(db, title="Synthetic Muse Schema")
            stats = migrate_from_world_state_json(db, ws)
            # 2 chars + 1 item + 2 threads + 1 valid rel (invalid skipped) + 1 flag + 1 banned ending = 8
            self.assertEqual(stats["imported_events"], 8)
            snap = export_world_state_snapshot(db)
            self.assertIn("luc-tram-chu", snap["characters"])
            self.assertIn("dang-thanh-dao", snap["characters"])
            self.assertEqual(snap["items"]["so-gia-pha-luc-gia"]["owner_id"], "luc-tram-chu")
            self.assertEqual(len(snap["relations"]), 1)
            self.assertEqual(snap["relations"][0]["src"], "luc-tram-chu")
            self.assertEqual(snap["relations"][0]["dst"], "dang-thanh-dao")
            self.assertEqual(snap["relations"][0]["valid_from_ch"], 6)
            self.assertEqual({t["thread_id"] for t in snap["open_threads"]}, {"f001", "f002"})
            pack = assemble_context_pack(
                db, chapter=31, active_chars=["luc-tram-chu", "dang-thanh-dao"],
                active_items=["so-gia-pha-luc-gia"],
            )
            self.assertLessEqual(pack["estimated_tokens"], 8000)
            self.assertIn("Sổ Gia Phả Lục Gia", pack["markdown"])
            self.assertIn("f001", pack["markdown"])

    def test_ancient_pronoun_cross_repeats_and_rubber_stamp_critic(self):
        prose = (
            "Anh bước ra sân dược điền. Anh mở sổ kiểm tra. Anh ngồi xuống ghế gỗ.\n\n"
            '"Tiểu nhân đã ghi đủ," hắn nói.'
        )
        m_mod = analyze_chapter_prose(prose, ancient=False)
        m_anc = analyze_chapter_prose(prose, ancient=True)
        self.assertNotIn("MODERN_NARRATION_PRONOUN", m_mod["flags"])
        self.assertIn("MODERN_NARRATION_PRONOUN", m_anc["flags"])
        self.assertEqual(m_anc["modern_narration_pronouns"], 3)

        repeats = find_cross_chapter_repeats(
            {
                1: "Hắn dừng ở mép vết nứt rồi thở ra. Tay đặt lên đầu gối.",
                2: "Gió thổi qua khe đá, hắn dừng ở mép vết nứt thật lâu.",
                3: "Đêm xuống, tay đặt lên đầu gối, dừng ở mép vết nứt không nói.",
            },
            n=5,
            min_chapters=3,
        )
        phrases = {r["phrase"] for r in repeats}
        self.assertIn("dừng ở mép vết nứt", phrases)

        rubber = {
            "chapter": 1,
            "pass": True,
            "scores": {"pacing": 4, "prose": 4, "continuity": 5, "voice": 4},
            "issues": [{"quote": "Một câu tổng kết", "fix_hint": "Chấp nhận được, giữ được vì hợp mạch"}],
            "model": "muse",
        }
        res_rubber = validate_critic_report(rubber)
        self.assertFalse(res_rubber["ok"])
        self.assertTrue(any("rationalizes" in e for e in res_rubber["errors"]))

        rubber_note = {
            **rubber,
            "issues": [{"quote": "Một câu tổng kết", "fix_hint": "Chấp nhận được", "severity": "note"}],
        }
        self.assertTrue(validate_critic_report(rubber_note)["ok"])

    def test_story_craft_pacing_arc_outline_and_anachronism(self):
        # 1. Thin arc outline fails; rich 6-pillar outline passes
        thin = "# Arc 1\n- 1-10: cắt khẩu phần\n- 11-20: kiểm sổ\n"
        self.assertFalse(validate_arc_outline(thin)["ok"])
        rich = (
            "# Arc 1: Phá Kén Thanh Khê\n"
            "- Mục tiêu: giành suất Dược Đường chính thức và bảo vệ hộp kim của mẹ.\n"
            "- Phản diện: chấp sự kiểm sổ lạnh lùng cùng kẻ ngầm gây vụ sập lò mười một năm trước.\n"
            "- Bàn tay vàng: mối vá sống trong mạch nứt, mở tầng đầu của hộp kim khâu mạch và hé cơ chế khóa ký ức.\n"
            "- Cảnh giới: từ phàm nhân mạch nứt đặt chân lại Luyện Khí tầng một ở cuối arc.\n"
            "- Bản đồ: mở rộng từ dược điền ra phường thị đêm, hắc thị linh tơ và khe núi dược thú.\n"
            "- Payoff cuối arc: cứu người giữa hiểm cảnh bằng tay nghề vá mạch, ăn trọn vị thế mới và phần thưởng lớn.\n"
        )
        self.assertTrue(validate_arc_outline(rich)["ok"])

        # 2. Pacing anti-monotony + payoff + frozen golden finger + BCA heartbeat
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="CraftTest", genre="xianxia")
            for ch in range(1, 10):
                ctype = "ledger" if ch in (8, 9) else "social"
                append_event(
                    db, chapter=ch, event_type="chapter_pacing",
                    payload={"conflict_type": ctype, "is_payoff": False, "uses_golden_finger": False},
                )
            rebuild_projections(db)

            # 3rd consecutive ledger is BLOCKED
            chk_led = validate_chapter_plan(db, chapter=10, conflict_type="ledger")
            self.assertEqual(chk_led["exit_code"], 2)
            codes = {x["code"] for x in chk_led["issues"]}
            self.assertIn("LEDGER_MONOTONY", codes)
            self.assertIn("MISSING_CLUSTER_PAYOFF", codes)
            self.assertIn("FROZEN_GOLDEN_FINGER", codes)

            # Switching to cultivation + payoff + golden finger clears all warnings
            chk_ok = validate_chapter_plan(
                db, chapter=10, conflict_type="cultivation", is_payoff=True, uses_golden_finger=True,
            )
            self.assertEqual(chk_ok["exit_code"], 0)

            rep = pacing_report(db)
            self.assertEqual(rep["max_ledger_streak"], 2)
            self.assertEqual(rep["chapters_tracked"], 9)

            pack = assemble_context_pack(db, chapter=10)
            self.assertIn("Pacing Heartbeat", pack["markdown"])
            self.assertIn("NONE in last 10ch", pack["markdown"])

        # 3. Strict 6-score critic & ancient anachronism check
        c4 = {
            "chapter": 1, "pass": True,
            "scores": {"pacing": 4, "prose": 4, "continuity": 5, "voice": 4},
            "issues": [{"quote": "abc", "fix_hint": "thay động từ cụ thể hơn"}],
            "model": "muse",
        }
        self.assertFalse(validate_critic_report(c4, strict_craft=True)["ok"])
        c6 = {**c4, "scores": {**c4["scores"], "hook": 4, "payoff_balance": 4}}
        self.assertTrue(validate_critic_report(c6, strict_craft=True)["ok"])

        m_ana = analyze_chapter_prose("Trong thùng có kẹp sắt dính dầu máy đen.", ancient=True)
        self.assertIn("ANACHRONISM", m_ana["flags"])
        self.assertEqual(m_ana["anachronisms"].get("dầu máy"), 1)

    def test_meta_text_stutter_midcap_office_habits_and_logic_audit(self):
        bad_ch = (
            "# Chương 20: Tiêu đề\n\n"
            "Cổ đạt mốc ch.25 theo kế hoạch, rồi đâm vào vai như đã kể.\n"
            "Lá lá khô rơi trên linh linh khí, ấu ấu cổ rung mạnh, Nàng ghi sổ.\n"
        )
        res = analyze_chapter_prose(bad_ch, ancient=True)
        for flag in ("META_TEXT", "STUTTER_TYPO", "MID_SENTENCE_CAP", "OFFICE_REGISTER"):
            self.assertIn(flag, res["flags"])
        self.assertIn("Lá lá", res["stutter_typos"])
        self.assertIn("linh linh", res["stutter_typos"])
        self.assertIn("ấu ấu", res["stutter_typos"])
        self.assertIn(", Nàng", res["mid_sentence_caps"])
        self.assertIn("kế hoạch", res["office_terms"])

        ticks = find_habit_ticks(
            {
                1: "cổ gõ nhịp gõ nhịp gõ nhịp",
                2: "lại gõ nhịp gõ nhịp gõ nhịp",
                3: "vẫn gõ nhịp gõ nhịp",
            },
            min_total=8,
            min_chapters=3,
        )
        self.assertEqual(ticks[0]["phrase"], "gõ nhịp")
        self.assertEqual(ticks[0]["total"], 8)

        # Missing logic_audit fails when require_logic_audit=True
        base = {
            "chapter": 1, "pass": True,
            "scores": {"pacing": 4, "prose": 4, "continuity": 5, "voice": 4, "hook": 5, "payoff_balance": 4},
            "issues": [{"quote": "abc", "fix_hint": "viết cụ thể hơn"}],
            "model": "muse",
        }
        self.assertFalse(validate_critic_report(base, strict_craft=True, require_logic_audit=True)["ok"])

        # One ok=False blocks pass=True
        la_bad = {k: {"ok": True, "note": "đã đối chiếu cảnh"} for k in LOGIC_AUDIT_KEYS}
        la_bad["villain_iq"] = {"ok": False, "note": "quản sự thấy ấn ký sáng mà bỏ qua"}
        self.assertFalse(validate_critic_report({**base, "logic_audit": la_bad}, strict_craft=True, require_logic_audit=True)["ok"])

        # All 7 ok=True with evidence passes
        la_ok = {k: {"ok": True, "note": "đã kiểm tra khớp"} for k in LOGIC_AUDIT_KEYS}
        self.assertTrue(validate_critic_report({**base, "logic_audit": la_ok}, strict_craft=True, require_logic_audit=True)["ok"])

        # economy_scale appears inside BCA L0
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="EconTest", genre="xianxia")
            db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('economy_scale', '1 linh thạch = 100 đồng; cơm phàm dùng đồng')")
            pack = assemble_context_pack(db, chapter=1)
            self.assertIn("1 linh thạch = 100 đồng", pack["markdown"])

    def test_glossary_lock_commitments_avoid_repeating_and_check_beat(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="BeatTest", genre="xianxia")
            db.execute("INSERT OR REPLACE INTO meta(key, value) VALUES('glossary_lock', 'Chu Hạc Niên=ông ta; Tề lão=lão; Sở Hành Chu=hắn')")
            append_event(
                db, chapter=1, event_type="char_register", subject_id="chu-hac-nien",
                payload={"name": "Chu Hạc Niên", "voice_card": {"pronoun": "ông ta", "style": "thực dụng"}},
            )
            append_event(
                db, chapter=2, event_type="commitment_add", subject_id="bao-an-thit-kho",
                payload={"text": "Hứa đãi Tiểu Mãn bữa thịt kho", "due_ch": 3, "amount_note": "15 đồng"},
            )
            append_event(
                db, chapter=2, event_type="avoid_repeat_add",
                payload={"kind": "prop", "phrase": "nửa chiếc bánh", "window_ch": 3},
            )
            rebuild_projections(db)

            pack = assemble_context_pack(db, chapter=3, active_chars=["chu-hac-nien"])
            self.assertIn("Chu Hạc Niên=ông ta", pack["markdown"])
            self.assertIn("pronoun=ông ta", pack["markdown"])
            self.assertIn("bao-an-thit-kho", pack["markdown"])
            self.assertIn("nửa chiếc bánh", pack["markdown"])
            self.assertIn("leave running totals to SQLite", pack["markdown"])

            # Pre-draft beat_audit catches missing/false & warns on avoid_repeating phrase
            self.assertEqual(validate_beat_plan(db, {"chapter": 3})["exit_code"], 2)
            ba_ok = {k: {"ok": True, "note": "đã rà lợi ích & nguồn tin"} for k in BEAT_AUDIT_KEYS}
            warn_res = validate_beat_plan(db, {"chapter": 3, "beat_summary": "Tiểu Mãn cầm nửa chiếc bánh.", "beat_audit": ba_ok})
            self.assertEqual(warn_res["exit_code"], 3)
            self.assertTrue(any("nửa chiếc bánh" in w for w in warn_res["warnings"]))

            # Resolving commitment removes it from L2
            append_event(db, chapter=3, event_type="commitment_done", subject_id="bao-an-thit-kho")
            rebuild_projections(db)
            pack4 = assemble_context_pack(db, chapter=4)
            self.assertNotIn("bao-an-thit-kho", pack4["markdown"])

    def test_last_seen_day_stashed_items_recent_hooks_and_checkoff_tics(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="ContinuityTest", genre="xianxia")
            append_event(
                db, chapter=2, story_day=2.0, event_type="char_register", subject_id="te-lao",
                payload={"name": "Tề lão", "voice_card": {"pronoun": "lão"}},
            )
            append_event(
                db, chapter=2, story_day=2.0, event_type="item_register", subject_id="dan-moc-doc",
                payload={"name": "2 viên đan mộc độc", "owner_id": "so-hanh-chu", "location": "ống tre sau giàn phơi"},
            )
            append_event(
                db, chapter=5, story_day=4.0, event_type="thread_open", subject_id="lenh-bai-chu-lieu",
                payload={"title": "Lệnh bài gỗ chữ Liễu thu từ Hồ Tam", "tier": "arc"},
            )
            rebuild_projections(db)

            pack = assemble_context_pack(db, chapter=6, active_chars=["te-lao"])
            self.assertIn("last_seen=ch.2 (2d ago)", pack["markdown"])
            self.assertIn("Tracked Active Items", pack["markdown"])
            self.assertIn("ống tre sau giàn phơi", pack["markdown"])
            self.assertIn("Unresolved Recent Hooks", pack["markdown"])
            self.assertIn("lenh-bai-chu-lieu", pack["markdown"])

        ticks = find_habit_ticks(
            {
                4: "hắn ghi nhớ rồi gạt đi, không đếm lại",
                5: "hắn chỉ ghi nhớ rồi gạt đi",
                6: "lại ghi nhớ rồi gạt đi lần nữa",
            },
            min_total=3,
            min_chapters=3,
        )
        self.assertTrue(any(t["phrase"] == "ghi nhớ rồi gạt đi" and t["total"] == 3 for t in ticks))

        # RAW_DAY_LABEL catches leaked JSON day counters without hitting "sáng ngày mai"
        raw_res = analyze_chapter_prose("Sáng ngày sáu, hắn rời đi. Đêm ngày mười ba mưa rơi.", ancient=True)
        self.assertIn("RAW_DAY_LABEL", raw_res["flags"])
        self.assertEqual(raw_res["raw_day_labels"], ["Sáng ngày sáu", "Đêm ngày mười ba"])
        nat_res = analyze_chapter_prose("Sáng hôm sau trời tạnh, sáng ngày mai lên đường.", ancient=True)
        self.assertNotIn("RAW_DAY_LABEL", nat_res["flags"])

        # MYSTERY CAP appears in L2 when > 6 unhinted open threads accumulate
        dbp2 = self._mem_db()
        with open_story_db(dbp2) as db:
            init_db(db, title="MysteryCapTest", genre="xianxia")
            for i in range(1, 8):
                append_event(db, chapter=i, event_type="thread_open", subject_id=f"mystery-{i}", payload={"title": f"Bí ẩn {i}"})
            rebuild_projections(db)
            pack = assemble_context_pack(db, chapter=8)
            self.assertIn("[MYSTERY CAP]", pack["markdown"])
            self.assertIn("natural time phrases", pack["markdown"])

    def test_stitch_timeline_boundary_echo_balance_and_verbatim_critic_quotes(self):
        # 1. Intra-chapter backward timeline jump, duplicate beat, and checklist leak
        bad_stitch = (
            "# Chương 10: Vòng thi\n\n"
            "Lượt chiều bắt đầu khi gió thổi mạnh qua sân đá, mọi người im lặng chờ đợi hồi chuông đầu tiên.\n\n"
            "Đám đông reo hò, tiểu đệ nhảy lên vui mừng, chưởng quỹ cười chảy nước mắt bên hiên gỗ.\n\n"
            "Người đứng đầu reo lớn, đám đông reo hò, tiểu đệ nhảy lên vui mừng, chưởng quỹ cười chảy nước mắt.\n\n"
            "Buổi trưa nghỉ thi, đối thủ bước tới trao gói bánh và dặn dò đừng để tiếng lạ làm rối.\n\n"
            "Lý do rõ ràng, không liên quan tới vụ việc chính, nên hắn yên tâm gật đầu."
        )
        res = analyze_chapter_prose(bad_stitch, ancient=True)
        self.assertIn("TIMELINE_JUMP_BACK", res["flags"])
        self.assertIn("DUPLICATE_PARAGRAPH_BEAT", res["flags"])
        self.assertIn("CHECKLIST_LEAK", res["flags"])

        # Natural forward chronology + new-day reset must NOT false-positive
        good_flow = (
            "# Chương 2: Hành trình\n\n"
            "Sáng sớm trời quang, hắn lên đường qua cầu đá.\n\n"
            "Buổi trưa dừng chân bên quán nước, mua một bát canh nóng.\n\n"
            "Buổi chiều trời đổ bóng dài trên sườn núi, gió bắt đầu lạnh hơn.\n\n"
            "Đêm xuống hắn dựng lều tránh gió, nghe tiếng suối róc rách dưới khe.\n\n"
            "Sáng hôm sau trời tạnh hẳn, hắn tiếp tục đi lên đỉnh dốc."
        )
        good_res = analyze_chapter_prose(good_flow, ancient=True)
        self.assertNotIn("TIMELINE_JUMP_BACK", good_res["flags"])
        self.assertNotIn("DUPLICATE_PARAGRAPH_BEAT", good_res["flags"])

        # 2. Cross-chapter verbatim boundary echo
        echoes = find_boundary_echo({
            3: '# Chương 3: Dưới cầu\n\nGió thổi mạnh. "Vật ấy." Hắn nói khẽ. "Nó ở dưới kia."',
            4: '# Chương 4: Xuống vực\n\n"Vật ấy." Nhân vật chính nói khẽ. "Nó ở dưới kia."\n\nHắn buộc dây vào lan can.',
            5: '# Chương 5: Trở về\n\nSân tập đông nghịt người chờ xem kết quả sáng nay.',
        })
        self.assertEqual(len(echoes), 1)
        self.assertEqual((echoes[0]["from_ch"], echoes[0]["to_ch"]), (3, 4))

        # 3. Verbatim quote enforcement in critic_report
        ch_md = "Một câu văn thật xuất hiện trong chương mẫu ở chân núi."
        rep_bad_q = {
            "chapter": 1, "pass": True,
            "scores": {"pacing": 4, "prose": 4, "continuity": 4, "voice": 4, "hook": 4, "payoff_balance": 4},
            "issues": [{"quote": "xuất hiện trong chương mẫu dưới chân núi", "fix_hint": "viết chặt hơn"}],
            "logic_audit": {k: {"ok": True, "note": "đã đối chiếu"} for k in LOGIC_AUDIT_KEYS},
            "model": "muse",
        }
        chk_bad = validate_critic_report(rep_bad_q, strict_craft=True, require_logic_audit=True, chapter_text=ch_md)
        self.assertFalse(chk_bad["ok"])
        self.assertTrue(any("not verbatim" in e for e in chk_bad["errors"]))

        rep_ok_q = {**rep_bad_q, "issues": [{"quote": "chương mẫu ở chân núi", "fix_hint": "viết chặt hơn"}]}
        self.assertTrue(validate_critic_report(rep_ok_q, strict_craft=True, require_logic_audit=True, chapter_text=ch_md)["ok"])

        # 4. Planned spend INSUFFICIENT_BALANCE + due_day countdown & OVERDUE warning
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db, title="MathGateTest", genre="xianxia")
            append_event(db, chapter=1, story_day=1.0, event_type="char_register", subject_id="mc", payload={"name": "MC", "balance": 179})
            append_event(db, chapter=1, story_day=1.0, event_type="commitment_add", subject_id="exam-day", payload={"text": "Hạn mở khảo hạch", "due_ch": 10, "due_day": 4.0})
            rebuild_projections(db)

            plan_chk = validate_chapter_plan(
                db, chapter=7, story_day=6.0,
                planned_spend=[{"char_id": "mc", "amount": 600, "note": "bid 10 quan"}],
            )
            self.assertEqual(plan_chk["exit_code"], 2)
            codes = {x["code"] for x in plan_chk["issues"]}
            self.assertIn("INSUFFICIENT_BALANCE", codes)
            self.assertIn("COMMITMENT_OVERDUE_DAY", codes)

            pack = assemble_context_pack(db, chapter=7, active_chars=["mc"])
            self.assertIn("Current Story Day", pack["markdown"])
            self.assertIn("due in 3d", pack["markdown"])
            self.assertIn("Stitch & Chronology Rule", pack["markdown"])
            self.assertIn("Subtext & Canon Math Rule", pack["markdown"])

    def test_spend_per_character_and_invalid_inputs(self):
        with open_story_db(self._mem_db()) as db:
            init_db(db)
            for cid in ("a", "b"):
                append_event(db, chapter=1, event_type="char_register", subject_id=cid,
                             payload={"name": cid, "balance": 100})
            rebuild_projections(db)
            def check(*items):
                return validate_chapter_plan(db, chapter=2, planned_spend=list(items))
            spend = {"char_id": "a", "amount": 60}
            self.assertTrue(check(spend, dict(spend, char_id="b"))["ok"])
            self.assertTrue(check(spend, dict(spend, amount=40))["ok"])
            self.assertEqual(check(spend, spend)["issues"][0]["planned_amount"], 120)
            for invalid in (None, {}, dict(spend, char_id="unknown"), dict(spend, amount=-1),
                            dict(spend, amount=True), dict(spend, amount=float("nan"))):
                self.assertEqual(check(invalid)["exit_code"], 2)

    def test_strict_critic_needs_verifiable_chapter(self):
        dbp = self._mem_db()
        report = {"chapter": 3, "pass": True, "scores": dict.fromkeys(
            ("pacing", "prose", "continuity", "voice", "hook", "payoff_balance"), 4),
            "issues": [], "model": "muse"}
        for value in ("false", 1, None):
            self.assertFalse(validate_critic_report({**report, "pass": value})["ok"])
        fp = dbp.with_name("critic.json")
        fp.write_text(json.dumps(report))
        args = ["critic-save", str(dbp), str(fp), "--strict-craft"]
        with redirect_stdout(io.StringIO()):
            self.assertEqual(main(args), 2)
            for name, body, code in [("chuong-002.md", "Cửa mở.", 2),
                                     ("chuong-003.md", " ", 2), ("chuong-003.md", "Cửa mở.", 0)]:
                md = dbp.with_name(name)
                md.write_text(body, encoding="utf-8")
                self.assertEqual(main(args + ["--chapter-md", str(md)]), code)

    def test_sang_van_optional_rolling_payoff(self):
        with open_story_db(self._mem_db()) as db:
            init_db(db, genre="xianxia")
            for n in (1, 2):
                append_event(db, chapter=n, event_type="chapter_pacing",
                             payload={"conflict_type": "social", "is_payoff": False})
            rebuild_projections(db)
            self.assertEqual(validate_chapter_plan(db, chapter=3)["exit_code"], 0)
            db.execute("INSERT INTO meta VALUES('pacing_profile','sang-van')")
            self.assertIn("Sảng văn", assemble_context_pack(db, chapter=3)["markdown"])
            self.assertEqual(validate_chapter_plan(db, chapter=3, is_payoff=True)["exit_code"], 0)
            result = validate_chapter_plan(db, chapter=3)
            self.assertEqual(result["exit_code"], 3)
            self.assertEqual(result["issues"][0]["code"], "SANG_VAN_PAYOFF_DUE")
            self.assertEqual(validate_chapter_plan(db, chapter=4)["issues"][0]["code"], "PACING_HISTORY_GAP")

    def test_context_cli_uses_previous_tail_and_current_beat(self):
        dbp = self._mem_db()
        with open_story_db(dbp) as db:
            init_db(db)
        md = dbp.with_name("chuong-001.md")
        md.write_text("A" * 1400 + "Kết chương", encoding="utf-8")
        beat = dbp.with_name("beat.json")
        beat.write_text(json.dumps({"chapter": 2, "beat_summary": "Mở cửa"}))
        args = ["context-pack", str(dbp), "--chapter", "2", "--previous-md", str(md), "--beat-json", str(beat)]
        with redirect_stdout(io.StringIO()) as out:
            self.assertEqual(main(args), 0)
            context = json.loads(out.getvalue())["markdown"]
            self.assertIn("Kết chương", context)
            self.assertIn("Mở cửa", context)
            self.assertNotIn("A" * 1200, context)
            beat.write_text("{}")
            self.assertEqual(main(args), 2)


if __name__ == "__main__":
    unittest.main()

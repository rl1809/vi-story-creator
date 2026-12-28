import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from longform import (LOGIC_AUDIT_KEYS, BEAT_AUDIT_KEYS, REQUIRED_CRAFT_SCORES,
                      assemble_context_pack, open_story_db, validate_arc_outline)
from longform.cli import main
from longform.craft import LENSES
from longform.chronology import check_lifespans
from longform.genres import PACKS, suggest

SPEC = dict(lenses=["drama", "mystery"], promise="Bí mật gia đình", reader_test="Ai đang che giấu ai?",
            pressure="Mẹ muốn giữ nhà", payoff_window=3, ancient=False)


def packet(n):
    a = f"Tôi lên ô tô chuyến {n} về quê."
    b = f"Mẹ đã bán căn nhà số {n}."
    c = f"Đó là chữ ký của người thứ {n}."
    audit = lambda keys: {k: {"ok": True, "note": "Đối chiếu"} for k in keys}
    beat = dict(chapter=n, beat_summary="Về quê", choice="Về", alternative="Ở", consequence="Lỡ thi",
                emotion_in="Hy vọng", emotion_out="Sốc", pressure_goal="Giữ nhà", response="Giấu thư",
                ending="tin xấu", beat_audit=audit(BEAT_AUDIT_KEYS))
    if n == 1:
        beat.update(seed="Chữ ký", due=2)
    else:
        beat.update(paid="Chữ ký")
    reader = dict(promise_effect="Bức thư", consequence="Mất nhà", emotional_turn="Bất ngờ", resistance="Giấu thư",
                  weak_spot="Về quá nhanh", next_question="Tại sao?", choice_quote=a, turn_quote=b, payoff_quote=c,
                  scores=dict.fromkeys("promise agency emotion opposition payoff engagement".split(), 4))
    reader["continue"] = True
    critic = {"chapter": n, "pass": True, "scores": dict.fromkeys(REQUIRED_CRAFT_SCORES, 4), "issues": [],
              "logic_audit": audit(LOGIC_AUDIT_KEYS), "model": "test", "reader": reader}
    return dict(beat=beat, canon=dict(chapter=n, conflict_type="family", is_payoff=n > 1), critic=critic,
                summary=b, events=[dict(chapter=n, event_type="char_move", subject_id="mc", evidence_quote=a,
                                         payload={"location": "quê"})]), "\n\n".join((a, b, c))


class Review(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.db = str(self.root / "story.sqlite3")
        self.call("profile-set", SPEC)

    def call(self, name, data, *args, fail=False):
        fp = self.root / "data.json"
        fp.write_text(json.dumps(data))
        with redirect_stdout(io.StringIO()) as out:
            result = main([name, self.db, str(fp) if data else str(self.root), *args])
        self.assertEqual(result, 2 if fail else 0, out.getvalue())
        return json.loads(out.getvalue())

    def submit(self, n, change=None, fail=False):
        data, text = packet(n)
        if change:
            change(data)
        path = self.root / f"chuong-{n:03d}.md"
        path.write_text(text)
        self.call("finalize-chapter", data, str(path), fail=fail)
        return path

    def test_every_longform_pack_has_a_usable_reader_question(self):
        directory = Path(__file__).resolve().parents[1] / "skills/story-long-write/references/genre-styles"
        self.assertEqual(set(PACKS), {p.stem for p in directory.glob("*.md")})
        for pack in PACKS:
            self.call("profile-set", {**SPEC, **suggest(pack)})

    def test_profile_prevents_partial_writes_and_detects_drift(self):
        self.submit(1)
        for args in (["meta-set", self.db, "reader_contract", "{}"],
                     ["emit-events", self.db], ["critic-save", self.db, "missing.json"]):
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main(args), 2)
        with open_story_db(self.db) as db:
            db.execute("DELETE FROM chapter_pacing")
        self.call("audit-book", None, "--count", "1", fail=True)

    def test_muse_payload_aliases_survive_replay(self):
        def add_events(data):
            event = data["events"][0]
            for kind, value in (("fact_assert", {"fact": "Dữ kiện cũ"}),
                                ("relation_change", {"change": "Từ chối ký hợp đồng"}),
                                ("commitment_add", {"commitment": "Trả nhà", "due_ch": 1})):
                data["events"].append(dict(event, event_type=kind, object_id="mẹ", payload=value))
        self.submit(1, add_events)
        with open_story_db(self.db) as db:
            self.assertEqual(db.execute("SELECT text FROM facts").fetchone()[0], "Dữ kiện cũ")
            ctx = assemble_context_pack(db, chapter=2, active_chars=["mc"])["markdown"]
            self.assertIn("Từ chối ký hợp đồng", ctx)
            self.assertIn("Trả nhà", ctx)
        self.assertIn("commitment", str(self.call("audit-book", None, "--count", "1")["warnings"]))

    def test_historical_actions(self):
        limits = {"abc": {"born": 1960, "died": 2003, "aliases": ["ông Hòa", "bố em"]}}
        for phrase, year in [("Năm hai nghìn lẻ sáu, bố em xin nghỉ.", 2006),
                             ("Năm 1959, ông Hòa đi xa.", 1959),
                             ("Năm một nghìn chín trăm năm mươi mốt, ông Hòa về.", 1951)]:
            self.assertEqual(check_lifespans(phrase, limits)[0]["year"], year)
        self.assertEqual(check_lifespans("Năm 2003, bố em xin nghỉ.", limits), [])
        past = "Năm 2010, gia đình dọn đi. Ông Hòa đã qua đời trước đó nhiều năm."
        self.assertEqual(check_lifespans(past, limits), [])
        self.assertTrue(check_lifespans(past + " Ông Hòa lái xe.", limits))

    def test_serial_and_hash(self):
        path = self.submit(1)
        with open_story_db(self.db) as db:
            ctx = assemble_context_pack(db, chapter=2)["markdown"]
            self.assertIn("Chữ ký", ctx)
            for field in ("resistance", "weak_spot", "consequence"):
                self.assertIn(packet(1)[0]["critic"]["reader"][field], ctx)
            self.assertNotIn("Last golden finger", ctx)
        self.submit(2, lambda d: d["beat"].update(paid="other"), True)
        self.submit(2)
        self.assertFalse(self.call("audit-book", None, "--count", "2")["pending"])
        path.write_text("Changed.")
        self.call("audit-book", None, "--count", "2", fail=True)

    def test_reject_and_rollback(self):
        self.submit(1, lambda d: d["critic"]["reader"].update({"continue": False}), True)
        self.submit(1, lambda d: d["critic"]["reader"].update(choice_quote="Không có câu này"), True)
        self.submit(1, lambda d: d["critic"]["reader"]["scores"].update(agency=2), True)
        self.submit(1, lambda d: d["events"].append({"chapter": 1, "event_type": "bad"}), True)
        with open_story_db(self.db) as db:
            for table in ("chapter_reviews", "events", "summaries", "critic_reports"):
                self.assertEqual(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0], 0)
        self.submit(1)

    def test_lenses_and_era(self):
        for key, line in LENSES.items():
            self.call("profile-set", dict(SPEC, lenses=[key]))
            with open_story_db(self.db) as db:
                self.assertIn(line, assemble_context_pack(db, chapter=1)["markdown"])
        self.call("profile-set", dict(SPEC, ancient=True))
        self.submit(1, fail=True)
        self.assertTrue(validate_arc_outline("Mục tiêu, đối lực, lời hứa độc giả, chuyển biến, không gian, cao trào.",
                                             min_words=5)["ok"])

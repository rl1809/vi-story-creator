"""Tests for pure-Muse quality upgrades: AB/BA rollback gate, critique cap & genre guard,
evidence timeline graph, stutter calibration, and opening preflight gate."""
import json
import tempfile
import unittest
from pathlib import Path

from longform import (
    analyze_chapter_prose,
    prepare_ab_gate,
    resolve_ab_gate,
    validate_critique_packet,
    validate_evidence_timeline,
)
from longform.production import preflight_opening


class TestPureMuseUpgrades(unittest.TestCase):
    def test_stutter_allows_chi_chi_and_single_callback_phrase(self):
        ok_txt = (
            "Quân, con trai ông Căn, chỉ chỉ tay và bảo phòng thờ để nguyên tới lễ giỗ.\n\n"
            "Thuyền trưởng Hải đứng sau Sơn nói chắc nịch rằng không ai rời tàu qua cầu thang mạn.\n\n"
            "Gió cảng thổi mùi muối nồng vào khoang mũi, cần cẩu dừng nghỉ từ lúc trời hửng.\n\n"
            "Bác bảo vệ ngồi lật sổ đăng ký khách bến, ngón tay dính mực xanh lem ra mép giấy.\n\n"
            "Người đàn bà bán cơm hộp kê ghế nhựa sát cột đèn, chờ công nhân tan ca sớm.\n\n"
            "Chiếc xuồng kéo cũ neo sát bờ đá rêu, dây thừng ẩm lạnh rung theo từng đợt sóng.\n\n"
            "Sơn cúi xuống xem vết dầu đen gần miệng cống, nghe tiếng ống xả vọng lên đục.\n\n"
            "Bầu trời phía đông sáng hẳn lên, mái tôn kho hàng phản chiếu ánh nắng gắt.\n\n"
            "Hải khép sổ trực lại, tiếng bìa cứng khô khốc, nhắc không ai rời tàu qua cầu thang mạn."
        )
        res = analyze_chapter_prose(ok_txt, ancient=False)
        self.assertNotIn("STUTTER_TYPO", res["flags"])
        self.assertNotIn("DUPLICATE_PARAGRAPH_BEAT", res["flags"])

        # True stutter typos must still be flagged
        bad_res = analyze_chapter_prose("Lá lá rơi đầy sân, linh linh khí chấn động.", ancient=True)
        self.assertIn("STUTTER_TYPO", bad_res["flags"])

    def test_preflight_opening_blocks_strict_flags(self):
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.md"
            bad = Path(td) / "bad.md"
            good.write_text("# Chương 1\n\nCô chỉ chỉ tay về phía cổng gỗ cũ.", encoding="utf-8")
            bad.write_text("# Chương 1\n\nLá lá rơi xuống trước cổng như đã kể ở trên.", encoding="utf-8")
            self.assertEqual(preflight_opening(good)["flags"], [])
            with self.assertRaises(ValueError):
                preflight_opening(bad)

    def test_evidence_timeline_catches_premature_view_and_expired_code(self):
        graph = {
            "artifacts": [
                {"id": "video-1", "created_at": "D1 16:00", "discovered_at": "D1 15:40"},
                {"id": "code-9", "created_at": "12:00", "expires_at": "12:10"},
            ],
            "knowledge": [{"actor": "Son", "artifact_id": "code-9", "knows_from": "12:05"}],
            "claims": [
                {"artifact_id": "video-1", "action": "viewed", "at": "D1 15:50"},
                {"artifact_id": "code-9", "action": "used", "at": "17:30", "actor": "Son"},
                {"artifact_id": "code-9", "action": "cited", "at": "12:02", "actor": "Son"},
            ],
        }
        res = validate_evidence_timeline(graph)
        codes = {x["code"] for x in res["issues"]}
        self.assertEqual(res["exit_code"], 2)
        self.assertIn("VIEWED_BEFORE_CREATED", codes)
        self.assertIn("USED_AFTER_EXPIRY", codes)
        self.assertIn("CITED_BEFORE_KNOWING", codes)

        ok_graph = {
            "artifacts": [{"id": "code-9", "created_at": "12:00", "expires_at": "12:10"}],
            "knowledge": [{"actor": "Son", "artifact_id": "code-9", "knows_from": "12:02"}],
            "claims": [{"artifact_id": "code-9", "action": "used", "at": "12:08", "actor": "Son"}],
        }
        self.assertTrue(validate_evidence_timeline(ok_graph)["ok"])

    def test_genre_guard_caps_critique_and_protects_beats(self):
        draft = "Cái ghế mang tên Linh vẫn đứng giữa nhà. Tiếng gõ ngừng sát sau gáy cô."
        edited_bad = "Linh quay lại chụp ảnh hiện trường và gửi cho đồng nghiệp xác minh họ tên."
        pkt = {
            "issues": [
                {"quote": "Tiếng gõ ngừng", "fix_hint": "chụp ảnh gửi đồng nghiệp để kiểm chứng ngay cuối chương"},
                *[
                    {"quote": f"q{i}", "fix_hint": "sửa thêm chi tiết phụ"}
                    for i in range(5)
                ],
            ],
            "protected_beats": ["Tiếng gõ ngừng sát sau gáy cô"],
        }
        res = validate_critique_packet(pkt, genre="horror", draft_text=draft, edited_text=edited_bad, max_items=5)
        codes = {x["code"] for x in res["issues"]}
        self.assertEqual(res["exit_code"], 2)
        self.assertIn("CRITIQUE_OVER_ITEM_CAP", codes)
        self.assertIn("GENRE_DRIFT_EDIT", codes)
        self.assertIn("PROTECTED_BEAT_BROKEN", codes)

        comedy_bad = {"issues": [{"quote": "Sổ nợ", "fix_hint": "nên đối chiếu doanh thu và lập hợp đồng chi tiết"}], "protected_beats": []}
        self.assertIn("GENRE_DRIFT_EDIT", {x["code"] for x in validate_critique_packet(comedy_bad, genre="comedy")["issues"]})

        ok_pkt = {"issues": [{"quote": "Cái ghế", "fix_hint": "cắt bớt một tính từ thừa"}], "protected_beats": ["Tiếng gõ ngừng sát sau gáy cô"]}
        self.assertTrue(validate_critique_packet(ok_pkt, genre="horror", draft_text=draft, edited_text=draft)["ok"])

    def test_ab_ba_gate_accepts_only_consistent_winner_and_rolls_back_bias(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            a_md = root / "draft.md"
            b_md = root / "edit.md"
            a_md.write_text("Tiếng gõ ngừng ngay sau gáy Linh trong bóng tối đặc quánh.", encoding="utf-8")
            b_md.write_text("Linh ghi giờ vào sổ tay rồi gửi đồng nghiệp kiểm chứng nguồn gốc.", encoding="utf-8")
            gate = root / "ab"
            prepare_ab_gate(gate, a_md, b_md, genre="horror")
            key = json.loads((gate / "khoa.json").read_text(encoding="utf-8"))

            def vote_for(rname, orig_target, judge):
                disp = "X" if key["rounds"][rname]["X"] == orig_target else "Y"
                txt = (gate / rname / f"{disp}.md").read_text(encoding="utf-8")
                quote = " ".join(txt.split()[:6])
                return {"judge": judge, "winner": disp, "reason": "đúng chất hơn", "quote": quote}

            # Position bias (round1 picks B, round2 picks A) -> INCONSISTENT_ROLLBACK (keeps A)
            r_inc = resolve_ab_gate(gate, vote_for("round1", "B", "j1"), vote_for("round2", "A", "j2"), author_id="writer1")
            self.assertEqual(r_inc["decision"], "INCONSISTENT_ROLLBACK")
            self.assertEqual(r_inc["selected_source"], str(a_md.resolve()))

            # Consistent B wins both -> ACCEPT_B
            r_b = resolve_ab_gate(gate, vote_for("round1", "B", "j1"), vote_for("round2", "B", "j2"), author_id="writer1")
            self.assertEqual(r_b["decision"], "ACCEPT_B")
            self.assertEqual(r_b["selected_source"], str(b_md.resolve()))

            # Author self-judging blocked
            with self.assertRaises(ValueError):
                resolve_ab_gate(gate, vote_for("round1", "A", "writer1"), vote_for("round2", "A", "j2"), author_id="writer1")

    def test_dash_dialogue_counted_and_masked_in_ancient_mode(self):
        prose = (
            "— Anh đi đâu vậy?\n\n"
            "— Ta ra bến sớm, — hắn đáp.\n\n"
            "— Chừng nào anh quay lại?\n\n"
            "— Tới trưa sẽ về, — hắn nói khẽ rồi khép cửa gỗ."
        )
        res = analyze_chapter_prose(prose, ancient=True)
        self.assertGreater(res["dialogue_ratio"], 0.5)
        self.assertEqual(res["modern_narration_pronouns"], 0)
        self.assertNotIn("MODERN_NARRATION_PRONOUN", res["flags"])


if __name__ == "__main__":
    unittest.main()

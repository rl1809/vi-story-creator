"""Genre-aware critique cap, anti-drift guardrails, and protected-beat preservation.

Prevents the audit-bloat failure mode observed in single-model revision loops where
30 KB critique essays push comedy into contract accounting or push horror into
post-hook bureaucratic verification.
"""
from __future__ import annotations

import re

from .editorial import evidence

GENRE_GUARDRAILS = {
    "comedy": {
        "rule": "Cấm giải quyết hoặc đặt cao trào bằng đọc sổ, đối chiếu doanh thu, hợp đồng hay hòa giải minh bạch; mỗi thỏa thuận phải đẻ hiểu lầm hoặc rắc rối mới.",
        "drift_patterns": (
            ("ledger_climax", re.compile(r"(?:đối chiếu doanh thu|đọc lại sổ nợ|đọc lại cam kết|lập hợp đồng chi tiết|minh bạch toàn bộ|ngưỡng hai chữ ký)", re.IGNORECASE | re.UNICODE)),
        ),
    },
    "horror": {
        "rule": "Cấm yêu cầu kiểm chứng hành chính, báo cáo đồng nghiệp hay giải thích rốt ráo ngay sau điểm dừng mở/hình ảnh rợn người.",
        "drift_patterns": (
            ("explain_away_ending", re.compile(r"(?:xử lý ngay.*cuối|kiểm chứng ngay.*ảnh|chụp ảnh gửi|ghi giờ gửi|giải thích rõ luật.*cuối|bỏ chi tiết rợn|làm rõ toàn bộ)", re.IGNORECASE | re.UNICODE)),
        ),
    },
    "romance": {
        "rule": "Cấm thay cảnh đối thoại/va chạm cảm xúc bằng điều tra phụ hoặc thủ tục chứng minh bên ngoài.",
        "drift_patterns": (
            ("investigation_takeover", re.compile(r"(?:chuyển sang điều tra|xác minh giấy tờ thay|bỏ qua phản xạ tình cảm)", re.IGNORECASE | re.UNICODE)),
        ),
    },
    "mystery": {
        "rule": "Chỉ sửa mắt xích sự kiện/thời gian/nguồn biết qua evidence graph; cấm vá bằng lời xác nhận cuối cảnh khi chứng cứ trước đó chưa tồn tại.",
        "drift_patterns": (
            ("patch_by_narration", re.compile(r"(?:thêm câu xác nhận|bổ sung lời kể sau|giải thích lại mốc giờ ở cuối)", re.IGNORECASE | re.UNICODE)),
        ),
    },
}

DEFAULT_MAX_ITEMS = 5
DEFAULT_MAX_WORDS = 1500
WORD_RE = re.compile(r"\w+", re.UNICODE)


def _norm(text: str) -> str:
    return " ".join(WORD_RE.findall(str(text or "").lower()))


def _token_recall(needle: str, haystack: str) -> float:
    nt = set(_norm(needle).split())
    if not nt:
        return 1.0
    ht = set(_norm(haystack).split())
    return len(nt & ht) / len(nt)


def validate_critique_packet(
    packet: dict,
    *,
    genre: str = "",
    draft_text: str | None = None,
    edited_text: str | None = None,
    max_items: int = DEFAULT_MAX_ITEMS,
    max_words: int = DEFAULT_MAX_WORDS,
) -> dict:
    """Validate a focused critique packet against bloat, genre drift, and protected beats.

    Expected keys:
    - `issues`: list of `{quote, fix_hint, severity?}` (`len <= max_items`)
    - `protected_beats`: list of 1–3 verbatim quotes from `draft_text` that edits must preserve
    - `override_protected`: optional bool/list of beat indexes explicitly unlocked due to a hard logic bug
    """
    issues_out: list[dict] = []
    if not isinstance(packet, dict):
        return {"ok": False, "exit_code": 2, "issues": [{"severity": "block", "code": "INVALID_PACKET", "message": "critique packet must be a JSON object"}]}

    def add(severity: str, code: str, message: str, **extra) -> None:
        issues_out.append({"severity": severity, "code": code, "message": message, **extra})

    items = packet.get("issues")
    if not isinstance(items, list):
        add("block", "INVALID_PACKET", "`issues` must be a list")
        items = []

    # 1. Hard budget cap against audit-essay bloat
    if len(items) > int(max_items):
        add(
            "block", "CRITIQUE_OVER_ITEM_CAP",
            f"critique has {len(items)} items > cap {max_items}; focus strictly on top blocking flaws",
            count=len(items), cap=max_items,
        )
    all_text = " ".join(
        str(it.get("quote") or "") + " " + str(it.get("fix_hint") or "")
        for it in items if isinstance(it, dict)
    ) + " " + str(packet.get("summary") or "")
    wc = len(WORD_RE.findall(all_text))
    if wc > int(max_words):
        add(
            "block", "CRITIQUE_OVER_WORD_CAP",
            f"critique has {wc} words > cap {max_words}; trim commentary before editing prose",
            words=wc, cap=max_words,
        )

    # 2. Genre guardrail drift check
    g = str(genre or packet.get("genre") or "").strip().lower()
    guard = GENRE_GUARDRAILS.get(g)
    if guard:
        for idx, it in enumerate(items):
            if not isinstance(it, dict):
                continue
            hint = str(it.get("fix_hint") or "")
            for label, pat in guard["drift_patterns"]:
                if pat.search(hint):
                    add(
                        "block", "GENRE_DRIFT_EDIT",
                        f"issues[{idx}] violates '{g}' guardrail ({label}): {guard['rule']}",
                        genre=g, rule=label, fix_hint=hint[:120],
                    )

    # 3. Protected beats preservation across draft -> edited
    pbeats = packet.get("protected_beats")
    if pbeats is None:
        add("warn", "MISSING_PROTECTED_BEATS", "declare 2–3 `protected_beats` quotes so edits do not flatten the strongest moments")
    elif not isinstance(pbeats, list):
        add("block", "INVALID_PACKET", "`protected_beats` must be a list of verbatim draft quotes")
    else:
        overrides = set(packet.get("override_protected") or [])
        for idx, beat in enumerate(pbeats):
            btxt = str(beat or "").strip()
            if draft_text is not None:
                try:
                    evidence(draft_text, btxt)
                except ValueError:
                    add("block", "INVALID_PROTECTED_BEAT", f"protected_beats[{idx}] not found verbatim in draft: '{btxt[:60]}'")
                    continue
            if edited_text is not None and idx not in overrides:
                norm_e = " ".join(edited_text.split())
                norm_b = " ".join(btxt.split())
                if norm_b not in norm_e and _token_recall(btxt, edited_text) < 0.85:
                    add(
                        "block", "PROTECTED_BEAT_BROKEN",
                        f"protected_beats[{idx}] was removed or rewritten in edited draft: '{btxt[:60]}'",
                        beat_index=idx,
                    )

    blocks = [x for x in issues_out if x["severity"] == "block"]
    warns = [x for x in issues_out if x["severity"] == "warn"]
    return {
        "ok": not blocks,
        "exit_code": 2 if blocks else (3 if warns else 0),
        "genre": g,
        "guardrail": guard["rule"] if guard else "",
        "issue_count": len(items),
        "critique_words": wc,
        "issues": issues_out,
    }

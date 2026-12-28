"""0-token quantitative prose & AI-slop metrics for Vietnamese web-novel chapters.

Computes:
- `dist2`: unique bigram / total bigram ratio (lexical diversity)
- `mattr`: Moving-Average Type-Token Ratio (length-independent richness)
- `burstiness`: coefficient of variation of sentence lengths (std / mean; low = monotonous AI cadence)
- `dialogue_ratio`: fraction of characters inside Vietnamese/standard quote pairs
- `top_repeated_4grams`: exact repeated 4-word phrases (>= 3 occurrences)
- `slop_hits`: cliché/translationese/AI filler phrases counted deterministically
- `slop_score`: composite 0..100 risk score (higher = worse slop / repetition)
"""
from __future__ import annotations

import itertools
import math
import re
from collections import Counter

WORD_RE = re.compile(r"\w+", re.UNICODE)
SENT_SPLIT_RE = re.compile(r"[.!?…\n]+")
DIALOGUE_RE = re.compile(r'["“][^"”\n]+["”]')

DEFAULT_SLOP_PHRASES = (
    "trong lòng dâng lên",
    "một tia sáng lóe lên",
    "không khỏi",
    "bỗng nhiên cảm thấy",
    "bầu không khí trở nên",
    "ánh mắt lóe lên",
    "khóe miệng nhếch lên",
    "một cảm giác khó tả",
    "trái tim đập thình thịch",
    "dường như có điều gì",
    "hít sâu một hơi",
    "thời gian như ngừng trôi",
)

MODERN_NARRATION_PRONOUN_RE = re.compile(
    r"(?<!\w)(?:anh ấy|cô ấy|cậu ấy|chị ấy|anh)(?!\w)",
    re.IGNORECASE | re.UNICODE,
)

ANCIENT_ANACHRONISMS = (
    "dầu máy",
    "điện thoại",
    "ô tô",
    "xe máy",
    "bóng đèn",
    "xi măng",
    "bê tông",
    "cao su",
    "nhựa đường",
    "máy bay",
)

OFFICE_REGISTER_TERMS = (
    "kế hoạch",
    "phân công",
    "thông tin",
    "hiệu quả",
    "kiểm soát",
    "tài nguyên",
    "mục tiêu",
    "ổn định",
    "quy trình",
    "logic",
)

META_TEXT_PATTERNS = (
    ("fourth_wall_ch", re.compile(r"\b(?:mốc\s+)?ch\.\s*\d+\b", re.IGNORECASE | re.UNICODE)),
    ("edit_artifact", re.compile(r"(?:như đã kể|đã kể ở trên|đã viết ở trên|như đã nói ở chương|ở chương trước|ở chương sau)", re.IGNORECASE | re.UNICODE)),
    ("chapter_ref", re.compile(r"\bchương\s+\d+\b", re.IGNORECASE | re.UNICODE)),
)

REDUPLICATIVE_ALLOW = frozenset({
    "dần", "chậm", "từng", "ngày", "đều", "nhẹ", "từ", "khàn", "đau", "sâu", "xa", "lâu",
    "rào", "ầm", "cộc", "rắc", "keng", "khà", "hề", "hì", "lầm", "lẩm", "chầm", "mờ",
    "nhỏ", "đỏ", "đêm", "người", "nơi", "lớp", "đôi", "vài", "hay", "cũng", "đợi", "chờ",
    "lòng", "tay", "tê", "nói", "đi", "run", "lên", "đứng", "để", "tối", "trắng", "lạnh",
    "nóng", "cao", "đầy", "toàn", "càng", "rõ", "sắp", "mãi", "đúng", "quá", "thẳng", "gần",
    "mới", "tự", "nhiều", "ít", "không", "có", "một", "hai", "ba", "bốn", "năm", "sáu",
    "hơn", "lại", "đang", "nhanh", "khẽ", "sớm", "muộn", "trước", "sau", "trên", "dưới",
    "trong", "ngoài", "vòng", "lúc", "chằm", "cười", "lục", "bập", "sầm", "buốt", "thình",
    "vù", "ào", "hùm", "gật", "lắc", "tạch", "vun", "lách", "lộp",
})

STUTTER_RE = re.compile(r"\b([a-zA-ZÀ-ỹ]+)\s+\1\b", re.IGNORECASE | re.UNICODE)
MID_SENTENCE_CAP_RE = re.compile(r",\s+(?:Hắn|Nàng|Ông|Lão|Cậu|Cô|Y)\b", re.UNICODE)
RAW_DAY_LABEL_RE = re.compile(
    r"(?<!\w)(?:sáng|chiều|tối|đêm|trưa)\s+ngày\s+(?:\d+|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười(?:\s+(?:một|hai|ba|bốn|lăm|sáu|bảy|tám|chín))?)\b",
    re.IGNORECASE | re.UNICODE,
)


def _moving_avg_ttr(words: list[str], window: int = 100) -> float:
    if not words:
        return 0.0
    if len(words) <= window:
        return len(set(words)) / len(words)
    total = 0.0
    steps = len(words) - window + 1
    for i in range(steps):
        total += len(set(words[i : i + window])) / window
    return total / steps


def analyze_chapter_prose(
    text: str,
    *,
    slop_phrases: tuple[str, ...] = DEFAULT_SLOP_PHRASES,
    mattr_window: int = 100,
    ancient: bool = False,
) -> dict:
    raw = str(text or "").strip()
    words = [w.lower() for w in WORD_RE.findall(raw)]
    word_count = len(words)
    if word_count == 0:
        return {
            "word_count": 0, "dist2": 0.0, "mattr": 0.0, "burstiness": 0.0,
            "dialogue_ratio": 0.0, "avg_paragraph_words": 0.0,
            "slop_hits": {}, "top_repeated_4grams": [], "slop_score": 100.0, "flags": ["EMPTY_CHAPTER"],
        }

    # Distinct-2 (bigrams)
    if word_count >= 2:
        bigrams = list(itertools.pairwise(words))
        dist2 = len(set(bigrams)) / len(bigrams)
    else:
        dist2 = 1.0

    mattr = _moving_avg_ttr(words, window=mattr_window)

    # Sentence length burstiness (CV = std / mean)
    sent_lens = [len(WORD_RE.findall(s)) for s in SENT_SPLIT_RE.split(raw)]
    sent_lens = [n for n in sent_lens if n > 0]
    if len(sent_lens) >= 2:
        mean_l = sum(sent_lens) / len(sent_lens)
        var = sum((n - mean_l) ** 2 for n in sent_lens) / len(sent_lens)
        burstiness = math.sqrt(var) / mean_l if mean_l > 0 else 0.0
    else:
        burstiness = 0.0

    # Dialogue ratio (chars inside quotes / total chars)
    dlg_chars = sum(len(m.group(0)) for m in DIALOGUE_RE.finditer(raw))
    dialogue_ratio = dlg_chars / max(1, len(raw))

    paras = [p.strip() for p in re.split(r"\n\s*\n", raw) if p.strip()]
    avg_para_words = word_count / max(1, len(paras))

    # Repeated 4-grams (>= 3 times)
    top_4g = []
    if word_count >= 4:
        counts = Counter(" ".join(words[i : i + 4]) for i in range(word_count - 3))
        top_4g = [{"phrase": p, "count": c} for p, c in counts.most_common(10) if c >= 3]

    # Cliché / slop phrase counts
    low_raw = raw.lower()
    slop_hits = {}
    slop_total = 0
    for ph in slop_phrases:
        cnt = low_raw.count(ph.lower())
        if cnt:
            slop_hits[ph] = cnt
            slop_total += cnt

    # Composite slop risk score (0 good .. 100 heavy slop)
    penalty = 0.0
    flags = []
    if dist2 < 0.72:
        penalty += min(30.0, (0.72 - dist2) * 120.0)
        flags.append("LOW_DIST2")
    if mattr < 0.62:
        penalty += min(25.0, (0.62 - mattr) * 100.0)
        flags.append("LOW_MATTR")
    if burstiness < 0.45:
        penalty += min(20.0, (0.45 - burstiness) * 70.0)
        flags.append("LOW_BURSTINESS")
    if slop_total > 0:
        per_1k = slop_total * 1000.0 / word_count
        penalty += min(30.0, per_1k * 4.5)
        if per_1k >= 2.0:
            flags.append("HIGH_SLOP_PHRASES")
    if top_4g and top_4g[0]["count"] >= 5:
        penalty += min(15.0, (top_4g[0]["count"] - 4) * 3.0)
        flags.append("REPEATED_4GRAM")
    if dialogue_ratio < 0.08 and word_count >= 500:
        flags.append("LOW_DIALOGUE")

    modern_narration_pronouns = 0
    anachronisms: dict[str, int] = {}
    office_terms: dict[str, int] = {}
    if ancient:
        narration = DIALOGUE_RE.sub(" ", raw)
        modern_narration_pronouns = len(MODERN_NARRATION_PRONOUN_RE.findall(narration))
        if modern_narration_pronouns >= 3:
            penalty += min(10.0, modern_narration_pronouns * 0.25)
            flags.append("MODERN_NARRATION_PRONOUN")
        for term in ANCIENT_ANACHRONISMS:
            cnt = low_raw.count(term)
            if cnt:
                anachronisms[term] = cnt
        if anachronisms:
            penalty += min(10.0, sum(anachronisms.values()) * 3.0)
            flags.append("ANACHRONISM")
        for term in OFFICE_REGISTER_TERMS:
            cnt = len(re.findall(r"(?<!\w)" + re.escape(term) + r"(?!\w)", low_raw, re.UNICODE))
            if cnt:
                office_terms[term] = cnt
        if office_terms:
            flags.append("OFFICE_REGISTER")

    # Meta-text / 4th-wall leaks (exclude markdown title line `# Chương N`)
    body_lines = raw.splitlines()
    if body_lines and re.match(r"^\s*#\s*chương\s+\d+", body_lines[0], re.IGNORECASE):
        body_no_title = "\n".join(body_lines[1:])
    else:
        body_no_title = raw
    meta_text_hits: list[str] = []
    for label, pat in META_TEXT_PATTERNS:
        for m in pat.finditer(body_no_title):
            meta_text_hits.append(f"{label}:{m.group(0)}")
    if meta_text_hits:
        penalty += min(25.0, len(meta_text_hits) * 10.0)
        flags.append("META_TEXT")

    # Adjacent word stutter typos (excluding Vietnamese reduplicatives)
    stutter_typos: list[str] = []
    for m in STUTTER_RE.finditer(body_no_title):
        w = m.group(1).lower()
        if w not in REDUPLICATIVE_ALLOW and len(w) >= 2:
            stutter_typos.append(m.group(0))
    if stutter_typos:
        penalty += min(10.0, len(stutter_typos) * 2.0)
        flags.append("STUTTER_TYPO")

    # Mid-sentence capitalized pronouns (e.g. `, Nàng ghi`)
    mid_sentence_caps = [m.group(0) for m in MID_SENTENCE_CAP_RE.finditer(body_no_title)]
    if mid_sentence_caps:
        flags.append("MID_SENTENCE_CAP")

    # Raw JSON day-counter leaks in narration (e.g. `Sáng ngày sáu`)
    raw_day_labels = [m.group(0) for m in RAW_DAY_LABEL_RE.finditer(body_no_title)] if ancient else []
    if raw_day_labels:
        flags.append("RAW_DAY_LABEL")

    return {
        "word_count": word_count,
        "dist2": round(dist2, 4),
        "mattr": round(mattr, 4),
        "burstiness": round(burstiness, 4),
        "dialogue_ratio": round(dialogue_ratio, 4),
        "avg_paragraph_words": round(avg_para_words, 1),
        "modern_narration_pronouns": modern_narration_pronouns,
        "anachronisms": anachronisms,
        "office_terms": office_terms,
        "meta_text_hits": meta_text_hits,
        "stutter_typos": stutter_typos,
        "mid_sentence_caps": mid_sentence_caps,
        "raw_day_labels": raw_day_labels,
        "slop_hits": slop_hits,
        "top_repeated_4grams": top_4g,
        "slop_score": round(min(100.0, penalty), 1),
        "flags": flags,
    }


def find_habit_ticks(
    chapters: dict[int, str],
    *,
    phrases: tuple[str, ...] = (
        "gõ nhịp", "cười hiền", "nheo mắt", "tiền trao cháo múc",
        "nửa chiếc bánh", "khóe môi cong", "lạnh buốt", "nóng rát",
        "ghi nhớ rồi gạt đi", "ghi nhớ con số", "không đếm lại",
        "tính một lần trong đầu",
    ),
    min_total: int = 8,
    min_chapters: int = 3,
) -> list[dict]:
    """Detect overused signature ticks/props/catchphrases across a cluster of chapters."""
    hits = []
    for ph in phrases:
        low_ph = ph.lower()
        total = 0
        chs = []
        for ch_num, raw in sorted(chapters.items()):
            cnt = str(raw or "").lower().count(low_ph)
            if cnt:
                total += cnt
                chs.append(int(ch_num))
        if total >= min_total and len(chs) >= min_chapters:
            hits.append({"phrase": ph, "total": total, "chapters": chs})
    hits.sort(key=lambda x: (-x["total"], x["phrase"]))
    return hits


def find_cross_chapter_repeats(
    chapters: dict[int, str],
    *,
    n: int = 5,
    min_chapters: int = 3,
    limit: int = 20,
) -> list[dict]:
    """Find exact n-grams appearing in at least `min_chapters` distinct chapters."""
    gram_chapters: dict[str, set[int]] = {}
    for ch_num, raw in sorted(chapters.items()):
        words = [w.lower() for w in WORD_RE.findall(str(raw or ""))]
        if len(words) < n:
            continue
        seen = {" ".join(words[i : i + n]) for i in range(len(words) - n + 1)}
        for gram in seen:
            gram_chapters.setdefault(gram, set()).add(int(ch_num))
    hits = [
        {"phrase": gram, "count": len(chs), "chapters": sorted(chs)}
        for gram, chs in gram_chapters.items()
        if len(chs) >= min_chapters
    ]
    hits.sort(key=lambda x: (-x["count"], x["phrase"]))
    return hits[:limit]

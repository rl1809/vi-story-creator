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
DASH_DIALOGUE_LINE_RE = re.compile(r'^\s*[—–]\s*(.+)$', re.MULTILINE)


def _extract_dialogue_spans(raw: str) -> tuple[int, str]:
    """Return `(total_dialogue_chars, text_without_dialogue)` for quotes and dash lines."""
    spans: list[tuple[int, int]] = []
    for m in DIALOGUE_RE.finditer(raw):
        spans.append((m.start(), m.end()))
    for m in DASH_DIALOGUE_LINE_RE.finditer(raw):
        # Match full dash-introduced dialogue line (including trailing speech unless split by attribution)
        # Keep lines outside quotes to avoid double counting.
        ls, le = m.start(), m.end()
        if any(a <= ls and le <= b for a, b in spans):
            continue
        spans.append((ls, le))
    spans.sort()
    merged: list[tuple[int, int]] = []
    for s, e in spans:
        if merged and s <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))
    dlg_chars = sum(e - s for s, e in merged)
    parts: list[str] = []
    cur = 0
    for s, e in merged:
        parts.append(raw[cur:s])
        parts.append(" ")
        cur = e
    parts.append(raw[cur:])
    return dlg_chars, "".join(parts)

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
    "vù", "ào", "hùm", "gật", "lắc", "tạch", "vun", "lách", "lộp", "chỉ",
})

STUTTER_RE = re.compile(r"\b([a-zA-ZÀ-ỹ]+)\s+\1\b", re.IGNORECASE | re.UNICODE)
MID_SENTENCE_CAP_RE = re.compile(r",\s+(?:Hắn|Nàng|Ông|Lão|Cậu|Cô|Y)\b", re.UNICODE)
RAW_DAY_LABEL_RE = re.compile(
    r"(?<!\w)(?:sáng|chiều|tối|đêm|trưa)\s+ngày\s+(?:\d+|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười(?:\s+(?:một|hai|ba|bốn|lăm|sáu|bảy|tám|chín))?)\b",
    re.IGNORECASE | re.UNICODE,
)

CHECKLIST_LEAK_RE = re.compile(
    r"(?:lý do rõ ràng,\s*không liên quan|giải trình hợp lý|nhằm tránh lỗ hổng|tránh trùng lặp|để người đọc dễ)",
    re.IGNORECASE | re.UNICODE,
)

# Paragraph-opening time-of-day anchors (within a single story day)
NEW_DAY_RESET_RE = re.compile(
    r"^\s*(?:tờ mờ\s+)?(?:sáng|trời sáng|ngày|đêm)\s+hôm sau\b|^\s*hôm sau\b|^\s*qua một đêm\b|^\s*tới sáng\b",
    re.IGNORECASE | re.UNICODE,
)
TIME_PHASE_OPENERS = (
    (0, re.compile(r"^\s*(?:sáng sớm|buổi sáng|từ sáng|sớm hôm ấy|sáng nay|lúc trời chưa tỏ|khi trời còn mờ sáng)\b", re.IGNORECASE | re.UNICODE)),
    (1, re.compile(r"^\s*(?:buổi trưa|giữa trưa|lúc trưa|giờ ngọ|nghỉ trưa)\b", re.IGNORECASE | re.UNICODE)),
    (2, re.compile(r"^\s*(?:buổi chiều|lượt chiều|đầu chiều|xế chiều|chiều hôm ấy|chiều nay|sau giờ ngọ|chiều muộn)\b", re.IGNORECASE | re.UNICODE)),
    (3, re.compile(r"^\s*(?:buổi tối|chập tối|tối hôm ấy|tối ấy|đêm xuống|đêm ấy|lúc nửa đêm|nửa đêm)\b", re.IGNORECASE | re.UNICODE)),
)
FLASHBACK_CUE_RE = re.compile(
    r"(?:hồi tưởng|nhớ lại|trước đó|hôm trước|mấy năm trước|năm xưa|hôm qua|đêm qua|sáng qua)",
    re.IGNORECASE | re.UNICODE,
)

STRICT_BLOCK_FLAGS = (
    "META_TEXT",
    "ANACHRONISM",
    "STUTTER_TYPO",
    "DUPLICATE_PARAGRAPH_BEAT",
    "TIMELINE_JUMP_BACK",
)


def _strip_title_line(raw: str) -> str:
    body_lines = str(raw or "").splitlines()
    if body_lines and re.match(r"^\s*#\s*chương\s+\d+", body_lines[0], re.IGNORECASE):
        return "\n".join(body_lines[1:])
    return str(raw or "")


def _detect_timeline_jumps(body_no_title: str) -> list[str]:
    """Detect unmistakable backward/repeated time-of-day jumps inside one chapter."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", body_no_title) if p.strip()]
    hits: list[str] = []
    max_phase = -1
    max_label = ""
    seen_openers: dict[int, tuple[int, str]] = {}
    for idx, p in enumerate(paras):
        head = p[:90]
        if FLASHBACK_CUE_RE.search(head):
            continue
        if NEW_DAY_RESET_RE.search(head):
            max_phase = 0
            max_label = head[:32].strip()
            seen_openers = {}
            continue
        matched = None
        for phase, pat in TIME_PHASE_OPENERS:
            m = pat.search(head)
            if m:
                matched = (phase, m.group(0).strip())
                break
        if matched is None:
            continue
        phase, label = matched
        if max_phase >= 0 and phase < max_phase:
            hits.append(f"P{idx+1}:{label} after {max_label}")
        elif (
            phase in seen_openers
            and (idx - seen_openers[phase][0]) >= 3
            and phase in (0, 1, 3)
            and not re.match(r"^(?:buổi chiều|chiều hôm ấy|tối hôm ấy|đêm ấy)\b", label, re.IGNORECASE)
        ):
            # Re-entering morning/noon/night as a fresh scene opener inside the same day segment
            prev_idx, prev_lbl = seen_openers[phase]
            hits.append(f"P{idx+1}:repeated '{label}' (prev P{prev_idx+1}: '{prev_lbl}')")
        if phase > max_phase:
            max_phase = phase
            max_label = f"P{idx+1}:{label}"
        seen_openers[phase] = (idx, label)
    return hits


def _detect_duplicate_paragraph_beats(body_no_title: str) -> list[dict]:
    """Detect duplicate/stitched scene beats inside a single chapter."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", body_no_title) if p.strip()]
    toks = [[w.lower() for w in WORD_RE.findall(p)] for p in paras]
    hits: list[dict] = []
    for i in range(len(paras)):
        if len(toks[i]) < 12:
            continue
        bg_i = set(itertools.pairwise(toks[i]))
        g5_i = {" ".join(toks[i][k : k + 5]) for k in range(max(0, len(toks[i]) - 4))}
        for j in range(i + 1, len(paras)):
            if len(toks[j]) < 12:
                continue
            bg_j = set(itertools.pairwise(toks[j]))
            g5_j = {" ".join(toks[j][k : k + 5]) for k in range(max(0, len(toks[j]) - 4))}
            union = len(bg_i | bg_j)
            jacc = len(bg_i & bg_j) / union if union else 0.0
            shared_g5 = sorted(g5_i & g5_j)
            # Count non-overlapping shared 5-gram spans so one callback phrase
            # (e.g. a 7–8 word clue) doesn't masquerade as a duplicated beat.
            non_overlap = 0
            idx_k = 0
            g5_set = g5_i & g5_j
            while idx_k <= len(toks[j]) - 5:
                gram = " ".join(toks[j][idx_k : idx_k + 5])
                if gram in g5_set:
                    non_overlap += 1
                    idx_k += 5
                else:
                    idx_k += 1
            is_near_dup = jacc >= 0.42
            is_adjacent_echo = (j - i) <= 4 and (non_overlap >= 2 or len(shared_g5) >= 3 or jacc >= 0.28)
            is_far_block_dup = non_overlap >= 2 or jacc >= 0.30
            if is_near_dup or is_adjacent_echo or is_far_block_dup:
                hits.append({
                    "p1": i + 1,
                    "p2": j + 1,
                    "bigram_jaccard": round(jacc, 3),
                    "shared_5grams": shared_g5[:4],
                })
    return hits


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

    # Dialogue ratio (chars inside quotes or Vietnamese dash-dialogue lines / total chars)
    dlg_chars, narration_no_dlg = _extract_dialogue_spans(raw)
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
        narration = narration_no_dlg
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
    body_no_title = _strip_title_line(raw)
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

    # Editorial / rule-checklist phrasing leaking into narration
    checklist_leaks = [m.group(0) for m in CHECKLIST_LEAK_RE.finditer(body_no_title)]
    if checklist_leaks:
        penalty += min(10.0, len(checklist_leaks) * 4.0)
        flags.append("CHECKLIST_LEAK")

    # Intra-chapter backward/repeated timeline jumps
    timeline_jumps = _detect_timeline_jumps(body_no_title)
    if timeline_jumps:
        penalty += min(25.0, len(timeline_jumps) * 12.0)
        flags.append("TIMELINE_JUMP_BACK")

    # Intra-chapter duplicate / stitched paragraph beats
    duplicate_beats = _detect_duplicate_paragraph_beats(body_no_title)
    if duplicate_beats:
        penalty += min(25.0, len(duplicate_beats) * 12.0)
        flags.append("DUPLICATE_PARAGRAPH_BEAT")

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
        "checklist_leaks": checklist_leaks,
        "timeline_jumps": timeline_jumps,
        "duplicate_beats": duplicate_beats,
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


def find_boundary_echo(
    chapters: dict[int, str],
    *,
    min_words: int = 4,
    overlap_threshold: float = 0.70,
) -> list[dict]:
    """Detect verbatim or near-verbatim echoes from end of ch.N to start of ch.N+1."""
    ordered = sorted(chapters.items())
    hits: list[dict] = []
    for (ch_a, raw_a), (ch_b, raw_b) in itertools.pairwise(ordered):
        if ch_b != ch_a + 1:
            continue
        body_a = _strip_title_line(raw_a).strip()
        body_b = _strip_title_line(raw_b).strip()
        paras_a = [p.strip() for p in re.split(r"\n\s*\n", body_a) if p.strip()]
        paras_b = [p.strip() for p in re.split(r"\n\s*\n", body_b) if p.strip()]
        if not paras_a or not paras_b:
            continue
        tail_words = [w.lower() for w in WORD_RE.findall(paras_a[-1])]
        head_words = [w.lower() for w in WORD_RE.findall(paras_b[0])]
        # Check last 1..2 sentences vs first 1..2 sentences normalized
        tail_s = " ".join(tail_words[-min(len(tail_words), 24) :])
        head_s = " ".join(head_words[: min(len(head_words), 24)])
        tail_sents = [" ".join(w.lower() for w in WORD_RE.findall(s)) for s in SENT_SPLIT_RE.split(paras_a[-1])]
        head_sents = [" ".join(w.lower() for w in WORD_RE.findall(s)) for s in SENT_SPLIT_RE.split(paras_b[0])]
        tail_sents = [s for s in tail_sents if len(s.split()) >= min_words]
        head_sents = [s for s in head_sents if len(s.split()) >= min_words]

        exact_hit = None
        for ts in tail_sents[-2:]:
            for hs in head_sents[:2]:
                if ts == hs:
                    exact_hit = ts
                    break
                tw, hw = ts.split(), hs.split()
                if min(len(tw), len(hw)) >= min_words:
                    inter = len(set(itertools.pairwise(tw)) & set(itertools.pairwise(hw)))
                    denom = max(1, min(len(tw) - 1, len(hw) - 1))
                    if inter / denom >= overlap_threshold:
                        exact_hit = f"{ts} ~= {hs}"
                        break
            if exact_hit:
                break
        if not exact_hit and tail_words and head_words:
            # Also catch exact multi-sentence opening echo (e.g. '"Lưỡi chuông." ... "Nó ở dưới kia."')
            t_tail = tail_words[-10:]
            h_head = head_words[:14]
            t_str = " ".join(t_tail)
            h_str = " ".join(h_head)
            if len(t_tail) >= min_words and " ".join(t_tail[-6:]) in h_str:
                exact_hit = " ".join(t_tail[-6:])
        if exact_hit:
            hits.append({
                "from_ch": int(ch_a),
                "to_ch": int(ch_b),
                "echo": exact_hit,
                "tail_preview": paras_a[-1][-140:],
                "head_preview": paras_b[0][:140],
            })
    return hits

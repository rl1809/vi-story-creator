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

    return {
        "word_count": word_count,
        "dist2": round(dist2, 4),
        "mattr": round(mattr, 4),
        "burstiness": round(burstiness, 4),
        "dialogue_ratio": round(dialogue_ratio, 4),
        "avg_paragraph_words": round(avg_para_words, 1),
        "modern_narration_pronouns": modern_narration_pronouns,
        "anachronisms": anachronisms,
        "slop_hits": slop_hits,
        "top_repeated_4grams": top_4g,
        "slop_score": round(min(100.0, penalty), 1),
        "flags": flags,
    }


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

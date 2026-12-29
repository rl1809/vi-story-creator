"""Order-consistent AB/BA pairwise blind gate for pure-Muse selection & edit rollback.

Why AB/BA instead of numeric scoring:
Empirical batches showed Muse Spark inflates absolute scores (~1.7 pts high) yet
matches human preference reliably on blinded pairwise choice. Requiring an edit
or alternative beat to beat option A under BOTH display orders removes position
bias and rolls back regressions (e.g., over-editing that flattens horror endings).
"""
from __future__ import annotations

import hashlib
import json
import secrets
from pathlib import Path

from .craft import fields, require
from .editorial import evidence


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def prepare_ab_gate(
    out_dir: str | Path,
    option_a_path: str | Path,
    option_b_path: str | Path,
    *,
    question: str = "Bản nào khiến bạn muốn đọc tiếp chương kế hơn và giữ đúng chất thể loại hơn?",
    genre: str = "",
) -> dict:
    """Create two blinded rounds (`round1`, `round2`) with swapped A/B positions."""
    out = Path(out_dir)
    require(not out.exists() or not any(out.iterdir()), "ab-gate output directory must be empty")
    text_a = Path(option_a_path).read_text(encoding="utf-8")
    text_b = Path(option_b_path).read_text(encoding="utf-8")
    require(text_a.strip() and text_b.strip(), "both options must be non-empty")
    require(text_a != text_b, "options A and B are identical")

    first_is_a = bool(secrets.randbelow(2))
    r1_map = {"X": "A", "Y": "B"} if first_is_a else {"X": "B", "Y": "A"}
    r2_map = {"X": r1_map["Y"], "Y": r1_map["X"]}
    lookup = {"A": text_a, "B": text_b}

    out.mkdir(parents=True, exist_ok=True)
    for rname, mapping in (("round1", r1_map), ("round2", r2_map)):
        rdir = out / rname
        rdir.mkdir(exist_ok=True)
        (rdir / "X.md").write_text(lookup[mapping["X"]], encoding="utf-8")
        (rdir / "Y.md").write_text(lookup[mapping["Y"]], encoding="utf-8")
        _write_json(rdir / "vote.template.json", {
            "judge": "",
            "winner": "X_or_Y",
            "reason": "",
            "quote": "",
            "question": question,
            "genre": genre,
        })

    key = {
        "question": question,
        "genre": genre,
        "option_a_source": str(Path(option_a_path).resolve()),
        "option_b_source": str(Path(option_b_path).resolve()),
        "hashes": {"A": _sha(text_a), "B": _sha(text_b)},
        "rounds": {"round1": r1_map, "round2": r2_map},
    }
    _write_json(out / "khoa.json", key)
    return {"ok": True, "out_dir": str(out), "rounds": ["round1", "round2"], "question": question}


def resolve_ab_gate(
    out_dir: str | Path,
    vote1: dict,
    vote2: dict,
    *,
    author_id: str = "",
) -> dict:
    """Unseal AB/BA votes. Accept B only when B wins BOTH swapped rounds."""
    out = Path(out_dir)
    key = json.loads((out / "khoa.json").read_text(encoding="utf-8"))
    real_votes: list[dict] = []
    seen_judges: list[str] = []

    for rname, vote in (("round1", vote1), ("round2", vote2)):
        fields(vote, "judge winner reason quote")
        judge = vote["judge"].strip()
        require(judge, f"{rname}: missing judge id")
        if author_id.strip():
            require(judge.casefold() != author_id.strip().casefold(), f"{rname}: author cannot judge own options")
        w = vote["winner"].strip().upper()
        require(w in ("X", "Y"), f"{rname}: winner must be 'X' or 'Y'")
        chosen_orig = key["rounds"][rname][w]
        md_text = (out / rname / f"{w}.md").read_text(encoding="utf-8")
        require(_sha(md_text) == key["hashes"][chosen_orig], f"{rname}: blinded file hash mismatch")
        evidence(md_text, vote["quote"])
        real_votes.append({"round": rname, "displayed_winner": w, "original_winner": chosen_orig, "judge": judge, "reason": vote["reason"], "quote": vote["quote"]})
        seen_judges.append(judge)

    w1, w2 = real_votes[0]["original_winner"], real_votes[1]["original_winner"]
    if w1 == "B" and w2 == "B":
        decision = "ACCEPT_B"
        selected = key["option_b_source"]
    elif w1 == "A" and w2 == "A":
        decision = "KEEP_A_ROLLBACK"
        selected = key["option_a_source"]
    else:
        decision = "INCONSISTENT_ROLLBACK"
        selected = key["option_a_source"]

    result = {
        "ok": True,
        "decision": decision,
        "consistent": w1 == w2,
        "selected_source": selected,
        "votes": real_votes,
        "separate_judges": len({j.casefold() for j in seen_judges}) == 2,
    }
    _write_json(out / "ket-qua.json", result)
    return result

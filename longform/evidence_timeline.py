"""Deterministic timestamp & evidence graph validator for mystery/thriller/detective arcs.

Catches errors LLMs routinely miss in prose:
- Viewing, discovering, or citing an artifact before it was created (`VIEWED_BEFORE_CREATED`).
- Using a temporary code/token/pass after its expiry window (`USED_AFTER_EXPIRY`).
- A character citing an artifact before learning about it (`CITED_BEFORE_KNOWING`).
- Inverted creation/expiry/discovery windows (`INVALID_WINDOW`).
"""
from __future__ import annotations

import re
from pathlib import Path

from .editorial import evidence

# Accepts numeric values (minutes/hours/days), "HH:MM", or "D<day> HH:MM" / "ngay <day> HH:MM"
_TS_RE = re.compile(
    r"^\s*(?:(?:d|ngày|ngay)\s*(\d+(?:\.\d+)?)\s+)?(\d{1,2}):(\d{2})\s*$",
    re.IGNORECASE | re.UNICODE,
)


def parse_timestamp(val) -> float:
    """Parse numeric or `(D<n> )HH:MM` timestamp into comparable minutes."""
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        return float(val)
    if isinstance(val, str):
        m = _TS_RE.match(val)
        if m:
            day = float(m.group(1)) if m.group(1) else 0.0
            hh, mm = int(m.group(2)), int(m.group(3))
            if not (0 <= hh <= 23 and 0 <= mm <= 59):
                raise ValueError(f"invalid clock time: {val!r}")
            return day * 1440.0 + hh * 60.0 + mm
        try:
            return float(val.strip())
        except ValueError:
            pass
    raise ValueError(f"unsupported timestamp format: {val!r}")


def validate_evidence_timeline(
    graph: dict,
    *,
    chapter_text: str | None = None,
) -> dict:
    """Validate an evidence/timestamp graph deterministically.

    Expected keys:
    - `artifacts`: list of `{id, created_at, expires_at?, discovered_at?, label?}`
    - `claims`: list of `{artifact_id, action, at, actor?, quote?}`
      where `action` in `{"created", "viewed", "used", "discovered", "cited"}`
    - `knowledge`: optional list of `{actor, artifact_id, knows_from}`
    """
    issues: list[dict] = []
    if not isinstance(graph, dict):
        return {"ok": False, "exit_code": 2, "issues": [{"severity": "block", "code": "INVALID_GRAPH", "message": "timeline must be a JSON object"}]}

    def add(code: str, message: str, **extra) -> None:
        issues.append({"severity": "block", "code": code, "message": message, **extra})

    artifacts: dict[str, dict] = {}
    for raw in graph.get("artifacts") or []:
        aid = str(raw.get("id") or "").strip()
        if not aid:
            add("INVALID_ARTIFACT", "artifact missing non-empty `id`")
            continue
        try:
            created = parse_timestamp(raw["created_at"])
        except Exception as exc:
            add("INVALID_WINDOW", f"artifact '{aid}' invalid created_at: {exc}", artifact_id=aid)
            continue
        expires = None
        if raw.get("expires_at") is not None:
            try:
                expires = parse_timestamp(raw["expires_at"])
            except Exception as exc:
                add("INVALID_WINDOW", f"artifact '{aid}' invalid expires_at: {exc}", artifact_id=aid)
                continue
            if expires < created:
                add("INVALID_WINDOW", f"artifact '{aid}' expires_at ({raw['expires_at']}) < created_at ({raw['created_at']})", artifact_id=aid)
        discovered = None
        if raw.get("discovered_at") is not None:
            try:
                discovered = parse_timestamp(raw["discovered_at"])
            except Exception as exc:
                add("INVALID_WINDOW", f"artifact '{aid}' invalid discovered_at: {exc}", artifact_id=aid)
                continue
            if discovered < created:
                add("VIEWED_BEFORE_CREATED", f"artifact '{aid}' discovered_at ({raw['discovered_at']}) < created_at ({raw['created_at']})", artifact_id=aid)
        artifacts[aid] = {"created": created, "expires": expires, "discovered": discovered, "raw": raw}

    knowledge: dict[tuple[str, str], float] = {}
    for kn in graph.get("knowledge") or []:
        actor = str(kn.get("actor") or "").strip()
        aid = str(kn.get("artifact_id") or "").strip()
        if not actor or not aid:
            continue
        try:
            kt = parse_timestamp(kn["knows_from"])
        except Exception as exc:
            add("INVALID_WINDOW", f"knowledge ({actor}, {aid}) invalid knows_from: {exc}")
            continue
        if aid in artifacts and kt < artifacts[aid]["created"]:
            add("VIEWED_BEFORE_CREATED", f"actor '{actor}' knows '{aid}' at {kn['knows_from']} before it existed ({artifacts[aid]['raw']['created_at']})", actor=actor, artifact_id=aid)
        prev = knowledge.get((actor, aid))
        knowledge[(actor, aid)] = kt if prev is None else min(prev, kt)

    for idx, cl in enumerate(graph.get("claims") or []):
        aid = str(cl.get("artifact_id") or "").strip()
        action = str(cl.get("action") or "").strip().lower()
        actor = str(cl.get("actor") or "").strip()
        quote = str(cl.get("quote") or "").strip()
        if aid not in artifacts:
            add("UNKNOWN_ARTIFACT", f"claims[{idx}] references unknown artifact '{aid}'", artifact_id=aid)
            continue
        if action not in ("created", "viewed", "used", "discovered", "cited"):
            add("UNKNOWN_ACTION", f"claims[{idx}] invalid action '{action}'", artifact_id=aid)
            continue
        try:
            t = parse_timestamp(cl["at"])
        except Exception as exc:
            add("INVALID_WINDOW", f"claims[{idx}] invalid timestamp: {exc}", artifact_id=aid)
            continue
        art = artifacts[aid]
        if action in ("viewed", "used", "discovered", "cited") and t < art["created"]:
            add(
                "VIEWED_BEFORE_CREATED",
                f"claims[{idx}] '{aid}' {action} at {cl['at']} before created_at {art['raw']['created_at']}",
                artifact_id=aid, action=action, at=cl["at"],
            )
        if action == "used" and art["expires"] is not None and t > art["expires"]:
            add(
                "USED_AFTER_EXPIRY",
                f"claims[{idx}] '{aid}' used at {cl['at']} after expires_at {art['raw']['expires_at']}",
                artifact_id=aid, at=cl["at"], expires_at=art["raw"]["expires_at"],
            )
        if action in ("cited", "used") and actor and graph.get("knowledge") is not None:
            kf = knowledge.get((actor, aid))
            if kf is None or t < kf:
                add(
                    "CITED_BEFORE_KNOWING",
                    f"claims[{idx}] actor '{actor}' {action} '{aid}' at {cl['at']} before learning it",
                    actor=actor, artifact_id=aid, at=cl["at"],
                )
        if quote and chapter_text is not None:
            try:
                evidence(chapter_text, quote)
            except ValueError as exc:
                add("QUOTE_NOT_VERBATIM", f"claims[{idx}] {exc}", artifact_id=aid)

    return {
        "ok": not issues,
        "exit_code": 0 if not issues else 2,
        "artifacts_checked": len(artifacts),
        "claims_checked": len(graph.get("claims") or []),
        "issues": issues,
    }


def load_and_check_timeline(json_path: str | Path, *, chapter_md: str | Path | None = None) -> dict:
    import json

    graph = json.loads(Path(json_path).read_text(encoding="utf-8"))
    ch_text = Path(chapter_md).read_text(encoding="utf-8") if chapter_md else None
    return validate_evidence_timeline(graph, chapter_text=ch_text)

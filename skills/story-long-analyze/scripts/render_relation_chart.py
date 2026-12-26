#!/usr/bin/env python3
"""Vẽ sơ đồ quan hệ nhân vật từ nhan-vat/quan-he-nhan-vat.md.

File Markdown ``so-do-nhan-vat/so-do-nhan-vat.md`` (biểu đồ Mermaid kèm danh
sách dễ đọc) luôn được xuất để hiển thị tiếng Việt có dấu trên mọi trình xem
Markdown. File ảnh PNG là tùy chọn (``--png``) và chỉ được vẽ khi môi trường
có matplotlib cùng một font chữ hỗ trợ đầy đủ dấu tiếng Việt.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
from typing import Dict, List, Optional, Tuple


RELATION_FILE = Path("nhan-vat") / "quan-he-nhan-vat.md"
CHART_DIR = Path("so-do-nhan-vat")
CHART_MD = CHART_DIR / "so-do-nhan-vat.md"
CORE_PNG = CHART_DIR / "quan-he-nhan-vat-chinh.png"
EVOLUTION_PNG = CHART_DIR / "bien-doi-quan-he.png"
# Các mũi tên hỗ trợ: 「A → B」, 「A ↔ B」 (hai chiều) và chuỗi 「A → B → C」.
ARROW_TOKENS = ("<->", "<=>", "-->", "↔", "⇔", "→", "->", "⇒", "=>", "—>", "－>")
BOTH_WAYS = {"↔", "<->", "⇔", "<=>"}


def split_arrows(text: str) -> Tuple[List[str], List[str]]:
    """Tách chuỗi quan hệ hoặc diễn biến bằng các ký hiệu mũi tên (ưu tiên chuỗi dài nhất)."""
    parts: List[str] = []
    arrows: List[str] = []
    buf: List[str] = []
    idx = 0
    length = len(text)
    while idx < length:
        matched = ""
        for token in ARROW_TOKENS:
            if text.startswith(token, idx):
                matched = token
                break
        if matched:
            parts.append("".join(buf).strip())
            arrows.append(matched)
            buf = []
            idx += len(matched)
        else:
            buf.append(text[idx])
            idx += 1
    parts.append("".join(buf).strip())
    return parts, arrows


# Các font phổ biến hỗ trợ đầy đủ ký tự Latinh và dấu tiếng Việt trên Linux, macOS, Windows.
VI_FONT_NAMES = (
    "Noto Sans", "DejaVu Sans", "Liberation Sans", "Roboto", "Inter",
    "Arial", "Segoe UI", "Ubuntu", "Helvetica Neue", "Noto Serif",
    "Arial Unicode MS",
)
# Bỏ qua các font giả luôn trả ô vuông rỗng.
FALLBACK_FONT_RE = re.compile(r"last\s*resort|adobe\s*blank", re.IGNORECASE)
BASE_TEXT = "Tiếng Việt có dấu ăâđêôơưĂÂĐÊÔƠƯ →…"
MD_VIEW = "Sơ đồ đã được ghi vào so-do-nhan-vat/so-do-nhan-vat.md, mở bằng trình xem Markdown là thấy đầy đủ tiếng Việt."
NO_FONT_MESSAGE = (
    "Máy tính hiện chưa tìm thấy font chữ hỗ trợ đầy đủ tiếng Việt nên chưa xuất ảnh PNG (tránh lỗi ô vuông hoặc mất dấu). "
    + MD_VIEW + " Cài thêm font như Noto Sans hoặc DejaVu Sans rồi chạy lại với --png để xuất ảnh."
)
MISSING_GLYPH_MESSAGE = (
    "Font hiện tại không hiển thị được ký tự \"%s\" trong sơ đồ nên chưa xuất ảnh PNG. "
    + MD_VIEW + " Cài thêm font đầy đủ dấu tiếng Việt (như Noto Sans) rồi chạy lại với --png."
)
PNG_FAILED_MESSAGE = "Chưa vẽ được ảnh PNG lần này. " + MD_VIEW
NO_MATPLOTLIB_MESSAGE = "Môi trường hiện tại chưa cài matplotlib nên không vẽ được ảnh PNG. " + MD_VIEW


class ChartError(ValueError):
    def __init__(self, code: str, author_message: str) -> None:
        super().__init__(code)
        self.code = code
        self.author_message = author_message


def atomic_write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=".%s." % path.name, suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.replace(temporary, str(path))
    except BaseException:
        try:
            os.unlink(temporary)
        except OSError:
            pass
        raise


def cells(line: str) -> List[str]:
    """Tách ô bảng Markdown; dấu '\\|' được thoát sẽ giữ nguyên trong ô."""
    stripped = line.strip()
    stripped = stripped[1:] if stripped.startswith("|") else stripped
    stripped = stripped[:-1] if stripped.endswith("|") and not stripped.endswith("\\|") else stripped
    return [cell.strip().replace("\\|", "|") for cell in re.split(r"(?<!\\)\|", stripped)]


def pick(row: Dict[str, str], *names: str) -> str:
    for name in names:
        name_low = name.lower()
        for key, value in row.items():
            if name_low in key.lower() and value and value.lower() not in {"-", "—", "không", "không có"}:
                return value
    return ""


SOURCE_KEYS = ("chủ thể", "nhân vật a", "a", "bên a")
TARGET_KEYS = ("khách thể", "đối tượng", "nhân vật b", "b", "bên b")


def exact(row: Dict[str, str], keys: Tuple[str, ...]) -> str:
    for key, value in row.items():
        if key.strip().lower() in keys and value and value not in {"-", "—"}:
            return value
    return ""


def parse_relations(text: str) -> Tuple[List[Dict[str, str]], int]:
    """Đọc các quan hệ từ bảng Markdown, kèm số dòng không đọc được bị bỏ qua."""
    relations: List[Dict[str, str]] = []
    skipped = 0
    header: Optional[List[str]] = None
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|"):
            header = None
            continue
        row_cells = cells(stripped)
        if header is None:
            names_low = {c.strip().lower() for c in row_cells}
            has_pair_col = any(
                ("chủ thể" in c.lower() and ("khách thể" in c.lower() or "đối tượng" in c.lower()))
                or "hướng quan hệ" in c.lower()
                for c in row_cells
            )
            if has_pair_col or (names_low & set(SOURCE_KEYS) and names_low & set(TARGET_KEYS)):
                header = row_cells
            continue
        if not "".join(row_cells).strip("-: "):
            continue
        row = dict(zip(header, row_cells))
        pair = next(
            (
                value
                for key, value in row.items()
                if ("chủ thể" in key.lower() and ("khách thể" in key.lower() or "đối tượng" in key.lower()))
                or "hướng quan hệ" in key.lower()
            ),
            "",
        )
        names, arrows = split_arrows(pair) if pair else ([], [])
        if len(names) < 2:
            names = [exact(row, SOURCE_KEYS), exact(row, TARGET_KEYS)]
            arrows = ["→"]
        if len(names) < 2 or not all(names):
            skipped += 1
            continue
        fields = {
            "id": pick(row, "mã quan hệ", "id"),
            "label": pick(row, "hành động", "loại", "quan hệ bề mặt") or exact(row, ("quan hệ",)),
            "state": pick(row, "trạng thái sau", "trạng thái hiện tại", "quan hệ thật", "bề mặt/thật", "quan hệ bề mặt"),
            "trigger": pick(row, "sự kiện kích hoạt", "kích hoạt"),
            "evolution": pick(row, "diễn biến", "quá trình biến đổi"),
            "faction": pick(row, "phe phái", "chiến tuyến"),
        }
        for index, arrow in enumerate(arrows):
            ends = [(names[index], names[index + 1])]
            if arrow in BOTH_WAYS:
                ends.append((names[index + 1], names[index]))
            for source, target in ends:
                relations.append(dict(fields, source=source, target=target))
    return relations, skipped


def mermaid_text(value: str, placeholder: str) -> str:
    value = re.sub(r"[`*]|%{2,}", "", value)
    value = (
        value.replace('"', "'")
        .replace("|", "/")
        .replace("[", "(")
        .replace("]", ")")
        .replace("<", "‹")
        .replace(">", "›")
        .replace("\n", " ")
        .strip()
    )
    return value or placeholder


def latest_by_pair(relations: List[Dict[str, str]]) -> List[Dict[str, str]]:
    latest: Dict[Tuple[str, str], Dict[str, str]] = {}
    for relation in relations:
        latest[(relation["source"], relation["target"])] = relation
    return list(latest.values())


def _parse_inline_evolution(text: str) -> List[Dict[str, str]]:
    """Tách chuỗi diễn biến dạng: 'Chương 3: Tin tưởng → Chương 9: Trở mặt (Đại hội)'."""
    if not text:
        return []
    chunks, arrows = split_arrows(text)
    if not arrows:
        return []
    steps: List[Dict[str, str]] = []
    for part in chunks:
        if not part:
            continue
        trigger = ""
        m_trig = re.search(r"[（(]([^）)]+)[）)]\s*$", part)
        if m_trig:
            trigger = m_trig.group(1).strip()
            part = part[:m_trig.start()].strip()
        m_ch = re.match(r"^(Chương\s+\d+)\s*[：:]\s*(.+)$", part, re.IGNORECASE)
        if m_ch:
            trigger = f"{m_ch.group(1)} · {trigger}" if trigger else m_ch.group(1)
            part = m_ch.group(2).strip()
        if part:
            steps.append({"state": part, "label": part, "trigger": trigger})
    return steps if len(steps) > 1 else []


def evolutions(relations: List[Dict[str, str]]) -> List[Tuple[Tuple[str, str], List[Dict[str, str]]]]:
    history: Dict[Tuple[str, str], List[Dict[str, str]]] = {}
    for relation in relations:
        history.setdefault((relation["source"], relation["target"]), []).append(relation)
    result: List[Tuple[Tuple[str, str], List[Dict[str, str]]]] = []
    for pair, rows in history.items():
        if len(rows) > 1:
            result.append((pair, rows))
        elif rows:
            inline_steps = _parse_inline_evolution(rows[0].get("evolution") or rows[0].get("state", ""))
            if inline_steps:
                result.append((pair, inline_steps))
    return result


def render_markdown(book: str, relations: List[Dict[str, str]], png_note: str) -> str:
    names: List[str] = []
    for relation in relations:
        for name in (relation["source"], relation["target"]):
            if name not in names:
                names.append(name)
    node = {name: "p%s" % index for index, name in enumerate(names, start=1)}
    lines = [
        "# Sơ đồ quan hệ nhân vật: %s" % book,
        "",
        "> Sinh tự động từ nhan-vat/quan-he-nhan-vat.md; dữ kiện chuẩn lấy từ file đó. %s" % png_note,
        "",
        "## Quan hệ nhân vật chính",
        "",
        "```mermaid",
        "graph LR",
    ]
    lines.extend('    %s["%s"]' % (node[name], mermaid_text(name, "Chưa đặt tên")) for name in names)
    for relation in latest_by_pair(relations):
        label = relation["state"] or relation["label"] or "Quan hệ"
        lines.append('    %s -->|"%s"| %s' % (node[relation["source"]], mermaid_text(label, "Quan hệ"), node[relation["target"]]))
    lines.extend(["```", ""])
    for relation in latest_by_pair(relations):
        label = relation["state"] or relation["label"] or "Quan hệ"
        lines.append("- %s → %s: %s" % (relation["source"], relation["target"], label))
    lines.extend(["", "## Biến đổi quan hệ then chốt", ""])
    changes = evolutions(relations)
    if not changes:
        lines.append("Cuốn sách này chưa ghi nhận cặp nhân vật nào thay đổi quan hệ trước sau.")
    for (source, target), rows in changes:
        steps = []
        for row in rows:
            state = row["state"] or row["label"] or "Quan hệ"
            steps.append("%s (%s)" % (state, row["trigger"]) if row["trigger"] else state)
        lines.append("- %s → %s: %s" % (source, target, " → ".join(steps)))
    return "\n".join(lines) + "\n"


def png_text(value: str, placeholder: str = "") -> str:
    """Lọc văn bản khi vẽ ảnh: bỏ emoji và ký tự điều khiển."""
    kept = "".join(
        char for char in value
        if char in BASE_TEXT or not unicodedata.category(char).startswith(("S", "C", "M"))
    )
    return re.sub(r"\s+", " ", kept).strip() or placeholder


def font_face(path: str):
    from matplotlib.ft2font import FT2Font
    return FT2Font(path)


def missing_glyphs(path: str, text: str) -> Optional[List[str]]:
    """Trả các ký tự font không có; None nếu font không dùng được."""
    if FALLBACK_FONT_RE.search(os.path.basename(path)):
        return None
    try:
        font = font_face(path)
        if FALLBACK_FONT_RE.search(str(getattr(font, "family_name", ""))):
            return None
        return sorted({char for char in text if not char.isspace() and not font.get_char_index(ord(char))})
    except Exception:
        return None


def font_candidates() -> List[str]:
    """Liệt kê font đã cài có khả năng hiển thị tiếng Việt."""
    try:
        from matplotlib import font_manager
    except ImportError:
        return []
    by_name: Dict[str, List[str]] = {}
    for entry in font_manager.fontManager.ttflist:
        paths = by_name.setdefault(entry.name, [])
        if entry.fname not in paths:
            paths.append(entry.fname)
    candidates = [path for name in VI_FONT_NAMES for path in by_name.get(name, [])]
    if shutil.which("fc-list"):
        try:
            listed = subprocess.run(
                ["fc-list", ":lang=vi", "file"],
                capture_output=True, text=True, timeout=10, check=False,
            ).stdout
        except (OSError, subprocess.SubprocessError):
            listed = ""
        candidates.extend(line.split(":", 1)[0].strip() for line in listed.splitlines())
    return candidates


def find_vi_font(text: str) -> Tuple[Optional[str], List[str]]:
    """Tìm font hiển thị trọn bộ ký tự trong text."""
    text = text + BASE_TEXT
    override = os.environ.get("STORY_ANALYZE_CHART_FONT")
    if override == "none":
        return None, []
    fewest: Optional[List[str]] = None
    seen = set()
    for path in [override] if override else font_candidates():
        if not path or path in seen:
            continue
        seen.add(path)
        missing = missing_glyphs(path, text)
        if missing is None or any(char in BASE_TEXT for char in missing):
            continue
        if not missing:
            return path, []
        if fewest is None or len(missing) < len(fewest):
            fewest = missing
    return None, fewest or []


def matplotlib_available() -> bool:
    try:
        import matplotlib  # noqa: F401
    except ImportError:
        return False
    return True


def short_label(value: str, limit: int = 18) -> str:
    value = png_text(re.sub(r"[`*]|\[[^\]]*\]", "", value), "Quan hệ")
    return value if len(value) <= limit else value[:limit - 1] + "…"


def draw_png(relations: List[Dict[str, str]], font_path: str, root: Path) -> List[str]:
    import matplotlib
    matplotlib.use("Agg")
    from matplotlib import font_manager
    import matplotlib.pyplot as plt

    font = font_manager.FontProperties(fname=font_path)
    (root / CHART_DIR).mkdir(parents=True, exist_ok=True)
    written = []
    core = latest_by_pair(relations)
    degree: Dict[str, int] = {}
    for relation in core:
        for name in (relation["source"], relation["target"]):
            degree[name] = degree.get(name, 0) + 1
    names = sorted(degree, key=lambda name: -degree[name])
    positions: Dict[str, Tuple[float, float]] = {}
    if len(names) > 14:
        positions[names[0]] = (0.0, 0.0)
        inner_count = min(8, max(5, len(names) // 3))
        inner_ring = names[1:1 + inner_count]
        outer_ring = names[1 + inner_count:]
        for index, name in enumerate(inner_ring):
            angle = 2 * math.pi * index / len(inner_ring)
            positions[name] = (0.78 * math.cos(angle), 0.78 * math.sin(angle))
        for index, name in enumerate(outer_ring):
            angle = 2 * math.pi * index / len(outer_ring) + (math.pi / len(outer_ring))
            positions[name] = (1.42 * math.cos(angle), 1.42 * math.sin(angle))
        axis_limit = 1.8
        node_font_size = 10 if len(names) > 22 else 11
        edge_font_size = 7.5 if len(core) > 25 else 8.5
    else:
        ring = names[1:] if len(names) > 2 else names
        positions = {
            name: (math.cos(2 * math.pi * index / len(ring)), math.sin(2 * math.pi * index / len(ring)))
            for index, name in enumerate(ring)
        }
        if len(names) > 2:
            positions[names[0]] = (0.0, 0.0)
        axis_limit = 1.4
        node_font_size = 13
        edge_font_size = 9
    size = min(18, 8 + 0.35 * len(names))
    figure, axis = plt.subplots(figsize=(size, size))
    axis.set_axis_off()
    bend = 0.18
    for relation in core:
        (x1, y1), (x2, y2) = positions[relation["source"]], positions[relation["target"]]
        axis.annotate(
            "", xy=(x2, y2), xytext=(x1, y1),
            arrowprops={"arrowstyle": "->", "color": "#666666", "shrinkA": 22, "shrinkB": 22,
                        "connectionstyle": "arc3,rad=%s" % bend},
        )
        label_x = (x1 + x2) / 2 + bend * (y2 - y1) / 2
        label_y = (y1 + y2) / 2 - bend * (x2 - x1) / 2
        axis.text(
            label_x, label_y, short_label(relation["state"] or relation["label"] or "Quan hệ"),
            fontproperties=font, fontsize=edge_font_size, ha="center", va="center", color="#333333",
            bbox={"boxstyle": "round", "fc": "white", "ec": "none", "alpha": 0.8},
        )
    for name, (x, y) in positions.items():
        axis.text(
            x, y, png_text(name, "Chưa đặt tên"), fontproperties=font, fontsize=node_font_size,
            ha="center", va="center",
            bbox={"boxstyle": "round,pad=0.5", "fc": "#e8eef7", "ec": "#4a6fa5"},
        )
    axis.set_aspect("equal")
    axis.set_xlim(-axis_limit, axis_limit)
    axis.set_ylim(-axis_limit, axis_limit)
    figure.savefig(str(root / CORE_PNG), dpi=150, bbox_inches="tight")
    plt.close(figure)
    written.append(CORE_PNG.as_posix())

    changes = evolutions(relations)
    if changes:
        figure, axis = plt.subplots(figsize=(10, 1.2 + 0.8 * len(changes)))
        axis.set_axis_off()
        for row_index, ((source, target), rows) in enumerate(changes):
            y = len(changes) - row_index
            pair = "%s → %s" % (png_text(source, "Chưa đặt tên"), png_text(target, "Chưa đặt tên"))
            axis.text(0, y, pair, fontproperties=font, fontsize=11, ha="left", va="center")
            for step, row in enumerate(rows):
                x = 3 + step * 2.2
                if step:
                    axis.annotate(
                        "", xy=(x - 0.6, y), xytext=(x - 1.6, y),
                        arrowprops={"arrowstyle": "->", "color": "#a58a4a"},
                    )
                axis.text(
                    x, y, png_text(row["state"] or row["label"], "Quan hệ"), fontproperties=font,
                    fontsize=10, ha="center", va="center",
                    bbox={"boxstyle": "round", "fc": "#f3efe6", "ec": "#a58a4a"},
                )
                if row["trigger"]:
                    axis.text(
                        x, y - 0.32, png_text(row["trigger"]), fontproperties=font, fontsize=8,
                        ha="center", va="center", color="#666666",
                    )
        axis.set_xlim(-0.2, 3 + 2.2 * max(len(rows) for _, rows in changes))
        axis.set_ylim(0.3, len(changes) + 0.7)
        figure.savefig(str(root / EVOLUTION_PNG), dpi=150, bbox_inches="tight")
        plt.close(figure)
        written.append(EVOLUTION_PNG.as_posix())
    return written


def render(root: Path, want_png: bool) -> Dict[str, object]:
    source = root / RELATION_FILE
    try:
        text = source.read_text(encoding="utf-8-sig")
    except OSError:
        raise ChartError("relation_file_missing", "Chưa có nhan-vat/quan-he-nhan-vat.md. Hãy tổng hợp quan hệ nhân vật trước khi vẽ sơ đồ.")
    relations, skipped = parse_relations(text)
    if not relations:
        raise ChartError("relation_table_empty", "Không tìm thấy bảng quan hệ hợp lệ trong nhan-vat/quan-he-nhan-vat.md (cần cột \"Chủ thể → Khách thể\"), chưa tạo sơ đồ.")
    atomic_write(root / CHART_MD, render_markdown(root.name, relations, "").encode("utf-8"))
    png_written: List[str] = []
    messages: List[str] = []
    if skipped:
        messages.append("Có %s dòng trong nhan-vat/quan-he-nhan-vat.md chưa nhận diện được cặp nhân vật nên đã bỏ qua." % skipped)
    if want_png:
        if not matplotlib_available():
            messages.append(NO_MATPLOTLIB_MESSAGE)
        else:
            drawn = "".join(
                png_text(value) for relation in relations
                for value in (relation["source"], relation["target"], relation["state"], relation["label"], relation["trigger"])
            )
            font_path, missing = find_vi_font(drawn)
            if not font_path:
                messages.append(MISSING_GLYPH_MESSAGE % "".join(missing[:5]) if missing else NO_FONT_MESSAGE)
            else:
                try:
                    png_written = draw_png(relations, font_path, root)
                except Exception:
                    messages.append(PNG_FAILED_MESSAGE)
                if png_written:
                    atomic_write(
                        root / CHART_MD,
                        render_markdown(root.name, relations, "Xem bản ảnh PNG cùng thư mục.").encode("utf-8"),
                    )
    core = latest_by_pair(relations)
    unique_nodes = {name for rel in relations for name in (rel["source"], rel["target"])}
    return {
        "ok": True, "markdown": CHART_MD.as_posix(), "png": png_written,
        "relations": len(relations), "unique_edges": len(core), "nodes": len(unique_nodes),
        "skipped_rows": skipped,
        "author_message": " ".join(messages) or None,
    }


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="Thư mục kho-phan-tich/{ten-sach}")
    parser.add_argument("--png", action="store_true", help="Xuất thêm ảnh PNG nếu có matplotlib và font hỗ trợ tiếng Việt")
    args = parser.parse_args()
    try:
        if not args.root.is_dir():
            raise ChartError("root_not_found", "Không tìm thấy thư mục phân tích của sách, vui lòng kiểm tra lại tên sách hoặc đường dẫn.")
        payload = render(args.root.resolve(), args.png)
    except ChartError as exc:
        payload = {"ok": False, "error": exc.code, "author_message": exc.author_message}
    except (OSError, UnicodeError) as exc:
        payload = {
            "ok": False, "error": "io_error", "detail": str(exc),
            "author_message": "Không ghi được file sơ đồ quan hệ, vui lòng kiểm tra quyền ghi của thư mục phân tích.",
        }
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0 if payload.get("ok") else 2


if __name__ == "__main__":
    raise SystemExit(main())

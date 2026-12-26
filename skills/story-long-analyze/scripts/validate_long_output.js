#!/usr/bin/env node
"use strict";
/**
 * Trình kiểm tra hợp đồng đầu ra cho story-long-analyze.
 *
 * Phát hiện các lỗi suy giảm âm thầm (đạt kiểm tra file không rỗng nhưng khiến
 * `build_architect_brief.js`, `build_writer_prompt.js` hoặc `render_relation_chart.py`
 * trích xuất rỗng hoặc bỏ sót cạnh quan hệ).
 *
 * Cách dùng:
 *   node scripts/validate_long_output.js [--json] [--stage stage1|stage3|stage4|stage5|stage6] <analysis-dir>
 *
 * Mã thoát: 0 = đạt, 1 = phát hiện lỗi hợp đồng, 2 = tham số không hợp lệ.
 */

const fs = require("fs");
const path = require("path");
const {
  isDir,
  isNonEmptyFile,
  readNonEmptyUtf8: readUtf8,
  visibleChars,
} = require("./build_chapter_index.js");

const USAGE =
  "Cách dùng: node scripts/validate_long_output.js [--json] [--stage stage1|stage3|stage4|stage5|stage6] <thu-muc-phan-tich>\n";

const EXCLUDED_PLOT_FILES = new Set(["README.md", "tuyen-truyen.md", "nhip-do.md", "mo-dun-cam-xuc.md", "tinh-tiet-roi.md"]);

const REPORT_REQUIRED_SECTIONS = [
  "Thông tin cơ bản",
  "Phát hiện cốt lõi",
  "Độc giả đang theo dõi điều gì",
  "Phục bút và xung đột",
  "Công thức đáng học",
  "Kỹ thuật viết",
  "Không nên bắt chước",
  "Văn phong trong một câu",
];

const STUB_PLACEHOLDER_RE = /(?:^|[\s>])\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Chờ hoàn thiện|TODO|TBD)\](?:[\s]|$)/im;
const SCENE_PLACEHOLDER_RE =
  /^(?:\{[^}]*\}|\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Ví dụ|TODO|TBD)\]|(?:Chờ điền|Chờ bổ sung|Ví dụ|TODO|TBD)|…+|\.{3,}|[-—–]+)$/i;

function isPlaceholder(val) {
  const t = String(val || "").trim();
  return !t || /^\{[^}]+\}$/.test(t) || /^\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Chờ hoàn thiện|TODO|TBD)\]$/i.test(t);
}

function isScenePlaceholderCell(val) {
  const t = String(val || "").trim();
  if (!t) return true;
  if (isPlaceholder(t) || SCENE_PLACEHOLDER_RE.test(t)) return true;
  if (/\{[^}]+\}/.test(t)) return true;
  return false;
}

function extractMarkdownSection(text, headingRe) {
  if (!text) return "";
  const lines = text.split("\n");
  let start = -1;
  let level = 2;
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^(#{1,6})\s+(.+)$/.exec(lines[i].trim());
    if (m && headingRe.test(m[2].trim())) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  if (start === -1) return "";
  const out = [];
  for (let i = start; i < lines.length; i += 1) {
    const m = /^(#{1,6})\s+/.exec(lines[i].trim());
    if (m && m[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join("\n").trim();
}

function parseMarkdownTables(text) {
  if (!text) return [];
  const lines = text.split("\n");
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    const sep = i + 1 < lines.length ? lines[i + 1].trim() : "";
    if (
      line.startsWith("|") &&
      sep.includes("|") &&
      sep.includes("-") &&
      /^[\s:|-]+$/.test(sep)
    ) {
      const parseRow = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|+|(?<!\\)\|+$/g, "")
          .split(/(?<!\\)\|/)
          .map((c) => c.trim().replace(/\\\|/g, "|"));
      const header = parseRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = parseRow(lines[i]);
        if (cells.some(Boolean)) rows.push(cells);
        i += 1;
      }
      tables.push({ header, rows });
      continue;
    }
    i += 1;
  }
  return tables;
}

function extractStyleSlices(text) {
  if (!text) return [];
  const lines = text.split("\n");
  const slices = [];
  let i = 0;
  while (i < lines.length) {
    const h = /^###\s+(.+)$/.exec(lines[i].trim());
    if (h && /(?:lát cắt|đoạn trích|nguyên văn|điểm neo)/i.test(h[1])) {
      const title = h[1].trim();
      let j = i + 1;
      const fencedLines = [];
      const plainLines = [];
      let inFence = false;
      let sawFence = false;
      while (j < lines.length && (inFence || !/^#{1,3}\s+/.test(lines[j].trim()))) {
        const ln = lines[j];
        if (/^\s*```/.test(ln)) {
          inFence = !inFence;
          sawFence = true;
          j += 1;
          continue;
        }
        if (inFence) fencedLines.push(ln);
        else if (!sawFence) plainLines.push(ln);
        j += 1;
      }
      const rawLines = sawFence
        ? fencedLines
        : plainLines.filter((ln) => !/^\s*\*{0,2}(?:xuất xứ|điểm minh họa|nguồn|giọng điệu|bối cảnh|học gì)\*{0,2}\s*[：:]/i.test(ln));
      const cleaned = rawLines
        .map((ln) => ln.replace(/^>\s?/, "").trim())
        .filter((ln) => ln && !/^\{[^}]+\}$/.test(ln))
        .join("\n")
        .trim();
      slices.push({ title, chars: visibleChars(cleaned) });
      i = j;
      continue;
    }
    i += 1;
  }
  return slices;
}

function validateStage1(root, errors, warnings, checked, requirePresent = false) {
  const ch1Path = path.join(root, "chuong", "chuong-1-phan-tich-sau.md");
  const ch1Text = readUtf8(ch1Path);
  if (ch1Text === null) {
    if (requirePresent) {
      errors.push("Stage 1 thiếu sản phẩm chính: chuong/chuong-1-phan-tich-sau.md");
    }
  } else {
    checked.push("chuong/chuong-1-phan-tich-sau.md");
    const goldenLabels = ["Móc câu mở đầu", "Phân tích điểm đã", "Móc câu cuối chương", "Yếu tố đáng học"];
    let hits = 0;
    for (const label of goldenLabels) {
      const m = new RegExp(`\\*{2}${label}\\*{2}[^：:\\n]*[：:]\\s*([^\\n]+)`, "i").exec(ch1Text);
      if (m && !isPlaceholder(m[1])) hits += 1;
    }
    if (hits < 2) {
      errors.push("chuong/chuong-1-phan-tich-sau.md thiếu trường cốt lõi in đậm (**Móc câu mở đầu** / **Phân tích điểm đã** / **Móc câu cuối chương** / **Yếu tố đáng học** — cần ít nhất 2 mục)");
    }
    const coreHookMatch = /\*{2}(?:Đường cảm xúc mở đầu|Mô hình cảm xúc mở đầu)\*{2}[：:]\s*([^\n]+)/i.exec(ch1Text);
    if (coreHookMatch && isPlaceholder(coreHookMatch[1])) {
      errors.push("chuong/chuong-1-phan-tich-sau.md mục \"**Đường cảm xúc mở đầu**\" vẫn đang là placeholder mẫu");
    }
  }
  const previewPath = path.join(root, "xem-nhanh.md");
  const previewText = readUtf8(previewPath);
  if (previewText === null) {
    if (requirePresent) {
      errors.push("Stage 1 thiếu sản phẩm chính: xem-nhanh.md");
    }
  } else {
    checked.push("xem-nhanh.md");
    for (const sec of ["Thông tin cơ bản", "Chấm điểm 3 chương vàng"]) {
      if (!new RegExp(`^#{2,3}\\s+${sec}(?:\\s|$|[（(])`, "im").test(previewText)) {
        errors.push(`xem-nhanh.md thiếu mục bắt buộc: ${sec}`);
      }
    }
    if (STUB_PLACEHOLDER_RE.test(previewText)) {
      errors.push("xem-nhanh.md còn sót placeholder mẫu chưa điền");
    }
  }
}

function validateStage3(root, errors, warnings, checked, requirePresent = false) {
  const plotDir = path.join(root, "cot-truyen");

  // 1) cot-truyen/mo-dun-cam-xuc.md
  const emPath = path.join(plotDir, "mo-dun-cam-xuc.md");
  const emText = readUtf8(emPath);
  if (emText === null) {
    if (requirePresent) {
      errors.push("Stage 3 thiếu sản phẩm chính: cot-truyen/mo-dun-cam-xuc.md");
    }
  }
  if (emText !== null) {
    checked.push("cot-truyen/mo-dun-cam-xuc.md");
    const cards = [];
    let cur = null;
    for (const raw of emText.split("\n")) {
      const hm = /^###\s+(EM-\d+[^\n]*)$/.exec(raw.trim());
      if (hm) {
        if (cur) cards.push(cur);
        cur = { title: hm[1].trim(), lines: [] };
        continue;
      }
      if (cur && /^#{1,2}\s+/.test(raw.trim())) {
        cards.push(cur);
        cur = null;
        continue;
      }
      if (cur) cur.lines.push(raw);
    }
    if (cur) cards.push(cur);
    if (!cards.length) {
      errors.push("cot-truyen/mo-dun-cam-xuc.md thiếu thẻ mô-đun `### EM-001 ...` để bên viết có thể trích xuất");
    } else {
      const coreLabels = ["Độc giả muốn xem gì", "Chuỗi cảm xúc", "Đơn vị kịch tính", "Phần có thể thay thế", "Không được sao chép"];
      for (const card of cards) {
        const body = card.lines.join("\n");
        let filled = 0;
        for (const label of coreLabels) {
          const mTbl = new RegExp(`^\\|\\s*\\*{0,2}${label}\\*{0,2}\\s*\\|\\s*([^|\\n]+)`, "im").exec(body);
          const mLst = new RegExp(`^\\s*[-*+]\\s*\\*{0,2}${label}\\*{0,2}\\s*[：:]\\s*(.+)$`, "im").exec(body);
          const val = (mTbl && mTbl[1]) || (mLst && mLst[1]) || "";
          if (!isPlaceholder(val)) filled += 1;
        }
        if (filled < 2) {
          errors.push(`cot-truyen/mo-dun-cam-xuc.md thẻ "${card.title}" thiếu trường cốt lõi hợp lệ`);
        }
      }
    }
  }

  // 2) cot-truyen/nhip-do.md
  const rhPath = path.join(plotDir, "nhip-do.md");
  const rhText = readUtf8(rhPath);
  if (rhText === null) {
    if (requirePresent) {
      errors.push("Stage 3 thiếu sản phẩm chính: cot-truyen/nhip-do.md");
    }
  }
  if (rhText !== null) {
    checked.push("cot-truyen/nhip-do.md");
    let rhCount = 0;
    let trCount = 0;
    let badRhRows = 0;
    let badTrRows = 0;
    for (const raw of rhText.split("\n")) {
      const trimmed = raw.trim();
      if (/^\|\s*RH-\d+\s*\|/.test(trimmed)) {
        if (/^\|\s*RH-\d+\s*\|([^|\n]+\|){5,}/.test(trimmed)) rhCount += 1;
        else badRhRows += 1;
      }
      if (/^\|\s*TR-\d+\s*\|/.test(trimmed)) {
        if (/^\|\s*TR-\d+\s*\|([^|\n]+\|){6,}/.test(trimmed)) trCount += 1;
        else badTrRows += 1;
      }
    }
    if (rhCount === 0 && trCount === 0 && badRhRows === 0 && badTrRows === 0) {
      errors.push("cot-truyen/nhip-do.md thiếu dòng bảng chuẩn RH-xxx (≥6 cột) hoặc TR-xxx (≥7 cột)");
    } else {
      if (badRhRows > 0) errors.push(`cot-truyen/nhip-do.md có ${badRhRows} dòng RH-xxx dưới 6 cột`);
      if (badTrRows > 0) errors.push(`cot-truyen/nhip-do.md có ${badTrRows} dòng TR-xxx dưới 7 cột`);
      if (rhCount === 0 && badRhRows === 0) warnings.push("cot-truyen/nhip-do.md chưa có dòng bảng vòng lặp điểm đã RH-xxx (≥6 cột)");
      if (trCount === 0 && badTrRows === 0) warnings.push("cot-truyen/nhip-do.md chưa có dòng bảng điểm chạm cảm xúc TR-xxx (≥7 cột)");
    }
    const hasSceneProgHeading = /^#{2,3}\s+Triển khai thông tin cảnh trọng tâm(?:\s|$|[（(])/im.test(rhText);
    if (hasSceneProgHeading) {
      const spSec = extractMarkdownSection(rhText, /^Triển khai thông tin cảnh trọng tâm(?:\s|$|[（(])/i);
      const spTables = parseMarkdownTables(spSec).filter((t) => t.header.length >= 5);
      if (!spTables.length) {
        errors.push("cot-truyen/nhip-do.md có mục \"## Triển khai thông tin cảnh trọng tâm\" nhưng thiếu bảng Markdown ≥5 cột");
      } else {
        const validRows = spTables
          .flatMap((t) => t.rows)
          .filter((r) => r.length >= 5 && r.slice(0, 5).every((c) => !isScenePlaceholderCell(c)));
        if (!validRows.length) {
          errors.push("cot-truyen/nhip-do.md mục \"## Triển khai thông tin cảnh trọng tâm\" thiếu ít nhất 1 dòng dữ liệu hợp lệ đủ 5 cột");
        } else if (validRows.length > 4) {
          warnings.push(`cot-truyen/nhip-do.md mục \"## Triển khai thông tin cảnh trọng tâm\" có ${validRows.length} dòng (chỉ nên chọn 1–3 cảnh đắt giá nhất)`);
        }
      }
    }
    if (/^#{2,3}\s+Bảng đẩy tiến thông tin trọng tâm(?:\s|$|[（(])/im.test(rhText)) {
      const infoSec = extractMarkdownSection(rhText, /^Bảng đẩy tiến thông tin trọng tâm(?:\s|$|[（(])/i);
      const infoTables = parseMarkdownTables(infoSec);
      if (infoTables.length && infoTables[0].header.length < 7) {
        warnings.push("cot-truyen/nhip-do.md mục \"## Bảng đẩy tiến thông tin trọng tâm\" có dưới 7 cột (nên thêm cột \"Chênh lệch thông tin độc giả & nhân vật\")");
      }
    }
    if (/^#{2,3}\s+Bảng phục bút xuyên chương(?:\s|$|[（(])/im.test(rhText)) {
      const fsSec = extractMarkdownSection(rhText, /^Bảng phục bút xuyên chương(?:\s|$|[（(])/i);
      const fsTables = parseMarkdownTables(fsSec).filter((t) => t.header.length >= 5);
      const fsRows = fsTables.flatMap((t) => t.rows).filter((r) => r.length >= 5 && !isPlaceholder(r[0]) && !isPlaceholder(r[1]));
      if (!fsTables.length || !fsRows.length) {
        errors.push("cot-truyen/nhip-do.md có mục \"## Bảng phục bút xuyên chương\" nhưng thiếu dòng dữ liệu ≥5 cột hợp lệ");
      }
    }
  }

  // 3) cot-truyen/tuyen-truyen.md
  const slPath = path.join(plotDir, "tuyen-truyen.md");
  const slText = readUtf8(slPath);
  if (slText !== null) {
    checked.push("cot-truyen/tuyen-truyen.md");
    const fwSec = extractMarkdownSection(slText, /^(?:Khung truyện|Khung vĩ mô|Khung tổng thể)/i) || slText;
    const fwTables = parseMarkdownTables(fwSec);
    const dataRows = fwTables.flatMap((t) => t.rows).filter((r) => r.length >= 2 && !isPlaceholder(r[1]));
    if (dataRows.length < 2) {
      errors.push("cot-truyen/tuyen-truyen.md thiếu bảng khung truyện hợp lệ (cần ít nhất 2 dòng không phải placeholder)");
    } else if (!/điểm bán cốt lõi|điểm làm mới|vi sáng tạo/i.test(slText)) {
      warnings.push("cot-truyen/tuyen-truyen.md chưa ghi rõ điểm bán cốt lõi và điểm làm mới");
    }
    if (/^#{2,3}\s+(?:Cách đẩy tiến từng giai đoạn|Khung nhịp độ giai đoạn)(?:\s|$|[（(])/im.test(slText)) {
      const stSec = extractMarkdownSection(slText, /^(?:Cách đẩy tiến từng giai đoạn|Khung nhịp độ giai đoạn)(?:\s|$|[（(])/i);
      const stTables = parseMarkdownTables(stSec).filter((t) => t.header.length >= 4);
      const stRows = stTables.flatMap((t) => t.rows).filter((r) => r.length >= 4 && !isPlaceholder(r[0]) && !isPlaceholder(r[2]));
      if (!stTables.length || !stRows.length) {
        errors.push("cot-truyen/tuyen-truyen.md có mục giai đoạn nhưng thiếu dòng dữ liệu ≥4 cột hợp lệ");
      }
    }
  }

  // 4) cot-truyen/README.md + các thẻ phân đoạn
  const readmePath = path.join(plotDir, "README.md");
  const readmeText = readUtf8(readmePath);
  if (readmeText !== null) {
    checked.push("cot-truyen/README.md");
    const chainSec = extractMarkdownSection(readmeText, /^Danh sách chuỗi cốt truyện/i);
    if (!chainSec) {
      warnings.push("cot-truyen/README.md thiếu mục \"Danh sách chuỗi cốt truyện\"");
    } else {
      const chainRows = parseMarkdownTables(chainSec)
        .flatMap((t) => t.rows)
        .filter((r) => r.length >= 4 && !isPlaceholder(r[0]));
      if (!chainRows.length) {
        errors.push("cot-truyen/README.md mục \"Danh sách chuỗi cốt truyện\" thiếu dòng dữ liệu ≥4 cột hợp lệ");
      }
    }
    const unitSec = extractMarkdownSection(readmeText, /^Danh sách đơn vị cốt truyện/i);
    if (!unitSec) {
      errors.push("cot-truyen/README.md thiếu mục \"Danh sách đơn vị cốt truyện\"");
    } else {
      const unitRows = parseMarkdownTables(unitSec)
        .flatMap((t) => t.rows)
        .filter((r) => r.length >= 2 && !isPlaceholder(r[0]));
      if (!unitRows.length) {
        errors.push("cot-truyen/README.md mục \"Danh sách đơn vị cốt truyện\" chưa có dòng hợp lệ");
      } else {
        const plotDirResolved = path.resolve(plotDir);
        const plotDirPrefix = `${plotDirResolved}${path.sep}`;
        for (const r of unitRows) {
          const rawCell = r[0].trim();
          const mdLink = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(rawCell);
          const fileName = (mdLink ? mdLink[2] : rawCell)
            .replace(/`/g, "")
            .replace(/^\.\//, "")
            .replace(/^cot-truyen\//, "")
            .trim();
          if (!fileName) continue;
          const unitFile = path.resolve(plotDirResolved, fileName.endsWith(".md") ? fileName : `${fileName}.md`);
          if (!unitFile.startsWith(plotDirPrefix)) {
            errors.push(`cot-truyen/README.md trỏ ra ngoài thư mục cot-truyen/: ${rawCell}`);
            continue;
          }
          if (!isNonEmptyFile(unitFile)) {
            errors.push(`cot-truyen/README.md trỏ tới file đơn vị bị thiếu hoặc rỗng: cot-truyen/${path.basename(unitFile)}`);
            continue;
          }
          const unitText = readUtf8(unitFile) || "";
          const hasKvTable = parseMarkdownTables(unitText).some(
            (t) => t.header.length >= 2 && /mục|hạng mục/i.test(t.header[0]) && t.rows.some((row) => row.length >= 2 && !isPlaceholder(row[1]))
          );
          if (!hasKvTable) {
            errors.push(`cot-truyen/${path.basename(unitFile)} thiếu bảng cặp khóa-giá trị "| Mục | Nội dung |"`);
          }
        }
      }
    }
  } else if (isDir(plotDir)) {
    const unitFiles = fs
      .readdirSync(plotDir)
      .filter((n) => n.endsWith(".md") && !EXCLUDED_PLOT_FILES.has(n));
    for (const name of unitFiles) {
      const unitText = readUtf8(path.join(plotDir, name)) || "";
      const hasKvTable = parseMarkdownTables(unitText).some(
        (t) => t.header.length >= 2 && /mục|hạng mục/i.test(t.header[0]) && t.rows.some((row) => row.length >= 2 && !isPlaceholder(row[1]))
      );
      if (!hasKvTable) {
        warnings.push(`cot-truyen/${name} thiếu bảng cặp khóa-giá trị "| Mục | Nội dung |"`);
      }
    }
  }
}

function validateStage4(root, errors, warnings, checked, requirePresent = false) {
  const relPath = path.join(root, "nhan-vat", "quan-he-nhan-vat.md");
  const relText = readUtf8(relPath);
  if (relText === null && requirePresent) {
    errors.push("Stage 4 thiếu sản phẩm chính: nhan-vat/quan-he-nhan-vat.md");
  }
  if (relText !== null) {
    checked.push("nhan-vat/quan-he-nhan-vat.md");
    const isRelationTable = (t) => {
      if (t.header.length < 5) return false;
      const hasPairCol = t.header.some((h) => (/chủ thể/i.test(h) && /khách thể|đối tượng/i.test(h)) || /hướng quan hệ/i.test(h));
      const hasSrc = t.header.some((h) => /^(?:chủ thể|nhân vật a|a|bên a)$/i.test(h));
      const hasTgt = t.header.some((h) => /^(?:khách thể|đối tượng|nhân vật b|b|bên b)$/i.test(h));
      return hasPairCol || (hasSrc && hasTgt);
    };
    const tables = parseMarkdownTables(relText).filter(isRelationTable);
    if (!tables.length) {
      errors.push("nhan-vat/quan-he-nhan-vat.md thiếu bảng quan hệ chuẩn ≥5 cột (cột \"Chủ thể → Khách thể\" hoặc cặp cột riêng)");
    } else {
      const ARROW_TOKENS = ["<->", "<=>", "-->", "↔", "⇔", "→", "->", "⇒", "=>", "—>", "－>"];
      const splitByArrows = (text) => {
        const parts = [];
        let buf = "";
        for (let i = 0; i < text.length; ) {
          const tok = ARROW_TOKENS.find((t) => text.startsWith(t, i));
          if (tok) {
            parts.push(buf.trim());
            buf = "";
            i += tok.length;
          } else {
            buf += text[i];
            i += 1;
          }
        }
        parts.push(buf.trim());
        return parts;
      };
      const hasValidArrowPair = (text) => {
        const parts = splitByArrows(text);
        return parts.length >= 2 && parts.every((p) => p.length > 0 && !isPlaceholder(p));
      };
      let validEdges = 0;
      let badPairRows = 0;
      let hasFaction = false;
      let hasKnowledge = false;
      for (const tbl of tables) {
        const hdrJoined = tbl.header.join("|");
        if (/phe phái|chiến tuyến/i.test(hdrJoined)) hasFaction = true;
        if (/biết tình hình|mức độ biết/i.test(hdrJoined)) hasKnowledge = true;
        const pairIdx = tbl.header.findIndex((h) => (/chủ thể/i.test(h) && /khách thể|đối tượng/i.test(h)) || /hướng quan hệ/i.test(h));
        const srcIdx = tbl.header.findIndex((h) => /^(?:chủ thể|nhân vật a|a|bên a)$/i.test(h));
        const tgtIdx = tbl.header.findIndex((h) => /^(?:khách thể|đối tượng|nhân vật b|b|bên b)$/i.test(h));
        for (const r of tbl.rows) {
          if (pairIdx >= 0) {
            const pair = (r[pairIdx] || "").trim();
            if (isPlaceholder(pair)) continue;
            if (hasValidArrowPair(pair)) {
              validEdges += 1;
            } else {
              badPairRows += 1;
            }
          } else if (srcIdx >= 0 && tgtIdx >= 0) {
            const src = (r[srcIdx] || "").trim();
            const tgt = (r[tgtIdx] || "").trim();
            if (isPlaceholder(src) && isPlaceholder(tgt)) continue;
            if (!isPlaceholder(src) && !isPlaceholder(tgt)) validEdges += 1;
            else badPairRows += 1;
          }
        }
      }
      if (validEdges === 0) {
        errors.push("nhan-vat/quan-he-nhan-vat.md không có dòng quan hệ hợp lệ với mũi tên `→`/`↔`, render_relation_chart.py sẽ vẽ biểu đồ rỗng");
      } else if (badPairRows > 0) {
        errors.push(`nhan-vat/quan-he-nhan-vat.md có ${badPairRows} dòng thiếu mũi tên hoặc bỏ trống một đầu (cần dạng A → B)`);
      }
      if (!hasFaction || !hasKnowledge) {
        warnings.push("nhan-vat/quan-he-nhan-vat.md chưa có cột khuyên dùng \"Phe phái\" / \"Mức độ biết tình hình\"");
      }
    }
  }
  const cheatPath = path.join(root, "thiet-lap", "the-gioi", "kim-chi-tay.md");
  const cheatText = readUtf8(cheatPath);
  if (cheatText !== null && !/không có bàn tay vàng rõ rệt|không có kim chỉ tay/i.test(cheatText)) {
    checked.push("thiet-lap/the-gioi/kim-chi-tay.md");
    const kvTables = parseMarkdownTables(cheatText).filter(
      (t) => t.header.length >= 2 && /mục|trường/i.test(t.header[0])
    );
    if (kvTables.length) {
      const validRows = kvTables.flatMap((t) => t.rows).filter((r) => r.length >= 2 && !isPlaceholder(r[1]));
      if (validRows.length < 2) {
        errors.push("thiet-lap/the-gioi/kim-chi-tay.md có bảng khóa-giá trị nhưng chưa đủ 2 dòng hợp lệ");
      }
    }
  }
}

function validateStage5(root, errors, warnings, checked, requirePresent = false) {
  const reportPath = path.join(root, "bao-cao-phan-tich.md");
  const reportText = readUtf8(reportPath);
  if (reportText === null && requirePresent) {
    errors.push("Stage 5 thiếu sản phẩm chính: bao-cao-phan-tich.md");
  }
  if (reportText !== null) {
    checked.push("bao-cao-phan-tich.md");
    const missing = REPORT_REQUIRED_SECTIONS.filter(
      (sec) => !new RegExp(`^#{2,3}\\s+${sec}(?:\\s|$|[（(])`, "im").test(reportText)
    );
    if (missing.length) {
      errors.push(`bao-cao-phan-tich.md thiếu các mục bắt buộc: ${missing.join(", ")}`);
    }
    if (/\{(?:điểm hút độc giả|tên công thức|tên kỹ thuật|tổng số chương|thể loại)\}/i.test(reportText) || STUB_PLACEHOLDER_RE.test(reportText)) {
      errors.push("bao-cao-phan-tich.md còn sót placeholder mẫu chưa điền");
    }
  }
}

function validateStage6(root, errors, warnings, checked, requirePresent = false) {
  const stylePath = path.join(root, "van-phong.md");
  const styleText = readUtf8(stylePath);
  if (styleText === null && requirePresent) {
    errors.push("Stage 6 thiếu sản phẩm chính: van-phong.md");
  }
  if (styleText !== null) {
    checked.push("van-phong.md");
    if (!/Văn phong khả dụng\s*[：:]\s*Có/i.test(styleText)) {
      errors.push("van-phong.md thiếu nhãn \"Văn phong khả dụng: Có\"");
    }
    if (!/^#{2,3}\s+Chỉ số định lượng cảm giác đọc/im.test(styleText)) {
      errors.push("van-phong.md thiếu mục \"## Chỉ số định lượng cảm giác đọc\"");
    }
    const hasFormula = /^#{2,3}\s+(?:Cách viết cảnh thường gặp|Thẻ công thức kỹ thuật)/im.test(styleText);
    const hasLegacyTech = /^#{2,3}\s+Kỹ thuật đáng học/im.test(styleText);
    if (!hasFormula && !hasLegacyTech) {
      errors.push("van-phong.md thiếu mục \"## Cách viết cảnh thường gặp\" (hoặc \"## Kỹ thuật đáng học\")");
    } else if (!hasFormula) {
      warnings.push("van-phong.md chưa có bảng \"## Cách viết cảnh thường gặp\"");
    }
    const slices = extractStyleSlices(styleText);
    if (slices.length < 3) {
      errors.push(`van-phong.md chưa đủ 3 đoạn trích mẫu hợp lệ (phát hiện ${slices.length} đoạn, cần dạng \`### Đoạn trích A — Giọng điệu: ... | Bối cảnh: ...\`)`);
    } else {
      const weak = slices.filter((s) => s.chars < 200);
      if (weak.length) {
        errors.push(`van-phong.md có ${weak.length} đoạn trích mẫu quá ngắn (<200 ký tự) hoặc vẫn là placeholder (${weak.map((w) => w.title).join(", ")})`);
      }
      const untagged = slices.filter((s) => !/giọng điệu|bối cảnh/i.test(s.title));
      if (untagged.length === slices.length) {
        warnings.push("Tiêu đề các đoạn trích mẫu trong van-phong.md nên ghi rõ \"Giọng điệu: ... | Bối cảnh: ...\" để dễ đối chiếu theo cảnh");
      }
    }
    if (/^#{2,3}\s+(?:Câu hay và thoại đắt|Câu đắt và ngữ liệu đồng cảm)(?:\s|$|[（(])/im.test(styleText)) {
      const qSec = extractMarkdownSection(styleText, /^(?:Câu hay và thoại đắt|Câu đắt và ngữ liệu đồng cảm)(?:\s|$|[（(])/i);
      const qTables = parseMarkdownTables(qSec).filter((t) => t.header.length >= 4);
      const qRows = qTables
        .flatMap((t) => t.rows)
        .filter(
          (r) =>
            r.length >= 4 &&
            r.slice(0, 3).every((c) => !isScenePlaceholderCell(c)) &&
            !isPlaceholder(r[3]) &&
            !SCENE_PLACEHOLDER_RE.test(String(r[3] || "").trim())
        );
      if (!qTables.length || !qRows.length) {
        errors.push("van-phong.md có mục \"## Câu hay và thoại đắt\" nhưng thiếu dòng dữ liệu ≥4 cột hợp lệ");
      }
    }
    if (/\{(?:đoạn trích liên tiếp|trung vị độ dài đoạn|cách đẩy thoại)\}/i.test(styleText) || STUB_PLACEHOLDER_RE.test(styleText)) {
      errors.push("van-phong.md còn sót placeholder mẫu chưa điền");
    }
  }
}

function validateLongOutput(dirPath, options = {}) {
  const root = path.resolve(dirPath);
  const errors = [];
  const warnings = [];
  const checked = [];
  if (!isDir(root)) {
    return { ok: false, root, errors: [`Thư mục không tồn tại: ${root}`], warnings, checked };
  }
  const stage = options && options.stage ? String(options.stage).toLowerCase() : null;
  const requirePresent = Boolean(options && options.requirePresent);
  if (stage === "stage1") validateStage1(root, errors, warnings, checked, requirePresent);
  if (!stage || stage === "stage3") validateStage3(root, errors, warnings, checked, requirePresent);
  if (!stage || stage === "stage4") validateStage4(root, errors, warnings, checked, requirePresent);
  if (!stage || stage === "stage5") validateStage5(root, errors, warnings, checked, requirePresent);
  if (!stage || stage === "stage6") validateStage6(root, errors, warnings, checked, requirePresent);
  return { ok: errors.length === 0, root, errors, warnings, checked };
}

function main(argv) {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(USAGE);
    return 0;
  }
  let wantJson = false;
  let stage = null;
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") wantJson = true;
    else if (arg === "--stage") {
      if (i + 1 >= argv.length) {
        process.stderr.write(`Thiếu giá trị cho --stage\n${USAGE}`);
        return 2;
      }
      i += 1;
      stage = argv[i];
      if (!["stage1", "stage3", "stage4", "stage5", "stage6"].includes(stage)) {
        process.stderr.write(`Giá trị --stage không hợp lệ: ${stage}\n${USAGE}`);
        return 2;
      }
    } else if (arg.startsWith("--")) {
      process.stderr.write(`Tham số không hợp lệ: ${arg}\n${USAGE}`);
      return 2;
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    process.stderr.write(`Cần đúng 1 đường dẫn thư mục phân tích.\n${USAGE}`);
    return 2;
  }
  const result = validateLongOutput(positional[0], { stage, requirePresent: Boolean(stage) });
  if (wantJson) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else if (result.ok) {
    process.stdout.write(
      `PASS: ${result.root} (đã kiểm ${result.checked.length} file${
        result.warnings.length ? `; cảnh báo: ${result.warnings.join("; ")}` : ""
      })\n`
    );
  } else {
    process.stdout.write(`FAIL: ${result.root}\n${result.errors.map((e) => `- ${e}`).join("\n")}\n`);
  }
  return result.ok ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  validateLongOutput,
  extractStyleSlices,
  REPORT_REQUIRED_SECTIONS,
};

#!/usr/bin/env node
"use strict";

// Trộn khối chỉ dẫn vi-story-creator của một host vào file chỉ dẫn dự án.
//
// CLAUDE.md và AGENTS.md dùng chung ở thư mục gốc mỗi host giữ một khối được quản lý:
//
//     <!-- vi-story-creator:codex BẮT ĐẦU: thay thế toàn bộ khối khi triển khai lại, hãy viết nội dung riêng bên ngoài khối -->
//     ...template đã kết xuất...
//     <!-- vi-story-creator:codex KẾT THÚC -->
//
// Triển khai lại chỉ thay đúng khối của host hiện tại; nội dung bên ngoài khối và
// khối của host khác giữ nguyên từng byte. Các file cũ chưa có khối được chuyển đổi
// một lần: xóa tiêu đề vi-story-creator, lời mở đầu và các mục do template quản lý để đặt khối vào.

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const HOSTS = Object.freeze([
  "claude-code",
  "opencode",
  "codex",
  "zcode",
  "openclaw",
  "reasonix",
  "generic",
]);
// Các mục từng có ở template cũ nhưng nay đã bỏ; dọn luôn khi chuyển đổi file cũ.
const RETIRED_HEADINGS = new Set(["Quy tắc cộng tác"]);
// Các mục tên quá phổ biến: chỉ coi là do vi-story-creator quản lý nếu có dấu hiệu vi-story-creator để tránh xóa nhầm nội dung tác giả.
const GENERIC_HEADINGS = new Set([
  "Bảng định tuyến Skill",
  "Cấu trúc thư mục",
  "Ràng buộc viết",
]);
const LEGACY_SIGNALS = Object.freeze([
  "story-",
  "kho-phan-tich",
  "theo-doi/",
  "dan-y-chuong",
  "tri-nho-tac-gia",
  "vi-story-creator",
]);
// Các mục dùng chung giữa các host template; nếu file đã có khối host khác và ngoài khối không có tiêu đề cũ thì giữ nguyên cho tác giả.
const SHARED_HEADINGS = new Set([
  "Bảng định tuyến Skill",
  "Cấu trúc thư mục",
  "Ràng buộc viết",
  "Phối hợp với tác giả",
  "Khôi phục ngữ cảnh sau Compact",
]);
const TITLE_SIGNALS = Object.freeze(["Bộ công cụ viết tiểu thuyết mạng"]);
const LEGACY_MARKER = "<!-- managed-by: story-setup -->";
const HEADING_RE = /^##\s+(.+?)\s*$/;

class MergeError extends Error {
  constructor(message) {
    super(message);
    this.name = "MergeError";
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function beginMarker(host) {
  return `<!-- vi-story-creator:${host} BẮT ĐẦU: thay thế toàn bộ khối khi triển khai lại, hãy viết nội dung riêng bên ngoài khối -->`;
}

function endMarker(host) {
  return `<!-- vi-story-creator:${host} KẾT THÚC -->`;
}

function blockRe(host) {
  const escaped = escapeRegExp(host);
  return new RegExp(
    `^<!-- vi-story-creator:${escaped} BẮT ĐẦU[^\\n]*-->\\n[\\s\\S]*?^<!-- vi-story-creator:${escaped} KẾT THÚC -->[ \\t]*$`,
    "gm"
  );
}

function splitLines(text) {
  if (!text) return [];
  const normalized = text.replace(/\r\n?/g, "\n");
  return (normalized.endsWith("\n") ? normalized.slice(0, -1) : normalized).split("\n");
}

function renderBlock(template, host, projectName) {
  const body = template
    .replace(/\r\n/g, "\n")
    .split("{ten-du-an}")
    .join(projectName)
    .split("{ten-du-an}")
    .join(projectName)
    .replace(/^\n+|\n+$/g, "");
  if (body.includes("<!-- vi-story-creator:")) {
    throw new MergeError("Template không được chứa dấu đánh dấu vi-story-creator riêng");
  }
  return `${beginMarker(host)}\n${body}\n${endMarker(host)}`;
}

function managedHeadings(template) {
  const headings = new Set(RETIRED_HEADINGS);
  for (const line of splitLines(template)) {
    const match = line.match(HEADING_RE);
    if (match) headings.add(match[1]);
  }
  return headings;
}

function protectedSpans(text) {
  const spans = [];
  const anyBeginRe = /^<!-- vi-story-creator:([a-z-]+) BẮT ĐẦU[^\n]*-->$/gm;
  let match;
  while ((match = anyBeginRe.exec(text)) !== null) {
    const host = match[1];
    const endRe = new RegExp(`^<!-- vi-story-creator:${escapeRegExp(host)} KẾT THÚC -->[ \\t]*$`, "gm");
    endRe.lastIndex = match.index + match[0].length;
    const end = endRe.exec(text);
    if (!end) {
      throw new MergeError(`Khối vi-story-creator:${host} chưa được đóng`);
    }
    spans.push([match.index, end.index + end[0].length]);
  }
  return spans;
}

function titleRe(template) {
  const first = splitLines(template).find((line) => line.startsWith("# ")) || "";
  if (!TITLE_SIGNALS.some((signal) => first.includes(signal))) return null;
  const parts = first
    .trim()
    .split(/\{ten-du-an\}/)
    .map((part) => escapeRegExp(part));
  return new RegExp("^" + parts.join(".*") + "\\s*$");
}

function stripLegacy(text, template) {
  let headings = managedHeadings(template);
  const ownTitle = titleRe(template);
  const spans = protectedSpans(text);
  const lines = text.split("\n");
  const offsets = [];
  let pos = 0;
  for (const line of lines) {
    offsets.push(pos);
    pos += line.length + 1;
  }

  function insideBlock(index) {
    const offset = offsets[index];
    return spans.some(([start, end]) => start <= offset && offset < end);
  }

  // Dấu hiệu bản triển khai cũ: ngoài khối có dòng tiêu đề vi-story-creator hoặc marker managed-by cũ.
  const outside = lines.filter((_, i) => !insideBlock(i));
  const legacyDeploy = outside.some(
    (line) =>
      (line.startsWith("# ") && TITLE_SIGNALS.some((signal) => line.includes(signal))) ||
      line.trim() === LEGACY_MARKER
  );
  if (!legacyDeploy) {
    if (!spans.length) {
      return { text, insertAt: null, removed: [] };
    }
    // Đã có khối host khác: các mục dùng chung đã được host chuyển đổi trước xử lý, chỉ lọc mục riêng.
    headings = new Set(
      [...headings].filter((h) => !SHARED_HEADINGS.has(h) && !RETIRED_HEADINGS.has(h))
    );
  } else {
    // Khi chuyển đổi từ bản triển khai cũ (kể cả tiếng Trung sang tiếng Việt), nhận diện thêm các mục dùng chung.
    for (const h of SHARED_HEADINGS) headings.add(h);
  }

  // Tách các dòng ngoài khối thành hai loại đoạn: "tiêu đề host + lời mở đầu" và "mục ##".
  const pieces = [];
  let index = 0;
  while (index < lines.length) {
    if (insideBlock(index)) {
      index += 1;
      continue;
    }
    const line = lines[index];
    const isAnyOhStoryTitle = line.startsWith("# ") && TITLE_SIGNALS.some((signal) => line.includes(signal));
    if ((ownTitle !== null && ownTitle.test(line)) || (legacyDeploy && isAnyOhStoryTitle)) {
      let end = index + 1;
      while (end < lines.length && !lines[end].startsWith("#") && !insideBlock(end)) {
        end += 1;
      }
      pieces.push(["#title", index, end]);
      index = end;
      continue;
    }
    const heading = line.match(HEADING_RE);
    if (heading) {
      let end = index + 1;
      while (
        end < lines.length &&
        !lines[end].startsWith("# ") &&
        !HEADING_RE.test(lines[end]) &&
        !insideBlock(end)
      ) {
        end += 1;
      }
      pieces.push([heading[1], index, end]);
      index = end;
      continue;
    }
    index += 1;
  }

  const removedRanges = [];
  const removedTitles = [];
  for (const [title, start, end] of pieces) {
    const body = lines.slice(start, end).join("\n");
    if (title === "#title") {
      removedRanges.push([start, end]);
      removedTitles.push(lines[start].replace(/^[# ]+/, "").trim());
    } else if (
      headings.has(title) &&
      (!GENERIC_HEADINGS.has(title) || LEGACY_SIGNALS.some((signal) => body.includes(signal)))
    ) {
      removedRanges.push([start, end]);
      removedTitles.push(title);
    }
  }
  if (!removedRanges.length) {
    return { text, insertAt: null, removed: [] };
  }

  const drop = new Set();
  for (const [start, end] of removedRanges) {
    for (let i = start; i < end; i++) drop.add(i);
  }
  const first = Math.min(...removedRanges.map(([start]) => start));
  const keptBefore = [];
  for (let i = 0; i < first; i++) {
    if (!drop.has(i)) keptBefore.push(lines[i]);
  }
  const keptAfter = [];
  for (let i = first; i < lines.length; i++) {
    if (!drop.has(i)) keptAfter.push(lines[i]);
  }
  const head = keptBefore.join("\n");
  const insertAt = head.length + (keptBefore.length ? 1 : 0);
  const newText = head + (keptBefore.length ? "\n" : "") + keptAfter.join("\n");
  return { text: newText, insertAt, removed: removedTitles };
}

function tidy(text) {
  return text.replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "") + "\n";
}

function countOccurrences(text, needle) {
  if (!text) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = text.indexOf(needle, idx)) !== -1) {
    count += 1;
    idx += needle.length;
  }
  return count;
}

function merge(existing, template, host, projectName) {
  const block = renderBlock(template, host, projectName);
  const crlf = existing
    ? countOccurrences(existing, "\r\n") > countOccurrences(existing, "\n") / 2
    : false;
  const text = existing.replace(/\r\n/g, "\n");
  const report = { host, removed_legacy_sections: [] };
  let merged;

  if (!text.trim()) {
    report.status = "created";
    merged = block + "\n";
  } else {
    protectedSpans(text); // Kiểm tra các khối sẵn có đều đã đóng
    const pattern = blockRe(host);
    const matches = [...text.matchAll(pattern)];
    if (matches.length > 1) {
      throw new MergeError(`Có nhiều hơn một khối vi-story-creator:${host}`);
    }
    if (matches.length === 1) {
      report.status = "replaced";
      const m = matches[0];
      merged = tidy(text.slice(0, m.index) + block + text.slice(m.index + m[0].length));
    } else {
      const { text: stripped, insertAt, removed } = stripLegacy(text, template);
      if (insertAt === null) {
        report.status = "appended";
        merged = tidy(text.replace(/\n+$/g, "") + "\n\n" + block);
      } else {
        report.status = "migrated";
        report.removed_legacy_sections = removed;
        const before = stripped.slice(0, insertAt);
        const after = stripped.slice(insertAt);
        merged = tidy(
          (before.trim() ? before.replace(/\n+$/g, "") + "\n\n" : "") +
            block +
            (after.trim() ? "\n\n" + after.replace(/^\n+/g, "") : "")
        );
      }
    }
  }

  if (crlf) {
    merged = merged.replace(/\n/g, "\r\n");
  }
  return { merged, report };
}

function atomicWrite(filePath, text) {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.${base}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`);
  let fd = null;
  try {
    fd = fs.openSync(tmp, "wx", 0o644);
    fs.writeSync(fd, text, 0, "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, filePath);
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch (_) {}
    }
    try {
      fs.unlinkSync(tmp);
    } catch (_) {}
    throw err;
  }
}

function toAsciiJson(value) {
  return JSON.stringify(value).replace(/[^\x00-\x7F]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return "\\u" + code.toString(16).padStart(4, "0");
  });
}

class CliUsageError extends Error {
  constructor(message) {
    super(message);
    this.name = "CliUsageError";
  }
}

const USAGE =
  "Cách dùng: merge-project-instructions.js --host <host> --template <path> --existing <path> --output <path> --project-name <name>\n";

const VALUE_FLAGS = new Set(["--host", "--template", "--existing", "--output", "--project-name"]);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      return { help: true };
    }
    let flag = arg;
    let inlineValue = null;
    const eqIdx = arg.indexOf("=");
    if (arg.startsWith("--") && eqIdx !== -1) {
      flag = arg.slice(0, eqIdx);
      inlineValue = arg.slice(eqIdx + 1);
    }
    if (VALUE_FLAGS.has(flag)) {
      const value = inlineValue !== null ? inlineValue : argv[++i];
      if (value === undefined) {
        throw new CliUsageError(`merge-project-instructions: ${flag} cần một giá trị\n`);
      }
      args[flag.slice(2)] = value;
    } else {
      throw new CliUsageError(`merge-project-instructions: tham số không xác định: ${arg}\n`);
    }
  }
  const required = ["host", "template", "existing", "output", "project-name"];
  for (const key of required) {
    if (args[key] === undefined) {
      throw new CliUsageError(`merge-project-instructions: thiếu tùy chọn bắt buộc --${key}\n`);
    }
  }
  if (!HOSTS.includes(args.host)) {
    throw new CliUsageError(
      `merge-project-instructions: giá trị --host không hợp lệ: ${args.host} (chọn từ ${HOSTS.join(", ")})\n`
    );
  }
  args.help = false;
  return args;
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    if (err instanceof CliUsageError) {
      process.stderr.write(err.message);
      return 2;
    }
    throw err;
  }
  if (args.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  try {
    const template = fs.readFileSync(args.template, "utf8");
    const existing =
      fs.existsSync(args.existing) && fs.statSync(args.existing).isFile()
        ? fs.readFileSync(args.existing, "utf8")
        : "";
    const { merged, report } = merge(existing, template, args.host, args["project-name"]);
    const unchanged =
      merged === existing && path.resolve(args.output) === path.resolve(args.existing);
    if (!unchanged) {
      atomicWrite(args.output, merged);
    }
    // Chỉ xuất ASCII (escape Unicode) để tránh lỗi mã hóa bảng điều khiển trên Windows.
    process.stdout.write(toAsciiJson(report) + "\n");
    return 0;
  } catch (err) {
    process.stdout.write(toAsciiJson({ status: "error", error: String(err.message || err) }) + "\n");
    return 1;
  }
}

if (require.main === module) {
  process.exit(main());
}

module.exports = {
  HOSTS,
  MergeError,
  atomicWrite,
  beginMarker,
  endMarker,
  main,
  merge,
  protectedSpans,
  renderBlock,
  stripLegacy,
};

#!/usr/bin/env node
"use strict";

// Kiểm tra chỉ đọc một hồ sơ chuẩn bị xuất bản theo tài liệu tham khảo nền tảng.
//
// Quy tắc nền tảng được đọc từ YAML frontmatter của các file trong references/
// (mỗi loại tác phẩm một dòng JSON), nên thêm nền tảng mới không cần sửa script này.
// FAIL: file vi phạm quy ước định dạng hoặc chọn tùy chọn/thẻ nền tảng không có.
// WARN: giá trị đã xác nhận có thể bị nền tảng từ chối; tác giả tự quyết định.

const fs = require("node:fs");
const path = require("node:path");

const REFERENCES = path.resolve(__dirname, "../references");
const FORMAT_VERSION = "1";
const HEADER_KEYS = ["Phiên bản định dạng", "Nền tảng mục tiêu", "Loại tác phẩm", "Xác minh"];
const TAIL = ["Giới thiệu tác phẩm", "Chờ tác giả xác nhận", "Chờ nền tảng xác minh", "Ghi chú nguồn"];
const COVER_FIELDS = ["Chế độ", "Trạng thái", "Prompt", "Hình ảnh"];
const COVER_MODES = new Set(["Tạo trực tiếp", "Chỉ tạo prompt", "Tạm hoãn"]);
const BLANK = "(không điền)";
const WORK_TYPE_FALLBACK = {
  "Truyện dài": "truyen_dai",
  "Truyện ngắn": "truyen_ngan",
};
const PLACEHOLDER = new RegExp(
  "chờ(?:\\s+(?:tác\\s+giả|nền\\s+tảng))?\\s+(?:xác\\s+nhận|xác\\s+minh)" +
    "|(?<![^\\s（(【\\[<:、，,;])(?:chưa\\s*định|chưa\\s*chốt|tạm\\s*định|chưa\\s*có|bản\\s*nháp)(?=$|[\\s）)】\\]>、，,.;])" +
    "|(?:^|[（(【\\[<])\\s*đề\\s*xuất|đề\\s*xuất\\s*[：:]|đề\\s*xuất\\s+(?:ứng\\s*viên|bản\\s*nháp|điền|chọn|dùng|đổi)" +
    "|\\b(?:TBD|TODO)\\b",
  "i"
);

function splitLines(text) {
  if (!text) return [];
  const normalized = text.replace(/\r\n?/g, "\n");
  return (normalized.endsWith("\n") ? normalized.slice(0, -1) : normalized).split("\n");
}

function readUtf8(filePath) {
  return fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function frontmatter(filePath) {
  const text = readUtf8(filePath);
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return {};
  const meta = {};
  for (const line of splitLines(match[1])) {
    const idx = line.indexOf(": ");
    if (idx >= 0) {
      meta[line.slice(0, idx)] = line.slice(idx + 2);
    }
  }
  return meta;
}

function loadSpec(platform, workType) {
  const entries = fs
    .readdirSync(REFERENCES)
    .filter((name) => name.endsWith(".md"))
    .sort();
  const fallbackKey = WORK_TYPE_FALLBACK[workType];
  for (const name of entries) {
    const meta = frontmatter(path.join(REFERENCES, name));
    if (meta.platform === platform) {
      if (Object.prototype.hasOwnProperty.call(meta, workType)) {
        return JSON.parse(meta[workType]);
      }
      if (fallbackKey && Object.prototype.hasOwnProperty.call(meta, fallbackKey)) {
        return JSON.parse(meta[fallbackKey]);
      }
    }
  }
  throw new Error(`Chưa có tài liệu thích ứng cho "${platform}" với loại tác phẩm "${workType}".`);
}

function loadOptions(name) {
  const text = readUtf8(path.join(REFERENCES, name));
  const blocks = text.split(/^## /m).slice(1);
  const options = new Map();
  for (const block of blocks) {
    const nl = block.indexOf("\n");
    const field = (nl >= 0 ? block.slice(0, nl) : block).trim();
    const body = nl >= 0 ? block.slice(nl + 1) : "";
    const values = body.match(/^Giá trị đề xuất[：:]\s*(.+?)。?\s*$/m);
    if (values) {
      const limit = body.match(/^Quy tắc[：:].*?chọn\s*(?:tối đa\s*)?(\d+)\s*thẻ?/im);
      const items = values[1]
        .split(/[、,]/)
        .map((v) => v.trim())
        .filter(Boolean);
      options.set(field, [new Set(items), limit ? parseInt(limit[1], 10) : null]);
    }
  }
  if (!options.size) {
    throw new Error(`${name} không có danh sách giá trị đề xuất đọc được.`);
  }
  return options;
}

function unfenced(lines, start = 0, end = lines.length) {
  const kept = [];
  let fence = null;
  for (let index = start; index < end; index++) {
    const marker = lines[index].match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = null;
      }
    } else if (marker) {
      // Chỉ vào code block khi tìm thấy thẻ đóng khớp ở phía sau và info string hợp lệ
      const ch = marker[1][0];
      const len = marker[1].length;
      const info = marker[2].trim();
      const validInfo = ch === "`" ? !info.includes("`") : /^[A-Za-z0-9_+-]*$/.test(info);
      let hasClosing = false;
      if (validInfo) {
        for (let j = index + 1; j < end; j++) {
          const close = lines[j].match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
          if (close && close[1][0] === ch && close[1].length >= len) {
            hasClosing = true;
            break;
          }
        }
      }
      if (hasClosing) {
        fence = marker[1];
      } else {
        kept.push([index, lines[index]]);
      }
    } else {
      kept.push([index, lines[index]]);
    }
  }
  return kept;
}

function blockLines(lines, headings, position) {
  const start = headings[position][0] + 1;
  const end = position + 1 < headings.length ? headings[position + 1][0] : lines.length;
  return unfenced(lines, start, end)
    .map(([, line]) => line)
    .filter((line) => line.trim() !== "");
}

function parseFields(lines, where, errors) {
  const fields = new Map();
  for (const line of lines) {
    const match = line.match(/^- ([^：:]+)[：:]\s?(.*)$/);
    if (!match) {
      errors.push(`Mỗi trường trong "${where}" phải viết trên một dòng riêng theo mẫu "- Trường: giá trị": ${line.trim()}`);
      continue;
    }
    const name = match[1].trim();
    const value = match[2].trim();
    if (fields.has(name)) {
      errors.push(`Trường "${name}" trong "${where}" xuất hiện nhiều hơn một lần.`);
    }
    if (
      !(where === "Ảnh bìa" && (name === "Prompt" || name === "Hình ảnh" || name === "Trạng thái")) &&
      /[^\s、，,]+\s*[：:]/.test(value)
    ) {
      errors.push(`Dòng "${name}" trong "${where}" bị lẫn trường khác, hãy tách dòng.`);
    }
    fields.set(name, value);
  }
  return fields;
}

function checkValue(where, name, value, errors) {
  if (value && value !== BLANK && PLACEHOLDER.test(value)) {
    errors.push(`Trường "${name}" trong "${where}" đang chứa gợi ý hoặc từ giữ chỗ; chưa chốt thì để trống, quyết định bỏ qua thì ghi "${BLANK}".`);
  }
}

function valuesOf(value) {
  if (value === "" || value === BLANK) return [];
  return value
    .split(/[、,]/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

function arrayEqual(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function isAlnum(ch) {
  return /^[\p{L}\p{N}]$/u.test(ch);
}

function titleWarnings(title, rule) {
  const warnings = [];
  const chars = [...title];
  if (!rule.allow_spaces && chars.some((ch) => /\s/.test(ch))) {
    warnings.push("Tên sách không nên có khoảng trắng theo quy tắc nền tảng.");
  }
  const half = rule.half_width;
  let length = 0;
  for (const ch of chars) {
    length += half && ch.codePointAt(0) < 128 ? half : 1;
  }
  if (length > rule.max) {
    warnings.push(`Tên sách tính ${length} ký tự, vượt giới hạn nền tảng (${rule.max}).`);
  }
  if (Object.prototype.hasOwnProperty.call(rule, "symbols")) {
    const seen = new Set();
    const invalid = [];
    for (const ch of chars) {
      if (!isAlnum(ch) && !/\s/.test(ch) && !rule.symbols.includes(ch) && !seen.has(ch)) {
        seen.add(ch);
        invalid.push(ch);
      }
    }
    if (invalid.length) {
      warnings.push(`Tên sách chỉ được dùng các ký hiệu: ${rule.symbols}; không dùng: ${invalid.join("")}`);
    }
  }
  if (rule.warn_chars) {
    const found = [...new Set(chars.filter((ch) => rule.warn_chars.includes(ch)))];
    if (found.length) {
      warnings.push(`Tên sách chứa "${found.join("")}", nền tảng có thể từ chối ký hợp đồng.`);
    }
  }
  if (rule.warn_emoji && /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)/u.test(title)) {
    warnings.push("Tên sách chứa emoji, nền tảng có thể từ chối ký hợp đồng.");
  }
  return warnings;
}

function check(text) {
  const lines = splitLines(String(text).replace(/^\uFEFF/, ""));
  const headings = [];
  for (const [index, line] of unfenced(lines)) {
    const match = line.match(/^(#{1,6})\s+(.*?)\s*$/);
    if (match) {
      headings.push([index, match[1].length, match[2]]);
    }
  }
  const errors = [];
  const warnings = [];

  if (!headings.length || headings[0][1] !== 1 || !headings[0][2].startsWith("Tên sách:")) {
    return [["Tiêu đề đầu tiên phải là \"# Tên sách: <tên sách>\", phía trước chỉ đặt phần thông tin meta."], []];
  }
  const titleLine = headings[0][0];
  const headerLines = lines.slice(0, titleLine).filter((line) => line.trim() !== "");
  const headerMatches = headerLines.map((line) => line.match(/^> ([^：:]+)[：:]\s?(.*)$/));
  if (
    headerMatches.some((m) => !m) ||
    !arrayEqual(
      headerMatches.map((m) => m[1].trim()),
      HEADER_KEYS
    )
  ) {
    return [[`Phần meta đầu file phải mỗi dòng một mục (bắt đầu bằng "> Trường: giá trị"), theo đúng thứ tự: ${HEADER_KEYS.join(", ")}.`], []];
  }
  const meta = {};
  for (const m of headerMatches) {
    meta[m[1].trim()] = m[2].trim();
  }
  if (meta["Phiên bản định dạng"] !== FORMAT_VERSION) {
    return [[`Phiên bản định dạng phải là ${FORMAT_VERSION}.`], []];
  }
  let spec;
  try {
    spec = loadSpec(meta["Nền tảng mục tiêu"], meta["Loại tác phẩm"]);
  } catch (err) {
    return [[String(err.message || err)], []];
  }

  const colonIdx = headings[0][2].indexOf(":");
  const title = (colonIdx >= 0 ? headings[0][2].slice(colonIdx + 1) : "").trim();
  checkValue("Tên sách", "Tên sách", title, errors);
  if (title && title !== BLANK && !errors.length) {
    warnings.push(...titleWarnings(title, spec.title));
  }

  const hasSynopsis = spec.synopsis !== undefined ? spec.synopsis : true;
  const tagSectionEntries = Object.entries(spec.tag_sections);
  const sections = [
    "Ảnh bìa",
    ...tagSectionEntries.map(([name]) => name),
    ...(hasSynopsis ? TAIL : TAIL.slice(1)),
  ];
  const actualSubheadings = headings.slice(1);
  const sectionsMatch =
    actualSubheadings.length === sections.length &&
    actualSubheadings.every(([, level, name], i) => level === 2 && name === sections[i]);
  if (!sectionsMatch) {
    errors.push(`Các mục con cấp 2 phải theo đúng thứ tự: ${sections.join(" → ")}.`);
    return [errors, warnings];
  }

  const basics = parseFields(blockLines(lines, headings, 0), "Thông tin cơ bản", errors);
  if (!arrayEqual([...basics.keys()], spec.basics)) {
    errors.push(`Các trường cơ bản phải theo đúng thứ tự: ${spec.basics.join(", ")}.`);
  }
  for (const [name, value] of basics.entries()) {
    checkValue("Thông tin cơ bản", name, value, errors);
    const choices = spec.choices && spec.choices[name];
    if (choices && value !== "" && value !== BLANK && !choices.includes(value)) {
      errors.push(`${name} chỉ được chọn: ${choices.join(", ")}; không dùng "${value}".`);
    }
    const limit = spec.max_length && spec.max_length[name];
    const valueLen = [...value].length;
    if (limit && value !== BLANK && valueLen > limit) {
      warnings.push(`${name} có ${valueLen} ký tự, vượt giới hạn nền tảng (${limit}).`);
    }
  }

  const cover = parseFields(blockLines(lines, headings, 1), "Ảnh bìa", errors);
  if (!arrayEqual([...cover.keys()], COVER_FIELDS)) {
    errors.push(`Các trường trong mục Ảnh bìa phải theo đúng thứ tự: ${COVER_FIELDS.join(", ")}.`);
  }
  const coverMode = cover.get("Chế độ");
  if (coverMode && !COVER_MODES.has(coverMode)) {
    errors.push(`Chế độ ảnh bìa chỉ được là: ${[...COVER_MODES].sort().join(", ")}; chưa chọn thì để trống.`);
  }
  for (const fieldName of ["Trạng thái", "Prompt", "Hình ảnh"]) {
    if (cover.has(fieldName)) {
      checkValue("Ảnh bìa", fieldName, cover.get(fieldName), errors);
    }
  }

  tagSectionEntries.forEach(([section, rule], offset) => {
    const position = offset + 2;
    const fields = parseFields(blockLines(lines, headings, position), section, errors);
    const byVal = rule.by ? basics.get(rule.by) || "" : "";
    const file = rule.files["*"] || rule.files[byVal] || null;
    let options;
    if (file === null) {
      const firstFile = Object.values(rule.files)[0];
      options = loadOptions(firstFile);
      if ([...fields.values()].some((value) => valuesOf(value).length > 0)) {
        errors.push(`Trước khi điền "${section}", hãy xác định "${rule.by}" (${Object.keys(rule.files).join(" hoặc ")}).`);
      }
    } else {
      options = loadOptions(file);
    }
    if (!arrayEqual([...fields.keys()], [...options.keys()])) {
      errors.push(`Các trường trong "${section}" phải theo đúng thứ tự: ${[...options.keys()].join(", ")}.`);
    }
    let total = 0;
    for (const [name, value] of fields.entries()) {
      checkValue(section, name, value, errors);
      const chosen = valuesOf(value);
      total += chosen.length;
      if (!options.has(name) || file === null) continue;
      const [candidates, limit] = options.get(name);
      if (chosen.length !== new Set(chosen).size) {
        errors.push(`Trường "${name}" trong "${section}" có giá trị bị trùng.`);
      }
      if (limit && chosen.length > limit) {
        errors.push(`Trường "${name}" trong "${section}" chọn ${chosen.length} mục, vượt tối đa ${limit}.`);
      }
      for (const item of chosen) {
        if (!candidates.has(item)) {
          errors.push(`Giá trị "${item}" của "${name}" trong "${section}" không nằm trong danh sách đề xuất.`);
        }
      }
    }
    if (rule.total && total > rule.total) {
      errors.push(`Tổng số thẻ trong "${section}" là ${total}, vượt tối đa ${rule.total}.`);
    }
  });

  const synopsis = hasSynopsis
    ? blockLines(lines, headings, tagSectionEntries.length + 2).join("\n").trim()
    : BLANK;
  if (synopsis !== "" && synopsis !== BLANK) {
    checkValue("Giới thiệu tác phẩm", "Nội dung", synopsis, errors);
    const minLimit = spec.min_length && spec.min_length["Giới thiệu tác phẩm"];
    const limit = spec.max_length && spec.max_length["Giới thiệu tác phẩm"];
    const synLen = [...synopsis].length;
    if (minLimit && synLen < minLimit) {
      warnings.push(`Giới thiệu tác phẩm dài ${synLen} ký tự, dưới ngưỡng tối thiểu nền tảng (${minLimit}).`);
    }
    if (limit && synLen > limit) {
      warnings.push(`Giới thiệu tác phẩm dài ${synLen} ký tự, vượt ngưỡng tối đa nền tảng (${limit}).`);
    }
  }
  // Cho phép để trống trường chưa chốt vì đây là hồ sơ chuẩn bị, chưa phải gửi xuất bản.
  return [errors, warnings];
}

function main(argv = process.argv.slice(2)) {
  if (argv.length !== 1 || argv[0] === "-h" || argv[0] === "--help") {
    const out = argv.includes("-h") || argv.includes("--help") ? process.stdout : process.stderr;
    out.write("Cách dùng: check-publish-format.js <file>\n");
    return argv.includes("-h") || argv.includes("--help") ? 0 : 2;
  }
  let errors;
  let warnings;
  try {
    [errors, warnings] = check(readUtf8(argv[0]));
  } catch (err) {
    errors = [String(err.message || err)];
    warnings = [];
  }
  for (const warning of warnings) {
    process.stdout.write(`WARN: ${warning}\n`);
  }
  for (const error of errors) {
    process.stderr.write(`FAIL: ${error}\n`);
  }
  if (!errors.length) {
    process.stdout.write("PASS: Định dạng hồ sơ xuất bản và các mục chọn nền tảng hợp lệ\n");
  }
  return errors.length ? 1 : 0;
}

if (require.main === module) {
  process.exit(main());
}

module.exports = {
  BLANK,
  COVER_FIELDS,
  COVER_MODES,
  FORMAT_VERSION,
  HEADER_KEYS,
  REFERENCES,
  TAIL,
  check,
  loadOptions,
  loadSpec,
  main,
};

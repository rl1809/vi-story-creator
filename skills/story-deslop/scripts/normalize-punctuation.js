#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { loadStyleWhitelist, styleSpans } = require('./style-whitelist.js');

const USAGE = `Cách dùng: node normalize-punctuation.js [--check] [--mode=auto|long|short] [--quote-mode keep|curly|ascii|yan] <file...>

Chuẩn hóa dấu câu bản thảo tiếng Việt theo quy tắc tất định:
  - Chuyển các dấu câu toàn chiều rộng tiếng Trung vô tình lọt vào (。，“”！；：？【】) về dấu câu tiếng Việt/Latinh chuẩn
  - Thống nhất dấu ba chấm biến thể (……, ………+, 。。。+, .….) về "..."
  - Thống nhất gạch ngang kéo dài biến thể (——, ———+, --) về " — " hoặc khoảng số (10--20 -> 10–20)
  - Loại bỏ dòng kẻ ngang Markdown ("---") nằm giữa bản thảo
  - Giữ nguyên vùng nằm trong .deslop-whitelist cục bộ, HTML comment, YAML frontmatter và code fence
  - Kiểm tra thẻ HTML comment "<!--" chưa đóng
`;

const CJK_PUNCT_MAP = [
  ['。', '.'],
  ['，', ','],
  ['；', ';'],
  ['：', ':'],
  ['！', '!'],
  ['？', '?'],
  ['、', ','],
  ['（', '('],
  ['）', ')'],
  ['【', '['],
  ['】', ']'],
  ['「', '"'],
  ['」', '"'],
  ['『', "'"],
  ['』', "'"],
  ['《', '"'],
  ['》', '"'],
];

const options = {
  check: false,
  mode: 'auto',
  quoteMode: 'keep',
  files: [],
};

for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === '--check') {
    options.check = true;
  } else if (arg === '--mode') {
    const value = process.argv[i + 1];
    if (!value) die('--mode yêu cầu auto, long hoặc short');
    options.mode = value;
    i += 1;
  } else if (arg.startsWith('--mode=')) {
    options.mode = arg.slice('--mode='.length);
  } else if (arg === '--quote-mode') {
    const value = process.argv[i + 1];
    if (!value) die('--quote-mode yêu cầu keep, curly, ascii hoặc yan');
    options.quoteMode = value;
    i += 1;
  } else if (arg.startsWith('--quote-mode=')) {
    options.quoteMode = arg.slice('--quote-mode='.length);
  } else if (arg === '-h' || arg === '--help') {
    process.stdout.write(USAGE);
    process.exit(0);
  } else if (arg.startsWith('-')) {
    die(`Tham số không hợp lệ: ${arg}`);
  } else {
    options.files.push(arg);
  }
}

if (!['auto', 'long', 'short'].includes(options.mode)) die(`--mode không hợp lệ: ${options.mode}`);
if (!['keep', 'curly', 'ascii', 'yan'].includes(options.quoteMode)) die(`--quote-mode không hợp lệ: ${options.quoteMode}`);
if (options.files.length === 0) die('Chưa truyền file nào');

let totalFindings = 0;
let changedFiles = 0;
let failed = false;

for (const file of options.files) {
  const fullPath = path.resolve(file);
  let input;
  try {
    input = fs.readFileSync(fullPath, 'utf8');
  } catch (error) {
    failed = true;
    console.error(`${file}: không thể đọc file (${error.message})`);
    continue;
  }

  let whitelist;
  try {
    whitelist = loadStyleWhitelist(fullPath);
  } catch (error) {
    die(`${file}: không thể đọc .deslop-whitelist (${error.message})`);
  }

  const result = normalizeDocument(input, options.quoteMode, whitelist);
  totalFindings += result.findings.length;

  if (options.check) {
    for (const finding of result.findings) {
      console.log(`${file}:${finding.line}:${finding.column}: ${finding.type}: ${finding.message}`);
    }
    continue;
  }

  if (result.output !== input) {
    fs.writeFileSync(fullPath, result.output, 'utf8');
    changedFiles += 1;
    console.log(`${file}: đã chuẩn hóa (${result.findings.length} vấn đề)`);
  }
}

if (failed) process.exit(2);
if (options.check && totalFindings > 0) process.exit(1);
if (!options.check) console.log(`Hoàn tất. Số file đã cập nhật: ${changedFiles}`);

function die(message) {
  console.error(message);
  console.error(USAGE.trimEnd());
  process.exit(2);
}

function splitLinesKeepingEndings(input) {
  const lines = [];
  const endings = [];
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '\r') {
      lines.push(input.slice(start, i));
      if (input[i + 1] === '\n') {
        endings.push('\r\n');
        i += 1;
      } else {
        endings.push('\r');
      }
      start = i + 1;
    } else if (ch === '\n') {
      lines.push(input.slice(start, i));
      endings.push('\n');
      start = i + 1;
    }
  }
  if (start < input.length || input.length === 0) {
    lines.push(input.slice(start));
    endings.push('');
  }
  return { lines, endings };
}

function hasYamlFrontMatter(lines) {
  if (!lines.length || lines[0].trim() !== '---') return false;
  for (let i = 1; i < Math.min(lines.length, 200); i += 1) {
    if (lines[i].trim() === '---') return true;
  }
  return false;
}

function parseOpeningFence(line) {
  const m = /^\s*(`{3,}|~{3,})/.exec(line);
  return m ? { char: m[1][0], length: m[1].length } : null;
}

function isClosingFence(line, fence) {
  const m = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
  return Boolean(m && m[1][0] === fence.char && m[1].length >= fence.length);
}

function htmlCommentSpans(line, commentOpenBefore) {
  const spans = [];
  let open = commentOpenBefore;
  let pos = 0;
  while (pos < line.length) {
    if (open) {
      const end = line.indexOf('-->', pos);
      if (end === -1) {
        spans.push([pos, line.length]);
        return { spans, commentOpen: true };
      }
      spans.push([pos, end + 3]);
      pos = end + 3;
      open = false;
    } else {
      const start = line.indexOf('<!--', pos);
      if (start === -1) return { spans, commentOpen: false };
      const end = line.indexOf('-->', start + 4);
      if (end === -1) {
        spans.push([start, line.length]);
        return { spans, commentOpen: true };
      }
      spans.push([start, end + 3]);
      pos = end + 3;
    }
  }
  return { spans, commentOpen: open };
}

function insideSpans(idx, spans) {
  return spans.some(([s, e]) => idx >= s && idx < e);
}

function normalizeLineText(line, lineNo, commentOpenBefore, whitelist, quoteMode) {
  const findings = [];
  const { spans: commentSpans, commentOpen } = htmlCommentSpans(line, commentOpenBefore);
  const protectedSpans = commentSpans.concat(styleSpans(line, whitelist));

  let out = '';
  for (let i = 0; i < line.length; ) {
    if (insideSpans(i, protectedSpans)) {
      out += line[i];
      i += 1;
      continue;
    }

    // Dấu ba chấm biến thể tiếng Trung / thừa chấm
    const ellMatch = /^(?:…{2,}|。{3,}|\.{4,}|(?:\.…|…\.){1,}\.{0,2})/.exec(line.slice(i));
    if (ellMatch) {
      findings.push({
        line: lineNo,
        column: i + 1,
        type: 'ellipsis-normalize',
        message: `Chuẩn hóa dấu ba chấm biến thể "${ellMatch[0]}" thành "...".`,
      });
      out += '...';
      i += ellMatch[0].length;
      continue;
    }

    // Khoảng số kiểu 10--20 -> 10–20
    const rangeMatch = /^(\d+)--(\d+)/.exec(line.slice(i));
    if (rangeMatch) {
      findings.push({
        line: lineNo,
        column: i + 1,
        type: 'numeric-range-dash',
        message: `Chuẩn hóa khoảng số "${rangeMatch[0]}" thành "${rangeMatch[1]}–${rangeMatch[2]}".`,
      });
      out += `${rangeMatch[1]}–${rangeMatch[2]}`;
      i += rangeMatch[0].length;
      continue;
    }

    // Gạch ngang kéo dài biến thể —— / ——— / --
    const dashMatch = /^(?:—{2,}|--{1,})/.exec(line.slice(i));
    if (dashMatch && !/^-{3,}$/.test(line.trim())) {
      findings.push({
        line: lineNo,
        column: i + 1,
        type: 'dash-normalize',
        message: `Chuẩn hóa gạch ngang kéo dài "${dashMatch[0]}" thành "—".`,
      });
      out += '—';
      i += dashMatch[0].length;
      continue;
    }

    // Dấu câu full-width tiếng Trung lọt vào
    const ch = line[i];
    const mapped = CJK_PUNCT_MAP.find(([src]) => src === ch);
    if (mapped) {
      findings.push({
        line: lineNo,
        column: i + 1,
        type: 'fullwidth-punctuation',
        message: `Phát hiện dấu câu toàn chiều rộng "${ch}", chuẩn hóa thành "${mapped[1]}".`,
      });
      out += mapped[1];
      i += 1;
      continue;
    }

    // Chuyển đổi ngoặc kép nếu người dùng chỉ định rõ --quote-mode
    if (quoteMode === 'ascii' && (ch === '“' || ch === '”')) {
      findings.push({
        line: lineNo,
        column: i + 1,
        type: 'quote-style',
        message: 'Chuyển ngoặc kép cong thành ngoặc kép thẳng ASCII (").',
      });
      out += '"';
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return { line: out, findings, commentOpen };
}

function normalizeDocument(input, quoteMode, whitelist) {
  const { lines, endings } = splitLinesKeepingEndings(input);
  const findings = [];
  const outputLines = [];
  let fence = null;
  let inFrontMatter = hasYamlFrontMatter(lines);
  let commentOpen = false;
  let commentStart = null;

  const commentCloseAhead = new Array(lines.length + 1).fill(false);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    commentCloseAhead[i] = lines[i].includes('-->') || commentCloseAhead[i + 1];
  }

  for (let index = 0; index < lines.length; index += 1) {
    const lineNo = index + 1;
    const ending = endings[index];
    let line = lines[index];
    const trimmed = line.trim();

    if (commentOpen && !commentCloseAhead[index]) {
      findings.push({
        line: commentStart?.line || lineNo,
        column: commentStart?.column || 1,
        type: 'html-comment-unclosed',
        message: 'Thẻ chú thích HTML "<!--" chưa đóng; phần nội dung phía sau vẫn được kiểm tra như văn bản thường.',
      });
      commentOpen = false;
      commentStart = null;
    }

    if (inFrontMatter) {
      outputLines.push(line + ending);
      if (index > 0 && trimmed === '---') inFrontMatter = false;
      continue;
    }

    if (fence) {
      outputLines.push(line + ending);
      if (isClosingFence(line, fence)) fence = null;
      continue;
    }

    const openingFence = parseOpeningFence(line);
    if (openingFence) {
      fence = openingFence;
      outputLines.push(line + ending);
      continue;
    }

    if (trimmed === '---' && !commentOpen) {
      findings.push({
        line: lineNo,
        column: Math.max(1, line.indexOf('-') + 1),
        type: 'markdown-divider',
        message: 'Không nên để dòng kẻ ngang Markdown "---" trong bản thảo truyện; hãy xóa dòng này.',
      });
      continue;
    }

    const commentOpenBefore = commentOpen;
    const res = normalizeLineText(line, lineNo, commentOpenBefore, whitelist, quoteMode);
    findings.push(...res.findings);
    line = res.line;
    commentOpen = res.commentOpen;

    if (!commentOpenBefore && commentOpen) {
      commentStart = { line: lineNo, column: Math.max(1, line.lastIndexOf('<!--') + 1) };
    } else if (!commentOpen) {
      commentStart = null;
    }

    outputLines.push(line + ending);
  }

  if (commentOpen) {
    findings.push({
      line: commentStart?.line || lines.length,
      column: commentStart?.column || 1,
      type: 'html-comment-unclosed',
      message: 'Thẻ chú thích HTML "<!--" chưa đóng ở cuối file.',
    });
  }

  return { output: outputLines.join(''), findings };
}

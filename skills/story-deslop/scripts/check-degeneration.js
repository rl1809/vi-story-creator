#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const USAGE = `Cách dùng: node check-degeneration.js [--check] [--json] [--fail-on=blocking|review_required|all] <file...>

Phát hiện dấu hiệu suy thoái đầu ra của model mà chính model không tự báo cáo được:
  - Lặp nguyên văn / lặp sát nhau (verbatim/adjacent repetition)
  - Cụt câu giữa chừng (mid-sentence truncation)
  - Rò rỉ meta / câu từ chối / placeholder / ký tự lỗi () / **in đậm** Markdown sót trong bản thảo
  - Khai báo tác giả kiểu "lời tác giả / xin vote / xin đánh giá" trong 500 từ đầu (review_required)
  - Rò rỉ thuật ngữ kỹ thuật (dàn ý chi tiết, mục tiêu cảm xúc, mục tiêu số từ, phục bút, chương này/trước/sau...)

Chỉ báo cáo, KHÔNG tự ghi đè file.
`;

const REPEAT_MIN_WORDS = 8;
const REPEAT_MIN_COUNT = 3;
const ADJACENT_MIN_WORDS = 5;
const NEAR_REPEAT_WINDOW = 20;
const NEAR_REPEAT_MIN_WORDS = 10;
const MARKDOWN_BOLD_RE = /\*\*[^*\n]{2,120}\*\*/;

const PLACEHOLDER_PATTERNS = [
  {
    re: /(?:là|tư cách là)\s+(?:một\s+)?(?:(?-i:AI)|trí tuệ nhân tạo|mô hình ngôn ngữ(?:\s+lớn)?|trợ lý (?-i:AI)|chatbot)(?=[\s,.!?;:)\]"”]|tôi|không thể|$)/i,
    label: 'Rò rỉ meta (AI tự xưng)',
    hard: false,
  },
  { re: /�/, label: 'Ký tự lỗi mã hóa ()', hard: true },
  {
    re: /^(?:Sure|Certainly|Here'?s|As an AI|I (?:cannot|can't|am unable|apologize))/i,
    label: 'Rò rỉ meta (câu trả lời AI tiếng Anh)',
    hard: true,
  },
  {
    re: /\((?:đoạn này|phần này|nội dung|tiếp theo|phía dưới)?\s*(?:tạm\s*)?(?:lược bỏ|bỏ qua|cắt bớt|giản lược)[^)]{0,20}\)/i,
    label: 'Placeholder (lược bỏ trong ngoặc)',
    hard: true,
  },
  {
    re: /(?<![\p{L}\p{N}_])(?:TODO|TBD|FIXME|placeholder|chưa hoàn thiện|điền nội dung sau|chờ bổ sung)(?![\p{L}\p{N}_])/iu,
    label: 'Placeholder sót lại',
    hard: true,
  },
  {
    re: /tôi\s+không\s+thể\s+(?:tiếp tục\s+(?:viết|sáng tác|tạo)|tạo\s+(?:nội dung|văn bản|chương)|viết tiếp|hoàn thành\s+(?:chương|truyện|yêu cầu))/i,
    label: 'Rò rỉ meta (câu từ chối sinh nội dung)',
    hard: false,
  },
];

const QUOTED_SPAN_PATTERNS = [
  /"[^"\n]*"/g,
  /“[^”\n]*”/g,
  /「[^」\n]*」/g,
  /『[^』\n]*』/g,
  /\[[^\]\n]*\]/g,
];

const META_TIER1_RE = /(?:dàn ý chi tiết|dàn ý tập|nhãn chức năng|cảm xúc mục tiêu|mục tiêu số từ|khoảng số từ|móc câu đầu chương|móc câu cuối chương|điều cấm tiết lộ|ghi chú lập dàn ý|nối kết cuối)/i;
const META_TIER2_RE = /(?<![\p{L}\p{N}_])(?:chương\s+\d+|chương này|chương trước|chương sau|phục bút|độc giả|nhân vật chính|nam chính|nữ chính|phản diện|mô tả nhiệm vụ)(?![\p{L}\p{N}_])/iu;

const BOOK_WORLD_CTX_RE = /(?:xuyên sách|xuyên nhanh|truyện gốc|nguyên tác|cốt truyện gốc|vai phụ|pháo hôi|nhân vật qua đường|tiểu thuyết ngôn tình|truyện ngược|truyện sảng|truyện ngọt)/i;
const BOOK_WORLD_EXEMPT_META_RE = /^(?:nhân vật chính|nam chính|nữ chính|phản diện|độc giả|chương\s+\d+)$/i;

const CHAPTER_HEADING_PREFIX_RE = /^(?:#{1,6}\s+)?(?:chương|hồi|tập|phần)\s+\d+/i;
const END_SIGNOFF_RE = /^[-—~<\[\s]*(?:hết|hoàn|toàn văn hoàn|hết chương|hết tập|end|the\s+end)[-—~>\]\s.!]*$/i;

const AUTHOR_META_HEADER_RE = /(?:lời tác giả|tác giả có lời muốn nói|tác giả nói|gửi gắm não|xin\s+(?:đánh giá|vote|phiếu|đề cử|sao|thả tim|theo dõi|bình luận)|truyện còn có tên khác|bộ truyện này còn gọi là|không hợp gu xin lướt qua|ai khó tính cân nhắc)/i;
const AUTHOR_META_MAX_WORDS = 350;

const options = { json: false, files: [], failOn: 'all' };

for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === '--check') {
    // Tương thích CLI với các script kiểm tra khác.
  } else if (arg === '--json') {
    options.json = true;
  } else if (arg === '--fail-on') {
    const v = process.argv[i + 1];
    if (v !== 'blocking' && v !== 'review_required' && v !== 'all') {
      die("--fail-on phải là 'blocking', 'review_required' hoặc 'all'");
    }
    options.failOn = v;
    i += 1;
  } else if (arg.startsWith('--fail-on=')) {
    const v = arg.slice('--fail-on='.length);
    if (v !== 'blocking' && v !== 'review_required' && v !== 'all') {
      die("--fail-on phải là 'blocking', 'review_required' hoặc 'all'");
    }
    options.failOn = v;
  } else if (arg === '-h' || arg === '--help') {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  } else if (arg.startsWith('-')) {
    die(`Tham số không hợp lệ: ${arg}`);
  } else {
    options.files.push(arg);
  }
}

if (options.files.length === 0) die('Chưa truyền file nào');

let failed = false;
const allFindings = [];

for (const file of options.files) {
  const fullPath = path.resolve(file);
  let input;
  try {
    input = fs.readFileSync(fullPath, 'utf8');
  } catch (error) {
    failed = true;
    if (!options.json) console.error(`${file}: không thể đọc file (${error.message})`);
    continue;
  }
  const findings = scanDocument(input).map((f) => ({ file, ...f }));
  allFindings.push(...findings);
}

if (options.json) {
  process.stdout.write(`${JSON.stringify({ findings: allFindings }, null, 2)}\n`);
} else {
  for (const f of allFindings) {
    console.log(`${f.file}:${f.line}:${f.column}: [${f.severity}] ${f.type}: ${f.message} (${f.excerpt})`);
  }
}

if (failed) process.exit(2);
const hasBlocking = allFindings.some((f) => f.severity === 'blocking');
const hasReviewRequired = allFindings.some((f) => f.severity === 'blocking' || f.severity === 'review_required');
const shouldFail =
  options.failOn === 'blocking'
    ? hasBlocking
    : options.failOn === 'review_required'
      ? hasReviewRequired
      : allFindings.length > 0;
if (shouldFail) process.exitCode = 1;

function die(message) {
  console.error(message);
  console.error(USAGE.trimEnd());
  process.exit(2);
}

function hasYamlFrontMatter(lines) {
  if (!lines.length || lines[0].trim() !== '---') return false;
  for (let i = 1; i < Math.min(lines.length, 200); i += 1) {
    if (lines[i].trim() === '---') return true;
  }
  return false;
}

function countWords(text) {
  const clean = text.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function stripQuoted(text) {
  let out = text;
  for (const re of QUOTED_SPAN_PATTERNS) {
    out = out.replace(re, ' ');
  }
  return out;
}

function isDialogueLine(trimmed) {
  return /^(?:["“「『—–-]\s*)/.test(trimmed);
}

function normalizeForRepeat(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
}

function compact(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > 80 ? `${t.slice(0, 77)}...` : t;
}

function scanDocument(input) {
  const lines = String(input || '').replace(/[\u200B-\u200D\uFEFF]/g, '').split(/\r?\n/);
  const content = [];
  let fence = null;
  let inFrontMatter = hasYamlFrontMatter(lines);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    if (inFrontMatter) {
      if (index > 0 && trimmed === '---') inFrontMatter = false;
      continue;
    }
    const fenceMarker = /^(?:`{3,}|~{3,})/.exec(trimmed);
    if (fence) {
      if (fenceMarker && trimmed[0] === fence) fence = null;
      continue;
    }
    if (fenceMarker) {
      fence = trimmed[0];
      continue;
    }
    content.push({ text: line, trimmed, lineNo: index + 1 });
  }

  const findings = [];
  const fullText = content.map((c) => c.trimmed).join('\n');
  const isBookWorld = BOOK_WORLD_CTX_RE.test(fullText);

  let wordsSeen = 0;
  const sentenceCounts = new Map();
  let prevNonEmpty = null;
  const recentLines = [];

  for (const { text, trimmed, lineNo } of content) {
    if (!trimmed) continue;
    if (/^<!--[\s\S]*-->$/.test(trimmed)) continue;
    const isHeading = CHAPTER_HEADING_PREFIX_RE.test(trimmed) || /^#{1,6}\s+/.test(trimmed);
    const isEndSignoff = END_SIGNOFF_RE.test(trimmed);
    const narrative = stripQuoted(trimmed);

    // 1) Khai báo meta của tác giả trong 350 từ đầu
    if (wordsSeen < AUTHOR_META_MAX_WORDS && !isHeading) {
      const am = AUTHOR_META_HEADER_RE.exec(trimmed);
      if (am) {
        findings.push({
          line: lineNo,
          column: am.index + 1,
          type: 'author-meta-header',
          severity: 'review_required',
          message: 'Phát hiện dòng ghi chú/xin tương tác của tác giả ở đầu chương; hãy chuyển ra ngoài bản thảo chính.',
          excerpt: compact(am[0]),
        });
      }
    }
    if (!isHeading) wordsSeen += countWords(trimmed);

    // 2) Markdown bold sót lại trong văn xuôi
    if (!isHeading && MARKDOWN_BOLD_RE.test(trimmed)) {
      const m = MARKDOWN_BOLD_RE.exec(trimmed);
      findings.push({
        line: lineNo,
        column: m.index + 1,
        type: 'markdown-bold-leak',
        severity: 'blocking',
        message: 'Sót định dạng **in đậm** Markdown trong bản thảo truyện; hãy bỏ dấu sao.',
        excerpt: compact(m[0]),
      });
    }

    // 3) Placeholder / từ chối / AI tự xưng
    for (const pat of PLACEHOLDER_PATTERNS) {
      const target = pat.hard ? trimmed : (isDialogueLine(trimmed) ? '' : narrative);
      const m = target ? pat.re.exec(target) : null;
      if (m) {
        findings.push({
          line: lineNo,
          column: m.index + 1,
          type: 'placeholder-leak',
          severity: 'blocking',
          message: pat.label,
          excerpt: compact(m[0]),
        });
      }
    }

    // 4) Rò rỉ từ khóa kỹ thuật
    if (!isHeading && !isEndSignoff) {
      const t1 = META_TIER1_RE.exec(trimmed);
      if (t1) {
        findings.push({
          line: lineNo,
          column: t1.index + 1,
          type: 'meta-leak',
          severity: 'blocking',
          message: 'Từ khóa kỹ thuật lập dàn ý lọt vào bản thảo chính; cần viết lại hoặc xóa bỏ.',
          excerpt: compact(t1[0]),
        });
      }
      const t2 = META_TIER2_RE.exec(narrative);
      if (t2 && !(isBookWorld && BOOK_WORLD_EXEMPT_META_RE.test(t2[0]))) {
        findings.push({
          line: lineNo,
          column: t2.index + 1,
          type: 'meta-leak',
          severity: 'advisory',
          message: 'Xuất hiện từ dễ nhầm với meta-text/dàn ý; hãy kiểm tra ngữ cảnh xem có thuộc thế giới truyện không.',
          excerpt: compact(t2[0]),
        });
      }
    }

    // 5) Lặp nguyên văn sát nhau (adjacent repeat)
    const norm = normalizeForRepeat(trimmed);
    const wc = countWords(trimmed);
    if (!isHeading && !isDialogueLine(trimmed) && wc >= ADJACENT_MIN_WORDS && prevNonEmpty && prevNonEmpty.norm === norm) {
      findings.push({
        line: lineNo,
        column: 1,
        type: 'adjacent-repeat',
        severity: 'blocking',
        message: 'Hai đoạn/dòng liền kề lặp lại nguyên văn.',
        excerpt: compact(trimmed),
      });
    }
    prevNonEmpty = { norm, lineNo, text: trimmed };

    // 6) Lặp gần trong cửa sổ (advisory)
    if (!isHeading && !isDialogueLine(trimmed) && wc >= NEAR_REPEAT_MIN_WORDS) {
      const duplicateRecent = recentLines.find((r) => r.norm === norm);
      if (duplicateRecent) {
        findings.push({
          line: lineNo,
          column: 1,
          type: 'near-repeat',
          severity: 'advisory',
          message: `Đoạn này lặp lại giống dòng ${duplicateRecent.lineNo}.`,
          excerpt: compact(trimmed),
        });
      }
    }
    if (!isHeading) {
      recentLines.push({ norm, lineNo });
      if (recentLines.length > NEAR_REPEAT_WINDOW) recentLines.shift();
    }

    // 7) Đếm lặp câu dài toàn chương
    if (!isHeading && !isDialogueLine(trimmed)) {
      const parts = trimmed.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
      for (const s of parts) {
        if (countWords(s) < REPEAT_MIN_WORDS) continue;
        const key = normalizeForRepeat(s);
        const rec = sentenceCounts.get(key) || { count: 0, lineNo, sample: s };
        rec.count += 1;
        sentenceCounts.set(key, rec);
      }
    }
  }

  for (const rec of sentenceCounts.values()) {
    if (rec.count >= REPEAT_MIN_COUNT) {
      findings.push({
        line: rec.lineNo,
        column: 1,
        type: 'verbatim-repeat',
        severity: 'blocking',
        message: `Câu dài lặp lại ${rec.count} lần trong cùng file (dấu hiệu lặp vòng của model).`,
        excerpt: compact(rec.sample),
      });
    }
  }

  // 8) Kiểm tra cụt câu cuối file
  const lastProse = [...content].reverse().find((c) => {
    const t = c.trimmed;
    return t && !/^<!--[\s\S]*-->$/.test(t) && !END_SIGNOFF_RE.test(t) && !CHAPTER_HEADING_PREFIX_RE.test(t);
  });
  if (lastProse && countWords(lastProse.trimmed) >= 3) {
    if (!/[.!?…"”」』\])…]$/.test(lastProse.trimmed)) {
      findings.push({
        line: lastProse.lineNo,
        column: Math.max(1, lastProse.trimmed.length),
        type: 'truncated-ending',
        severity: 'blocking',
        message: 'Cuối file không có dấu kết câu (nghi ngờ bị cắt ngang giữa chừng).',
        excerpt: compact(lastProse.trimmed.slice(-60)),
      });
    }
  }

  return findings;
}

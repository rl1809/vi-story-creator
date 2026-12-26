#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { loadStyleWhitelist, maskStyleText } = require('./style-whitelist.js');
const { LONG_PROFILE } = require('./ai-patterns-long.js');
const { SHORT_PROFILE } = require('./ai-patterns-short.js');

const REVIEW_CLASSES = Object.freeze({
  'not-is-comparison': 'mechanical',
  'reverse-not-is': 'mechanical',
  'voice-contrast': 'mechanical',
  'calm-simile': 'mechanical',
  'negation-parade': 'mechanical',
  'trailer-ending': 'mechanical',
  'trailer-summary': 'mechanical',
  'em-dash': 'mechanical',
  'period-stutter': 'semantic',
  'long-paragraph': 'semantic',
  'negation-pair-tic': 'semantic',
  'stock-reaction-tic': 'semantic',
  'action-list-tic': 'semantic',
  'abstract-summary-tic': 'semantic',
  'cliche-density-tic': 'semantic',
  'metaphor-density-tic': 'semantic',
  'reasoning-chain-tic': 'semantic',
  'overcompressed-prose-tic': 'semantic',
  'low-connective-density-tic': 'semantic',
  'quote-emphasis-tic': 'semantic',
  'ellipsis-density-tic': 'semantic',
  'exclamation-density-tic': 'semantic',
  'dramatic-cliche-tic': 'semantic',
  'romance-cliche-tic': 'semantic',
  'short-plastic-reaction-tic': 'semantic',
  'dialectic-hedging-tic': 'semantic',
});

const USAGE = `Cách dùng: node check-ai-patterns.js [--check] [--json | --summary] [--mode=auto|long|short] [--fail-on=blocking|review_required|all] [--respect-skip] <file...>
       node check-ai-patterns.js --list-review-classes

Quét các mẫu câu "mùi AI" phổ biến trong bản thảo truyện mạng tiếng Việt:
  - Tương phản phủ định ("không phải X, mà là Y" / "chẳng phải X, mà là Y" / "là A, không phải B")
  - Liệt kê phủ định ("không X, không Y, không Z")
  - Tương phản âm lượng ("giọng không lớn, nhưng...") & ví von bình thản ("bình tĩnh như đang đọc...")
  - Kết chương kiểu trailer / tóm tắt ("không ai biết rằng", "chỉ mới bắt đầu", "bánh răng số phận")
  - Mật độ từ sáo rỗng, phản ứng cơ thể rập khuôn, từ kịch tính, từ ngôn tình rập khuôn
  - Mật độ ví von, chuỗi lập luận khô, kiểu văn biện chứng ("một mặt... mặt khác...")
  - Đoạn quá dài, câu cụt liên tiếp, lạm dụng gạch ngang / ba chấm / dấu chấm than / ngoặc kép nhấn mạnh

Chỉ báo cáo, KHÔNG tự sửa file. Miễn trừ cục bộ qua .deslop-whitelist hoặc <!-- deslop:skip --> (với --respect-skip).
`;

const options = {
  json: false,
  summary: false,
  mode: 'auto',
  failOn: 'all',
  respectSkip: false,
  listReviewClasses: false,
  files: [],
};

for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === '--check') {
    // Tương thích CLI.
  } else if (arg === '--json') {
    options.json = true;
  } else if (arg === '--summary') {
    options.summary = true;
  } else if (arg === '--respect-skip') {
    options.respectSkip = true;
  } else if (arg === '--list-review-classes') {
    options.listReviewClasses = true;
  } else if (arg === '--mode') {
    options.mode = process.argv[++i] || '';
  } else if (arg.startsWith('--mode=')) {
    options.mode = arg.slice('--mode='.length);
  } else if (arg === '--fail-on') {
    options.failOn = process.argv[++i] || '';
  } else if (arg.startsWith('--fail-on=')) {
    options.failOn = arg.slice('--fail-on='.length);
  } else if (arg === '-h' || arg === '--help') {
    process.stdout.write(USAGE);
    process.exit(0);
  } else if (arg.startsWith('-')) {
    die(`Tham số không hợp lệ: ${arg}`);
  } else {
    options.files.push(arg);
  }
}

if (options.listReviewClasses) {
  process.stdout.write(`${JSON.stringify(REVIEW_CLASSES, null, 2)}\n`);
  process.exit(0);
}

if (!['auto', 'long', 'short'].includes(options.mode)) die(`--mode không hợp lệ: ${options.mode}`);
if (!['blocking', 'review_required', 'all'].includes(options.failOn)) die(`--fail-on không hợp lệ: ${options.failOn}`);
if (options.files.length === 0) die('Chưa truyền file nào');

const helpers = {
  isDivider: (t) => /^(?:-{3,}|\*{3,}|_{3,})$/.test(t),
  isStructural: (t) => /^#{1,6}\s+/.test(t) || /^<!--[\s\S]*-->$/.test(t) || /^\[[^\]]+\]$/.test(t),
  hasQuote: (t) => /["“”「」『』]/.test(t),
  stripQuoted: (t) => t
    .replace(/"[^"\n]*"/g, ' ')
    .replace(/“[^”\n]*”/g, ' ')
    .replace(/「[^」\n]*」/g, ' ')
    .replace(/『[^』\n]*』/g, ' '),
  wordCount: (t) => {
    const clean = String(t || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  },
  compact: (t) => {
    const s = String(t || '').replace(/\s+/g, ' ').trim();
    return s.length > 90 ? `${s.slice(0, 87)}...` : s;
  },
};

function die(msg) {
  console.error(msg);
  console.error(USAGE.trimEnd());
  process.exit(2);
}

function resolveMode(fullPath) {
  if (options.mode !== 'auto') return options.mode;
  const base = path.basename(fullPath);
  const dir = path.dirname(fullPath);
  if (base === 'ban-thao.md') {
    if (
      fs.existsSync(path.join(dir, 'thiet-lap.md')) ||
      fs.existsSync(path.join(dir, 'dan-y-phan.md')) ||
      fs.existsSync(path.join(dir, 'the-loai-va-dan-y.md'))
    ) {
      return 'short';
    }
  }
  return 'long';
}

function hasYamlFrontMatter(lines) {
  if (!lines.length || lines[0].trim() !== '---') return false;
  for (let i = 1; i < Math.min(lines.length, 200); i += 1) {
    if (lines[i].trim() === '---') return true;
  }
  return false;
}

function extractProseLines(input, whitelist) {
  const lines = String(input || '').replace(/[\u200B-\u200D\uFEFF]/g, '').split(/\r?\n/);
  const out = [];
  let inFrontMatter = hasYamlFrontMatter(lines);
  let fence = null;
  let commentOpen = false;

  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i];
    const trimmed = line.trim();
    if (inFrontMatter) {
      if (i > 0 && trimmed === '---') inFrontMatter = false;
      continue;
    }
    const fm = /^(?:`{3,}|~{3,})/.exec(trimmed);
    if (fence) {
      if (fm && trimmed[0] === fence) fence = null;
      continue;
    }
    if (fm) {
      fence = fm[0][0];
      continue;
    }
    // Bỏ HTML comment
    if (commentOpen) {
      const end = line.indexOf('-->');
      if (end === -1) continue;
      line = line.slice(end + 3);
      commentOpen = false;
    }
    let clean = '';
    let pos = 0;
    while (pos < line.length) {
      const start = line.indexOf('<!--', pos);
      if (start === -1) {
        clean += line.slice(pos);
        break;
      }
      clean += line.slice(pos, start);
      const end = line.indexOf('-->', start + 4);
      if (end === -1) {
        commentOpen = true;
        break;
      }
      pos = end + 3;
    }
    const masked = whitelist.length ? maskStyleText(clean, whitelist) : clean;
    out.push({ text: masked, raw: clean, lineNo: i + 1 });
  }
  return out;
}

const NOT_IS_RE = /(?<![\p{L}\p{N}_])(?:không|chẳng|chưa)\s+phải(?![\p{L}\p{N}_])[^.!?\n]{1,65}[,;:—]\s*(?:mà\s+là|mà\s+chính\s+là|chỉ\s+là)(?![\p{L}\p{N}_])/giu;
const REVERSE_NOT_IS_RE = /(?<![\p{L}\p{N}_])là\s+[^,.!?\n]{2,45}[,;]\s*(?:chứ\s+)?không\s+phải(?![\p{L}\p{N}_])/giu;
const NEGATION_PARADE_RE = /(?<![\p{L}\p{N}_])(?:không|chẳng)\s+[^,.!?;:\n]{1,22}[,;]\s*(?:không|chẳng)\s+[^,.!?;:\n]{1,22}[,;]\s*(?:không|chẳng|chỉ)(?![\p{L}\p{N}_])/giu;
const NEGATION_PAIR_RE = /(?<![\p{L}\p{N}_])(?:không|chẳng|chưa)\s+[^,.!?;:\n]{1,22}[,;]\s*cũng\s+(?:không|chẳng|chưa)(?![\p{L}\p{N}_])/giu;
const VOICE_CONTRAST_RE = /(?<![\p{L}\p{N}_])(?:giọng(?:\s+nói)?|tiếng(?:\s+nói)?|âm\s+lượng)\s+(?:không\s+(?:lớn|cao|mạnh|to)|rất\s+nhẹ|khẽ\s+khàng)[^.!?\n]{0,30}(?![\p{L}\p{N}_])(?:nhưng|lại|song|nhưng\s+lại)(?![\p{L}\p{N}_])/giu;
const CALM_SIMILE_RE = /(?<![\p{L}\p{N}_])(?:bình\s+tĩnh|thản\s+nhiên|điềm\s+tĩnh|lạnh\s+nhạt)\s+đến\s+(?:mức|độ)?\s*(?:như\s+thể|tựa\s+như|giống\s+như|như\s+đang)(?![\p{L}\p{N}_])/giu;

const TRAILER_ENDING_RE = /(?<![\p{L}\p{N}_])(?:chỉ\s+mới\s+bắt\s+đầu|mới\s+chỉ\s+là\s+bắt\s+đầu|không\s+ai\s+biết\s+rằng|mở\s+màn\s+cho|đang\s+lặng\s+lẽ\s+kéo\s+tới|sắp\s+ập\s+xuống)(?![\p{L}\p{N}_])/giu;
const TRAILER_SUMMARY_RE = /(?<![\p{L}\p{N}_])(?:đêm\s+nay\s+định\s+sẵn|tất\s+cả\s+đã\s+kết\s+thúc|cuộc\s+đời\s+mới\s+chỉ\s+bắt\s+đầu|bánh\s+răng\s+(?:của\s+)?số\s+phận|số\s+phận\s+đã\s+an\s+bài)(?![\p{L}\p{N}_])/giu;

const CLICHE_WORDS_RE = /(?<![\p{L}\p{N}_])(?:dường\s+như|phảng\s+phất|tựa\s+hồ|một\s+tia|một\s+thoáng|khẽ\s+nhếch|khẽ\s+nhíu|hít\s+sâu\s+một\s+hơi|bình\s+lặng\s+không\s+gợn\s+sóng|thâm\s+sâu\s+khó\s+đoán|ẩn\s+ý\s+sâu\s+xa|khó\s+khóe|trầm\s+giọng|chậm\s+rãi\s+lên\s+tiếng)(?![\p{L}\p{N}_])/giu;
const METAPHOR_MARKERS_RE = /(?<![\p{L}\p{N}_])(?:tựa\s+như|giống\s+như|như\s+thể|dường\s+như|phảng\s+phất|tựa\s+hồ)(?![\p{L}\p{N}_])/giu;
const REASONING_CHAIN_RE = /(?<![\p{L}\p{N}_])(?:điều\s+này\s+có\s+nghĩa\s+là|nói\s+cách\s+khác|không\s+thể\s+phủ\s+nhận|ở\s+một\s+mức\s+độ\s+nào\s+đó|rõ\s+ràng\s+là|tất\s+nhiên\s+là|từ\s+đó\s+suy\s+ra|như\s+vậy\s+có\s+thể\s+thấy)(?![\p{L}\p{N}_])/giu;
const DIALECTIC_HEDGING_RE = /(?<![\p{L}\p{N}_])(?:thay\s+vì\s+nói(?![\p{L}\p{N}_])[^.!?\n]{1,40}(?![\p{L}\p{N}_])chi\s+bằng|một\s+mặt(?![\p{L}\p{N}_])[^.!?\n]{1,60}(?![\p{L}\p{N}_])mặt\s+khác)(?![\p{L}\p{N}_])/giu;
const ABSTRACT_SUMMARY_RE = /(?<![\p{L}\p{N}_])(?:khoảnh\s+khắc\s+này[^.!?\n]{0,30}(?:cuối\s+cùng\s+cũng\s+hiểu|mới\s+nhận\s+ra)|từ\s+giây\s+phút\s+này\s+trở\s+đi|bàn\s+cờ\s+(?:của\s+)?định\s+mệnh|sự\s+(?:quyết\s+tâm|bình\s+tĩnh|dũng\s+khí)\s+chưa\s+từng\s+có|khởi\s+đầu\s+hoàn\s+toàn\s+mới)(?![\p{L}\p{N}_])/giu;

const STOCK_REACTION_RE = /(?<![\p{L}\p{N}_])(?:đầu\s+ngón\s+tay|đốt\s+ngón\s+tay|nắm\s+đấm|khóe\s+môi|khóe\s+miệng|chân\s+mày|ánh\s+mắt|đáy\s+mắt|yết\s+hầu|vành\s+mắt|sống\s+mũi)\s+[^.!?\n]{0,24}(?![\p{L}\p{N}_])(?:khẽ|chậm\s+rãi|từ\s+từ|bất\s+giác|vô\s+thức|siết\s+chặt|trắng\s+bệch|run\s+lên|đỏ\s+hoe|cay\s+xè|nhíu\s+lại|lướt\s+qua|lóe\s+lên)(?![\p{L}\p{N}_])/giu;
const DRAMATIC_CLICHE_RE = /(?<![\p{L}\p{N}_])(?:im\s+lặng\s+chết\s+chóc|lặng\s+như\s+tờ|ầm\s+ầm\s+nổ\s+tung|kinh\s+thiên\s+động\s+địa|trong\s+chớp\s+mắt|đột\s+ngột\s+bùng\s+nổ|sát\s+khí\s+ngút\s+trời|khí\s+thế\s+bức\s+người)(?![\p{L}\p{N}_])/giu;
const ROMANCE_CLICHE_RE = /(?<![\p{L}\p{N}_])(?:khó\s+mà\s+nhận\s+ra|cưng\s+chiều|yết\s+hầu\s+khẽ\s+động|ánh\s+mắt\s+tối\s+sầm|giọng\s+khàn\s+đặc|cô\s+gái\s+nhỏ|nụ\s+cười\s+tà\s+mị|khóe\s+môi\s+nhếch\s+lên\s+độ\s+cong)(?![\p{L}\p{N}_])/giu;
const ACTION_LIST_VERBS_RE = /(?<![\p{L}\p{N}_])(?:vươn\s+tay|nhấc\s+lên|cầm\s+lên|lấy\s+ra|mở\s+ra|đóng\s+lại|đặt\s+xuống|đưa\s+cho|quay\s+người|ngoảnh\s+đầu|ngẩng\s+đầu|cúi\s+đầu|bước\s+tới|ngồi\s+xuống|đứng\s+dậy|nhìn\s+sang|dán\s+mắt)(?![\p{L}\p{N}_])/giu;
const QUOTE_EMPHASIS_RE = /["“]([^"”\n]{2,22})["”]/g;

function collectMatches(proseLines, re, skipQuoted = true) {
  const hits = [];
  for (const { text, lineNo } of proseLines) {
    const trimmed = text.trim();
    if (!trimmed || helpers.isDivider(trimmed) || helpers.isStructural(trimmed)) continue;
    const target = skipQuoted ? helpers.stripQuoted(trimmed) : trimmed;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(target)) !== null) {
      hits.push({ line: lineNo, column: m.index + 1, match: m[0] });
    }
  }
  return hits;
}

function scanDocument(input, profile) {
  const whitelist = arguments[2] || [];
  const proseLines = extractProseLines(input, whitelist);
  const findings = [];

  let totalWords = 0;
  let narrativeWords = 0;
  let emDashCount = 0;
  let emDashFirstLine = null;
  let ellipsisCount = 0;
  let ellipsisFirstLine = null;
  let exclamNar = 0;
  let exclamTotal = 0;
  let exclamFirstLine = null;
  let quoteEmphasisHits = [];

  const shortRun = [];

  for (const { text, lineNo } of proseLines) {
    const trimmed = text.trim();
    if (!trimmed || helpers.isDivider(trimmed) || helpers.isStructural(trimmed)) continue;
    const wcAll = helpers.wordCount(trimmed);
    totalWords += wcAll;
    exclamTotal += (trimmed.match(/!/g) || []).length;

    const nar = helpers.stripQuoted(trimmed).trim();
    const wcNar = helpers.wordCount(nar);
    narrativeWords += wcNar;

    if (wcAll > profile.longParagraphMaxWords) {
      findings.push({
        line: lineNo,
        column: 1,
        type: 'long-paragraph',
        severity: 'advisory',
        review: 'semantic',
        message: `Đoạn văn dài ${wcAll} từ (ngưỡng khuyến nghị ≤${profile.longParagraphMaxWords} từ); cân nhắc tách đoạn theo nhịp cảnh cho dễ đọc trên điện thoại.`,
        excerpt: helpers.compact(trimmed),
      });
    }

    const dm = nar.match(/—/g);
    if (dm) {
      emDashCount += dm.length;
      if (emDashFirstLine === null) emDashFirstLine = lineNo;
    }
    const em = nar.match(/\.{3}|…/g);
    if (em) {
      ellipsisCount += em.length;
      if (ellipsisFirstLine === null) ellipsisFirstLine = lineNo;
    }
    const xm = nar.match(/!/g);
    if (xm) {
      exclamNar += xm.length;
      if (exclamFirstLine === null) exclamFirstLine = lineNo;
    }

    // Nhấn mạnh bằng ngoặc kép giữa câu trần thuật (1–3 từ)
    if (!/^["“]/.test(trimmed)) {
      QUOTE_EMPHASIS_RE.lastIndex = 0;
      let qm;
      while ((qm = QUOTE_EMPHASIS_RE.exec(trimmed)) !== null) {
        const innerWc = helpers.wordCount(qm[1]);
        if (innerWc >= 1 && innerWc <= 3) {
          quoteEmphasisHits.push({ line: lineNo, column: qm.index + 1, match: qm[0] });
        }
      }
    }

    // Chuỗi câu cực ngắn liên tiếp (period-stutter)
    if (nar && !helpers.hasQuote(trimmed)) {
      const sents = nar.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
      for (const s of sents) {
        if (helpers.wordCount(s) <= profile.stutterMaxSentenceWords) {
          shortRun.push({ line: lineNo, text: s });
        } else {
          if (shortRun.length >= profile.stutterMinRun) {
            findings.push({
              line: shortRun[0].line,
              column: 1,
              type: 'period-stutter',
              severity: 'advisory',
              review: 'semantic',
              message: `${shortRun.length} câu trần thuật ngắn (≤${profile.stutterMaxSentenceWords} từ) liên tiếp nhau; kiểm tra xem có bị vụn nhịp không.`,
              excerpt: helpers.compact(shortRun.slice(0, 6).map((x) => x.text).join('. ')),
            });
          }
          shortRun.length = 0;
        }
      }
    } else {
      shortRun.length = 0;
    }

    // Danh sách hành động kiểu camera giám sát
    if (nar) {
      const verbs = nar.match(ACTION_LIST_VERBS_RE) || [];
      const commas = (nar.match(/[,;]/g) || []).length;
      if (verbs.length >= 4 && commas >= 4) {
        findings.push({
          line: lineNo,
          column: 1,
          type: 'action-list-tic',
          severity: 'advisory',
          review: 'semantic',
          message: `Đoạn liệt kê dày đặc động tác cơ học (${verbs.length} cụm động từ); nên xen nhịp tâm lý hoặc lược bước phụ.`,
          excerpt: helpers.compact(nar),
        });
      }
    }
  }

  if (shortRun.length >= profile.stutterMinRun) {
    findings.push({
      line: shortRun[0].line,
      column: 1,
      type: 'period-stutter',
      severity: 'advisory',
      review: 'semantic',
      message: `${shortRun.length} câu trần thuật ngắn liên tiếp ở cuối đoạn.`,
      excerpt: helpers.compact(shortRun.slice(0, 6).map((x) => x.text).join('. ')),
    });
  }

  const baseWords = Math.max(1, narrativeWords);
  const scale = Math.max(1, totalWords / 2000);

  // Các mẫu tương phản / tu từ kiểu AI
  const notIsHits = collectMatches(proseLines, NOT_IS_RE, true);
  if (notIsHits.length > 0) {
    const sev = notIsHits.length >= profile.notIsBlockingThreshold(scale) ? 'review_required' : (notIsHits.length >= profile.notIsAdvisoryMinHits ? 'review_required' : 'advisory');
    for (const h of notIsHits) {
      findings.push({
        line: h.line,
        column: h.column,
        type: 'not-is-comparison',
        severity: sev,
        review: sev === 'review_required' ? 'mechanical' : 'semantic',
        message: 'Cấu trúc "không phải X, mà là Y" mang đậm mùi AI; thường nên bỏ vế phủ định và viết thẳng vế khẳng định bằng chi tiết cụ thể.',
        excerpt: helpers.compact(h.match),
      });
    }
  }

  const revHits = collectMatches(proseLines, REVERSE_NOT_IS_RE, true);
  for (const h of revHits) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'reverse-not-is',
      severity: revHits.length >= 2 ? 'review_required' : 'advisory',
      review: revHits.length >= 2 ? 'mechanical' : 'semantic',
      message: 'Cấu trúc tương phản đảo "là A, không phải B"; hãy cân nhắc cắt gọn phần phủ định dư thừa.',
      excerpt: helpers.compact(h.match),
    });
  }

  const paradeHits = collectMatches(proseLines, NEGATION_PARADE_RE, true);
  for (const h of paradeHits) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'negation-parade',
      severity: paradeHits.length >= profile.negationParadeAdvisoryMinHits ? 'review_required' : 'advisory',
      review: paradeHits.length >= profile.negationParadeAdvisoryMinHits ? 'mechanical' : 'semantic',
      message: 'Chuỗi phủ định song song "không X, không Y, không Z" dễ tạo nhịp AI máy móc.',
      excerpt: helpers.compact(h.match),
    });
  }

  const negPairHits = collectMatches(proseLines, NEGATION_PAIR_RE, true);
  if (negPairHits.length >= profile.negationPairMinHits(scale)) {
    findings.push({
      line: negPairHits[0].line,
      column: negPairHits[0].column,
      type: 'negation-pair-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Lặp cặp phủ định "không A, cũng không B" ${negPairHits.length} lần; nên chuyển sang miêu tả việc nhân vật thực sự làm.`,
      excerpt: helpers.compact(negPairHits.slice(0, 3).map((x) => x.match).join(' | ')),
    });
  }

  const voiceHits = collectMatches(proseLines, VOICE_CONTRAST_RE, true);
  for (const h of voiceHits) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'voice-contrast',
      severity: voiceHits.length >= profile.voiceContrastAdvisoryMinHits ? 'review_required' : 'advisory',
      review: voiceHits.length >= profile.voiceContrastAdvisoryMinHits ? 'mechanical' : 'semantic',
      message: 'Mẫu câu "giọng không lớn, nhưng..." rập khuôn; hãy viết thẳng phản ứng của người nghe.',
      excerpt: helpers.compact(h.match),
    });
  }

  const calmHits = collectMatches(proseLines, CALM_SIMILE_RE, true);
  for (const h of calmHits) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'calm-simile',
      severity: 'review_required',
      review: 'mechanical',
      message: 'Ví von kiểu "bình tĩnh đến mức như thể..."; hãy thể hiện trực tiếp qua thoại và hành động.',
      excerpt: helpers.compact(h.match),
    });
  }

  // Quét cửa sổ cuối chương (last 8 non-empty lines)
  const nonEmptyTail = proseLines.filter((p) => p.text.trim() && !helpers.isDivider(p.text.trim()) && !helpers.isStructural(p.text.trim())).slice(-8);
  for (const h of collectMatches(nonEmptyTail, TRAILER_ENDING_RE, true)) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'trailer-ending',
      severity: 'review_required',
      review: 'mechanical',
      message: profile.trailer.endingMessage,
      excerpt: helpers.compact(h.match),
    });
  }
  for (const h of collectMatches(nonEmptyTail, TRAILER_SUMMARY_RE, true)) {
    findings.push({
      line: h.line,
      column: h.column,
      type: 'trailer-summary',
      severity: 'review_required',
      review: 'mechanical',
      message: profile.trailer.summaryMessage,
      excerpt: helpers.compact(h.match),
    });
  }

  // Các quy tắc mật độ
  const clicheHits = collectMatches(proseLines, CLICHE_WORDS_RE, true);
  if (clicheHits.length >= 4 && (clicheHits.length / baseWords) * 1000 >= 2.5) {
    findings.push({
      line: clicheHits[0].line,
      column: clicheHits[0].column,
      type: 'cliche-density-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Mật độ từ sáo AI cao (${clicheHits.length} lần, ${((clicheHits.length / baseWords) * 1000).toFixed(1)}/1.000 từ).`,
      excerpt: helpers.compact([...new Set(clicheHits.map((x) => x.match))].slice(0, 6).join(' | ')),
    });
  }

  const metaHits = collectMatches(proseLines, METAPHOR_MARKERS_RE, true);
  if (metaHits.length >= profile.metaphorMinHits && (metaHits.length / baseWords) * 1000 >= 4.0) {
    findings.push({
      line: metaHits[0].line,
      column: metaHits[0].column,
      type: 'metaphor-density-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Mật độ so sánh/ví von cao (${metaHits.length} lần); giữ lại hình ảnh đắt giá nhất.`,
      excerpt: helpers.compact([...new Set(metaHits.map((x) => x.match))].slice(0, 6).join(' | ')),
    });
  }

  const reasonHits = collectMatches(proseLines, REASONING_CHAIN_RE, true);
  if (reasonHits.length >= 3) {
    findings.push({
      line: reasonHits[0].line,
      column: reasonHits[0].column,
      type: 'reasoning-chain-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Xuất hiện ${reasonHits.length} cụm nối suy luận kiểu bài luận trong lời kể.`,
      excerpt: helpers.compact([...new Set(reasonHits.map((x) => x.match))].slice(0, 5).join(' | ')),
    });
  }

  const dialHits = collectMatches(proseLines, DIALECTIC_HEDGING_RE, false);
  if (dialHits.length >= 1) {
    findings.push({
      line: dialHits[0].line,
      column: dialHits[0].column,
      type: 'dialectic-hedging-tic',
      severity: 'advisory',
      review: 'semantic',
      message: 'Cấu trúc biện chứng/giọng luận văn ("thay vì nói... chi bằng", "một mặt... mặt khác...").',
      excerpt: helpers.compact(dialHits[0].match),
    });
  }

  const absHits = collectMatches(proseLines, ABSTRACT_SUMMARY_RE, true);
  if (absHits.length >= 2) {
    findings.push({
      line: absHits[0].line,
      column: absHits[0].column,
      type: 'abstract-summary-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Lặp ${absHits.length} câu tổng kết trừu tượng kiểu AI ("khoảnh khắc này hiểu ra", "bàn cờ định mệnh").`,
      excerpt: helpers.compact(absHits.slice(0, 4).map((x) => x.match).join(' | ')),
    });
  }

  const stockHits = collectMatches(proseLines, STOCK_REACTION_RE, true);
  if (stockHits.length >= profile.stockReaction.minHits && (stockHits.length / baseWords) * 1000 >= profile.stockReaction.perKilo) {
    findings.push({
      line: stockHits[0].line,
      column: stockHits[0].column,
      type: 'stock-reaction-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Mật độ phản ứng cơ thể rập khuôn cao (${stockHits.length} lần); chỉ giữ những phản ứng gắn với hành động thật.`,
      excerpt: helpers.compact(stockHits.slice(0, 4).map((x) => x.match).join(' | ')),
    });
  }

  const dramaticHits = collectMatches(proseLines, DRAMATIC_CLICHE_RE, true);
  if (dramaticHits.length >= profile.dramatic.coreMinHits && (dramaticHits.length / baseWords) * 1000 >= profile.dramatic.corePerKilo) {
    findings.push({
      line: dramaticHits[0].line,
      column: dramaticHits[0].column,
      type: 'dramatic-cliche-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Dày đặc từ cảm thán/kịch tính rập khuôn (${dramaticHits.length} lần).`,
      excerpt: helpers.compact([...new Set(dramaticHits.map((x) => x.match))].slice(0, 5).join(' | ')),
    });
  }

  const romHits = collectMatches(proseLines, ROMANCE_CLICHE_RE, true);
  if (romHits.length >= profile.romance.minHits && (romHits.length / baseWords) * 1000 >= profile.romance.perKilo) {
    findings.push({
      line: romHits[0].line,
      column: romHits[0].column,
      type: 'romance-cliche-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Lặp nhiều từ sáo ngôn tình kiểu AI (${romHits.length} lần).`,
      excerpt: helpers.compact([...new Set(romHits.map((x) => x.match))].slice(0, 5).join(' | ')),
    });
  }

  if (quoteEmphasisHits.length >= 6 && (quoteEmphasisHits.length / baseWords) * 1000 >= 3.0) {
    findings.push({
      line: quoteEmphasisHits[0].line,
      column: quoteEmphasisHits[0].column,
      type: 'quote-emphasis-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Lạm dụng ngoặc kép để nhấn mạnh cụm ngắn giữa lời kể (${quoteEmphasisHits.length} lần).`,
      excerpt: helpers.compact(quoteEmphasisHits.slice(0, 5).map((x) => x.match).join(' | ')),
    });
  }

  // Dấu gạch ngang em-dash
  const emPerKilo = (emDashCount / baseWords) * 1000;
  if (profile.emDash.allowReviewRequired && emDashCount >= profile.emDash.reviewMinHits && emPerKilo >= profile.emDash.reviewPerKilo) {
    findings.push({
      line: emDashFirstLine || 1,
      column: 1,
      type: 'em-dash',
      severity: 'review_required',
      review: 'mechanical',
      message: `${profile.emDash.advisoryPrefix}Lạm dụng gạch ngang dài (—) trong lời kể: ${emDashCount} lần (${emPerKilo.toFixed(1)}/1.000 từ).`,
      excerpt: '—',
    });
  } else if (emDashCount >= profile.emDash.advisoryMinHits && emPerKilo >= profile.emDash.advisoryPerKilo) {
    findings.push({
      line: emDashFirstLine || 1,
      column: 1,
      type: 'em-dash',
      severity: 'advisory',
      review: 'semantic',
      message: `${profile.emDash.advisoryPrefix}Mật độ gạch ngang dài (—) trong lời kể hơi dày: ${emDashCount} lần (${emPerKilo.toFixed(1)}/1.000 từ).`,
      excerpt: '—',
    });
  }

  // Dấu ba chấm
  const ellPerKilo = (ellipsisCount / baseWords) * 1000;
  if (ellipsisCount >= profile.ellipsis.minHits && ellPerKilo >= profile.ellipsis.perKilo) {
    findings.push({
      line: ellipsisFirstLine || 1,
      column: 1,
      type: 'ellipsis-density-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Lạm dụng dấu ba chấm (...) trong lời kể: ${ellipsisCount} lần (${ellPerKilo.toFixed(1)}/1.000 từ).`,
      excerpt: '...',
    });
  }

  // Dấu chấm than
  const exNarPerKilo = (exclamNar / baseWords) * 1000;
  const exTotPerKilo = (exclamTotal / Math.max(1, totalWords)) * 1000;
  if (exNarPerKilo >= profile.exclamation.narPerKilo || (exclamTotal >= profile.exclamation.totalMinHits && exTotPerKilo >= profile.exclamation.totalPerKilo)) {
    findings.push({
      line: exclamFirstLine || 1,
      column: 1,
      type: 'exclamation-density-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Mật độ dấu chấm than (!) quá dày: lời kể ${exclamNar} lần (${exNarPerKilo.toFixed(1)}/1.000 từ), toàn bài ${exclamTotal} lần.`,
      excerpt: '!',
    });
  }

  // Scanner riêng theo profile dài / ngắn
  if (typeof profile.extraScanners === 'function') {
    findings.push(...profile.extraScanners(proseLines, scale, helpers));
  }

  return findings;
}

const allFindings = [];
let failed = false;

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

  if (options.respectSkip && /<!--\s*(?:deslop\s*:\s*skip|bo-mui-ai\s*:\s*bo-qua)\s*-->/i.test(input)) {
    continue;
  }

  let whitelist = [];
  try {
    whitelist = loadStyleWhitelist(fullPath);
  } catch (error) {
    die(`${file}: không thể đọc .deslop-whitelist (${error.message})`);
  }

  const mode = resolveMode(fullPath);
  const profile = mode === 'short' ? SHORT_PROFILE : LONG_PROFILE;
  const findings = scanDocument(input, profile, whitelist).map((f) => ({ file, ...f }));
  allFindings.push(...findings);
}

if (options.json) {
  process.stdout.write(`${JSON.stringify({ findings: allFindings }, null, 2)}\n`);
} else if (options.summary) {
  const blocking = allFindings.filter((f) => f.severity === 'blocking').length;
  const review = allFindings.filter((f) => f.severity === 'review_required').length;
  const advisory = allFindings.filter((f) => f.severity === 'advisory').length;
  console.log(`AI-style summary: ${allFindings.length} finding(s) (blocking=${blocking}, review_required=${review}, advisory=${advisory})`);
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
      : options.summary
        ? false
        : allFindings.length > 0;
if (shouldFail) process.exitCode = 1;

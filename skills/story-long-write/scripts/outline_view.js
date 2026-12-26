#!/usr/bin/env node
'use strict';
/**
 * Bộ cắt đoạn dàn ý tập — giúp tránh phải đọc toàn bộ file dàn ý tập (đồng bộ sang story-import).
 *
 * Cách dùng:
 *   node outline_view.js --toc dan-y-tap-1.md
 *   node outline_view.js --unit D1-03 dan-y-tap-1.md
 *   node outline_view.js --chapter 12 dan-y-tap-1.md
 *   node outline_view.js --contract dan-y-tap-1.md
 *   node outline_view.js --check [--strict] dan-y-tap-1.md
 */

const fs = require('node:fs');

const HEADING = /^(#{2,4})\s+(.*\S)\s*$/;
const SCOPE = /^>\s*Phạm vi\s*[:：]\s*(.+?)\s*$/i;
const TRAILING = /^(.*?)\s*<!--\s*(.*?)\s*-->\s*$/;
const RETIRED_LINE = /^\s*(?:[-*]\s*)?⊘|^\s*\|\s*⊘/;
const UNIT_IN_TITLE = /(?<![A-Za-z0-9_-])([LD]\d+-\d+|U\d+)(?![A-Za-z0-9_-])/;
const PLAIN_UNIT_TITLE = /^(Phân đoạn\s+\d+|Đoạn\s+\d+)(?:[:：\s(（]|$)/i;
const CH_RANGE = /Phạm vi chương\s*[:：]\s*(?:Chương\s*)?(\d+)\s*[-–—~đến]+\s*(?:Chương\s*)?(\d+)/i;
const TITLE_CH_RANGE = /[（(]\s*(?:Chương\s*)?(\d+)\s*[-–—~～đến]+\s*(?:Chương\s*)?(\d+)\s*[）)]/i;
const ARC_ROW = /^\|\s*(?:Chương\s*)?(\d+)\s*\|/i;
const UNIT_ID = /(?<![A-Za-z0-9_-])([A-Za-z]\d+-\d+|U\d+)(?![A-Za-z0-9_-])/;

// Tên mới và tên cũ khi đọc trường trong dàn ý tập / dàn ý chi tiết chương.
const UNIT_FIELD_NAMES = {
  unit_emotion_engine: ['Phân đoạn này để độc giả chờ gì', 'Động cơ cảm xúc phân đoạn'],
  'unit_tempo': ['Cách xếp phân đoạn này', 'Diễn biến phân đoạn', 'Nhịp phân đoạn / Vai trò chương'],
};
const CHAPTER_UNIT_FIELDS = ['Thuộc phân đoạn', 'Mã phân đoạn / Vị trí'];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function classify(section) {
  const parts = section.scope.split(/[｜|]/).map((part) => part.trim());
  const head = parts[0];
  if (/^(?:Cấp tập|Toàn tập|Quy định toàn tập)$/i.test(head)) {
    section.kind = 'Cấp tập';
  } else if (/^Cấp phân đoạn(?:\s+[A-Za-z][\w-]*)?$/i.test(head)) {
    section.kind = 'Cấp phân đoạn';
    const found = /^Cấp phân đoạn\s+([A-Za-z][\w-]*)$/i.exec(head);
    if (found) {
      section.unit = found[1];
    }
  } else if (section.inline && /^[A-Za-z][\w-]*$/.test(head) && new RegExp(`^${UNIT_ID.source}$`).test(head)) {
    section.kind = 'Cấp phân đoạn';
    section.unit = head;
  }
  if (parts.some((part) => /đã bỏ|ngừng dùng|đã nghỉ/i.test(part))) {
    section.status = 'Đã bỏ';
  }
}

function isUnitCard(section) {
  if (section.kind !== 'Cấp phân đoạn' || section.inherited) {
    return false;
  }
  return (
    /phân đoạn cốt truyện|phân đoạn/i.test(section.title) ||
    PLAIN_UNIT_TITLE.test(section.title) ||
    section.lines.some((line) => CH_RANGE.test(line))
  );
}

function fieldValue(text, names) {
  const src = text || '';
  for (const name of names) {
    const pattern = new RegExp(
      `^[ \\t>]*[-*+][ \\t]*\\*{0,2}${escapeRegExp(name)}\\*{0,2}[ \\t]*[:：][ \\t]*(.*)$`,
      'm'
    );
    const match = pattern.exec(src);
    if (match) {
      return match[1].trim();
    }
  }
  return null;
}

function unitIdOf(value) {
  if (!value) return null;
  const found = UNIT_ID.exec(value);
  return found ? found[1] : null;
}

function unitForChapter(sections, chapter) {
  for (const section of sections) {
    if (section.status === 'Đã bỏ' || !section.unit || !isUnitCard(section)) {
      continue;
    }
    let matchedLine = false;
    for (const line of section.lines) {
      const found = CH_RANGE.exec(line);
      if (found) {
        matchedLine = true;
        if (Number(found[1]) <= chapter && chapter <= Number(found[2])) {
          return section.unit;
        }
        break;
      }
    }
    if (!matchedLine) {
      const titleRange = TITLE_CH_RANGE.exec(section.title);
      if (titleRange && Number(titleRange[1]) <= chapter && chapter <= Number(titleRange[2])) {
        return section.unit;
      }
    }
  }
  return null;
}

function chapterUnitInVolume(volumeText, chapter) {
  try {
    const { sections } = parse(volumeText || '');
    return unitForChapter(sections, chapter);
  } catch {
    return null;
  }
}

function readUtf8Sig(filePath) {
  const raw = fs.readFileSync(filePath);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  return decoder.decode(raw).replace(/^\ufeff/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

class Section {
  constructor(level, title, start) {
    this.level = level;
    this.title = title;
    this.start = start;
    this.end = null;
    this.scope = null;
    this.kind = null; // Cấp tập / Cấp phân đoạn
    this.unit = null;
    this.status = 'Đang dùng';
    this.lines = [];
    this.inline = false;
    this.inherited = false;
  }
}

function parse(text) {
  const normalized = String(text).replace(/^\ufeff/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const sections = [];
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (marker) {
      const value = marker[1];
      if (fence === null) {
        fence = value;
      } else if (value[0] === fence[0] && value.length >= fence.length) {
        fence = null;
      }
      continue;
    }
    if (fence) {
      continue;
    }
    const match = HEADING.exec(line);
    if (match) {
      if (sections.length) {
        sections[sections.length - 1].end = index;
      }
      sections.push(new Section(match[1].length, match[2], index));
    }
  }
  if (sections.length) {
    sections[sections.length - 1].end = lines.length;
  }

  for (const section of sections) {
    section.lines = lines.slice(section.start, section.end);
    const trailing = TRAILING.exec(section.title);
    if (trailing && trailing[2]) {
      section.title = trailing[1].trim() || section.title;
      section.scope = trailing[2];
      section.inline = true;
    } else {
      for (const candidate of section.lines.slice(1)) {
        if (!candidate.trim()) continue;
        const scopeMatch = SCOPE.exec(candidate);
        if (scopeMatch) {
          section.scope = scopeMatch[1];
        }
        break;
      }
    }
    if (section.scope) {
      classify(section);
    }
    if (section.unit === null) {
      const found = /phân đoạn\s+([A-Za-z][\w-]*)/i.exec(section.title) || UNIT_IN_TITLE.exec(section.title);
      if (found) {
        section.unit = found[1];
      }
    }
    if (section.unit === null && section.scope === null) {
      for (const line of section.lines.slice(1)) {
        const field = /^\s*[-*+]\s*Mã phân đoạn\s*[:：]\s*([A-Za-z][\w-]*)\s*$/i.exec(line.replace(/\*\*/g, ''));
        if (field) {
          section.unit = field[1];
          break;
        }
      }
    }
    if (section.unit === null && section.scope === null) {
      const plainMatch = PLAIN_UNIT_TITLE.exec(section.title);
      if (plainMatch && (TITLE_CH_RANGE.test(section.title) || section.lines.some((line) => CH_RANGE.test(line)))) {
        section.unit = plainMatch[1];
        section.kind = 'Cấp phân đoạn';
      }
    }
  }

  const stack = [];
  for (const section of sections) {
    while (stack.length && stack[stack.length - 1].level >= section.level) {
      stack.pop();
    }
    const parent = stack.length ? stack[stack.length - 1] : null;
    if (section.scope === null && parent !== null && parent.inline && parent.kind === 'Cấp phân đoạn' && parent.unit) {
      section.scope = parent.scope;
      section.kind = parent.kind;
      section.unit = parent.unit;
      section.status = parent.status;
      section.inline = true;
      section.inherited = true;
    }
    stack.push(section);
  }

  if (sections.some((section) => section.inline)) {
    for (const section of sections) {
      if (section.scope === null && section.unit === null) {
        section.scope = 'Toàn tập';
        section.inline = true;
        classify(section);
      }
    }
  }
  return { lines, sections };
}

function stripRetired(blockLines, keepHistory) {
  return keepHistory ? blockLines : blockLines.filter((line) => !RETIRED_LINE.test(line));
}

function unitChapterRange(sections, unit) {
  for (const section of sections) {
    if (section.unit === unit && isUnitCard(section)) {
      for (const line of section.lines) {
        const found = CH_RANGE.exec(line);
        if (found) {
          return [Number(found[1]), Number(found[2])];
        }
      }
      const titleRange = TITLE_CH_RANGE.exec(section.title);
      if (titleRange) {
        return [Number(titleRange[1]), Number(titleRange[2])];
      }
    }
  }
  return null;
}

function sliceArc(section, span) {
  if (span === null || span === undefined) {
    return section.lines;
  }
  const [low, high] = span;
  return section.lines.filter((line) => {
    const row = ARC_ROW.exec(line);
    if (!row) return true;
    const ch = Number(row[1]);
    return low <= ch && ch <= high;
  });
}

function rstrip(str) {
  return str.replace(/\s+$/, '');
}

function emitView(sections, chosen, span, keepHistory, note, preamble) {
  const out = preamble && preamble.length ? [rstrip(stripRetired(preamble, keepHistory).join('\n'))] : [];
  for (const section of sections) {
    if (!chosen.has(section)) continue;
    const body =
      /đường cong cảm xúc|lịch chương|xếp lịch/i.test(section.title)
        ? sliceArc(section, span)
        : section.lines;
    out.push(rstrip(stripRetired(body, keepHistory).join('\n')));
  }
  process.stdout.write(`${out.join('\n\n')}\n`);
  if (note) {
    process.stderr.write(`${note}\n`);
  }
}

function padRight(value, width) {
  const s = String(value);
  return s.length >= width ? s : s + ' '.repeat(width - s.length);
}

function cmdToc(sections) {
  process.stdout.write(
    `${padRight('#', 3)} ${padRight('Dòng', 6)} ${padRight('Phạm vi', 15)} ${padRight('Mã đoạn', 10)} ${padRight('Mục', 46)} Ký tự\n`
  );
  sections.forEach((section, idx) => {
    const size = section.lines.reduce((acc, line) => acc + line.length + 1, 0);
    const unitLabel = (section.unit || '-') + (section.status === 'Đã bỏ' ? '(bỏ)' : '');
    process.stdout.write(
      `${padRight(idx + 1, 3)} ${padRight(section.start + 1, 6)} ${padRight(section.kind || '**Chưa khai**', 15)} ${padRight(unitLabel, 10)} ${padRight(section.title.slice(0, 44), 46)} ${size}\n`
    );
  });
}

function cmdCheck(sections, strict = false) {
  const problems = [];
  const warnings = [];
  for (const section of sections) {
    const where = `Dòng ${section.start + 1} "${section.title.slice(0, 36)}"`;
    if (section.scope === null) {
      (strict ? problems : warnings).push([
        strict ? 'E1' : 'W2',
        where,
        'Tiêu đề chưa gắn nhãn toàn tập hay phân đoạn nào: thêm <!-- Toàn tập --> hoặc <!-- L1-01 --> vào cuối tiêu đề; mục cũ tạm đưa vào mặc định',
      ]);
      continue;
    }
    if (section.kind === null) {
      problems.push(['E2', where, `Nhãn chú thích tiêu đề không hợp lệ: ${section.scope} (chỉ nhận "Toàn tập" hoặc mã phân đoạn)`]);
    }
    if (section.kind === 'Cấp phân đoạn' && section.unit === null) {
      problems.push(['E3', where, 'Phân đoạn cốt truyện chưa ghi mã phân đoạn']);
    }
  }
  for (const [code, where, message] of [...problems, ...warnings]) {
    process.stdout.write(`${code} ${where} ${message}\n`);
  }
  process.stdout.write('---\n');
  process.stdout.write(
    `Mục ${sections.length} / Lỗi ${problems.length} / Cảnh báo ${warnings.length} (cảnh báo không chặn, rà thủ công từng mục)\n`
  );
  return problems.length ? 1 : 0;
}

function printHelp(stream = process.stdout) {
  stream.write(
    'Cách dùng: node outline_view.js [--toc | --unit UNIT | --chapter N | --contract | --check] [--history] [--strict] <duong-dan>\n'
  );
}

function parseCliArgs(argv) {
  const args = {
    path: null,
    toc: false,
    unit: null,
    chapter: null,
    contract: false,
    check: false,
    history: false,
    strict: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '-h' || token === '--help') {
      args.help = true;
    } else if (token === '--toc') {
      args.toc = true;
    } else if (token === '--contract') {
      args.contract = true;
    } else if (token === '--check') {
      args.check = true;
    } else if (token === '--history') {
      args.history = true;
    } else if (token === '--strict') {
      args.strict = true;
    } else if (token === '--unit') {
      if (i + 1 >= argv.length) return { error: '--unit cần một giá trị' };
      args.unit = argv[++i];
    } else if (token.startsWith('--unit=')) {
      args.unit = token.slice('--unit='.length);
    } else if (token === '--chapter') {
      if (i + 1 >= argv.length) return { error: '--chapter cần một số nguyên' };
      const raw = argv[++i];
      if (!/^-?\d+$/.test(raw)) return { error: `Giá trị --chapter không hợp lệ: ${raw}` };
      args.chapter = Number(raw);
    } else if (token.startsWith('--chapter=')) {
      const raw = token.slice('--chapter='.length);
      if (!/^-?\d+$/.test(raw)) return { error: `Giá trị --chapter không hợp lệ: ${raw}` };
      args.chapter = Number(raw);
    } else if (token.startsWith('-')) {
      return { error: `Tham số không nhận diện được: ${token}` };
    } else if (args.path === null) {
      args.path = token;
    } else {
      return { error: `Tham số vị trí thừa: ${token}` };
    }
  }
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  if (args.error) {
    process.stderr.write(`Lỗi: ${args.error}\n`);
    return 2;
  }
  if (args.help) {
    printHelp(process.stdout);
    return 0;
  }
  if (!args.path) {
    printHelp(process.stderr);
    return 2;
  }

  let lines;
  let sections;
  try {
    ({ lines, sections } = parse(readUtf8Sig(args.path)));
  } catch (err) {
    process.stderr.write(`Không đọc được dàn ý tập: ${err.message}\n`);
    return 2;
  }
  if (!sections.length) {
    process.stderr.write('Không có mục ## nào trong dàn ý tập, hãy kiểm tra lại đường dẫn.\n');
    return 2;
  }

  if (args.toc) {
    cmdToc(sections);
    return 0;
  }
  if (args.check) {
    return cmdCheck(sections, args.strict);
  }

  const invalid = sections.filter(
    (s) => s.scope && (s.kind === null || (s.kind !== 'Cấp tập' && s.unit === null))
  );
  if (invalid.length) {
    process.stderr.write('Chú thích tiêu đề (hoặc dòng phạm vi cũ) viết sai, hãy chạy --check để sửa trước.\n');
    return 1;
  }
  const active = sections.filter((s) => args.history || s.status !== 'Đã bỏ');
  const permanent = active.filter((s) => s.kind === 'Cấp tập');
  const undeclared = active.filter((s) => s.scope === null);
  const note = undeclared.length
    ? `${undeclared.length} mục chưa gắn nhãn toàn tập hay mã phân đoạn, đã tạm đưa vào; chạy --check để xem.`
    : null;
  const preamble = lines.slice(0, sections[0].start);

  if (args.contract) {
    emitView(sections, new Set([...permanent, ...undeclared]), null, args.history, note, preamble);
    return 0;
  }

  if (args.chapter !== null && !args.unit) {
    args.unit = unitForChapter(active, args.chapter);
    if (!args.unit) {
      process.stderr.write(
        `Không có phân đoạn nào trong dàn ý tập bao phủ Chương ${args.chapter} — không hạ cấp âm thầm. Hãy kiểm tra "Phạm vi chương" hoặc bổ sung dàn ý tập.\n`
      );
      return 1;
    }
    process.stderr.write(`Chương ${args.chapter} thuộc phân đoạn ${args.unit}\n`);
  }

  if (args.unit) {
    const owned = active.filter((s) => s.unit === args.unit);
    if (!owned.length) {
      process.stderr.write(`Không tìm thấy phân đoạn ${args.unit} — không hạ cấp âm thầm. Hãy kiểm tra mã phân đoạn hoặc bổ sung dàn ý tập.\n`);
      return 1;
    }
    const live = owned.filter((s) => s.kind === 'Cấp phân đoạn');
    emitView(
      sections,
      new Set([...permanent, ...live, ...undeclared]),
      unitChapterRange(active, args.unit),
      args.history,
      note,
      preamble
    );
    return 0;
  }

  printHelp(process.stdout);
  return 2;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  HEADING,
  SCOPE,
  TRAILING,
  RETIRED_LINE,
  UNIT_IN_TITLE,
  CH_RANGE,
  ARC_ROW,
  UNIT_ID,
  UNIT_FIELD_NAMES,
  CHAPTER_UNIT_FIELDS,
  Section,
  classify,
  isUnitCard,
  fieldValue,
  unitIdOf,
  unitForChapter,
  chapterUnitInVolume,
  readUtf8Sig,
  parse,
  stripRetired,
  unitChapterRange,
  sliceArc,
  main,
};

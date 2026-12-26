#!/usr/bin/env node
'use strict';
/**
 * build_outline_brief.js — Đóng gói nhiệm vụ "dịch ngược dàn ý chi tiết theo lô" cho truyện dài nhập vào.
 *
 * Cách dùng:
 *   node build_outline_brief.js --project <thư mục sách> --chapters A-B [--analysis <kho-phan-tich/ten-sach>]
 * Mã thoát: 0 = đã xuất file; 2 = lỗi tham số, thiếu chương hoặc dàn ý tập, không đo được độ dài.
 */

const fs = require('node:fs');
const path = require('node:path');
const { isUnitCard, parse: parseVolume, unitChapterRange } = require('./outline_view.js');
const { METRIC, WordcountError, findChapterFile, measureWordcount, readUtf8Strict } = require('./wordcount_core.js');

const RULES = path.resolve(__dirname, '..', 'references', 'outline-reverse-rules.md');
const WORK_DIR = ['.story', 'work', 'dan-y'];
const MIN_BATCH = 10;
const MAX_BATCH = 20;
const LOAD_LIMIT = 25000;

const SUMMARY_FIELDS = [
  ['Sự kiện chính', ['Sự kiện then chốt']],
  ['Nhân quả', []],
  ['Kết quả cục diện', []],
  ['Liên quan', ['Nhân vật liên quan', 'Nhân vật xuất hiện']],
  ['Thay đổi thông tin', []],
  ['Thay đổi trạng thái', []],
  ['Móc câu cuối chương', ['Điểm ngắt và phục bút']],
];
const SUMMARY_FIELD_MAP = Object.fromEntries(SUMMARY_FIELDS);
const FIELD_NAMES = SUMMARY_FIELDS.flatMap(([name, aliases]) => [name, ...aliases]).join('|');
const LABEL_RE = new RegExp(`^\\s*(?:[-*+]\\s*)?(?:\\*\\*([^*]+?)\\*\\*|(${FIELD_NAMES}))\\s*[：:（(]`, 'i');
const POINT_HEADER_RE = /^P(\d+)\s+\*\*(.+?)\*\*\s*[：:]\s*(.+)$/;
const POINT_TAG_RE = /^Nhãn chủ đề\s*[：:]?\s*[^|｜]*?\s*[|｜]\s*Giọng điệu\s*[：:]?\s*(.*?)\s*$/i;

class OutlineBriefError extends Error {}

function fail(message) {
  throw new OutlineBriefError(message);
}

function weight(text) {
  return text.replace(/\s/g, '').length;
}

function rstrip(str) {
  return str.replace(/\s+$/, '');
}

function pad3(n) {
  return String(n).padStart(3, '0');
}

function parseRange(value) {
  const match = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(value || '');
  if (!match) {
    fail('ERROR: --chapters phải viết dạng A-B, ví dụ 1-20');
  }
  const first = Number(match[1]);
  const last = Number(match[2] || match[1]);
  if (first < 1 || last < first) {
    fail('ERROR: Phạm vi --chapters không hợp lệ');
  }
  return [first, last];
}

function lastBodyChapter(project) {
  const proseDir = path.join(project, 'chuong');
  let entries;
  try {
    entries = fs.readdirSync(proseDir);
  } catch {
    return 0;
  }
  let max = 0;
  for (const name of entries) {
    if (!/^chuong-.*\.md$/i.test(name) || name.includes('ban-goc')) continue;
    const m = /^chuong-0*(\d+)(?:[-._]|$)/i.exec(name);
    if (m) {
      const n = Number(m[1]);
      if (n > max) max = n;
    }
  }
  return max;
}

function hasExistingOutlines(project, first, last) {
  const outlineDir = path.join(project, 'dan-y');
  try {
    if (!fs.statSync(outlineDir).isDirectory()) return false;
  } catch {
    return false;
  }
  for (let chapter = first; chapter <= last; chapter += 1) {
    try {
      findChapterFile(outlineDir, chapter, { outline: true });
    } catch (err) {
      if (err instanceof WordcountError) return false;
      throw err;
    }
  }
  return true;
}

function checkBatchSize(project, first, last, final) {
  const size = last - first + 1;
  if (size > MAX_BATCH) {
    fail(`ERROR: Mỗi lô dàn ý tối đa ${MAX_BATCH} chương, hãy tách làm hai lô`);
  }
  if (size < MIN_BATCH && last < final && !hasExistingOutlines(project, first, last)) {
    fail(
      `ERROR: Mỗi lô dàn ý tối thiểu ${MIN_BATCH} chương (trừ lô cuối sách hoặc sửa lại dàn ý đã có), hãy mở rộng phạm vi tới Chương ${first}-${Math.min(final, first + MIN_BATCH - 1)}`
    );
  }
}

function shownPath(filePath, base) {
  const rel = path.relative(path.resolve(base), path.resolve(filePath));
  if (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)) {
    return rel.split(path.sep).join('/');
  }
  return String(filePath);
}

function measure(project, chapter) {
  let body;
  let text;
  try {
    body = findChapterFile(path.join(project, 'chuong'), chapter, { outline: false });
    ({ text } = readUtf8Strict(body));
  } catch (err) {
    fail(`ERROR: Không đọc được nội dung Chương ${chapter} (${err.message}), hãy hoàn tất chuyển chương trước`);
  }
  const result = measureWordcount(text, { chapter });
  if (result.status !== 'measured') {
    fail(`ERROR: Không đo được độ dài Chương ${chapter} (${result.invalid_reason})`);
  }
  return { body, text, actual: result.actual };
}

function labelBlocks(text) {
  const blocks = {};
  let current = null;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const stripped = line.trim();
    if (POINT_HEADER_RE.test(stripped) || stripped.startsWith('#')) {
      current = null;
      continue;
    }
    const match = LABEL_RE.exec(line);
    if (match) {
      current = (match[1] || match[2]).trim();
      const idx = line.search(/[：:]/);
      const rest = idx >= 0 ? line.slice(idx + 1) : '';
      if (!blocks[current]) blocks[current] = [];
      blocks[current].push(rest);
      continue;
    }
    if (current !== null) {
      blocks[current].push(line);
    }
  }
  const out = {};
  for (const [name, lines] of Object.entries(blocks)) {
    out[name] = lines.join('\n').trim();
  }
  return out;
}

function flatten(value) {
  const rows = value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (rows.length && rows.every((row) => row.startsWith('|'))) {
    const names = rows
      .slice(2)
      .map((row) => row.replace(/^\|+|\|+$/g, '').split('|')[0].trim())
      .filter(Boolean);
    return names.join(', ');
  }
  return rows.map((row) => row.replace(/^(?:\d+[.、]|[-*+])\s*/, '')).join(' ');
}

function summaryPoints(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const points = [];
  for (let index = 0; index < lines.length; index += 1) {
    const header = POINT_HEADER_RE.exec(lines[index].trim());
    if (!header) continue;
    let kind = header[3].split(/[|｜]/)[0].trim();
    if (/^Loại/i.test(kind)) {
      kind = kind.replace(/^Loại[ ：:]*/i, '');
    }
    let tone = '—';
    for (const follow of lines.slice(index + 1, index + 12)) {
      if (POINT_HEADER_RE.test(follow.trim())) break;
      const tag = POINT_TAG_RE.exec(follow.trim());
      if (tag) {
        tone = tag[1] || '—';
        break;
      }
    }
    points.push(`P${header[1]} ${header[2].trim()} | ${kind} | ${tone}`);
  }
  return points;
}

function summaryLines(text) {
  const blocks = labelBlocks(text);
  const out = [];
  for (const [name, aliases] of SUMMARY_FIELDS) {
    let raw = '';
    for (const key of [name, ...aliases]) {
      if (blocks[key]) {
        raw = blocks[key];
        break;
      }
    }
    out.push(`- ${name}: ${flatten(raw) || '(tóm tắt chưa ghi)'}`);
  }
  const points = summaryPoints(text);
  out.push(
    '- Nút tình tiết (tiêu đề | loại | giọng điệu): ' + (points.length ? points.join('; ') : '(chưa có nút tình tiết đọc được trong tóm tắt)')
  );
  return out;
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function findSummaryFile(analysis, chapter) {
  const chapterDir = path.join(analysis, 'chuong');
  const exact = path.join(chapterDir, `chuong-${chapter}-tom-tat.md`);
  if (isFile(exact)) return exact;
  let entries;
  try {
    entries = fs.readdirSync(chapterDir).sort();
  } catch {
    return null;
  }
  for (const name of entries) {
    const m = /^chuong-0*(\d+)-tom-tat\.md$/i.exec(name);
    if (m && Number(m[1]) === chapter) {
      const candidate = path.join(chapterDir, name);
      if (isFile(candidate)) return candidate;
    }
  }
  return null;
}

function previousHook(analysis, chapter) {
  if (chapter <= 1) return null;
  const summary = findSummaryFile(analysis, chapter - 1);
  if (!summary) return null;
  const text = fs.readFileSync(summary, 'utf8').replace(/^\ufeff/, '');
  const blocks = labelBlocks(text);
  const keys = ['Móc câu cuối chương', ...SUMMARY_FIELD_MAP['Móc câu cuối chương']];
  for (const key of keys) {
    if (blocks[key]) return flatten(blocks[key]);
  }
  return null;
}

function chapterBlock(project, analysis, chapter, first) {
  const { body, text: bodyText, actual } = measure(project, chapter);
  const projectParent = path.dirname(project);
  const head = [
    `### Chương ${chapter}`,
    '',
    `- Chính văn: \`${shownPath(body, projectParent)}\`; mục tiêu độ dài ${actual} (${METRIC})`,
  ];
  const hook = chapter === first ? previousHook(analysis, chapter) : null;
  if (hook) {
    head.push(`- Móc câu cuối chương trước (Chương ${chapter - 1}): ${hook}`);
  }
  const summary = findSummaryFile(analysis, chapter);
  if (summary) {
    const summaryText = fs.readFileSync(summary, 'utf8').replace(/^\ufeff/, '');
    const lines = [
      `- Ý chính tóm tắt (trích từ \`${shownPath(summary, projectParent)}\`):`,
      ...summaryLines(summaryText).map((line) => `  ${line}`),
    ];
    return { block: [...head, ...lines].join('\n'), actual, extra: 0, absent: false };
  }
  const note = '- Tóm tắt: chưa tìm thấy, hãy đọc chương gốc để dịch ngược; chỗ thiếu bằng chứng ghi [Chờ bổ sung]';
  return { block: [...head, note].join('\n'), actual, extra: weight(bodyText), absent: true };
}

function unitCards(project, first, last) {
  const dir = path.join(project, 'dan-y');
  let volumes = [];
  try {
    volumes = fs
      .readdirSync(dir)
      .filter((name) => /^dan-y-tap-.*\.md$/i.test(name))
      .sort()
      .map((name) => path.join(dir, name));
  } catch {
    volumes = [];
  }
  if (!volumes.length) {
    fail('ERROR: Chưa có file dàn ý tập (dan-y-tap-*.md) trong dan-y/, hãy viết dàn ý tập trước');
  }
  const out = [];
  const projectName = path.basename(project);
  for (const volumePath of volumes) {
    const volumeName = path.basename(volumePath);
    const content = fs.readFileSync(volumePath, 'utf8').replace(/^\ufeff/, '');
    const { lines, sections } = parseVolume(content);
    for (const sec of sections) {
      if (!isUnitCard(sec) || sec.status === 'Đã ngừng dùng') continue;
      const span = unitChapterRange([sec], sec.unit);
      if (span === null || span[0] > last || span[1] < first) continue;
      const nextSame = sections.find((other) => other.start > sec.start && other.level <= sec.level);
      const end = nextSame ? nextSame.start : lines.length;
      out.push(`Nguồn: \`${projectName}/dan-y/${volumeName}\``, '', ...lines.slice(sec.start, end), '');
    }
  }
  if (!out.length) {
    fail(
      `ERROR: Không tìm thấy thẻ phân đoạn bao phủ Chương ${first}-${last} trong dàn ý tập (tiêu đề thẻ ghi mã đơn vị ` +
        'ví dụ "### Phân đoạn 1: Biến cố từ hôn <!-- L1-01 -->", trong thẻ ghi "- Phạm vi chương: Chương A-B"), hãy bổ sung dàn ý tập rồi ' +
        'chạy outline_view.js --check --strict để kiểm tra'
    );
  }
  return out;
}

function render(project, first, last, blocks) {
  const projectName = path.basename(project);
  const projectParent = path.dirname(project);
  const head =
    `# Gói nhiệm vụ: dịch ngược dàn ý chi tiết Chương ${first}-${last} (nhập truyện)\n\n` +
    `Chỉ bàn giao \`${projectName}/dan-y/dan-y-chuong-${pad3(first)}.md\` đến \`dan-y-chuong-${pad3(last)}.md\`, mỗi chương một file (ghi đè file trùng tên nếu có); ` +
    'không sửa chính văn, dàn ý tập và `thiet-lap/`, không tạo `theo-doi/`. Dùng ý chính tóm tắt dưới đây làm bằng chứng, không đọc trọn file tóm tắt trong kho phân tích; nếu thiếu trường bắt buộc ' +
    `thì chỉ xem lại đúng đoạn liên quan của chương gốc. Các quyết định đã chốt nằm ở \`${projectName}/.story/work/nhat-ky-nhap.md\`; ` +
    'không đọc thêm tài liệu kỹ thuật ngoài gói này. Sau khi giao chỉ báo: danh sách file đã viết, một câu sự kiện chính mỗi chương, ' +
    'và các điểm thiếu bằng chứng đã ghi [Chờ bổ sung] (không có thì ghi "Không có").\n\n' +
    'Các bước kiểm tra nhắc trong gói sẽ do phiên chính chạy sau khi bạn bàn giao; kết quả đo đã đính kèm sẵn ở dưới.';
  const rulesText = fs.readFileSync(RULES, 'utf8').replace(/^\ufeff/, '').trim();
  const parts = [
    head,
    `\n## Các chương trong lô này\n\nĐường dẫn tính từ thư mục gốc dự án (\`${projectParent}\`).\n\n${blocks.join('\n\n')}`,
    `\n## Đơn vị cốt truyện dàn ý tập (phủ lô này)\n\n${rstrip(unitCards(project, first, last).join('\n'))}`,
    `\n---\n\n<!-- Tài liệu: outline-reverse-rules.md -->\n\n${rulesText}`,
  ];
  return `${parts.join('\n')}\n`;
}

function build(project, analysis, first, last) {
  if (!isFile(RULES)) {
    fail(`ERROR: Thiếu file tham chiếu: ${RULES}`);
  }
  const fixed = weight(render(project, first, last, []));
  const blocks = [];
  const lengths = {};
  const missing = [];
  let load = fixed;
  let extraReading = 0;
  for (let chapter = first; chapter <= last; chapter += 1) {
    const { block, actual, extra, absent } = chapterBlock(project, analysis, chapter, first);
    const cost = weight(block) + extra;
    if (blocks.length && load + cost > LOAD_LIMIT) {
      break;
    }
    blocks.push(block);
    lengths[chapter] = actual;
    load += cost;
    extraReading += extra;
    if (absent) missing.push(chapter);
  }
  const end = first + blocks.length - 1;
  const text = render(project, first, end, blocks);
  return {
    text,
    end,
    lengths,
    missing,
    chars: weight(text) + extraReading,
  };
}

const USAGE =
  'Cách dùng: node build_outline_brief.js --project <thư mục sách> --chapters <A-B> [--analysis <thư mục phân tích>]\n' +
  'Mô tả: Đóng gói nhiệm vụ dịch ngược dàn ý chi tiết theo lô từ tóm tắt phân tích và thẻ phân đoạn (xuất ra <thư mục sách>/.story/work/dan-y/).\n';

function parseCliArgs(argv) {
  const args = { project: null, chapters: null, analysis: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '-h' || token === '--help') {
      return { help: true };
    }
    if (token === '--project') {
      if (i + 1 >= argv.length) return { error: '--project cần giá trị đường dẫn' };
      args.project = argv[++i];
    } else if (token.startsWith('--project=')) {
      args.project = token.slice('--project='.length);
    } else if (token === '--chapters') {
      if (i + 1 >= argv.length) return { error: '--chapters cần giá trị A-B' };
      args.chapters = argv[++i];
    } else if (token.startsWith('--chapters=')) {
      args.chapters = token.slice('--chapters='.length);
    } else if (token === '--analysis') {
      if (i + 1 >= argv.length) return { error: '--analysis cần giá trị đường dẫn' };
      args.analysis = argv[++i];
    } else if (token.startsWith('--analysis=')) {
      args.analysis = token.slice('--analysis='.length);
    } else {
      return { error: `Tham số không hợp lệ: ${token}` };
    }
  }
  if (!args.project) return { error: 'Thiếu tham số bắt buộc --project' };
  if (!args.chapters) return { error: 'Thiếu tham số bắt buộc --chapters' };
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  if (args.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (args.error) {
    process.stderr.write(`ERROR: ${args.error}\n`);
    return 2;
  }
  let project;
  let first;
  let final;
  let result;
  try {
    try {
      project = fs.realpathSync(path.resolve(args.project));
    } catch {
      project = path.resolve(args.project);
    }
    let isDir = false;
    try {
      isDir = fs.statSync(project).isDirectory();
    } catch {
      isDir = false;
    }
    if (!isDir) {
      fail(`ERROR: Thư mục sách không tồn tại: ${args.project}`);
    }
    const [f, last] = parseRange(args.chapters);
    first = f;
    final = lastBodyChapter(project);
    if (last > final) {
      fail(`ERROR: Chính văn mới chuyển đến Chương ${final}, phạm vi vượt quá`);
    }
    checkBatchSize(project, first, last, final);
    const analysis = path.resolve(args.analysis || path.join(path.dirname(project), 'kho-phan-tich', path.basename(project)));
    result = build(project, analysis, first, last);
  } catch (err) {
    if (err instanceof OutlineBriefError) {
      process.stderr.write(`${err.message}\n`);
      return 2;
    }
    throw err;
  }
  const end = result.end;
  const outDir = path.join(project, ...WORK_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `dan-y-nhap-chuong-${pad3(first)}-${pad3(end)}.md`);
  fs.writeFileSync(out, result.text, 'utf8');
  const lengthsObj = {};
  for (const [k, v] of Object.entries(result.lengths)) {
    lengthsObj[String(k)] = v;
  }
  process.stdout.write(
    `${JSON.stringify({
      brief: out,
      chapters: `${first}-${end}`,
      next: end < final ? end + 1 : null,
      chars: result.chars,
      limit: LOAD_LIMIT,
      metric: METRIC,
      lengths: lengthsObj,
      missing_summaries: result.missing,
    })}\n`
  );
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { build, parseRange, labelBlocks, flatten, summaryPoints, summaryLines, main };

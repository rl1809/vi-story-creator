#!/usr/bin/env node
'use strict';

/**
 * Trình cắt lát gói thể loại truyện ngắn theo mục (cấu trúc chuẩn 5 phần v5)
 *
 * Cách dùng:
 *   node skills/story-short-write/scripts/slice-genre-pack.js --list [--json]
 *   node skills/story-short-write/scripts/slice-genre-pack.js --stage plan|write --genre <tên gói thể loại> [--json]
 *   node skills/story-short-write/scripts/slice-genre-pack.js --stage plan|write --project <thư mục truyện ngắn> [--json]
 *   node skills/story-short-write/scripts/slice-genre-pack.js --stage plan|write --file <đường dẫn gói> [--json]
 *
 * Quy ước:
 *   - --stage plan  : chỉ xuất tiêu đề/mở đầu + mục 1. Thiết kế tuyến truyện / 2. Thiết kế tình tiết thường gặp / 3. Thiết kế nhân vật (cho lên ý tưởng và dàn ý)
 *   - --stage write : chỉ xuất tiêu đề/mở đầu + mục 4. Kỹ thuật viết chính văn / 5. Đoạn trích mẫu (cho viết bản thảo)
 *   - Nếu gặp gói tùy chỉnh không theo cấu trúc 5 phần v5, mặc định trả toàn văn (sliced: false). Khi bật --no-examples mà không tách được ví dụ sẽ báo lỗi.
 */

const fs = require('fs');
const path = require('path');

const SKILL_ROOT = path.resolve(__dirname, '..');
const GENRE_DIR = path.join(SKILL_ROOT, 'references', 'genre-styles');

const STAGE_SECTIONS = {
  plan: [1, 2, 3],
  write: [4, 5],
  character: [3],
};

function countNws(text) {
  return String(text || '').replace(/\s+/g, '').length;
}

function stripFrontmatter(rawText) {
  return String(rawText || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '');
}

function listGenrePacks(genreDir = GENRE_DIR) {
  if (!fs.existsSync(genreDir)) return [];
  return fs.readdirSync(genreDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map(({ name }) => ({ name: name.slice(0, -3), file: name, path: path.join(genreDir, name) }))
    .sort((a, b) => a.file.localeCompare(b.file, 'vi'));
}

function readProjectSettings(projectDir) {
  for (const parts of [['thiet-lap.md'], ['the-loai-va-dan-y.md']]) {
    const filePath = path.join(projectDir, ...parts);
    if (fs.existsSync(filePath)) return fs.readFileSync(filePath, 'utf8');
  }
  return '';
}

function stripProjectExamples(settings) {
  const lines = [];
  let fence = '';
  let comment = false;
  const normalized = settings.replace(/\r\n/g, '\n');
  const lastCommentEnd = normalized.lastIndexOf('-->');
  let offset = 0;
  for (const original of normalized.split('\n')) {
    const lineStart = offset;
    offset += original.length + 1;
    const fenceMarker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(original);
    if (fence) {
      if (fenceMarker && fenceMarker[1].startsWith(fence) && !fenceMarker[2].trim()) fence = '';
      lines.push('');
      continue;
    }
    if (fenceMarker && !comment) {
      fence = fenceMarker[1];
      lines.push('');
      continue;
    }
    let line = '';
    let cursor = 0;
    while (cursor < original.length) {
      if (comment) {
        const end = original.indexOf('-->', cursor);
        if (end === -1) break;
        cursor = end + 3;
        comment = false;
      } else {
        const start = original.indexOf('<!--', cursor);
        if (start === -1) {
          line += original.slice(cursor);
          break;
        }
        line += original.slice(cursor, start);
        if (lineStart + start > lastCommentEnd) break;
        cursor = start + 4;
        comment = true;
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}

const GENRE_FIELD = /^[ \t]*[-*+]?[ \t]*(?:\*\*)?(?:Tham khảo thể loại|Gói thể loại|Thể loại)(?:\*\*)?[ \t]*[：:]([^\n]*)$/gim;

function cleanGenreValue(raw) {
  return String(raw || '').trim()
    .replace(/^\*\*\s*/, '').replace(/\s*\*\*$/, '')
    .replace(/^\*\*([^*]+)\*\*$/, '$1').trim();
}

function readGenreChoices(settings) {
  return [...stripProjectExamples(settings).matchAll(GENRE_FIELD)].map((m) => cleanGenreValue(m[1]));
}

function readGenreSelection(settings) {
  const choices = readGenreChoices(settings);
  return choices.length === 1 ? choices[0] : '';
}

function findGenrePack(selection, packs = listGenrePacks()) {
  const value = cleanGenreValue(selection).replace(/^`([^`]+)`$/, '$1');
  const pack = packs.find((candidate) => value === candidate.name || value === 'references/genre-styles/' + candidate.file);
  if (!pack) return null;
  return { pack, matched_by: value === pack.name ? 'exact_name' : 'path' };
}

// Phân tích trường "Thể loại:", phân biệt rõ bỏ trống, ghi nhiều gói, hoặc sai tên gói để trả gợi ý dễ sửa.
function resolveGenreSelection(settings, packs = listGenrePacks()) {
  const choices = readGenreChoices(settings);
  const value = choices.length === 1 ? choices[0] : '';
  const found = value ? findGenrePack(value, packs) : null;
  if (found) return { ok: true, value, ...found };
  let problem = 'unknown';
  if (choices.length > 1) problem = 'multiple';
  else if (!value || /^(?:\[?(?:Chờ bổ sung|Cần bổ sung)\]?|\{.*\}|［.*］)$/i.test(value)) problem = 'empty';
  else if (value.split(/[\/、，,；;+＋]|\s+hoặc\s+/i).filter((part) => findGenrePack(part.trim(), packs)).length > 1) problem = 'multiple';
  return { ok: false, value, problem, message: genreProblemMessage(problem, value, choices.length) };
}

function genreProblemMessage(problem, value, count) {
  if (problem === 'empty') {
    return value ? `Mục "Thể loại:" vẫn đang ghi ${value}, chưa chọn gói chính thức.` : 'Thiết lập chưa điền "Thể loại:", hoặc mục này đang để trống.';
  }
  if (problem === 'multiple') {
    return count > 1
      ? `Thiết lập đang có ${count} dòng "Thể loại:", chỉ được giữ một dòng.`
      : `"Thể loại: ${value}" đang liệt kê nhiều gói, chỉ được chọn một gói.`;
  }
  return `"${value}" không phải tên gói thể loại hiện có.`;
}

/**
 * Cắt gói thể loại theo số thứ tự tiêu đề cấp 2 chuẩn v5 (bỏ qua ## trong code block).
 * Nếu không có chuẩn `## 1. Thiết kế tuyến truyện`, tự động trả toàn văn với sliced: false.
 */
function sliceGenrePack(rawText, wantedNums, options = {}) {
  const { keepHeader = true } = options;
  const body = stripFrontmatter(rawText);
  const fullNws = countNws(body);
  const lines = body.split(/\r?\n/);

  let inFence = false;
  const headings = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (/^\s*```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^##\s+(\d+)\.\s+(.+?)\s*$/.exec(lines[i]);
    if (m) {
      headings.push({ line: i, num: Number(m[1]), title: m[2] });
    }
  }

  const isV5 = headings.some((h) => h.num === 1 && /Thiết kế tuyến truyện/i.test(h.title));
  if (
    options.noExamples &&
    (!isV5 ||
      headings.map((h) => h.num).join(',') !== '1,2,3,4,5' ||
      !/Kỹ thuật viết chính văn/i.test(headings[3].title) ||
      !/Đoạn trích mẫu/i.test(headings[4].title))
  ) {
    return null;
  }
  if (!isV5) {
    const trimmed = body.trim();
    return {
      sliced: false,
      sections: [],
      full_nws: fullNws,
      slice_nws: countNws(trimmed),
      saved_pct: 0,
      content: trimmed,
    };
  }

  const wantSet = new Set(wantedNums);
  const chunks = [];
  if (keepHeader && headings[0].line > 0) {
    const header = lines.slice(0, headings[0].line).join('\n').trim();
    if (header) chunks.push(header);
  }

  const keptSections = [];
  for (let idx = 0; idx < headings.length; idx += 1) {
    const cur = headings[idx];
    if (!wantSet.has(cur.num)) continue;
    const end = idx + 1 < headings.length ? headings[idx + 1].line : lines.length;
    const secText = lines.slice(cur.line, end).join('\n').trim();
    if (secText) {
      chunks.push(secText);
      keptSections.push(`${cur.num}. ${cur.title}`);
    }
  }

  const content = chunks.join('\n\n').trim();
  const sliceNws = countNws(content);
  const savedPct = fullNws > 0 ? Number((((fullNws - sliceNws) / fullNws) * 100).toFixed(1)) : 0;

  return {
    sliced: true,
    sections: keptSections,
    full_nws: fullNws,
    slice_nws: sliceNws,
    saved_pct: savedPct,
    content,
  };
}

function parseArgs(argv) {
  const opts = { stage: '', genre: '', project: '', file: '', json: false, noExamples: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stage' && argv[i + 1]) opts.stage = argv[++i];
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg === '--genre' && argv[i + 1]) opts.genre = argv[++i];
    else if (arg.startsWith('--genre=')) opts.genre = arg.slice('--genre='.length);
    else if (arg === '--project' && argv[i + 1]) opts.project = argv[++i];
    else if (arg.startsWith('--project=')) opts.project = arg.slice('--project='.length);
    else if (arg === '--file' && argv[i + 1]) opts.file = argv[++i];
    else if (arg.startsWith('--file=')) opts.file = arg.slice('--file='.length);
    else if (arg === '--list') opts.list = true;
    else if (arg === '--no-examples') opts.noExamples = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.list && !opts.help) {
    const packs = listGenrePacks().map(({ name }) => name);
    console.log(opts.json ? JSON.stringify({ packs }) : packs.join('\n'));
    return;
  }
  if (opts.help || !STAGE_SECTIONS[opts.stage]) {
    const usage =
      'Cách dùng: node slice-genre-pack.js --list [--json] hoặc --stage plan|write|character (--genre <tên gói> | --project <thư mục truyện ngắn> | --file <đường dẫn>) [--no-examples] [--json]';
    if (opts.help) {
      console.log(usage);
      process.exit(0);
    }
    console.error(`Lỗi tham số: cần --stage plan / write / character.\n${usage}`);
    process.exit(2);
  }

  let packPath = '';
  let packName = '';
  let matchedBy = 'file';
  let resolvedGenre = opts.genre;

  if (opts.file) {
    packPath = path.resolve(opts.file);
    if (!fs.existsSync(packPath)) {
      console.error(`Không tìm thấy file gói thể loại: ${packPath}`);
      process.exit(2);
    }
    packName = path.basename(packPath, '.md');
  } else {
    let resolved = null;
    let problem = '';
    if (!resolvedGenre && opts.project) {
      const selection = resolveGenreSelection(readProjectSettings(path.resolve(opts.project)));
      resolvedGenre = selection.value;
      if (selection.ok) resolved = selection;
      else problem = selection.message;
    } else {
      resolved = findGenrePack(resolvedGenre);
      if (!resolved) {
        problem = cleanGenreValue(resolvedGenre)
          ? genreProblemMessage('unknown', cleanGenreValue(resolvedGenre), 1)
          : 'Chưa cung cấp tên gói thể loại.';
      }
    }
    if (!resolved) {
      console.error(`Cần chọn lại thể loại: ${problem} Hãy dùng --list để xem tên gói chính thức và chỉ chọn một gói; nếu không khớp nhánh riêng thì chọn "truyen-ngan-tong-hop".`);
      process.exit(2);
    }
    packPath = resolved.pack.path;
    packName = resolved.pack.name;
    matchedBy = resolved.matched_by;
  }

  const rawText = fs.readFileSync(packPath, 'utf8');
  const wantedNums = opts.stage === 'write' && opts.noExamples ? [4] : STAGE_SECTIONS[opts.stage];
  const sliced = sliceGenrePack(rawText, wantedNums, { noExamples: opts.noExamples });
  if (!sliced) {
    console.error('Gói thể loại không theo chuẩn 5 phần nên không thể tách riêng đoạn trích mẫu; hãy đọc riêng mục Kỹ thuật viết chính văn.');
    process.exit(2);
  }

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          stage: opts.stage,
          genre_input: resolvedGenre || null,
          pack: packName,
          path: packPath,
          matched_by: matchedBy,
          no_examples: Boolean(opts.noExamples),
          ...sliced,
        },
        null,
        2
      )
    );
    return;
  }

  const label =
    opts.stage === 'plan'
      ? 'Mục 1–3: Tuyến truyện / Tình tiết thường gặp / Thiết kế nhân vật'
      : opts.stage === 'character'
        ? 'Mục 3: Thiết kế nhân vật'
        : opts.noExamples
          ? 'Mục 4: Kỹ thuật viết chính văn (đã bỏ đoạn trích mẫu)'
          : 'Mục 4–5: Kỹ thuật viết chính văn / Đoạn trích mẫu';
  const header = sliced.sliced
    ? `<!-- genre-pack: ${packName}.md (${label}; ${sliced.slice_nws}/${sliced.full_nws} NWS, -${sliced.saved_pct}%) -->`
    : `<!-- genre-pack: ${packName}.md (không theo chuẩn v5: toàn văn) -->`;
  console.log(`${header}\n${sliced.content}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  listGenrePacks,
  readProjectSettings,
  stripProjectExamples,
  readGenreSelection,
  resolveGenreSelection,
  findGenrePack,
  sliceGenrePack,
  STAGE_SECTIONS,
};

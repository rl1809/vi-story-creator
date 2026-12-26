#!/usr/bin/env node
'use strict';
/**
 * build_writer_prompt.js — Lắp ráp có xác định khung spawn prompt cho narrative-writer.
 *
 * Cách dùng:
 *   node build_writer_prompt.js --project <thu-muc-truyen> --chapter N [--out [<file>]]
 * `--out` không truyền đường dẫn sẽ lưu vào `<thu-muc-truyen>/.story/work/chuong-NNN/writer_prompt.md`.
 * stdout chia 2 vùng: phía trên dòng `===` là nội dung prompt, phía dưới là báo cáo kiểm tra (không đưa vào prompt).
 * Mã thoát: 0 = đã xuất khung prompt; 2 = thiếu hoặc sai đầu vào bắt buộc.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  CHAPTER_UNIT_FIELDS,
  UNIT_FIELD_NAMES: UNIT_CARD_FIELDS,
  chapterUnitInVolume,
  isUnitCard,
  parse: parseVolume,
} = require('./outline_view.js');
const { WordcountError, resolveBookDir } = require('./wordcount_core.js');
const {
  WORK_ROOT,
  isFile,
  isDir,
  exists,
  realOrResolve,
  pad3,
  chapterWorkDir,
  readText,
  readBenchmarkStructure,
  stripHtmlComments,
  readProfile,
  profileChoice,
  profileValues,
  usesRelaxedParagraphs,
  escapeRegExp,
  parseMarkdownTables,
  extractMarkdownSection,
  trimCap,
  cleanBulletLines,
  scoreOverlap,
} = require('./long_write_utils.js');

const OUTLINE_MUST = {
  'Cảm xúc mục tiêu': ['Cảm xúc mục tiêu', 'Chương này muốn độc giả cảm thấy gì'],
  'Mục tiêu chính / Lựa chọn then chốt': ['Mục tiêu chính / Lựa chọn then chốt', 'Mục tiêu nhân vật chính / Lựa chọn then chốt'],
};
const PLACEHOLDER_RE = /^[{｛].*[}｝]$|^\[?(?:Cần bổ sung|Chưa điền|Đang cập nhật)\]?$|^(?:Không|Chưa chốt|todo|TODO|…+|\.{3,})$/i;
const UNIT_FIELD_NAMES = [...CHAPTER_UNIT_FIELDS, 'Thuộc phân đoạn', 'Mã phân đoạn'];
const ENGINE_FIELD_NAMES = UNIT_CARD_FIELDS['unit_emotion_engine'];
const TEMPO_FIELD_NAMES = [...UNIT_CARD_FIELDS['unit_tempo'], 'Nhịp phân đoạn'];
const TAIL_CHARS = 450;
const TIMELINE_ANCHOR_MAX_EVENTS = 5;
const TIMELINE_ANCHOR_MAX_CHARS = 220;
const TIMELINE_ANCHOR_MIN_FACT_CHARS = 10;
const STATE_SECTIONS = [
  'Vị trí hiện tại',
  'Ràng buộc dài hạn',
  'Trạng thái nhân vật cốt lõi',
  'Phục bút đang mở',
  'Tóm tắt ba chương gần nhất',
  'Cam kết chương kế',
  'Rủi ro liền mạch',
];
const SLOT_MARK = '[Phiên chính điền]';
const AUTHOR_DECIDED_CHARS = 750;
const MEMORY_KINDS = ['prose_style', 'story_design'];
const IMPORTANCE_RANK = { low: 1, medium: 2, high: 3 };
const MISSED_SHOWN = 8;
const LONG_WRITE_WORKFLOWS = new Set([
  'truyện dài', 'viết truyện dài', 'tiểu thuyết dài', 'truyen-dai', 'story-long-write',
]);
const WORKSPACE_MARKERS = ['.active-book', 'truyen-dai', 'truyen-ngan', 'kho-phan-tich'];
const GENRE_CARD_DIR = path.resolve(__dirname, '..', 'references', 'genre-styles');

function substantive(text) {
  if (!text) return false;
  let body = text.replace(/^#{1,6}[^\n]*/gm, '');
  body = body.replace(/Cần bổ sung|Chưa điền|Chưa chốt|Chưa có|Đang cập nhật|TODO|TBD/gi, '');
  return Boolean(body.replace(/[\s_#*\[\]【】{}。，；,.;:：-]/g, ''));
}

function hasCustomStyle(text) {
  return substantive(stripHtmlComments(text));
}

function findChapterFile(directory, chapter, prefix) {
  if (!isDir(directory)) return null;
  const pattern = new RegExp(`^${escapeRegExp(prefix)}0*${chapter}(?:[-_ .]|\\.md$)`, 'i');
  for (const name of fs.readdirSync(directory).sort()) {
    const full = path.join(directory, name);
    if (isFile(full) && name.endsWith('.md') && pattern.test(name) && !name.includes('_ban-goc_') && !name.includes('_nguyen-ban_')) {
      return full;
    }
  }
  return null;
}

const RANGE_OUTLINE_RE = /^dan-y-chuong-0*(\d+)[-–—~～]0*(\d+)(?:[-_].*)?\.md$/i;

function extractChapterSlice(text, chapter) {
  const lines = text.split(/\r?\n/);
  const targetRe = new RegExp(`^#{2,3}\\s*Chương\\s*0*${chapter}(?:[:：\\s]|$)`, 'i');
  const anyChapterRe = /^#{2,3}\s*Chương\s*\d+(?:[:：\s]|$)/i;
  const start = lines.findIndex((line) => targetRe.test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (anyChapterRe.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

function findOutlineFile(outlineDir, chapter) {
  const direct = findChapterFile(outlineDir, chapter, 'dan-y-chuong-');
  if (direct && !RANGE_OUTLINE_RE.test(path.basename(direct))) {
    return { file: direct, fromRangeFile: false };
  }
  if (!isDir(outlineDir)) return null;
  for (const name of fs.readdirSync(outlineDir).sort()) {
    const full = path.join(outlineDir, name);
    if (!isFile(full) || name.includes('_ban-goc_') || name.includes('_nguyen-ban_')) continue;
    const match = RANGE_OUTLINE_RE.exec(name);
    if (!match) continue;
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (Number.isInteger(start) && Number.isInteger(end) && start <= chapter && chapter <= end) {
      return { file: full, fromRangeFile: true };
    }
  }
  return null;
}

function extractField(outlineText, field) {
  const lines = outlineText.split(/\r?\n/);
  const pattern = new RegExp(`^([ \\t]*)[-*+]\\s+\\*{0,2}${escapeRegExp(field)}\\*{0,2}[ \\t]*[:：][ \\t]*(.*)$`, 'i');
  for (let index = 0; index < lines.length; index += 1) {
    const match = pattern.exec(lines[index]);
    if (!match) continue;
    const values = [match[2]];
    for (const following of lines.slice(index + 1)) {
      const bullet = /^([ \t]*)[-*+]\s/.exec(following);
      if (/^#{1,6}\s/.test(following) || (bullet && bullet[1].length <= match[1].length)) {
        break;
      }
      values.push(following);
    }
    return values.join('\n').trim();
  }
  return null;
}

function extractAny(text, names) {
  for (const name of names) {
    const value = extractField(text, name);
    if (value !== null) return value;
  }
  return null;
}

function outlineGaps(outlineText) {
  const missing = [];
  for (const [name, labels] of Object.entries(OUTLINE_MUST)) {
    const raw = (extractAny(outlineText, labels) || '').replace(/\*\*/g, '');
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned || PLACEHOLDER_RE.test(cleaned)) {
      missing.push(name);
    }
  }
  return missing;
}

function unitIdFrom(field) {
  const match =
    /[A-Za-z]+\d+(?:-\d+)+/.exec(field) ||
    /^([A-Za-z0-9-]+)/.exec(field) ||
    /(Phân đoạn\s+\d+|Đoạn\s+\d+)/i.exec(field);
  return match ? match[1] || match[0] : null;
}

function ownNames(project) {
  const names = new Set([path.basename(project)]);
  const text = readProfile(project);
  const match = /^[ \t]*[-*+]?[ \t]*\**Tên truyện\**[ \t]*[:：][ \t]*(.+)$/im.exec(text);
  if (match && !match[1].includes('{')) {
    const cleaned = match[1].replace(/[（(][^）)]*[）)]/g, '').trim().replace(/^[《"]|[》"]$/g, '');
    if (cleaned) names.add(cleaned);
  }
  return new Set([...names].filter(Boolean));
}

function benchmarkRegistry(project) {
  const text = readProfile(project);
  const values = [];
  for (const label of ['Truyện mẫu chính', 'Truyện đối chiếu chính', 'Đối chiếu']) {
    const re = new RegExp(`^[ \\t>]*(?:[-*+][ \\t]*)?\\**${escapeRegExp(label)}\\**[ \\t]*[:：][ \\t]*(.*)$`, 'gim');
    let m;
    while ((m = re.exec(text)) !== null) {
      const v = m[1].trim();
      if (v && !v.startsWith('{') && !v.startsWith('｛')) {
        values.push(v);
      }
    }
  }
  if (values.some((v) => /^(?:Không|Chưa có|Không dùng)/i.test(v))) {
    return 'none';
  }
  const secMatch = /^##[ \t]*Đăng ký tham chiếu[^\n]*\n([\s\S]*?)(?=^##[ \t]|$(?![\r\n]))/im.exec(text);
  const rows = [];
  if (secMatch) {
    for (const line of secMatch[1].split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('|')) continue;
      const cells = trimmed.replace(/^\|+|\|+$/g, '').split('|').map((c) => c.trim());
      if (
        cells.length &&
        cells[0] &&
        !/^tên truyện$/i.test(cells[0]) &&
        !/^[-:\s]+$/.test(cells[0]) &&
        !cells[0].startsWith('{')
      ) {
        rows.push(cells[0]);
      }
    }
  }
  return values.length || rows.length ? 'registered' : 'missing';
}

function extractTitle(outlineText, chapter) {
  const match = new RegExp(`^#{1,4}\\s*Chương\\s*0*${chapter}\\s*[:：]\\s*(.+?)\\s*$`, 'im').exec(outlineText);
  return match ? match[1].trim() : null;
}

function extractUnitBlock(volumeText, unitId) {
  const { lines, sections } = parseVolume(volumeText);
  for (const sec of sections) {
    if (sec.unit !== unitId || !isUnitCard(sec) || sec.status === 'Đã bỏ') continue;
    const nextSame = sections.find((o) => o.start > sec.start && o.level <= sec.level);
    const end = nextSame ? nextSame.start : lines.length;
    return lines.slice(sec.start, end).join('\n').trim();
  }
  return null;
}

function extractStateSections(stateText) {
  const found = {};
  for (const sec of STATE_SECTIONS) {
    const re = new RegExp(`^##\\s*${escapeRegExp(sec)}\\s*$([\\s\\S]*?)(?=^##\\s|$(?![\\r\\n]))`, 'm');
    const match = re.exec(stateText);
    if (match && match[1].trim()) {
      found[sec] = match[1].trim();
    }
  }
  return found;
}

function truncateChars(text, maxChars) {
  const chars = Array.from(String(text || '').trim().replace(/\s+/g, ' '));
  if (chars.length <= maxChars) return chars.join('');
  return maxChars > 1 ? `${chars.slice(0, maxChars - 1).join('')}…` : chars.slice(0, maxChars).join('');
}

function recentTimelineAnchors(project) {
  const stateFile = path.join(project, 'theo-doi', '_tracking-state.json');
  if (!isFile(stateFile)) return null;
  const raw = readText(stateFile);
  if (!raw) return { error: 'theo-doi/_tracking-state.json rỗng hoặc không đọc được, hãy sửa hoặc chạy lại /story-import trước khi viết tiếp' };
  let state;
  try {
    state = JSON.parse(raw);
  } catch (err) {
    return { error: `theo-doi/_tracking-state.json lỗi cú pháp JSON (${err.message}), hãy sửa hoặc chạy lại /story-import trước khi viết tiếp` };
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { error: 'theo-doi/_tracking-state.json không phải JSON object hợp lệ, hãy sửa hoặc chạy lại /story-import' };
  }
  let events = [];
  if (state.timeline && typeof state.timeline === 'object' && !Array.isArray(state.timeline)) {
    events = Object.values(state.timeline);
  } else if (Array.isArray(state.timeline_events)) {
    events = state.timeline_events;
  }
  const valid = events
    .filter((ev) => ev && typeof ev === 'object' && typeof ev.story_time === 'string' && ev.story_time.trim())
    .map((ev) => {
      const ch = Number.isInteger(ev.reveal_chapter) && ev.reveal_chapter >= 1
        ? ev.reveal_chapter
        : Number.isInteger(ev.first_recorded_chapter) && ev.first_recorded_chapter >= 1
          ? ev.first_recorded_chapter
          : Number.isInteger(ev.updated_chapter)
            ? ev.updated_chapter
            : 0;
      const id = typeof ev.id === 'string' ? ev.id.trim() : '';
      const storyTime = ev.story_time.trim().replace(/\s+/g, ' ');
      const unrevealed = ev.reveal_status === 'Chưa tiết lộ';
      const rawFact = unrevealed
        ? (typeof ev.reader_knowledge === 'string' ? ev.reader_knowledge : '')
        : (typeof ev.objective_fact === 'string' && ev.objective_fact.trim()
            ? ev.objective_fact
            : (typeof ev.reader_knowledge === 'string' ? ev.reader_knowledge : ''));
      return { id, ch, unrevealed, storyTime, fact: rawFact.trim().replace(/\s+/g, ' ') };
    })
    .sort((a, b) => (a.ch !== b.ch ? a.ch - b.ch : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!valid.length) return null;

  const recent = valid.slice(-TIMELINE_ANCHOR_MAX_EVENTS);
  const posTime =
    state.context &&
    state.context.position &&
    typeof state.context.position.story_time === 'string'
      ? state.context.position.story_time.trim().replace(/\s+/g, ' ')
      : '';
  const lastCh = Number.isInteger(state.last_committed_chapter) ? state.last_committed_chapter : 0;
  const headerPrefix = posTime
    ? `Hiện tại (${lastCh > 0 ? `cuối Chương ${lastCh}` : 'mở đầu'}): ${truncateChars(posTime, 30)}`
    : '';

  const picked = [];
  let used = Array.from(headerPrefix).length;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const ev = recent[i];
    const chLabel = ev.unrevealed ? 'chưa lộ · ' : ev.ch > 0 ? `lộ Ch.${ev.ch} · ` : '';
    const baseTag = `${ev.id ? `${ev.id}` : ''}(${chLabel}${truncateChars(ev.storyTime, 24)})`;
    const sepLen = picked.length > 0 ? 2 : 0;
    const baseLen = Array.from(baseTag).length;
    if (ev.fact) {
      const fullFact = truncateChars(ev.fact, 28);
      const withFact = `${baseTag} ${fullFact}`;
      const withFactLen = Array.from(withFact).length;
      const availForFact = TIMELINE_ANCHOR_MAX_CHARS - used - sepLen - baseLen - 1;
      if (used + sepLen + withFactLen <= TIMELINE_ANCHOR_MAX_CHARS) {
        picked.push(withFact);
        used += sepLen + withFactLen;
      } else if (availForFact >= TIMELINE_ANCHOR_MIN_FACT_CHARS) {
        const fitted = `${baseTag} ${truncateChars(ev.fact, availForFact)}`;
        picked.push(fitted);
        used += sepLen + Array.from(fitted).length;
      } else if (picked.length === 0) {
        const budget = Math.max(12, TIMELINE_ANCHOR_MAX_CHARS - used - sepLen);
        picked.push(truncateChars(withFact, budget));
        used = TIMELINE_ANCHOR_MAX_CHARS;
        break;
      } else {
        break;
      }
    } else if (used + sepLen + baseLen <= TIMELINE_ANCHOR_MAX_CHARS) {
      picked.push(baseTag);
      used += sepLen + baseLen;
    } else if (picked.length === 0) {
      const budget = Math.max(12, TIMELINE_ANCHOR_MAX_CHARS - used - sepLen);
      picked.push(truncateChars(baseTag, budget));
      used = TIMELINE_ANCHOR_MAX_CHARS;
      break;
    } else {
      break;
    }
  }
  picked.reverse();
  const body = headerPrefix ? `${headerPrefix}\n${picked.join('; ')}` : picked.join('; ');
  return { text: body, count: picked.length };
}

function previousChapterTail(project, chapter) {
  const prev = findChapterFile(path.join(project, 'chuong'), chapter - 1, 'chuong-');
  const text = prev ? readText(prev) : null;
  if (!text) return { prev, tail: null };
  const nonEmpty = text.replace(/\s+$/, '').split(/\r?\n/).filter((ln) => ln.trim());
  const picked = [];
  let total = 0;
  for (let i = nonEmpty.length - 1; i >= 0; i -= 1) {
    picked.push(nonEmpty[i]);
    total += Array.from(nonEmpty[i]).length;
    if (total >= TAIL_CHARS) break;
  }
  return { prev, tail: picked.reverse().join('\n') };
}

function scopedMemoryValues(workspace) {
  const values = { genre: new Set(), workflow: new Set() };
  const state = readText(path.join(workspace, '.story', 'tri-nho-tac-gia', '_author-memory-state.json'));
  let items = [];
  try {
    const parsed = state ? JSON.parse(state) : {};
    if (parsed && typeof parsed === 'object' && parsed.items && typeof parsed.items === 'object') {
      items = Object.values(parsed.items);
    }
  } catch {
    return values;
  }
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const scope = item.scope && typeof item.scope === 'object' ? item.scope : {};
    if (
      item.status === 'active' &&
      MEMORY_KINDS.includes(item.kind) &&
      Object.prototype.hasOwnProperty.call(values, scope.level) &&
      scope.value
    ) {
      values[scope.level].add(scope.value);
    }
  }
  return values;
}

function memoryStateKind(directory) {
  const text = readText(path.join(directory, '.story', 'tri-nho-tac-gia', '_author-memory-state.json'));
  if (!text) return null;
  let document;
  try {
    document = JSON.parse(text);
  } catch {
    return null;
  }
  if (!document || typeof document !== 'object' || Array.isArray(document)) return null;
  return typeof document.book === 'string' && document.book.trim() ? 'book' : 'project';
}

function ancestors(dirPath) {
  const list = [];
  let prev = dirPath;
  let cur = path.dirname(dirPath);
  while (cur !== prev) {
    list.push(cur);
    prev = cur;
    cur = path.dirname(cur);
  }
  return list;
}

function findWorkspace(project) {
  const resolved = realOrResolve(project);
  const chain = [resolved, ...ancestors(resolved)];
  const deployed = chain.find((d) => isFile(path.join(d, '.story-deployed')));
  if (deployed) return { workspace: deployed, recognised: true };
  const parent = path.dirname(resolved);
  if (parent !== resolved && ['truyen-dai', 'truyen-ngan'].includes(path.basename(parent))) {
    return { workspace: path.dirname(parent), recognised: true };
  }
  if (memoryStateKind(resolved) === 'project' || isDir(path.join(resolved, '.story', 'tri-nho-tac-gia', 'cap-truyen'))) {
    return { workspace: resolved, recognised: true };
  }
  let home = null;
  try {
    home = realOrResolve(os.homedir());
  } catch {
    home = null;
  }
  for (const ancestor of ancestors(resolved)) {
    if (home && ancestor === home) break;
    if (
      WORKSPACE_MARKERS.some((marker) => exists(path.join(ancestor, marker))) ||
      memoryStateKind(ancestor) === 'project'
    ) {
      return { workspace: ancestor, recognised: true };
    }
  }
  return { workspace: resolved, recognised: false };
}

function selectedGenreCards(project) {
  const text = readProfile(project);
  const primary = profileChoice(text, 'Gói thể loại tham chiếu');
  const secondary = profileChoice(text, 'Gói thể loại phụ');
  if (!primary || !isDir(GENRE_CARD_DIR)) return [];
  const available = new Set(fs.readdirSync(GENRE_CARD_DIR));
  const cards = [];
  for (const name of new Set([primary, secondary])) {
    if (!name || !available.has(name + '.md')) break;
    const file = path.join(GENRE_CARD_DIR, name + '.md');
    if (!isFile(file)) break;
    const meta = (readText(file) || '').split('---')[1] || '';
    cards.push([file, /^confidence:[ \t]*(\w+)/m.exec(meta)?.[1] || 'low']);
  }
  return cards;
}

function genreCardWarning(project) {
  if (selectedGenreCards(project).length) return null;
  const text = readProfile(project);
  const values = profileValues(text, 'Gói thể loại tham chiếu');
  const primary = profileChoice(text, 'Gói thể loại tham chiếu');
  const where = 'thiet-lap/dinh-vi-the-loai.md';
  const how = `Tên gói hợp lệ là tên file trong ${GENRE_CARD_DIR} (bỏ đuôi .md), chỉ điền một tên`;
  let problem;
  if (values.length > 1) problem = `${where} ghi ${values.length} dòng "Gói thể loại tham chiếu"`;
  else if (!primary || PLACEHOLDER_RE.test(primary)) problem = `${where} chưa điền "Gói thể loại tham chiếu"`;
  else problem = `"Gói thể loại tham chiếu: ${primary}" trong ${where} không khớp gói thể loại truyện dài nào`;
  return `Cảnh báo: gói nhiệm vụ chương này chưa nạp gói thể loại — ${problem}. ${how}, sửa xong hãy dựng lại gói nhiệm vụ.`;
}

function isPrimaryBenchmarkCrossGenre(project, primaryBench) {
  const isolated = { cross: true, reason: 'Chưa đăng ký duy nhất truyện mẫu chính là "Cùng thể loại", chỉ mượn cấu trúc' };
  if (!project || !primaryBench?.dir || benchmarkRegistry(project) === 'none') return isolated;
  const selected = findPrimaryBenchmarkDir(project);
  if (!selected || realOrResolve(selected.dir) !== realOrResolve(primaryBench.dir)) return isolated;
  const section = extractMarkdownSection(readProfile(project), /^Đăng ký tham chiếu/i);
  const decisions = [];
  let listed = 0;
  for (const { header, rows } of parseMarkdownTables(section)) {
    const title = header.findIndex((h) => /^tên truyện$/i.test(h));
    const strength = header.findIndex((h) => /^(?:mức độ tham chiếu|cường độ|mức độ)$/i.test(h));
    const style = header.findIndex((h) => /^mượn văn phong$/i.test(h));
    if (title < 0) continue;
    if (new Set(header).size !== header.length) return isolated;
    for (const row of rows) {
      const sameBook = row[title]?.replace(/^[《"](.*)[》"]$/, '$1') === selected.name;
      if (sameBook) listed++;
      if (/^(?:Chính|Truyện mẫu chính|Cao)$/i.test(row[strength] || '')) {
        decisions.push(sameBook && row.length === header.length && /^Cùng thể loại$/i.test((row[style] || '').trim()));
      }
    }
  }
  return listed === 1 && decisions.length === 1 && decisions[0] ? { cross: false, reason: '' } : isolated;
}

function benchmarkSearchRoots(project) {
  const { workspace } = findWorkspace(project);
  const roots = [
    path.join(project, 'doi-chieu'),
    path.join(project, 'kho-phan-tich'),
    path.join(path.dirname(project), 'kho-phan-tich'),
  ];
  const workspaceLibrary = path.join(workspace, 'kho-phan-tich');
  if (!roots.includes(workspaceLibrary)) {
    roots.push(workspaceLibrary);
  }
  return roots;
}

function benchmarkNameCandidates(raw) {
  const full = String(raw || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim()
    .replace(/^[《"]|[》"]$/g, '')
    .trim();
  const candidates = [];
  if (full) candidates.push(full);
  const splitFirst = full
    .split(/[、,，/｜|]/)[0]
    .trim()
    .replace(/^[《"]|[》"]$/g, '')
    .trim();
  if (splitFirst && splitFirst !== full) candidates.push(splitFirst);
  return candidates;
}

function rawPrimaryBenchmarkValues(project) {
  const text = readProfile(project);
  const explicit = /^[ \t>]*(?:[-*+][ \t]*)?\**(?:Truyện mẫu chính|Truyện đối chiếu chính)\**[ \t]*[:：][ \t]*(.*)$/im.exec(text);
  if (explicit) {
    const v = explicit[1].trim();
    if (/^(?:Không|Chưa có|Không dùng)/i.test(v)) {
      return [];
    }
    if (v && !v.startsWith('{') && !v.startsWith('｛')) {
      return [v];
    }
  }
  const values = [];
  const secMatch = /^##[ \t]*Đăng ký tham chiếu[^\n]*\n([\s\S]*?)(?=^##[ \t]|$(?![\r\n]))/im.exec(text);
  if (secMatch) {
    let strengthCol = -1;
    let sawHeader = false;
    for (const line of secMatch[1].split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('|')) continue;
      const cells = trimmed.replace(/^\|+|\|+$/g, '').split('|').map((c) => c.trim());
      if (!cells.length || !cells[0] || /^[-:\s]+$/.test(cells[0])) continue;
      if (!sawHeader && (/^tên truyện$/i.test(cells[0]) || cells.some((c) => /cường độ|mức độ/i.test(c)))) {
        sawHeader = true;
        strengthCol = cells.findIndex((c) => /cường độ|mức độ/i.test(c));
        continue;
      }
      if (/^tên truyện$/i.test(cells[0]) || cells[0].startsWith('{')) continue;
      if (strengthCol >= 0) {
        const strength = cells[strengthCol] || '';
        if (!/^(?:Chính|Cao)/i.test(strength)) continue;
      } else if (cells.length >= 3) {
        const fallbackStrength = cells[2] || '';
        if (/^(?:Phụ|Tham khảo)/i.test(fallbackStrength)) continue;
      }
      values.push(cells[0]);
    }
  }
  return values;
}

function findPrimaryBenchmarkName(project) {
  const mine = ownNames(project);
  const roots = benchmarkSearchRoots(project);
  let fallbackName = null;
  for (const raw of rawPrimaryBenchmarkValues(project)) {
    const candidates = benchmarkNameCandidates(raw).filter((name) => name && !mine.has(name));
    if (!candidates.length) continue;
    for (const name of candidates) {
      if (roots.some((root) => isDir(path.join(root, name)))) {
        return name;
      }
    }
    if (!fallbackName) fallbackName = candidates[0];
  }
  return fallbackName;
}

function findPrimaryBenchmarkDir(project) {
  const mine = ownNames(project);
  const roots = benchmarkSearchRoots(project);
  for (const raw of rawPrimaryBenchmarkValues(project)) {
    const candidates = benchmarkNameCandidates(raw).filter((name) => name && !mine.has(name));
    for (const name of candidates) {
      for (const root of roots) {
        const dir = path.join(root, name);
        if (isDir(dir)) {
          const styleFile = path.join(dir, 'van-phong.md');
          return { dir, name, file: isFile(styleFile) ? styleFile : null };
        }
      }
    }
  }
  return null;
}

function findBenchmarkStyleFile(project) {
  const hit = findPrimaryBenchmarkDir(project);
  return hit && hit.file ? { file: hit.file, name: hit.name, dir: hit.dir } : null;
}

function findSecondaryBenchmarkDirs(project, maxCount = 2) {
  const mine = ownNames(project);
  const primary = findPrimaryBenchmarkDir(project);
  const primaryName = primary ? primary.name : findPrimaryBenchmarkName(project);
  const roots = benchmarkSearchRoots(project);
  const text = readProfile(project);
  const secMatch = /^##[ \t]*Đăng ký tham chiếu[^\n]*\n([\s\S]*?)(?=^##[ \t]|$(?![\r\n]))/im.exec(text);
  if (!secMatch) return [];
  const entries = [];
  let strengthCol = -1;
  let usageCol = -1;
  let sawHeader = false;
  for (const line of secMatch[1].split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    const cells = trimmed.replace(/^\|+|\|+$/g, '').split('|').map((c) => c.trim());
    if (!cells.length || !cells[0] || /^[-:\s]+$/.test(cells[0])) continue;
    if (!sawHeader && (/^tên truyện$/i.test(cells[0]) || cells.some((c) => /cường độ|mức độ/i.test(c)))) {
      sawHeader = true;
      strengthCol = cells.findIndex((c) => /cường độ|mức độ/i.test(c));
      usageCol = cells.findIndex((c) => /công dụng|mục đích/i.test(c));
      continue;
    }
    if (/^tên truyện$/i.test(cells[0]) || cells[0].startsWith('{')) continue;
    const strength = strengthCol >= 0 ? (cells[strengthCol] || '') : (cells[2] || '');
    if (!/^(?:Phụ|Tham khảo)/i.test(strength)) continue;
    const rank = /^Phụ/i.test(strength) ? 0 : 1;
    const usage = usageCol >= 0 ? (cells[usageCol] || '') : (cells[3] || '');
    entries.push({ raw: cells[0], strength, usage, rank });
  }
  entries.sort((a, b) => a.rank - b.rank);
  const found = [];
  const seen = new Set();
  for (const item of entries) {
    if (found.length >= maxCount) break;
    const candidates = benchmarkNameCandidates(item.raw).filter(
      (name) => name && !mine.has(name) && name !== primaryName && !seen.has(name)
    );
    for (const name of candidates) {
      let matchedDir = null;
      for (const root of roots) {
        const dir = path.join(root, name);
        if (isDir(dir)) {
          matchedDir = dir;
          break;
        }
      }
      if (matchedDir) {
        seen.add(name);
        // Truyện mẫu phụ tuyệt đối không lộ đường dẫn văn phong
        found.push({ dir: matchedDir, name, strength: item.strength, usage: item.usage });
        break;
      }
    }
  }
  return found;
}

function extractBenchmarkStyleMetrics(styleText) {
  if (!styleText) return null;
  const sec = extractMarkdownSection(styleText, /^(?:Chỉ số định lượng văn phong|Chỉ số nhịp điệu|Chỉ số màn hình dọc)/i);
  if (!sec) return null;
  const cleanVal = (raw) =>
    String(raw || '')
      .replace(/\*\*/g, '')
      .replace(/[（(][^（）()]{0,120}(?:thực đo|thói quen ngắt dòng|không có chỉ mục)[^（）()]*[）)]/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/[；。;\s]+$/, '')
      .trim();
  const isUsable = (v) => Boolean(v) && !/\{[A-Z0-9_]+\}/.test(v) && !/^thiếu mẫu/i.test(v);
  let para = '';
  let dlg = '';
  let punct = '';
  let title = '';
  for (const rawLine of sec.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!/^[-*+]/.test(line)) continue;
    const body = line.replace(/^[-*+\s]+/, '').replace(/\*\*/g, '').trim();
    if (/^Căn cứ[:：]/i.test(body)) continue;
    const mPara = /^Đoạn văn và ngắt dòng[:：]\s*(.+)$/i.exec(body);
    if (mPara) {
      const v = cleanVal(mPara[1]);
      if (isUsable(v)) para = v;
      continue;
    }
    const mDlg = /^Đối thoại và góc nhìn[:：]\s*(.+)$/i.exec(body);
    if (mDlg) {
      const v = cleanVal(mDlg[1]);
      if (isUsable(v)) dlg = v;
      continue;
    }
    const mPunct = /^Dấu câu cảm xúc và khẩu ngữ[:：]\s*(.+)$/i.exec(body);
    if (mPunct) {
      const v = cleanVal(mPunct[1]);
      if (isUsable(v)) punct = v;
      continue;
    }
    const mTitle = /^Chuẩn đặt tên chương[:：]\s*(.+)$/i.exec(body);
    if (mTitle) {
      const v = cleanVal(mTitle[1]);
      if (isUsable(v) && !/thiếu mẫu/i.test(v)) title = v;
    }
  }
  const tableProseBits = [];
  for (const { rows } of parseMarkdownTables(sec)) {
    for (const r of rows) {
      if (r.length < 2) continue;
      const key = String(r[0] || '').replace(/\*\*/g, '').trim();
      const val = cleanVal(r[1]);
      if (!key || !isUsable(val)) continue;
      if (/^Chuẩn đặt tên chương/i.test(key)) {
        if (!title && !/thiếu mẫu/i.test(val)) {
          title = val;
        }
        continue;
      }
      if (/độ dài đoạn|≤30|≤50|>60|>80|đoạn đơn|đối thoại|dấu|gạch ngang/i.test(key)) {
        tableProseBits.push(`${key} ${val}`);
      }
    }
  }
  const bulletProseBits = [para, dlg, punct].filter(Boolean);
  const proseBits = bulletProseBits.length ? bulletProseBits : tableProseBits;
  const proseSummary = proseBits.length ? trimCap(proseBits.join('; '), 260) : null;
  const titleBaseline = title ? trimCap(title, 120) : null;
  if (!proseSummary && !titleBaseline) return null;
  return { proseSummary, titleBaseline };
}

function extractBenchmarkEmotionAlternation(styleText) {
  if (!styleText) return null;
  const sec = extractMarkdownSection(styleText, /^Mô thức luân phiên cảm xúc/i);
  if (!sec) return null;
  const cleanLine = (l) =>
    l
      .replace(/^[-*+\d.)、\s]+/, '')
      .replace(/\*\*/g, '')
      .replace(/[（(]\s*Căn cứ[:：][^）)]*[）)]/gi, '')
      .replace(/[；。;\s]+$/, '')
      .trim();
  let intra = '';
  let cross = '';
  for (const raw of cleanBulletLines(sec, 6)) {
    if (/^[-*+]?\s*Căn cứ[:：]/i.test(raw)) continue;
    const body = cleanLine(raw);
    if (!body || /\{[^}]+\}/.test(body)) continue;
    if (/^Chuyển trong chương[:：]/i.test(body)) intra = body.replace(/^Chuyển trong chương[:：]\s*/i, '').trim();
    else if (/^Chu kỳ xuyên chương[:：]/i.test(body)) cross = body.replace(/^Chu kỳ xuyên chương[:：]\s*/i, '').trim();
  }
  if (!intra && !cross) return null;
  return { intra: intra ? trimCap(intra, 130) : '', cross: cross ? trimCap(cross, 150) : '' };
}

function isQuoteCellPlaceholder(val) {
  const t = String(val || '').trim();
  if (!t) return true;
  if (PLACEHOLDER_RE.test(t)) return true;
  if (/^\{[^}]*\}$/.test(t)) return true;
  if (/^(?:\[(?:Cần bổ sung|Chưa điền|Đang cập nhật|Ví dụ|TODO|TBD)\]|(?:Cần bổ sung|Chưa điền|Ví dụ|TODO|TBD)|[-—–]+)$/i.test(t)) {
    return true;
  }
  return false;
}

function extractBenchmarkGoldenQuotes(styleText, outlineToneHint = '', options = {}) {
  if (!styleText) return [];
  const maxItems = Number.isInteger(options.maxItems) && options.maxItems > 0 ? options.maxItems : 3;
  const chapter = Number.isInteger(options.chapter) ? options.chapter : null;
  const sec = extractMarkdownSection(styleText, /^(?:Câu hay và thoại đắt|Câu vàng)/i);
  if (!sec) return [];
  const items = [];
  for (const { header, rows } of parseMarkdownTables(sec)) {
    if (header.length < 2) continue;
    const pick = (re, fb) => {
      const idx = header.findIndex((h) => re.test(h));
      return idx >= 0 ? idx : fb;
    };
    const tagIdx = pick(/cảnh|nhãn|dùng/i, 0);
    const quoteIdx = pick(/câu hay|nguyên văn|câu vàng/i, 1);
    const mechIdx = pick(/vì sao|đồng cảm|điểm đã|cơ chế|hiệu quả/i, 2);
    const tplIdx = pick(/biến hóa|mẫu câu|chuyển dụng/i, 3);
    for (const r of rows) {
      if (r.length < 2) continue;
      const quote = String(r[quoteIdx] || '').replace(/\*\*/g, '').trim();
      if (!quote || isQuoteCellPlaceholder(quote)) continue;
      const val = (idx) => {
        if (idx < 0 || idx >= r.length) return '';
        const v = String(r[idx] || '').replace(/\*\*/g, '').trim();
        return isQuoteCellPlaceholder(v) ? '' : v;
      };
      const tag = val(tagIdx) || 'Cao trào lật bài';
      const mechanism = val(mechIdx);
      const template = val(tplIdx);
      let score = outlineToneHint ? scoreOverlap(`${tag} ${quote} ${mechanism} ${template}`, outlineToneHint) : 0;
      if (chapter !== null && chapter <= 3 && /mở đầu|móc/i.test(tag)) score += 3;
      items.push({ tag, quote, mechanism, template, score, _idx: items.length });
    }
  }
  if (!items.length) return [];
  items.sort((a, b) => (b.score - a.score) || (a._idx - b._idx));
  return items.slice(0, maxItems).map(({ _idx, ...rest }) => rest);
}

function extractBenchmarkGuardrails(benchDir, styleText, outlineToneHint = '', options = {}) {
  const compact = options.compact !== false;
  const parts = [];
  const styleMetrics = extractBenchmarkStyleMetrics(styleText);
  if (styleMetrics && styleMetrics.proseSummary) {
    parts.push(trimCap(`Tham chiếu nhịp truyện mẫu: ${styleMetrics.proseSummary}`, compact ? 145 : 260));
  }
  let avoidBlock = extractMarkdownSection(styleText, /^Không nên bắt chước/i);
  if (!avoidBlock && benchDir) {
    const reportText =
      readBenchmarkStructure(path.join(benchDir, 'bao-cao-phan-tich.md')) || readBenchmarkStructure(path.join(benchDir, 'xem-nhanh.md'));
    avoidBlock = extractMarkdownSection(reportText, /^Không nên bắt chước/i);
  }
  const cleanLine = (l) => l.replace(/^[-*+\d.)、\s]+/, '').replace(/\*\*/g, '').replace(/[；。;]+$/, '').trim();
  const avoidLines = cleanBulletLines(avoidBlock, compact ? 2 : 3).map(cleanLine).filter(Boolean);
  if (avoidLines.length) {
    parts.push(trimCap(`Không nên bắt chước: ${avoidLines.join('; ')}`, compact ? 130 : 220));
  }
  const suggestBlock = extractMarkdownSection(styleText, /^Gợi ý bắt chước phân tầng/i);
  const suggestLines = cleanBulletLines(suggestBlock, compact ? 2 : 3)
    .filter((l) => /tầng cơ bản|tầng thích ứng|tầng nâng cao/i.test(l))
    .map((l) => (compact ? trimCap(cleanLine(l), 65) : cleanLine(l)))
    .filter(Boolean);
  if (suggestLines.length) {
    parts.push(trimCap(`Học theo phân tầng: ${suggestLines.join('; ')}`, compact ? 140 : 260));
  }
  const dialogueBlock = extractMarkdownSection(styleText, /^Mô thức đẩy kéo đối thoại/i);
  const dialogueLines = cleanBulletLines(dialogueBlock, 6)
    .filter((l) => !/^[-*+]?\s*Căn cứ[:：]/i.test(l))
    .map(cleanLine)
    .filter(Boolean)
    .slice(0, compact ? 2 : 3);
  if (dialogueLines.length) {
    parts.push(trimCap(`Đối thoại và phản ứng: ${dialogueLines.join('; ')}`, compact ? 145 : 310));
  }
  if (!compact) {
    const emotionAlt = extractBenchmarkEmotionAlternation(styleText);
    if (emotionAlt && emotionAlt.intra) {
      parts.push(trimCap(`Chuyển cảm xúc trong chương: ${emotionAlt.intra}`, 150));
    }
  }
  const formulaBlock = extractMarkdownSection(styleText, /^(?:Cách viết cảnh thường gặp|Thẻ công thức kỹ thuật)/i);
  let techText = '';
  if (formulaBlock) {
    const formulaRows = [];
    for (const { header, rows } of parseMarkdownTables(formulaBlock)) {
      if (header.length >= 2 && /cảnh/i.test(header[0])) {
        for (const r of rows) {
          if (r.length >= 2 && r[0] && r[1] && !/^\{.*\}$/.test(r[0])) {
            const line = `[${r[0]}] ${r[1]}${!compact && r[3] ? ` (lưu ý: ${r[3]})` : ''}`;
            formulaRows.push({ line, score: scoreOverlap(r.join(' '), outlineToneHint) });
          }
        }
      }
    }
    if (formulaRows.length) {
      formulaRows.sort((a, b) => b.score - a.score);
      techText = formulaRows.slice(0, compact ? 1 : 2).map((x) => x.line).join('; ');
    }
  }
  if (!techText) {
    const legacyTech = extractMarkdownSection(styleText, /^Kỹ thuật tham khảo được/i);
    const legacyLines = cleanBulletLines(legacyTech, compact ? 1 : 2).map(cleanLine).filter(Boolean);
    if (legacyLines.length) {
      techText = legacyLines.join('; ');
    }
  }
  if (techText) {
    parts.push(trimCap(`Cách viết thường dùng: ${techText}`, compact ? 115 : 220));
  }
  const joined = parts.join('\n').trim();
  return joined || null;
}

function pickEmField(body, label) {
  const mTable = new RegExp(`^\\|\\s*\\*{0,2}${escapeRegExp(label)}\\*{0,2}\\s*\\|\\s*([^|\\n]+)`, 'im').exec(body);
  if (mTable && !/^\{.*\}$/.test(mTable[1].trim())) return mTable[1].trim();
  const lines = body.split(/\r?\n/);
  const listRe = new RegExp(`^([ \\t]*)[-*+]\\s*\\*{0,2}${escapeRegExp(label)}\\*{0,2}\\s*[:：]\\s*(.*)$`, 'i');
  for (let i = 0; i < lines.length; i += 1) {
    const m = listRe.exec(lines[i]);
    if (!m) continue;
    const baseIndent = m[1].length;
    const inline = m[2].trim();
    const collected = [];
    if (inline && !/^\{.*\}$/.test(inline)) collected.push(inline);
    for (let j = i + 1; j < lines.length; j += 1) {
      const nxt = lines[j];
      if (!nxt.trim()) break;
      if (/^#{1,4}\s+/.test(nxt) || /^\|/.test(nxt.trim())) break;
      const bm = /^([ \t]*)[-*+]\s+(.*)$/.exec(nxt);
      if (bm && bm[1].length <= baseIndent) break;
      const val = (bm ? bm[2] : nxt.trim()).trim();
      if (val && !/^\{.*\}$/.test(val)) collected.push(val);
    }
    if (collected.length) return collected.join('; ');
  }
  return '';
}

function isSceneProgressionPlaceholder(val) {
  const t = String(val || '').trim();
  if (!t) return true;
  if (PLACEHOLDER_RE.test(t)) return true;
  if (/\{[^}]+\}/.test(t)) return true;
  if (/^(?:\[(?:Cần bổ sung|Chưa điền|Đang cập nhật|Ví dụ|TODO|TBD)\]|(?:Cần bổ sung|Chưa điền|Ví dụ|TODO|TBD)|[-—–]+)$/i.test(t)) {
    return true;
  }
  return false;
}

function extractBenchmarkSceneProgression(benchmarkDir, options = {}) {
  if (!benchmarkDir) return [];
  const opts = typeof options === 'string' ? { outlineHint: options } : (options || {});
  const outlineHint = String(opts.outlineHint || opts.hint || '');
  const maxItems =
    Number.isInteger(opts.maxItems) && opts.maxItems > 0
      ? opts.maxItems
      : Number.isInteger(opts.limit) && opts.limit > 0
        ? opts.limit
        : null;
  const rhPath = path.join(benchmarkDir, 'cot-truyen', 'nhip-do.md');
  const rhText = readBenchmarkStructure(rhPath);
  if (!rhText) return [];
  const spSec = extractMarkdownSection(rhText, /^Mở thông tin cảnh đinh/i);
  if (!spSec) return [];
  const items = [];
  for (const { header, rows } of parseMarkdownTables(spSec)) {
    if (header.length < 5) continue;
    for (const r of rows) {
      if (r.length < 5) continue;
      const cells = r.slice(0, 5).map((c) => String(c || '').trim());
      if (cells.some((c) => isSceneProgressionPlaceholder(c))) continue;
      const [scene, cue, misread, pressure, reveal] = cells;
      const summary = `Mầm mống: ${cue} → Phán đoán sai / phản ứng đầu: ${misread} → Tăng áp / cản trở: ${pressure} → Lật bài và phản ứng tầng hai: ${reveal}`;
      const score = outlineHint ? scoreOverlap(cells.join(' '), outlineHint) : 0;
      items.push({ scene, cue, misread, pressure, reveal, summary, score, _idx: items.length });
    }
  }
  if (!items.length) return [];
  items.sort((a, b) => (b.score - a.score) || (a._idx - b._idx));
  const cleaned = items.map(({ _idx, ...rest }) => rest);
  return maxItems ? cleaned.slice(0, maxItems) : cleaned;
}

function extractBenchmarkPlotRecall(benchDir, chapter, outlineHint, options = {}) {
  if (!benchDir) return null;
  const out = [];
  const tags = [];
  const linkedRhythmIds = new Set();

  const emPath = path.join(benchDir, 'cot-truyen', 'mo-dun-cam-xuc.md');
  const emText = readBenchmarkStructure(emPath);
  if (emText) {
    const cards = [];
    const lines = emText.split(/\r?\n/);
    let cur = null;
    for (const ln of lines) {
      const hm = /^###\s+(EM-\d+[^\n]*)$/.exec(ln.trim());
      if (hm) {
        if (cur) cards.push(cur);
        cur = { title: hm[1].trim(), lines: [] };
        continue;
      }
      if (cur && /^#{1,2}\s+/.test(ln.trim())) {
        cards.push(cur);
        cur = null;
        continue;
      }
      if (cur) cur.lines.push(ln);
    }
    if (cur) cards.push(cur);
    if (cards.length) {
      const start = (Math.max(1, Number(chapter) || 1) - 1) % cards.length;
      const ranked = cards
        .map((c, idx) => ({ c, score: scoreOverlap(`${c.title}\n${c.lines.join('\n')}`, outlineHint), rot: (idx - start + cards.length) % cards.length }))
        .sort((a, b) => (b.score - a.score) || (a.rot - b.rot));
      const best = ranked[0].c;
      const body = best.lines.join('\n');
      const linked = pickEmField(body, 'Nhịp liên quan');
      if (linked) {
        for (const m of linked.matchAll(/\b(?:RH|TR)-\d+\b/g)) {
          linkedRhythmIds.add(m[0]);
        }
      }
      const fields = [
        ['Muốn xem', pickEmField(body, 'Độc giả muốn xem gì')],
        ['Chuỗi cảm xúc', pickEmField(body, 'Chuỗi cảm xúc')],
        ['Đơn vị kịch', pickEmField(body, 'Đơn vị kịch')],
        ['Có thể thay', pickEmField(body, 'Phần có thể thay')],
        ['Cấm chép', pickEmField(body, 'Không được chép')],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`);
      if (fields.length) {
        out.push(`  Mô-đun cảm xúc (${best.title}): ${trimCap(fields.join(' | '), 310)}`);
        tags.push(best.title.split(/\s+/)[0]);
      }
    }
  }

  const rhPath = path.join(benchDir, 'cot-truyen', 'nhip-do.md');
  const rhText = readBenchmarkStructure(rhPath);
  if (rhText) {
    const rhRows = [];
    const trRows = [];
    for (const ln of rhText.split(/\r?\n/)) {
      const mRh = /^\|\s*(RH-\d+)\s*\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)/.exec(ln.trim());
      if (mRh) {
        rhRows.push({
          id: mRh[1].trim(),
          summary: `Dạo: ${mRh[3].trim()} → Bung: ${mRh[4].trim()} → Phản ứng: ${mRh[5].trim()} → Nối: ${mRh[6].trim()}`,
        });
        continue;
      }
      const mTr = /^\|\s*(TR-\d+)\s*\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)/.exec(ln.trim());
      if (mTr) {
        trRows.push({
          id: mTr[1].trim(),
          summary: `Kích hoạt: ${mTr[3].trim()} | Cảm xúc: ${mTr[4].trim()} | Bùng nổ: ${mTr[5].trim()} | Dư âm: ${mTr[6].trim()} | Lặp lại: ${mTr[7].trim()}`,
        });
      }
    }
    if (rhRows.length) {
      const start = (Math.max(1, Number(chapter) || 1) - 1) % rhRows.length;
      const ranked = rhRows
        .map((r, idx) => ({
          r,
          score: scoreOverlap(r.summary, outlineHint) + (linkedRhythmIds.has(r.id) ? 5 : 0),
          rot: (idx - start + rhRows.length) % rhRows.length,
        }))
        .sort((a, b) => (b.score - a.score) || (a.rot - b.rot));
      const best = ranked[0].r;
      out.push(`  Vòng nhịp (${best.id}): ${trimCap(best.summary, 160)}`);
      tags.push(best.id);
    }
    if (trRows.length) {
      const rankedTr = trRows
        .map((r, idx) => ({
          r,
          score: scoreOverlap(r.summary, outlineHint) + (linkedRhythmIds.has(r.id) ? 5 : 0),
          idx,
        }))
        .sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
      if (rankedTr[0].score > 0 || trRows.length <= 2) {
        const bestTr = rankedTr[0].r;
        out.push(`  Điểm chạm cảm xúc (${bestTr.id}): ${trimCap(bestTr.summary, 160)}`);
        tags.push(bestTr.id);
      }
    }
    const infoSec = extractMarkdownSection(rhText, /^Bảng đẩy tiến thông tin then chốt/i);
    if (infoSec) {
      const infoRows = [];
      for (const { header, rows } of parseMarkdownTables(infoSec)) {
        if (header.length >= 6 && /thông tin then chốt/i.test(header[1] || '')) {
          for (const r of rows) {
            if (r.length >= 6 && r[1] && !/^\{.*\}$/.test(r[1])) {
              const gapStr = r[3] && !/^không$/i.test(r[3]) ? ` (chênh lệch thông tin: ${r[3]})` : '';
              const summary = `${r[1]}${gapStr} → Mở rộng: ${r[2]} → Vai trò: ${r[4]} → Hiệu quả: ${r[5]}`;
              infoRows.push({ summary, score: scoreOverlap(r.join(' '), outlineHint) });
            }
          }
        }
      }
      if (infoRows.length) {
        infoRows.sort((a, b) => b.score - a.score);
        if (infoRows[0].score > 0) {
          out.push(`  Tham chiếu đẩy thông tin: ${trimCap(infoRows[0].summary, 160)}`);
          tags.push('Đẩy thông tin');
        }
      }
    }
    if (!options || options.includeSceneProgression !== false) {
      const sceneRows = extractBenchmarkSceneProgression(benchDir, { outlineHint, maxItems: 1 });
      if (sceneRows.length) {
        const bestScene = sceneRows[0];
        out.push(`  Mở thông tin cảnh đinh (${bestScene.scene}): ${trimCap(bestScene.summary, 240)}`);
        tags.push('Cảnh đinh');
      }
    }
  }
  return out.length ? { text: out.join('\n'), tags } : null;
}

function extractSecondaryBenchmarkHints(project, chapter, outlineHint) {
  const secondaries = findSecondaryBenchmarkDirs(project, 2);
  if (!secondaries.length) return null;
  const lines = [];
  for (const sec of secondaries) {
    const rec = extractBenchmarkPlotRecall(sec.dir, chapter, outlineHint);
    if (rec && rec.text) {
      const firstLine = rec.text.split('\n')[0].trim();
      lines.push(`  Truyện mẫu phụ "${sec.name}" (${sec.strength} · chỉ mượn cấu trúc, không mượn văn phong): ${trimCap(firstLine, 160)}`);
    } else if (sec.usage) {
      lines.push(`  Truyện mẫu phụ "${sec.name}" (${sec.strength} · chỉ mượn cấu trúc, không mượn văn phong): ${trimCap(sec.usage, 100)}`);
    }
  }
  return lines.length ? lines.join('\n') : null;
}

function extractGoldenChapterBenchmark(benchDir, chapter) {
  if (!benchDir || chapter > 3) return null;
  const candidates = [
    path.join(benchDir, 'chuong', `chuong-${chapter}-phan-tich-sau.md`),
    path.join(benchDir, 'chuong', 'chuong-1-phan-tich-sau.md'),
  ];
  let deepText = null;
  let usedChapter = chapter;
  for (let i = 0; i < candidates.length; i += 1) {
    const t = readBenchmarkStructure(candidates[i]);
    if (t && substantive(t)) {
      deepText = t;
      usedChapter = i === 0 ? chapter : 1;
      break;
    }
  }
  if (!deepText) return null;
  const grabAny = (labels, allowFollowingTable = false) => {
    for (const label of labels) {
      const m = new RegExp(`\\*{2}${escapeRegExp(label)}\\*{2}[^:：\\n]*[:：][ \\t]*([^\\n]*)`, 'i').exec(deepText);
      if (!m) continue;
      let val = m[1]
        .split(/\s*[｜|]\s*\*{2}[^*\n]+\*{2}[ \t]*[:：]/)[0]
        .replace(/\*\*/g, '')
        .trim();
      if (val && !val.startsWith('|') && !/^\{.*\}$/.test(val)) return val;
      if (allowFollowingTable) {
        const tail = deepText.slice(m.index + m[0].length).replace(/^\r?\n/, '');
        const tableLines = [];
        for (const ln of tail.split(/\r?\n/)) {
          if (/^\s*\|/.test(ln)) tableLines.push(ln);
          else if (tableLines.length) break;
          else if (ln.trim()) break;
        }
        if (tableLines.length >= 3) {
          const parsed = parseMarkdownTables(tableLines.join('\n'));
          if (parsed.length && parsed[0].rows.length) {
            const summary = parsed[0].rows
              .slice(0, 3)
              .map((r) => {
                const c0 = (r[0] || '').trim();
                const c1 = (r[1] || '').trim();
                const c2 = (r[2] || '').trim();
                if (c0 && c1 && c2) return `${c0} (${c1}: ${c2})`;
                return [c0, c1, c2].filter(Boolean).join(' · ');
              })
              .filter((s) => s && !/^\{.*\}$/.test(s))
              .join(' → ');
            if (summary) return summary;
          }
        }
      }
    }
    return '';
  };
  const items = [
    ['Móc đầu chương', grabAny(['Móc đầu chương', 'Cửa vào mở đầu', 'Mở đầu'])],
    ['Điểm đã / Đẩy tiến', grabAny(['Phân tích điểm đã', 'Điểm đã / Đẩy tiến', 'Điểm đã lõi', 'Xung đột và nhịp'])],
    ['Tầng phản ứng', grabAny(['Bóc tầng phản ứng', 'Tầng phản ứng'], true)],
    ['Móc cuối chương', grabAny(['Móc cuối chương', 'Móc kết'])],
    ['Tham khảo / Phục bút', grabAny(['Yếu tố tham khảo', 'Thông tin và phục bút', 'Tham khảo / Phục bút'])],
  ].filter(([, v]) => v);
  if (!items.length) return null;
  const body = items.map(([k, v]) => `- ${k}: ${trimCap(v, 75)}`).join('\n');
  return { chapter: usedChapter, text: trimCap(body, 360) };
}

function stripLeadingYamlFrontmatter(text) {
  const src = String(text || '').replace(/^\ufeff/, '').replace(/\r\n/g, '\n');
  if (!src.startsWith('---\n')) return src;
  const end = src.indexOf('\n---\n', 4);
  if (end === -1) return src;
  return src.slice(end + 5);
}

/**
 * Cắt chính xác theo cấu trúc chuẩn 5 phần của gói thể loại (hỗ trợ cả tiêu đề tiếng Việt
 * ). Nếu là gói tùy chỉnh không theo chuẩn 5 phần
 * thì trả về nguyên văn (sliced: false).
 */
function sliceGenrePack(rawText, wantedNums = [1, 2, 3], options = {}) {
  const src = String(rawText || '').replace(/^\ufeff/, '').replace(/\r\n/g, '\n');
  const includeHeader = options.includeHeader !== false;
  const body = stripLeadingYamlFrontmatter(src);
  const lines = body.split('\n');
  let fence = null;
  const h2Marks = [];
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const mFence = /^\s{0,3}(`{3,}|~{3,})/.exec(ln);
    if (mFence) {
      if (fence === null) fence = mFence[1];
      else if (mFence[1][0] === fence[0] && mFence[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence) continue;
    const mH2 = /^##\s+(.*\S)\s*$/.exec(ln);
    if (mH2) {
      const title = mH2[1].trim();
      const mNum = /^(\d+)\.\s*(.*)$/.exec(title);
      h2Marks.push({ index: i, title, num: mNum ? Number(mNum[1]) : null });
    }
  }
  const isStandardV5 = h2Marks.some((h) => /^1\.\s*Thiết kế tuyến truyện$/i.test(h.title));
  if (!isStandardV5) {
    return { text: src, sliced: false };
  }
  const wanted = new Set(wantedNums);
  const parts = [];
  if (includeHeader && h2Marks.length) {
    const preamble = lines.slice(0, h2Marks[0].index).join('\n').trim();
    if (preamble) parts.push(preamble);
  }
  for (let idx = 0; idx < h2Marks.length; idx += 1) {
    const mark = h2Marks[idx];
    if (!wanted.has(mark.num)) continue;
    const end = idx + 1 < h2Marks.length ? h2Marks[idx + 1].index : lines.length;
    const chunk = lines.slice(mark.index, end).join('\n').trim();
    if (chunk) parts.push(chunk);
  }
  if (!parts.length) {
    return { text: src, sliced: false };
  }
  return { text: parts.join('\n\n'), sliced: true };
}

function extractGenreProseTechniques(rawText) {
  const res = sliceGenrePack(rawText, [4], { includeHeader: false });
  if (!res.sliced) return null;
  const lines = res.text.split('\n');
  const body = /^##\s+4\.\s*(?:Kỹ thuật viết chính văn|Kỹ thuật viết chương)/i.test(lines[0] || '') ? lines.slice(1).join('\n').trim() : res.text.trim();
  return body || null;
}

function collectProseSlices(text, { allowUnheadedFence = true } = {}) {
  if (!text) return [];
  const lines = text.split('\n');
  const slices = [];
  let i = 0;
  while (i < lines.length) {
    const h = /^###\s+(.+)$/.exec(lines[i]);
    if (h && /(?:lát cắt|đoạn mẫu|đoạn trích|trích đoạn|nguyên văn|neo ngữ cảm|ví dụ)/i.test(h[1])) {
      const title = h[1].trim();
      let j = i + 1;
      const fencedLines = [];
      const plainLines = [];
      let inFence = false;
      let sawFence = false;
      while (j < lines.length && (inFence || !/^#{1,3}\s+/.test(lines[j]))) {
        const ln = lines[j];
        if (/^\s*```/.test(ln)) {
          inFence = !inFence;
          sawFence = true;
          j += 1;
          continue;
        }
        if (inFence) {
          fencedLines.push(ln);
        } else if (!sawFence) {
          plainLines.push(ln);
        }
        j += 1;
      }
      const metaRe = /^\s*\*{0,2}(?:nguồn|điểm mẫu|tông|cảnh|học gì)\*{0,2}\s*[:：]/i;
      const metaLines = plainLines.filter((ln) => metaRe.test(ln));
      const rawLines = sawFence ? fencedLines : plainLines.filter((ln) => !metaRe.test(ln));
      const cleaned = rawLines
        .map((ln) => ln.replace(/^>\s?/, ''))
        .join('\n')
        .trim();
      if (cleaned) {
        slices.push({ title, meta: metaLines.join(' '), body: cleaned });
      }
      i = j;
      continue;
    }
    i += 1;
  }
  if (!slices.length) {
    let k = 0;
    while (k < lines.length) {
      const h2 = /^##\s+(.+)$/.exec(lines[k]);
      if (h2 && /(?:lát cắt|đoạn mẫu|đoạn trích|trích đoạn|nguyên văn|neo ngữ cảm|ví dụ)/i.test(h2[1])) {
        const title = h2[1].trim();
        let j = k + 1;
        let inFence = false;
        let current = [];
        let blockIdx = 0;
        while (j < lines.length && (inFence || !/^##\s+/.test(lines[j]))) {
          const ln = lines[j];
          if (/^\s*```/.test(ln)) {
            if (inFence) {
              const cleaned = current.map((x) => x.replace(/^>\s?/, '')).join('\n').trim();
              if (cleaned) {
                blockIdx += 1;
                slices.push({ title: blockIdx === 1 ? title : `${title} (${blockIdx})`, body: cleaned });
              }
              current = [];
            }
            inFence = !inFence;
          } else if (inFence) {
            current.push(ln);
          }
          j += 1;
        }
        k = j;
        continue;
      }
      k += 1;
    }
  }
  if (!slices.length && allowUnheadedFence) {
    let inFence = false;
    let current = [];
    let blockIdx = 0;
    for (let j = 0; j < lines.length; j += 1) {
      const ln = lines[j];
      if (/^\s*```/.test(ln)) {
        if (inFence) {
          const cleaned = current.map((x) => x.replace(/^>\s?/, '')).join('\n').trim();
          if (cleaned) {
            blockIdx += 1;
            slices.push({ title: `Đoạn neo ngữ cảm ${blockIdx}`, body: cleaned });
          }
          current = [];
        }
        inFence = !inFence;
      } else if (inFence) {
        current.push(ln);
      }
    }
  }
  return slices;
}

function extractProseSlices(text, chapter = 1, maxSlices = 2, opts = {}) {
  const slices = collectProseSlices(text, opts);
  if (!slices.length) return null;
  const start = slices.length <= maxSlices ? 0 : (Math.max(1, Number(chapter) || 1) - 1) % slices.length;
  const picked = Array.from({ length: Math.min(maxSlices, slices.length) }, (_, i) => slices[(start + i) % slices.length]);
  return picked.map((s) => `[${s.title}]\n${s.body}`).join('\n\n');
}

function deriveCharacterLastActiveChapter(project, state, name, snap) {
  let maxCh = null;
  const bump = (ch) => {
    if (Number.isInteger(ch) && ch >= 1 && (maxCh === null || ch > maxCh)) {
      maxCh = ch;
    }
  };
  if (state && state.timeline && typeof state.timeline === 'object' && !Array.isArray(state.timeline)) {
    for (const ev of Object.values(state.timeline)) {
      if (ev && Array.isArray(ev.characters) && ev.characters.includes(name)) {
        bump(ev.updated_chapter);
        bump(ev.first_recorded_chapter);
      }
    }
  }
  const deltaDir = path.join(project, 'theo-doi', 'nhat-ky-chuong');
  if (isDir(deltaDir)) {
    const entries = fs
      .readdirSync(deltaDir)
      .map((f) => {
        const m = /^chuong-0*(\d+)\.md$/i.exec(f);
        return m ? { file: f, ch: Number(m[1]) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.ch - a.ch);
    for (const entry of entries) {
      if (maxCh !== null && entry.ch <= maxCh) break;
      const body = readText(path.join(deltaDir, entry.file));
      if (body && (body.includes(`- ${name}｜`) || body.includes(`- ${name} |`) || body.includes(`- ${name}:`))) {
        bump(entry.ch);
        break;
      }
    }
  }
  if (maxCh === null && state && state.context && Array.isArray(state.context.recent_chapters)) {
    for (const item of state.context.recent_chapters) {
      if (item && typeof item.summary === 'string' && item.summary.includes(name)) {
        bump(item.chapter);
      }
    }
  }
  if (maxCh === null && snap && Number.isInteger(snap.updated_chapter)) {
    bump(snap.updated_chapter);
  }
  return maxCh;
}

function recallEntityStateContext(project, chapter, outlineText, unitBlock) {
  const outlineOnly = String(outlineText || '');
  const unitOnly = String(unitBlock || '');
  const haystack = `${outlineOnly}\n${unitOnly}`;
  const stateFile = path.join(project, 'theo-doi', '_tracking-state.json');
  let state = null;
  if (isFile(stateFile)) {
    const raw = readText(stateFile);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state = parsed;
      } catch {
        state = null;
      }
    }
  }

  const sections = [];
  const stats = { characters: 0, returning: 0, foreshadow: 0, relations: 0, settings: 0 };

  const roleDir = path.join(project, 'thiet-lap', 'nhan-vat');
  const staticRoleFiles = new Map();
  if (isDir(roleDir)) {
    for (const f of fs.readdirSync(roleDir).filter((n) => n.endsWith('.md')).sort()) {
      const stem = f.slice(0, -3);
      if (stem.length >= 2) staticRoleFiles.set(stem, path.join(roleDir, f));
    }
  }
  const trackedChars =
    state && state.characters && typeof state.characters === 'object' && !Array.isArray(state.characters)
      ? state.characters
      : {};
  const activeNames = new Set(
    state && state.context && Array.isArray(state.context.active_character_names)
      ? state.context.active_character_names
      : []
  );
  const lastCommitted = state && Number.isInteger(state.last_committed_chapter) ? state.last_committed_chapter : 0;

  const countOccurrences = (text, needle) => {
    if (!text || !needle) return 0;
    let count = 0;
    let pos = 0;
    while (true) {
      const idx = text.indexOf(needle, pos);
      if (idx < 0) break;
      count += 1;
      pos = idx + needle.length;
    }
    return count;
  };
  const sceneCastBlock = outlineOnly
    .split(/\r?\n/)
    .filter((ln) => /(?:thứ tự xuất hiện|cảnh 1|cảnh 2|cảnh 3|chia cảnh|quan hệ và chênh lệch thông tin)/i.test(ln))
    .join('\n');

  const rankedCandidates = [];
  for (const name of new Set([...Object.keys(trackedChars), ...staticRoleFiles.keys()])) {
    if (name.length < 2) continue;
    const outlineHits = countOccurrences(outlineOnly, name);
    const unitHits = countOccurrences(unitOnly, name);
    if (outlineHits === 0 && unitHits === 0) continue;
    const inCast = sceneCastBlock.includes(name) ? 1 : 0;
    const isTracked = Object.prototype.hasOwnProperty.call(trackedChars, name);
    const isDebut = outlineHits > 0 && !isTracked && staticRoleFiles.has(name);
    const score =
      outlineHits > 0
        ? 100 + inCast * 30 + Math.min(outlineHits, 10) * 5 + (activeNames.has(name) ? 1 : 0)
        : 10 + Math.min(unitHits, 5);
    rankedCandidates.push({ name, outlineHits, unitHits, inCast, isTracked, isDebut, score });
  }
  rankedCandidates.sort((a, b) => b.score - a.score || b.outlineHits - a.outlineHits || a.name.localeCompare(b.name, 'vi'));

  const outlineSceneNames = new Set(rankedCandidates.filter((c) => c.outlineHits > 0).map((c) => c.name));
  const inSceneNames = outlineSceneNames.size > 0
    ? outlineSceneNames
    : new Set(rankedCandidates.map((c) => c.name));

  const charLines = [];
  const trackedInOutline = rankedCandidates.filter((c) => c.isTracked && c.outlineHits > 0);
  const trackedFallback = rankedCandidates.filter((c) => c.isTracked && c.outlineHits === 0);
  const inSceneTracked = (
    trackedInOutline.length >= 2
      ? trackedInOutline
      : [...trackedInOutline, ...trackedFallback]
  )
    .slice(0, 4)
    .map((c) => c.name);
  for (const name of inSceneTracked) {
    const snap = trackedChars[name];
    if (!snap || typeof snap !== 'object') continue;
    const lastActive = deriveCharacterLastActiveChapter(project, state, name, snap);
    const isReturning =
      !activeNames.has(name) ||
      (lastActive !== null && lastCommitted > 0 && lastCommitted - lastActive >= 5);
    if (isReturning) stats.returning += 1;
    const tag = isReturning
      ? ` [Lâu chưa xuất hiện${lastActive !== null ? ` · lần cuối Chương ${lastActive}` : ''}]`
      : '';
    const bits = [];
    if (snap.identity) bits.push(`Thân phận: ${snap.identity}`);
    if (snap.location) bits.push(`Vị trí: ${snap.location}`);
    if (snap.state) bits.push(`Trạng thái: ${snap.state}`);
    if (snap.goal) bits.push(`Mục tiêu: ${snap.goal}`);
    const listField = (arr, label, max = 3) => {
      if (!Array.isArray(arr) || !arr.length) return;
      bits.push(`${label}: ${arr.slice(0, max).join('; ')}`);
    };
    listField(snap.abilities_resources, 'Năng lực / Lá bài tẩy', 3);
    listField(snap.relationships, 'Quan hệ hiện tại', 3);
    listField(snap.knowledge, 'Thông tin đã biết', 3);
    listField(snap.open_threads, 'Đầu mối chưa khép', 2);
    charLines.push(`- ${name}${tag}: ${trimCap(bits.join(' | '), 320)}`);
    stats.characters += 1;
  }
  if (charLines.length) {
    sections.push(`Tình hình nhân vật xuất hiện chương này:\n${charLines.join('\n')}`);
  }

  const foreshadowObj =
    state && state.foreshadow && typeof state.foreshadow === 'object' && !Array.isArray(state.foreshadow)
      ? state.foreshadow
      : {};
  const impScore = { Cao: 3, Trung: 2, Thấp: 1 };
  const scoredFs = [];
  for (const row of Object.values(foreshadowObj)) {
    if (!row || row.status !== 'Đã gài' || !row.summary) continue;
    const planned = Number.isInteger(row.planned_resolution_chapter) ? row.planned_resolution_chapter : null;
    const approaching = planned !== null && planned <= chapter + 3;
    const entityHit = [...inSceneNames].some((n) => row.summary.includes(n));
    const kwScore = scoreOverlap(row.summary, haystack);
    const score = (approaching ? 12 : 0) + (entityHit ? 6 : 0) + kwScore + (impScore[row.importance] || 1);
    if (approaching || entityHit || kwScore >= 3) {
      scoredFs.push({ row, score, approaching, planned });
    }
  }
  scoredFs.sort((a, b) => b.score - a.score || (a.planned || 1e9) - (b.planned || 1e9));
  if (scoredFs.length) {
    const fsLines = scoredFs.slice(0, 5).map(({ row, approaching, planned }) => {
      const isFutureOnly = planned !== null && planned > chapter + 1;
      const due = planned ? `dự kiến thu hồi Ch.${planned}${approaching ? ' · sắp tới hạn' : ''}` : 'chưa chốt chương thu hồi';
      const safeText =
        isFutureOnly && (row.constraint || row.reader_visible)
          ? String(row.constraint || row.reader_visible)
          : row.summary;
      const guardTag = isFutureOnly ? ' | Chưa thu ở chương này, cấm viết lộ' : '';
      return `- ${row.id} (${row.importance} | gài Ch.${row.planted_chapter} | ${due}${guardTag}): ${trimCap(safeText, 120)}`;
    });
    stats.foreshadow = fsLines.length;
    sections.push(`Phục bút liên quan hoặc sắp tới hạn (chỉ nhắc, cấm viết lộ sớm):\n${fsLines.join('\n')}`);
  }

  if (inSceneNames.size > 0) {
    const relText = readText(path.join(project, 'thiet-lap', 'quan-he.md'));
    if (relText) {
      const outlineCountMap = new Map(rankedCandidates.map((c) => [c.name, c.outlineHits || 0]));
      const debutSet = new Set(rankedCandidates.filter((c) => c.isDebut).map((c) => c.name));
      const chRe = new RegExp(`Chương\\s*0*${chapter}\\b`, 'i');
      const filterFutureRelationNotes = (rawNote) => {
        if (!rawNote) return '';
        const segs = String(rawNote)
          .split(/[；;→]/)
          .map((s) => s.trim())
          .filter(Boolean);
        const kept = segs.filter((seg) => {
          const chNums = [...seg.matchAll(/Chương\s*(\d+)/gi)].map((m) => Number(m[1]));
          return chNums.length === 0 || chNums.some((n) => n <= chapter);
        });
        return kept.join(' → ');
      };
      const relHits = [];
      for (const { header, rows } of parseMarkdownTables(relText)) {
        if (header.length >= 4 && /nhân vật/i.test(header[0])) {
          for (const r of rows) {
            if (r.length < 4 || !r[0] || /^\{.*\}$/.test(r[0])) continue;
            const hitA = inSceneNames.has(r[0]);
            const hitB = inSceneNames.has(r[1]);
            if (hitA || hitB) {
              const dual = hitA && hitB;
              const weight =
                Math.min(8, outlineCountMap.get(r[0]) || 0) +
                Math.min(8, outlineCountMap.get(r[1]) || 0);
              const visibleChange = filterFutureRelationNotes(r[4]);
              const chBonus = visibleChange && chRe.test(visibleChange) ? 12 : 0;
              const debutBonus = (debutSet.has(r[0]) ? 3 : 0) + (debutSet.has(r[1]) ? 3 : 0);
              relHits.push({
                dual,
                score: (hitA ? 10 : 0) + (hitB ? 10 : 0) + weight + chBonus + debutBonus,
                line: `- ${r[0]} ↔ ${r[1]} (${r[2]}): ${r[3]}${visibleChange ? ` | Biến đổi: ${visibleChange}` : ''}`,
              });
            }
          }
        } else if (header.length >= 3 && /bên quan hệ|chủ thể/i.test(header[0])) {
          for (const r of rows) {
            if (r.length < 3 || !r[0] || /^\{.*\}$/.test(r[0])) continue;
            const matched = [...inSceneNames].filter((n) => r[0].includes(n));
            if (matched.length > 0) {
              const weight = matched.reduce((acc, n) => acc + Math.min(8, outlineCountMap.get(n) || 0), 0);
              const visibleCols = r.slice(1, 4).map((c) => filterFutureRelationNotes(c)).filter(Boolean);
              const chBonus = visibleCols.some((c) => chRe.test(c)) ? 12 : 0;
              relHits.push({
                dual: matched.length >= 2,
                score: matched.length * 10 + weight + chBonus,
                line: `- ${r[0]}: ${visibleCols.join(' | ')}`,
              });
            }
          }
        }
      }
      relHits.sort((a, b) => Number(b.dual) - Number(a.dual) || b.score - a.score);
      if (relHits.length) {
        const dualHits = relHits.filter((x) => x.dual);
        const chosen = (dualHits.length ? dualHits : relHits).slice(0, 4);
        const picked = chosen.map((x) => trimCap(x.line, 120));
        stats.relations = picked.length;
        sections.push(`Quan hệ nhân vật xuất hiện (thiet-lap/quan-he.md):\n${picked.join('\n')}`);
      }
    }
  }

  const debutLines = [];
  const settingLines = [];
  const coveredRoleFiles = new Set();
  const debutCands = rankedCandidates.filter((c) => c.isDebut);
  const outlineRoleCands = rankedCandidates.filter((c) => !c.isDebut && c.outlineHits > 0 && staticRoleFiles.has(c.name));
  const fallbackRoleCands = rankedCandidates.filter((c) => !c.isDebut && c.outlineHits === 0 && staticRoleFiles.has(c.name));
  const roleCardOrder = (
    debutCands.length + outlineRoleCands.length > 0
      ? [...debutCands, ...outlineRoleCands]
      : fallbackRoleCands
  ).slice(0, 5);
  for (const cand of roleCardOrder) {
    const name = cand.name;
    const fp = staticRoleFiles.get(name);
    if (!fp) continue;
    const raw = stripHtmlComments(readText(fp) || '');
    if (!raw) continue;
    const pick = (re) => {
      const m = re.exec(raw);
      return m && !/^\{.*\}$/.test(m[1].trim()) ? m[1].trim() : '';
    };
    const identity = cand.isDebut ? (pick(/Thân phận[^:：\n]{0,8}[:：]\s*(.+)$/im)) : '';
    const voice =
      pick(/(?:phong cách nói|cách nói chuyện|giọng thoại|khẩu khí|giọng điệu)[:：]\s*(.+)$/im);
    const trait =
      pick(/tính cách và tương phản[:：]\s*(.+)$/im) ||
      pick(/nền tính cách[:：]\s*(.+)$/im) ||
      pick(/vai trò nhân vật[:：]\s*(.+)$/im) ||
      pick(/tính cách[^:：\n]{0,8}[:：]\s*(.+)$/im);
    const bits = [identity ? `Thân phận: ${identity}` : '', trait, voice ? `Giọng điệu: ${voice}` : ''].filter(Boolean);
    if (bits.length) {
      if (cand.isDebut) {
        debutLines.push(`- ${name} [Ra mắt chương này]: ${trimCap(bits.join(' | '), 160)}`);
      } else {
        settingLines.push(`- Thẻ nhân vật "${name}": ${trimCap(bits.join(' | '), 120)}`);
      }
      coveredRoleFiles.add(realOrResolve(fp));
    }
  }
  if (debutLines.length) {
    stats.settings += debutLines.length;
    sections.splice(charLines.length ? 1 : 0, 0, `Nhân vật lần đầu xuất hiện (chưa có ghi nhận chương trước):\n${debutLines.join('\n')}`);
  }
  const settingsRoot = realOrResolve(path.join(project, 'thiet-lap'));
  const settingsPrefix = `${settingsRoot}${path.sep}`;
  const seenSettingPaths = new Set();
  for (const m of (outlineText || '').matchAll(/`(thiet-lap\/[^`\n]+\.md)`/g)) {
    const rel = m[1].trim();
    if (seenSettingPaths.has(rel)) continue;
    const resolvedFull = realOrResolve(path.join(project, rel));
    if (!resolvedFull.startsWith(settingsPrefix)) continue;
    if (coveredRoleFiles.has(resolvedFull)) continue;
    const content = stripHtmlComments(readText(resolvedFull) || '');
    if (content && substantive(content)) {
      seenSettingPaths.add(rel);
      const flat = content.replace(/^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
      settingLines.push(`- Trích dẫn dàn ý \`${rel}\`: ${trimCap(flat, 120)}`);
    }
  }
  for (const subDir of ['the-gioi', 'the-luc']) {
    const dir = path.join(project, 'thiet-lap', subDir);
    if (!isDir(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
      const stem = f.slice(0, -3);
      const rel = `thiet-lap/${subDir}/${f}`;
      if (stem.length < 2 || seenSettingPaths.has(rel)) continue;
      if (haystack.includes(stem)) {
        const content = stripHtmlComments(readText(path.join(dir, f)) || '');
        if (content && substantive(content)) {
          seenSettingPaths.add(rel);
          const flat = content.replace(/^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
          settingLines.push(`- Thiết lập liên quan \`${rel}\`: ${trimCap(flat, 110)}`);
        }
      }
    }
  }
  if (settingLines.length) {
    const pickedSettings = settingLines.slice(0, 6);
    stats.settings += pickedSettings.length;
    sections.push(`Giọng điệu nhân vật và thiết lập liên quan:\n${pickedSettings.join('\n')}`);
  }

  if (!sections.length) return null;
  return { text: trimCap(sections.join('\n'), 2000), stats };
}

function authorDecided(project) {
  const text = readProfile(project);
  const match = /^##[ \t]*Tác giả đã chốt[^\n]*\n([\s\S]*?)(?=^#{1,2}[ \t]|$(?![\r\n]))/im.exec(text);
  if (!match) return { decided: null, cut: false };
  const lines = match[1]
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+$/, ''))
    .filter((line) => line.trim() && !/^\s*[-*+]?\s*\{.*\}\s*$/.test(line));
  const kept = [];
  let used = 0;
  let cut = false;
  for (const line of lines) {
    const size = Array.from(line.replace(/\s/g, '')).length;
    if (used + size > AUTHOR_DECIDED_CHARS) {
      cut = true;
      break;
    }
    kept.push(line);
    used += size;
  }
  return { decided: kept.join('\n'), cut };
}

function queryAuthorMemory(project) {
  const { workspace, recognised } = findWorkspace(project);
  const scriptPath = path.join(__dirname, 'author_memory_commit.js');
  if (!isFile(scriptPath)) {
    return { lines: null, missed: [], skipped: {}, error: 'Thiếu file author_memory_commit.js' };
  }
  if (!recognised && memoryStateKind(project) === 'book') {
    return {
      lines: null,
      missed: [],
      skipped: {},
      error:
        'Không nhận diện được workspace sáng tác (thư mục truyện và thư mục cha không có .active-book, truyen-dai/, truyen-ngan/, kho-phan-tich/ hoặc kho trí nhớ cấp dự án); ' +
        'hãy xác định --workspace theo hướng dẫn author-memory.md',
    };
  }
  let authorMemory;
  try {
    authorMemory = require(scriptPath);
  } catch (err) {
    return { lines: null, missed: [], skipped: {}, error: err.message || 'Truy vấn thất bại' };
  }
  const scoped = scopedMemoryValues(workspace);
  const requested = profileChoice(readProfile(project), 'Phạm vi thể loại trí nhớ').split(/[,、;]/).map((v) => v.trim());
  const matchedGenres = [...scoped.genre].filter((v) => requested.includes(v)).sort();
  const genres = matchedGenres.length ? matchedGenres : [null];
  const longLower = new Set([...LONG_WRITE_WORKFLOWS].map((w) => w.toLowerCase()));
  const workflows = [...scoped.workflow].filter((v) => longLower.has(v.toLowerCase())).sort();
  const skipped = {
    genre: [...scoped.genre].filter((v) => !genres.includes(v)).sort(),
    workflow: [...scoped.workflow].filter((v) => !workflows.includes(v)).sort(),
  };
  const lines = [];
  const omitted = [];
  const summaries = {};
  const importance = {};
  const seen = new Set();
  for (const genre of genres) {
    for (const workflow of workflows.length ? workflows : [null]) {
      let result;
      try {
        result = authorMemory.commandQuery(workspace, project, MEMORY_KINDS, null, genre, workflow);
      } catch (err) {
        return { lines: null, missed: [], skipped: {}, error: err.message || 'Truy vấn thất bại' };
      }
      if (!result || !result.ok) {
        return { lines: null, missed: [], skipped: {}, error: (result && result.error) || 'Truy vấn thất bại' };
      }
      const items = result.items || [];
      const rendered = result.lines || [];
      if (items.length !== rendered.length) {
        return {
          lines: null,
          missed: [],
          skipped: {},
          error: 'Kết quả query thiếu lines (phiên bản author_memory_commit.js không khớp)',
        };
      }
      for (let i = 0; i < items.length; i += 1) {
        const id = items[i].id;
        if (!seen.has(id)) {
          seen.add(id);
          lines.push(rendered[i]);
        }
      }
      for (const id of result.omitted_ids || []) {
        if (!omitted.includes(id)) omitted.push(id);
      }
      Object.assign(summaries, result.omitted_summaries || {});
      Object.assign(importance, result.omitted_importance || {});
    }
  }
  const omittedFiltered = omitted.filter((id) => !seen.has(id));
  const ranked = [...omittedFiltered].sort((a, b) => {
    const rankDiff = (IMPORTANCE_RANK[importance[b]] || 0) - (IMPORTANCE_RANK[importance[a]] || 0);
    if (rankDiff !== 0) return rankDiff;
    return omitted.indexOf(a) - omitted.indexOf(b);
  });
  const nonEmptySkipped = {};
  for (const [k, v] of Object.entries(skipped)) {
    if (v.length) nonEmptySkipped[k] = v;
  }
  return {
    lines,
    missed: ranked.map((id) => [id, summaries[id] || '']),
    skipped: nonEmptySkipped,
    error: null,
  };
}

function learnHeadingForm(project, chapter, title) {
  const body = path.join(project, 'chuong');
  if (!isDir(body)) {
    return {
      headingLine: null,
      how: chapter === 1 ? 'Chương đầu chưa có mẫu tiêu đề trước đó, dùng định dạng mặc định' : 'Thư mục chuong/ chưa tồn tại',
    };
  }
  const pattern = /^(#*)([ \t]*)Chương([ \t]+)(0*\d+)([ \t:：\-]*)(.*)$/i;
  let best = null;
  for (const name of fs.readdirSync(body).filter((n) => n.endsWith('.md')).sort()) {
    const num = /^chuong-0*(\d+)/i.exec(name);
    if (!num || Number(num[1]) === chapter) continue;
    const chNum = Number(num[1]);
    const content = (readText(path.join(body, name)) || '').trimStart();
    const firstLine = content ? content.split(/\r?\n/)[0].trim() : '';
    const hit = firstLine ? pattern.exec(firstLine) : null;
    if (hit && chNum < chapter && (best === null || chNum > best[0])) {
      best = [chNum, hit];
    }
  }
  if (best === null) {
    return { headingLine: null, how: 'Chưa có chương cũ có dòng tiêu đề phân tích được trong chuong/, viết theo quy tắc mặc định' };
  }
  const hit = best[1];
  const [, level, gap1, gapMid, digits, gap2] = hit;
  const padded = digits.startsWith('0');
  const number = padded ? String(chapter).padStart(digits.length, '0') : String(chapter);
  const how = padded ? `đệm ${digits.length} chữ số 0` : 'không đệm số 0';
  const levelPrefix = level ? `${level}${gap1}` : '';
  const levelLabel = level || 'không #';
  return {
    headingLine: `${levelPrefix}Chương${gapMid}${number}${gap2 || ': '}${title}`,
    how: `theo dạng chương cũ (${levelLabel} + số chương ${how})`,
  };
}

function build(project, chapter, report, options = {}) {
  const allowGap = Boolean(options && options.allowGap);
  const errors = [];
  const outlineDir = path.join(project, 'dan-y');
  const outlineHit = findOutlineFile(outlineDir, chapter);
  if (outlineHit === null) {
    return { prompt: null, errors: [`Thiếu khối bắt buộc: không có dàn ý Chương ${chapter} trong ${outlineDir}`] };
  }
  const outlineFile = outlineHit.file;
  const rawOutlineText = readText(outlineFile);
  if (!rawOutlineText || !rawOutlineText.trim()) {
    return { prompt: null, errors: [`Thiếu khối bắt buộc: ${outlineFile} rỗng`] };
  }
  let outlineText = rawOutlineText;
  if (outlineHit.fromRangeFile) {
    const slice = extractChapterSlice(rawOutlineText, chapter);
    if (slice === null) {
      return { prompt: null, errors: [`Thiếu khối bắt buộc: không tìm thấy mục Chương ${chapter} trong dàn ý dải chương ${outlineFile}`] };
    }
    outlineText = slice;
  }

  const title = extractTitle(outlineText, chapter);
  if (!title) {
    return { prompt: null, errors: [`Dàn ý thiếu tên chương: ${outlineFile}, cần dòng ### Chương N: Tên chương`] };
  }
  if (title.includes('/') || title.includes('\\')) {
    return { prompt: null, errors: ['Tên chương không được chứa dấu phân cách thư mục'] };
  }

  const parts = [
    `Nhiệm vụ lần này: viết trọn Chương ${chapter} trong một lượt. Trước khi viết hãy kiểm tra từng dòng trong "Hệ thống tài liệu tham chiếu" — mục nào trúng điều kiện thì bắt buộc đọc, không trúng thì không nạp trước; trong tóm tắt bàn giao phải báo rõ đã đọc những tài liệu nào.`,
    `Thư mục dự án: ${project}`,
    `Chương: Chương ${chapter}`,
    `Đường dẫn lưu bản thảo: ${path.join(project, 'chuong', `chuong-${pad3(chapter)}.md`)}`,
  ];
  const { headingLine, how } = learnHeadingForm(project, chapter, title);
  if (headingLine) {
    parts.push(`Dòng tiêu đề (chép nguyên từng ký tự, không tự suy đoán): ${headingLine}`);
    report.push(`Dòng tiêu đề: ${headingLine} (${how})`);
  } else {
    report.push(`Dòng tiêu đề: chưa chèn — ${how}`);
  }
  parts.push(`File dàn ý chi tiết (đọc hết tới cuối file trước khi đặt bút): ${outlineFile}`);

  const stateFile = path.join(project, 'theo-doi', 'ngu-canh.md');
  const stateText = readText(stateFile);
  if (!stateText) {
    errors.push(`Thiếu khối bắt buộc: không đọc được ${stateFile}`);
  } else {
    const sections = extractStateSections(stateText);
    const missing = STATE_SECTIONS.filter((s) => !Object.prototype.hasOwnProperty.call(sections, s));
    if (missing.length) {
      errors.push(`Thiếu khối bắt buộc: ${stateFile} thiếu mục ${missing.join(', ')} (chạy tracking_commit.js để dựng lại view)`);
    } else {
      report.push('Ngữ cảnh viết tiếp: đủ 7 mục, phiên chính lọc phần cần thiết vào "Ghi chú nhanh chương này"');
    }
  }

  const styleFile = path.join(project, 'thiet-lap', 'van-phong.md');
  const customStyle = hasCustomStyle(readText(styleFile));
  const registry = benchmarkRegistry(project);
  const mine = ownNames(project);
  let hasBooks = false;
  for (const base of benchmarkSearchRoots(project)) {
    if (!isDir(base)) continue;
    for (const entry of fs.readdirSync(base)) {
      if (isDir(path.join(base, entry)) && !mine.has(entry)) {
        hasBooks = true;
        break;
      }
    }
    if (hasBooks) break;
  }
  const matchedCards = selectedGenreCards(project);
  const secondary = profileChoice(readProfile(project), 'Gói thể loại phụ');
  if (secondary && matchedCards.length < 2) report.push('Gói thể loại phụ không hợp lệ hoặc trùng gói chính, phiên chính hãy chọn lại hoặc xóa dòng đó.');
  const primaryGenreName = matchedCards.length ? path.basename(matchedCards[0][0], '.md') : null;
  const noBenchmark = registry === 'none' || (registry === 'missing' && !hasBooks);
  const primaryBench = !noBenchmark ? findPrimaryBenchmarkDir(project) : null;
  const primaryCrossGenre = primaryBench
    ? isPrimaryBenchmarkCrossGenre(project, primaryBench)
    : { cross: false, reason: '' };
  if (customStyle) {
    parts.push(`Văn phong: đọc toàn bộ ${styleFile} (văn phong riêng của truyện; nếu mâu thuẫn cách viết chung thì theo nó, nhưng không đè sự thật dàn ý và ranh giới thông tin)`);
    report.push('Văn phong: truyện có thiet-lap/van-phong.md, đã chèn đường dẫn');
  } else if (noBenchmark) {
    if (primaryGenreName) {
      parts.push(`Văn phong: truyện chưa có thiet-lap/van-phong.md và không đối chiếu truyện mẫu — viết theo yêu cầu lượt này của tác giả và cảm giác gói thể loại (${primaryGenreName})`);
    } else {
      parts.push('Văn phong: truyện chưa có thiet-lap/van-phong.md và không đối chiếu truyện mẫu — viết theo yêu cầu lượt này của tác giả và quy chuẩn chung');
    }
    report.push(`Văn phong: không có file văn phong riêng, không có truyện mẫu${registry === 'none' ? ' (tác giả đã ghi không đối chiếu)' : ''}`);
  } else if (primaryCrossGenre.cross) {
    parts.push(
      `Văn phong: truyện chưa có thiet-lap/van-phong.md, truyện mẫu chính "${primaryBench.name}" (${primaryCrossGenre.reason}), không đọc văn phong truyện mẫu — viết theo yêu cầu tác giả và gói thể loại (${primaryGenreName || 'do phiên chính chọn'})`
    );
    report.push(`Văn phong: đã cách ly văn phong truyện mẫu "${primaryBench.name}", chuyển sang gói thể loại`);
  } else {
    parts.push(`——— Văn phong ———\n${SLOT_MARK} Truyện chưa có thiet-lap/van-phong.md: lấy văn phong truyện mẫu chính theo benchmark-recall.md và điền đường dẫn cùng ý chính`);
    report.push('Văn phong: không có file văn phong riêng, có truyện mẫu — phiên chính điền văn phong truyện mẫu chính');
  }

  if (chapter > 1) {
    const { prev: prevFile, tail } = previousChapterTail(project, chapter);
    if (prevFile === null || !tail) {
      if (allowGap) {
        report.push(`Cuối chương trước: không tìm thấy Chương ${chapter - 1} (đã bật --allow-gap, bỏ qua)`);
      } else {
        errors.push(`Thiếu khối bắt buộc: không tìm thấy hoặc không đọc được chính văn Chương ${chapter - 1} (nếu cố ý nhảy chương chưa lưu chương trước thì truyền --allow-gap)`);
      }
    } else {
      parts.push(`——— Cuối chương trước (để nối mạch, không viết lại; không đọc cả chương) ———\n${tail}`);
      report.push(`Cuối chương trước: ${path.basename(prevFile)} (${Array.from(tail).length} ký tự cuối)`);
    }
  }

  const unitField = extractAny(outlineText, UNIT_FIELD_NAMES);
  const volumeFiles = isDir(outlineDir)
    ? fs
        .readdirSync(outlineDir)
        .filter((n) => /^dan-y-tap-.*\.md$/i.test(n))
        .sort((a, b) => {
          const ma = /dan-y-tap-(\d+)/i.exec(a);
          const mb = /dan-y-tap-(\d+)/i.exec(b);
          const na = ma ? Number(ma[1]) : Number.MAX_SAFE_INTEGER;
          const nb = mb ? Number(mb[1]) : Number.MAX_SAFE_INTEGER;
          return na - nb || a.localeCompare(b, 'vi');
        })
        .map((n) => path.join(outlineDir, n))
    : [];
  const volumes = volumeFiles.map((v) => readText(v) || '');
  const candidates = [unitField ? unitIdFrom(unitField) : null, ...volumes.map((t) => chapterUnitInVolume(t, chapter))];
  let unitId = null;
  let unitBlock = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    const block = volumes.map((t) => extractUnitBlock(t, candidate)).find(Boolean) || null;
    if (block) {
      unitId = candidate;
      unitBlock = block;
      break;
    }
  }

  const gaps = outlineGaps(outlineText);
  if (gaps.length) {
    report.push(
      `Hai dòng cốt lõi dàn ý: thiếu ${gaps.join(', ')} — chưa chặn viết: bổ sung từ phân đoạn tương ứng trong dàn ý tập rồi ghi lại vào file dàn ý và báo lại; nếu dàn ý tập cũng chưa có thì dừng hỏi tác giả`
    );
  } else {
    report.push('Hai dòng cốt lõi dàn ý: đủ "Cảm xúc mục tiêu" và "Mục tiêu chính / Lựa chọn then chốt"');
  }

  const targetEmotion = extractAny(outlineText, OUTLINE_MUST['Cảm xúc mục tiêu']);
  const legacyCardPath = path.join(project, 'thiet-lap', 'the-nhac-the-loai.md');
  const cardText = readText(legacyCardPath);
  const hasLegacyCard = substantive(cardText);
  const engine = extractAny(unitBlock || '', ENGINE_FIELD_NAMES);
  const tempo = extractAny(unitBlock || '', TEMPO_FIELD_NAMES);
  const needs = {
    'Cảm xúc mục tiêu': targetEmotion,
    'Phân đoạn này để độc giả chờ gì': engine,
    'Cách xếp phân đoạn này': tempo,
  };
  const why = Object.entries(needs)
    .filter(([, value]) => !substantive(value))
    .map(([name]) => `${name} chưa có nội dung thực tế`);
  if (!matchedCards.length && !hasLegacyCard) {
    why.unshift('Thiếu gói thể loại');
  }
  if (!customStyle && !noBenchmark && !primaryCrossGenre.cross) {
    why.push('custom_style=false');
  }

  const outlineToneHint = [
    targetEmotion || '',
    extractAny(outlineText, ['Sự kiện lõi']) || '',
    extractAny(outlineText, ['Móc đầu chương']) || '',
    extractAny(outlineText, ['Điểm đã', 'Phần thưởng chương']) || '',
    chapter === 1 ? 'móc mở đầu' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const benchPlotRecall = primaryBench ? extractBenchmarkPlotRecall(primaryBench.dir, chapter, outlineToneHint) : null;
  const secondaryHints = !noBenchmark ? extractSecondaryBenchmarkHints(project, chapter, outlineToneHint) : null;
  const goldenBench = primaryBench && chapter <= 3 ? extractGoldenChapterBenchmark(primaryBench.dir, chapter) : null;

  let slotRecall;
  if (!why.length) {
    const lines = [
      'selected_emotion_module: rút gọn (nguồn: dàn ý "Cảm xúc mục tiêu" + phân đoạn "Phân đoạn này để độc giả chờ gì")',
      `  Cảm xúc mục tiêu: ${targetEmotion}`,
      ...(engine ? [`  Phân đoạn này để độc giả chờ gì: ${engine}`] : []),
      'rhythm_reference: rút gọn (nguồn: phân đoạn "Cách xếp phân đoạn này")',
      ...(tempo ? [`  ${tempo}`] : []),
      ...(benchPlotRecall
        ? [
            `Cấu trúc tham chiếu từ truyện mẫu chính ("${primaryBench.name}", chỉ học hướng cảm xúc và nhịp đẩy, cấm chép tên riêng/thoại/tình tiết):`,
            benchPlotRecall.text,
          ]
        : []),
      ...(secondaryHints ? [secondaryHints] : []),
    ];
    slotRecall = `——— Truy xuất cảm xúc và nhịp độ ———\n${lines.join('\n')}`;
    report.push(
      `Rút gọn truy xuất: hợp lệ (${noBenchmark && !customStyle ? 'không truyện mẫu, ' : 'văn phong, '}gói thể loại, cảm xúc mục tiêu và nhịp phân đoạn ${unitId} đều sẵn có)`
    );
  } else {
    slotRecall = `——— Truy xuất cảm xúc và nhịp độ ———\n${SLOT_MARK} Chưa đủ điều kiện rút gọn (${why.join(', ')}); hãy truy xuất đầy đủ theo benchmark-recall.md rồi điền vào đây${
      benchPlotRecall
        ? `\n(Đã rút sẵn tham chiếu ứng viên từ truyện mẫu chính "${primaryBench.name}", chỉ học hướng cảm xúc và nhịp đẩy, cấm chép tên riêng/tình tiết):\n${benchPlotRecall.text}`
        : ''
    }${secondaryHints ? `\n${secondaryHints}` : ''}`;
    report.push(`Rút gọn truy xuất: chưa đạt (${why.join(', ')}) — phiên chính truy xuất đầy đủ`);
  }
  if (benchPlotRecall) {
    report.push(`Cấu trúc truyện mẫu chính: đã trích ứng viên ${benchPlotRecall.tags.join(' + ')} từ "${primaryBench.name}"`);
  }
  if (secondaryHints) {
    report.push('Cấu trúc truyện mẫu phụ: đã chèn tham chiếu đơn điểm (không đọc văn phong phụ)');
  }
  if (goldenBench) {
    report.push(`Tham chiếu 3 chương vàng: đã chèn ý lõi phân tích sâu Chương ${goldenBench.chapter} từ "${primaryBench.name}"`);
  }

  const { workspace: wsRoot } = findWorkspace(project);
  const isDeployedPack = (base) => {
    const deployedRel = `agent-references/genre-styles/${base}`;
    const skillRel = path.join('skills', 'story-setup', 'references', 'agent-references', 'genre-styles', base);
    return [
      path.join(wsRoot, '.claude', skillRel),
      path.join(wsRoot, '.agents', skillRel),
      path.join(wsRoot, '.codex', skillRel),
      path.join(wsRoot, '.zcode', skillRel),
      path.join(wsRoot, skillRel),
      path.join(wsRoot, '.claude', deployedRel),
      path.join(wsRoot, '.agents', deployedRel),
      path.join(wsRoot, '.codex', deployedRel),
      path.join(wsRoot, '.opencode', deployedRel),
      path.join(wsRoot, deployedRel),
    ].some((p) => isFile(p));
  };
  let genreProseTech = null;
  let genreProseTechName = null;
  if (matchedCards.length) {
    const primaryCard = matchedCards[0][0];
    const primaryRaw = readText(primaryCard);
    const tech = primaryRaw ? extractGenreProseTechniques(primaryRaw) : null;
    if (tech) {
      genreProseTech = tech;
      genreProseTechName = path.basename(primaryCard, '.md');
    }
  }

  const genrePackLines = matchedCards.length
    ? matchedCards
        .map(
          ([card, level], i) => {
            const base = path.basename(card);
            const deployed = isDeployedPack(base);
            const sectionHint =
              i === 0
                ? (genreProseTech ? ' (chỉ dùng mục 4 và 5; đã chèn sẵn bên dưới, không cần đọc lại cả file)' : ' (viết chính văn chỉ xem mục 4 và 5)')
                : ' (ưu tiên gói chính, gói phụ chỉ đối chiếu mục 4–5 khi cần)';
            const undeployedHint = deployed ? '' : ' (môi trường chưa deploy nếu không thấy đường dẫn tương đối thì dùng phần đã chèn sẵn bên dưới)';
            return `Gói thể loại ${i === 0 ? 'chính' : 'phụ'}: agent-references/genre-styles/${base} (độ tin cậy ${level})${sectionHint}${undeployedHint}`;
          }
        )
        .join('\n')
    : `${SLOT_MARK} Phiên chính đọc truyện rồi điền duy nhất một tên gói thể loại chính thức vào mục "Gói thể loại tham chiếu" trong thiet-lap/dinh-vi-the-loai.md, sau đó dựng lại gói nhiệm vụ`;

  let proseSliceText = null;
  let proseSliceSource = null;
  let benchGuardrailsText = null;
  let benchGuardrailsName = null;
  const bench = !noBenchmark ? findBenchmarkStyleFile(project) : null;
  if (primaryBench) {
    const bStyleRaw = bench && !primaryCrossGenre.cross ? readText(bench.file) : '';
    const guardrails = extractBenchmarkGuardrails(primaryBench.dir, bStyleRaw, outlineToneHint, { compact: true });
    if (guardrails) {
      benchGuardrailsText = guardrails;
      benchGuardrailsName = primaryBench.name;
    }
  }
  if (customStyle) {
    const ownSlices = extractProseSlices(readText(styleFile), chapter, 2, {
      allowUnheadedFence: !bench || primaryCrossGenre.cross,
    });
    if (ownSlices) {
      proseSliceText = ownSlices;
      proseSliceSource = `đoạn neo từ văn phong truyện (${styleFile})`;
    }
  }
  if (!proseSliceText && bench && !primaryCrossGenre.cross) {
    const benchSlices = extractProseSlices(readText(bench.file), chapter, 2);
    if (benchSlices) {
      proseSliceText = benchSlices;
      proseSliceSource = `đoạn neo văn phong từ truyện mẫu chính "${bench.name}" (${bench.file})`;
    }
  } else if (bench && primaryCrossGenre.cross) {
    report.push(
      `Cách ly văn phong truyện mẫu chính: "${bench.name}" (${primaryCrossGenre.reason}), đã bỏ qua lát cắt văn phong và mẫu đối thoại truyện mẫu`
    );
  }
  if (!proseSliceText && matchedCards.length) {
    const primaryCard = matchedCards[0][0];
    proseSliceText = extractProseSlices(readText(primaryCard), chapter, 2);
    if (proseSliceText) proseSliceSource = `đoạn mẫu sẵn có trong gói thể loại "${path.basename(primaryCard, '.md')}"`;
  }
  if (genreProseTech) {
    report.push(`Kỹ thuật chính văn gói thể loại: đã chèn mục 4 của "${genreProseTechName}" (bỏ qua mục 1–3)`);
  }
  if (proseSliceText) {
    report.push(`Neo ngữ cảm: đã chèn (nguồn: ${proseSliceSource})`);
  } else {
    report.push('Neo ngữ cảm: chưa rút được đoạn mẫu nào (hãy bổ sung 1–2 đoạn từ truyện này, gói thể loại hoặc truyện mẫu chính hợp lệ)');
  }
  if (benchGuardrailsText) {
    report.push(`Điểm cần tránh truyện mẫu chính: đã chèn neo nhịp gọn từ "${benchGuardrailsName}"`);
  }

  const timelineAnchorRaw = recentTimelineAnchors(project);
  let timelineAnchor = null;
  if (timelineAnchorRaw && timelineAnchorRaw.error) {
    errors.push(`Lỗi trạng thái theo dõi: ${timelineAnchorRaw.error}`);
    report.push(`Trạng thái theo dõi: lỗi (${timelineAnchorRaw.error})`);
  } else if (timelineAnchorRaw) {
    timelineAnchor = timelineAnchorRaw;
    report.push(`Neo thời gian gần đây: đã chèn ${timelineAnchor.count} mục (≤${TIMELINE_ANCHOR_MAX_CHARS} ký tự)`);
  }

  const entityState = !errors.length ? recallEntityStateContext(project, chapter, outlineText, unitBlock) : null;
  if (entityState) {
    const s = entityState.stats;
    const summaryParts = [
      s.characters ? `${s.characters} nhân vật xuất hiện${s.returning ? ` (${s.returning} nhân vật lâu chưa gặp)` : ''}` : '',
      s.foreshadow ? `${s.foreshadow} phục bút liên quan/sắp hạn` : '',
      s.relations ? `${s.relations} quan hệ` : '',
      s.settings ? `${s.settings} thiết lập liên quan` : '',
    ].filter(Boolean);
    report.push(`Tổng hợp nhân vật và thiết lập chương này: đã tự chèn ${summaryParts.join(', ')}`);
  }

  parts.push(
    `——— Ý định chương này (một câu) ———\n${SLOT_MARK}`,
    `——— Yêu cầu lượt này của tác giả ———\n${SLOT_MARK} Khoảng số từ, việc bắt buộc xảy ra, cấm xảy ra, điểm dừng bút và yêu cầu cuối chương; không có ghi "Không".`,
    slotRecall,
    ...(goldenBench
      ? [
          `——— Tham chiếu 3 chương vàng từ truyện mẫu chính "${primaryBench.name}" (Chương ${goldenBench.chapter}, chỉ học cách nhập cuộc và móc câu, cấm chép tên/tình tiết) ———\n${goldenBench.text}`,
        ]
      : []),
    `——— Gói thể loại chương này ———\n${genrePackLines}`,
    ...(genreProseTech
      ? [
          `——— Kỹ thuật chính văn gói thể loại (${genreProseTechName} · Mục 4) ———\n${genreProseTech}`,
        ]
      : []),
    ...(proseSliceText
      ? [
          `——— Đoạn neo ngữ cảm (chỉ học nối câu tự nhiên, nhịp ngắn-dài và đẩy đối thoại, cấm chép tên/thoại/tình tiết) ———\n${proseSliceText}`,
        ]
      : []),
    ...(benchGuardrailsText
      ? [
          `——— Điểm cần tránh và cách viết từ truyện mẫu chính "${benchGuardrailsName}" (chỉ học nhịp và kỹ thuật, cấm chép tên riêng/tình tiết) ———\n${benchGuardrailsText}`,
        ]
      : []),
    ...(timelineAnchor
      ? [
          `——— Neo thời gian gần đây (mốc thời gian tương đối như "tối qua / hôm qua" phải đối chiếu bảng này) ———\n${timelineAnchor.text}`,
        ]
      : []),
    ...(entityState
      ? [
          `——— Nhắc nhở nhân vật, phục bút và thiết lập chương này (tự lọc theo dàn ý, cấm viết lộ sớm) ———\n${entityState.text}`,
        ]
      : []),
    `——— Ghi chú nhanh chương này ———\n${SLOT_MARK} Lọc từ \`theo-doi/ngu-canh.md\`: cam kết chương kế, rủi ro liền mạch, điều cấm cấp tập (ở trên đã chèn sẵn nhân vật và phục bút sắp hạn, ở đây chỉ bù phần còn sót, không thả sự thật chưa lộ bên phía tác giả).`,
    `——— Nhân vật liên quan ———\n${SLOT_MARK} Liệt kê thẻ nhân vật vẫn cần đọc bổ sung (những người đã có gần đây và giọng điệu ở trên không lặp lại).`
  );

  if (matchedCards.length) {
    const named = matchedCards
      .map(([card, level], i) => `${i === 0 ? 'chính' : 'phụ'} ${card} (độ tin cậy ${level})`)
      .join('; ');
    report.push(`Gói thể loại: đã nạp theo đăng ký ${named}`);
  } else {
    report.push('Gói thể loại: chưa chọn hoặc tên không hợp lệ, phiên chính hãy bổ sung rồi dựng lại');
  }
  if (hasLegacyCard) {
    parts.push(
      `——— Thẻ nhắc thể loại bản cũ (tùy chọn bổ sung) ———\nTruyện có sẵn ${legacyCardPath}, có thể tham khảo thêm; nếu xung đột gói thể loại thì ưu tiên yêu cầu tác giả và thiet-lap/van-phong.md.`
    );
  }
  parts.push(
    `——— Thiết lập bắt buộc đọc ———\n${SLOT_MARK} Chép thẳng nguyên câu thiết lập cần dùng cho chương này (trích dẫn trực tiếp trong dàn ý + thuật ngữ/quy trình/mốc số liệu ngầm); không có ghi "Không".`
  );

  const { decided, cut } = authorDecided(project);
  if (decided) {
    const note = cut
      ? `\n(Vượt ${AUTHOR_DECIDED_CHARS} ký tự nên đã cắt bớt, đọc nốt trong mục "Tác giả đã chốt" của ${path.join(project, 'thiet-lap', 'dinh-vi-the-loai.md')})`
      : '';
    parts.push(
      `——— Tác giả đã chốt (quyết định riêng của truyện này, cao hơn trí nhớ tác giả; nếu mâu thuẫn dàn ý thì theo dàn ý và báo trong tóm tắt bàn giao) ———\n${decided}${note}`
    );
    report.push(`Tác giả đã chốt: đã chèn${cut ? ' (bị cắt vì dài, cần đọc thêm file gốc)' : ''}`);
  } else {
    report.push('Tác giả đã chốt: không có hoặc đang trống trong định vị thể loại, chưa chèn');
  }

  const { lines: memLines, missed, skipped, error: memoryError } = queryAuthorMemory(project);
  let memoryBlock;
  if (memoryError) {
    memoryBlock = `${SLOT_MARK} Script truy vấn trí nhớ tác giả bị lỗi (${memoryError}); hãy chạy query prose_style + story_design thủ công theo author-memory.md rồi điền vào, không có ghi "Không"`;
    report.push(`Trí nhớ tác giả: truy vấn lỗi — ${memoryError}; phiên chính tự tra thủ công`);
  } else {
    memoryBlock = memLines.length ? memLines.join('\n') : 'Không';
    report.push(
      memLines.length || missed.length ? `Trí nhớ tác giả: đã chèn ${memLines.length} mục` : 'Trí nhớ tác giả: không có mục active liên quan'
    );
  }
  if (missed.length) {
    const shown = missed
      .slice(0, MISSED_SHOWN)
      .map(([itemId, summary]) => `"${summary || itemId}"`)
      .join(', ');
    const more = missed.length > MISSED_SHOWN ? ' v.v.' : '';
    report.push(
      `Trí nhớ tác giả: vượt ngân sách nên chương này bỏ sót ${missed.length} mục (${missed.map(([i]) => i).join(', ')}); cuối chương báo nguyên ý này cho tác giả: ` +
        `Có ${missed.length} thói quen viết bạn đã lưu chưa đưa vào chương này: ${shown}${more}; nói "dọn trí nhớ tác giả" để gộp các mục gần nghĩa hoặc hạ mức ưu tiên.`
    );
  }
  if (Object.keys(skipped).length && !memoryError) {
    const named = Object.entries(skipped)
      .map(([k, v]) => `${k === 'genre' ? 'Thể loại' : 'Quy trình'}: ${v.join(', ')}`)
      .join('; ');
    memoryBlock += `\n${SLOT_MARK} Còn trí nhớ tác giả giới hạn phạm vi chưa tự tra (${named}): nếu áp dụng thì truyền --genre / --workflow tra bổ sung`;
    report.push(`Trí nhớ tác giả: còn phạm vi chưa tự tra (${named}), phiên chính tự cân nhắc`);
  }
  const paraRhythmRule = usesRelaxedParagraphs(project)
    ? '1. Giữ toan tính nội tâm và lời kể tự nhiên: thể loại thoáng có thể viết đoạn trung bình ~40–50 từ, tránh dồn quá 75 từ; tách riêng đoạn hành động / đối thoại / phản ứng, kỵ dấu chấm phẩy kiểu văn viết.\n'
    : '1. Giữ toan tính nội tâm và lời kể tự nhiên: đa số đoạn 1–2 câu, tách riêng hành động / đối thoại / phản ứng, tránh nhiều đoạn dài liên tiếp và tránh dấu chấm phẩy kiểu văn viết.\n';
  parts.push(
    `——— Sở thích tác giả (thói quen viết đã lưu, ưu tiên thấp, không ép gồng khớp từng dòng) ———\n${memoryBlock}`,
    '——— Ranh giới cứng khi viết ———\n' +
      paraRhythmRule +
      '2. Đối thoại ngắn va thẳng vào nhau (có thể liền 3–6 lượt không xen dẫn chuyện, tránh diễn văn dài dòng), hạn chế nhồi tiểu tác lặp như nâng chén, chạm tay áo, không ngẩng đầu.\n' +
      '3. Chỉ giữ đạo cụ/vật chứng đổi cục diện và 1–2 con số thật, cắt tả áo quần hay cảnh trống vô ích; phản diện phải phản đòn theo tư lợi riêng.\n' +
      '4. Cảnh đinh diễn đủ 4 nhịp (mầm mống → phản ứng đầu → tăng áp cản trở → lật bài và phản ứng tầng hai); chương đời thường/chuyển tiếp được miễn.\n' +
      '5. Viết xong bắt buộc rà lỗi liền mạch: ① số ngày/đếm ngược khớp dòng thời gian; ② đạo cụ, sổ sách, câu thoại nối đúng chương trước, không tự mọc ra vật chưa gài; ③ nhất quán góc nhìn giới hạn, nhân vật có mặt và thường thức thời đại/ngành nghề.',
    'Phân công kiểm tra: người viết lo bố cục, phủ đủ dàn ý và tự rà định dạng; khâu chất lượng của phiên chính lo khử mùi AI theo ngữ cảnh và quét file lần cuối.',
    'Tuân thủ thiết luật 1–8 và giao thức gọi của bạn (ranh giới dàn ý, hình dạng chính văn, ba cấp xử lý chi tiết phát sinh, ba phụ lục bàn giao).',
    `Bám mục tiêu số từ trong dàn ý; viết trọn cả chương một lượt, ghi thẳng ra đường dẫn đầu ra (file tạm chỉ để trong ${chapterWorkDir(project, chapter)}, không ghi /tmp); không tự chia định mức từng nút.`
  );

  if (errors.length) {
    return { prompt: null, errors };
  }
  return { prompt: `${parts.join('\n\n')}\n`, errors: [] };
}

const USAGE = 'Cách dùng: node build_writer_prompt.js --project DIR --chapter N [--out [FILE]] [--allow-gap]\n';

function parseCliArgs(argv) {
  const args = { project: null, chapter: null, out: null, allowGap: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      return { help: true };
    } else if (token === '--allow-gap') {
      args.allowGap = true;
    } else if (token === '--project') {
      if (i + 1 >= argv.length) return { error: '--project cần một giá trị' };
      args.project = argv[++i];
    } else if (token.startsWith('--project=')) {
      args.project = token.slice('--project='.length);
    } else if (token === '--chapter') {
      if (i + 1 >= argv.length) return { error: '--chapter cần một số nguyên' };
      const raw = argv[++i];
      if (!/^-?\d+$/.test(raw)) return { error: `--chapter không hợp lệ: ${raw}` };
      args.chapter = Number(raw);
    } else if (token.startsWith('--chapter=')) {
      const raw = token.slice('--chapter='.length);
      if (!/^-?\d+$/.test(raw)) return { error: `--chapter không hợp lệ: ${raw}` };
      args.chapter = Number(raw);
    } else if (token === '--out') {
      if (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        args.out = argv[++i];
      } else {
        args.out = '';
      }
    } else if (token.startsWith('--out=')) {
      args.out = token.slice('--out='.length);
    } else {
      return { error: `Tham số không nhận diện được: ${token}` };
    }
  }
  if (!args.project) return { error: 'Thiếu tham số bắt buộc --project' };
  if (args.chapter === null) return { error: 'Thiếu tham số bắt buộc --chapter' };
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  if (args.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (args.error) {
    process.stderr.write(`Lỗi: ${args.error}\n`);
    return 2;
  }
  if (args.chapter < 1) {
    process.stderr.write('Lỗi: --chapter phải lớn hơn 0\n');
    return 2;
  }
  let project = realOrResolve(args.project);
  if (!isDir(project)) {
    process.stderr.write(`Thư mục dự án không tồn tại: ${project}\n`);
    return 2;
  }
  try {
    project = resolveBookDir(project);
  } catch (err) {
    if (err instanceof WordcountError) {
      process.stderr.write(`${err.message}\n`);
      return 2;
    }
    throw err;
  }

  const report = [];
  const { prompt, errors } = build(project, args.chapter, report, { allowGap: args.allowGap });
  const genreWarning = prompt === null ? null : genreCardWarning(project);
  if (genreWarning) process.stderr.write(`${genreWarning}\n`);
  if (prompt === null) {
    process.stderr.write('Dừng lắp ráp prompt; hãy sửa dữ liệu rồi chạy lại (không tự ghép tay):\n');
    for (const item of errors) {
      process.stderr.write(`  - ${item}\n`);
    }
    return 2;
  }

  const outlineHit = findOutlineFile(path.join(project, 'dan-y'), args.chapter);
  const rawOutline = outlineHit ? readText(outlineHit.file) || '' : '';
  const slicedOutline = outlineHit && outlineHit.fromRangeFile ? extractChapterSlice(rawOutline, args.chapter) || '' : rawOutline;
  const title = outlineHit ? extractTitle(slicedOutline, args.chapter) : null;
  if (title) {
    const proseDir = path.join(project, 'chuong');
    const ownChapterRe = new RegExp(`^chuong-0*${args.chapter}(?:[-_ .]|\\.md$)`, 'i');
    const clashes = isDir(proseDir)
      ? fs
          .readdirSync(proseDir)
          .filter((n) => n.endsWith(`_${title}.md`) && !ownChapterRe.test(n))
          .sort()
      : [];
    report.push(`Kiểm tra tên chương: "${title}"${clashes.length ? ` trùng với ${clashes.join(', ')}` : ' không trùng'}`);
  }

  if (args.out !== null) {
    const out = args.out ? args.out : path.join(chapterWorkDir(project, args.chapter), 'writer_prompt.md');
    try {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, prompt.replace(/\r\n/g, '\n'), 'utf8');
    } catch (err) {
      process.stderr.write(`Ghi file lưu nháp thất bại: ${out} (${err.message})\n`);
      return 2;
    }
    report.push(`Đã lưu: ${out}`);
  }

  process.stdout.write(prompt);
  process.stdout.write(`\n${'='.repeat(60)}\n`);
  process.stdout.write('Phía trên là nội dung prompt (ngoài ô trống giữ nguyên từng chữ). Phần dưới không đưa vào prompt:\n\n');
  for (const item of report) {
    process.stdout.write(`- ${item}\n`);
  }
  const slotCount = prompt.split(SLOT_MARK).length - 1;
  process.stdout.write(`- Ô trống cần điền: ${slotCount} (tìm ${SLOT_MARK})\n`);
  process.stdout.write(`- Độ dài khung prompt: ${Array.from(prompt).length} ký tự\n`);
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  build,
  selectedGenreCards,
  genreCardWarning,
  isPrimaryBenchmarkCrossGenre,
  queryAuthorMemory,
  sliceGenrePack,
  extractGenreProseTechniques,
  findPrimaryBenchmarkDir,
  findSecondaryBenchmarkDirs,
  benchmarkRegistry,
  extractMarkdownSection,
  parseMarkdownTables,
  cleanBulletLines,
  trimCap,
  scoreOverlap,
  extractBenchmarkSceneProgression,
  extractBenchmarkPlotRecall,
  extractBenchmarkStyleMetrics,
  extractBenchmarkEmotionAlternation,
  extractBenchmarkGoldenQuotes,
  extractBenchmarkGuardrails,
  extractSecondaryBenchmarkHints,
  extractGoldenChapterBenchmark,
  extractProseSlices,
  findBenchmarkStyleFile,
  recallEntityStateContext,
  readText,
  isFile,
  isDir,
  main,
};

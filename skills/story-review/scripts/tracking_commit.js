#!/usr/bin/env node
'use strict';
/**
 * Duy trì một trạng thái truyện có cấu trúc duy nhất và các file Markdown hiển thị tự động.
 *
 * Mô hình ngôn ngữ cung cấp JSON ngữ nghĩa gọn nhẹ. Công cụ này xác thực và hợp nhất
 * trong bộ nhớ, render toàn bộ view phụ, sau đó ghi nguyên tử `_tracking-state.json`
 * cuối cùng làm điểm commit duy nhất. Khóa theo dự án giúp tuần tự hóa các tiến trình
 * ghi đồng thời trước khi kiểm tra phiên bản sửa đổi và số từ.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const wordcountCore = require('./wordcount_core.js');

const INPUT_SCHEMA_VERSION = 1;
const TRACKING_SCHEMA_VERSION = 4;
const VIEW_HARD_CAP_BYTES = 65536;
const DELTA_TARGET_BYTES = 2048;
const DELTA_MAX_BYTES = 3584;
const CONTEXT_TARGET_BYTES = 8192;
const CONTEXT_MAX_BYTES = 12288;
const SNAPSHOT_TARGET_BYTES = 16384;
const SNAPSHOT_MAX_BYTES = VIEW_HARD_CAP_BYTES;
const SNAPSHOT_ITEM_MAX_BYTES = 600;
const DRAFT_INLINE_SNAPSHOTS_MAX_BYTES = 16384;
const ACTIVE_CHARACTER_MAX = 20;

const CONTEXT_HEADINGS = [
  '## Vị trí hiện tại',
  '## Ràng buộc dài hạn',
  '## Trạng thái nhân vật cốt lõi',
  '## Phục bút đang mở',
  '## Tóm tắt ba chương gần nhất',
  '## Cam kết chương kế',
  '## Rủi ro liền mạch',
];
const FORESHADOW_STATUSES = ['Đã gài', 'Đã thu hồi', 'Hết hạn', 'Từ bỏ'];
const FORESHADOW_IMPORTANCE = ['Cao', 'Trung', 'Thấp'];
const REVEAL_STATUSES = ['Chưa tiết lộ', 'Tiết lộ một phần', 'Đã tiết lộ'];

const ACTION_ALIASES = {
  add: 'upsert', new: 'upsert', create: 'upsert', update: 'upsert', plant: 'upsert',
  advance: 'upsert', resolve: 'upsert', insert: 'upsert',
  'thêm': 'upsert', 'gài': 'upsert', 'cập nhật': 'upsert', 'đẩy tiến': 'upsert', 'thu hồi': 'upsert',
  remove: 'delete', 'xóa': 'delete',
};
const FORESHADOW_ACTION_STATUS = {
  resolve: 'Đã thu hồi', 'thu hồi': 'Đã thu hồi',
  advance: 'Đã gài', 'đẩy tiến': 'Đã gài',
};
const FORESHADOW_KEY_ALIASES = {
  planned_chapter: 'planned_resolution_chapter',
  planned_payoff_chapter: 'planned_resolution_chapter',
  payoff_chapter: 'planned_resolution_chapter',
  resolution_chapter: 'planned_resolution_chapter',
  resolve_chapter: 'planned_resolution_chapter',
  plant_chapter: 'planted_chapter',
  planted: 'planted_chapter',
  description: 'summary',
  content: 'summary',
};
const TIMELINE_KEY_ALIASES = {
  time: 'story_time',
  fact: 'objective_fact',
  reveal: 'reveal_status',
};
const INVALID_FILE_CHARS = /[<>:"/\\|?*\x00-\x1f]/;
const FORESHADOW_ID = /^F\d{3,}$/;
const SNAPSHOT_TEXT_FIELDS = ['identity', 'location', 'goal', 'state'];
const SNAPSHOT_LIST_FIELDS = ['abilities_resources', 'relationships', 'knowledge', 'open_threads'];
const EVENT_ID = /^E\d{3,}$/;
const WINDOWS_RESERVED_NAMES = new Set([
  'CON', 'PRN', 'AUX', 'NUL',
  'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9',
  'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9',
]);
const RETIRED_TRACKING_PATHS = [
  '_tracking-meta.json',
  'tom-tat-giai-doan.md',
  'trang-thai-nhan-vat.md',
  'dong-thoi-gian.md',
  'tom-tat',
  'dong-thoi-gian/su-kien.json',
];
const RETIRED_ARCHIVE_DIR = '_luu-tru-theo-doi-cu';

const RECOUNT_HINT =
  'Khi chỉnh sửa hãy dùng `storyctl.js chapter commit` (ngoài biên dùng `chapter accept-current-length`) ' +
  'của story-long-write để gửi cùng giao dịch, script sẽ đếm lại số từ và dọn thư mục tạm của chương';

const DRAFT_LIMITS = {
  'delta.result': 160,
  'character_changes[].change': 120,
  'foreshadow_changes[].summary': 120,
  'timeline_events[].objective_fact / reader_knowledge': 160,
  'context.position.story_time / scene': 80,
  'character_snapshots.*.identity / location': 80,
  'character_snapshots.*.goal / state': 100,
  'character_snapshots.*.item_list': 200,
  snapshot_single_file_bytes: 21500,
  chapter_log_target_bytes: DELTA_TARGET_BYTES,
  chapter_log_soft_max_bytes: DELTA_MAX_BYTES,
};

const RECORD_SECTIONS = {
  'Biến đổi nhân vật': 'character_changes',
  'Biến đổi phục bút': 'foreshadow_changes',
  'Thời gian và tiết lộ': 'timeline_events',
  'Ràng buộc liền mạch': 'constraints',
  'Mục ngưng dùng chương này': 'retired',
};

const _SLEEP_ARR = new Int32Array(new SharedArrayBuffer(4));
function sleepMs(ms) {
  Atomics.wait(_SLEEP_ARR, 0, 0, ms);
}

class TrackingError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TrackingError';
  }
}

function requireCondition(condition, message) {
  if (!condition) {
    throw new TrackingError(message);
  }
}

function wordcountValue(fn, ...args) {
  try {
    return fn(...args);
  } catch (err) {
    if (err instanceof wordcountCore.WordcountError) {
      throw new TrackingError(err.message);
    }
    throw err;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asMapping(value, label) {
  requireCondition(isPlainObject(value), `${label} phải là JSON object`);
  return value;
}

function asList(value, label) {
  requireCondition(Array.isArray(value), `${label} phải là JSON array`);
  return value;
}

function asInt(value, label, { minimum = 0 } = {}) {
  requireCondition(Number.isInteger(value), `${label} phải là số nguyên`);
  requireCondition(value >= minimum, `${label} phải >= ${minimum}`);
  return value;
}

function asChapter(value, label, { minimum = 1 } = {}) {
  let candidate = value;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (/^[0-9０-９]+$/.test(trimmed)) {
      const ascii = trimmed.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
      candidate = Number(ascii);
    }
  }
  return asInt(candidate, label, { minimum });
}

function withAliases(row, aliases) {
  const out = { ...row };
  for (const [alias, canonical] of Object.entries(aliases)) {
    if (Object.prototype.hasOwnProperty.call(out, alias) && !Object.prototype.hasOwnProperty.call(out, canonical)) {
      out[canonical] = out[alias];
      delete out[alias];
    }
  }
  return out;
}

function byteSize(text) {
  return Buffer.byteLength(text, 'utf8');
}

function charLen(text) {
  return Array.from(text).length;
}

let _softWarnings = null;

function addSoftWarning(message) {
  if (_softWarnings !== null && !_softWarnings.includes(message)) {
    _softWarnings.push(message);
  }
}

function lengthHint(label, text, maxBytes) {
  const size = byteSize(text);
  const chars = charLen(text);
  const allowed = Math.max(1, Math.floor((maxBytes * chars) / size));
  return `${label} vượt ${maxBytes} byte (hiện ${chars} ký tự, khuyến nghị khoảng ${allowed} ký tự; không chặn commit)`;
}

function cleanText(value, label, { allowEmpty = false, maxBytes = 768, hardMaxBytes = null } = {}) {
  requireCondition(typeof value === 'string', `${label} phải là chuỗi`);
  const cleaned = value.replace(/\|/g, '｜').trim().replace(/\s+/g, ' ');
  requireCondition(allowEmpty || Boolean(cleaned), `${label} không được để rỗng`);
  if (hardMaxBytes !== null) {
    requireCondition(byteSize(cleaned) <= hardMaxBytes, `${label} vượt giới hạn cứng ${hardMaxBytes} byte`);
  }
  if (maxBytes !== null && byteSize(cleaned) > maxBytes) {
    addSoftWarning(lengthHint(label, cleaned, maxBytes));
  }
  return cleaned;
}

function normalizeAction(value, label, { allowDelete }) {
  let action = cleanText(value, label, { maxBytes: 24 });
  const lowered = action.toLowerCase();
  action = ACTION_ALIASES[lowered] || lowered;
  const allowed = allowDelete ? ['upsert', 'delete'] : ['upsert'];
  requireCondition(allowed.includes(action), `${label} không hợp lệ: chỉ dùng ${allowed.join(' hoặc ')}`);
  return action;
}

function requireKnownKeys(mapping, allowed, label) {
  const unknown = Object.keys(mapping).filter((k) => !allowed.has(k)).sort();
  requireCondition(
    unknown.length === 0,
    `${label} chứa trường không hỗ trợ: ${unknown.join(', ')} (chỉ nhận: ${[...allowed].sort().join(', ')})`
  );
}

function cleanStringList(value, label, { maximum = null, itemMaxBytes = 384 } = {}) {
  const values = asList(value, label);
  if (maximum !== null && values.length > maximum) {
    addSoftWarning(`${label} có ${values.length} mục (khuyến nghị tối đa ${maximum} mục; không chặn commit)`);
  }
  return values.map((item, index) => cleanText(item, `${label}[${index}]`, { maxBytes: itemMaxBytes }));
}

function safeFileComponent(value, label) {
  const name = cleanText(value, label, { maxBytes: 180, hardMaxBytes: 180 }).normalize('NFC');
  requireCondition(!INVALID_FILE_CHARS.test(name), `${label} chứa ký tự không hợp lệ cho tên file`);
  requireCondition(name !== '.' && name !== '..' && !name.endsWith('.') && !name.endsWith(' '), `${label} không phải tên file an toàn`);
  const stem = name.split('.')[0].toUpperCase();
  requireCondition(!WINDOWS_RESERVED_NAMES.has(stem), `${label} là tên hệ thống bị cấm trên Windows`);
  return name;
}

function portableNameKey(name) {
  return name.normalize('NFC').toLowerCase();
}

function emit(text, { error = false } = {}) {
  const stream = error ? process.stderr : process.stdout;
  stream.write(`${text}\n`);
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (isPlainObject(value)) {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeysDeep(value[key]);
    }
    return out;
  }
  return value;
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    return JSON.parse(text);
  } catch (err) {
    throw new TrackingError(`Không đọc được JSON ${filePath}: ${err.message}`);
  }
}

function jsonPayload(document) {
  return `${JSON.stringify(sortKeysDeep(document), null, 2)}\n`;
}

function exists(filePath) {
  try {
    fs.statSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function isDir(filePath) {
  try {
    return fs.statSync(filePath).isDirectory();
  } catch {
    return false;
  }
}

function atomicWriteText(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  let mode = 0o644;
  try {
    mode = fs.statSync(filePath).mode & 0o777;
  } catch {
    mode = 0o644;
  }
  const base = path.basename(filePath);
  let tmpPath = null;
  let fd = null;
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const suffix = crypto.randomBytes(6).toString('hex');
    const candidate = path.join(dir, `.${base}.${suffix}.tmp`);
    try {
      fd = fs.openSync(candidate, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY, 0o600);
      tmpPath = candidate;
      break;
    } catch (err) {
      if (err && err.code === 'EEXIST') continue;
      throw err;
    }
  }
  if (fd === null || tmpPath === null) {
    throw new TrackingError(`Không tạo được file tạm cho ${filePath}`);
  }
  try {
    const normalized = payload.replace(/\r\n/g, '\n');
    fs.writeSync(fd, Buffer.from(normalized, 'utf8'));
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    try {
      fs.chmodSync(tmpPath, mode);
    } catch {
      // Bỏ qua trên Windows
    }
    fs.renameSync(tmpPath, filePath);
    tmpPath = null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
    if (tmpPath !== null) {
      try {
        fs.rmSync(tmpPath, { force: true });
      } catch {
        // ignore
      }
    }
  }
}

const _hooks = { atomicWriteText };

function writeIfChanged(filePath, payload) {
  try {
    if (fs.readFileSync(filePath, 'utf8') === payload) {
      return;
    }
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }
  _hooks.atomicWriteText(filePath, payload);
}

function trackingRoot(project) {
  return path.join(path.resolve(String(project)), 'theo-doi');
}

function statePath(project) {
  return path.join(trackingRoot(project), '_tracking-state.json');
}

function withProjectWriteLock(project, fn, { timeoutSeconds = 10.0 } = {}) {
  const tracking = trackingRoot(project);
  fs.mkdirSync(tracking, { recursive: true });
  const lockPath = path.join(tracking, '.tracking-commit.lock');
  const deadline = performance.now() + timeoutSeconds * 1000;
  let fd = null;
  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY, 0o644);
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        if (performance.now() >= deadline) {
          throw new TrackingError(
            'Khóa ghi theo dõi đang bận hoặc bị treo; hãy thử lại hoặc xóa theo-doi/.tracking-commit.lock sau khi chắc chắn không còn tiến trình commit nào'
          );
        }
        sleepMs(50);
        continue;
      }
      throw err;
    }
  }
  try {
    fs.writeSync(fd, Buffer.from(`pid=${process.pid}\n`, 'ascii'));
    fs.fsyncSync(fd);
    return fn();
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // ignore
    }
    try {
      fs.unlinkSync(lockPath);
    } catch (err) {
      if (!err || err.code !== 'ENOENT') {
        // ignore
      }
    }
  }
}

function padChapter(chapter) {
  const s = String(chapter);
  return s.padStart(Math.max(3, s.length), '0');
}

function deltaPath(tracking, chapter) {
  return path.join(tracking, 'nhat-ky-chuong', `chuong-${padChapter(chapter)}.md`);
}

function chapterWorkDir(project, chapter) {
  return path.join(String(project), '.story', 'work', `chuong-${padChapter(chapter)}`);
}

function findRetiredTrackingPaths(tracking) {
  const found = RETIRED_TRACKING_PATHS.filter((rel) => exists(path.join(tracking, rel)));
  if (isDir(tracking)) {
    const baselines = fs
      .readdirSync(tracking)
      .filter((name) => /^moc-den-chuong-.*\.md$/i.test(name))
      .sort();
    found.push(...baselines);
  }
  return found;
}

function requireNoRetiredTrackingPaths(tracking) {
  const found = findRetiredTrackingPaths(tracking);
  requireCondition(found.length === 0, `Không còn hỗ trợ các file theo dõi cũ: ${found.join(', ')}`);
}

const MANAGED_EMPTY_SUBDIRS = new Set(['nhat-ky-chuong', 'trang-thai-nhan-vat', 'dong-thoi-gian']);

function findPreexistingTrackingEntries(tracking) {
  if (!isDir(tracking)) return [];
  return fs
    .readdirSync(tracking)
    .filter((name) => {
      if (name === RETIRED_ARCHIVE_DIR || name === '.tracking-commit.lock' || name.endsWith('.lock')) {
        return false;
      }
      if (MANAGED_EMPTY_SUBDIRS.has(name)) {
        const full = path.join(tracking, name);
        if (isDir(full) && fs.readdirSync(full).length === 0) {
          return false;
        }
      }
      return true;
    })
    .sort();
}

function archiveRetiredTrackingPaths(tracking) {
  const preexisting = findPreexistingTrackingEntries(tracking);
  if (!preexisting.length) return [];
  const archive = path.join(tracking, RETIRED_ARCHIVE_DIR);
  for (const relative of preexisting) {
    requireCondition(
      !exists(path.join(archive, relative)),
      `theo-doi/${RETIRED_ARCHIVE_DIR}/${relative} đã tồn tại; hãy dời đi trước khi khởi tạo`
    );
  }
  for (const relative of preexisting) {
    const target = path.join(archive, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(path.join(tracking, relative), target);
  }
  return preexisting;
}

function bothBlank(position) {
  return ['story_time', 'scene'].every(
    (key) => typeof position[key] === 'string' && position[key].trim() === ''
  );
}

function validatePosition(value, label = 'context.position') {
  const position = asMapping(value, label);
  requireKnownKeys(position, new Set(['volume', 'volume_start_chapter', 'story_time', 'scene']), label);
  requireCondition(
    !bothBlank(position),
    `${label}.story_time và ${label}.scene không được đều rỗng: hãy điền nơi chương này kết thúc`
  );
  return {
    volume: safeFileComponent(position.volume, `${label}.volume`),
    volume_start_chapter: asInt(position.volume_start_chapter, `${label}.volume_start_chapter`, { minimum: 1 }),
    story_time: cleanText(position.story_time, `${label}.story_time`, { maxBytes: 240 }),
    scene: cleanText(position.scene, `${label}.scene`, { maxBytes: 240 }),
  };
}

function joinedText(value) {
  if (Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string')) {
    return value.join('; ');
  }
  return value;
}

function asTextList(value) {
  return typeof value === 'string' && value.trim() ? [value] : value;
}

function normalizeSnapshot(value, label) {
  const raw = asMapping(value, label);
  const snapshot = {};
  for (const [key, item] of Object.entries(raw)) {
    if (SNAPSHOT_TEXT_FIELDS.includes(key)) {
      snapshot[key] = joinedText(item);
    } else if (SNAPSHOT_LIST_FIELDS.includes(key)) {
      snapshot[key] = asTextList(item);
    } else {
      snapshot[key] = item;
    }
  }
  requireKnownKeys(
    snapshot,
    new Set(['identity', 'location', 'goal', 'state', 'abilities_resources', 'relationships', 'knowledge', 'open_threads']),
    label
  );
  return {
    identity: cleanText(snapshot.identity, `${label}.identity`, { maxBytes: 240 }),
    location: cleanText(snapshot.location, `${label}.location`, { maxBytes: 240 }),
    goal: cleanText(snapshot.goal, `${label}.goal`, { maxBytes: 300 }),
    state: cleanText(snapshot.state, `${label}.state`, { maxBytes: 300 }),
    abilities_resources: cleanStringList(snapshot.abilities_resources ?? [], `${label}.abilities_resources`, {
      itemMaxBytes: SNAPSHOT_ITEM_MAX_BYTES,
    }),
    relationships: cleanStringList(snapshot.relationships ?? [], `${label}.relationships`, {
      itemMaxBytes: SNAPSHOT_ITEM_MAX_BYTES,
    }),
    knowledge: cleanStringList(snapshot.knowledge ?? [], `${label}.knowledge`, {
      itemMaxBytes: SNAPSHOT_ITEM_MAX_BYTES,
    }),
    open_threads: cleanStringList(snapshot.open_threads ?? [], `${label}.open_threads`, {
      itemMaxBytes: SNAPSHOT_ITEM_MAX_BYTES,
    }),
  };
}

function normalizeSnapshots(value, label = 'character_snapshots') {
  const snapshots = asMapping(value, label);
  const normalized = {};
  const portableNames = new Set();
  for (const [rawName, rawSnapshot] of Object.entries(snapshots)) {
    const name = safeFileComponent(rawName, `${label} tên nhân vật`);
    const key = portableNameKey(name);
    requireCondition(!portableNames.has(key), `${label} chứa tên nhân vật trùng khác hoa/thường: ${name}`);
    portableNames.add(key);
    normalized[name] = normalizeSnapshot(rawSnapshot, `${label}.${name}`);
  }
  return normalized;
}

function renderSnapshot(name, snapshot, throughChapter, revision) {
  const section = (title, values) => [
    `## ${title}`,
    ...(values.length ? values : ['Không']).map((item) => `- ${item}`),
    '',
  ];
  const lines = [
    `# ${name} | Trạng thái hiện tại`,
    '',
    `- Trạng thái sửa đổi: ${revision}`,
    `- Tính đến chương: Chương ${throughChapter}`,
    `- Thân phận: ${snapshot.identity}`,
    `- Vị trí: ${snapshot.location}`,
    `- Mục tiêu hiện tại: ${snapshot.goal}`,
    `- Trạng thái thân/tâm: ${snapshot.state}`,
    '',
    ...section('Năng lực và tài nguyên', snapshot.abilities_resources),
    ...section('Quan hệ then chốt', snapshot.relationships),
    ...section('Thông tin đã biết', snapshot.knowledge),
    ...section('Đầu mối chưa khép', snapshot.open_threads),
  ];
  const payload = `${lines.join('\n').replace(/\s+$/, '')}\n`;
  const size = byteSize(payload);
  if (size > SNAPSHOT_MAX_BYTES) {
    const chars = charLen(payload);
    const allowed = Math.max(1, Math.floor((SNAPSHOT_MAX_BYTES * chars) / size));
    const counts = [
      ['Năng lực và tài nguyên', snapshot.abilities_resources],
      ['Quan hệ then chốt', snapshot.relationships],
      ['Thông tin đã biết', snapshot.knowledge],
      ['Đầu mối chưa khép', snapshot.open_threads],
    ]
      .map(([title, values]) => `${title}: ${values.length} mục`)
      .join(', ');
    throw new TrackingError(
      `Ảnh chụp nhân vật ${name} (${size} byte) vượt giới hạn cứng ${SNAPSHOT_MAX_BYTES} byte` +
        ` (hiện ${chars} ký tự, tối đa khoảng ${allowed} ký tự; hiện có: ${counts}. ` +
        `Diễn biến từng chương đã lưu trong nhat-ky-chuong/, ảnh chụp chỉ giữ trạng thái và mục còn hiệu lực đến chương hiện tại)`
    );
  }
  return payload;
}

function normalizeForeshadowChange(value, label, { allowDelete, throughChapter }) {
  const row = withAliases(asMapping(value, label), FORESHADOW_KEY_ALIASES);
  requireKnownKeys(
    row,
    new Set(['action', 'id', 'summary', 'planted_chapter', 'planned_resolution_chapter', 'status', 'importance']),
    label
  );
  const rawAction = row.action !== undefined ? row.action : 'upsert';
  const action = normalizeAction(rawAction, `${label}.action`, { allowDelete });
  const identifier = cleanText(row.id, `${label}.id`, { maxBytes: 24 });
  requireCondition(FORESHADOW_ID.test(identifier), `${label}.id phải có dạng F001`);
  if (action === 'delete') {
    return { action, id: identifier };
  }
  const impliedKey = String(rawAction).trim().replace(/\s+/g, ' ').toLowerCase();
  const implied = FORESHADOW_ACTION_STATUS[impliedKey];
  if (implied !== undefined) {
    if (row.status === undefined || row.status === null || row.status === '') {
      row.status = implied;
    }
    const right = implied === 'Đã thu hồi' ? 'đã thu hồi thì ghi status=Đã thu hồi' : 'chỉ đẩy tiến chưa thu hồi thì ghi status=Đã gài';
    requireCondition(
      row.status === implied,
      `${label}.action=${rawAction} mâu thuẫn với status=${row.status}: ${right}; nếu không phải thì đổi action thành upsert và ghi đúng trạng thái`
    );
  }
  const plantedChapter = asChapter(row.planted_chapter, `${label}.planted_chapter`);
  requireCondition(plantedChapter <= throughChapter, `${label}.planted_chapter không được ở tương lai`);
  const plannedRaw = row.planned_resolution_chapter;
  const plannedChapter =
    plannedRaw === undefined || plannedRaw === null || plannedRaw === ''
      ? null
      : asChapter(plannedRaw, `${label}.planned_resolution_chapter`);
  requireCondition(
    plannedChapter === null || plannedChapter >= plantedChapter,
    `${label}.planned_resolution_chapter không được trước planted_chapter`
  );
  const status = cleanText(row.status, `${label}.status`, { maxBytes: 32 });
  const importance = cleanText(row.importance, `${label}.importance`, { maxBytes: 16 });
  requireCondition(
    FORESHADOW_STATUSES.includes(status),
    `${label}.status phải là một trong (${FORESHADOW_STATUSES.map((s) => `'${s}'`).join(', ')})`
  );
  requireCondition(
    FORESHADOW_IMPORTANCE.includes(importance),
    `${label}.importance phải là một trong (${FORESHADOW_IMPORTANCE.map((s) => `'${s}'`).join(', ')})`
  );
  return {
    action,
    id: identifier,
    summary: cleanText(row.summary, `${label}.summary`, { maxBytes: 360 }),
    planted_chapter: plantedChapter,
    planned_resolution_chapter: plannedChapter,
    status,
    importance,
  };
}

function normalizeForeshadowState(value, lastChapter) {
  const rows = asMapping(value, 'tracking state.foreshadow');
  const normalized = {};
  for (const [rawId, rawRow] of Object.entries(rows)) {
    const identifier = cleanText(rawId, 'tracking state.foreshadow ID', { maxBytes: 24 });
    const row = asMapping(rawRow, `tracking state.foreshadow.${identifier}`);
    requireKnownKeys(
      row,
      new Set(['id', 'summary', 'planted_chapter', 'planned_resolution_chapter', 'status', 'importance', 'updated_chapter']),
      `tracking state.foreshadow.${identifier}`
    );
    requireCondition(row.id === identifier, `tracking state.foreshadow.${identifier}.id không khớp với khóa`);
    const payload = { action: 'upsert' };
    for (const [k, v] of Object.entries(row)) {
      if (k !== 'updated_chapter') payload[k] = v;
    }
    const change = normalizeForeshadowChange(payload, `tracking state.foreshadow.${identifier}`, {
      allowDelete: false,
      throughChapter: lastChapter,
    });
    delete change.action;
    const updated = asInt(row.updated_chapter, `tracking state.foreshadow.${identifier}.updated_chapter`, { minimum: 1 });
    requireCondition(updated <= lastChapter, `Phục bút ${identifier} cập nhật vượt quá chương hiện tại`);
    change.updated_chapter = updated;
    normalized[identifier] = change;
  }
  return normalized;
}

function renderForeshadow(rows, revision) {
  const lines = [
    '# Trạng thái phục bút hiện tại',
    '',
    `> Trạng thái sửa đổi: ${revision}. Mỗi ID chỉ giữ một dòng trạng thái hiện tại; lịch sử biến đổi xem trong \`nhat-ky-chuong/\`.`,
    '',
    '| ID | Nội dung | Chương gài | Dự kiến thu hồi | Trạng thái | Mức độ | Chương sửa gần nhất |',
    '|---|---|---:|---:|---|---|---:|',
  ];
  for (const identifier of Object.keys(rows).sort()) {
    const row = rows[identifier];
    const planned = row.planned_resolution_chapter ? `Chương ${row.planned_resolution_chapter}` : '—';
    lines.push(
      `| ${identifier} | ${row.summary} | Chương ${row.planted_chapter} | ${planned} | ` +
        `${row.status} | ${row.importance} | Chương ${row.updated_chapter} |`
    );
  }
  const payload = `${lines.join('\n')}\n`;
  const size = byteSize(payload);
  requireCondition(
    size <= VIEW_HARD_CAP_BYTES,
    `Bảng phục bút (${size} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte`
  );
  return payload;
}

function normalizeTimelineChange(value, label, { allowDelete, throughChapter }) {
  const event = withAliases(asMapping(value, label), TIMELINE_KEY_ALIASES);
  requireKnownKeys(
    event,
    new Set(['action', 'id', 'story_time', 'objective_fact', 'reader_knowledge', 'reveal_status', 'reveal_chapter', 'characters']),
    label
  );
  const action = normalizeAction(event.action !== undefined ? event.action : 'upsert', `${label}.action`, { allowDelete });
  const identifier = cleanText(event.id, `${label}.id`, { maxBytes: 24 });
  requireCondition(EVENT_ID.test(identifier), `${label}.id phải có dạng E001`);
  if (action === 'delete') {
    return { action, id: identifier };
  }
  const revealStatus = cleanText(event.reveal_status, `${label}.reveal_status`, { maxBytes: 32 });
  requireCondition(
    REVEAL_STATUSES.includes(revealStatus),
    `${label}.reveal_status phải là một trong (${REVEAL_STATUSES.map((s) => `'${s}'`).join(', ')})`
  );
  const revealRaw = event.reveal_chapter;
  const revealChapter =
    revealRaw === undefined || revealRaw === null || revealRaw === ''
      ? null
      : asChapter(revealRaw, `${label}.reveal_chapter`);
  if (revealStatus === 'Chưa tiết lộ') {
    requireCondition(
      revealChapter === null,
      `${label} không được điền chương tiết lộ tương lai vào sự kiện đã xảy ra`
    );
  } else {
    requireCondition(revealChapter !== null, `${label}.reveal_chapter bắt buộc điền khi đã tiết lộ`);
    requireCondition(revealChapter <= throughChapter, `${label}.reveal_chapter không được ở tương lai`);
  }
  return {
    action,
    id: identifier,
    story_time: cleanText(event.story_time, `${label}.story_time`, { maxBytes: 240 }),
    objective_fact: cleanText(event.objective_fact, `${label}.objective_fact`, { maxBytes: 480 }),
    reader_knowledge: cleanText(event.reader_knowledge, `${label}.reader_knowledge`, { maxBytes: 480 }),
    reveal_status: revealStatus,
    reveal_chapter: revealChapter,
    characters: cleanStringList(event.characters ?? [], `${label}.characters`, { maximum: 12, itemMaxBytes: 120 }),
  };
}

function normalizeTimelineState(value, lastChapter) {
  const events = asMapping(value, 'tracking state.timeline');
  const normalized = {};
  for (const [rawId, rawEvent] of Object.entries(events)) {
    const identifier = cleanText(rawId, 'tracking state.timeline ID', { maxBytes: 24 });
    const event = asMapping(rawEvent, `tracking state.timeline.${identifier}`);
    requireKnownKeys(
      event,
      new Set([
        'id', 'story_time', 'objective_fact', 'reader_knowledge', 'reveal_status', 'reveal_chapter',
        'characters', 'first_recorded_chapter', 'updated_chapter',
      ]),
      `tracking state.timeline.${identifier}`
    );
    requireCondition(event.id === identifier, `tracking state.timeline.${identifier}.id không khớp với khóa`);
    const payload = { action: 'upsert' };
    for (const [k, v] of Object.entries(event)) {
      if (k !== 'first_recorded_chapter' && k !== 'updated_chapter') payload[k] = v;
    }
    const change = normalizeTimelineChange(payload, `tracking state.timeline.${identifier}`, {
      allowDelete: false,
      throughChapter: lastChapter,
    });
    delete change.action;
    const first = asInt(event.first_recorded_chapter, `tracking state.timeline.${identifier}.first_recorded_chapter`, { minimum: 1 });
    const updated = asInt(event.updated_chapter, `tracking state.timeline.${identifier}.updated_chapter`, { minimum: 1 });
    requireCondition(first <= lastChapter, `Sự kiện dòng thời gian ${identifier} bắt đầu sau chương hiện tại`);
    requireCondition(updated <= lastChapter, `Sự kiện dòng thời gian ${identifier} cập nhật sau chương hiện tại`);
    change.first_recorded_chapter = first;
    change.updated_chapter = updated;
    normalized[identifier] = change;
  }
  return normalized;
}

function renderTimelineViews(events, revision) {
  const authorLines = [
    '# Dòng thời gian — Sự thật tác giả biết',
    '',
    `> Trạng thái sửa đổi: ${revision}. Đối chiếu chuẩn giữa sự thật khách quan và nhận thức của độc giả; kế hoạch tiết lộ tương lai vẫn để trong dàn ý.`,
    '',
    '| ID | Chương ghi nhận đầu | Thời điểm truyện | Sự thật khách quan | Nhận thức hiện tại của độc giả | Trạng thái tiết lộ | Chương tiết lộ thực tế |',
    '|---|---:|---|---|---|---|---:|',
  ];
  const readerLines = [
    '# Dòng thời gian — Thông tin độc giả đã biết',
    '',
    `> Trạng thái sửa đổi: ${revision}. Chỉ ghi những gì độc giả đã biết hoặc tin tính đến chương hiện tại, không lộ sự thật phía tác giả.`,
    '',
    '| ID | Nhận thức hiện tại của độc giả | Tính đến chương |',
    '|---|---|---:|',
  ];
  for (const identifier of Object.keys(events).sort()) {
    const event = events[identifier];
    const reveal = event.reveal_chapter ? `Chương ${event.reveal_chapter}` : '—';
    const characters = (event.characters || []).join(', ');
    const objective = event.objective_fact + (characters ? ` (liên quan: ${characters})` : '');
    authorLines.push(
      `| ${identifier} | Chương ${event.first_recorded_chapter} | ${event.story_time} | ${objective} | ` +
        `${event.reader_knowledge} | ${event.reveal_status} | ${reveal} |`
    );
    readerLines.push(`| ${identifier} | ${event.reader_knowledge} | Chương ${event.updated_chapter} |`);
  }
  const author = `${authorLines.join('\n')}\n`;
  const reader = `${readerLines.join('\n')}\n`;
  requireCondition(
    byteSize(author) <= VIEW_HARD_CAP_BYTES,
    `Dòng thời gian tác giả (${byteSize(author)} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte`
  );
  requireCondition(
    byteSize(reader) <= VIEW_HARD_CAP_BYTES,
    `Dòng thời gian độc giả (${byteSize(reader)} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte`
  );
  return { author, reader };
}

function validateContextInput(value, { includeInitialFields }) {
  const context = asMapping(value, 'context');
  const allowed = new Set(['position', 'long_term_constraints', 'active_character_names', 'continuity_risks']);
  if (includeInitialFields) {
    allowed.add('recent_chapters');
    allowed.add('next_chapter_commitments');
  }
  requireKnownKeys(context, allowed, 'context');
  const activeNames = asList(context.active_character_names ?? [], 'context.active_character_names').map(
    (name, idx) => safeFileComponent(name, `context.active_character_names[${idx}]`)
  );
  const normalized = {
    position: validatePosition(context.position),
    long_term_constraints: cleanStringList(context.long_term_constraints ?? [], 'context.long_term_constraints', {
      maximum: 6,
    }),
    active_character_names: activeNames,
    continuity_risks: cleanStringList(context.continuity_risks ?? [], 'context.continuity_risks', { maximum: 5 }),
  };
  if (normalized.active_character_names.length > ACTIVE_CHARACTER_MAX) {
    addSoftWarning(
      `context.active_character_names có ${normalized.active_character_names.length} nhân vật` +
        ` (khuyến nghị tối đa ${ACTIVE_CHARACTER_MAX}; không chặn commit)`
    );
  }
  const keySet = new Set(normalized.active_character_names.map(portableNameKey));
  requireCondition(
    keySet.size === normalized.active_character_names.length,
    'context.active_character_names có tên nhân vật trùng khác hoa/thường'
  );
  if (includeInitialFields) {
    const recent = asList(context.recent_chapters ?? [], 'context.recent_chapters').map((rawItem, idx) => {
      const item = asMapping(rawItem, `context.recent_chapters[${idx}]`);
      requireKnownKeys(item, new Set(['chapter', 'summary']), `context.recent_chapters[${idx}]`);
      return {
        chapter: asInt(item.chapter, `context.recent_chapters[${idx}].chapter`, { minimum: 1 }),
        summary: cleanText(item.summary, `context.recent_chapters[${idx}].summary`, { maxBytes: 360 }),
      };
    });
    if (recent.length > 3) {
      addSoftWarning(`context.recent_chapters có ${recent.length} mục (khuyến nghị tối đa 3; không chặn commit)`);
    }
    normalized.recent_chapters = recent;
    normalized.next_chapter_commitments = cleanStringList(
      context.next_chapter_commitments ?? [],
      'context.next_chapter_commitments',
      { maximum: 5 }
    );
  }
  return normalized;
}

function activeForeshadowLines(rows) {
  const importance = Object.fromEntries(FORESHADOW_IMPORTANCE.map((v, i) => [v, i]));
  const candidates = Object.values(rows).filter((row) => row.status === 'Đã gài');
  candidates.sort((a, b) => {
    const imp = importance[a.importance] - importance[b.importance];
    if (imp !== 0) return imp;
    const pa = a.planned_resolution_chapter || 1e12;
    const pb = b.planned_resolution_chapter || 1e12;
    if (pa !== pb) return pa - pb;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return candidates.slice(0, 8).map((row) => {
    const planned = row.planned_resolution_chapter ? `Chương ${row.planned_resolution_chapter}` : 'chưa chốt chương thu';
    return `${row.id} | ${row.summary} | gài Ch.${row.planted_chapter} | ${planned} | ${row.importance}`;
  });
}

function renderContext(state) {
  const context = state.context;
  const position = context.position;
  const currentChapter = state.last_committed_chapter === 0 ? 'Chưa mở chương' : `Chương ${state.last_committed_chapter}`;
  const characterLines = context.active_character_names.map(
    (name) =>
      `${name} | ${state.characters[name].identity} | ${state.characters[name].state} | Mục tiêu: ${state.characters[name].goal}`
  );
  const sections = [
    [
      '## Vị trí hiện tại',
      [
        `Chương hiện tại: ${currentChapter}`,
        `Tập: ${position.volume} (bắt đầu từ Chương ${position.volume_start_chapter})`,
        `Thời điểm truyện: ${position.story_time}`,
        `Bối cảnh: ${position.scene}`,
      ],
    ],
    ['## Ràng buộc dài hạn', context.long_term_constraints],
    ['## Trạng thái nhân vật cốt lõi', characterLines],
    ['## Phục bút đang mở', activeForeshadowLines(state.foreshadow)],
    ['## Tóm tắt ba chương gần nhất', context.recent_chapters.map((item) => `Chương ${item.chapter} | ${item.summary}`)],
    ['## Cam kết chương kế', context.next_chapter_commitments],
    ['## Rủi ro liền mạch', context.continuity_risks],
  ];
  const lines = [
    `# Ngữ cảnh liền mạch viết tiếp — ${state.book_title}`,
    '',
    `> Trạng thái sửa đổi: ${state.state_revision}. Thẻ ngữ cảnh viết tiếp tính đến chương hiện tại, chỉ giữ trạng thái liền mạch thật sự cần cho chương sau.`,
    '',
  ];
  for (const [heading, values] of sections) {
    lines.push(heading);
    for (const val of values.length ? values : ['Không']) {
      lines.push(`- ${val}`);
    }
    lines.push('');
  }
  const payload = `${lines.join('\n').replace(/\s+$/, '')}\n`;
  const headings = payload.split('\n').filter((line) => line.startsWith('## '));
  const headingsMatch =
    headings.length === CONTEXT_HEADINGS.length && headings.every((h, idx) => h === CONTEXT_HEADINGS[idx]);
  requireCondition(headingsMatch, 'Tiêu đề 7 mục sinh ra cho ngu-canh.md không khớp lược đồ chuẩn');
  const contextSize = byteSize(payload);
  requireCondition(
    contextSize <= VIEW_HARD_CAP_BYTES,
    `Thẻ ngữ cảnh (${contextSize} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte`
  );
  return payload;
}

function normalizeDelta(value, { throughChapter, snapshots, existingCoreNames }) {
  const delta = asMapping(value, 'delta');
  requireKnownKeys(
    delta,
    new Set([
      'result', 'character_changes', 'foreshadow_changes', 'timeline_events', 'constraints',
      'next_chapter_commitments', 'retired_context_items', 'retired_characters',
    ]),
    'delta'
  );
  const retiredCharacters = asList(delta.retired_characters ?? [], 'delta.retired_characters').map((name, idx) =>
    safeFileComponent(name, `delta.retired_characters[${idx}]`)
  );
  const retiredKeys = retiredCharacters.map(portableNameKey);
  requireCondition(
    retiredKeys.length === new Set(retiredKeys).size,
    'delta.retired_characters chứa nhân vật trùng lặp'
  );
  const retiring = new Set(retiredKeys);
  const characterChanges = [];
  const rawChanges = asList(delta.character_changes ?? [], 'delta.character_changes');
  for (let index = 0; index < rawChanges.length; index += 1) {
    const change = asMapping(rawChanges[index], `delta.character_changes[${index}]`);
    requireKnownKeys(change, new Set(['name', 'change']), `delta.character_changes[${index}]`);
    const name = safeFileComponent(change.name, `delta.character_changes[${index}].name`);
    const existing = existingCoreNames.get(portableNameKey(name));
    const isCore = Object.prototype.hasOwnProperty.call(snapshots, name) || existing !== undefined;
    requireCondition(
      !isCore || Object.prototype.hasOwnProperty.call(snapshots, name) || retiring.has(portableNameKey(name)),
      `Nhân vật cốt lõi ${name} có thay đổi nhưng thiếu snapshot hiện tại: hãy lấy snapshot "${name}" trong current_snapshots ` +
        `(hoặc snapshot_files/${name}.json), sửa thành trạng thái cuối chương này rồi đặt vào character_snapshots`
    );
    characterChanges.push({
      name,
      change: cleanText(change.change, `delta.character_changes[${index}].change`, { maxBytes: 360 }),
    });
  }
  const charKeys = characterChanges.map((item) => portableNameKey(item.name));
  requireCondition(
    charKeys.length === new Set(charKeys).size,
    'delta.character_changes chứa nhân vật trùng lặp'
  );
  const foreshadowChanges = asList(delta.foreshadow_changes ?? [], 'delta.foreshadow_changes').map((raw, idx) =>
    normalizeForeshadowChange(raw, `delta.foreshadow_changes[${idx}]`, { allowDelete: true, throughChapter })
  );
  const timelineEvents = asList(delta.timeline_events ?? [], 'delta.timeline_events').map((raw, idx) =>
    normalizeTimelineChange(raw, `delta.timeline_events[${idx}]`, { allowDelete: true, throughChapter })
  );
  requireCondition(
    new Set(foreshadowChanges.map((item) => item.id)).size === foreshadowChanges.length,
    'delta.foreshadow_changes chứa ID trùng lặp'
  );
  requireCondition(
    new Set(timelineEvents.map((item) => item.id)).size === timelineEvents.length,
    'delta.timeline_events chứa ID trùng lặp'
  );
  const changedNames = new Set(characterChanges.map((item) => item.name));
  requireCondition(
    Object.keys(snapshots).every((name) => changedNames.has(name)),
    'character_snapshots phải chứa đúng các nhân vật cốt lõi có thay đổi trong giao dịch này'
  );
  return {
    result: cleanText(delta.result, 'delta.result', { maxBytes: 480 }),
    character_changes: characterChanges,
    foreshadow_changes: foreshadowChanges,
    timeline_events: timelineEvents,
    constraints: cleanStringList(delta.constraints ?? [], 'delta.constraints', { maximum: 6 }),
    next_chapter_commitments: cleanStringList(delta.next_chapter_commitments ?? [], 'delta.next_chapter_commitments', {
      maximum: 5,
    }),
    retired_context_items: cleanStringList(delta.retired_context_items ?? [], 'delta.retired_context_items', {
      maximum: 11,
    }),
    retired_characters: retiredCharacters,
  };
}

function renderCommitments(commitments) {
  if (commitments.some((item) => item.includes(';'))) {
    return ['- Cam kết chương kế:', ...commitments.map((item) => `  - ${item}`)];
  }
  return [`- Cam kết chương kế: ${commitments.join('; ') || 'Không'}`];
}

function renderDelta(chapter, title, delta, coreNames) {
  const lines = [
    `# Chương ${padChapter(chapter)} · ${title}`,
    `- Kết quả: ${delta.result}`,
    ...renderCommitments(delta.next_chapter_commitments),
    '',
    '## Biến đổi nhân vật',
  ];
  if (delta.character_changes.length) {
    for (const item of delta.character_changes) {
      lines.push(`- ${item.name}｜${coreNames.has(item.name) ? 'Cốt lõi' : 'Tạm thời'}｜${item.change}`);
    }
  } else {
    lines.push('- Không');
  }
  lines.push('', '## Biến đổi phục bút');
  if (delta.foreshadow_changes.length) {
    for (const item of delta.foreshadow_changes) {
      if (item.action === 'delete') {
        lines.push(`- ${item.id}｜Xóa đăng ký hiện tại`);
      } else {
        const planned = item.planned_resolution_chapter ? `Chương ${item.planned_resolution_chapter}` : 'chưa chốt';
        lines.push(`- ${item.id}｜${item.status}｜${item.summary}｜Thu hồi: ${planned}`);
      }
    }
  } else {
    lines.push('- Không');
  }
  lines.push('', '## Thời gian và tiết lộ');
  if (delta.timeline_events.length) {
    for (const item of delta.timeline_events) {
      if (item.action === 'delete') {
        lines.push(`- ${item.id}｜Xóa đăng ký hiện tại`);
      } else {
        lines.push(
          `- ${item.id}｜${item.story_time}｜Sự thật: ${item.objective_fact}｜` +
            `Độc giả: ${item.reader_knowledge}｜${item.reveal_status}`
        );
      }
    }
  } else {
    lines.push('- Không');
  }
  lines.push('', '## Ràng buộc liền mạch');
  if (delta.constraints.length) {
    for (const item of delta.constraints) lines.push(`- ${item}`);
  } else {
    lines.push('- Không');
  }
  const retired = [
    ...(delta.retired_context_items || []),
    ...(delta.retired_characters || []).map((name) => `Trạng thái nhân vật: ${name}`),
  ];
  if (retired.length) {
    lines.push('', '## Mục ngưng dùng chương này');
    for (const item of retired) lines.push(`- ${item}`);
  }
  const payload = `${lines.join('\n')}\n`;
  const size = byteSize(payload);
  if (size > VIEW_HARD_CAP_BYTES) {
    const longest = lines
      .filter((line) => line.startsWith('- '))
      .sort((a, b) => charLen(b) - charLen(a))
      .slice(0, 3);
    const chars = charLen(payload);
    const allowed = Math.floor((VIEW_HARD_CAP_BYTES * chars) / size);
    const summary = longest
      .map((line) => `${Array.from(line).slice(2, 22).join('')}... (${charLen(line) - 2} ký tự)`)
      .join('; ');
    throw new TrackingError(
      `Nhật ký chương (${size} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte (hiện ${chars} ký tự, ` +
        `an toàn tối đa ~${allowed} ký tự; các dòng dài nhất: ${summary})`
    );
  }
  return payload;
}

function normalizeWordcountRecords(value, lastChapter) {
  const records = asMapping(value, 'tracking state.wordcount_records');
  const normalized = {};
  for (const [rawChapter, rawRecord] of Object.entries(records)) {
    requireCondition(/^[1-9]\d*$/.test(rawChapter), 'Khóa chương trong wordcount_records không hợp lệ');
    const chapter = Number(rawChapter);
    requireCondition(chapter <= lastChapter, 'Bản ghi số từ vượt quá chương commit gần nhất');
    normalized[rawChapter] = wordcountValue(wordcountCore.normalizeWordcountRecord, rawRecord);
  }
  return normalized;
}

function normalizeState(document) {
  const root = asMapping(document, 'tracking state');
  requireKnownKeys(
    root,
    new Set([
      'schema_version', 'book_title', 'last_committed_chapter', 'imported_through_chapter',
      'state_revision', 'context', 'characters', 'foreshadow', 'timeline', 'wordcount_records',
      'skipped_chapters',
    ]),
    'tracking state'
  );
  requireCondition(root.schema_version === TRACKING_SCHEMA_VERSION, `Phiên bản schema theo dõi không hỗ trợ (mong đợi schema_version=${TRACKING_SCHEMA_VERSION})`);
  const lastChapter = asInt(root.last_committed_chapter, 'tracking state.last_committed_chapter');
  const importedThrough = asInt(root.imported_through_chapter, 'tracking state.imported_through_chapter');
  requireCondition(importedThrough <= lastChapter, 'Mốc chương nhập vào vượt quá chương hiện tại');
  let skippedChapters = [];
  if (root.skipped_chapters !== undefined) {
    requireCondition(Array.isArray(root.skipped_chapters), 'tracking state.skipped_chapters phải là mảng');
    const seen = new Set();
    for (const item of root.skipped_chapters) {
      const ch = asInt(item, 'tracking state.skipped_chapters[]', { minimum: 1 });
      if (ch > importedThrough && ch < lastChapter) seen.add(ch);
    }
    skippedChapters = [...seen].sort((a, b) => a - b);
  }
  const context = validateContextInput(root.context, { includeInitialFields: true });
  requireCondition(
    context.position.volume_start_chapter <= Math.max(1, lastChapter),
    'context.position.volume_start_chapter vượt sau vị trí viết hiện tại'
  );
  const recentNumbers = context.recent_chapters.map((item) => item.chapter);
  const sortedRecent = [...recentNumbers].sort((a, b) => a - b);
  requireCondition(
    recentNumbers.every((n, i) => n === sortedRecent[i]),
    'context.recent_chapters phải xếp theo thứ tự tăng dần'
  );
  requireCondition(new Set(recentNumbers).size === recentNumbers.length, 'context.recent_chapters chứa chương trùng lặp');
  requireCondition(
    recentNumbers.every((ch) => ch <= lastChapter),
    'context.recent_chapters không được chứa chương tương lai'
  );
  const characters = normalizeSnapshots(root.characters ?? {}, 'tracking state.characters');
  for (const name of context.active_character_names) {
    requireCondition(
      Object.prototype.hasOwnProperty.call(characters, name),
      `Nhân vật cốt lõi đang hoạt động "${name}" chưa có snapshot hiện tại`
    );
  }
  const foreshadow = normalizeForeshadowState(root.foreshadow ?? {}, lastChapter);
  const timeline = normalizeTimelineState(root.timeline ?? {}, lastChapter);
  if (lastChapter === 0) {
    requireCondition(Object.keys(foreshadow).length === 0, 'Dự án ở chương 0 không được có phục bút đã gài');
    requireCondition(Object.keys(timeline).length === 0, 'Dự án ở chương 0 không được có sự kiện dòng thời gian');
  }
  const stateRevision = asInt(root.state_revision, 'tracking state.state_revision');
  const wordcountRecords = normalizeWordcountRecords(root.wordcount_records ?? {}, lastChapter);
  const normalized = {
    schema_version: TRACKING_SCHEMA_VERSION,
    book_title: cleanText(root.book_title, 'tracking state.book_title', { maxBytes: 240 }),
    last_committed_chapter: lastChapter,
    imported_through_chapter: importedThrough,
    state_revision: stateRevision,
    context,
    characters,
    foreshadow,
    timeline,
    wordcount_records: wordcountRecords,
  };
  if (skippedChapters.length) {
    normalized.skipped_chapters = skippedChapters;
  }
  return normalized;
}

function loadState(project) {
  const filePath = statePath(project);
  requireCondition(exists(filePath), 'tracking state is missing; run init first');
  return normalizeState(readJson(filePath));
}

function normalizeInitialDocument(document, warningsOut = null) {
  _softWarnings = [];
  let stateDoc;
  let warnings;
  try {
    stateDoc = _normalizeInitialDocument(document);
  } finally {
    warnings = _softWarnings;
    _softWarnings = null;
  }
  if (warningsOut) warningsOut.push(...warnings);
  return normalizeState(stateDoc);
}

function buildInitTemplate(project = null) {
  let bookTitle = 'Điền tên truyện';
  if (project) {
    try {
      const profile = path.join(path.resolve(String(project)), 'thiet-lap', 'dinh-vi-the-loai.md');
      if (exists(profile)) {
        const raw = fs.readFileSync(profile, 'utf8');
        const match = /^[ \t]*[-*+]?[ \t]*\**Tên truyện\**[ \t]*[:：][ \t]*(.+)$/im.exec(raw);
        if (match && !match[1].includes('{') && !match[1].includes('｛')) {
          const cleaned = match[1].replace(/[（(][^）)]*[）)]/g, '').trim().replace(/^[《"]|[》"]$/g, '');
          if (cleaned) bookTitle = cleaned;
        }
      }
    } catch {
      // Bỏ qua nếu không đọc được file định vị thể loại và dùng tên thư mục
    }
    if (bookTitle === 'Điền tên truyện') {
      const base = path.basename(path.resolve(String(project)));
      if (base && base !== '.' && base !== '..') bookTitle = base;
    }
  }
  return {
    schema_version: INPUT_SCHEMA_VERSION,
    book_title: bookTitle,
    last_chapter: 0,
    context: {
      position: {
        volume: 'Tập 1',
        volume_start_chapter: 1,
        story_time: 'Thời điểm mở đầu',
        scene: 'Bối cảnh mở đầu',
      },
      long_term_constraints: [],
      active_character_names: [],
      continuity_risks: [],
      recent_chapters: [],
      next_chapter_commitments: [],
    },
    character_snapshots: {},
    foreshadow: [],
    timeline_events: [],
  };
}

function collectInitSchemaIssues(root) {
  const issues = [];
  const allowedRoot = new Set([
    'schema_version', 'book_title', 'last_chapter', 'context', 'character_snapshots', 'foreshadow', 'timeline_events',
  ]);
  const unknownRoot = Object.keys(root).filter((k) => !allowedRoot.has(k)).sort();
  if (unknownRoot.length) {
    issues.push(`init input chứa trường không hỗ trợ: ${unknownRoot.join(', ')} (chỉ nhận: ${[...allowedRoot].sort().join(', ')})`);
  }
  if (!Object.prototype.hasOwnProperty.call(root, 'schema_version') || root.schema_version === undefined) {
    issues.push(`Thiếu trường bắt buộc schema_version (mong đợi ${INPUT_SCHEMA_VERSION})`);
  } else if (root.schema_version !== INPUT_SCHEMA_VERSION) {
    issues.push(`init input schema_version không hỗ trợ (mong đợi schema_version=${INPUT_SCHEMA_VERSION})`);
  }
  if (!Object.prototype.hasOwnProperty.call(root, 'book_title') || root.book_title === undefined) {
    issues.push('Thiếu trường bắt buộc book_title');
  } else if (typeof root.book_title !== 'string' || !root.book_title.trim()) {
    issues.push('book_title phải là chuỗi không rỗng');
  }
  if (!Object.prototype.hasOwnProperty.call(root, 'last_chapter') || root.last_chapter === undefined) {
    issues.push('Thiếu trường bắt buộc last_chapter (số nguyên >= 0)');
  } else if (!Number.isInteger(root.last_chapter)) {
    issues.push('last_chapter phải là số nguyên');
  } else if (root.last_chapter < 0) {
    issues.push('last_chapter phải >= 0');
  }
  if (!Object.prototype.hasOwnProperty.call(root, 'context') || root.context === undefined) {
    issues.push('Thiếu trường bắt buộc context');
  } else if (!isPlainObject(root.context)) {
    issues.push('context phải là JSON object');
  } else {
    const allowedContext = new Set([
      'position', 'long_term_constraints', 'active_character_names', 'continuity_risks',
      'recent_chapters', 'next_chapter_commitments',
    ]);
    const unknownContext = Object.keys(root.context).filter((k) => !allowedContext.has(k)).sort();
    if (unknownContext.length) {
      issues.push(`context chứa trường không hỗ trợ: ${unknownContext.join(', ')} (chỉ nhận: ${[...allowedContext].sort().join(', ')})`);
    }
    if (!Object.prototype.hasOwnProperty.call(root.context, 'position') || root.context.position === undefined) {
      issues.push('Thiếu trường bắt buộc context.position');
    } else if (!isPlainObject(root.context.position)) {
      issues.push('context.position phải là JSON object');
    } else {
      const pos = root.context.position;
      const allowedPos = new Set(['volume', 'volume_start_chapter', 'story_time', 'scene']);
      const unknownPos = Object.keys(pos).filter((k) => !allowedPos.has(k)).sort();
      if (unknownPos.length) {
        issues.push(`context.position chứa trường không hỗ trợ: ${unknownPos.join(', ')} (chỉ nhận: ${[...allowedPos].sort().join(', ')})`);
      }
      if (!Object.prototype.hasOwnProperty.call(pos, 'volume') || pos.volume === undefined) {
        issues.push('Thiếu trường bắt buộc context.position.volume');
      } else if (typeof pos.volume !== 'string' || !pos.volume.trim()) {
        issues.push('context.position.volume phải là chuỗi không rỗng');
      }
      if (!Object.prototype.hasOwnProperty.call(pos, 'volume_start_chapter') || pos.volume_start_chapter === undefined) {
        issues.push('Thiếu trường bắt buộc context.position.volume_start_chapter (số nguyên >= 1)');
      } else if (!Number.isInteger(pos.volume_start_chapter) || pos.volume_start_chapter < 1) {
        issues.push('context.position.volume_start_chapter phải là số nguyên >= 1');
      }
      const timeMissing = !Object.prototype.hasOwnProperty.call(pos, 'story_time') || pos.story_time === undefined;
      const sceneMissing = !Object.prototype.hasOwnProperty.call(pos, 'scene') || pos.scene === undefined;
      if (timeMissing) {
        issues.push('Thiếu trường bắt buộc context.position.story_time');
      } else if (typeof pos.story_time !== 'string' || !pos.story_time.trim()) {
        issues.push('context.position.story_time phải là chuỗi không rỗng');
      }
      if (sceneMissing) {
        issues.push('Thiếu trường bắt buộc context.position.scene');
      } else if (typeof pos.scene !== 'string' || !pos.scene.trim()) {
        issues.push('context.position.scene phải là chuỗi không rỗng');
      }
    }
  }
  return issues;
}

function _normalizeInitialDocument(document) {
  const root = asMapping(document, 'init input');
  const schemaIssues = collectInitSchemaIssues(root);
  if (schemaIssues.length) {
    throw new TrackingError(`${schemaIssues.join('; ')} (có thể dùng init-draft hoặc init --init-example để xem mẫu khởi tạo hợp lệ nhỏ nhất)`);
  }
  const lastChapter = asInt(root.last_chapter, 'last_chapter');
  const bookTitle = cleanText(root.book_title, 'book_title', { maxBytes: 240 });
  const context = validateContextInput(root.context, { includeInitialFields: true });
  const snapshots = normalizeSnapshots(root.character_snapshots ?? {});
  const foreshadow = {};
  const rawForeshadow = asList(root.foreshadow ?? [], 'foreshadow');
  for (let index = 0; index < rawForeshadow.length; index += 1) {
    const row = normalizeForeshadowChange(rawForeshadow[index], `foreshadow[${index}]`, {
      allowDelete: false,
      throughChapter: lastChapter,
    });
    requireCondition(!Object.prototype.hasOwnProperty.call(foreshadow, row.id), `Trùng ID phục bút ${row.id}`);
    delete row.action;
    row.updated_chapter = Math.max(1, lastChapter);
    foreshadow[row.id] = row;
  }
  const timeline = {};
  const rawTimeline = asList(root.timeline_events ?? [], 'timeline_events');
  for (let index = 0; index < rawTimeline.length; index += 1) {
    const event = normalizeTimelineChange(rawTimeline[index], `timeline_events[${index}]`, {
      allowDelete: false,
      throughChapter: lastChapter,
    });
    requireCondition(!Object.prototype.hasOwnProperty.call(timeline, event.id), `Trùng ID sự kiện dòng thời gian ${event.id}`);
    delete event.action;
    event.first_recorded_chapter = Math.max(1, lastChapter);
    event.updated_chapter = Math.max(1, lastChapter);
    timeline[event.id] = event;
  }
  return {
    schema_version: TRACKING_SCHEMA_VERSION,
    book_title: bookTitle,
    last_committed_chapter: lastChapter,
    imported_through_chapter: lastChapter,
    state_revision: 0,
    context,
    characters: snapshots,
    foreshadow,
    timeline,
    wordcount_records: {},
  };
}

function recountRevisedChapter(project, chapter, previous, drift) {
  const resolutions = ['within_user_band'];
  if (previous.resolution === 'accepted_current_length') {
    resolutions.push('accepted_current_length');
  }
  for (const resolution of resolutions) {
    try {
      return wordcountCore.buildProjectWordcountRecord(project, chapter, {
        resolution,
        authorRange: previous.author_range ?? null,
      });
    } catch (err) {
      if (err instanceof wordcountCore.WordcountError) continue;
      throw err;
    }
  }
  throw new TrackingError(`Chương ${chapter} (${drift.join(' và ')}) đã thay đổi và số từ ra khỏi khoảng tác giả; ${RECOUNT_HINT}`);
}

function normalizeTransaction(project, state, document, { allowGap = false, warningsOut = null } = {}) {
  _softWarnings = [];
  let transaction;
  let warnings;
  try {
    transaction = _normalizeTransaction(project, state, document, { allowGap });
  } finally {
    warnings = _softWarnings;
    _softWarnings = null;
  }
  if (warningsOut) warningsOut.push(...warnings);
  return transaction;
}

function _normalizeTransaction(project, state, document, { allowGap = false } = {}) {
  const root = asMapping(document, 'transaction');
  requireKnownKeys(
    root,
    new Set([
      'schema_version', 'mode', 'chapter', 'chapter_title', 'expected_state_revision',
      'delta', 'context', 'character_snapshots', 'wordcount',
    ]),
    'transaction'
  );
  requireCondition(root.schema_version === INPUT_SCHEMA_VERSION, `transaction schema_version không hỗ trợ (mong đợi schema_version=${INPUT_SCHEMA_VERSION})`);
  const mode = cleanText(root.mode, 'mode', { maxBytes: 24 });
  requireCondition(mode === 'append' || mode === 'revision', 'mode phải là append hoặc revision');
  const chapter = asInt(root.chapter, 'chapter', { minimum: 1 });
  const expectedRevision = asInt(root.expected_state_revision, 'expected_state_revision');
  const wordcountInput = root.wordcount;
  requireCondition(expectedRevision === state.state_revision, 'Trạng thái theo dõi đã thay đổi kể từ khi chuẩn bị giao dịch này');
  const last = state.last_committed_chapter;
  const skippedChapters = [];
  if (mode === 'append') {
    if (allowGap) {
      if (chapter > last + 1) {
        for (let gapCh = last + 1; gapCh < chapter; gapCh += 1) {
          skippedChapters.push(gapCh);
        }
        const skippedRange = chapter - 1 > last + 1 ? `Chương ${last + 1}-${chapter - 1}` : `Chương ${last + 1}`;
        addSoftWarning(
          `Commit nhảy chương: chương commit gần nhất là Chương ${last}, lần này commit thẳng Chương ${chapter} (đã bỏ qua ${skippedRange} và ghi vào skipped_chapters)`
        );
      } else if (chapter <= last) {
        const targetDelta = deltaPath(trackingRoot(project), chapter);
        requireCondition(
          chapter > state.imported_through_chapter && !exists(targetDelta),
          `Chương ${chapter} đã được commit rồi; hãy dùng mode=revision`
        );
        addSoftWarning(`Commit bù chương đã nhảy: chương commit gần nhất là Chương ${last}, lần này bù Chương ${chapter}`);
      }
    } else {
      requireCondition(
        chapter === last + 1,
        `Chương append phải là ${last + 1}, nhận được ${chapter} (nếu cố ý nhảy chương thì thêm --allow-gap)`
      );
    }
  } else {
    requireCondition(chapter <= last, `Không thể chỉnh sửa chương chưa viết (${chapter}); chương commit gần nhất là ${last}`);
  }
  const context = validateContextInput(root.context, { includeInitialFields: false });
  const snapshots = normalizeSnapshots(root.character_snapshots ?? {});
  const existingNames = new Map();
  for (const name of Object.keys(state.characters)) {
    existingNames.set(portableNameKey(name), name);
  }
  for (const name of Object.keys(snapshots)) {
    const existing = existingNames.get(portableNameKey(name));
    requireCondition(
      existing === undefined || existing === name,
      `Nhân vật ${name} trùng khác hoa/thường với nhân vật đã có ${existing}`
    );
  }
  const throughChapter = mode === 'append' ? Math.max(chapter, last) : last;
  const delta = normalizeDelta(root.delta, {
    throughChapter,
    snapshots,
    existingCoreNames: existingNames,
  });
  let wordcount = null;
  if (wordcountInput !== undefined && wordcountInput !== null) {
    wordcount = wordcountValue(wordcountCore.validateCurrentWordcountRecord, project, chapter, wordcountInput);
  } else if (mode === 'revision' && Object.prototype.hasOwnProperty.call(state.wordcount_records, String(chapter))) {
    const previous = state.wordcount_records[String(chapter)];
    let drift;
    try {
      drift = wordcountCore.wordcountRecordDrift(project, chapter, previous);
    } catch (err) {
      if (err instanceof wordcountCore.WordcountError) {
        throw new TrackingError(`Không đối chiếu được bản ghi số từ Chương ${chapter} (${err.message}); ${RECOUNT_HINT}`);
      }
      throw err;
    }
    if (drift.length) {
      wordcount = recountRevisedChapter(project, chapter, previous, drift);
    }
  }
  return {
    mode,
    chapter,
    title: cleanText(root.chapter_title, 'chapter_title', { maxBytes: 240 }),
    delta,
    context,
    snapshots,
    wordcount,
    skippedChapters,
  };
}

function checkpointRecord(change, chapter, previous, { keepFirstChapter = false } = {}) {
  const current = {};
  for (const [k, v] of Object.entries(change)) {
    if (k !== 'action') current[k] = v;
  }
  current.updated_chapter = Math.max(previous ? previous.updated_chapter : chapter, chapter);
  if (keepFirstChapter) {
    current.first_recorded_chapter = previous ? previous.first_recorded_chapter : chapter;
  }
  return current;
}

function mergeTransaction(state, transaction) {
  const nextState = deepClone(state);
  const chapter = transaction.chapter;
  if (transaction.mode === 'append') {
    nextState.last_committed_chapter = Math.max(state.last_committed_chapter, chapter);
  }
  const mergedSkipped = new Set(state.skipped_chapters || []);
  for (const gapCh of transaction.skippedChapters || []) {
    mergedSkipped.add(gapCh);
  }
  mergedSkipped.delete(chapter);
  if (mergedSkipped.size > 0) {
    nextState.skipped_chapters = [...mergedSkipped].sort((a, b) => a - b);
  } else {
    delete nextState.skipped_chapters;
  }
  nextState.state_revision += 1;
  Object.assign(nextState.characters, transaction.snapshots);
  if (transaction.wordcount !== null) {
    nextState.wordcount_records[String(chapter)] = transaction.wordcount;
  }

  const nextContext = transaction.context;
  const isRevision = transaction.mode === 'revision';
  requireCondition(
    !(isRevision && transaction.delta.retired_characters.length > 0),
    'retired_characters chỉ được commit ở giao dịch append, không dùng trong revision'
  );
  for (const name of transaction.delta.retired_characters) {
    requireCondition(
      Object.prototype.hasOwnProperty.call(nextState.characters, name),
      `Nhân vật rút lui "${name}" không có snapshot hiện tại`
    );
    requireCondition(
      !Object.prototype.hasOwnProperty.call(transaction.snapshots, name),
      `Nhân vật "${name}" không thể vừa rút lui vừa cập nhật snapshot trong cùng giao dịch`
    );
    requireCondition(
      !nextContext.active_character_names.includes(name),
      `Nhân vật rút lui "${name}" vẫn còn trong context.active_character_names`
    );
    delete nextState.characters[name];
  }

  const previousItems = new Set([
    ...state.context.long_term_constraints,
    ...state.context.continuity_risks,
  ]);
  const kept = new Set([
    ...nextContext.long_term_constraints,
    ...nextContext.continuity_risks,
  ]);
  const dropped = [...previousItems].filter((item) => !kept.has(item)).sort();
  const stillListed = [...new Set(transaction.delta.retired_context_items)].filter((item) => kept.has(item)).sort();
  requireCondition(
    stillListed.length === 0,
    'delta.retired_context_items liệt kê các mục vẫn còn nằm trong context; hãy xóa chúng khỏi context trước: ' +
      stillListed.join('; ')
  );
  const retiredSet = new Set(transaction.delta.retired_context_items);
  const undeclared = dropped.filter((item) => !retiredSet.has(item)).sort();
  requireCondition(
    undeclared.length === 0,
    'Các mục ngữ cảnh bị gỡ nhưng chưa khai trong delta.retired_context_items: ' +
      undeclared.join('; ') +
      ' (nếu cố ý bỏ/sửa mục cũ thì chép nguyên câu cũ vào delta.retired_context_items; nếu vô ý thì chạy draft kế thừa context hiện tại)'
  );
  transaction.delta.retired_context_items = dropped;

  for (const change of transaction.delta.foreshadow_changes) {
    if (change.action === 'delete') {
      delete nextState.foreshadow[change.id];
    } else {
      nextState.foreshadow[change.id] = checkpointRecord(change, chapter, nextState.foreshadow[change.id] || null);
    }
  }
  for (const change of transaction.delta.timeline_events) {
    if (change.action === 'delete') {
      delete nextState.timeline[change.id];
    } else {
      nextState.timeline[change.id] = checkpointRecord(change, chapter, nextState.timeline[change.id] || null, {
        keepFirstChapter: true,
      });
    }
  }

  const recentByChapter = new Map(state.context.recent_chapters.map((item) => [item.chapter, item]));
  if (recentByChapter.has(chapter) || transaction.mode === 'append') {
    recentByChapter.set(chapter, { chapter, summary: transaction.delta.result });
  }
  const recent = [...recentByChapter.values()].sort((a, b) => a.chapter - b.chapter).slice(-3);
  const currentLast = nextState.last_committed_chapter;
  const nextCommitments =
    (transaction.mode === 'append' && chapter >= currentLast) || chapter === currentLast
      ? transaction.delta.next_chapter_commitments
      : state.context.next_chapter_commitments;
  nextState.context = {
    ...nextContext,
    recent_chapters: recent,
    next_chapter_commitments: nextCommitments,
  };
  return normalizeState(nextState);
}

function renderViews(state) {
  const revision = state.state_revision;
  const views = {
    'ngu-canh.md': renderContext(state),
    'phuc-but.md': renderForeshadow(state.foreshadow, revision),
  };
  const { author, reader } = renderTimelineViews(state.timeline, revision);
  views['dong-thoi-gian/su-that-tac-gia.md'] = author;
  views['dong-thoi-gian/doc-gia-da-biet.md'] = reader;
  for (const [name, snapshot] of Object.entries(state.characters)) {
    views[`trang-thai-nhan-vat/${name}.md`] = renderSnapshot(name, snapshot, state.last_committed_chapter, revision);
  }
  return views;
}

function writeViews(tracking, views) {
  writeIfChanged(path.join(tracking, 'ngu-canh.md'), views['ngu-canh.md']);
  for (const relative of Object.keys(views).filter((p) => p !== 'ngu-canh.md').sort()) {
    writeIfChanged(path.join(tracking, relative), views[relative]);
  }
  const expectedCharFiles = new Set(
    Object.keys(views)
      .filter((rel) => rel.startsWith('trang-thai-nhan-vat/'))
      .map((rel) => path.basename(rel))
  );
  const charDir = path.join(tracking, 'trang-thai-nhan-vat');
  fs.mkdirSync(charDir, { recursive: true });
  for (const name of fs.readdirSync(charDir)) {
    if (name.endsWith('.md') && !expectedCharFiles.has(name)) {
      fs.unlinkSync(path.join(charDir, name));
    }
  }
}

function emitWarning(message, warningsOut = null) {
  if (warningsOut && !warningsOut.includes(message)) {
    warningsOut.push(message);
  }
  emit(`WARNING: ${message}`, { error: true });
}

function warnSizes(views, deltaPayload = null, warningsOut = null) {
  if (deltaPayload !== null) {
    const deltaSize = byteSize(deltaPayload);
    if (deltaSize > DELTA_MAX_BYTES) {
      emitWarning(
        `Nhật ký chương dài ${deltaSize} byte (mục tiêu <= ${DELTA_TARGET_BYTES} byte, giới hạn mềm <= ${DELTA_MAX_BYTES} byte; không chặn commit nhưng nên gọn lại ở chương sau)`,
        warningsOut
      );
    } else if (deltaSize > DELTA_TARGET_BYTES) {
      emitWarning(
        `Nhật ký chương dài ${deltaSize} byte (mục tiêu <= ${DELTA_TARGET_BYTES} byte, giới hạn mềm ${DELTA_MAX_BYTES} byte; chương đông nhân vật nên nén nhân vật phụ đã rút và phục bút đã khép trước)`,
        warningsOut
      );
    }
  }
  const contextSize = byteSize(views['ngu-canh.md']);
  if (contextSize > CONTEXT_MAX_BYTES) {
    emitWarning(
      `Thẻ ngữ cảnh dài ${contextSize} byte, vượt mức khuyến nghị ${CONTEXT_MAX_BYTES} byte (không chặn commit, nên thu gọn danh sách nhân vật hoạt động hoặc dòng trạng thái)`,
      warningsOut
    );
  } else if (contextSize > CONTEXT_TARGET_BYTES) {
    emitWarning(`Thẻ ngữ cảnh dài ${contextSize} byte (mục tiêu <= ${CONTEXT_TARGET_BYTES} byte)`, warningsOut);
  }
  for (const [relative, payload] of Object.entries(views)) {
    if (!relative.startsWith('trang-thai-nhan-vat/')) continue;
    const size = byteSize(payload);
    if (size > SNAPSHOT_TARGET_BYTES) {
      const chars = charLen(payload);
      const targetChars = Math.max(1, Math.floor((SNAPSHOT_TARGET_BYTES * chars) / size));
      const stem = path.basename(relative, '.md');
      emitWarning(
        `Ảnh chụp nhân vật ${stem} dài ${size} byte (mục tiêu <= ${SNAPSHOT_TARGET_BYTES} byte, hiện ${chars} ký tự, nên gọn còn ~${targetChars} ký tự)`,
        warningsOut
      );
    }
  }
}

function warnEmptiedSnapshots(previousCharacters, updatedSnapshots, warningsOut = null) {
  const labels = {
    abilities_resources: 'Năng lực và tài nguyên',
    relationships: 'Quan hệ then chốt',
    knowledge: 'Thông tin đã biết',
  };
  for (const [name, updated] of Object.entries(updatedSnapshots)) {
    const previous = previousCharacters[name];
    if (!previous) continue;
    const emptied = [];
    for (const [key, label] of Object.entries(labels)) {
      if (previous[key] && previous[key].length && (!updated[key] || !updated[key].length)) {
        emptied.push(`${label} (trước đó có ${previous[key].length} mục)`);
      }
    }
    if (emptied.length) {
      emitWarning(
        `Snapshot nhân vật "${name}" đã xóa trắng ${emptied.join(', ')}; character_snapshots phải là toàn bộ trạng thái hiện tại chứ không chỉ phần thêm mới. Nếu không cố ý xóa, hãy đọc lại từ snapshot_files rồi gửi lại.`,
        warningsOut
      );
    }
  }
}

function warnEmptiedRecord(chapter, previous, delta, warningsOut = null) {
  const labels = {
    character_changes: 'Biến đổi nhân vật',
    foreshadow_changes: 'Biến đổi phục bút',
    timeline_events: 'Thời gian và tiết lộ',
    constraints: 'Ràng buộc liền mạch',
    next_chapter_commitments: 'Cam kết chương kế',
  };
  const emptied = [];
  for (const [key, label] of Object.entries(labels)) {
    if (previous[key] && previous[key].length && (!delta[key] || !delta[key].length)) {
      emptied.push(`${label} (trước đó có ${previous[key].length} mục)`);
    }
  }
  if (emptied.length) {
    emitWarning(
      `Bản sửa Chương ${chapter} đã xóa trắng ${emptied.join(', ')} trong nhật ký chương; delta của revision là toàn bộ bản ghi chương đó. Nếu không cố ý xóa hãy dùng draft điền sẵn lại.`,
      warningsOut
    );
  }
}

function initializeLocked(project, document, { warningsOut = null } = {}) {
  const tracking = trackingRoot(project);
  requireCondition(!exists(statePath(project)), 'Trạng thái theo dõi đã tồn tại; lệnh init không bao giờ ghi đè');
  const softWarnings = [];
  const state = normalizeInitialDocument(document, softWarnings);
  const views = renderViews(state);
  const statePayload = jsonPayload(state);
  const archived = archiveRetiredTrackingPaths(tracking);
  for (const sub of ['nhat-ky-chuong', 'trang-thai-nhan-vat', 'dong-thoi-gian']) {
    fs.mkdirSync(path.join(tracking, sub), { recursive: true });
  }
  writeViews(tracking, views);
  _hooks.atomicWriteText(statePath(project), statePayload);
  for (const msg of softWarnings) emitWarning(msg, warningsOut);
  warnSizes(views, null, warningsOut);
  if (archived.length) {
    emit(
      `NOTE: Cấu trúc theo dõi cũ đã được chuyển nguyên trạng vào theo-doi/${RETIRED_ARCHIVE_DIR}/: ${archived.join(', ')}; ` +
        'trạng thái hiện tại lấy theo đầu vào init lần này, file cũ không tham gia phân tích.',
      { error: true }
    );
  }
  return state;
}

function initialize(project, document, options = {}) {
  return withProjectWriteLock(project, () => initializeLocked(project, document, options));
}

function parseChapterRecord(filePath) {
  let text;
  try {
    ({ text } = wordcountCore.readUtf8Strict(filePath));
  } catch {
    return null;
  }
  const record = {
    title: '',
    result: '',
    next_chapter_commitments: [],
    character_changes: [],
    foreshadow_changes: [],
    timeline_events: [],
    constraints: [],
    retired: [],
  };
  let section = null;
  let inCommitments = false;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const heading = /^# Chương \d+ · (.+)$/.exec(line);
    if (heading && !record.title) {
      record.title = heading[1].trim();
      continue;
    }
    if (line.startsWith('## ')) {
      section = RECORD_SECTIONS[line.slice(3).trim()] || null;
      inCommitments = false;
      continue;
    }
    if (inCommitments && line.startsWith('  - ')) {
      record.next_chapter_commitments.push(line.slice(4));
      continue;
    }
    inCommitments = false;
    if (!line.startsWith('- ')) continue;
    const item = line.slice(2);
    if (section === null) {
      if (item.startsWith('Kết quả: ')) {
        record.result = item.slice('Kết quả: '.length);
      } else if (item.startsWith('Cam kết chương kế:')) {
        const value = item.slice('Cam kết chương kế:'.length).trim();
        inCommitments = value === '';
        record.next_chapter_commitments = value === 'Không' || value === '' ? [] : value.split(/;\s*/);
      }
      continue;
    }
    if (item === 'Không' && section !== 'retired') continue;
    record[section].push(item);
  }
  return record;
}

function applyTransactionLocked(project, document, { allowGap = false, warningsOut = null } = {}) {
  const tracking = trackingRoot(project);
  requireNoRetiredTrackingPaths(tracking);
  const state = loadState(project);
  const softWarnings = [];
  const transaction = normalizeTransaction(project, state, document, { allowGap, warningsOut: softWarnings });
  const nextState = mergeTransaction(state, transaction);
  const filePath = deltaPath(tracking, transaction.chapter);
  const previousRecord = transaction.mode === 'revision' ? parseChapterRecord(filePath) : null;
  if (previousRecord !== null) {
    const mergedRetired = [...previousRecord.retired];
    for (const item of transaction.delta.retired_context_items) {
      if (!mergedRetired.includes(item)) mergedRetired.push(item);
    }
    transaction.delta.retired_context_items = mergedRetired;
  }
  const coreNames = new Set([
    ...Object.keys(nextState.characters),
    ...transaction.delta.retired_characters,
  ]);
  const deltaPayload = renderDelta(transaction.chapter, transaction.title, transaction.delta, coreNames);
  const views = renderViews(nextState);
  const nextStatePayload = jsonPayload(nextState);
  if (transaction.mode === 'append' && exists(filePath)) {
    requireCondition(
      fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n') === deltaPayload,
      `chapter delta ${transaction.chapter} already exists with different content`
    );
  }
  writeIfChanged(filePath, deltaPayload);
  writeViews(tracking, views);
  _hooks.atomicWriteText(statePath(project), nextStatePayload);
  for (const msg of softWarnings) emitWarning(msg, warningsOut);
  warnSizes(views, deltaPayload, warningsOut);
  warnEmptiedSnapshots(state.characters, transaction.snapshots, warningsOut);
  if (previousRecord !== null) {
    warnEmptiedRecord(transaction.chapter, previousRecord, transaction.delta, warningsOut);
  }
  return nextState;
}

function applyTransaction(project, document, options = {}) {
  return withProjectWriteLock(project, () => applyTransactionLocked(project, document, options));
}

function checkProject(project, { strict = false, warningsOut = null, driftWarningsOut = null } = {}) {
  const tracking = trackingRoot(project);
  requireNoRetiredTrackingPaths(tracking);
  const state = loadState(project);
  const lastChapter = state.last_committed_chapter;
  const requiredDeltaStart = state.imported_through_chapter + 1;
  const skippedSet = new Set(state.skipped_chapters || []);
  const driftWarnings = driftWarningsOut || [];
  for (let chapter = requiredDeltaStart; chapter <= lastChapter; chapter += 1) {
    if (skippedSet.has(chapter)) continue;
    if (!exists(deltaPath(tracking, chapter))) {
      if (strict) {
        throw new TrackingError(`Thiếu nhật ký Chương ${chapter}`);
      }
      const message = `Thiếu nhật ký Chương ${chapter} (có thể do nhảy chương hoặc bị xóa tay; hãy hỏi tác giả có cần bổ sung bản ghi chương này không)`;
      driftWarnings.push({
        type: 'missing_delta',
        chapter,
        file: `nhat-ky-chuong/chuong-${padChapter(chapter)}.md`,
        message,
        prompt: 'Hãy hỏi tác giả: chương này cố ý nhảy qua hay cần bổ sung nhật ký?',
      });
      emit(`WARNING: ${message}`, { error: true });
    }
  }
  const lastSnapshotUpdateByChar = new Map();
  for (const name of state.context.active_character_names) {
    lastSnapshotUpdateByChar.set(name, state.imported_through_chapter);
  }
  const deltaDir = path.join(tracking, 'nhat-ky-chuong');
  if (isDir(deltaDir)) {
    for (const name of fs.readdirSync(deltaDir).sort()) {
      if (!/^chuong-.*\.md$/i.test(name)) continue;
      const fullPath = path.join(deltaDir, name);
      const match = /^chuong-(\d+)\.md$/i.exec(name);
      requireCondition(match !== null, `Tên file nhật ký chương không hợp lệ: ${name}`);
      const chapter = asInt(Number(match[1]), `nhật ký chương ${name}`, { minimum: 1 });
      requireCondition(
        path.resolve(fullPath) === path.resolve(deltaPath(tracking, chapter)),
        `Tên file nhật ký Chương ${chapter} chưa đúng dạng chuẩn`
      );
      requireCondition(chapter <= lastChapter, `Nhật ký Chương ${chapter} vượt quá last_committed_chapter`);
      const deltaBytes = fs.statSync(fullPath).size;
      requireCondition(
        deltaBytes <= VIEW_HARD_CAP_BYTES,
        `Nhật ký Chương ${chapter} (${deltaBytes} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte`
      );
      if (deltaBytes > DELTA_MAX_BYTES) {
        emitWarning(
          `Nhật ký Chương ${chapter} dài ${deltaBytes} byte (khuyến nghị <= ${DELTA_MAX_BYTES} byte)`,
          warningsOut
        );
      }
      const parsedRecord = parseChapterRecord(fullPath);
      if (parsedRecord && parsedRecord.character_changes.length) {
        for (const changeLine of parsedRecord.character_changes) {
          const idx1 = changeLine.indexOf('｜');
          if (idx1 <= 0) continue;
          const idx2 = changeLine.indexOf('｜', idx1 + 1);
          const charName = changeLine.slice(0, idx1);
          const role = idx2 > idx1 ? changeLine.slice(idx1 + 1, idx2) : '';
          if (role === 'Cốt lõi' && lastSnapshotUpdateByChar.has(charName)) {
            lastSnapshotUpdateByChar.set(charName, Math.max(lastSnapshotUpdateByChar.get(charName), chapter));
          }
        }
      }
    }
  }
  for (const name of state.context.active_character_names) {
    const lastUpdated = lastSnapshotUpdateByChar.get(name) ?? state.imported_through_chapter;
    const staleChapters = new Set();
    for (const ev of Object.values(state.timeline)) {
      if (!ev || !Array.isArray(ev.characters) || !ev.characters.includes(name)) continue;
      if (Number.isInteger(ev.first_recorded_chapter) && ev.first_recorded_chapter > lastUpdated) {
        staleChapters.add(ev.first_recorded_chapter);
      }
      if (Number.isInteger(ev.updated_chapter) && ev.updated_chapter > lastUpdated) {
        staleChapters.add(ev.updated_chapter);
      }
    }
    if (staleChapters.size >= 2) {
      const chaptersList = [...staleChapters].sort((a, b) => a - b).map((c) => `Chương ${c}`).join(', ');
      emitWarning(
        `Ảnh chụp nhân vật có thể đã cũ: nhân vật hoạt động "${name}" xuất hiện trong timeline_events qua ${staleChapters.size} chương (${chaptersList}) nhưng chưa cập nhật snapshot (lần cập nhật cuối: Chương ${lastUpdated})`,
        warningsOut
      );
    }
  }
  const expectedViews = renderViews(state);
  for (const [relative, expected] of Object.entries(expectedViews)) {
    const filePath = path.join(tracking, relative);
    if (!exists(filePath)) {
      if (strict) {
        throw new TrackingError(`Thiếu file hiển thị phụ: ${relative}`);
      }
      const message = `Thiếu file hiển thị phụ: ${relative} (hãy hỏi tác giả có dựng lại từ _tracking-state.json không?)`;
      driftWarnings.push({
        type: 'missing_view',
        file: relative,
        message,
        prompt: 'Hãy hỏi tác giả: dựng lại file hiển thị thiếu từ _tracking-state.json hay bổ sung giao dịch revision?',
      });
      emit(`WARNING: ${message}`, { error: true });
      continue;
    }
    if (fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n') !== expected) {
      if (strict) {
        throw new TrackingError(`File hiển thị phụ khác với _tracking-state.json: ${relative}`);
      }
      const message =
        `File hiển thị phụ khác với _tracking-state.json: ${relative}` +
        ' (phát hiện sửa tay hoặc chưa đồng bộ; hãy hỏi tác giả muốn đưa thay đổi vào JSON hay dựng lại từ JSON?)';
      driftWarnings.push({
        type: 'view_drift',
        file: relative,
        message,
        prompt: 'Hãy hỏi tác giả: đưa thay đổi thủ công vào _tracking-state.json (mode=revision) hay dựng lại theo JSON?',
      });
      emit(`WARNING: ${message}`, { error: true });
    }
  }
  const expectedCharFiles = new Set(
    Object.keys(expectedViews)
      .filter((rel) => rel.startsWith('trang-thai-nhan-vat/'))
      .map((rel) => path.basename(rel))
  );
  const charDir = path.join(tracking, 'trang-thai-nhan-vat');
  const actualCharFiles = new Set(isDir(charDir) ? fs.readdirSync(charDir).filter((n) => n.endsWith('.md')) : []);
  const sameFiles =
    actualCharFiles.size === expectedCharFiles.size &&
    [...actualCharFiles].every((name) => expectedCharFiles.has(name));
  if (!sameFiles) {
    if (strict) {
      throw new TrackingError('Danh sách file trạng thái nhân vật không khớp với _tracking-state.json');
    }
    const extraFiles = [...actualCharFiles].filter((name) => !expectedCharFiles.has(name)).sort();
    const missingFiles = [...expectedCharFiles].filter((name) => !actualCharFiles.has(name)).sort();
    const message =
      'Danh sách file trạng thái nhân vật khác với trạng thái theo dõi' +
      ` (thừa: ${extraFiles.join(', ') || 'không'}; thiếu: ${missingFiles.join(', ') || 'không'}; ` +
      'hãy hỏi tác giả muốn hút thay đổi tay vào state hay dựng lại theo _tracking-state.json?)';
    driftWarnings.push({
      type: 'character_files_drift',
      extra_files: extraFiles,
      missing_files: missingFiles,
      message,
      prompt: 'Hãy hỏi tác giả: giữ thay đổi tay đưa vào state hay dựng lại theo _tracking-state.json?',
    });
    emit(`WARNING: ${message}`, { error: true });
  }
  const proseDir = path.join(path.resolve(String(project)), 'chuong');
  if (isDir(proseDir) && isPlainObject(state.wordcount_records)) {
    const recordedChapters = Object.keys(state.wordcount_records)
      .map((k) => Number(k))
      .filter((n) => Number.isInteger(n) && n >= 1)
      .sort((a, b) => a - b);
    for (const chapter of recordedChapters) {
      const record = state.wordcount_records[String(chapter)];
      if (!record || typeof record.body_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(record.body_sha256)) {
        continue;
      }
      let bodyPath = null;
      try {
        bodyPath = wordcountCore.findChapterFile(proseDir, chapter, { outline: false });
      } catch {
        bodyPath = null;
      }
      if (!bodyPath || !exists(bodyPath)) continue;
      let currentSha = null;
      try {
        currentSha = crypto.createHash('sha256').update(fs.readFileSync(bodyPath)).digest('hex');
      } catch {
        continue;
      }
      if (currentSha !== record.body_sha256) {
        const relFile = path.join('chuong', path.basename(bodyPath)).replace(/\\/g, '/');
        const message =
          `body_sha256 của Chương ${chapter} (${path.basename(bodyPath)}) khác với bản ghi đã commit` +
          ` (đã ghi ${record.body_sha256.slice(0, 12)}..., hiện tại ${currentSha.slice(0, 12)}...; ` +
          'chính văn bị sửa sau khi commit, hãy chạy storyctl.js chapter commit với mode=revision để đếm lại và đồng bộ)';
        driftWarnings.push({
          type: 'body_sha256_drift',
          chapter,
          file: relFile,
          recorded_sha256: record.body_sha256,
          current_sha256: currentSha,
          message,
          prompt: `Hãy kiểm tra thay đổi ở Chương ${chapter} và chạy storyctl.js chapter commit (mode=revision) để đồng bộ.`,
        });
        emit(`WARNING: ${message}`, { error: true });
      }
    }
  }
  return state;
}

function recordPrefill(state, record) {
  const notes = [];
  const changes = [];
  for (const line of record.character_changes) {
    const idx1 = line.indexOf('｜');
    if (idx1 < 0) continue;
    const idx2 = line.indexOf('｜', idx1 + 1);
    if (idx2 < 0) continue;
    changes.push({ name: line.slice(0, idx1), change: line.slice(idx2 + 1) });
  }
  const snapshots = {};
  for (const item of changes) {
    if (Object.prototype.hasOwnProperty.call(state.characters, item.name)) {
      snapshots[item.name] = deepClone(state.characters[item.name]);
    }
  }

  const rows = (lines, current, label) => {
    const prefilled = [];
    for (const line of lines) {
      const parts = line.split('｜');
      const identifier = parts[0];
      if (parts.length > 1 && parts[1] === 'Xóa đăng ký hiện tại') {
        if (Object.prototype.hasOwnProperty.call(current, identifier)) {
          notes.push(`${label} ${identifier} từng xóa ở chương này nhưng sau đó đăng ký lại nên không tự điền lệnh xóa`);
        } else {
          prefilled.push({ action: 'delete', id: identifier });
        }
      } else if (Object.prototype.hasOwnProperty.call(current, identifier)) {
        const entry = { action: 'upsert' };
        for (const [k, v] of Object.entries(current[identifier])) {
          if (k !== 'updated_chapter' && k !== 'first_recorded_chapter') {
            entry[k] = deepClone(v);
          }
        }
        prefilled.push(entry);
      } else {
        notes.push(`${label} ${identifier} đã bị xóa ở chương sau nên không điền sẵn`);
      }
    }
    return prefilled;
  };

  const delta = {
    result: record.result,
    character_changes: changes,
    foreshadow_changes: rows(record.foreshadow_changes, state.foreshadow, 'Phục bút'),
    timeline_events: rows(record.timeline_events, state.timeline, 'Sự kiện dòng thời gian'),
    constraints: [...record.constraints],
    next_chapter_commitments: [...record.next_chapter_commitments],
    retired_context_items: [],
  };
  return { delta, snapshots, notes };
}

function entryShapes(chapter) {
  const snapshotShape = {};
  for (const k of SNAPSHOT_TEXT_FIELDS) snapshotShape[k] = 'một câu ngắn';
  for (const k of SNAPSHOT_LIST_FIELDS) snapshotShape[k] = ['mỗi mục một câu'];
  return {
    'delta.character_changes[]': { name: 'Tên nhân vật', change: 'Một câu: thay đổi ròng ở chương này' },
    'delta.foreshadow_changes[]': {
      action: 'upsert (xóa cả mục thì ghi delete và chỉ kèm id)',
      id: 'F007',
      summary: 'Nội dung phục bút một câu',
      planted_chapter: chapter,
      planned_resolution_chapter: 'Số chương dự kiến thu hồi, chưa chốt ghi null',
      status: FORESHADOW_STATUSES.join('|'),
      importance: FORESHADOW_IMPORTANCE.join('|'),
    },
    'delta.timeline_events[]': {
      action: 'upsert (xóa cả mục thì ghi delete và chỉ kèm id)',
      id: 'E012',
      story_time: 'Thời điểm trong truyện',
      objective_fact: 'Sự thật khách quan đã xảy ra',
      reader_knowledge: 'Điều độc giả đang biết hoặc nghĩ lúc này',
      reveal_status: REVEAL_STATUSES.join('|'),
      reveal_chapter: `Số chương tiết lộ (không muộn hơn ${chapter}) khi đã/một phần tiết lộ; chưa tiết lộ ghi null`,
      characters: ['Tên nhân vật'],
    },
    'delta.retired_characters': ['Tên nhân vật rút lui (chỉ dùng ở append, cấm trùng nhân vật đang sửa snapshot cùng lượt)'],
    'delta.retired_context_items': ['Nguyên văn ràng buộc dài hạn hoặc rủi ro liền mạch bị gỡ/sửa khỏi context'],
    'character_snapshots.{ten-nhan-vat}': snapshotShape,
  };
}

function draftTransaction(project, chapter, { state = null, allowGap = false } = {}) {
  const st = state || loadState(project);
  const last = st.last_committed_chapter;
  if (allowGap) {
    requireCondition(chapter >= 1, 'Chương draft phải >= 1');
  } else {
    requireCondition(
      chapter >= 1 && chapter <= last + 1,
      `Chương draft phải nằm trong khoảng 1 đến ${last + 1} (nếu cố ý nhảy chương thì thêm --allow-gap)`
    );
  }
  const mode =
    chapter > last ||
    (allowGap && chapter > st.imported_through_chapter && !exists(deltaPath(trackingRoot(project), chapter)))
      ? 'append'
      : 'revision';
  let title = '';
  const titleRe = new RegExp(`^#{1,4}\\s*Chương\\s*0*${chapter}\\s*[:：]\\s*(.+?)\\s*$`, 'im');
  try {
    const { outline } = wordcountCore.readChapterOutline(project, chapter);
    const match = titleRe.exec(outline);
    if (match) title = match[1].trim();
  } catch {
    const outlineDir = path.join(String(project), 'dan-y');
    if (isDir(outlineDir)) {
      const outlineRe = /^dan-y-chuong-0*(\d+)(?:[-_ .]|\.md$)/i;
      const candidates = fs
        .readdirSync(outlineDir)
        .filter((n) => {
          const m = outlineRe.exec(n);
          return m && Number(m[1]) === chapter && n.endsWith('.md');
        })
        .sort();
      for (const name of candidates) {
        const match = titleRe.exec(fs.readFileSync(path.join(outlineDir, name), 'utf8'));
        if (match) {
          title = match[1].trim();
          break;
        }
      }
    }
  }
  const context = deepClone(st.context);
  const previousPosition = { story_time: context.position.story_time, scene: context.position.scene };
  let delta = {
    result: '',
    character_changes: [],
    foreshadow_changes: [],
    timeline_events: [],
    constraints: [],
    next_chapter_commitments: [],
    retired_context_items: [],
  };
  let snapshotsPrefill = {};
  let notes = [];
  let prefilled = false;
  if (mode === 'append') {
    delta.retired_characters = [];
    context.position.story_time = '';
    context.position.scene = '';
  } else {
    const record = parseChapterRecord(deltaPath(trackingRoot(project), chapter));
    if (record !== null) {
      prefilled = true;
      ({ delta, snapshots: snapshotsPrefill, notes } = recordPrefill(st, record));
      title = title || record.title;
      if (chapter === last) {
        delta.next_chapter_commitments = [...st.context.next_chapter_commitments];
      }
    }
  }
  const document = {
    schema_version: INPUT_SCHEMA_VERSION,
    mode,
    chapter,
    chapter_title: title,
    expected_state_revision: st.state_revision,
    delta,
    context: {
      position: context.position,
      long_term_constraints: context.long_term_constraints,
      active_character_names: context.active_character_names,
      continuity_risks: context.continuity_risks,
    },
    character_snapshots: snapshotsPrefill,
  };
  const snapshots = {};
  for (const name of context.active_character_names) {
    if (Object.prototype.hasOwnProperty.call(st.characters, name)) {
      snapshots[name] = st.characters[name];
    }
  }
  const extra = mode === 'revision' ? { notes, prefilled } : previousPosition;
  return { document, snapshots, extra };
}

function rebuildStaleDraft(document, existing, append, currentCharacters = []) {
  const items = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);
  const norm = (item) => item.replace(/\|/g, '｜').trim().replace(/\s+/g, ' ');
  const notes = [
    `Phiên bản sửa đổi đã đổi: context được dựng lại theo trạng thái hiện tại, phần delta đã điền${append ? ', ràng buộc thêm/gỡ và vị trí cuối chương' : ''} đã được hợp nhất`,
  ];
  for (const key of ['delta', 'character_snapshots']) {
    if (isPlainObject(existing[key])) {
      document[key] = existing[key];
    }
  }
  if (existing.chapter_title) {
    document.chapter_title = existing.chapter_title;
  }
  const oldContext = isPlainObject(existing.context) ? existing.context : {};
  const delta = isPlainObject(document.delta) ? document.delta : {};
  const context = document.context;
  const retired = new Set(items(delta.retired_context_items).map(norm));
  const leftOut = [];
  for (const key of ['long_term_constraints', 'continuity_risks']) {
    const current = new Set(context[key].map(norm));
    const extra = [];
    for (const item of items(oldContext[key])) {
      const k = norm(item);
      if (!current.has(k)) {
        current.add(k);
        extra.push(item);
      }
    }
    if (append) {
      context[key] = [...context[key].filter((item) => !retired.has(norm(item))), ...extra];
    } else {
      context[key] = context[key].filter((item) => !retired.has(norm(item)));
      leftOut.push(...extra);
    }
  }
  const snapshots = isPlainObject(document.character_snapshots) ? document.character_snapshots : {};
  let names = context.active_character_names;
  for (const name of items(oldContext.active_character_names)) {
    if (names.includes(name)) continue;
    if (append && Object.prototype.hasOwnProperty.call(snapshots, name)) {
      names.push(name);
    } else {
      leftOut.push(`nhân vật hoạt động ${name}`);
    }
  }
  const retiredChars = new Set(items(delta.retired_characters));
  names = names.filter((name) => !retiredChars.has(name));
  context.active_character_names = names;
  const known = new Set(currentCharacters);
  for (const name of Object.keys(snapshots)) {
    if (!known.has(name) && !names.includes(name)) {
      delete snapshots[name];
      leftOut.push(`snapshot nhân vật ${name}`);
    }
  }
  if (leftOut.length) {
    notes.push(
      'Các mục có trong nháp cũ nhưng không còn ở trạng thái hiện tại chưa tự động đưa lại (có thể đã bị gỡ ở commit trước), nếu cần thì thêm lại thủ công: ' + leftOut.join('; ')
    );
  }
  const oldPosition = isPlainObject(oldContext.position) ? oldContext.position : {};
  const position = context.position;
  if (append) {
    for (const key of ['story_time', 'scene']) {
      if (typeof oldPosition[key] === 'string' && oldPosition[key].trim()) {
        position[key] = oldPosition[key];
      }
    }
  }
  const differs = [];
  for (const key of ['volume', 'volume_start_chapter']) {
    if (Object.prototype.hasOwnProperty.call(oldPosition, key) && oldPosition[key] !== position[key]) {
      differs.push(`${key}: bản nháp ghi "${oldPosition[key]}", trạng thái hiện tại là "${position[key]}"`);
    }
  }
  if (differs.length) {
    notes.push(`Thông tin tập khác với trạng thái hiện tại, đã tạm lấy trạng thái hiện tại; nếu chương này chuyển tập thì đổi lại (${differs.join('; ')})`);
  }
  const snapNames = Object.keys(snapshots);
  if (snapNames.length) {
    notes.push(`Snapshot mang theo (${snapNames.join(', ')}) có thể đã đổi bởi commit xen giữa, hãy đối chiếu lại với current_snapshots hoặc snapshot_files`);
  }
  return notes.join('; ');
}

function prepareDraftSnapshots(project, chapter, allCharacters, activeNames) {
  const snapshotsDir = path.join(chapterWorkDir(project, chapter), 'snapshots');
  const expectedFiles = new Set(Object.keys(allCharacters).map((name) => `${name}.json`));
  if (isDir(snapshotsDir)) {
    for (const entry of fs.readdirSync(snapshotsDir)) {
      if (entry.endsWith('.json') && !expectedFiles.has(entry)) {
        fs.unlinkSync(path.join(snapshotsDir, entry));
      }
    }
    if (Object.keys(allCharacters).length === 0) {
      try {
        fs.rmdirSync(snapshotsDir);
      } catch {
        // ignore
      }
    }
  }
  const snapshotFiles = {};
  for (const [name, snap] of Object.entries(allCharacters)) {
    const target = path.join(snapshotsDir, `${name}.json`);
    writeIfChanged(target, jsonPayload(snap));
    snapshotFiles[name] = target;
  }
  const inline = {};
  const omitted = [];
  let usedBytes = 2;
  for (const name of [...new Set(activeNames)]) {
    if (!Object.prototype.hasOwnProperty.call(allCharacters, name)) continue;
    const entryBytes = byteSize(JSON.stringify({ [name]: allCharacters[name] }));
    if (usedBytes + entryBytes <= DRAFT_INLINE_SNAPSHOTS_MAX_BYTES) {
      inline[name] = allCharacters[name];
      usedBytes += entryBytes;
    } else {
      omitted.push(name);
    }
  }
  return { inline, snapshotFiles, omitted };
}

function parseCliArgs(argv) {
  if (!argv.length || argv[0] === '-h' || argv[0] === '--help') {
    return { help: argv.length > 0, error: argv.length === 0 ? 'Thiếu lệnh command' : null };
  }
  if (argv[0] === '--init-example') {
    return { command: 'init-draft', project: null, input: null, chapter: null, out: null, force: false, strict: false, allowGap: false, initExample: true };
  }
  const command = argv[0];
  if (!['init', 'init-draft', 'commit', 'check', 'draft'].includes(command)) {
    return { error: `Lệnh không hợp lệ: ${command}` };
  }
  const args = {
    command,
    project: null,
    input: null,
    chapter: null,
    out: null,
    force: false,
    strict: false,
    allowGap: false,
    initExample: false,
  };
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    const readVal = (flag) => {
      if (token.includes('=')) return token.slice(token.indexOf('=') + 1);
      if (i + 1 >= argv.length) throw new Error(`${flag} cần một giá trị`);
      return argv[++i];
    };
    try {
      if (token === '-h' || token === '--help') {
        return { help: true, command, error: null };
      } else if (command === 'init' && token === '--init-example') {
        args.initExample = true;
      } else if (token === '--project' || token.startsWith('--project=')) {
        args.project = readVal('--project');
      } else if ((command === 'init' || command === 'commit') && (token === '--input' || token.startsWith('--input='))) {
        args.input = readVal('--input');
      } else if (command === 'draft' && (token === '--chapter' || token.startsWith('--chapter='))) {
        const raw = readVal('--chapter');
        if (!/^-?\d+$/.test(raw)) return { error: `--chapter không hợp lệ: ${raw}` };
        args.chapter = Number(raw);
      } else if ((command === 'draft' || command === 'init-draft') && (token === '--out' || token.startsWith('--out='))) {
        args.out = readVal('--out');
      } else if (command === 'draft' && token === '--force') {
        args.force = true;
      } else if (command === 'init' && token === '--force') {
        return { error: '--force chỉ hỗ trợ cho lệnh draft; init không bao giờ ghi đè trạng thái theo dõi hiện có' };
      } else if (command === 'check' && token === '--strict') {
        args.strict = true;
      } else if ((command === 'commit' || command === 'draft') && token === '--allow-gap') {
        args.allowGap = true;
      } else {
        return { error: `Tham số không nhận diện được: ${token}` };
      }
    } catch (err) {
      return { error: err.message };
    }
  }
  if (command === 'init-draft' || (command === 'init' && args.initExample)) {
    return args;
  }
  if (!args.project) return { error: 'Thiếu tham số bắt buộc --project' };
  if ((command === 'init' || command === 'commit') && !args.input) {
    return { error: 'Thiếu tham số bắt buộc --input' };
  }
  if (command === 'draft' && args.chapter === null) {
    return { error: 'Thiếu tham số bắt buộc --chapter' };
  }
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  if (args.help) {
    process.stdout.write(
      'Cách dùng: node tracking_commit.js <command> --project DIR [tùy chọn]\n' +
        '  init       --project DIR --input FILE | --init-example\n' +
        '  init-draft [--project DIR] [--out FILE]\n' +
        '  commit     --project DIR --input FILE [--allow-gap]\n' +
        '  draft      --project DIR --chapter N [--out FILE] [--force] [--allow-gap]\n' +
        '  check      --project DIR [--strict]\n'
    );
    return 0;
  }
  if (args.error) {
    emit(`ERROR: ${args.error}`, { error: true });
    return 2;
  }
  if (args.command === 'init-draft' || (args.command === 'init' && args.initExample)) {
    let resolvedProject = null;
    if (args.project) {
      try {
        resolvedProject = wordcountCore.resolveBookDir(args.project);
      } catch {
        resolvedProject = path.resolve(String(args.project));
      }
    }
    const template = buildInitTemplate(resolvedProject);
    if (args.out) {
      atomicWriteText(args.out, `${JSON.stringify(template, null, 2)}\n`);
      emit(JSON.stringify({ draft: args.out, template }));
    } else {
      process.stdout.write(`${JSON.stringify(template, null, 2)}\n`);
    }
    return 0;
  }
  let result;
  const warnings = [];
  const driftWarnings = [];
  try {
    let project;
    try {
      project = wordcountCore.resolveBookDir(args.project);
    } catch (err) {
      if (err instanceof wordcountCore.WordcountError) throw new TrackingError(err.message);
      throw err;
    }
    if (args.command === 'draft') {
      const state = loadState(project);
      let { document, extra } = draftTransaction(project, args.chapter, { state, allowGap: args.allowGap });
      const allCharacters = state.characters;
      const previousPosition = document.mode === 'append' ? extra : {};
      const prefillNotes = document.mode === 'revision' ? extra.notes || [] : [];
      const recordPrefilled = document.mode === 'revision' ? Boolean(extra.prefilled) : false;
      const out = args.out || path.join(chapterWorkDir(project, args.chapter), 'tracking.json');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      let refreshed = '';
      if (exists(out) && !args.force) {
        const existing = readJson(out);
        requireCondition(
          isPlainObject(existing) && existing.chapter === document.chapter && existing.mode === document.mode,
          `${out} đang chứa bản nháp của chương hoặc chế độ khác; thêm --force để ghi đè`
        );
        if (existing.expected_state_revision === document.expected_state_revision) {
          document = existing;
          refreshed = 'Đã có bản nháp và phiên bản sửa đổi chưa đổi, giữ nguyên (muốn tạo lại từ đầu hãy thêm --force)';
          emit(`NOTE: ${out} đã tồn tại và phiên bản chưa đổi, giữ nguyên; thêm --force để tạo lại`, { error: true });
        } else {
          refreshed = rebuildStaleDraft(
            document,
            existing,
            Object.keys(previousPosition).length > 0,
            Object.keys(allCharacters)
          );
        }
      }
      atomicWriteText(out, `${JSON.stringify(document, null, 1)}\n`);
      const rawActive = isPlainObject(document.context) ? document.context.active_character_names : [];
      const activeNames = Array.isArray(rawActive) ? rawActive.filter((n) => typeof n === 'string') : [];
      const { inline: snapshots, snapshotFiles, omitted: omittedSnapshots } = prepareDraftSnapshots(
        project,
        args.chapter,
        allCharacters,
        activeNames
      );
      let fill;
      if (document.mode === 'revision' && !recordPrefilled) {
        fill =
          `Đây là revision nhưng nhật ký chương hiện thiếu hoặc không đọc được (theo-doi/nhat-ky-chuong/chuong-${padChapter(args.chapter)}.md), nên delta chưa được điền sẵn: ` +
          'hãy viết đầy đủ bản ghi của chương sau khi chỉnh sửa (kết quả, cam kết, biến đổi nhân vật, phục bút, dòng thời gian, ràng buộc). ' +
          'Snapshot nhân vật, phục bút, dòng thời gian phải là giá trị hiện tại đến chương mới nhất đã viết (xem snapshot_files cho nhân vật cốt lõi). ' +
          'Khi chính văn đã sửa, hãy commit bằng `storyctl.js chapter commit`.';
      } else if (document.mode === 'revision') {
        fill =
          'Đây là revision: delta là toàn bộ bản ghi của chương sau khi sửa, đã được điền sẵn từ nhật ký hiện có ' +
          '(phục bút và dòng thời gian lấy giá trị hiện tại; snapshot nhân vật cốt lõi đã đưa vào character_snapshots hoặc nằm trong snapshot_files). ' +
          'Đối chiếu chính văn sau khi sửa để cập nhật từng mục: còn đúng giữ nguyên, bị phủ nhận thì xóa/sửa, có thêm thì bổ sung; đừng xóa trắng chỉ ghi phần mới. ' +
          'Khi chính văn đã sửa, hãy commit bằng `storyctl.js chapter commit`.';
        if (prefillNotes.length) {
          fill += ` Chưa thể điền sẵn: ${prefillNotes.join('; ')}.`;
        }
      } else {
        fill =
          'Chỉ cần điền thay đổi của chương này vào delta; các trường context còn lại đã là giá trị hiện tại. ' +
          'Nếu muốn gỡ ràng buộc dài hạn hoặc rủi ro liền mạch cũ thì xóa khỏi context và chép nguyên văn vào delta.retired_context_items. ' +
          'Nhân vật cốt lõi có thay đổi thì lấy snapshot hiện tại từ current_snapshots (hoặc snapshot_files nếu không nội tuyến), sửa thành trạng thái cuối chương này đưa vào character_snapshots, đồng thời ghi một câu thay đổi ở character_changes. ' +
          'Hãy viết theo đúng định dạng trong `shapes`.';
      }
      if (omittedSnapshots.length) {
        fill =
          `Nhân vật hoạt động (${omittedSnapshots.join(', ')}) có snapshot lớn nên không nội tuyến vào stdout; trước khi sửa hãy đọc file JSON tương ứng trong snapshot_files để tránh làm mất mục cũ. ` +
          fill;
      }
      const blank = !(document.context.position.story_time || document.context.position.scene);
      if (Object.keys(previousPosition).length > 0 && blank) {
        fill =
          'Trường story_time và scene của context.position đang để trống, hãy điền thời điểm và bối cảnh cuối chương này ' +
          '(cuối chương trước xem ở previous_position; đổi tập thì cập nhật cả volume và volume_start_chapter). ' +
          fill;
      }
      const payload = {
        draft: out,
        mode: document.mode,
        expected_state_revision: document.expected_state_revision,
        fill: `${refreshed ? `${refreshed}; muốn tạo lại từ đầu thêm --force. ` : ''}${fill}`,
        limits_chars: DRAFT_LIMITS,
        shapes: entryShapes(args.chapter),
        current_snapshots: snapshots,
        snapshot_files: snapshotFiles,
      };
      if (omittedSnapshots.length) {
        payload.omitted_active_snapshots = omittedSnapshots;
      }
      if (Object.keys(previousPosition).length > 0) {
        payload.previous_position = previousPosition;
      }
      emit(JSON.stringify(payload));
      return 0;
    }
    if (args.command === 'init') {
      result = initialize(project, readJson(args.input), { warningsOut: warnings });
    } else if (args.command === 'commit') {
      result = applyTransaction(project, readJson(args.input), {
        allowGap: args.allowGap,
        warningsOut: warnings,
      });
    } else {
      result = checkProject(project, {
        strict: args.strict,
        warningsOut: warnings,
        driftWarningsOut: driftWarnings,
      });
    }
  } catch (err) {
    if (err instanceof TrackingError || (err && typeof err.code === 'string')) {
      emit(`ERROR: ${err.message}`, { error: true });
      return 2;
    }
    throw err;
  }
  const output = {
    last_committed_chapter: result.last_committed_chapter,
    state_revision: result.state_revision,
    warnings,
  };
  if (args.command === 'check') {
    output.drift_warnings = driftWarnings;
  }
  emit(JSON.stringify(output));
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  FORESHADOW_STATUSES,
  FORESHADOW_IMPORTANCE,
  REVEAL_STATUSES,
  CONTEXT_HEADINGS,
  TrackingError,
  _hooks,
  loadState,
  initialize,
  applyTransaction,
  checkProject,
  draftTransaction,
  main,
};

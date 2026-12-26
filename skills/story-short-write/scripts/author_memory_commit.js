#!/usr/bin/env node
'use strict';
/**
 * Quản lý sở thích tác giả có bằng chứng và các file Markdown hiển thị tự động.
 *
 * Mô hình ngôn ngữ cung cấp giao dịch ngữ nghĩa gọn nhẹ. Công cụ này xác thực và áp dụng
 * trong bộ nhớ, render toàn bộ view phụ, sau đó ghi file JSON trạng thái cuối cùng làm
 * điểm commit. Trí nhớ tác giả có hai kho: kho cấp dự án nằm trong workspace lưu các mục
 * global / genre / workflow (mã `AP`); mỗi bộ truyện có kho cấp truyện riêng nằm trong
 * thư mục truyện (mã `BP`) để đi theo truyện. Khi gốc truyện chính là workspace (bố cục
 * đơn truyện), kho cấp truyện chuyển vào thư mục con `cap-truyen/` để không đè file nhau.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const _SLEEP_ARR = new Int32Array(new SharedArrayBuffer(4));

function sleepMs(ms) {
  Atomics.wait(_SLEEP_ARR, 0, 0, ms);
}

const INPUT_SCHEMA_VERSION = 1;
const STATE_SCHEMA_VERSION = 1;
const STATE_MAX_BYTES = 2 * 1024 * 1024;
const VIEW_HARD_CAP_BYTES = 65536;
const PROFILE_MAX_BYTES = 12288;
const JOURNAL_MAX_BYTES = 24576;
const QUERY_MAX_BYTES = 2048;
const ASSERTION_MAX_BYTES = 120;
const LEGACY_ASSERTION_MAX_BYTES = 768;

const QUERY_COMBOS = {
  'Bản nháp / viết tiếp': ['prose_style', 'story_design'],
  'Khử mùi AI / viết lại': ['prose_style'],
  'Thiết lập / dàn ý': ['story_design', 'workflow', 'interaction'],
  'Duyệt bản thảo': ['delivery', 'interaction', 'prose_style'],
};

const KINDS = ['prose_style', 'story_design', 'workflow', 'delivery', 'interaction'];
const KIND_TITLES = {
  prose_style: 'Văn phong và diễn đạt',
  story_design: 'Thiết kế cốt truyện',
  workflow: 'Quy trình sáng tác',
  delivery: 'Định dạng bàn giao',
  interaction: 'Cách phối hợp',
};
const SCOPE_LEVELS = ['global', 'genre', 'book', 'workflow'];
const STATUSES = ['active', 'pending', 'conflict', 'rejected', 'superseded'];
const LEGACY_LIVE_STATUSES = ['pending', 'conflict'];
const LEGACY_PENDING_VIEW = 'cho-xac-nhan.md';
const CONFIDENCE_LEVELS = ['low', 'medium', 'high'];
const IMPORTANCE_LEVELS = ['low', 'medium', 'high'];
const SOURCES = [
  'explicit_user',
  'accepted_suggestion',
  'repeated_correction',
  'inferred_pattern',
  'manual',
];
const WRITE_SOURCES = ['explicit_user', 'accepted_suggestion', 'manual'];
const RANK = { low: 0, medium: 1, high: 2 };

const STORE_PREFIX = { project: 'AP', book: 'BP' };
const ID_PREFIXES = Object.values(STORE_PREFIX);
const SINGLE_ROOT_BOOK_DIR = 'cap-truyen';
const MIGRATE_PREFIX = 'migrate:';

const NO_CANDIDATES =
  'Trí nhớ tác giả chỉ ghi thói quen tác giả đã xác nhận, không còn lưu ứng viên chờ duyệt hay xung đột: ' +
  'nếu phạm vi hoặc cách nói chưa rõ thì hỏi lại tác giả trước khi ghi; khi trái với thói quen cũ thì dùng replace để thay; ' +
  'không chắc thì chỉ làm theo trong lượt này, không ghi.';

class AuthorMemoryError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthorMemoryError';
  }
}

function requireCondition(condition, message) {
  if (!condition) {
    throw new AuthorMemoryError(message);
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

function requireKnownKeys(mapping, allowed, label) {
  const unknown = Object.keys(mapping).filter((k) => !allowed.has(k)).sort();
  requireCondition(unknown.length === 0, `${label} chứa trường không hỗ trợ: ${unknown.join(', ')}`);
}

function utf8Bytes(str) {
  return Buffer.byteLength(str, 'utf8');
}

function cleanText(value, label, { maxBytes = 768, hardMaxBytes = null } = {}) {
  requireCondition(typeof value === 'string', `${label} phải là chuỗi`);
  const cleaned = value.replace(/\|/g, '｜').trim().replace(/\s+/g, ' ');
  requireCondition(Boolean(cleaned), `${label} không được để rỗng`);
  const cap = hardMaxBytes !== null ? hardMaxBytes : maxBytes;
  if (cap !== null) {
    requireCondition(utf8Bytes(cleaned) <= cap, `${label} vượt quá giới hạn ${cap} byte`);
  }
  return cleaned;
}

function optionalText(value, label, { maxBytes = 768 } = {}) {
  if (value === null || value === undefined) {
    return null;
  }
  return cleanText(value, label, { maxBytes });
}

function choice(value, allowed, label) {
  requireCondition(typeof value === 'string' && allowed.includes(value), `${label} phải thuộc: ${allowed.join(', ')}`);
  return value;
}

function isItemId(value) {
  if (typeof value !== 'string' || value.length < 3) return false;
  if (!ID_PREFIXES.includes(value.slice(0, 2))) return false;
  const digits = value.slice(2);
  return /^\d+$/.test(digits) && Number(digits) >= 1;
}

function idNumber(itemId) {
  return Number(itemId.slice(2));
}

function idStore(itemId) {
  return itemId.startsWith(STORE_PREFIX.book) ? 'book' : 'project';
}

function cleanIdList(value, label, { maximum = 32 } = {}) {
  const raw = asList(value, label);
  requireCondition(raw.length <= maximum, `${label} chỉ được tối đa ${maximum} phần tử`);
  const result = [];
  for (let index = 0; index < raw.length; index += 1) {
    const itemId = cleanText(raw[index], `${label}[${index}]`, { maxBytes: 32 });
    requireCondition(isItemId(itemId), `${label}[${index}] không phải mã trí nhớ tác giả hợp lệ`);
    if (!result.includes(itemId)) {
      result.push(itemId);
    }
  }
  return result;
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

function emit(document, { error = false } = {}) {
  const payload = `${JSON.stringify(sortKeysDeep(document))}\n`;
  const stream = error ? process.stderr : process.stdout;
  stream.write(payload);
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

function isFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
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

function readJson(filePath) {
  try {
    const st = fs.statSync(filePath);
    requireCondition(st.size <= STATE_MAX_BYTES, `${filePath} vượt quá giới hạn ${STATE_MAX_BYTES} byte`);
    const raw = fs.readFileSync(filePath);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    return JSON.parse(text);
  } catch (err) {
    if (err instanceof AuthorMemoryError) throw err;
    throw new AuthorMemoryError(`Không đọc được JSON ${filePath}: ${err.message}`);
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
    throw new AuthorMemoryError(`Không tạo được file tạm cho ${filePath}`);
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
      // Bỏ qua lỗi chmod trên hệ tệp không hỗ trợ POSIX mode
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

function writeIfChanged(filePath, payload) {
  try {
    if (fs.readFileSync(filePath, 'utf8') === payload) {
      return;
    }
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }
  atomicWriteText(filePath, payload);
}

function withStoreWriteLock(store, fn, { timeoutSeconds = 10.0 } = {}) {
  fs.mkdirSync(store.root, { recursive: true });
  const lockPath = path.join(store.root, '.author-memory.lock');
  const deadline = performance.now() + timeoutSeconds * 1000;
  let fd = null;
  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY, 0o644);
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        if (performance.now() >= deadline) {
          throw new AuthorMemoryError(
            `Khóa ghi trí nhớ tác giả đang bận hoặc bị treo; hãy thử lại hoặc xóa ${lockPath} sau khi chắc chắn không còn tiến trình ghi nào`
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

// ---------------------------------------------------------------------------
// Kho lưu trữ (Stores)
// ---------------------------------------------------------------------------

class Store {
  constructor(kind, root, book) {
    this.kind = kind;
    this.root = root;
    this.book = book;
  }

  get prefix() {
    return STORE_PREFIX[this.kind];
  }

  get statePath() {
    return path.join(this.root, '_author-memory-state.json');
  }

  get label() {
    return this.kind === 'project' ? 'cấp dự án' : `cấp truyện (${this.book})`;
  }
}

function realOrResolve(p) {
  const abs = path.resolve(String(p));
  try {
    return fs.realpathSync(abs);
  } catch {
    return abs;
  }
}

function projectStore(workspace) {
  return new Store('project', path.join(realOrResolve(workspace), '.story', 'tri-nho-tac-gia'), null);
}

function peekBookName(statePath) {
  if (!exists(statePath)) return null;
  const document = readJson(statePath);
  const name = isPlainObject(document) ? document.book : null;
  return typeof name === 'string' && name.trim() ? name : null;
}

function enclosingWorkspace(workspace) {
  const resolved = realOrResolve(workspace);
  const parentDir = path.dirname(resolved);
  if (parentDir !== resolved && ['truyen-dai', 'truyen-ngan'].includes(path.basename(parentDir))) {
    return path.dirname(parentDir);
  }
  const own = projectStore(resolved).statePath;
  const ownsProjectStore = exists(own) && peekBookName(own) === null;
  let prev = resolved;
  let ancestor = path.dirname(resolved);
  while (ancestor !== prev) {
    if (exists(path.join(ancestor, '.active-book'))) {
      return ancestor;
    }
    if (!ownsProjectStore) {
      const statePath = projectStore(ancestor).statePath;
      let document = null;
      if (isFile(statePath)) {
        try {
          document = readJson(statePath);
        } catch {
          document = null;
        }
      }
      if (isPlainObject(document) && !Object.prototype.hasOwnProperty.call(document, 'book')) {
        return ancestor;
      }
    }
    prev = ancestor;
    ancestor = path.dirname(ancestor);
  }
  return null;
}

function sameDirectory(first, second) {
  if (exists(first) && exists(second)) {
    try {
      const s1 = fs.statSync(first, { bigint: true });
      const s2 = fs.statSync(second, { bigint: true });
      if (s1.ino !== 0n && s2.ino !== 0n) {
        return s1.dev === s2.dev && s1.ino === s2.ino;
      }
    } catch {
      // fall through
    }
  }
  return process.platform === 'win32' || process.platform === 'darwin'
    ? realOrResolve(first).toLowerCase() === realOrResolve(second).toLowerCase()
    : realOrResolve(first) === realOrResolve(second);
}

function isSingleRoot(workspace, bookRoot) {
  if (!bookRoot || !sameDirectory(bookRoot, workspace)) {
    return false;
  }
  const outer = enclosingWorkspace(workspace);
  requireCondition(
    outer === null,
    `${workspace} là một bộ truyện bên trong workspace ${outer}, không phải bố cục đơn truyện: hãy truyền --workspace ${outer} và --book-root ${workspace}`
  );
  return true;
}

function bookMemoryRoot(workspace, bookRoot) {
  const root = path.join(realOrResolve(bookRoot), '.story', 'tri-nho-tac-gia');
  return isSingleRoot(workspace, bookRoot) ? path.join(root, SINGLE_ROOT_BOOK_DIR) : root;
}

function soleLegacyBookName(project) {
  if (!exists(project.statePath)) return null;
  const document = readJson(project.statePath);
  const items = isPlainObject(document) ? document.items : null;
  const names = new Map();
  if (isPlainObject(items)) {
    for (const item of Object.values(items)) {
      const scope = isPlainObject(item) ? item.scope : null;
      if (
        isPlainObject(scope) &&
        scope.level === 'book' &&
        typeof scope.value === 'string' &&
        scope.value.trim() &&
        ['active', 'pending', 'conflict'].includes(item.status)
      ) {
        const key = scope.value.toLowerCase();
        if (!names.has(key)) names.set(key, scope.value);
      }
    }
  }
  return names.size === 1 ? [...names.values()][0] : null;
}

function bookStore(workspace, bookRoot, book) {
  requireCondition(isDir(bookRoot), `Thư mục truyện không tồn tại: ${bookRoot}`);
  const resolved = realOrResolve(bookRoot);
  const root = bookMemoryRoot(workspace, bookRoot);
  let name = optionalText(book, 'book', { maxBytes: 180 });
  const stored = peekBookName(path.join(root, '_author-memory-state.json'));
  if (name === null) {
    name = stored;
  } else if (stored !== null) {
    requireCondition(
      name.toLowerCase() === stored.toLowerCase(),
      `--book "${name}" không khớp với tên truyện "${stored}" đã lưu trong ${root}`
    );
  }
  if (name === null && isSingleRoot(workspace, bookRoot)) {
    name = soleLegacyBookName(projectStore(workspace));
  }
  if (name === null) {
    name = cleanText(path.basename(resolved), 'tên thư mục truyện', { maxBytes: 180 });
  }
  return new Store('book', root, name);
}

function relocateMisplacedBookState(workspace, bookRoot) {
  if (!isSingleRoot(workspace, bookRoot)) return;
  const project = projectStore(workspace);
  const misplaced = peekBookName(project.statePath);
  if (misplaced === null) return;
  const target = new Store('book', bookMemoryRoot(workspace, bookRoot), misplaced);
  requireCondition(
    !exists(target.statePath),
    `Cả ${project.statePath} và ${target.statePath} đều là state cấp truyện nên không thể tự di chuyển; ` +
      `hãy giữ bản mới hơn tại ${target.statePath}, sao lưu rồi dời bản còn lại đi sau đó chạy lại`
  );
  const state = validateState(readJson(project.statePath), { store: target });
  fs.mkdirSync(target.root, { recursive: true });
  fs.renameSync(project.statePath, target.statePath);
  writeSnapshot(target, state);
  writeSnapshot(project, emptyState());
}

function resolveTargetStore(kind, workspace, bookRoot, book) {
  if (kind === 'project') {
    return projectStore(workspace);
  }
  requireCondition(
    bookRoot !== null && bookRoot !== undefined,
    'Mục cấp book bắt buộc truyền --book-root {thu-muc-truyen} — trí nhớ đi theo truyện tại {truyen}/.story/tri-nho-tac-gia/, không ghi vào kho cấp dự án'
  );
  return bookStore(workspace, bookRoot, book);
}

function emptyState(book = null) {
  const state = {
    schema_version: STATE_SCHEMA_VERSION,
    state_revision: 0,
    next_item_number: 1,
    items: {},
    journal: [],
    applied_transactions: {},
  };
  if (book !== null) {
    state.book = book;
  }
  return state;
}

// ---------------------------------------------------------------------------
// Xác thực (Validation)
// ---------------------------------------------------------------------------

function normalizeScope(value, label) {
  const scope = asMapping(value, label);
  requireKnownKeys(scope, new Set(['level', 'value']), label);
  const level = choice(scope.level, SCOPE_LEVELS, `${label}.level`);
  const rawValue = scope.value;
  let normalizedValue;
  if (level === 'global') {
    requireCondition(rawValue === null || rawValue === undefined, `${label}.value phải là null với phạm vi global`);
    normalizedValue = null;
  } else {
    normalizedValue = cleanText(rawValue, `${label}.value`, { maxBytes: 180 });
  }
  return { level, value: normalizedValue };
}

function normalizeEvidence(value, label) {
  const evidence = asMapping(value, label);
  requireKnownKeys(evidence, new Set(['quote', 'source_ref']), label);
  return {
    quote: cleanText(evidence.quote, `${label}.quote`, { maxBytes: 768 }),
    source_ref: optionalText(evidence.source_ref, `${label}.source_ref`, { maxBytes: 240 }),
  };
}

function normalizeItem(value, label) {
  const item = asMapping(value, label);
  const allowed = new Set([
    'id', 'kind', 'scope', 'assertion', 'confidence', 'importance', 'status', 'source',
    'reason', 'conflicts_with', 'confirmation_count', 'evidence', 'created_revision',
    'updated_revision', 'superseded_by',
  ]);
  requireKnownKeys(item, allowed, label);
  const itemId = cleanText(item.id, `${label}.id`, { maxBytes: 32 });
  requireCondition(isItemId(itemId), `${label}.id không hợp lệ`);
  const evidence = asList(item.evidence, `${label}.evidence`).map((entry, idx) =>
    normalizeEvidence(entry, `${label}.evidence[${idx}]`)
  );
  requireCondition(evidence.length > 0, `${label}.evidence không được rỗng`);
  const status = choice(item.status, STATUSES, `${label}.status`);
  const conflicts = cleanIdList(item.conflicts_with, `${label}.conflicts_with`);
  const supersededBy = optionalText(item.superseded_by, `${label}.superseded_by`, { maxBytes: 32 });
  if (supersededBy !== null) {
    requireCondition(isItemId(supersededBy), `${label}.superseded_by không hợp lệ`);
  }
  return {
    id: itemId,
    kind: choice(item.kind, KINDS, `${label}.kind`),
    scope: normalizeScope(item.scope, `${label}.scope`),
    assertion: cleanText(item.assertion, `${label}.assertion`, { maxBytes: LEGACY_ASSERTION_MAX_BYTES }),
    confidence: choice(item.confidence, CONFIDENCE_LEVELS, `${label}.confidence`),
    importance: choice(item.importance, IMPORTANCE_LEVELS, `${label}.importance`),
    status,
    source: choice(item.source, SOURCES, `${label}.source`),
    reason: cleanText(item.reason, `${label}.reason`, { maxBytes: 480 }),
    conflicts_with: conflicts,
    confirmation_count: asInt(item.confirmation_count, `${label}.confirmation_count`, { minimum: 1 }),
    evidence,
    created_revision: asInt(item.created_revision, `${label}.created_revision`, { minimum: 1 }),
    updated_revision: asInt(item.updated_revision, `${label}.updated_revision`, { minimum: 1 }),
    superseded_by: supersededBy,
  };
}

function scopeFitsStore(scope, book) {
  if (book === null) return true;
  return scope.level === 'book' && (scope.value || '').toLowerCase() === book.toLowerCase();
}

function validateState(value, { store }) {
  const state = asMapping(value, 'state');
  const allowed = new Set([
    'schema_version', 'state_revision', 'next_item_number', 'items', 'journal', 'applied_transactions', 'book',
  ]);
  requireKnownKeys(state, allowed, 'state');
  requireCondition(
    state.schema_version === STATE_SCHEMA_VERSION,
    `state.schema_version phải là ${STATE_SCHEMA_VERSION}`
  );
  let book = null;
  if (store.kind === 'book') {
    book = cleanText(state.book, 'state.book', { maxBytes: 180 });
    requireCondition(
      store.book !== null && book.toLowerCase() === store.book.toLowerCase(),
      `state.book "${book}" không khớp với truyện đích "${store.book}"`
    );
  } else {
    requireCondition(
      !Object.prototype.hasOwnProperty.call(state, 'book'),
      'State cấp dự án không được chứa state.book (đây thực chất là state cấp truyện). ' +
        'Nếu --workspace đang trỏ vào thư mục truyện trong truyen-dai/ hoặc truyen-ngan/, hãy đổi sang gốc workspace và đặt thư mục truyện ở --book-root; ' +
        'nếu là bố cục đơn truyện thì truyền kèm --book-root {workspace} để tự động chuyển vào .story/tri-nho-tac-gia/cap-truyen/'
    );
  }
  const revision = asInt(state.state_revision, 'state.state_revision');
  const nextNumber = asInt(state.next_item_number, 'state.next_item_number', { minimum: 1 });
  const rawItems = asMapping(state.items, 'state.items');
  const items = {};
  let maxNumber = 0;
  for (const [rawId, rawItem] of Object.entries(rawItems)) {
    const normalized = normalizeItem(rawItem, `state.items.${rawId}`);
    requireCondition(rawId === normalized.id, `Khóa state.items ${rawId} không khớp với item id`);
    requireCondition(
      rawId.startsWith(store.prefix),
      `state.items.${rawId} không thuộc kho ${store.label} (tiền tố phải là ${store.prefix})`
    );
    requireCondition(
      scopeFitsStore(normalized.scope, book),
      `Phạm vi của state.items.${rawId} không thuộc truyện "${book}"`
    );
    maxNumber = Math.max(maxNumber, idNumber(rawId));
    requireCondition(
      normalized.created_revision <= normalized.updated_revision && normalized.updated_revision <= revision,
      `Phiên bản sửa đổi của state.items.${rawId} vượt trước state hiện tại`
    );
    items[rawId] = normalized;
  }
  requireCondition(nextNumber > maxNumber, 'state.next_item_number phải lớn hơn mọi item id đã cấp');
  for (const [itemId, item] of Object.entries(items)) {
    for (const conflictId of item.conflicts_with) {
      requireCondition(
        Object.prototype.hasOwnProperty.call(items, conflictId) && conflictId !== itemId,
        `state.items.${itemId} chứa conflict id không hợp lệ`
      );
    }
    if (item.superseded_by !== null) {
      requireCondition(
        Object.prototype.hasOwnProperty.call(items, item.superseded_by) && item.superseded_by !== itemId,
        `state.items.${itemId} chứa superseded_by không hợp lệ`
      );
    }
    if (item.status === 'active') {
      requireCondition(item.conflicts_with.length === 0, `Mục active ${itemId} không được giữ conflicts`);
    }
    if (item.status === 'pending') {
      requireCondition(item.conflicts_with.length === 0, `Mục pending ${itemId} không được giữ conflicts`);
    }
    if (item.status === 'conflict') {
      requireCondition(item.conflicts_with.length > 0, `Mục conflict ${itemId} phải tham chiếu ít nhất một mục active`);
      requireCondition(
        item.conflicts_with.every((cid) => items[cid].status === 'active'),
        `Mục conflict ${itemId} chỉ được tham chiếu các mục active`
      );
    }
    if (item.status !== 'superseded') {
      requireCondition(item.superseded_by === null, `Chỉ mục superseded mới được đặt superseded_by (${itemId})`);
    }
  }
  const journal = asList(state.journal, 'state.journal');
  requireCondition(journal.length === revision, 'Độ dài state.journal phải bằng state.state_revision');
  const journalRevisions = new Map();
  for (let index = 0; index < journal.length; index += 1) {
    const mapping = asMapping(journal[index], `state.journal[${index}]`);
    requireKnownKeys(
      mapping,
      new Set(['revision', 'transaction_id', 'committed_at', 'summaries']),
      `state.journal[${index}]`
    );
    const entryRevision = asInt(mapping.revision, `state.journal[${index}].revision`, { minimum: 1 });
    requireCondition(entryRevision === index + 1, `state.journal[${index}].revision phải là ${index + 1}`);
    const transactionId = cleanText(mapping.transaction_id, `state.journal[${index}].transaction_id`, { maxBytes: 128 });
    requireCondition(!journalRevisions.has(transactionId), `state.journal lặp transaction_id ${transactionId}`);
    journalRevisions.set(transactionId, entryRevision);
    cleanText(mapping.committed_at, `state.journal[${index}].committed_at`, { maxBytes: 64 });
    const summaries = asList(mapping.summaries, `state.journal[${index}].summaries`);
    requireCondition(summaries.length > 0, `state.journal[${index}].summaries không được rỗng`);
    for (let sIdx = 0; sIdx < summaries.length; sIdx += 1) {
      cleanText(summaries[sIdx], `state.journal[${index}].summaries[${sIdx}]`, { maxBytes: 768 });
    }
  }
  const transactions = asMapping(state.applied_transactions, 'state.applied_transactions');
  const txKeys = Object.keys(transactions);
  requireCondition(
    txKeys.length === journalRevisions.size && txKeys.every((k) => journalRevisions.has(k)),
    'state.applied_transactions phải khớp với các transaction_id trong state.journal'
  );
  for (const [transactionId, record] of Object.entries(transactions)) {
    cleanText(transactionId, 'khóa state.applied_transactions', { maxBytes: 128 });
    const mapping = asMapping(record, `state.applied_transactions.${transactionId}`);
    requireKnownKeys(mapping, new Set(['revision', 'digest', 'item_ids']), `state.applied_transactions.${transactionId}`);
    const txRevision = asInt(mapping.revision, `state.applied_transactions.${transactionId}.revision`, { minimum: 1 });
    requireCondition(
      txRevision === journalRevisions.get(transactionId),
      `state.applied_transactions.${transactionId}.revision không khớp với journal`
    );
    const digest = cleanText(mapping.digest, `state.applied_transactions.${transactionId}.digest`, { maxBytes: 64 });
    requireCondition(
      /^[0-9a-f]{64}$/.test(digest),
      `state.applied_transactions.${transactionId}.digest không hợp lệ`
    );
    const itemIds = cleanIdList(mapping.item_ids, `state.applied_transactions.${transactionId}.item_ids`);
    requireCondition(itemIds.length > 0, `state.applied_transactions.${transactionId}.item_ids không được rỗng`);
    requireCondition(
      itemIds.every((id) => Object.prototype.hasOwnProperty.call(items, id)),
      `state.applied_transactions.${transactionId}.item_ids tham chiếu mục không tồn tại`
    );
  }
  const result = {
    schema_version: STATE_SCHEMA_VERSION,
    state_revision: revision,
    next_item_number: nextNumber,
    items,
    journal: deepClone(journal),
    applied_transactions: deepClone(transactions),
  };
  if (book !== null) {
    result.book = book;
  }
  return result;
}

function loadState(store) {
  if (!exists(store.statePath)) return null;
  return validateState(readJson(store.statePath), { store });
}

function normalizePreference(value, label, { allowStatus }) {
  const preference = asMapping(value, label);
  const allowed = new Set([
    'kind', 'scope', 'assertion', 'quote', 'source_ref', 'source', 'confidence', 'importance', 'reason',
  ]);
  if (allowStatus) {
    allowed.add('status');
    allowed.add('conflicts_with');
  }
  requireKnownKeys(preference, allowed, label);
  const rawSource = preference.source;
  requireCondition(
    rawSource !== 'repeated_correction' && rawSource !== 'inferred_pattern',
    `${label}.source "${rawSource}" không còn được ghi mới: trí nhớ tác giả chỉ ghi sở thích tác giả nêu rõ, ` +
      'không suy diễn từ việc sửa lặp lại hay bản thảo; dùng explicit_user cho lời tác giả nói trực tiếp'
  );
  const source = choice(rawSource, WRITE_SOURCES, `${label}.source`);
  const status = allowStatus && preference.status !== undefined ? preference.status : 'active';
  requireCondition(status === 'active', `${label}.status "${status}": ${NO_CANDIDATES}`);
  const conflicts =
    allowStatus && preference.conflicts_with !== undefined
      ? cleanIdList(preference.conflicts_with, `${label}.conflicts_with`)
      : [];
  requireCondition(conflicts.length === 0, `${label}.conflicts_with: ${NO_CANDIDATES}`);
  return {
    kind: choice(preference.kind, KINDS, `${label}.kind`),
    scope: normalizeScope(preference.scope, `${label}.scope`),
    assertion: cleanText(preference.assertion, `${label}.assertion`, { maxBytes: LEGACY_ASSERTION_MAX_BYTES }),
    quote: cleanText(preference.quote, `${label}.quote`, { maxBytes: 768 }),
    source_ref: optionalText(preference.source_ref, `${label}.source_ref`, { maxBytes: 240 }),
    source,
    confidence: choice(preference.confidence, CONFIDENCE_LEVELS, `${label}.confidence`),
    importance: choice(preference.importance, IMPORTANCE_LEVELS, `${label}.importance`),
    status,
    reason: cleanText(preference.reason, `${label}.reason`, { maxBytes: 480 }),
    conflicts_with: conflicts,
  };
}

function normalizeTransaction(value) {
  const transaction = asMapping(value, 'transaction');
  requireKnownKeys(
    transaction,
    new Set(['schema_version', 'transaction_id', 'expected_state_revision', 'operations']),
    'transaction'
  );
  requireCondition(
    transaction.schema_version === INPUT_SCHEMA_VERSION,
    `transaction.schema_version phải là ${INPUT_SCHEMA_VERSION}`
  );
  const transactionId = cleanText(transaction.transaction_id, 'transaction.transaction_id', { maxBytes: 128 });
  const operations = asList(transaction.operations, 'transaction.operations');
  requireCondition(
    operations.length >= 1 && operations.length <= 32,
    'transaction.operations phải chứa từ 1 đến 32 thao tác'
  );
  const normalizedOperations = [];
  for (let index = 0; index < operations.length; index += 1) {
    const label = `transaction.operations[${index}]`;
    const operation = asMapping(operations[index], label);
    const action = operation.action;
    if (action === 'remember') {
      requireKnownKeys(operation, new Set(['action', 'preference']), label);
      normalizedOperations.push({
        action,
        preference: normalizePreference(operation.preference, `${label}.preference`, { allowStatus: true }),
      });
    } else if (action === 'decide') {
      throw new AuthorMemoryError(`${label}.action decide đã bị bỏ: ${NO_CANDIDATES}`);
    } else if (action === 'replace') {
      requireKnownKeys(operation, new Set(['action', 'old_ids', 'preference']), label);
      const oldIds = cleanIdList(operation.old_ids, `${label}.old_ids`);
      requireCondition(oldIds.length > 0, `${label}.old_ids không được rỗng`);
      normalizedOperations.push({
        action,
        old_ids: oldIds,
        preference: normalizePreference(operation.preference, `${label}.preference`, { allowStatus: false }),
      });
    } else if (action === 'forget') {
      requireKnownKeys(operation, new Set(['action', 'item_id', 'quote', 'reason']), label);
      normalizedOperations.push({
        action,
        item_id: cleanIdList([operation.item_id], `${label}.item_id`, { maximum: 1 })[0],
        quote: cleanText(operation.quote, `${label}.quote`, { maxBytes: 768 }),
        reason: cleanText(operation.reason, `${label}.reason`, { maxBytes: 480 }),
      });
    } else {
      throw new AuthorMemoryError(`${label}.action phải là một trong: remember, replace, forget`);
    }
  }
  return {
    schema_version: INPUT_SCHEMA_VERSION,
    transaction_id: transactionId,
    expected_state_revision: asInt(transaction.expected_state_revision, 'transaction.expected_state_revision'),
    operations: normalizedOperations,
  };
}

function normalizeRecordEvent(value) {
  const event = asMapping(value, 'event');
  requireKnownKeys(event, new Set(['schema_version', 'event_id', 'operation']), 'event');
  requireCondition(event.schema_version === INPUT_SCHEMA_VERSION, `event.schema_version phải là ${INPUT_SCHEMA_VERSION}`);
  const eventId = cleanText(event.event_id, 'event.event_id', { maxBytes: 120 });
  const normalized = normalizeTransaction({
    schema_version: INPUT_SCHEMA_VERSION,
    transaction_id: `record:${eventId}`,
    expected_state_revision: 0,
    operations: [event.operation],
  });
  return { event_id: eventId, operation: normalized.operations[0] };
}

// ---------------------------------------------------------------------------
// Định tuyến (Routing)
// ---------------------------------------------------------------------------

function scopeStoreKind(scope) {
  return scope.level === 'book' ? 'book' : 'project';
}

function storeKindLabel(kind) {
  return kind === 'book' ? 'cấp truyện (BP)' : 'cấp dự án (AP)';
}

function operationStoreKind(operation, label) {
  const action = operation.action;
  if (action === 'forget') {
    return idStore(operation.item_id);
  }
  const preference = operation.preference;
  const kind = scopeStoreKind(preference.scope);
  if (action === 'remember') {
    return kind;
  }
  for (const oldId of operation.old_ids) {
    requireCondition(
      idStore(oldId) === kind,
      `${label} replace không thể vượt kho: ${oldId} ở ${storeKindLabel(idStore(oldId))}, mục mới thuộc ${storeKindLabel(kind)}; ` +
        'hãy tách thành forget + remember, hoặc migrate mục book cũ trước'
    );
  }
  return kind;
}

function transactionStoreKind(transaction) {
  const kinds = new Set(
    transaction.operations.map((op, index) => operationStoreKind(op, `transaction.operations[${index}]`))
  );
  requireCondition(
    kinds.size === 1,
    'Một giao dịch chỉ được ghi vào một kho: thao tác cấp dự án (global/genre/workflow hoặc mã AP) và cấp truyện (book hoặc mã BP) phải tách riêng'
  );
  return [...kinds][0];
}

// ---------------------------------------------------------------------------
// Giao dịch (Transactions)
// ---------------------------------------------------------------------------

function transactionDigest(transaction) {
  const canonical = JSON.stringify(sortKeysDeep(transaction));
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function fingerprint(preference) {
  const scope = preference.scope;
  const value = {
    kind: preference.kind,
    scope: { level: scope.level, value: scope.value === null ? null : scope.value.toLowerCase() },
    assertion: preference.assertion.toLowerCase(),
  };
  return JSON.stringify(sortKeysDeep(value));
}

function checkNewItemAssertion(preference, warnings) {
  const size = utf8Bytes(preference.assertion);
  if (size > ASSERTION_MAX_BYTES) {
    warnings.push(
      `Trường assertion của mục mới dài ${size} byte, vượt mức gợi ý ${ASSERTION_MAX_BYTES} byte (không chặn ghi; ` +
        'nên cô đọng thành một câu, ghi bối cảnh vào reason).'
    );
  }
}

function requireScopeFitsStore(state, scope) {
  const book = state.book ?? null;
  if (book === null) {
    requireCondition(
      scope.level !== 'book',
      'Mục cấp book bắt buộc truyền --book-root {thu-muc-truyen} — trí nhớ đi theo truyện tại {truyen}/.story/tri-nho-tac-gia/, không ghi vào kho cấp dự án'
    );
  } else {
    requireCondition(
      scopeFitsStore(scope, book),
      `Phạm vi book "${scope.value}" không khớp với kho của truyện "${book}"`
    );
  }
}

function nextItemId(state) {
  const prefix = state.book !== undefined && state.book !== null ? STORE_PREFIX.book : STORE_PREFIX.project;
  const itemId = `${prefix}${String(state.next_item_number).padStart(3, '0')}`;
  state.next_item_number += 1;
  return itemId;
}

function allocateItem(state, preference, revision, warnings = []) {
  checkNewItemAssertion(preference, warnings);
  requireScopeFitsStore(state, preference.scope);
  return {
    id: nextItemId(state),
    kind: preference.kind,
    scope: deepClone(preference.scope),
    assertion: preference.assertion,
    confidence: preference.confidence,
    importance: preference.importance,
    status: preference.status,
    source: preference.source,
    reason: preference.reason,
    conflicts_with: [...preference.conflicts_with],
    confirmation_count: 1,
    evidence: [{ quote: preference.quote, source_ref: preference.source_ref }],
    created_revision: revision,
    updated_revision: revision,
    superseded_by: null,
  };
}

function bestLevel(first, second) {
  return RANK[first] >= RANK[second] ? first : second;
}

function addEvidence(item, quote, sourceRef) {
  const existsEntry = item.evidence.some((e) => e.quote === quote && e.source_ref === sourceRef);
  if (!existsEntry) {
    item.evidence.push({ quote, source_ref: sourceRef });
  }
}

function requireItem(state, itemId, label) {
  requireCondition(Object.prototype.hasOwnProperty.call(state.items, itemId), `${label} tham chiếu mục không tồn tại ${itemId}`);
  return state.items[itemId];
}

function applyRemember(state, preference, revision, warnings = []) {
  requireScopeFitsStore(state, preference.scope);
  const prefFp = fingerprint(preference);
  for (const item of Object.values(state.items)) {
    if (!['active', ...LEGACY_LIVE_STATUSES].includes(item.status) || fingerprint(item) !== prefFp) {
      continue;
    }
    requireCondition(item.status !== 'conflict', `Ứng viên xung đột cũ ${item.id} cần dùng replace để thay mục xung đột hoặc dùng forget`);
    addEvidence(item, preference.quote, preference.source_ref);
    item.confirmation_count += 1;
    item.confidence = bestLevel(item.confidence, preference.confidence);
    item.importance = bestLevel(item.importance, preference.importance);
    item.updated_revision = revision;
    item.reason = preference.reason;
    item.status = 'active';
    return `Củng cố ${item.id}: ${item.assertion}`;
  }
  const item = allocateItem(state, preference, revision, warnings);
  state.items[item.id] = item;
  return `Thêm mới ${item.id} (${item.status}): ${item.assertion}`;
}

function releaseConflicts(state, removedIds, revision) {
  let released = 0;
  for (const candidate of Object.values(state.items)) {
    if (candidate.status !== 'conflict') continue;
    const retained = candidate.conflicts_with.filter((id) => !removedIds.has(id));
    if (retained.length === candidate.conflicts_with.length) continue;
    candidate.conflicts_with = retained;
    candidate.updated_revision = revision;
    if (retained.length === 0) {
      candidate.status = 'pending';
      released += 1;
    }
  }
  return released;
}

function applyReplace(state, operation, revision, warnings = []) {
  const oldItems = operation.old_ids.map((itemId) => requireItem(state, itemId, 'replace'));
  for (const item of oldItems) {
    requireCondition(
      ['active', 'conflict', 'pending'].includes(item.status),
      `Mục tiêu replace ${item.id} đã ở trạng thái ${item.status}`
    );
  }
  const replacement = allocateItem(state, operation.preference, revision, warnings);
  replacement.status = 'active';
  replacement.conflicts_with = [];
  state.items[replacement.id] = replacement;
  for (const item of oldItems) {
    item.status = 'superseded';
    item.superseded_by = replacement.id;
    item.updated_revision = revision;
  }
  const released = releaseConflicts(state, new Set(oldItems.map((i) => i.id)), revision);
  const replaced = oldItems.map((i) => i.id).join(', ');
  const suffix = released ? `; ${released} ứng viên xung đột khác đã lùi về pending` : '';
  return `Dùng ${replacement.id} thay thế ${replaced}: ${replacement.assertion}${suffix}`;
}

function applyForget(state, operation, revision) {
  const item = requireItem(state, operation.item_id, 'forget');
  requireCondition(
    ['active', 'pending', 'conflict'].includes(item.status),
    `Mục tiêu forget ${item.id} đã ở trạng thái ${item.status}`
  );
  item.status = 'superseded';
  item.superseded_by = null;
  item.reason = operation.reason;
  item.updated_revision = revision;
  addEvidence(item, operation.quote, null);
  const released = releaseConflicts(state, new Set([item.id]), revision);
  const suffix = released ? `; ${released} ứng viên xung đột khác đã lùi về pending` : '';
  return `Bỏ ghi nhớ ${item.id}: ${item.assertion}${suffix}`;
}

function committedNow() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
}

function sealTransaction(updated, transactionId, digest, summaries, { store }) {
  const revision = updated.state_revision + 1;
  updated.state_revision = revision;
  updated.journal.push({
    revision,
    transaction_id: transactionId,
    committed_at: committedNow(),
    summaries,
  });
  const itemIds = Object.entries(updated.items)
    .filter(([, item]) => item.updated_revision === revision)
    .map(([id]) => id)
    .sort((a, b) => idNumber(a) - idNumber(b));
  requireCondition(itemIds.length > 0, 'Giao dịch không cập nhật mục trí nhớ nào');
  updated.applied_transactions[transactionId] = {
    revision,
    digest,
    item_ids: itemIds,
  };
  return validateState(updated, { store });
}

function applyTransaction(state, transaction, digest, { store }) {
  const applied = state.applied_transactions[transaction.transaction_id];
  if (applied !== undefined) {
    requireCondition(applied.digest === digest, 'transaction_id đã được dùng với nội dung khác');
    return {
      updated: state,
      summaries: [`Giao dịch đã áp dụng tại phiên bản ${applied.revision}, lần này chạy lại an toàn (idempotent)`],
      replayed: true,
      txWarnings: [],
    };
  }
  requireCondition(
    transaction.expected_state_revision === state.state_revision,
    `Phiên bản state đã cũ: mong đợi ${transaction.expected_state_revision}, hiện tại ${state.state_revision}`
  );
  const updated = deepClone(state);
  const revision = updated.state_revision + 1;
  const summaries = [];
  const txWarnings = [];
  for (const operation of transaction.operations) {
    if (operation.action === 'remember') {
      summaries.push(applyRemember(updated, operation.preference, revision, txWarnings));
    } else if (operation.action === 'replace') {
      summaries.push(applyReplace(updated, operation, revision, txWarnings));
    } else {
      summaries.push(applyForget(updated, operation, revision));
    }
  }
  return {
    updated: sealTransaction(updated, transaction.transaction_id, digest, summaries, { store }),
    summaries,
    replayed: false,
    txWarnings,
  };
}

// ---------------------------------------------------------------------------
// File hiển thị phụ (Derived views)
// ---------------------------------------------------------------------------

function scopeLabel(scope) {
  if (scope.level === 'global') return 'Toàn cục';
  const labels = { genre: 'Thể loại', book: 'Truyện này', workflow: 'Quy trình' };
  return `${labels[scope.level]}: ${scope.value}`;
}

function storeCaption(state) {
  const book = state.book ?? null;
  if (book === null) {
    return 'Trí nhớ cấp dự án (toàn cục, thể loại, quy trình); trí nhớ cấp truyện nằm trong thư mục `.story/tri-nho-tac-gia/` của từng truyện.';
  }
  return `Trí nhớ cấp truyện của "${book}"; trí nhớ toàn cục, thể loại, quy trình nằm trong \`.story/tri-nho-tac-gia/\` ở gốc workspace.`;
}

function renderProfile(state) {
  const lines = [
    '# Hồ sơ tác giả',
    '',
    '<!-- Được sinh bởi author_memory_commit.js, không sửa tay; thay đổi hãy gửi qua giao dịch. -->',
    '',
    `> Trạng thái sửa đổi: ${state.state_revision}. ${storeCaption(state)} Chỉ liệt kê sở thích đã xác nhận; yêu cầu hiện tại của tác giả, thiết lập truyện và kiểm tra cứng luôn ưu tiên cao hơn.`,
    '',
  ];
  const active = Object.values(state.items).filter((item) => item.status === 'active');
  for (const kind of KINDS) {
    lines.push(`## ${KIND_TITLES[kind]}`, '');
    const items = active
      .filter((item) => item.kind === kind)
      .sort((a, b) => idNumber(a.id) - idNumber(b.id));
    if (!items.length) {
      lines.push('- Chưa có', '');
      continue;
    }
    for (const item of items) {
      lines.push(
        `- **${item.id}** [${scopeLabel(item.scope)} | Quan trọng: ${item.importance}` +
          ` | Tin cậy: ${item.confidence} | Xác nhận ${item.confirmation_count} lần] ${item.assertion}`
      );
    }
    lines.push('');
  }
  return `${lines.join('\n').replace(/\s+$/, '')}\n`;
}

function renderJournal(state) {
  const lines = [
    '# Nhật ký thay đổi trí nhớ tác giả',
    '',
    '<!-- Được sinh bởi author_memory_commit.js, không sửa tay; bản ghi mới nhất nằm trên cùng. -->',
    '',
    `> ${storeCaption(state)}`,
    '',
  ];
  if (!state.journal.length) {
    lines.push('Chưa có thay đổi.', '');
  }
  const recent = state.journal.slice(-100).reverse();
  for (const entry of recent) {
    lines.push(`## r${entry.revision} · ${entry.committed_at}`, '', `- Giao dịch: \`${entry.transaction_id}\``);
    for (const summary of entry.summaries) {
      lines.push(`- ${summary}`);
    }
    lines.push('');
  }
  return `${lines.join('\n').replace(/\s+$/, '')}\n`;
}

function renderViews(state) {
  const views = {
    'ho-so-tac-gia.md': renderProfile(state),
    'nhat-ky-thay-doi.md': renderJournal(state),
  };
  const softTargets = { 'ho-so-tac-gia.md': PROFILE_MAX_BYTES, 'nhat-ky-thay-doi.md': JOURNAL_MAX_BYTES };
  const viewWarnings = [];
  for (const [name, payload] of Object.entries(views)) {
    const size = utf8Bytes(payload);
    requireCondition(
      size <= VIEW_HARD_CAP_BYTES,
      `${name} (${size} byte) vượt giới hạn cứng ${VIEW_HARD_CAP_BYTES} byte; hãy dọn gọn trí nhớ cũ trước`
    );
    if (size > softTargets[name]) {
      viewWarnings.push(
        `${name} hiện dài ${size} byte, vượt mức gợi ý ${softTargets[name]} byte (không chặn ghi; nói "dọn trí nhớ tác giả" để gộp mục cũ)`
      );
    }
  }
  return { views, viewWarnings };
}

function writeSnapshot(store, state) {
  const { views, viewWarnings } = renderViews(state);
  const statePayload = jsonPayload(state);
  requireCondition(
    utf8Bytes(statePayload) <= STATE_MAX_BYTES,
    `_author-memory-state.json vượt giới hạn ${STATE_MAX_BYTES} byte`
  );
  for (const [name, payload] of Object.entries(views)) {
    writeIfChanged(path.join(store.root, name), payload);
  }
  const legacyView = path.join(store.root, LEGACY_PENDING_VIEW);
  if (isFile(legacyView)) {
    fs.unlinkSync(legacyView);
  }
  writeIfChanged(store.statePath, statePayload);
  return viewWarnings;
}

// ---------------------------------------------------------------------------
// Truy vấn & ngân sách byte (Query & budget)
// ---------------------------------------------------------------------------

function sameScopeValue(itemValue, requested) {
  return (
    requested !== null &&
    requested !== undefined &&
    itemValue !== null &&
    itemValue !== undefined &&
    itemValue.toLowerCase() === requested.toLowerCase()
  );
}

function summarizeAssertion(assertion, limit = 18) {
  const chars = Array.from(assertion);
  return chars.length <= limit ? assertion : `${chars.slice(0, limit).join('')}...`;
}

function compactItem(item) {
  return { id: item.id, kind: item.kind, scope: item.scope, assertion: item.assertion };
}

function renderLine(item) {
  return `- ${item.assertion} (${item.id})`;
}

function lineBytes(item) {
  return utf8Bytes(`${renderLine(item)}\n`);
}

const SCOPE_RANK = { book: 0, genre: 1, workflow: 2, global: 3 };

function compareQueryItems(a, b) {
  const aKey = [
    -RANK[a.importance],
    SCOPE_RANK[a.scope.level],
    -a.updated_revision,
    -a.confirmation_count,
    idNumber(a.id),
  ];
  const bKey = [
    -RANK[b.importance],
    SCOPE_RANK[b.scope.level],
    -b.updated_revision,
    -b.confirmation_count,
    idNumber(b.id),
  ];
  for (let i = 0; i < aKey.length; i += 1) {
    if (aKey[i] !== bKey[i]) return aKey[i] - bKey[i];
  }
  return 0;
}

function fitItems(sortedItems, revision, extra = null) {
  const kept = [];
  const dropped = [];
  let used = 0;
  for (const item of sortedItems) {
    const size = lineBytes(item);
    if (used + size > QUERY_MAX_BYTES) {
      dropped.push(item);
      continue;
    }
    kept.push(item);
    used += size;
  }
  const omittedSummaries = {};
  const omittedImportance = {};
  for (const item of dropped) {
    omittedSummaries[item.id] = summarizeAssertion(item.assertion);
    omittedImportance[item.id] = item.importance;
  }
  const result = {
    ok: true,
    command: 'query',
    initialized: true,
    revision,
    items: kept.map(compactItem),
    lines: kept.map(renderLine),
    omitted: dropped.length,
    omitted_ids: dropped.map((item) => item.id),
    omitted_summaries: omittedSummaries,
    omitted_importance: omittedImportance,
    ...(extra || {}),
  };
  return { result, omittedIds: result.omitted_ids };
}

function buildQueryResult(candidates, projectState, bookState) {
  const extra = {};
  if (bookState !== null) {
    extra.book_revision = bookState.state_revision;
  }
  const revision = projectState !== null ? projectState.state_revision : 0;
  return fitItems(candidates, revision, extra);
}

function activeOfKinds(state, kinds) {
  if (state === null) return [];
  const kindSet = kinds instanceof Set ? kinds : new Set(kinds);
  return Object.values(state.items).filter((item) => item.status === 'active' && kindSet.has(item.kind));
}

function mergedQuery(projectState, bookState, kinds, requestedScopes) {
  const relevant = (item) => {
    if (item.status !== 'active' || !kinds.has(item.kind)) return false;
    const level = item.scope.level;
    if (level === 'global') return true;
    return level !== 'book' && sameScopeValue(item.scope.value, requestedScopes[level]);
  };
  const candidates = [];
  if (projectState !== null) {
    for (const item of Object.values(projectState.items)) {
      if (relevant(item)) candidates.push(item);
    }
  }
  if (bookState !== null) {
    candidates.push(...activeOfKinds(bookState, kinds));
  }
  candidates.sort(compareQueryItems);
  return buildQueryResult(candidates, projectState, bookState);
}

function sliceWeight(items) {
  return items.reduce((acc, item) => acc + lineBytes(item), 0);
}

function worstCaseItems(projectState, bookState, kinds) {
  const pool = activeOfKinds(projectState, kinds).filter((item) => item.scope.level !== 'book');
  const worst = pool.filter((item) => item.scope.level === 'global');
  const slices = { genre: new Map(), workflow: new Map() };
  for (const item of pool) {
    const level = item.scope.level;
    if (level !== 'global') {
      const key = (item.scope.value || '').toLowerCase();
      if (!slices[level].has(key)) slices[level].set(key, []);
      slices[level].get(key).push(item);
    }
  }
  for (const level of ['genre', 'workflow']) {
    if (slices[level].size > 0) {
      let heaviest = null;
      let maxWeight = -1;
      for (const group of slices[level].values()) {
        const w = sliceWeight(group);
        if (w > maxWeight) {
          maxWeight = w;
          heaviest = group;
        }
      }
      if (heaviest) worst.push(...heaviest);
    }
  }
  worst.push(...activeOfKinds(bookState, kinds));
  worst.sort(compareQueryItems);
  return worst;
}

function legacyBookItems(projectState) {
  if (projectState === null) return [];
  return Object.values(projectState.items).filter(
    (item) => item.scope.level === 'book' && ['active', 'pending', 'conflict'].includes(item.status)
  );
}

function queryBudgetWarnings(projectState, bookState) {
  const warnings = [];
  for (const [task, kinds] of Object.entries(QUERY_COMBOS)) {
    const worst = worstCaseItems(projectState, bookState, kinds);
    const { omittedIds } = buildQueryResult(worst, projectState, bookState);
    if (!omittedIds.length) continue;
    const assertions = Object.fromEntries(worst.map((item) => [item.id, item.assertion]));
    const shown = omittedIds
      .slice(0, 3)
      .map((id) => `${id} "${summarizeAssertion(assertions[id])}"`)
      .join('; ');
    const more = omittedIds.length > 3 ? ` và ${omittedIds.length - 3} mục khác` : '';
    warnings.push(
      `Truy vấn xấu nhất cho "${task}" không nhét hết ${omittedIds.length} mục nên chúng sẽ không vào prompt: ` +
        `${shown}${more} — vượt ngân sách chèn ${QUERY_MAX_BYTES} byte. ` +
        'Nói "dọn trí nhớ tác giả" để gộp mục đồng nghĩa hoặc tắt mục cũ.'
    );
  }
  return warnings;
}

function visibleStates(store, updated, workspace, bookRoot, book) {
  try {
    if (store.kind === 'project') {
      const other = bookRoot ? loadState(bookStore(workspace, bookRoot, book)) : null;
      return { projectState: updated, bookState: other, loadWarnings: [] };
    }
    return { projectState: loadState(projectStore(workspace)), bookState: updated, loadWarnings: [] };
  } catch (err) {
    if (!(err instanceof AuthorMemoryError)) throw err;
    const otherLabel = store.kind === 'project' ? 'cấp truyện' : 'cấp dự án';
    const notice = `Đã ghi vào kho ${store.label}; nhưng đọc kho ${otherLabel} thất bại nên cảnh báo ngân sách chưa tính kho đó: ${err.message}`;
    return store.kind === 'project'
      ? { projectState: updated, bookState: null, loadWarnings: [notice] }
      : { projectState: null, bookState: updated, loadWarnings: [notice] };
  }
}

// ---------------------------------------------------------------------------
// Lệnh (Commands)
// ---------------------------------------------------------------------------

function prepareWorkspace(workspace, bookRoot = null) {
  requireCondition(isDir(workspace), `Thư mục workspace không tồn tại: ${workspace}`);
  relocateMisplacedBookState(workspace, bookRoot);
}

function storeFields(store) {
  const fields = { store: store.kind, root: store.root };
  if (store.book !== null) {
    fields.book = store.book;
  }
  return fields;
}

function commandInit(workspace, bookRoot, book) {
  prepareWorkspace(workspace, bookRoot);
  const store = bookRoot ? bookStore(workspace, bookRoot, book) : projectStore(workspace);
  return withStoreWriteLock(store, () => {
    let state = loadState(store);
    if (state === null) {
      state = emptyState(store.book);
    }
    const viewWarnings = writeSnapshot(store, state);
    const out = { ok: true, command: 'init', revision: state.state_revision, ...storeFields(store) };
    if (viewWarnings.length) out.warnings = viewWarnings;
    return out;
  });
}

function commandCommit(workspace, bookRoot, book, inputPath) {
  prepareWorkspace(workspace, bookRoot);
  const transaction = normalizeTransaction(readJson(inputPath));
  const store = resolveTargetStore(transactionStoreKind(transaction), workspace, bookRoot, book);
  requireCondition(exists(store.statePath), `Trí nhớ tác giả ${store.label} chưa được khởi tạo; hãy chạy init trước`);
  return withStoreWriteLock(store, () => {
    requireCondition(exists(store.statePath), `Trí nhớ tác giả ${store.label} chưa được khởi tạo; hãy chạy init trước`);
    const state = loadState(store);
    const digest = transactionDigest(transaction);
    const { updated, summaries, replayed, txWarnings } = applyTransaction(state, transaction, digest, { store });
    const viewWarnings = writeSnapshot(store, updated);
    const { projectState, bookState, loadWarnings } = visibleStates(store, updated, workspace, bookRoot, book);
    return {
      ok: true,
      command: 'commit',
      revision: updated.state_revision,
      transaction_id: transaction.transaction_id,
      replayed,
      item_ids: updated.applied_transactions[transaction.transaction_id].item_ids,
      summaries,
      warnings: [...txWarnings, ...viewWarnings, ...loadWarnings, ...queryBudgetWarnings(projectState, bookState)],
      ...storeFields(store),
    };
  });
}

function commandRecord(workspace, bookRoot, book, inputPath) {
  prepareWorkspace(workspace, bookRoot);
  const event = normalizeRecordEvent(readJson(inputPath));
  const store = resolveTargetStore(operationStoreKind(event.operation, 'event.operation'), workspace, bookRoot, book);
  return withStoreWriteLock(store, () => {
    let state = loadState(store);
    if (state === null) {
      state = emptyState(store.book);
    }
    const transactionId = `record:${event.event_id}`;
    const applied = state.applied_transactions[transactionId];
    const expectedRevision = applied !== undefined ? applied.revision - 1 : state.state_revision;
    const transaction = {
      schema_version: INPUT_SCHEMA_VERSION,
      transaction_id: transactionId,
      expected_state_revision: expectedRevision,
      operations: [event.operation],
    };
    const digest = transactionDigest(transaction);
    const { updated, summaries, replayed, txWarnings } = applyTransaction(state, transaction, digest, { store });
    const viewWarnings = writeSnapshot(store, updated);
    const record = updated.applied_transactions[transactionId];
    const itemIds = record.item_ids;
    const receipt = `Biên nhận trí nhớ tác giả: r${record.revision} · ${itemIds.join(', ')}`;
    const { projectState, bookState, loadWarnings } = visibleStates(store, updated, workspace, bookRoot, book);
    return {
      ok: true,
      command: 'record',
      revision: updated.state_revision,
      applied_revision: record.revision,
      event_id: event.event_id,
      replayed,
      item_ids: itemIds,
      receipt,
      summaries,
      warnings: [...txWarnings, ...viewWarnings, ...loadWarnings, ...queryBudgetWarnings(projectState, bookState)],
      ...storeFields(store),
    };
  });
}

function commandQuery(workspace, bookRoot, kinds, book, genre, workflow) {
  prepareWorkspace(workspace, bookRoot);
  requireCondition(
    Array.isArray(kinds) && kinds.length > 0,
    'query bắt buộc truyền rõ --kind (chọn loại theo lệnh query trong references/author-memory.md), không còn mặc định trả về toàn bộ'
  );
  const projectState = loadState(projectStore(workspace));
  const bookState = bookRoot ? loadState(bookStore(workspace, bookRoot, book)) : null;
  if (projectState === null && bookState === null) {
    return {
      ok: true,
      command: 'query',
      initialized: false,
      revision: 0,
      items: [],
      lines: [],
      omitted: 0,
      omitted_ids: [],
      omitted_summaries: {},
      omitted_importance: {},
    };
  }
  const requestedScopes = {
    genre: optionalText(genre, 'query.genre', { maxBytes: 180 }),
    workflow: optionalText(workflow, 'query.workflow', { maxBytes: 180 }),
  };
  const { result } = mergedQuery(projectState, bookState, new Set(kinds), requestedScopes);
  const totalBytes = result.lines.reduce((acc, line) => acc + utf8Bytes(`${line}\n`), 0);
  requireCondition(totalBytes <= QUERY_MAX_BYTES, 'Kết quả dòng truy vấn vượt ngân sách byte cố định');
  return result;
}

function checkStore(store, { strict = false } = {}) {
  const state = loadState(store);
  requireCondition(state !== null, `Trí nhớ tác giả ${store.label} chưa được khởi tạo`);
  const { views, viewWarnings } = renderViews(state);
  const driftWarnings = [];
  for (const [name, expected] of Object.entries(views)) {
    const viewPath = path.join(store.root, name);
    if (!exists(viewPath)) {
      if (strict) {
        throw new AuthorMemoryError(`Thiếu file hiển thị phụ: ${viewPath}`);
      }
      driftWarnings.push({
        store: store.kind,
        type: 'missing_view',
        file: name,
        path: viewPath,
        message: `Thiếu file hiển thị phụ: ${viewPath} (hãy hỏi tác giả: có dựng lại từ _author-memory-state.json không?)`,
        prompt: 'Hãy hỏi tác giả: dựng lại file hiển thị từ _author-memory-state.json hay bổ sung giao dịch?',
      });
      continue;
    }
    if (fs.readFileSync(viewPath, 'utf8').replace(/\r\n/g, '\n') !== expected) {
      if (strict) {
        throw new AuthorMemoryError(`File hiển thị phụ đã cũ hoặc bị sửa tay: ${viewPath}`);
      }
      driftWarnings.push({
        store: store.kind,
        type: 'view_drift',
        file: name,
        path: viewPath,
        message:
          `File hiển thị phụ đã cũ hoặc bị sửa tay: ${viewPath} (phát hiện sửa tay hoặc chưa đồng bộ; ` +
          'hãy hỏi tác giả: muốn đưa thay đổi thủ công vào qua giao dịch hay dựng lại từ _author-memory-state.json?)',
        prompt: 'Hãy hỏi tác giả: đưa thay đổi thủ công vào _author-memory-state.json hay dựng lại file hiển thị từ JSON?',
      });
    }
  }
  const counts = {};
  for (const status of STATUSES) {
    counts[status] = Object.values(state.items).filter((item) => item.status === status).length;
  }
  return { revision: state.state_revision, counts, driftWarnings, viewWarnings };
}

function commandCheck(workspace, bookRoot, book, { strict = false } = {}) {
  prepareWorkspace(workspace, bookRoot);
  const project = projectStore(workspace);
  const result = { ok: true, command: 'check' };
  const driftWarnings = [];
  const viewWarnings = [];
  if (bookRoot) {
    const store = bookStore(workspace, bookRoot, book);
    const checked = checkStore(store, { strict });
    result.book = { name: store.book, root: store.root, revision: checked.revision, counts: checked.counts };
    driftWarnings.push(...checked.driftWarnings);
    viewWarnings.push(...checked.viewWarnings);
    if (exists(project.statePath)) {
      const projChecked = checkStore(project, { strict });
      result.project = { root: project.root, revision: projChecked.revision, counts: projChecked.counts };
      driftWarnings.push(...projChecked.driftWarnings);
      viewWarnings.push(...projChecked.viewWarnings);
    }
  } else {
    const projChecked = checkStore(project, { strict });
    result.project = { root: project.root, revision: projChecked.revision, counts: projChecked.counts };
    driftWarnings.push(...projChecked.driftWarnings);
    viewWarnings.push(...projChecked.viewWarnings);
  }
  const primary = result.project || result.book;
  result.revision = primary.revision;
  result.counts = primary.counts;
  result.drift_warnings = driftWarnings;
  if (viewWarnings.length) {
    result.warnings = viewWarnings;
  }
  return result;
}

function migrationDigest(item) {
  return transactionDigest({
    id: item.id,
    kind: item.kind,
    scope: item.scope,
    assertion: item.assertion,
  });
}

function migratedItem(source, newId, revision, idMap) {
  const item = deepClone(source);
  item.id = newId;
  item.created_revision = revision;
  item.updated_revision = revision;
  item.superseded_by = null;
  item.conflicts_with = source.conflicts_with.filter((old) => Object.prototype.hasOwnProperty.call(idMap, old)).map((old) => idMap[old]);
  if (item.status === 'conflict' && item.conflicts_with.length === 0) {
    item.status = 'pending';
  }
  return item;
}

function migrationRecords(state) {
  const records = {};
  for (const [transactionId, record] of Object.entries(state.applied_transactions)) {
    if (transactionId.startsWith(MIGRATE_PREFIX)) {
      const sourceId = transactionId.slice(MIGRATE_PREFIX.length);
      if (isItemId(sourceId)) {
        records[sourceId] = record.item_ids[0];
      }
    }
  }
  return records;
}

function applySingle(state, transactionId, digest, mutate, summaries, { store }) {
  const updated = deepClone(state);
  mutate(updated, updated.state_revision + 1);
  return sealTransaction(updated, transactionId, digest, summaries, { store });
}

function commandMigrate(workspace, bookRoot, book) {
  prepareWorkspace(workspace, bookRoot);
  requireCondition(
    bookRoot !== null && bookRoot !== undefined,
    'migrate bắt buộc truyền --book-root {thu-muc-truyen}'
  );
  const project = projectStore(workspace);
  const store = bookStore(workspace, bookRoot, book);
  if (!exists(project.statePath)) {
    const bookState = loadState(store);
    return {
      ok: true,
      command: 'migrate',
      migrated: [],
      project_revision: 0,
      revision: bookState !== null ? bookState.state_revision : 0,
      warnings: queryBudgetWarnings(null, bookState),
      ...storeFields(store),
    };
  }
  return withStoreWriteLock(project, () => {
    let projectState = loadState(project);
    const buildResult = (migrated, bookState) => ({
      ok: true,
      command: 'migrate',
      migrated,
      project_revision: projectState !== null ? projectState.state_revision : 0,
      revision: bookState !== null ? bookState.state_revision : 0,
      warnings: queryBudgetWarnings(projectState, bookState),
      ...storeFields(store),
    });

    if (projectState === null) return buildResult([], loadState(store));
    const legacy = legacyBookItems(projectState)
      .filter((item) => sameScopeValue(item.scope.value, store.book))
      .sort((a, b) => idNumber(a.id) - idNumber(b.id));
    if (!exists(store.statePath) && !legacy.length) {
      return buildResult([], null);
    }
    return withStoreWriteLock(store, () => {
      let bookState = loadState(store);
      if (bookState === null) {
        if (!legacy.length) return buildResult([], null);
        bookState = emptyState(store.book);
      }
      const idMap = migrationRecords(bookState);

      for (const item of legacy) {
        if (Object.prototype.hasOwnProperty.call(idMap, item.id)) continue;
        const transactionId = `${MIGRATE_PREFIX}${item.id}`;
        const newId = `${STORE_PREFIX.book}${String(bookState.next_item_number).padStart(3, '0')}`;
        const preview = migratedItem(item, newId, 1, idMap);
        bookState = applySingle(
          bookState,
          transactionId,
          migrationDigest(item),
          (updated, revision) => {
            updated.next_item_number += 1;
            updated.items[newId] = migratedItem(item, newId, revision, idMap);
          },
          [`Chuyển vào ${item.id} → ${newId} (${preview.status}): ${item.assertion}`],
          { store }
        );
        idMap[item.id] = newId;
      }
      writeSnapshot(store, bookState);

      const migrated = legacy.map((item) => ({ from: item.id, to: idMap[item.id] }));
      if (legacy.length) {
        const transactionId = `${MIGRATE_PREFIX}${store.book.toLowerCase()}:r${projectState.state_revision + 1}`;
        const digest = transactionDigest({ transaction_id: transactionId, migrated });
        const summaries = migrated.map(
          (pair) => `Chuyển ra ${pair.from} → ${pair.to}: ${projectState.items[pair.from].assertion}`
        );
        projectState = applySingle(
          projectState,
          transactionId,
          digest,
          (updated, revision) => {
            for (const item of legacy) {
              const target = updated.items[item.id];
              target.status = 'superseded';
              target.superseded_by = null;
              target.conflicts_with = [];
              target.reason = `Đã chuyển sang kho cấp truyện "${store.book}": ${idMap[item.id]}`;
              target.updated_revision = revision;
            }
            releaseConflicts(updated, new Set(Object.keys(idMap)), revision);
          },
          summaries,
          { store: project }
        );
        writeSnapshot(project, projectState);
      }
      return buildResult(migrated, bookState);
    });
  });
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseCliArgs(argv) {
  if (!argv.length || argv[0] === '-h' || argv[0] === '--help') {
    return { help: argv.length > 0, error: argv.length === 0 ? 'Thiếu lệnh command' : null };
  }
  const command = argv[0];
  if (!['init', 'commit', 'record', 'query', 'migrate', 'check'].includes(command)) {
    return { error: `Lệnh không hợp lệ: ${command}` };
  }
  const args = {
    command,
    workspace: null,
    bookRoot: null,
    book: null,
    input: null,
    kind: [],
    genre: null,
    workflow: null,
    strict: false,
  };
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    const readVal = (flag) => {
      if (token.includes('=')) return token.slice(token.indexOf('=') + 1);
      if (i + 1 >= argv.length) throw new Error(`${flag} cần một giá trị`);
      return argv[++i];
    };
    try {
      if (token === '--workspace' || token.startsWith('--workspace=')) {
        args.workspace = readVal('--workspace');
      } else if (token === '--book-root' || token.startsWith('--book-root=')) {
        args.bookRoot = readVal('--book-root');
      } else if (token === '--book' || token.startsWith('--book=')) {
        args.book = readVal('--book');
      } else if ((command === 'commit' || command === 'record') && (token === '--input' || token.startsWith('--input='))) {
        args.input = readVal('--input');
      } else if (command === 'check' && token === '--strict') {
        args.strict = true;
      } else if (command === 'query' && (token === '--kind' || token.startsWith('--kind='))) {
        const val = readVal('--kind');
        if (!KINDS.includes(val)) {
          return { error: `Giá trị --kind không hợp lệ: ${val} (chọn trong ${KINDS.join(', ')})` };
        }
        args.kind.push(val);
      } else if (command === 'query' && (token === '--genre' || token.startsWith('--genre='))) {
        args.genre = readVal('--genre');
      } else if (command === 'query' && (token === '--workflow' || token.startsWith('--workflow='))) {
        args.workflow = readVal('--workflow');
      } else {
        return { error: `Tham số không nhận diện được: ${token}` };
      }
    } catch (err) {
      return { error: err.message };
    }
  }
  if (!args.workspace) return { error: 'Thiếu tham số bắt buộc --workspace' };
  if ((command === 'commit' || command === 'record') && !args.input) {
    return { error: 'Thiếu tham số bắt buộc --input' };
  }
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  if (args.help) {
    process.stdout.write(
      'Cách dùng: node author_memory_commit.js {init,commit,record,query,migrate,check} --workspace DIR [--book-root DIR] [--book NAME] [--input FILE] [--kind KIND ...] [--genre GENRE] [--workflow WORKFLOW] [--strict]\n'
    );
    return 0;
  }
  if (args.error) {
    process.stderr.write(`Lỗi: ${args.error}\n`);
    return 2;
  }
  try {
    let result;
    if (args.command === 'init') {
      result = commandInit(args.workspace, args.bookRoot, args.book);
    } else if (args.command === 'commit') {
      result = commandCommit(args.workspace, args.bookRoot, args.book, args.input);
    } else if (args.command === 'record') {
      result = commandRecord(args.workspace, args.bookRoot, args.book, args.input);
    } else if (args.command === 'query') {
      result = commandQuery(
        args.workspace,
        args.bookRoot,
        args.kind.length ? args.kind : null,
        args.book,
        args.genre,
        args.workflow
      );
    } else if (args.command === 'migrate') {
      result = commandMigrate(args.workspace, args.bookRoot, args.book);
    } else {
      result = commandCheck(args.workspace, args.bookRoot, args.book, { strict: args.strict });
    }
    emit(result);
    return 0;
  } catch (err) {
    if (err instanceof AuthorMemoryError) {
      emit({ ok: false, error: err.message }, { error: true });
      return 2;
    }
    throw err;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  KINDS,
  QUERY_COMBOS,
  QUERY_MAX_BYTES,
  ASSERTION_MAX_BYTES,
  AuthorMemoryError,
  compactItem,
  lineBytes,
  compareQueryItems,
  fitItems,
  mergedQuery,
  sliceWeight,
  queryBudgetWarnings,
  commandInit,
  commandCommit,
  commandRecord,
  commandQuery,
  commandMigrate,
  commandCheck,
  withStoreWriteLock,
  projectStore,
  bookStore,
  main,
};

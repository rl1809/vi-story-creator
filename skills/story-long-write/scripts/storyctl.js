#!/usr/bin/env node
'use strict';
/**
 * Đo số từ, đặt mốc kiểm tra, kiểm tra chất lượng và commit chương truyện dài.
 *
 * `chapter check --plain` diễn đạt cùng kết quả kiểm tra bằng lời dễ hiểu cho tác giả,
 * kèm thống kê độ vụn đoạn/câu và tỷ lệ hành động so với suy nghĩ nội tâm (chỉ tham khảo, không chặn).
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const core = require('./wordcount_core.js');
const tracking = require('./tracking_commit.js');
const { usesRelaxedParagraphs } = require('./long_write_utils.js');

const {
  MEASUREMENT_SCHEMA,
  METRIC,
  WordcountError,
  require: requireCondition,
  normalizeAuthorRange,
  invalidWordcountResult,
  measureWordcount,
  evaluateWordcount,
  checkpointWordcount,
  targetFromOutline,
  effectiveAuthorRange,
  resolveBookDir,
  readChapterOutline,
  readProjectChapter,
  readUtf8Strict,
  buildProjectWordcountRecord,
} = core;

const CHAPTER_CHECK_SCHEMA = 'story-chapter-check/v1';
const CHAPTER_ERROR_SCHEMA = 'story-chapter-error/v1';
const WORK_ROOT = ['.story', 'work'];

const SHORT_PARAGRAPH_CHARS = 20;
const LONG_PARAGRAPH_CHARS = 100;
const HUMAN_SHORT_PARAGRAPH_RATIO = 0.38;
const HUMAN_NARRATIVE_SENTENCE_MEDIAN = 23;
const HUMAN_SHORT_PARAGRAPH_RANGE = [0.16, 0.62];
const HUMAN_NARRATIVE_SENTENCE_RANGE = [15, 35];

const HUMAN_BODY_ACTION_SENTENCE_RATIO = 0.12;
const HUMAN_BODY_ACTION_SENTENCE_RANGE = [0.03, 0.23];
const HUMAN_THOUGHT_CAUSAL_SENTENCE_RATIO = 0.15;
const HUMAN_THOUGHT_CAUSAL_SENTENCE_RANGE = [0.04, 0.28];
const HUMAN_PURE_NARR_MEDIAN = 23;
const HUMAN_DLG_PARA_MEDIAN = 28;
const HUMAN_NARR_CONN_PER_1K = 8.2;
const HUMAN_TC_BA_RATIO = 0.85;

const _STRUCTURAL_DIVIDER_RE = /^[-*_—─━=]{3,}$/;
const _FRONTMATTER_KEY_RE = /^[A-Za-z_\p{L}][^:\n]{0,80}:/u;
const _QUOTED = /“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/g;
const _HAS_QUOTE_RE = /[“”「」『』"]/;
const _VIS_WORD_RE = /[\p{L}\p{N}]+/gu;
const _COLLOQUIAL_CONN_RE =
  /(?:nhưng mà|nhưng|tuy nhiên|song|dù vậy|bởi vì|vì thế|cho nên|thế nên|ngặt nỗi|lại đúng lúc|thật ra|nói thật|dù sao|ai ngờ|không ngờ|may mà|cũng may|thà rằng|đỡ phải|kết quả|dù thế nào|vấn đề là|chẳng trách|chỉ là|trái lại|rốt cuộc|đành phải|chẳng lẽ|vừa định|ngay cả|chứ sao|thảo nào|tội gì|nào ngờ)/gi;
const CAMERA_REPORT_WARNING_MESSAGE = 'Lời kể thiên về câu vụn mô tả động tác thuần, thiếu toan tính nội tâm và từ nối nhân quả tự nhiên';
const _BODY_ACTION_SENTENCE_RE =
  /(?:ngón tay|đầu ngón|bàn tay|nắm đấm|cổ tay|tay áo|vạt áo|yết hầu|hốc mắt|đáy mắt|ánh mắt|tầm mắt|chân mày|khóe môi|khóe miệng|bờ vai|hơi thở|vươn tay|đưa tay|giơ tay|cầm lên|nhặt lên|lấy ra|rút ra|móc ra|chụp lấy|siết chặt|nắm chặt|bóp chặt|ấn xuống|đè xuống|kéo ra|đẩy ra|mở ra|đóng lại|đặt xuống|đưa cho|vén lên|xoay người|quay đầu|ngẩng đầu|cúi đầu|cúi người|bước tới|đi về phía|ngồi xuống|đứng dậy|nhìn chằm chằm|liếc qua|nhìn về phía)/i;
const _THOUGHT_CAUSAL_SENTENCE_RE =
  /(?:bởi vì|cho nên|đã vậy|đỡ phải|nếu không|nếu thế|chẳng trách|thảo nào|ngặt nỗi|rõ ràng|dù sao|đành|may mà|thật ra|nói trắng ra|tận cùng|biết rõ|hiểu rõ|rõ mồn một|cảm thấy|tưởng rằng|tính toán|nhẩm tính|cân nhắc|nghi ngờ|lo lắng|sợ rằng|hối hận|nghĩ bụng|thầm nghĩ|thầm mắng|lòng hiểu rõ|nào ngờ|ai ngờ|quyết định|chắc mẩm|rốt cuộc|trái lại|vốn dĩ|vậy nên)/i;

// Khớp quy ước bỏ qua khử mùi AI (bo-mui-ai:bo-qua và deslop:skip)
const DESLOP_SKIP = /<!--[ \t]*(?:bo-mui-ai[ \t]*[:：][ \t]*bo-qua|deslop[ \t]*[:：][ \t]*skip)[ \t]*-->/i;

const NODE_REQUIRED =
  'Kiểm tra chất lượng (mẫu câu AI, thoái hóa, dấu câu, chép dàn ý) cần Node.js nhưng máy chưa có `node`. ' +
  'Cài Node.js 18 trở lên và xác nhận `node --version` chạy được rồi thử lại; chưa có thì không thể commit chương này.';

const CHECK_EXIT_CODES = {
  ready: 0,
  review_required: 0,
  needs_decision: 0,
  blocked: 1,
  invalid: 1,
  tool_unavailable: 3,
};
const REVIEW_GUIDANCE =
  'Cần rà soát kỹ: nên chỉnh sửa; nếu xác nhận cốt truyện cần giữ thì khi commit truyền `--ack <rule-id>:<lý do ngắn>`';
const ERROR_EXIT_CODES = { TOOL_UNAVAILABLE: 3 };
const ACCEPT_FLOOR_RATIO = 0.5;
const PLAIN_SHOWN = 8;

class CliArgumentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CliArgumentError';
  }
}

class ChapterRefused extends WordcountError {
  constructor(code, message, details = null) {
    super(message);
    this.name = 'ChapterRefused';
    this.code = code;
    this.details = details;
  }
}

function isFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function wordLen(str) {
  const m = String(str || '').match(_VIS_WORD_RE);
  return m ? m.length : 0;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round3(value) {
  return Number(value.toFixed(3));
}

function stripHtmlComments(text) {
  const src = text || '';
  let out = '';
  let cursor = 0;
  while (cursor < src.length) {
    const start = src.indexOf('<!--', cursor);
    if (start === -1) {
      out += src.slice(cursor);
      break;
    }
    out += src.slice(cursor, start);
    const end = src.indexOf('-->', start + 4);
    if (end === -1) {
      out += src.slice(start);
      break;
    }
    cursor = end + 3;
  }
  return out;
}

function _stripLeadingFrontmatter(text) {
  const normalized = text.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  if (!lines.length || lines[0].trim() !== '---') return normalized;
  const limit = Math.min(lines.length, 201);
  for (let i = 1; i < limit; i += 1) {
    if (lines[i].trim() === '---') {
      const block = lines.slice(1, i);
      if (block.some((line) => _FRONTMATTER_KEY_RE.test(line.trim()))) {
        return lines.slice(i + 1).join('\n');
      }
      break;
    }
  }
  return normalized;
}

function _narrativeSentences(text) {
  const withoutFrontmatter = _stripLeadingFrontmatter(text.replace(/^\ufeff/, ''));
  const cleaned = stripHtmlComments(withoutFrontmatter);
  const lines = cleaned.split(/\r?\n/).map((line) => line.trim());
  const paragraphs = lines.filter((line) => line && !line.startsWith('#') && !_STRUCTURAL_DIVIDER_RE.test(line));
  const sentences = [];
  for (const line of paragraphs) {
    const stripped = line.replace(_QUOTED, '');
    for (const part of stripped.split(/[。！？!?…]+/)) {
      const compact = part.trim();
      if (wordLen(compact) > 0) sentences.push(compact);
    }
  }
  return { paragraphs, sentences };
}

function fragmentation(text) {
  const { paragraphs, sentences } = _narrativeSentences(text);
  const paraLengths = paragraphs.map((line) => wordLen(line));
  const short = paraLengths.filter((len) => len < SHORT_PARAGRAPH_CHARS).length;
  const over100 = paraLengths.filter((len) => len > LONG_PARAGRAPH_CHARS).length;
  const lengths = sentences.map((sentence) => wordLen(sentence));
  return {
    paragraphs: paragraphs.length,
    short_paragraphs: short,
    short_paragraph_ratio: paragraphs.length ? round3(short / paragraphs.length) : null,
    paragraph_median_chars: median(paraLengths),
    paragraphs_over_100: over100,
    narrative_sentences: lengths.length,
    narrative_sentence_median: median(lengths),
    human_reference: {
      short_paragraph_ratio: HUMAN_SHORT_PARAGRAPH_RATIO,
      narrative_sentence_median: HUMAN_NARRATIVE_SENTENCE_MEDIAN,
      short_paragraph_range: [...HUMAN_SHORT_PARAGRAPH_RANGE],
      narrative_sentence_range: [...HUMAN_NARRATIVE_SENTENCE_RANGE],
    },
  };
}

function proseBalance(text) {
  const { paragraphs, sentences } = _narrativeSentences(text);
  const total = sentences.length;
  const actHits = sentences.filter((s) => _BODY_ACTION_SENTENCE_RE.test(s)).length;
  const thoughtHits = sentences.filter((s) => _THOUGHT_CAUSAL_SENTENCE_RE.test(s)).length;
  const pureNarrLens = [];
  const dlgParaLens = [];
  let narrVisWords = 0;
  let connHits = 0;

  for (const line of paragraphs) {
    const plen = wordLen(line);
    if (_HAS_QUOTE_RE.test(line)) {
      dlgParaLens.push(plen);
    } else {
      pureNarrLens.push(plen);
    }
    const stripped = line.replace(_QUOTED, '').trim();
    if (!stripped) continue;
    narrVisWords += wordLen(stripped);
    _COLLOQUIAL_CONN_RE.lastIndex = 0;
    while (_COLLOQUIAL_CONN_RE.exec(stripped) !== null) connHits += 1;
  }

  const actRatioRaw = total ? actHits / total : null;
  const thoughtRatioRaw = total ? thoughtHits / total : null;
  const pureNarrMedian = median(pureNarrLens);
  const dlgParaMedian = median(dlgParaLens);
  const narrConnPer1k = narrVisWords > 0 ? round3((connHits / narrVisWords) * 1000) : null;
  const tcBaRatio = total ? round3(thoughtRatioRaw / Math.max(actRatioRaw, 0.01)) : null;

  // Cảnh báo advisory không chặn: bắt chương lệch nặng về mô tả động tác cơ học, thiếu nội tâm và từ nối.
  const cameraReportImbalance =
    total >= 15 &&
    narrVisWords >= 400 &&
    narrConnPer1k !== null &&
    (
      (thoughtRatioRaw < 0.04 && actRatioRaw >= 0.15 && narrConnPer1k <= 7.0 && (pureNarrMedian === null || pureNarrMedian >= 26)) ||
      (actRatioRaw > 0.23 && tcBaRatio < 0.25 && narrConnPer1k <= 7.0)
    );

  return {
    narrative_sentences: total,
    body_action_sentences: actHits,
    body_action_sentence_ratio: total ? round3(actRatioRaw) : null,
    thought_causal_sentences: thoughtHits,
    thought_causal_sentence_ratio: total ? round3(thoughtRatioRaw) : null,
    pure_narr_median: pureNarrMedian,
    dlg_para_median: dlgParaMedian,
    narr_conn_per_1k: narrConnPer1k,
    tc_ba_ratio: tcBaRatio,
    advisory: cameraReportImbalance
      ? {
          level: 'advisory',
          code: 'camera-report-telegraph',
          message: CAMERA_REPORT_WARNING_MESSAGE,
        }
      : null,
    human_reference: {
      body_action_sentence_ratio: HUMAN_BODY_ACTION_SENTENCE_RATIO,
      body_action_sentence_range: [...HUMAN_BODY_ACTION_SENTENCE_RANGE],
      thought_causal_sentence_ratio: HUMAN_THOUGHT_CAUSAL_SENTENCE_RATIO,
      thought_causal_sentence_range: [...HUMAN_THOUGHT_CAUSAL_SENTENCE_RANGE],
      pure_narr_median: HUMAN_PURE_NARR_MEDIAN,
      dlg_para_median: HUMAN_DLG_PARA_MEDIAN,
      narr_conn_per_1k: HUMAN_NARR_CONN_PER_1K,
      tc_ba_ratio: HUMAN_TC_BA_RATIO,
    },
  };
}

function stripHtmlCommentsLine(line, inComment) {
  let result = '';
  let pos = 0;
  let commenting = inComment;
  while (pos < line.length) {
    if (commenting) {
      const end = line.indexOf('-->', pos);
      if (end < 0) return { text: result, inComment: true };
      pos = end + 3;
      commenting = false;
    } else {
      const start = line.indexOf('<!--', pos);
      if (start < 0) {
        result += line.slice(pos);
        break;
      }
      result += line.slice(pos, start);
      pos = start + 4;
      commenting = true;
    }
  }
  return { text: result, inComment: commenting };
}

function paragraphRhythm(text, project = null) {
  const relaxedGenre = usesRelaxedParagraphs(project);
  const rawLines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const paras = [];
  let inComment = false;
  for (let i = 0; i < rawLines.length; i += 1) {
    const stripped = stripHtmlCommentsLine(rawLines[i], inComment);
    const ln = stripped.text;
    inComment = stripped.inComment;
    const trimmed = ln.trim();
    if (!trimmed || /^#{1,6}\s/.test(trimmed) || /^-{3,}$/.test(trimmed) || /^[…·.\-—~*=]{2,}$/.test(trimmed)) continue;
    const len = wordLen(trimmed);
    if (len > 0) paras.push({ line: i + 1, len });
  }
  if (!paras.length) {
    return {
      paragraph_count: 0,
      avg_chars: null,
      short_30_ratio: null,
      heavy_lines: [],
      relaxed_genre: relaxedGenre,
      advisory: null,
    };
  }
  const totalWords = paras.reduce((sum, p) => sum + p.len, 0);
  const avgWords = Number((totalWords / paras.length).toFixed(1));
  const short30Count = paras.filter((p) => p.len <= 30).length;
  const short30Ratio = Number((short30Count / paras.length).toFixed(3));
  const heavyThreshold = relaxedGenre ? 75 : 65;
  const heavyLines = paras
    .filter((p) => p.len >= heavyThreshold)
    .sort((a, b) => b.len - a.len || a.line - b.line)
    .slice(0, 6)
    .map((p) => p.line)
    .sort((a, b) => a - b);
  const avgLimit = relaxedGenre ? 55 : 45;
  const shortFloor = relaxedGenre ? 0.25 : 0.4;
  const isHeavy = paras.length >= 8 && totalWords >= 600 && (avgWords > avgLimit || short30Ratio < shortFloor);
  const lineHint = heavyLines.length
    ? `, nên ưu tiên tách ngắn các đoạn dài ở dòng ${heavyLines.join(', ')}`
    : ', nên tách các đoạn gộp nhiều hành động theo hành động / đối thoại / phản ứng';
  return {
    paragraph_count: paras.length,
    avg_chars: avgWords,
    short_30_ratio: short30Ratio,
    heavy_lines: heavyLines,
    relaxed_genre: relaxedGenre,
    advisory: isHeavy
      ? {
          code: 'heavy-paragraphs',
          message: `Đoạn văn hơi dày (trung bình ${avgWords} từ/đoạn, đoạn ngắn ≤30 từ chiếm ${Math.round(short30Ratio * 100)}%)${lineHint}, cho dễ đọc trên màn hình điện thoại.`,
        }
      : null,
  };
}

function trackingCall(fn, ...args) {
  try {
    return fn(...args);
  } catch (err) {
    if (err instanceof tracking.TrackingError || (err && err.name === 'TrackingError')) {
      throw new WordcountError(err.message);
    }
    throw err;
  }
}

function jsonLine(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function textLines(lines) {
  process.stdout.write(`${lines.join('\n')}\n`);
}

function readJsonObject(filePath, label) {
  let value;
  try {
    const { text } = readUtf8Strict(filePath);
    value = JSON.parse(text);
  } catch (err) {
    throw new WordcountError(`Không đọc được ${label}: ${err.message}`);
  }
  requireCondition(value !== null && typeof value === 'object' && !Array.isArray(value), `${label} phải là JSON object`);
  return value;
}

function chapterWorkDir(project, chapter) {
  const s = String(chapter);
  const padded = s.padStart(Math.max(3, s.length), '0');
  return path.join(path.resolve(String(project)), ...WORK_ROOT, `chuong-${padded}`);
}

function unlinkSymlink(targetPath) {
  try {
    fs.unlinkSync(targetPath);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EISDIR')) {
      fs.rmdirSync(targetPath);
      return;
    }
    throw err;
  }
}

function removeChapterWorkDir(project, chapter) {
  const dirPath = chapterWorkDir(project, chapter);
  let lst;
  try {
    lst = fs.lstatSync(dirPath);
  } catch {
    return null;
  }
  if (lst.isSymbolicLink()) {
    unlinkSymlink(dirPath);
  } else if (lst.isDirectory()) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  } else {
    return null;
  }
  for (const parent of [path.dirname(dirPath), path.dirname(path.dirname(dirPath))]) {
    try {
      fs.rmdirSync(parent);
    } catch {
      break;
    }
  }
  return [...WORK_ROOT, path.basename(dirPath)].join('/');
}

function jsonFindings(output) {
  let value;
  try {
    value = JSON.parse(output);
  } catch {
    return null;
  }
  const findings = value && typeof value === 'object' && !Array.isArray(value) ? value.findings : null;
  if (!Array.isArray(findings) || !findings.every((row) => row && typeof row === 'object' && !Array.isArray(row))) {
    return null;
  }
  return findings;
}

function semanticAdvisories(advisories) {
  return advisories.filter((row) => row.review !== 'mechanical').length;
}

function deslopSkipped(bodyPath) {
  const text = fs.readFileSync(bodyPath, 'utf8').replace(/^\ufeff/, '');
  const head = text.split(/\r?\n/).slice(0, 6).join('\n');
  return DESLOP_SKIP.test(head);
}

function runNodeScript(scriptPath, args) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
    windowsHide: true,
  });
}

const _hooks = { runNodeScript, checkBlockingQuality: null };

function checkBlockingQuality(outline, body) {
  const root = __dirname;
  const exempt = deslopSkipped(body);
  const blocking = [];
  const reviewRequired = [];
  const advisories = [];
  const toolErrors = [];

  for (const [name, script] of [
    ['ai-pattern', 'check-ai-patterns.js'],
    ['degeneration', 'check-degeneration.js'],
  ]) {
    const scriptPath = path.join(root, script);
    if (!isFile(scriptPath)) {
      toolErrors.push({ type: 'TOOL_UNAVAILABLE', tool: script, message: `Thiếu file ${script}` });
      continue;
    }
    const scriptArgs =
      name === 'ai-pattern'
        ? ['--mode=long', '--check', '--json', '--fail-on=blocking', String(body)]
        : ['--check', '--json', '--fail-on=blocking', String(body)];
    const completed = _hooks.runNodeScript(scriptPath, scriptArgs);
    const findings = jsonFindings(completed.stdout || '');
    if (findings === null || (completed.status !== 0 && completed.status !== 1)) {
      toolErrors.push({
        type: 'TOOL_ERROR',
        tool: script,
        source: name,
        message: (completed.stderr || '').trim() || `${script} thoát với mã ${completed.status} mà không có JSON findings`,
      });
      continue;
    }
    for (const finding of findings) {
      const row = { source: name, ...finding };
      if (name === 'degeneration' && row.review === undefined) {
        row.review = 'mechanical';
      }
      if (
        exempt &&
        name === 'ai-pattern' &&
        (finding.severity === 'blocking' || finding.severity === 'review_required')
      ) {
        advisories.push({ ...row, severity: 'advisory', exempted: 'bo-mui-ai:bo-qua' });
        continue;
      }
      if (finding.severity === 'blocking') {
        blocking.push(row);
      } else if (finding.severity === 'review_required') {
        reviewRequired.push({ ...row, rule_id: finding.type });
      } else {
        advisories.push(row);
      }
    }
  }

  const punctuation = path.join(root, 'normalize-punctuation.js');
  if (!isFile(punctuation)) {
    toolErrors.push({
      type: 'TOOL_UNAVAILABLE',
      tool: 'normalize-punctuation.js',
      message: 'Thiếu file normalize-punctuation.js',
    });
  } else {
    const completed = _hooks.runNodeScript(punctuation, ['--check', String(body)]);
    if (completed.status === 1) {
      const rawOut = (completed.stdout || completed.stderr || '').trim();
      const lines = rawOut
        ? rawOut
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [];
      blocking.push({
        type: 'PUNCTUATION_NOT_NORMALIZED',
        message: lines.length ? lines.join('\n') : rawOut,
      });
    } else if (completed.status !== 0) {
      toolErrors.push({
        type: 'TOOL_ERROR',
        tool: 'normalize-punctuation.js',
        message: (completed.stderr || '').trim() || `thoát với mã ${completed.status}`,
      });
    }
  }

  const outlineCopy = path.join(root, 'check-outline-copy.js');
  if (!isFile(outlineCopy)) {
    toolErrors.push({
      type: 'TOOL_UNAVAILABLE',
      tool: 'check-outline-copy.js',
      message: 'Thiếu file check-outline-copy.js',
    });
  } else {
    const completed = _hooks.runNodeScript(outlineCopy, ['--outline', String(outline), String(body)]);
    if (completed.status === 1) {
      advisories.push({
        source: 'outline-copy',
        type: 'OUTLINE_COPY_REVIEW',
        review: 'semantic',
        message: (completed.stdout || '').trim(),
      });
    } else if (completed.status !== 0) {
      toolErrors.push({
        type: 'TOOL_ERROR',
        tool: 'check-outline-copy.js',
        message: (completed.stderr || '').trim() || `thoát với mã ${completed.status}`,
      });
    }
  }

  return {
    status: toolErrors.length
      ? 'unavailable'
      : blocking.length
        ? 'fail'
        : reviewRequired.length
          ? 'review_required'
          : 'pass',
    blocking_findings: blocking,
    review_required_items: reviewRequired,
    advisories,
    semantic_advisories: semanticAdvisories(advisories),
    tool_errors: toolErrors,
  };
}
_hooks.checkBlockingQuality = checkBlockingQuality;

function checkStatus(length, quality) {
  if (quality.status === 'unavailable') return 'tool_unavailable';
  if (quality.status === 'fail') return 'blocked';
  if (length.status === 'invalid') return 'invalid';
  if (quality.status === 'review_required') return 'review_required';
  return length.status === 'internal_pass' || length.status === 'borderline' ? 'ready' : 'needs_decision';
}

function chapterCheck(project, chapter, authorRange = null) {
  const { outlinePath, bodyPath, target, authorRange: effectiveRange } = readProjectChapter(
    project,
    chapter,
    authorRange
  );
  let body;
  try {
    ({ text: body } = readUtf8Strict(bodyPath));
  } catch (err) {
    throw new WordcountError(`Không đọc được chính văn: ${err.message}`);
  }
  const length = evaluateWordcount(body, target, { chapter, authorRange: effectiveRange });
  const quality = _hooks.checkBlockingQuality(outlinePath, bodyPath);
  const reviewItems = quality.review_required_items || [];
  const status = checkStatus(length, quality);
  let actions;
  if (status === 'ready') {
    actions = ['commit'];
  } else if (status === 'review_required') {
    if (length.status === 'over') {
      actions = ['compress-once', 'accept-current-length', 'revise-outline-or-target', 'discard'];
    } else if (length.status === 'under') {
      actions = ['accept-current-length', 'revise-outline-or-target', 'discard'];
    } else {
      actions = ['revise', 'commit-with-ack'];
    }
  } else if (status !== 'needs_decision') {
    actions = [];
  } else if (length.status === 'over') {
    actions = ['compress-once', 'accept-current-length', 'revise-outline-or-target', 'discard'];
  } else {
    actions = ['accept-current-length', 'revise-outline-or-target', 'discard'];
  }
  let state = null;
  let trackingStateMissing = false;
  try {
    state = trackingCall(tracking.loadState, project);
  } catch (err) {
    if (err instanceof WordcountError && /tracking state is missing/i.test(err.message)) {
      trackingStateMissing = true;
    } else {
      throw err;
    }
  }
  let compression = null;
  if (length.status === 'over' && (quality.status === 'pass' || quality.status === 'review_required')) {
    const actual = length.actual;
    compression = {
      mode: 'single_pass_remove_only',
      remove_to_internal_band: {
        min: actual - length.internal_band.max,
        max: actual - length.internal_band.min,
      },
      remove_to_user_band: {
        min: actual - length.user_band.max,
        max: actual - length.user_band.min,
      },
    };
  }
  const balance = proseBalance(body);
  const rhythm = paragraphRhythm(body, project);
  const warnings = [];
  if (balance.advisory) {
    warnings.push({
      level: 'advisory',
      source: 'prose_balance',
      code: balance.advisory.code,
      message: balance.advisory.message,
    });
  }
  const payload = {
    schema: CHAPTER_CHECK_SCHEMA,
    status,
    chapter,
    length,
    quality,
    review_required_items: reviewItems,
    fragmentation: fragmentation(body),
    prose_balance: balance,
    paragraph_rhythm: rhythm,
    compression,
    state_revision: state ? state.state_revision : null,
    tracking_committed: state ? state.last_committed_chapter >= chapter : false,
    next_chapter_started: state ? state.last_committed_chapter > chapter : false,
    available_actions: actions,
  };
  if (warnings.length) {
    payload.warnings = warnings;
  }
  if (trackingStateMissing) {
    payload.tracking_state_missing = true;
    payload.tracking_notice = 'Chưa khởi tạo trạng thái theo dõi (thiếu theo-doi/_tracking-state.json); lần này chỉ kiểm tra chính văn và số từ chế độ chỉ đọc; trước khi commit hãy chạy tracking_commit.js init';
  }
  if (reviewItems.length) {
    payload.review_guidance = REVIEW_GUIDANCE;
  }
  return payload;
}

function fixPunctuation(project, chapter, authorRange = null) {
  const { bodyPath } = readProjectChapter(project, chapter, authorRange);
  const script = path.join(__dirname, 'normalize-punctuation.js');
  if (!isFile(script)) return false;
  const before = fs.readFileSync(bodyPath);
  _hooks.runNodeScript(script, [String(bodyPath)]);
  const after = fs.readFileSync(bodyPath);
  return !before.equals(after);
}

function requireAcceptableLength(checked, { force }) {
  if (force) return;
  const length = checked.length;
  if (length.status === 'under' && length.actual < length.target * ACCEPT_FLOOR_RATIO) {
    throw new ChapterRefused(
      'BELOW_ACCEPT_FLOOR',
      `Chương này hiện ${length.actual} từ, chưa tới một nửa mục tiêu ${length.target} từ nên không thể nhận luôn độ dài hiện tại; ` +
        'hãy bổ sung dàn ý hoặc đổi mục tiêu số từ; chỉ khi tác giả chắc chắn muốn độ dài này mới thêm --force'
    );
  }
}

function parseAckArg(raw) {
  const str = String(raw || '');
  const idx = str.search(/[:：]/);
  if (idx <= 0) {
    throw new CliArgumentError(`Tham số --ack phải có dạng <rule-id>:<lý do>, nhận được '${str}'`);
  }
  const ruleId = str.slice(0, idx).trim();
  const reason = str.slice(idx + 1).trim();
  if (!ruleId || !reason) {
    throw new CliArgumentError(`Tham số --ack: cả rule-id và lý do đều không được rỗng, nhận được '${str}'`);
  }
  return { ruleId, reason };
}

function chapterCommit(
  project,
  chapter,
  inputPath,
  { acceptCurrentLength, authorRange = null, force = false, acks = [], ackAll = null, allowGap = false }
) {
  const checked = chapterCheck(project, chapter, authorRange);
  if (checked.status === 'tool_unavailable') {
    const msg = checked.quality.tool_errors.map((item) => item.message).join('; ') || NODE_REQUIRED;
    throw new ChapterRefused('TOOL_UNAVAILABLE', msg);
  }
  if (checked.quality.status === 'fail') {
    throw new ChapterRefused('QUALITY_BLOCKED', 'Phải sửa hết lỗi chất lượng chặn cứng trước khi commit');
  }
  const ackMap = new Map();
  for (const entry of acks || []) {
    ackMap.set(entry.ruleId, entry.reason);
  }
  const reviewItems = checked.quality.review_required_items || [];
  const requiredRules = [...new Set(reviewItems.map((item) => item.rule_id || item.type))];
  const unacknowledged = ackAll ? [] : requiredRules.filter((rule) => !ackMap.has(rule));
  if (unacknowledged.length > 0) {
    const cliHints = unacknowledged.map((rule) => `--ack ${rule}:<lý-do-ngắn>`).join(' ');
    throw new ChapterRefused(
      'REVIEW_ACK_REQUIRED',
      `Có ${unacknowledged.length} nhóm mục văn phong cần xác nhận (${unacknowledged.join(', ')}): ` +
        `nên chỉnh sửa; nếu cốt truyện cần giữ, hãy commit lại kèm ${cliHints} (hoặc --ack-all <lý-do-ngắn>)`,
      {
        unacknowledged_rules: unacknowledged,
        review_required_items: reviewItems.filter((item) => unacknowledged.includes(item.rule_id || item.type)),
      }
    );
  }
  const acknowledgedReviews = [];
  for (const rule of requiredRules) {
    const matched = reviewItems.filter((item) => (item.rule_id || item.type) === rule);
    acknowledgedReviews.push({
      rule_id: rule,
      reason: ackMap.get(rule) || ackAll,
      count: matched.length,
      lines: matched.map((item) => item.line).filter((line) => line !== undefined && line !== null),
    });
  }

  const lengthStatus = checked.length.status;
  const inUserBand = lengthStatus === 'internal_pass' || lengthStatus === 'borderline';
  const lengthAckReason = ackMap.get('length') || null;
  let resolution;
  if (acceptCurrentLength) {
    requireCondition(
      lengthStatus === 'under' || lengthStatus === 'over',
      'accept-current-length chỉ dùng cho chương hợp lệ nhưng độ dài ngoài biên'
    );
    requireAcceptableLength(checked, { force });
    resolution = 'accepted_current_length';
    if (lengthAckReason) {
      acknowledgedReviews.push({
        rule_id: 'length',
        reason: lengthAckReason,
        actual: checked.length.actual,
        target: checked.length.target,
        status: lengthStatus,
      });
    }
  } else if (lengthAckReason) {
    if (!inUserBand) {
      requireCondition(lengthStatus === 'under' || lengthStatus === 'over', 'Độ dài chương không hợp lệ');
      requireAcceptableLength(checked, { force });
      resolution = 'accepted_current_length';
    } else {
      resolution = 'within_user_band';
    }
    acknowledgedReviews.push({
      rule_id: 'length',
      reason: lengthAckReason,
      actual: checked.length.actual,
      target: checked.length.target,
      status: lengthStatus,
    });
  } else {
    if (!inUserBand) {
      throw new ChapterRefused(
        'LENGTH_OUT_OF_BAND',
        'Độ dài chương nằm ngoài khoảng tác giả chấp nhận; hãy dùng --ack length:<lý-do>, accept-current-length hoặc chỉnh lại độ dài'
      );
    }
    resolution = 'within_user_band';
  }
  const document = readJsonObject(inputPath, 'giao dịch theo dõi');
  requireCondition(document.chapter === chapter, 'Số chương trong giao dịch theo dõi không khớp với lệnh');
  requireCondition(
    !Object.prototype.hasOwnProperty.call(document, 'wordcount'),
    'Giao dịch theo dõi không được tự gửi trường wordcount'
  );
  document.wordcount = buildProjectWordcountRecord(project, chapter, { resolution, authorRange });
  const state = trackingCall(tracking.applyTransaction, project, document, { allowGap });
  checked.state_revision = state.state_revision;
  checked.tracking_committed = state.last_committed_chapter >= chapter;
  checked.next_chapter_started = state.last_committed_chapter > chapter;
  checked.wordcount = state.wordcount_records[String(chapter)] || null;
  checked.mode = document.mode;
  checked.acknowledged_reviews = acknowledgedReviews;
  try {
    checked.work_dir_removed = removeChapterWorkDir(project, chapter);
  } catch (err) {
    checked.work_dir_removed = null;
    checked.work_dir_cleanup_error = err.message;
  }
  return checked;
}

function findingLine(row) {
  const where = row.line ? `Dòng ${row.line}` : 'Toàn chương';
  const excerpt = String(row.excerpt || '').trim();
  const message = String(row.message || row.type || '').trim();
  const excerptPart = excerpt ? ` "${Array.from(excerpt).slice(0, 40).join('')}"` : '';
  return `- ${where}${excerptPart}: ${message}`;
}

function reviewRequiredLine(row) {
  const where = row.line ? `Dòng ${row.line}` : 'Toàn chương';
  const ruleId = row.rule_id || row.type || 'unknown';
  const excerpt = String(row.excerpt || '').trim();
  const message = String(row.message || '').trim();
  const excerptPart = excerpt ? ` "${Array.from(excerpt).slice(0, 40).join('')}"` : '';
  return `- [${ruleId}] ${where}${excerptPart}: ${message}`;
}

function plainReport(result) {
  const chapter = result.chapter;
  const status = result.status;
  const length = result.length;
  const quality = result.quality;
  const reviewItems = quality.review_required_items || result.review_required_items || [];
  const lines = [];
  let verdict = {
    ready: `Chương ${chapter} kiểm tra xong, có thể commit.`,
    review_required: `Chương ${chapter} không có lỗi cứng, nhưng có ${reviewItems.length} chỗ văn phong cần rà soát kỹ.`,
    needs_decision: `Chương ${chapter} không có lỗi bắt buộc sửa, nhưng số từ nằm ngoài khoảng nên cần tác giả chọn.`,
    blocked: `Chương ${chapter} có lỗi bắt buộc phải sửa, sửa xong hãy kiểm tra lại.`,
    invalid: `Chương ${chapter} đang rỗng hoặc không đếm được số từ, hãy viết chính văn trước khi kiểm tra.`,
    tool_unavailable: `Chương ${chapter} chưa kiểm tra xong: công cụ kiểm tra không chạy được nên chưa thể commit.`,
  }[status];
  if (result.punctuation_fixed) {
    verdict += ' Đã tự chuẩn hóa dấu câu.';
  }
  lines.push(verdict);
  const actual = length.actual;
  const band = length.user_band || null;
  if (actual !== null && actual !== undefined && band) {
    const span = `${band.min} đến ${band.max} từ`;
    const lineSummary =
      typeof length.line_count === 'number' && length.line_count > 0
        ? ` (tổng ${length.line_count} dòng, TB ${length.mean_line_chars} ký tự/dòng)`
        : '';
    if (length.status === 'under') {
      lines.push(
        `Số từ hiển thị: khoảng ${actual} từ${lineSummary}, thiếu khoảng ${band.min - actual} từ so với khoảng (${span}). Không tự nhồi chữ; hãy để tác giả chọn: giữ độ dài hiện tại, sửa dàn ý/mục tiêu rồi viết lại, hoặc bỏ chương này.`
      );
    } else if (length.status === 'over') {
      lines.push(`Số từ hiển thị: khoảng ${actual} từ${lineSummary}, vượt khoảng (${span}) khoảng ${actual - band.max} từ.`);
      const compression = result.compression;
      if (compression) {
        const remove = compression.remove_to_internal_band;
        lines.push(
          `Hãy nén gọn một lượt theo nguyên tắc chỉ cắt không thêm: giảm ${Math.max(remove.min, 0)} đến ${remove.max} từ (cắt giải thích lặp, song hành trang trí, tiểu tác thừa; giữ nguyên nút tình tiết và móc câu) rồi kiểm tra lại; vẫn vượt thì hỏi tác giả.`
        );
      }
    } else {
      lines.push(`Số từ hiển thị: khoảng ${actual} từ${lineSummary}, nằm trong khoảng (${span}).`);
    }
  }
  for (const error of quality.tool_errors || []) {
    lines.push(`- Không chạy được: ${error.message || error.tool}`);
  }
  const blocking = quality.blocking_findings || [];
  if (blocking.length) {
    lines.push(`Bắt buộc sửa (${blocking.length} chỗ):`);
    for (const row of blocking) lines.push(findingLine(row));
  }
  if (reviewItems.length) {
    lines.push(`${REVIEW_GUIDANCE} (${reviewItems.length} chỗ):`);
    for (const row of reviewItems) lines.push(reviewRequiredLine(row));
  }
  const advisories = quality.advisories || [];
  if (advisories.length) {
    const outlineCopyCount = advisories.filter((row) => row.source === 'outline-copy').length;
    const aiSemanticCount = advisories.filter((row) => row.source !== 'outline-copy' && row.review === 'semantic').length;
    const detailParts = [];
    if (aiSemanticCount) detailParts.push(`${aiSemanticCount} chỗ nghi mùi AI cần đọc ngữ cảnh`);
    if (outlineCopyCount) detailParts.push(`${outlineCopyCount} chỗ trùng dàn ý cần rà`);
    const detailText = detailParts.length ? ` (${detailParts.join(', ')}; thật sự là lỗi mới sửa)` : ' (thật sự là lỗi mới sửa)';
    lines.push(`Gợi ý xem lại (${advisories.length} chỗ)${detailText}:`);
    for (const row of advisories.slice(0, PLAIN_SHOWN)) lines.push(findingLine(row));
    if (advisories.length > PLAIN_SHOWN) {
      lines.push(`- Còn ${advisories.length - PLAIN_SHOWN} chỗ khác, xem kết quả đầy đủ của chapter check`);
    }
  }
  if (!blocking.length && !reviewItems.length && !advisories.length && (status === 'ready' || status === 'needs_decision')) {
    lines.push('Không phát hiện mẫu câu AI hay đoạn bị viết hỏng.');
  }
  const frag = result.fragmentation || {};
  const ratio = frag.short_paragraph_ratio;
  const med = frag.narrative_sentence_median;
  const paraMed = frag.paragraph_median_chars;
  const over100 = frag.paragraphs_over_100;
  if (
    (ratio !== null && ratio !== undefined) ||
    (med !== null && med !== undefined) ||
    (paraMed !== null && paraMed !== undefined)
  ) {
    const parts = [];
    const [low, high] = HUMAN_SHORT_PARAGRAPH_RANGE;
    if (ratio !== null && ratio !== undefined) {
      parts.push(
        `đoạn ngắn dưới ${SHORT_PARAGRAPH_CHARS} từ chiếm ${Math.round(ratio * 100)}%` +
          ` (tham chiếu người viết thật ~${Math.round(HUMAN_SHORT_PARAGRAPH_RATIO * 100)}%, đa số trong ${Math.round(low * 100)}%–${Math.round(high * 100)}%)`
      );
    }
    if (paraMed !== null && paraMed !== undefined) {
      parts.push(
        `trung vị độ dài đoạn ${paraMed} từ` +
          (typeof over100 === 'number' ? `, có ${over100} đoạn dài quá ${LONG_PARAGRAPH_CHARS} từ` : '')
      );
    }
    const [shortest, longest] = HUMAN_NARRATIVE_SENTENCE_RANGE;
    if (med !== null && med !== undefined) {
      parts.push(
        `trung vị câu trần thuật ${med} từ (đa số trong ${shortest}–${longest} từ)`
      );
    }
    const choppy =
      (ratio !== null && ratio !== undefined && ratio > high) ||
      (med !== null && med !== undefined && med < shortest);
    const tail = choppy ? '. Hơi vụn: vài câu cùng một động tác hoặc cùng một ý có thể nối gọn thành một câu hoặc gộp đoạn.' : '.';
    lines.push(`Độ vụn câu/đoạn (chỉ tham khảo, không chặn): ${parts.join(', ')}${tail}`);
  }
  const rhythm = result.paragraph_rhythm || {};
  if (rhythm.advisory && rhythm.advisory.message) {
    lines.push(`Nhắc nhịp ngắt đoạn (chỉ tham khảo, không chặn): ${rhythm.advisory.message}`);
  }
  const balance = result.prose_balance || {};
  const actRatio = balance.body_action_sentence_ratio;
  const thoughtRatio = balance.thought_causal_sentence_ratio;
  const totalSentences = balance.narrative_sentences || 0;
  if (actRatio !== null && actRatio !== undefined && thoughtRatio !== null && thoughtRatio !== undefined) {
    const [actLow, actHigh] = HUMAN_BODY_ACTION_SENTENCE_RANGE;
    const [thLow, thHigh] = HUMAN_THOUGHT_CAUSAL_SENTENCE_RANGE;
    const bParts = [
      `câu có động tác tay/mắt/thân thể chiếm ${Math.round(actRatio * 100)}%` +
        ` (đa số trong ${Math.round(actLow * 100)}%–${Math.round(actHigh * 100)}%)`,
      `câu có suy tính/nhân quả chiếm ${Math.round(thoughtRatio * 100)}%` +
        ` (đa số trong ${Math.round(thLow * 100)}%–${Math.round(thHigh * 100)}%)`,
    ];
    if (balance.pure_narr_median !== null && balance.pure_narr_median !== undefined) {
      bParts.push(`trung vị đoạn thuần kể ${balance.pure_narr_median} từ`);
    }
    if (balance.dlg_para_median !== null && balance.dlg_para_median !== undefined) {
      bParts.push(`trung vị đoạn đối thoại ${balance.dlg_para_median} từ`);
    }
    if (balance.narr_conn_per_1k !== null && balance.narr_conn_per_1k !== undefined) {
      bParts.push(`từ nối khẩu ngữ ${Number(balance.narr_conn_per_1k).toFixed(1)}/1.000 từ`);
    }
    const actionHeavy =
      totalSentences >= 8 && (actRatio > 0.29 || (actRatio > actHigh && thoughtRatio < 0.08));
    let bTail = '.';
    if (balance.advisory && balance.advisory.message) {
      bTail = `. Lưu ý: ${balance.advisory.message}; động tác hơi dày mà nội tâm ít — giữ hành động cứng đẩy cốt truyện, bỏ tiểu tác không đổi cục diện, viết thẳng vì sao nhân vật chọn vậy.`;
    } else if (actionHeavy) {
      bTail =
        '. Động tác hơi dày mà nội tâm ít: giữ hành động đẩy cốt truyện, bớt tiểu tác tay mắt/đạo cụ không đổi cục diện, viết rõ tính toán và động cơ của nhân vật.';
    }
    lines.push(`Cân bằng động tác và nội tâm (chỉ tham khảo, không chặn): ${bParts.join(', ')}${bTail}`);
  }
  return lines;
}

const PLAIN_ERRORS = [
  [/chapter (\d+) must have exactly one outline file/i, (m) => `Chương ${m[1]} chưa có dàn ý chi tiết, hoặc có nhiều hơn một file`],
  [/chapter (\d+) must have exactly one body file/i, (m) => `Chương ${m[1]} chưa có file chính văn, hoặc có nhiều hơn một file`],
  [/chapter directory is missing: .*[/\\](\S+)$/i, (m) => `Trong thư mục truyện chưa có thư mục "${m[1]}"`],
  [/Mục tiêu số từ|Mục tiêu độ dài/i, () => 'Trường mục tiêu số từ trong dàn ý bị thiếu hoặc sai định dạng (ví dụ: "Mục tiêu số từ: 2500 từ")'],
  [/Khoảng số từ|Khoảng độ dài/i, () => 'Trường khoảng số từ trong dàn ý sai định dạng (ví dụ: "Khoảng số từ: 2000-2600")'],
];

function plainError(message) {
  for (const [pattern, formatter] of PLAIN_ERRORS) {
    const match = pattern.exec(message);
    if (match) {
      return [`Lần kiểm tra này chưa thành công: ${formatter(match)}.`];
    }
  }
  return [`Lần kiểm tra này chưa thành công: ${message}`];
}

function parseIntArg(raw, flag) {
  if (!/^-?\d+$/.test(raw)) {
    throw new CliArgumentError(`Tham số ${flag}: giá trị số nguyên không hợp lệ: '${raw}'`);
  }
  return Number(raw);
}

function parseCliArgs(argv) {
  if (argv.length < 2) {
    throw new CliArgumentError('Cần cung cấp đủ command và subcommand');
  }
  const command = argv[0];
  const sub = argv[1];
  const args = {
    command,
    subcommand: sub,
    file: null,
    chapter: null,
    caseId: null,
    target: null,
    minChars: null,
    maxChars: null,
    project: null,
    input: null,
    fixPunctuation: false,
    plain: false,
    force: false,
    acks: [],
    ackAll: null,
    allowGap: false,
  };
  if (command === 'wordcount') {
    if (!['measure', 'check', 'checkpoint'].includes(sub)) {
      throw new CliArgumentError(`Lệnh wordcount không hợp lệ: ${sub}`);
    }
    for (let i = 2; i < argv.length; i += 1) {
      const token = argv[i];
      const readVal = (flag) => {
        if (token.includes('=')) return token.slice(token.indexOf('=') + 1);
        if (i + 1 >= argv.length) throw new CliArgumentError(`Tham số ${flag} cần một giá trị`);
        return argv[++i];
      };
      if (token === '--file' || token.startsWith('--file=')) {
        args.file = readVal('--file');
      } else if (token === '--chapter' || token.startsWith('--chapter=')) {
        args.chapter = readVal('--chapter');
      } else if (token === '--case-id' || token.startsWith('--case-id=')) {
        args.caseId = readVal('--case-id');
      } else if (sub !== 'measure' && (token === '--target' || token.startsWith('--target='))) {
        args.target = readVal('--target');
      } else if (sub !== 'measure' && (token === '--min-chars' || token.startsWith('--min-chars='))) {
        args.minChars = parseIntArg(readVal('--min-chars'), '--min-chars');
      } else if (sub !== 'measure' && (token === '--max-chars' || token.startsWith('--max-chars='))) {
        args.maxChars = parseIntArg(readVal('--max-chars'), '--max-chars');
      } else if (sub === 'checkpoint' && (token === '--project' || token.startsWith('--project='))) {
        args.project = readVal('--project');
      } else {
        throw new CliArgumentError(`Tham số không nhận diện được: ${token}`);
      }
    }
    if (args.file === null) {
      throw new CliArgumentError('Thiếu tham số bắt buộc: --file');
    }
    if (sub === 'check' && args.target === null) {
      throw new CliArgumentError('Thiếu tham số bắt buộc: --target');
    }
    return args;
  }
  if (command === 'chapter') {
    if (!['check', 'commit', 'accept-current-length'].includes(sub)) {
      throw new CliArgumentError(`Lệnh chapter không hợp lệ: ${sub}`);
    }
    for (let i = 2; i < argv.length; i += 1) {
      const token = argv[i];
      const readVal = (flag) => {
        if (token.includes('=')) return token.slice(token.indexOf('=') + 1);
        if (i + 1 >= argv.length) throw new CliArgumentError(`Tham số ${flag} cần một giá trị`);
        return argv[++i];
      };
      if (token === '--project' || token.startsWith('--project=')) {
        args.project = readVal('--project');
      } else if (token === '--chapter' || token.startsWith('--chapter=')) {
        args.chapter = parseIntArg(readVal('--chapter'), '--chapter');
      } else if (token === '--min-chars' || token.startsWith('--min-chars=')) {
        args.minChars = parseIntArg(readVal('--min-chars'), '--min-chars');
      } else if (token === '--max-chars' || token.startsWith('--max-chars=')) {
        args.maxChars = parseIntArg(readVal('--max-chars'), '--max-chars');
      } else if (sub !== 'check' && (token === '--input' || token.startsWith('--input='))) {
        args.input = readVal('--input');
      } else if (sub === 'check' && token === '--fix-punctuation') {
        args.fixPunctuation = true;
      } else if (sub === 'check' && token === '--plain') {
        args.plain = true;
      } else if (sub !== 'check' && token === '--force') {
        args.force = true;
      } else if (sub !== 'check' && token === '--allow-gap') {
        args.allowGap = true;
      } else if (sub !== 'check' && (token === '--ack' || token.startsWith('--ack='))) {
        args.acks.push(parseAckArg(readVal('--ack')));
      } else if (sub !== 'check' && (token === '--ack-all' || token.startsWith('--ack-all='))) {
        const reason = readVal('--ack-all').trim();
        if (!reason) throw new CliArgumentError('Tham số --ack-all: lý do không được để rỗng');
        args.ackAll = reason;
      } else {
        throw new CliArgumentError(`Tham số không nhận diện được: ${token}`);
      }
    }
    if (args.project === null) throw new CliArgumentError('Thiếu tham số bắt buộc: --project');
    if (args.chapter === null) throw new CliArgumentError('Thiếu tham số bắt buộc: --chapter');
    if (sub !== 'check' && args.input === null) {
      throw new CliArgumentError('Thiếu tham số bắt buộc: --input');
    }
    return args;
  }
  throw new CliArgumentError(`Lệnh '${command}' không hợp lệ (chỉ nhận 'wordcount' hoặc 'chapter')`);
}

function cliAuthorRange(args) {
  const { minChars: low, maxChars: high } = args;
  if (low === null && high === null) return null;
  if (low === null || high === null) {
    throw new CliArgumentError('Cần truyền cả --min-chars và --max-chars cùng lúc');
  }
  try {
    return normalizeAuthorRange({ min: low, max: high });
  } catch (err) {
    if (err instanceof WordcountError) throw new CliArgumentError(err.message);
    throw err;
  }
}

function wordcountCommand(args, initialAuthorRange) {
  let authorRange = initialAuthorRange;
  let body;
  try {
    ({ text: body } = readUtf8Strict(args.file));
  } catch {
    const result =
      args.subcommand === 'measure'
        ? {
            schema: MEASUREMENT_SCHEMA,
            metric: METRIC,
            chapter: args.chapter,
            case_id: args.caseId,
            actual: null,
            status: 'invalid',
            invalid_reason: 'INVALID_FILE',
          }
        : invalidWordcountResult('INVALID_FILE', { chapter: args.chapter, caseId: args.caseId });
    jsonLine(result);
    return 2;
  }
  let result;
  if (args.subcommand === 'measure') {
    result = measureWordcount(body, { chapter: args.chapter, caseId: args.caseId });
  } else if (args.subcommand === 'checkpoint') {
    let target = args.target;
    if (args.project !== null) {
      try {
        if (!/^\d+$/.test(String(args.chapter || ''))) {
          throw new WordcountError('Số chương không hợp lệ');
        }
        const chapter = Number(args.chapter);
        const { outline } = readChapterOutline(resolveBookDir(args.project), chapter);
        if (target === null) {
          target = targetFromOutline(outline);
        }
        authorRange = effectiveAuthorRange(outline, authorRange);
      } catch {
        jsonLine(invalidWordcountResult('INVALID_OUTLINE', { chapter: args.chapter, caseId: args.caseId }));
        return 2;
      }
    }
    if (target === null) {
      jsonLine(
        invalidWordcountResult('INVALID_ARGUMENT', {
          chapter: args.chapter,
          caseId: 'cần truyền --target hoặc --project',
        })
      );
      return 2;
    }
    try {
      result = checkpointWordcount(body, target, {
        chapter: args.chapter,
        caseId: args.caseId,
        authorRange,
      });
    } catch (err) {
      if (err instanceof WordcountError) {
        result = invalidWordcountResult('INVALID_TARGET', { chapter: args.chapter, caseId: args.caseId });
      } else {
        throw err;
      }
    }
  } else {
    result = evaluateWordcount(body, args.target, {
      chapter: args.chapter,
      caseId: args.caseId,
      authorRange,
    });
  }
  jsonLine(result);
  return result.status === 'invalid' ? 2 : 0;
}

const USAGE = [
  'Cách dùng:',
  '  node storyctl.js wordcount measure --file FILE [--chapter N] [--case-id ID]',
  '  node storyctl.js wordcount check --file FILE --target N [--chapter N] [--min-chars N --max-chars N] [--case-id ID]',
  '  node storyctl.js wordcount checkpoint --file FILE (--target N | --project DIR --chapter N) [--min-chars N --max-chars N]',
  '  node storyctl.js chapter check --project DIR --chapter N [--min-chars N --max-chars N] [--fix-punctuation] [--plain]',
  '  node storyctl.js chapter (commit|accept-current-length) --project DIR --chapter N --input FILE [--min-chars N --max-chars N] [--force] [--allow-gap] [--ack RULE:REASON ...] [--ack-all REASON]',
].join('\n');

function main(argv = process.argv.slice(2)) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  let args;
  let authorRange;
  try {
    args = parseCliArgs(argv);
    authorRange = cliAuthorRange(args);
  } catch (err) {
    if (err instanceof CliArgumentError) {
      const payload =
        argv[0] === 'chapter'
          ? { schema: CHAPTER_ERROR_SCHEMA, status: 'error', error_code: 'INVALID_ARGUMENT', message: err.message }
          : invalidWordcountResult('INVALID_ARGUMENT', { caseId: err.message });
      jsonLine(payload);
      return 2;
    }
    throw err;
  }
  if (args.command === 'wordcount') {
    return wordcountCommand(args, authorRange);
  }
  let result;
  try {
    const project = resolveBookDir(args.project);
    if (args.subcommand === 'check') {
      const fixed = args.fixPunctuation ? fixPunctuation(project, args.chapter, authorRange) : null;
      result = chapterCheck(project, args.chapter, authorRange);
      if (fixed !== null) {
        result.punctuation_fixed = fixed;
      }
    } else {
      result = chapterCommit(project, args.chapter, args.input, {
        acceptCurrentLength: args.subcommand === 'accept-current-length',
        authorRange,
        force: args.force,
        acks: args.acks,
        ackAll: args.ackAll,
        allowGap: args.allowGap,
      });
    }
  } catch (err) {
    if (err instanceof WordcountError || (err && typeof err.code === 'string')) {
      const code = err instanceof ChapterRefused ? err.code : 'CHECK_FAILED';
      if (args.plain) {
        textLines(plainError(err.message));
      } else {
        jsonLine({
          schema: CHAPTER_ERROR_SCHEMA,
          status: 'error',
          error_code: code,
          message: err.message,
          ...(err instanceof ChapterRefused && err.details ? err.details : {}),
        });
      }
      return ERROR_EXIT_CODES[code] ?? 2;
    }
    throw err;
  }
  if (args.plain) {
    textLines(plainReport(result));
  } else {
    jsonLine(result);
  }
  if (args.subcommand !== 'check') return 0;
  return CHECK_EXIT_CODES[result.status];
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  DESLOP_SKIP,
  CHAPTER_CHECK_SCHEMA,
  CHAPTER_ERROR_SCHEMA,
  CHECK_EXIT_CODES,
  _hooks,
  fragmentation,
  proseBalance,
  paragraphRhythm,
  deslopSkipped,
  checkBlockingQuality,
  checkStatus,
  chapterCheck,
  chapterCommit,
  plainReport,
  main,
};

#!/usr/bin/env node
'use strict';

/**
 * Công cụ trích xuất phân tích truyện ngắn mẫu theo giai đoạn và đối chiếu từng lô (không phụ thuộc ngoài)
 *
 * Cách dùng:
 *   node skills/story-short-write/scripts/recall_short_benchmark.js --stage plan|opening|mid|climax|revise|state-check|all [--project <thư mục truyện ngắn>] [--benchmark <tên sách hoặc thư mục phân tích>] [--json]
 *
 * Quy ước:
 *   - plan        : giai đoạn ý tưởng/dàn ý, trích xuất _meta.json, cấu trúc 5 đoạn & đường cong cảm xúc/kỳ vọng, lõi truyện, mở/kết, đoạn cốt truyện & chuỗi tình tiết, nhân vật/quan hệ & thu hồi móc câu, triển khai cảnh trọng tâm và lưu ý tránh lỗi
 *   - opening     : lô mở đầu Phase 3, cùng thể loại sẽ kèm "Đoạn trích gốc 1 | Đoạn dẫn vào thẳng" + số liệu văn phong + trọng tâm mở đầu + đoạn cốt truyện + câu hay tham khảo + thủ pháp chính + tránh lỗi
 *   - mid         : lô giữa/điểm ngắt Phase 3, cùng thể loại sẽ kèm "Đoạn trích gốc 2 | Đối thoại giằng co hoặc phản diện gây áp lực" + số liệu văn phong + đoạn cốt truyện giữa + câu phản đòn tham khảo + thủ pháp chính + tránh lỗi
 *   - climax      : lô cao trào/thanh toán Phase 3, cùng thể loại sẽ kèm "Đoạn trích gốc 3 | Cao trào vả mặt hoặc chốt sổ" + số liệu văn phong + hô ứng kết truyện + đoạn cốt truyện cao trào + câu hay cao trào + thủ pháp chính + tránh lỗi
 *   - revise      : Phase 4 biên tập/khử mùi AI/kiểm tra bàn giao, xuất tham chiếu nhịp độ & điểm trả phí, số liệu văn phong, tránh lỗi, câu hay, và tự động gọi state-check đối chiếu giữa các phần
 *   - state-check : đối chiếu trạng thái nhẹ trong Phase 3/4 (quét ban-thao.md xem nhân vật xuất hiện, con số tiền bạc, mốc thời gian và hành tung đạo cụ then chốt)
 *   - all         : xuất gộp plan + 3 đoạn trích mẫu + revise để rà soát nhanh
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readProjectSettings, stripProjectExamples } = require('./slice-genre-pack.js');

const VALID_STAGES = new Set(['plan', 'opening', 'mid', 'climax', 'revise', 'state-check', 'all']);
const STAGE_SLICE_INDEX = { opening: 1, mid: 2, climax: 3 };
const WORKSPACE_MARKERS = ['.story-deployed', '.active-book', 'truyen-dai', 'truyen-ngan', 'kho-phan-tich'];

const USAGE =
  'Cách dùng: node recall_short_benchmark.js --stage plan|opening|mid|climax|revise|state-check|all [--project <thư mục truyện ngắn>] [--benchmark <tên sách hoặc thư mục phân tích>] [--json]\n';

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readUtf8(filePath) {
  try {
    if (!isFile(filePath)) return null;
    return fs.readFileSync(filePath, 'utf8').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  } catch {
    return null;
  }
}

function trimCap(text, maxChars) {
  const arr = Array.from(String(text || '').trim());
  if (arr.length <= maxChars) return arr.join('');
  return `${arr.slice(0, maxChars).join('').replace(/[,.;、\s]+$/, '')}...`;
}

function findWorkspaceRoot(projectDir) {
  if (!projectDir) return null;
  let cur = path.resolve(projectDir);
  let home = null;
  try {
    home = path.resolve(os.homedir());
  } catch {
    home = null;
  }
  for (let depth = 0; depth < 6; depth += 1) {
    if (home && cur === home) break;
    if (WORKSPACE_MARKERS.some((m) => isFile(path.join(cur, m)) || isDir(path.join(cur, m)))) {
      return cur;
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return path.resolve(projectDir);
}

function ownBookNames(projectDir) {
  const names = new Set();
  if (!projectDir) return names;
  names.add(path.basename(path.resolve(projectDir)));
  const settings = readProjectSettings(projectDir);
  const m = /^[ \t]*[-*+]?[ \t]*(?:Tiêu đề|Tên truyện)(?:[（(]tạm định[）)])?[ \t]*[：:][ \t]*(.+)$/im.exec(settings);
  if (m && !m[1].includes('{')) {
    const cleaned = m[1].replace(/[（(][^）)]*[）)]/g, '').replace(/^[《"'“]+|[》"'”]+$/g, '').trim();
    if (cleaned) names.add(cleaned);
  }
  return names;
}

function searchRoots(projectDir) {
  const roots = [];
  const pushUnique = (d) => {
    if (d && !roots.includes(d)) roots.push(d);
  };
  if (projectDir) {
    const abs = path.resolve(projectDir);
    pushUnique(path.join(abs, 'doi-chieu'));
    pushUnique(path.join(abs, 'kho-phan-tich'));
    pushUnique(path.join(path.dirname(abs), 'kho-phan-tich'));
    const ws = findWorkspaceRoot(abs);
    if (ws) pushUnique(path.join(ws, 'kho-phan-tich'));
  }
  return roots;
}

function parseBenchmarkTable(settingsText) {
  if (!settingsText) return { primary: null, secondaries: [], disabled: false };
  const secMatch = /^#{2,3}[ \t]*(?:Sách tham khảo|Truyện đối chiếu)[^\n]*\n([\s\S]*?)(?=^#{1,3}[ \t]|$(?![\r\n]))/im.exec(
    stripProjectExamples(settingsText)
  );
  if (!secMatch) return { primary: null, secondaries: [], disabled: false };
  const body = secMatch[1];
  const primaries = [];
  const secondaries = [];
  let disabled = body.split('\n').some((line) =>
    /^(?:[-*+]\s*)?(?:(?:sách\s*đối\s*chiếu\s*chính|sách\s*tham\s*khảo|đối\s*chiếu)[：:]\s*)?(?:không có|không dùng|không đối chiếu|không|không tham khảo)(?:$|[，,。；;（(])/i.test(
      line.trim()
    )
  );
  for (const { header, rows } of parseMarkdownTables(body)) {
    const title = header.findIndex((h) => /^tên sách$/i.test(h));
    const role = header.findIndex((h) => /tham khảo chính/i.test(h) || /^vai trò$/i.test(h));
    const relation = header.findIndex((h) => /cùng thể loại/i.test(h) || /quan hệ thể loại/i.test(h));
    const note = header.findIndex((h) => /lối viết học được|ghi chú/i.test(h));
    if (title < 0 || new Set(header).size !== header.length) continue;
    for (const row of rows) {
      const name = (row[title] || '').replace(/^[《"“](.*)[》"”]$/, '$1').trim();
      if (!name || name.startsWith('{')) continue;
      if (/^(?:không có|không dùng|không đối chiếu|không|không tham khảo)$/i.test(name)) {
        disabled = true;
        continue;
      }
      const book = { name, note: note >= 0 ? row[note] || '' : '', sameTag: relation >= 0 && row.length === header.length ? row[relation] : '' };
      const roleVal = role >= 0 ? (row[role] || '').trim() : '';
      if (/tham khảo chính/i.test(roleVal)) primaries.push(book);
      if (/tham khảo phụ|tham khảo kèm/i.test(roleVal)) secondaries.push(book);
    }
  }
  const primary = !disabled && primaries.length === 1 ? primaries[0] : null;
  if (primary && secondaries.some((book) => book.name === primary.name)) primary.sameTag = '';
  return { primary, secondaries, disabled };
}

function isShortAnalysisDir(dir) {
  return (
    isFile(path.join(dir, '_meta.json')) ||
    isFile(path.join(dir, 'thu-phap-viet.md')) ||
    isFile(path.join(dir, 'nut-tinh-tiet.md')) ||
    isFile(path.join(dir, 'bao-cao-phan-tich.md'))
  );
}

function locateBenchmarkDir(projectDir, explicitBenchmark) {
  const mine = ownBookNames(projectDir);
  const roots = searchRoots(projectDir);
  const settings = projectDir ? readProjectSettings(projectDir) : '';
  const { primary: regPrimary, secondaries: regSecondaries, disabled } = parseBenchmarkTable(settings);

  const resolveByName = (name) => {
    if (!name || mine.has(name)) return null;
    for (const root of roots) {
      const cand = path.join(root, name);
      if (isDir(cand) && isShortAnalysisDir(cand)) return cand;
    }
    return null;
  };

  if (disabled) return { primary: null, secondaries: [], disabled: true };
  if (explicitBenchmark) {
    const cleanName = explicitBenchmark.replace(/^[《"'“]+|[》"'”]+$/g, '').trim();
    const asPath = path.resolve(explicitBenchmark);
    const dir = isDir(asPath) ? asPath : resolveByName(cleanName);
    if (!dir) return { primary: null, secondaries: [], error: `Không tìm thấy thư mục hoặc tên sách đối chiếu: ${explicitBenchmark}` };
    const registeredDir = regPrimary && resolveByName(regPrimary.name);
    const registered = registeredDir && fs.realpathSync(registeredDir) === fs.realpathSync(dir) ? regPrimary : null;
    return { primary: { ...registered, dir, name: registered ? registered.name : path.basename(dir) }, secondaries: [] };
  }

  let primary = null;
  if (regPrimary) {
    const dir = resolveByName(regPrimary.name);
    if (dir) {
      primary = { dir, name: regPrimary.name, sameTag: regPrimary.sameTag || '', note: regPrimary.note || '' };
    } else {
      // Đã đăng ký truyện đối chiếu chính nhưng không tìm thấy thư mục phân tích thì cấm tự thay bằng sách khác
      return { primary: null, secondaries: [], missingRegistered: regPrimary.name };
    }
  }
  if (!primary) return { primary: null, secondaries: [] };

  const secondaries = [];
  for (const sec of regSecondaries.slice(0, 2)) {
    const dir = resolveByName(sec.name);
    if (dir && (!primary || dir !== primary.dir)) {
      secondaries.push({ dir, name: sec.name, sameTag: sec.sameTag || '', note: sec.note || '' });
    }
  }
  return { primary, secondaries };
}

function extractSection(text, headingRe) {
  if (!text) return '';
  const lines = text.split('\n');
  let start = -1;
  let level = 3;
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^(#{1,6})\s+(.+)$/.exec(lines[i]);
    if (m && headingRe.test(m[2].trim())) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  if (start < 0) return '';
  const out = [];
  for (let i = start; i < lines.length; i += 1) {
    const m = /^(#{1,6})\s+/.exec(lines[i]);
    if (m && m[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

function compactLines(block, maxLines = 6, maxChars = 320) {
  if (!block) return '';
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('<!--') && !/^```/.test(l) && !/^\{.*\}$/.test(l))
    .slice(0, maxLines);
  return trimCap(lines.join('\n'), maxChars);
}

function isScenePlaceholder(val) {
  const t = String(val || '').trim();
  if (!t) return true;
  if (/^[-—–…·./]+$/.test(t)) return true;
  if (/^\{[^}]*\}$/.test(t) || /\{[^}]{1,40}\}/.test(t)) return true;
  if (/^\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Ví dụ|TODO|TBD)\]$/i.test(t)) return true;
  if (/^(?:Chờ điền|Chờ bổ sung|Ví dụ|Mẫu|Giữ chỗ|Chưa có|N\/A|TODO|TBD)/i.test(t)) return true;
  return false;
}

function parseSectionNumber(sceneLabel) {
  const s = String(sceneLabel || '').trim();
  if (!s) return null;
  const vi = /(?:phần|chương|mục|màn)\s*(\d+)/i.exec(s);
  if (vi) return Number(vi[1]);
  const lead = /^(\d+)\s*[.、·\-—]/.exec(s);
  if (lead) return Number(lead[1]);
  return null;
}

function parseSceneProgression(content) {
  if (!content) return [];
  const sec = extractSection(withoutQuotedText(content), /^Triển khai thông tin cảnh trọng tâm(?:\s|$|[（(])/i);
  if (!sec) return [];
  const lines = sec.split('\n');
  const rows = [];
  let inFence = false;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (/^```/.test(line)) {
      inFence = !inFence;
      i += 1;
      continue;
    }
    if (
      !inFence &&
      line.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim()) &&
      lines[i + 1].includes('-')
    ) {
      const parseRow = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|+|\|+$/g, '')
          .split('|')
          .map((c) => c.trim());
      const header = parseRow(line);
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseRow(lines[i]);
        if (header.length >= 5 && cells.length >= 5 && cells.slice(0, 5).every((c) => !isScenePlaceholder(c))) {
          rows.push({
            scene: cells[0],
            signal: cells[1],
            initial_reaction: cells[2],
            pressure: cells[3],
            reveal: cells[4],
          });
        }
        i += 1;
      }
      continue;
    }
    i += 1;
  }
  return rows;
}

function formatSceneProgressionRow(row) {
  if (!row) return '';
  return trimCap(
    `- **${row.scene}**: manh mối "${row.signal}" → phản ứng đầu "${row.initial_reaction}" → tăng áp "${row.pressure}" → lật bài & phản ứng hai "${row.reveal}"`,
    280
  );
}

function selectSceneProgressionForStage(rows, stage) {
  if (!Array.isArray(rows) || !rows.length) return null;
  if (rows.length === 1) return rows[0];
  const nums = rows.map((r) => parseSectionNumber(r.scene));
  const validNums = nums.filter((n) => n !== null);
  const maxNum = validNums.length ? Math.max(...validNums) : null;
  const midIdx = Math.floor(rows.length / 2);

  let bestRow = rows[0];
  let bestScore = -Infinity;
  rows.forEach((row, idx) => {
    const label = row.scene || '';
    const num = nums[idx];
    let score = 0;
    if (stage === 'opening') {
      if (/đoạn dẫn|mở đầu|mở màn|khai cuộc|phần đầu|nhập cuộc/i.test(label)) score += 4;
      if (num !== null && num <= 2) score += num === 1 ? 3.5 : 3;
      if (/cao trào|thanh toán|kết thúc|kết vĩ|chung cuộc/i.test(label)) score -= 3;
      score -= idx * 0.01;
    } else if (stage === 'mid') {
      if (/giữa|điểm ngắt|trả phí|đối chất|gây áp lực|tăng áp|giằng co|bước ngoặt|nén lực|nâng cấp/i.test(label)) score += 4;
      if (num !== null && num >= 3 && num <= 6) score += 3;
      if (/đoạn dẫn|mở đầu|mở màn|kết thúc|kết vĩ|chung cuộc/i.test(label)) score -= 2;
      score -= Math.abs(idx - midIdx) * 0.01;
    } else if (stage === 'climax') {
      if (/cao trào|thanh toán|kết thúc|kết vĩ|vả mặt|cú ngoặt|lật bài|bùng nổ|đại kết cục/i.test(label)) score += 4;
      if (num !== null && num >= 7) score += 3.5;
      else if (num !== null && maxNum !== null && num === maxNum && num >= 4) score += 3;
      if (/đoạn dẫn|mở đầu|mở màn|phần đầu/i.test(label)) score -= 3;
      score += idx * 0.01;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = row;
    }
  });
  return bestRow;
}

function parseVoiceSlices(craftText) {
  if (!craftText) return [];
  const sec = extractSection(craftText, /^Lát cắt cảm giác ngôn từ gốc/i);
  if (!sec) return [];
  const lines = sec.split('\n');
  const slices = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    const hm = /^\*{2}Lát cắt\s*(\d+)\s*[｜|]([^*]+)\*{2}(.*)$/i.exec(line) || /^#{3,5}\s+Lát cắt\s*(\d+)\s*[｜|:：](.+)$/i.exec(line);
    if (hm) {
      if (cur) slices.push(cur);
      cur = {
        index: Number(hm[1]),
        title: hm[2].trim(),
        posNote: (hm[3] || '').trim(),
        quoteLines: [],
        rhythmNote: '',
      };
      continue;
    }
    if (!cur) continue;
    if (/^>\s?/.test(line)) {
      const body = line.replace(/^>\s?/, '').trim();
      if (body && !/^\{.*\}$/.test(body)) cur.quoteLines.push(body);
    } else if (/^[-*+]\s*Ghi chú nhịp[：:]/i.test(line)) {
      cur.rhythmNote = line.replace(/^[-*+]\s*Ghi chú nhịp[：:]\s*/i, '').trim();
    }
  }
  if (cur) slices.push(cur);
  return slices.map((s) => ({
    index: s.index,
    title: s.title,
    pos_note: s.posNote,
    text: s.quoteLines.join('\n').trim(),
    rhythm_note: s.rhythmNote,
  }));
}

function compressPlotNodes(nodesText, maxNodes = 24) {
  if (!nodesText) return '';
  const lines = nodesText.split('\n');
  const out = [];
  let nodeCount = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^###\s+/.test(line)) {
      out.push(line);
      continue;
    }
    if (/^N\d+\s+\*\*/.test(line)) {
      nodeCount += 1;
      if (nodeCount <= maxNodes) {
        out.push(`- ${trimCap(line.replace(/\*\*/g, ''), 120)}`);
      }
    }
  }
  if (nodeCount > maxNodes) {
    out.push(`(Tổng cộng ${nodeCount} nút, đã rút gọn hiển thị ${maxNodes} dòng đầu)`);
  }
  return trimCap(out.join('\n'), 1400);
}

function parseMeta(benchDir) {
  const raw = readUtf8(path.join(benchDir, '_meta.json'));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function resolveSameGenre(primary) {
  const tag = String(primary.sameTag || '').trim().toLowerCase();
  if (tag === 'cùng thể loại' || tag === 'cung the loai') return true;
  if (tag === 'khác thể loại' || tag === 'khac the loai') return false;
  return null;
}

function withoutQuotedText(text) {
  return text.replace(/“[^“”\n]*”|「[^「」\n]*」|『[^『』\n]*』|‘[^‘’\n]*’|"[^"\n]*"|'[^'\n]*'|【[^【】\n]*】/g, '...');
}

// Không để trích dẫn hay bình luận văn phong trong báo cáo lọt qua khi chưa được phép dùng văn phong gốc.
function reportStructureOnly(report) {
  return withoutQuotedText(report)
    .split('\n')
    .filter(
      (line) =>
        !/^\s*(?:>|(?:[-*+]\s+)?\*{0,2}(?:Đoạn dẫn\s*\/\s*trích gốc|Đoạn cuối|Trích dẫn gốc)\*{0,2}\s*[：:]|\|\s*(?:Giọng kể & sức kéo cảm xúc|Điểm nhớ|Tính lan truyền & độ trọn vẹn)\s*\|)/i.test(
          line
        )
    )
    .map((line) => line.replace(/[，,]\s*câu gốc[：:][^|]*/gi, ''))
    .join('\n');
}

function parseMarkdownTables(text) {
  if (!text) return [];
  const lines = String(text).split('\n');
  const tables = [];
  let inFence = false;
  let i = 0;
  while (i < lines.length - 1) {
    const line = lines[i].trim();
    if (/^```/.test(line)) {
      inFence = !inFence;
      i += 1;
      continue;
    }
    const sep = lines[i + 1].trim();
    if (!inFence && line.startsWith('|') && sep.includes('|') && sep.includes('-') && /^[\s:|-]+$/.test(sep)) {
      const splitRow = (raw) =>
        raw
          .trim()
          .replace(/^\|+|\|+$/g, '')
          .split('|')
          .map((c) => c.trim());
      const header = splitRow(line);
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith('|')) {
        rows.push(splitRow(lines[j]));
        j += 1;
      }
      tables.push({ header, rows });
      i = j;
    } else {
      i += 1;
    }
  }
  return tables;
}

function compactTableRows(text, maxRows = 6, maxRowChars = 160, includeQuotes = true) {
  const out = [];
  for (const { header, rows } of parseMarkdownTables(text)) {
    if (!header.length || !rows.length) continue;
    for (const r of rows) {
      if (!r.length || isScenePlaceholder(r[0])) continue;
      const pairs = header
        .map((h, idx) => {
          if (!includeQuotes && /thoại đặc trưng|câu hay gốc|trích dẫn gốc/i.test(h)) return '';
          const val = (r[idx] || '').replace(/\*\*/g, '').trim();
          return val && !isScenePlaceholder(val) && !/^không$/i.test(val) ? `${h}: ${val}` : '';
        })
        .filter(Boolean);
      if (pairs.length) out.push(`- ${trimCap(pairs.join(' | '), maxRowChars)}`);
      if (out.length >= maxRows) return out;
    }
  }
  return out;
}

function extractStoryCoreStructured(report) {
  const coreSec = extractSection(report, /^Lõi truyện/i);
  const legacyInnov = compactLines(extractSection(report, /^Ý tưởng cốt lõi và biến tấu/i), 6, 320);
  if (!coreSec) {
    return {
      digest: legacyInnov,
      fields: { one_liner: '', hook_model: '', classic_80: '', innovation_20: '' },
    };
  }
  const coreLines = coreSec
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('<!--') && !/^```/.test(l) && !/^\{.*\}$/.test(l));
  const pickLabeled = (re) => {
    const hit = coreLines.find((l) => re.test(l));
    if (!hit) return '';
    return hit.replace(/^(?:[-*+]\s*)?\*{0,2}[^：:*]+?\*{0,2}[：:]\s*/, '').trim();
  };
  const oneLiner = pickLabeled(/^(?:[-*+]\s*)?\*{0,2}Một câu/i);
  const hookModel = pickLabeled(/^(?:[-*+]\s*)?\*{0,2}(?:Đường cảm xúc cốt lõi|Mô hình cảm xúc)/i);
  const classic80 = pickLabeled(/^(?:[-*+]\s*)?\*{0,2}(?:Giữ nét quen|Thông lệ thể loại)/i);
  const innovation20 = pickLabeled(/^(?:[-*+]\s*)?\*{0,2}(?:Điểm làm mới|Vi sáng tạo)/i);
  const keyTagRe = /^(?:[-*+]\s*)?\*{0,2}(?:Đường cảm xúc cốt lõi|Mô hình cảm xúc|Giữ nét quen|Điểm làm mới|Thông lệ thể loại|Vi sáng tạo)/i;
  const keyLines = coreLines.filter((l) => keyTagRe.test(l));
  const baseLines = coreLines.filter((l) => !keyLines.includes(l));
  const parts = [
    baseLines.length ? trimCap(baseLines.slice(0, 6).join('\n'), 420) : '',
    keyLines.length ? trimCap(keyLines.slice(0, 5).join('\n'), 460) : '',
    legacyInnov,
  ].filter(Boolean);
  return {
    digest: parts.join('\n'),
    fields: {
      one_liner: oneLiner,
      hook_model: hookModel,
      classic_80: classic80,
      innovation_20: innovation20,
    },
  };
}

function buildStoryCoreDigest(report) {
  return extractStoryCoreStructured(report).digest;
}

function parseShortPlotUnitsAndChains(nodesText) {
  if (!nodesText) return { units: [], chains: [] };
  const container = extractSection(nodesText, /^(?:Đoạn cốt truyện và chuỗi tình tiết|Đơn vị cốt truyện và chuỗi cốt truyện)/i) || nodesText;
  const unitSec = extractSection(container, /^(?:Đoạn cốt truyện|Đơn vị cốt truyện)(?:\s|$|[（(])/i);
  const chainSec = extractSection(container, /^(?:Chuỗi tình tiết|Chuỗi cốt truyện)(?:\s|$|[（(])/i);
  const units = [];
  const chains = [];

  if (unitSec) {
    for (const { header, rows } of parseMarkdownTables(unitSec)) {
      if (header.length < 4) continue;
      const pick = (re, fb) => {
        const idx = header.findIndex((h) => re.test(h));
        return idx >= 0 ? idx : fb;
      };
      const idIdx = pick(/mã\s*đơn\s*vị|mã số|^đoạn$/i, 0);
      const stageIdx = pick(/vị trí|giai đoạn|5 đoạn/i, 1);
      const nodesIdx = pick(/nút/i, 2);
      const arcIdx = pick(/diễn biến|nhân quả|tóm tắt/i, 3);
      const payoffIdx = pick(/điểm đã|cú ngoặt|cảm xúc/i, 4);
      const impactIdx = pick(/đẩy tiến|tác động|mục tiêu|kết quả/i, 5);
      const roleIdx = pick(/nhân vật/i, 6);
      const sceneIdx = pick(/bối cảnh|tiền đề|điều kiện/i, 7);
      for (const r of rows) {
        if (r.length < 4 || isScenePlaceholder(r[idIdx])) continue;
        const val = (i) => (i >= 0 && i < r.length && !isScenePlaceholder(r[i]) ? r[i].replace(/\*\*/g, '').trim() : '');
        units.push({
          id: val(idIdx),
          stage: val(stageIdx),
          nodes: val(nodesIdx),
          arc: val(arcIdx),
          payoff_type: val(payoffIdx),
          impact: val(impactIdx),
          role_req: val(roleIdx),
          scene_req: val(sceneIdx),
        });
      }
    }
  }

  if (chainSec) {
    for (const { header, rows } of parseMarkdownTables(chainSec)) {
      if (header.length < 3) continue;
      const pick = (re, fb) => {
        const idx = header.findIndex((h) => re.test(h));
        return idx >= 0 ? idx : fb;
      };
      const idIdx = pick(/mã\s*chuỗi|mã số/i, 0);
      const nameIdx = pick(/tên chuỗi|tên/i, 1);
      const seqIdx = pick(/gồm các đoạn|thứ tự|đoạn/i, 2);
      const splitIdx = pick(/tách rời|có thể tách/i, 3);
      const escIdx = pick(/nối tiếp|nâng cấp|chuyển giao/i, 4);
      for (const r of rows) {
        if (r.length < 3 || isScenePlaceholder(r[idIdx])) continue;
        const val = (i) => (i >= 0 && i < r.length && !isScenePlaceholder(r[i]) ? r[i].replace(/\*\*/g, '').trim() : '');
        chains.push({
          id: val(idIdx),
          name: val(nameIdx),
          units: val(seqIdx),
          splittable: val(splitIdx),
          escalation_handoff: val(escIdx),
        });
      }
    }
  }
  return { units, chains };
}

function selectShortUnitsForStage(units, stage) {
  if (!Array.isArray(units) || !units.length) return [];
  const stageMap = {
    opening: /mở đầu|khai cuộc|nhập cuộc|đoạn dẫn|tạo đà|miễn phí/i,
    mid: /tạo đà|miễn phí|điểm ngắt|trả phí|giằng co|đối chất/i,
    climax: /phản kích|cú ngoặt|kết thúc|thanh toán|cao trào/i,
  };
  const re = stageMap[stage];
  if (!re) return [];
  const matched = units.filter((u) => re.test(`${u.stage} ${u.payoff_type}`));
  if (matched.length) return matched.slice(0, 2);
  if (stage === 'opening') return [units[0]];
  if (stage === 'climax') return [units[units.length - 1]];
  return [units[Math.floor(units.length / 2)]];
}

function formatShortPlotUnit(u) {
  const bits = [
    u.stage ? `[${u.stage}]` : '',
    u.nodes ? `Nút: ${u.nodes}` : '',
    u.arc ? `Diễn biến: ${trimCap(u.arc, 100)}` : '',
    u.payoff_type ? `Điểm đã / Cú ngoặt: ${u.payoff_type}` : '',
    u.impact ? `Đẩy tiến: ${trimCap(u.impact, 85)}` : '',
    u.role_req ? `Nhân vật: ${trimCap(u.role_req, 70)}` : '',
    u.scene_req ? `Bối cảnh & tiền đề: ${trimCap(u.scene_req, 75)}` : '',
  ].filter(Boolean);
  return `- **${u.id}** ${bits.join(' | ')}`;
}

function buildShortMatchEvaluation(units, chains, projectSettingsText) {
  if (!units.length && !chains.length) return '';
  const noVillain = /Phản diện(?:\s*\/\s*thiết kế phản diện)?\s*[：:]\s*(?:Không có|Không áp dụng|Không)/i.test(projectSettingsText || '');
  const paywallM = /Điểm trả phí\s*[：:]\s*(?:cuối\s*)?phần\s*(\d+)/i.exec(projectSettingsText || '');
  const lockedChains = chains.filter((c) => /không thể tách/i.test(c.splittable));
  const lines = [
    `- ① **Kiểm tra đà đẩy tiến**: đối chiếu mục "Đẩy tiến" của từng đoạn với nhịp truyện này${paywallM ? ` (điểm trả phí đặt cuối phần ${paywallM[1]})` : ''}; đoạn miễn phí chỉ gieo mâu thuẫn và móc câu, đòn phản kích lớn để dành sau điểm ngắt.`,
    `- ② **Kiểm tra dàn nhân vật**: đối chiếu mục "Nhân vật" với \`thiet-lap.md\`${noVillain ? ' (truyện này không có phản diện cố định, bỏ qua đoạn bắt nạt thuần phản diện và đổi sang xung đột quy tắc/hiểu lầm)' : ' (đảm bảo người gây áp lực, người tiếp tay, người đứng xem và người kích nổ đều khớp động cơ)'}.`,
    '- ③ **Kiểm tra bối cảnh & tiền đề**: đối chiếu xem thời đại, thể loại có tương thích không; khi vay mượn bắt buộc đổi sạch tên riêng, vật phẩm, số tiền và thứ tự tình tiết.',
  ];
  if (lockedChains.length) {
    lines.push(
      `- ④ **Chuỗi tình tiết không thể tách rời**: ${lockedChains.map((c) => `${c.id} "${c.name}" (${c.units})`).join('; ')} — nếu dùng thì phải viết lại trọn bộ theo đúng thứ tự.`
    );
  }
  return lines.join('\n');
}

function isTemplateCellPlaceholder(val) {
  const t = String(val || '').trim();
  if (!t) return true;
  if (/^[-—–…·./]+$/.test(t)) return true;
  if (/^\{[^}]*\}$/.test(t)) return true;
  if (/^\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Ví dụ|TODO|TBD)\]$/i.test(t)) return true;
  if (/^(?:Chờ điền|Chờ bổ sung|Ví dụ|Mẫu|Giữ chỗ|Chưa có|N\/A|TODO|TBD)$/i.test(t)) return true;
  return false;
}

function parseGoldenQuotes(craftText, reportText) {
  const quotes = [];
  if (craftText) {
    const qSec = extractSection(craftText, /^(?:Câu hay và thoại đắt|Câu đắt và ngữ liệu đồng cảm)(?:\s|$|[（(])/i);
    if (qSec) {
      for (const { header, rows } of parseMarkdownTables(qSec)) {
        if (header.length < 2) continue;
        const pick = (re, fb) => {
          const idx = header.findIndex((h) => re.test(h));
          return idx >= 0 ? idx : fb;
        };
        const tagIdx = pick(/bối cảnh|giai đoạn|nhãn|vị trí/i, 0);
        const quoteIdx = pick(/câu hay gốc|câu đắt|câu gốc|nguyên văn/i, 1);
        const effIdx = pick(/hút người|cảm xúc|hiệu ứng|đồng cảm/i, 2);
        const tplIdx = pick(/biến hóa|mẫu câu|chuyển hóa/i, 3);
        for (const r of rows) {
          if (r.length < 2 || isTemplateCellPlaceholder(r[quoteIdx])) continue;
          const val = (i) =>
            i >= 0 && i < r.length && !isTemplateCellPlaceholder(r[i]) ? r[i].replace(/\*\*/g, '').trim() : '';
          quotes.push({
            stage_tag: val(tagIdx) || 'Câu đắt chạm cảm xúc',
            quote: val(quoteIdx),
            effect: val(effIdx),
            template: val(tplIdx),
            source: 'thu-phap-viet.md',
          });
        }
      }
    }
  }
  if (!quotes.length && reportText) {
    const burstSec = extractSection(reportText, /^(?:B\.\s*)?Phân tích điểm nổ/i);
    for (const { rows } of parseMarkdownTables(burstSec)) {
      for (const r of rows) {
        if (r.length >= 2 && /Điểm nhớ/i.test(r[0]) && !isScenePlaceholder(r[1])) {
          quotes.push({
            stage_tag: 'Cao trào vả mặt',
            quote: r[1].replace(/\*\*/g, '').trim(),
            effect: 'Có điểm nhớ, dễ lan truyền',
            template: 'Giữ nhịp tương phản cảm xúc và câu chốt ngắn, thay hoàn toàn tình huống và thoại',
            source: 'bao-cao-phan-tich.md (Điểm nhớ)',
          });
        }
      }
    }
  }
  return quotes;
}

function selectGoldenQuotesForStage(quotes, stage) {
  if (!Array.isArray(quotes) || !quotes.length) return [];
  if (stage === 'revise') return quotes.slice(0, 4);
  const stageRe = {
    opening: /móc câu mở đầu|đoạn dẫn|chạm cảm xúc/i,
    mid: /cãi vã|phản đòn|giằng co|gây áp lực|điểm ngắt|chạm cảm xúc/i,
    climax: /cao trào|vả mặt|thanh toán|cú ngoặt|cãi vã|phản đòn|chạm cảm xúc/i,
  }[stage];
  if (!stageRe) return quotes.slice(0, 2);
  const hits = quotes.filter((q) => stageRe.test(q.stage_tag));
  return (hits.length ? hits : quotes).slice(0, 2);
}

function formatGoldenQuote(q) {
  const parts = [
    `[${q.stage_tag}]`,
    trimCap(q.quote, 120),
    q.effect ? `Điểm hút: ${trimCap(q.effect, 60)}` : '',
    q.template ? `Hướng biến hóa: ${trimCap(q.template, 90)}` : '',
  ].filter(Boolean);
  return `- ${parts.join(' | ')}`;
}

function formatDraftQuote(q) {
  const quote = trimCap(q.quote, 80);
  const effect = q.effect ? ` (${trimCap(q.effect, 40)})` : '';
  return `- [${q.stage_tag}] ${quote}${effect}`;
}

function formatDraftUnitCompact(u) {
  const bits = [
    u.stage ? `[${u.stage}]` : '',
    u.arc ? trimCap(u.arc, 85) : '',
    u.payoff_type ? `Điểm ngắt/điểm đã: ${trimCap(u.payoff_type, 36)}` : '',
    u.impact ? `Đẩy tiến: ${trimCap(u.impact, 60)}` : '',
  ].filter(Boolean);
  return `- ${bits.join(' | ')}`;
}

function extractEmotionalCurveDigest(report) {
  const sec = extractSection(report, /^(?:A\.\s*)?Đường cong cảm xúc/i);
  if (!sec) return '';
  const featureLine = sec
    .split('\n')
    .map((l) => l.trim())
    .find((l) => /^\*{0,2}Đặc trưng đường cong\*{0,2}[：:]/i.test(l));
  const rows = compactTableRows(sec, 6, 150);
  const parts = [];
  if (featureLine) parts.push(`- ${trimCap(featureLine.replace(/\*\*/g, ''), 280)}`);
  if (rows.length) parts.push(...rows);
  return trimCap(parts.join('\n'), 680);
}

function extractReversalDigest(report) {
  const sec = extractSection(report, /^(?:A\.\s*)?(?:Phân tích cú ngoặt|Cơ chế cú ngoặt|Đường cong cảm xúc và cú ngoặt)/i);
  if (!sec) return '';
  const mainPart =
    extractSection(sec, /^(?:Cú ngoặt chính|Thiết kế báo ứng|Chuỗi cú ngoặt)/i) ||
    [
      extractSection(sec, /^Thiết kế báo ứng/i),
      extractSection(sec, /^(?:Chuỗi cú ngoặt|Cú ngoặt chính)/i),
    ]
      .filter(Boolean)
      .join('\n');
  const prePart = extractSection(sec, /^Kiểm tra cú ngoặt tiền đề/i);
  const mainClean = mainPart ? compactLines(mainPart, 10, 480) : '';
  const preClean = prePart && !/^(?:không|không có|cú ngoặt tiền đề[：:]\s*không)/i.test(prePart.trim()) ? compactLines(prePart, 4, 220) : '';
  if (mainClean || preClean) {
    return [mainClean, preClean ? `Cú ngoặt tiền đề:\n${preClean}` : ''].filter(Boolean).join('\n');
  }
  return compactLines(sec, 10, 520);
}

function extractCharactersAndRelations(report, includeQuotes) {
  const sec =
    extractSection(report, /^(?:A\.\s*)?Nhân vật(?:\s+và\s+đầu\s+cuối)?/i) ||
    extractSection(report, /^(?:A\.\s*)?(?:Phân tích|Phân loại)\s+nhân vật/i);
  if (!sec) return { characters: '', relations: '' };
  const relMarkerIdx = sec.search(/\*{0,2}Quan hệ nhân vật\*{0,2}[：:]?\s*\n/i);
  const charBlock = relMarkerIdx >= 0 ? sec.slice(0, relMarkerIdx) : sec;
  const relBlock = relMarkerIdx >= 0 ? sec.slice(relMarkerIdx) : '';
  const charRows = compactTableRows(charBlock, 6, 160, includeQuotes);
  const relRows = compactTableRows(relBlock, 5, 160);
  const charText = charRows.length ? trimCap(charRows.join('\n'), 640) : compactLines(charBlock, 8, 520);
  const relText = relRows.length ? trimCap(relRows.join('\n'), 520) : '';
  return {
    characters: [charText, relText ? `**Quan hệ nhân vật**:\n${relText}` : ''].filter(Boolean).join('\n'),
    relations: relText,
  };
}

function extractOpeningOrEndingDigest(report, headingRe, maxChars, sameGenre) {
  const sec = extractSection(report, headingRe);
  if (!sec) return '';
  if (!sameGenre) {
    const allowed = new Set([
      'Dạng đoạn dẫn và kiểu mở đầu',
      'Xung đột đầu và thoại đầu',
      'Mức cược mở đầu và nối tiếp',
      'Loại kết thúc',
      'Cái giá và điểm rơi kết truyện',
    ]);
    const summary = [];
    for (const { header, rows } of parseMarkdownTables(sec)) {
      if (!/^chiều|^khía cạnh/i.test(header[0] || '') || !/^phân tích/i.test(header[1] || '')) continue;
      for (const [label, value] of rows) {
        if (allowed.has(label) && value) summary.push(`${label}: ${value}`);
      }
    }
    return trimCap(summary.join('\n'), maxChars);
  }
  const rows = compactTableRows(sec, 5, 150);
  if (rows.length) return trimCap(rows.join('\n'), maxChars);
  return compactLines(sec, 6, maxChars);
}

function extractDeduplicatedPitfalls(craftText, reportText) {
  const parseBullets = (block) => {
    if (!block) return [];
    const items = [];
    for (const rawLine of block.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('<!--') || /^\{.*\}$/.test(line) || /^\|?[\s:|-]+\|$/.test(line)) continue;
      const cleaned = line.replace(/^[-*+\d.)、\s]+/, '').replace(/\*\*/g, '').trim();
      if (!cleaned || /^(?:không|không có|chưa thấy nhược điểm rõ rệt)$/i.test(cleaned)) continue;
      items.push(cleaned);
    }
    return items;
  };
  const craftItems = parseBullets(extractSection(craftText, /^Lưu ý tránh lỗi/i));
  const reportItems = parseBullets(extractSection(reportText, /^(?:Điểm yếu bản gốc|Không nên bắt chước)/i));
  const sourceList = craftItems.length >= 2 ? craftItems : [...craftItems, ...reportItems];
  if (!sourceList.length) return '';
  const seen = new Set();
  const kept = [];
  for (const cleaned of sourceList) {
    const key = cleaned.replace(/[\s,.;:()[\]'"“”]/g, '').toLowerCase().slice(0, 28);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(`- ${trimCap(cleaned, 170)}`);
    if (kept.length >= 4) break;
  }
  return trimCap(kept.join('\n'), 640);
}

function buildVoiceTargets(meta, craftText) {
  const vm = meta && meta.voice_metrics ? meta.voice_metrics : null;
  if (vm) {
    const bits = [
      vm.median_para_chars != null ? `Trung vị đoạn ${vm.median_para_chars} từ` : '',
      vm.single_sentence_para_rate != null ? `Đoạn 1 câu ${Math.round(vm.single_sentence_para_rate * 100)}%` : '',
      vm.dialogue_ratio != null ? `Tỷ lệ thoại ${Math.round(vm.dialogue_ratio * 100)}%` : '',
      vm.first_dialogue_char != null ? `Thoại đầu ở từ ${vm.first_dialogue_char}` : '',
      vm.hook_rate != null ? `Tỷ lệ móc câu cuối phần ${Math.round(vm.hook_rate * 100)}%` : '',
      vm.paywall_ratio != null ? `Điểm trả phí ${Math.round(vm.paywall_ratio * 100)}%` : '',
      vm.ending_type ? `Kết: ${vm.ending_type}` : '',
    ].filter(Boolean);
    if (bits.length) return bits.join(' | ');
  }
  const metricsSec = extractSection(craftText, /^Bảng đo định lượng cảm giác đọc/i);
  const rows = compactTableRows(metricsSec, 5, 120);
  return rows.length ? trimCap(rows.join('\n'), 360) : '';
}

function buildPlanPayload(primary, secondaries, projectSettingsText = '') {
  const meta = parseMeta(primary.dir);
  const fullReport = readUtf8(path.join(primary.dir, 'bao-cao-phan-tich.md')) || '';
  const craft = readUtf8(path.join(primary.dir, 'thu-phap-viet.md')) || '';
  const nodes = withoutQuotedText(readUtf8(path.join(primary.dir, 'nut-tinh-tiet.md')) || '');

  const genreDetected = (meta && meta.genre_detected) || '';
  const sameGenre = resolveSameGenre(primary);
  const report = sameGenre ? fullReport : reportStructureOnly(fullReport);

  const metaSummary = meta
    ? {
        word_count: meta.word_count ?? null,
        genre_detected: genreDetected || null,
        same_genre: sameGenre,
        reversal_type: meta.structure_counts ? meta.structure_counts.reversal_type || null : null,
        structure_counts: meta.structure_counts || null,
        voice_metrics: sameGenre
          ? meta.voice_metrics || null
          : meta.voice_metrics
            ? {
                ending_type: meta.voice_metrics.ending_type ?? null,
                paywall_ratio: meta.voice_metrics.paywall_ratio ?? null,
                hook_rate: meta.voice_metrics.hook_rate ?? null,
              }
            : null,
      }
    : {
        word_count: null,
        genre_detected: null,
        same_genre: sameGenre,
        reversal_type: null,
        structure_counts: null,
        voice_metrics: null,
      };

  const coreParsed = extractStoryCoreStructured(report);
  const charParsed = extractCharactersAndRelations(report, sameGenre === true);
  const { units: plotUnits, chains: plotChains } = parseShortPlotUnitsAndChains(nodes);
  const matchEval = buildShortMatchEvaluation(plotUnits, plotChains, projectSettingsText);
  const specialMech = [
    compactLines(extractSection(report, /^Cơ chế cốt lõi/i), 5, 280),
    compactLines(extractSection(report, /^(?:E\.\s*)?Hồi hộp và chênh lệch thông tin/i), 5, 280),
  ]
    .filter(Boolean)
    .join('\n');

  const sections = {
    story_core: coreParsed.digest,
    story_core_fields: coreParsed.fields,
    five_beats: compactLines(extractSection(report, /^Phân chia cấu trúc/i), 8, 520),
    emotional_curve: extractEmotionalCurveDigest(report),
    expectations: compactLines(extractSection(report, /^(?:C\.\s*)?Phân tích kỳ vọng/i), 8, 360),
    burst_and_paywall: [
      compactLines(extractSection(report, /^(?:B\.\s*)?Phân tích điểm nổ/i), 8, 400),
      compactLines(extractSection(report, /^(?:D\.\s*)?Móc câu và điểm trả phí/i), 6, 320),
    ]
      .filter(Boolean)
      .join('\n'),
    opening_analysis: extractOpeningOrEndingDigest(report, /^(?:B\.\s*)?Phân tích mở đầu/i, 420, sameGenre),
    ending_analysis: extractOpeningOrEndingDigest(report, /^(?:C\.\s*)?Phân tích kết thúc/i, 340, sameGenre),
    reversal: extractReversalDigest(report),
    characters: charParsed.characters,
    character_relations: charParsed.relations,
    hook_recovery: trimCap(compactTableRows(extractSection(report, /^(?:D\.\s*)?Kiểm tra thu hồi móc câu/i), 6, 130).join('\n'), 400),
    ...(specialMech ? { special_mechanics: specialMech } : {}),
    main_structure: compactLines(extractSection(report, /^Cấu trúc chính/i), 6, 320),
    reusable_structures: compactLines(extractSection(report, /^Cấu trúc tái sử dụng/i), 5, 400),
    pitfalls: sameGenre ? extractDeduplicatedPitfalls(craft, report) : '',
    plot_nodes_skeleton: compressPlotNodes(nodes, 20),
  };

  if (plotUnits.length) {
    sections.plot_units = plotUnits.map(formatShortPlotUnit).join('\n');
  }
  if (plotChains.length) {
    sections.plot_chains = plotChains
      .map(
        (c) =>
          `- **${c.id} ${c.name}**${/không thể tách/i.test(c.splittable) ? ' [Không thể tách rời]' : ` [${c.splittable || 'Có thể thay thế'}]`}: ${c.units}${c.escalation_handoff ? ` (${trimCap(c.escalation_handoff, 120)})` : ''}`
      )
      .join('\n');
  }
  if (matchEval) {
    sections.unit_match_evaluation = matchEval;
  }

  const sceneProgressionRows = parseSceneProgression(craft).slice(0, 3);
  if (sceneProgressionRows.length) {
    sections.scene_progression = sceneProgressionRows.map(formatSceneProgressionRow).join('\n');
  }

  const secondarySummaries = secondaries.map((sec) => {
    const secReport = reportStructureOnly(readUtf8(path.join(sec.dir, 'bao-cao-phan-tich.md')) || '');
    const reuse = compactLines(extractSection(secReport, /^Cấu trúc tái sử dụng/i), 2, 220);
    return {
      name: sec.name,
      note: sec.note || '',
      reusable: reuse || '(Không có mục cấu trúc tái sử dụng riêng)',
    };
  });

  return {
    benchmark: primary.name,
    dir: primary.dir,
    meta: metaSummary,
    plot_units: plotUnits,
    plot_chains: plotChains,
    sections,
    secondaries: secondarySummaries,
  };
}

function buildDraftPayload(primary, stage) {
  const meta = parseMeta(primary.dir);
  const craft = readUtf8(path.join(primary.dir, 'thu-phap-viet.md')) || '';
  const fullReport = readUtf8(path.join(primary.dir, 'bao-cao-phan-tich.md')) || '';
  const nodes = withoutQuotedText(readUtf8(path.join(primary.dir, 'nut-tinh-tiet.md')) || '');

  const genreDetected = (meta && meta.genre_detected) || '';
  const sameGenre = resolveSameGenre(primary) === true;
  const report = sameGenre ? fullReport : reportStructureOnly(fullReport);

  const slices = parseVoiceSlices(craft);
  const wantedIdx = STAGE_SLICE_INDEX[stage] || 1;
  const matchedSlice = slices.find((s) => s.index === wantedIdx) || slices[wantedIdx - 1] || slices[0] || null;

  const techniquesBlock = extractSection(craft, /^Phân tích thủ pháp cốt lõi/i);
  const top3Line = techniquesBlock
    .split('\n')
    .find((l) => /Top\s*3|tổng kết thủ pháp/i.test(l));
  const techniques = top3Line
    ? top3Line.replace(/\*\*/g, '').trim()
    : compactLines(techniquesBlock, 4, 280);

  const pitfalls = sameGenre ? extractDeduplicatedPitfalls(craft, report) : '';

  const sceneRows = parseSceneProgression(craft);
  const selectedScene = selectSceneProgressionForStage(sceneRows, stage);
  const { units } = parseShortPlotUnitsAndChains(nodes);
  const stageUnits = selectShortUnitsForStage(units, stage).slice(0, 1);
  const voiceTargets = sameGenre ? buildVoiceTargets(meta, craft) : '';
  const allQuotes = sameGenre ? parseGoldenQuotes(craft, report) : [];
  const stageQuotes = selectGoldenQuotesForStage(allQuotes, stage).slice(0, 2);

  let stageFocus = '';
  if (stage === 'opening') {
    const core = extractStoryCoreStructured(report).fields;
    const openingDigest = extractOpeningOrEndingDigest(report, /^(?:B\.\s*)?Phân tích mở đầu/i, 280, sameGenre);
    stageFocus = [
      core.hook_model ? `- Đường cảm xúc cốt lõi: ${trimCap(core.hook_model, 160)}` : '',
      openingDigest,
    ]
      .filter(Boolean)
      .join('\n');
  } else if (stage === 'climax') {
    stageFocus = extractOpeningOrEndingDigest(report, /^(?:C\.\s*)?Phân tích kết thúc/i, 280, sameGenre);
  }

  return {
    benchmark: primary.name,
    stage,
    genre_detected: genreDetected || null,
    same_genre: sameGenre,
    use_benchmark_slice: Boolean(sameGenre && matchedSlice && matchedSlice.text),
    slice: sameGenre ? matchedSlice : null,
    rhythm_hint: !sameGenre && matchedSlice ? withoutQuotedText(matchedSlice.rhythm_note || '') : null,
    voice_targets: voiceTargets || null,
    stage_focus: stageFocus || null,
    stage_plot_units: stageUnits,
    scene_progression: selectedScene,
    golden_quotes: stageQuotes,
    techniques: sameGenre ? techniques : null,
    pitfalls,
    guardrail: sameGenre
      ? 'Học khẩu khí và nhịp ngắt đoạn, cấm chép tên riêng, vật phẩm hay nguyên câu.'
      : 'Chỉ học nhịp đẩy xung đột và điểm ngắt.',
  };
}

function buildRevisePayload(primary, projectDir) {
  const meta = parseMeta(primary.dir);
  const craft = readUtf8(path.join(primary.dir, 'thu-phap-viet.md')) || '';
  const fullReport = readUtf8(path.join(primary.dir, 'bao-cao-phan-tich.md')) || '';
  const genreDetected = (meta && meta.genre_detected) || '';
  const sameGenre = resolveSameGenre(primary) === true;
  const report = sameGenre ? fullReport : reportStructureOnly(fullReport);

  const voiceTargets = sameGenre ? buildVoiceTargets(meta, craft) : '';
  const endingAnalysis = extractOpeningOrEndingDigest(report, /^(?:C\.\s*)?Phân tích kết thúc/i, 300, sameGenre);
  const paywallNote = compactLines(extractSection(report, /^(?:D\.\s*)?Móc câu và điểm trả phí/i), 5, 280);
  const pitfalls = sameGenre ? extractDeduplicatedPitfalls(craft, report) : '';
  const goldenQuotes = sameGenre ? selectGoldenQuotesForStage(parseGoldenQuotes(craft, report), 'revise') : [];
  const stateCheck = projectDir ? buildStateCheck(projectDir) : null;

  return {
    benchmark: primary.name,
    stage: 'revise',
    genre_detected: genreDetected || null,
    same_genre: sameGenre,
    voice_targets: voiceTargets || null,
    paywall_and_pacing: paywallNote || null,
    ending_analysis: endingAnalysis || null,
    pitfalls: pitfalls || null,
    golden_quotes: goldenQuotes,
    state_check: stateCheck && stateCheck.ok && stateCheck.has_body ? stateCheck : null,
    guardrail: sameGenre
      ? 'Đối chiếu số liệu văn phong và mục tránh lỗi để biên tập và khử mùi AI; câu hay chỉ học độ tương phản và nhịp chốt, cấm chép nguyên văn.'
      : 'Khác thể loại chỉ mượn nhịp độ và tỷ lệ điểm trả phí để rà lại, không bê văn phong hay câu hay của truyện đối chiếu.',
  };
}

function buildStateCheck(projectDir) {
  if (!projectDir) {
    return { ok: false, error: 'state-check cần --project <thư mục truyện ngắn>' };
  }
  const abs = path.resolve(projectDir);
  const body = readUtf8(path.join(abs, 'ban-thao.md'));
  const settings = readUtf8(path.join(abs, 'thiet-lap.md')) || '';
  if (!body) {
    return { ok: true, stage: 'state-check', has_body: false, message: 'Chưa có ban-thao.md nên chưa có trạng thái từng phần để đối chiếu.' };
  }

  // Trích xuất tên nhân vật khai báo trong mục "Phác thảo nhân vật" của thiet-lap.md
  const declaredChars = [];
  const charSec = extractSection(settings, /^Phác thảo nhân vật/i);
  if (charSec) {
    const charStopRe =
      /^(?:quan hệ|nhân vật chính|phản diện|nhân vật phụ|người đứng xem|đồng phạm|đạo cụ then chốt|vật chứng then chốt|vật phẩm cốt lõi|đạo cụ cốt lõi|tín vật|thể loại|góc nhìn|điểm bán|chủ đề|tuyến chính|nhịp độ|cảm xúc|nền tảng|số từ|độ dài|bàn tay vàng)$/i;
    for (const line of charSec.split('\n')) {
      const m = /^[-*+]\s*([^：:\n（(]{2,28})(?:[（(][^）)]*[）)])?[：:]/.exec(line.trim());
      if (m) {
        const rawName = m[1].replace(/\*\*/g, '').trim();
        const parts = /[、,/]|\s+và\s+/i.test(rawName)
          ? rawName.split(/[、,/]+|\s+và\s+/i).map((s) => s.trim()).filter((s) => s.length >= 2 && s.length <= 24)
          : [rawName];
        for (const name of parts) {
          if (name && name.length <= 28 && !charStopRe.test(name) && !declaredChars.includes(name)) {
            declaredChars.push(name);
          }
        }
      }
    }
  }

  // Cắt phần ban-thao.md theo các mẫu tiêu đề phần phổ biến
  const markerRe =
    /^(?:#{2,3}\s*\d+[.．]?|#{2,3}\s*(?:Chương|Phần)\s+\d+(?:[\s:–—-].{0,40})?|(?:Chương|Phần)\s+\d+(?:[\s:–—-].{0,40})?|\d{1,2}[.．、]?)$/i;
  const lines = body.split('\n');
  const sections = [];
  let cur = { label: 'Đoạn dẫn / trước phần 1', lines: [] };
  for (const line of lines) {
    const trimmed = line.trim();
    if (markerRe.test(trimmed)) {
      if (cur.lines.some((l) => l.trim())) sections.push(cur);
      cur = { label: trimmed, lines: [] };
    } else {
      cur.lines.push(line);
    }
  }
  if (cur.lines.some((l) => l.trim())) sections.push(cur);

  const moneyRe =
    /\b\d[\d.,]*\s*(?:nghìn|ngàn|triệu|tỷ|đồng|tệ|vạn|lượng|trăm|USD|đô|m2|ha|%)\b|\b\d+(?:[.,]\d+)?%/gi;
  const timeRe =
    /(?:\bngày\s+\d{1,2}\s+tháng\s+\d{1,2}|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\b\d{1,2}\s*giờ(?:\s*\d{1,2})?|\bthứ\s+(?:hai|ba|tư|năm|sáu|bảy|chủ nhật)(?:\s+(?:sáng|trưa|chiều|tối|đêm))?|\b(?:hôm qua|hôm nay|ngày mai|ngày kia|sáng hôm sau|hôm sau|kiếp trước|kiếp này)|\b\d+\s*(?:ngày|tuần|tháng|năm|đêm)\s*(?:trước|sau)?)/gi;
  const actionTagRe =
    /(cất vào|thu lại|rút lại|mang đi|dọn sạch|để lại|vứt đi|ném vào|xé bỏ|xé nát|đập vỡ|đốt cháy|giao ra|đưa cho|đưa ra|rút ra|lấy ra|mở ra|lật ra|đặt lên|khóa vào|đeo|cầm|giữ|bỏ vào|nhét vào|trao tay|đập xuống)/i;

  // Trích xuất đạo cụ/vật chứng được khai báo tường minh trong thiet-lap.md
  const declaredProps = [];
  for (const m of settings.matchAll(/^[-*+]?\s*\*{0,2}(?:đạo cụ then chốt|vật chứng then chốt|vật phẩm cốt lõi|đạo cụ cốt lõi|tín vật cốt lõi|tín vật then chốt)\*{0,2}[：:]\s*(.+)$/gim)) {
    const cleanedLine = m[1].replace(/[（(][^）)]*[）)]/g, '');
    for (const rawItem of cleanedLine.split(/[、,，/｜|；;]+/)) {
      const item = rawItem.replace(/[`「」『』“”"']/g, '').trim();
      if (item.length >= 2 && item.length <= 36 && !declaredProps.some((x) => x.label === item)) {
        const escaped = item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        declaredProps.push({ label: item, re: new RegExp(escaped, 'gi') });
      }
    }
  }

  const defaultProps = [
    'nhẫn cưới', 'chìa khóa', 'sổ tay', 'bệnh án', 'giấy khám', 'đơn kiện', 'giấy triệu tập',
    'USB', 'bản ghi âm', 'bức ảnh', 'ảnh chụp', 'camera', 'ngọc bội', 'tín vật',
    'sổ sách', 'di chúc', 'hộ chiếu', 'sổ đỏ', 'nhật ký', 'con dấu', 'bản gốc',
    'vòng tay', 'dây chuyền', 'lọ thuốc', 'séc', 'sổ tiết kiệm', 'hộ khẩu', 'hợp đồng',
    'thỏa thuận', 'đồng hồ', 'bình giữ nhiệt', 'thẻ từ', 'vali', 'hộp dụng cụ',
  ];
  const fallbackProps = defaultProps
    .filter((label) => !declaredProps.some((d) => d.label.toLowerCase() === label.toLowerCase()))
    .map((label) => ({
      label,
      re: new RegExp(`(?<!\\p{L})${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'),
    }));

  const propOccurrences = new Map();
  const sectionLedgers = sections.map((sec, secIdx) => {
    const text = sec.lines.join('\n');
    const words = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
    const names = declaredChars
      .map((n) => {
        const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const hits = text.match(new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'giu'));
        return hits && hits.length > 0 ? `${n} (${hits.length})` : null;
      })
      .filter(Boolean);
    const amounts = [...new Set((text.match(moneyRe) || []).map((s) => s.trim()))].slice(0, 16);
    const times = [...new Set((text.match(timeRe) || []).map((s) => s.trim()))].slice(0, 12);

    const secProps = new Map();
    const recordProp = (norm, line, idx, len) => {
      let winStart = Math.max(0, idx - 36);
      let winEnd = Math.min(line.length, idx + len + 36);
      for (let k = idx - 1; k >= winStart; k -= 1) {
        if (/[,.!?;]/.test(line[k])) {
          winStart = k + 1;
          break;
        }
      }
      for (let k = idx + len; k < winEnd; k += 1) {
        if (/[,.!?;]/.test(line[k])) {
          winEnd = k;
          break;
        }
      }
      const actM = actionTagRe.exec(line.slice(winStart, winEnd));
      const tag = actM ? actM[1].toLowerCase() : 'nhắc tới';
      if (!secProps.has(norm) || (secProps.get(norm) === 'nhắc tới' && tag !== 'nhắc tới')) {
        secProps.set(norm, tag);
      }
    };
    for (const rawLine of sec.lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const declaredSpans = [];
      for (const dp of declaredProps) {
        for (const dm of line.matchAll(dp.re)) {
          recordProp(dp.label, line, dm.index, dm[0].length);
          declaredSpans.push([dm.index, dm.index + dm[0].length]);
        }
      }
      for (const fp of fallbackProps) {
        for (const fm of line.matchAll(fp.re)) {
          const mStart = fm.index;
          const mEnd = fm.index + fm[0].length;
          if (declaredSpans.some(([s, e]) => mStart < e && mEnd > s)) continue;
          recordProp(fp.label, line, mStart, fm[0].length);
        }
      }
    }
    for (const [prop, tag] of secProps.entries()) {
      if (!propOccurrences.has(prop)) propOccurrences.set(prop, new Map());
      const bySec = propOccurrences.get(prop);
      if (!bySec.has(secIdx) || (bySec.get(secIdx).tag === 'nhắc tới' && tag !== 'nhắc tới')) {
        bySec.set(secIdx, { label: sec.label, tag });
      }
    }
    return {
      section: sec.label,
      chars: words,
      declared_names: names,
      amounts,
      times,
    };
  });

  const propLedger = [...propOccurrences.entries()]
    .filter(([, bySec]) => bySec.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 10)
    .map(([item, bySec]) => ({
      item,
      traces: [...bySec.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, info]) => `${info.label} (${info.tag})`),
    }));

  const totalChars = sectionLedgers.reduce((sum, s) => sum + s.chars, 0);
  const paraLengths = sections
    .flatMap((s) => s.lines)
    .map((l) => l.trim())
    .filter((l) => l && !/^#{1,6}\s/.test(l) && !/^[-—…·.*_=~]{2,}$/.test(l))
    .map((l) => l.split(/\s+/).filter(Boolean).length)
    .filter((n) => n > 0);
  const avgParaChars = paraLengths.length ? Number((paraLengths.reduce((a, b) => a + b, 0) / paraLengths.length).toFixed(1)) : 0;
  const short30Ratio = paraLengths.length
    ? Number((paraLengths.filter((n) => n <= 25).length / paraLengths.length).toFixed(3))
    : 0;
  const rhythmHint =
    paraLengths.length >= 20 && short30Ratio > 0.85
      ? `Đoạn ngắn ≤25 từ chiếm ${Math.round(short30Ratio * 100)}% (trung bình ${avgParaChars} từ), hơi vụn; điểm nổ cảm xúc dùng câu ngắn, nhưng khi dựng cảnh hoặc đối chất nên giữ đoạn 35–60 từ liền mạch.`
      : null;
  return {
    ok: true,
    stage: 'state-check',
    has_body: true,
    total_chars: totalChars,
    section_count: sectionLedgers.length,
    declared_characters: declaredChars,
    sections: sectionLedgers,
    prop_ledger: propLedger,
    paragraph_rhythm: {
      paragraph_count: paraLengths.length,
      avg_chars: avgParaChars,
      short_30_ratio: short30Ratio,
      hint: rhythmHint,
    },
    checklist: '3 điểm bắt buộc soát lại sau khi viết: ① Phục bút xuyên phần, mốc thời gian và hành tung đạo cụ phải khép kín (viện trợ, bằng chứng hay lá bài tẩy dùng ở cao trào phải có hành động chuẩn bị từ đoạn giữa, không rơi từ trên trời xuống); ② Nhân vật có mặt, góc nhìn và lời khai nhất quán (ngôi thứ nhất không nhảy sang góc nhìn phản diện giữa chừng); ③ Chi tiết địa lý, thời đại và nghề nghiệp không sai lệch.',
  };
}

function renderPlanText(plan) {
  const lines = [
    `<!-- short-benchmark: ${plan.benchmark} (stage=plan) -->`,
    `# Gói ý tưởng đối chiếu truyện ngắn: "${plan.benchmark}"`,
    '',
  ];
  const m = plan.meta;
  const metaBits = [
    m.genre_detected ? `Thể loại phân tích: ${m.genre_detected}` : '',
    m.same_genre === true ? 'Đã đăng ký cùng thể loại' : 'Chỉ mượn cấu trúc và nhịp điểm ngắt',
    m.word_count ? `Số từ: ${m.word_count}` : '',
    m.reversal_type ? `Cú ngoặt: ${m.reversal_type}` : '',
    m.voice_metrics && m.voice_metrics.ending_type ? `Kết: ${m.voice_metrics.ending_type}` : '',
    m.voice_metrics && m.voice_metrics.paywall_ratio != null ? `Điểm trả phí: ${Math.round(m.voice_metrics.paywall_ratio * 100)}%` : '',
    m.voice_metrics && m.voice_metrics.hook_rate != null ? `Tỷ lệ móc câu: ${Math.round(m.voice_metrics.hook_rate * 100)}%` : '',
  ].filter(Boolean);
  if (metaBits.length) lines.push(`- Thông tin gốc: ${metaBits.join(' | ')}`);
  const s = plan.sections;
  const pushSec = (title, body) => {
    if (body) lines.push('', `## ${title}`, body);
  };
  pushSec('Lõi truyện và công thức 8 phần giữ cũ, 2 phần làm mới', s.story_core);
  pushSec('Cách mở đầu và kết thúc', [s.opening_analysis ? `[Mở đầu]\n${s.opening_analysis}` : '', s.ending_analysis ? `[Kết thúc]\n${s.ending_analysis}` : ''].filter(Boolean).join('\n'));
  pushSec('Cấu trúc 5 đoạn và đường cong cảm xúc', [s.five_beats, s.emotional_curve ? `[Đường cong cảm xúc]\n${s.emotional_curve}` : '', s.expectations ? `[Kỳ vọng]\n${s.expectations}` : ''].filter(Boolean).join('\n'));
  pushSec('Điểm nổ và điểm ngắt trả phí', s.burst_and_paywall);
  pushSec('Đoạn cốt truyện và chuỗi tình tiết', [s.plot_chains ? `### Chuỗi tình tiết\n${s.plot_chains}` : '', s.plot_units ? `### Đoạn cốt truyện\n${s.plot_units}` : '', s.unit_match_evaluation ? `### Kiểm tra 3 điều trước khi mượn (tình tiết, nhân vật, bối cảnh)\n${s.unit_match_evaluation}` : ''].filter(Boolean).join('\n\n'));
  pushSec('Cú ngoặt và thiết kế báo ứng', s.reversal);
  pushSec('Tương phản nhân vật, quan hệ và thu hồi móc câu', [s.characters, s.hook_recovery ? `[Thu hồi móc câu]\n${s.hook_recovery}` : '', s.special_mechanics ? `[Cơ chế cốt lõi / chênh lệch thông tin]\n${s.special_mechanics}` : ''].filter(Boolean).join('\n'));
  pushSec('Cấu trúc chính và cấu trúc tái sử dụng', [s.main_structure, s.reusable_structures].filter(Boolean).join('\n'));
  pushSec('Triển khai thông tin cảnh trọng tâm', s.scene_progression);
  pushSec('Khung nút tình tiết rút gọn', s.plot_nodes_skeleton);
  pushSec('Điểm yếu bản gốc và lưu ý tránh lỗi', s.pitfalls);
  if (plan.secondaries.length) {
    lines.push(
      '',
      '## Tham khảo phụ (chỉ mượn 1–2 cấu trúc, không mượn giọng văn)',
      ...plan.secondaries.map((sec) => `- "${sec.name}": ${sec.reusable}`)
    );
  }
  lines.push('', '> Cách dùng: chọn cấu trúc và điểm ngắt theo kỳ vọng độc giả của truyện này. Bắt buộc viết mới toàn bộ nhân vật, tên riêng, vật phẩm và thứ tự tình tiết.');
  return `${lines.join('\n')}\n`;
}

function renderDraftText(draft) {
  const stageLabels = { opening: 'Lô mở đầu / đoạn dẫn', mid: 'Lô giữa / đối chất & điểm ngắt', climax: 'Lô cao trào / vả mặt & chốt sổ' };
  const lines = [
    `<!-- short-benchmark: ${draft.benchmark} (stage=${draft.stage}, same_genre=${draft.same_genre}) -->`,
    `# Điểm neo bản thảo đối chiếu (${stageLabels[draft.stage] || draft.stage}): "${draft.benchmark}"`,
    `> ${draft.guardrail}`,
  ];
  if (draft.use_benchmark_slice && draft.slice) {
    lines.push(
      '',
      `## Đoạn trích gốc ${draft.slice.index} | ${draft.slice.title}${draft.slice.pos_note ? ` ${draft.slice.pos_note}` : ''}`,
      draft.slice.text,
      ...(draft.slice.rhythm_note ? [`- Ghi chú nhịp: ${trimCap(draft.slice.rhythm_note, 120)}`] : [])
    );
  } else if (!draft.same_genre) {
    lines.push(
      '',
      '- Truyện đối chiếu này chỉ mượn nhịp xung đột nên đã bỏ qua đoạn trích gốc và ví dụ thoại.',
      ...(draft.rhythm_hint ? [`- Ghi chú nhịp tham khảo: ${trimCap(draft.rhythm_hint, 120)}`] : [])
    );
  } else {
    lines.push('', '- Gợi ý: chưa tìm thấy đoạn trích tương ứng trong `thu-phap-viet.md`, hãy dùng mục 4–5 của gói thể loại để căn giọng văn.');
  }
  if (Array.isArray(draft.stage_plot_units) && draft.stage_plot_units.length) {
    lines.push('', `## Xung đột và điểm ngắt đoạn này\n${formatDraftUnitCompact(draft.stage_plot_units[0])}`);
  } else if (draft.scene_progression) {
    lines.push('', `## Tham khảo triển khai cảnh trọng tâm\n${formatSceneProgressionRow(draft.scene_progression)}`);
  }
  if (draft.same_genre && Array.isArray(draft.golden_quotes) && draft.golden_quotes.length) {
    lines.push(
      '',
      `## Ví dụ thoại và phản đòn ngắn (tối đa 2 câu, học độ gắt cấm chép nguyên văn)\n${draft.golden_quotes.slice(0, 2).map(formatDraftQuote).join('\n')}`
    );
  }
  return `${lines.join('\n')}\n`;
}

function renderReviseText(rev) {
  const lines = [
    `<!-- short-benchmark: ${rev.benchmark} (stage=revise, same_genre=${rev.same_genre}) -->`,
    `# Đối chiếu biên tập và khử mùi AI: "${rev.benchmark}"`,
    `> ${rev.guardrail}`,
  ];
  if (rev.voice_targets) lines.push('', `## Số liệu văn phong tham chiếu\n- ${rev.voice_targets}`);
  if (rev.paywall_and_pacing) lines.push('', `## Kiểm tra điểm ngắt trả phí và nhịp độ\n${rev.paywall_and_pacing}`);
  if (rev.ending_analysis) lines.push('', `## Kiểm tra kết thúc và hô ứng đầu cuối\n${rev.ending_analysis}`);
  if (rev.pitfalls) lines.push('', `## Điểm yếu bản gốc và ranh giới tránh lỗi\n${rev.pitfalls}`);
  if (Array.isArray(rev.golden_quotes) && rev.golden_quotes.length) {
    lines.push('', `## Câu hay tham khảo trau chuốt cảm xúc (chỉ học nhịp và độ tương phản, cấm chép)\n${rev.golden_quotes.map(formatGoldenQuote).join('\n')}`);
  } else if (!rev.same_genre) {
    lines.push('', '- Truyện đối chiếu này chỉ mượn nhịp độ và tỷ lệ trả phí nên đã bỏ qua câu hay.');
  }
  if (rev.state_check) {
    lines.push('', renderStateCheckText(rev.state_check).trim());
  }
  return `${lines.join('\n')}\n`;
}

function renderStateCheckText(res) {
  if (!res.has_body) return `${res.message}\n`;
  const lines = [
    `# Tự kiểm trạng thái bản thảo truyện ngắn (đã viết ${res.section_count} phần, tổng ${res.total_chars} từ)`,
    res.declared_characters.length
      ? `- Nhân vật khai báo: ${res.declared_characters.join(', ')}`
      : '- Nhân vật khai báo: chưa trích được từ thiet-lap.md',
    '',
    '| Phần | Số từ | Nhân vật xuất hiện (lượt) | Tiền bạc & con số | Mốc thời gian |',
    '|---|---:|---|---|---|',
  ];
  for (const s of res.sections) {
    lines.push(
      `| ${s.section} | ${s.chars} | ${s.declared_names.join(', ') || '—'} | ${s.amounts.join(', ') || '—'} | ${s.times.join(', ') || '—'} |`
    );
  }
  if (Array.isArray(res.prop_ledger) && res.prop_ledger.length) {
    lines.push('', '## Hành tung đạo cụ & vật chứng (tránh phần trước lấy mất, phần sau lại tự xuất hiện)');
    for (const p of res.prop_ledger) {
      lines.push(`- **${p.item}**: ${p.traces.join(' → ')}`);
    }
  }
  if (res.paragraph_rhythm && res.paragraph_rhythm.hint) {
    lines.push('', `## Nhắc nhịp độ đoạn văn (chỉ tham khảo, không chặn)\n- ${res.paragraph_rhythm.hint}`);
  }
  lines.push('', `> ${res.checklist}`);
  return `${lines.join('\n')}\n`;
}

function parseArgs(argv) {
  const opts = { stage: '', project: '', benchmark: '', json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--stage' && argv[i + 1]) opts.stage = argv[++i];
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg === '--project' && argv[i + 1]) opts.project = argv[++i];
    else if (arg.startsWith('--project=')) opts.project = arg.slice('--project='.length);
    else if (arg === '--benchmark' && argv[i + 1]) opts.benchmark = argv[++i];
    else if (arg.startsWith('--benchmark=')) opts.benchmark = arg.slice('--benchmark='.length);
    else if (arg === '--json') opts.json = true;
    else return { error: `Tham số không hợp lệ: ${arg}` };
  }
  return opts;
}

function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (opts.error || !VALID_STAGES.has(opts.stage)) {
    process.stderr.write(`Lỗi tham số: ${opts.error || 'cần --stage plan|opening|mid|climax|revise|state-check|all'}\n${USAGE}`);
    return 2;
  }

  if (opts.stage === 'state-check') {
    const res = buildStateCheck(opts.project);
    if (!res.ok) {
      process.stderr.write(`${res.error}\n`);
      return 2;
    }
    if (opts.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
    else process.stdout.write(renderStateCheckText(res));
    return 0;
  }

  const located = locateBenchmarkDir(opts.project || null, opts.benchmark || null);
  if (located.error) {
    process.stderr.write(`${located.error}\n`);
    return 2;
  }
  if (!located.primary) {
    const message = located.disabled
      ? 'Tác giả đã khai báo trong thiet-lap.md là không dùng truyện đối chiếu; bỏ qua bước trích xuất đối chiếu và dùng thẳng gói thể loại.'
      : located.missingRegistered
        ? `Truyện đối chiếu chính "${located.missingRegistered}" đăng ký trong thiet-lap.md không tìm thấy trong doi-chieu/ hoặc kho-phan-tich/; không tự thay bằng sách khác.`
        : 'Chưa đăng ký duy nhất một truyện tham khảo chính. Hãy xác nhận và đăng ký, hoặc dùng thẳng gói thể loại.';
    const payload = {
      ok: true,
      found: false,
      disabled: Boolean(located.disabled),
      ...(located.missingRegistered ? { missing_registered: located.missingRegistered } : {}),
      stage: opts.stage,
      message,
    };
    if (opts.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    else process.stdout.write(`${payload.message}\n`);
    return 0;
  }

  const projectSettingsText = opts.project ? readProjectSettings(path.resolve(opts.project)) : '';

  if (opts.stage === 'plan') {
    const plan = buildPlanPayload(located.primary, located.secondaries, projectSettingsText);
    if (opts.json) process.stdout.write(`${JSON.stringify({ ok: true, found: true, stage: 'plan', ...plan }, null, 2)}\n`);
    else process.stdout.write(renderPlanText(plan));
    return 0;
  }

  if (opts.stage === 'revise') {
    const rev = buildRevisePayload(located.primary, opts.project || null);
    if (opts.json) process.stdout.write(`${JSON.stringify({ ok: true, found: true, ...rev }, null, 2)}\n`);
    else process.stdout.write(renderReviseText(rev));
    return 0;
  }

  if (opts.stage === 'all') {
    const plan = buildPlanPayload(located.primary, located.secondaries, projectSettingsText);
    const slices = ['opening', 'mid', 'climax'].map((st) => buildDraftPayload(located.primary, st));
    const rev = buildRevisePayload(located.primary, opts.project || null);
    if (opts.json) {
      process.stdout.write(`${JSON.stringify({ ok: true, found: true, stage: 'all', plan, drafts: slices, revise: rev }, null, 2)}\n`);
    } else {
      process.stdout.write(`${renderPlanText(plan)}\n${slices.map(renderDraftText).join('\n')}\n${renderReviseText(rev)}`);
    }
    return 0;
  }

  const draft = buildDraftPayload(located.primary, opts.stage);
  if (opts.json) process.stdout.write(`${JSON.stringify({ ok: true, found: true, ...draft }, null, 2)}\n`);
  else process.stdout.write(renderDraftText(draft));
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  locateBenchmarkDir,
  parseVoiceSlices,
  parseSceneProgression,
  selectSceneProgressionForStage,
  parseShortPlotUnitsAndChains,
  selectShortUnitsForStage,
  parseGoldenQuotes,
  selectGoldenQuotesForStage,
  compressPlotNodes,
  buildPlanPayload,
  buildDraftPayload,
  buildRevisePayload,
  buildStateCheck,
  main,
};

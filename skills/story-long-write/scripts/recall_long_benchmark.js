#!/usr/bin/env node
'use strict';

/**
 * Công cụ truy xuất truyện mẫu truyện dài theo giai đoạn (không phụ thuộc ngoài)
 *
 * Cách dùng:
 *   node skills/story-long-write/scripts/recall_long_benchmark.js \
 *     --stage world|opening|volume|outline|draft|revise|all \
 *     [--project <thu-muc-truyen>] [--benchmark <ten-truyen-hoac-thu-muc-phan-tich>] \
 *     [--volume N] [--chapters A-B] [--chapter N] [--query <tu-khoa>] [--json]
 *
 * Giải thích từng giai đoạn (kho phân tích cũ thiếu mục/cột mới sẽ tự bỏ qua; khác thể loại chỉ mượn cấu trúc, không mượn văn phong hay câu hay):
 *   - world   : quy mô/chia tập/đa tuyến/đẩy tiến từng giai đoạn + nhịp cảm xúc mở đầu 80/20 + nhân vật/quan hệ/bàn tay vàng/hệ thống + tránh bắt chước
 *   - opening : kiểm tra định lượng 3 chương vàng + nhịp mở đầu + 80/20 + đẩy tiến giai đoạn đầu (Chương 1–10)
 *   - volume  : nhịp toàn truyện/vòng lặp/chia tập/đa tuyến/phục bút xuyên chương + chuỗi liên hoàn + tổng quan phân đoạn + chỉ mục mô-đun cảm xúc
 *   - outline : tham chiếu mở đầu (Chương 1–10) + phân đoạn ứng viên + mô-đun cảm xúc/nhịp độ + cảnh đinh + nhịp xuyên chương & chuẩn tên chương
 *   - draft   : truy xuất gọn cho lúc viết chính văn — đoạn mẫu cùng thể loại + neo nhịp/điểm tránh + neo 3 chương vàng + 1 cảnh đinh
 *   - revise  : sửa sâu & chẩn đoán lỗi — đối chiếu mở đầu, lực cản cảnh đinh, số liệu văn phong, đối thoại, câu hay và điểm cần tránh
 *   - all     : xuất một lần toàn bộ các giai đoạn trên
 */

const fs = require('node:fs');
const path = require('node:path');
const {
  benchmarkRegistry,
  findPrimaryBenchmarkDir,
  findSecondaryBenchmarkDirs,
  isPrimaryBenchmarkCrossGenre,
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
} = require('./build_writer_prompt.js');
const {
  isFile,
  isDir,
  readText,
  readBenchmarkStructure,
  withoutQuotedText,
  escapeRegExp,
  isPlaceholder,
  cleanOne,
  parseMarkdownTables,
  extractMarkdownSection,
  trimCap,
  cleanBulletLines,
  scoreOverlap,
  formatTableCompact,
} = require('./long_write_utils.js');

const VALID_STAGES = new Set(['world', 'opening', 'volume', 'outline', 'draft', 'revise', 'all']);
const USAGE =
  'Cách dùng: node recall_long_benchmark.js --stage world|opening|volume|outline|draft|revise|all [--project <thu-muc-truyen>] [--benchmark <ten-truyen-hoac-thu-muc>] [--volume N] [--chapters A-B] [--chapter N] [--query <tu-khoa>] [--json]\n';

function parseKvTable(text) {
  const fields = {};
  if (!text) return fields;
  for (const { header, rows } of parseMarkdownTables(text)) {
    if (header.length >= 2 && /mục|trường|chỉ số|khía cạnh|chiều/i.test(header[0])) {
      for (const r of rows) {
        if (r.length >= 2 && r[0] && r[1] && !isPlaceholder(r[1])) {
          const k = r[0].replace(/\*\*/g, '').trim();
          const v = r[1].replace(/\*\*/g, '').trim();
          if (k && !fields[k]) fields[k] = v;
        }
      }
    }
  }
  if (!Object.keys(fields).length) {
    for (const m of text.matchAll(/^[-*+]?\s*\*{0,2}([^:：\n*]{2,28})\*{0,2}[:：]\s*([^\n]+)$/gm)) {
      const k = m[1].trim();
      const v = m[2].replace(/\*\*/g, '').trim();
      if (v && !isPlaceholder(v) && !fields[k]) fields[k] = v;
    }
  }
  return fields;
}

function pickField(fields, re) {
  const key = Object.keys(fields).find((k) => re.test(k));
  return key ? fields[key] : '';
}

function extractLabeledLine(text, labels) {
  if (!text) return '';
  for (const label of labels) {
    const escaped = escapeRegExp(label);
    const m = new RegExp(`(?:^|\\n|[｜|])[ \\t]*(?:[-*+][ \\t]*)?\\*{0,2}${escaped}\\*{0,2}[ \\t]*[:：][ \\t]*([^\\n]+)`, 'i').exec(text);
    if (m) {
      const val = m[1]
        .split(/\s*[｜|]\s*\*{2}[^*\n]+\*{2}[ \t]*[:：]/)[0]
        .replace(/\*\*/g, '')
        .trim();
      if (val && !val.startsWith('|') && !isPlaceholder(val)) return val;
    }
  }
  return '';
}

function parseBenchmarkPlotCatalog(benchDir) {
  const readme = readText(path.join(benchDir, 'cot-truyen', 'README.md'));
  if (!readme) return { chains: [], units: [] };
  const chains = [];
  const units = [];
  const pickCol = (header, regex, fallbackIdx) => {
    const idx = header.findIndex((h) => regex.test(h));
    return idx >= 0 ? idx : fallbackIdx;
  };
  const chainSec = extractMarkdownSection(readme, /^Danh sách chuỗi tình tiết/i);
  if (chainSec) {
    for (const { header, rows } of parseMarkdownTables(chainSec)) {
      if (!header.length) continue;
      const explicitIdIdx = header.findIndex((h) => /mã.*chuỗi|id|mã/i.test(h));
      const explicitNameIdx = header.findIndex((h, idx) => idx !== explicitIdIdx && /tên chuỗi|tên/i.test(h));
      const idIdx = explicitIdIdx >= 0 ? explicitIdIdx : explicitNameIdx >= 0 ? -1 : 0;
      const nameIdx = explicitNameIdx >= 0 ? explicitNameIdx : idIdx === 0 ? 1 : 0;
      const memIdx = pickCol(header, /gồm|thành phần|phân đoạn|thứ tự/i, idIdx >= 0 ? 2 : 1);
      const spanIdx = header.findIndex((h) => /chương|phạm vi|dải/i.test(h));
      const strIdx = header.findIndex((h) => /(?:mức|độ).*liên kết|tách rời/i.test(h) && !/lý do/i.test(h));
      const handoffIdx = header.findIndex((h, idx) => idx !== strIdx && /bàn giao|kỳ vọng/i.test(h));
      const escExplicit = header.findIndex(
        (h, idx) => idx !== strIdx && idx !== handoffIdx && /leo thang|đẩy tiến|không tách|lý do/i.test(h)
      );
      const escIdx =
        escExplicit >= 0 ? escExplicit : header.length > 4 && strIdx !== 4 && handoffIdx !== 4 ? 4 : -1;
      const escHeader = escIdx >= 0 ? header[escIdx] || '' : '';
      let seq = 0;
      for (const row of rows) {
        const r = row.map((cell, i) => (i === idIdx ? cell : withoutQuotedText(cell)));
        const keyCell = idIdx >= 0 ? r[idIdx] : r[nameIdx];
        if (r.length >= 4 && keyCell && !/^\{.*\}$/.test(keyCell)) {
          seq += 1;
          const escVal = (escIdx >= 0 ? r[escIdx] : '') || '';
          const rawHandoff = (handoffIdx >= 0 ? r[handoffIdx] : '') || '';
          const handoffVal = /^\{.*\}$/.test(rawHandoff) ? '' : rawHandoff;
          let strengthVal = strIdx >= 0 ? r[strIdx] || '' : '';
          if (!strengthVal && /không tách/i.test(escHeader) && escVal) {
            strengthVal = 'Không tách rời';
          } else if (!strengthVal && strIdx < 0 && spanIdx < 0 && escIdx !== 3) {
            strengthVal = r[3] || '';
          }
          chains.push({
            id: idIdx >= 0 ? r[idIdx] : `CH-${String(seq).padStart(2, '0')}`,
            name: (nameIdx >= 0 ? r[nameIdx] : '') || '',
            members: (memIdx >= 0 ? r[memIdx] : '') || '',
            span: spanIdx >= 0 ? r[spanIdx] || '' : '',
            strength: strengthVal,
            escalation: escVal,
            handoff: handoffVal,
          });
        }
      }
    }
  }
  const unitSec = extractMarkdownSection(readme, /^Danh sách phân đoạn/i);
  if (unitSec) {
    for (const { header, rows } of parseMarkdownTables(unitSec)) {
      if (!header.length) continue;
      const fileIdx = pickCol(header, /file|tên phân đoạn|phân đoạn/i, 0);
      const chainIdx = header.findIndex((h) => /(?:thuộc )?chuỗi|^chuỗi$/i.test(h) && !/cảm xúc/i.test(h));
      const spanIdx = header.findIndex((h) => /giai đoạn|số từ|chương|phạm vi|quy mô/i.test(h));
      const typeIdx = header.findIndex((h) => /loại|vị trí|phân loại/i.test(h));
      const tagsIdx = header.findIndex((h) => /nhãn|mô-típ|điểm đã|thể loại|xung đột/i.test(h));
      const arcIdx = header.findIndex((h) => /cảm xúc|đường cong/i.test(h));
      const impactIdx = header.findIndex((h) => /cục diện|kết cục|tác động|trạng thái|biến đổi/i.test(h));
      const prereqIdx = header.findIndex((h) => /nhân vật|bối cảnh|tiền đề|điều kiện|phụ thuộc/i.test(h));
      const useHeader = chainIdx >= 0 || spanIdx >= 0 || typeIdx >= 0 || impactIdx >= 0;
      const getVal = (r, idx, fallbackIdx) => {
        const k = idx >= 0 ? idx : useHeader ? -1 : fallbackIdx;
        return k >= 0 ? r[k] || '' : '';
      };
      for (const row of rows) {
        const r = row.map((cell, i) => (i === fileIdx ? cell : withoutQuotedText(cell)));
        if (r.length >= 2 && r[fileIdx] && !/^\{.*\}$/.test(r[fileIdx])) {
          const rawCell = r[fileIdx].trim();
          const mdLink = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(rawCell);
          const fileName = (mdLink ? mdLink[2] : rawCell)
            .replace(/`/g, '')
            .replace(/^\.\//, '')
            .replace(/^cot-truyen\//, '')
            .trim();
          units.push({
            file: fileName,
            name: fileName.replace(/\.md$/, ''),
            type: getVal(r, typeIdx, 1),
            tags: getVal(r, tagsIdx, 2),
            span: getVal(r, spanIdx, 3),
            chain: getVal(r, chainIdx, 4),
            arc: getVal(r, arcIdx, 5),
            impact: getVal(r, impactIdx, 6),
            prereq: getVal(r, prereqIdx, 7),
            raw: r.map((cell, i) => (i === fileIdx ? fileName : cell)).join(' '),
          });
        }
      }
    }
  }
  return { chains, units };
}

function parsePlotUnitCardDetail(benchDir, unitFile) {
  if (!unitFile) return null;
  const cleaned = String(unitFile).replace(/^\.\//, '').replace(/^cot-truyen\//, '').trim();
  if (!cleaned) return null;
  const plotDir = path.resolve(benchDir, 'cot-truyen');
  const candidate = path.resolve(plotDir, cleaned.endsWith('.md') ? cleaned : `${cleaned}.md`);
  if (!candidate.startsWith(`${plotDir}${path.sep}`)) return null;
  const text = readBenchmarkStructure(candidate);
  if (!text) return null;

  const fields = parseKvTable(text);
  const summary = pickField(fields, /^khái quát$|^tóm tắt$|xung đột lõi|cục diện đầu/i);
  const causal = pickField(fields, /nhân quả/i);
  const chainDep = pickField(fields, /thuộc chuỗi|phụ thuộc chuỗi|vị trí phân đoạn/i);
  const emotion = pickField(fields, /biến đổi cảm xúc|lên xuống cảm xúc|^cảm xúc$/i);
  const payoffType = pickField(fields, /điểm đã|cảm xúc|mô-đun|nhãn/i);
  const impact = pickField(fields, /cục diện sau|thay đổi kết cục|tác động cốt truyện|không thể đảo ngược/i);
  const roleReq = pickField(fields, /nhân vật cần|yêu cầu nhân vật|cấu hình nhân vật/i);
  const sceneReq = pickField(fields, /bối cảnh|tiền đề|yêu cầu cảnh|điều kiện sử dụng/i);

  const structureSec = extractMarkdownSection(text, /^Phân bố cấu trúc/i);
  const structureLine = structureSec ? cleanBulletLines(structureSec, 3).map(cleanOne).join('; ') : '';
  const beats = [];
  const beatSec = extractMarkdownSection(text, /^Chỉ mục nút tình tiết/i) || text;
  for (const { header, rows } of parseMarkdownTables(beatSec)) {
    if (header.length >= 3 && /stt|số|điểm|#/i.test(header[0]) && /mô tả|sự kiện|nội dung/i.test(header[2] || header[1] || '')) {
      const chIdx = header.findIndex((h) => /chương/i.test(h));
      const descIdx = header.findIndex((h) => /mô tả|sự kiện|nội dung/i.test(h));
      for (const r of rows) {
        const desc = descIdx >= 0 ? (r[descIdx] || '').trim() : '';
        if (!desc || isPlaceholder(desc)) continue;
        const ch = chIdx >= 0 && r[chIdx] && !isPlaceholder(r[chIdx]) ? `${r[chIdx].trim()}: ` : '';
        beats.push(`${ch}${trimCap(desc.replace(/\*\*/g, ''), 55)}`);
        if (beats.length >= 6) break;
      }
      if (beats.length) break;
    }
  }

  const bits = [
    summary ? `Khái quát: ${trimCap(summary, 90)}` : '',
    causal ? `Diễn biến: ${trimCap(causal, 90)}` : '',
    payoffType ? `Điểm đã & cảm xúc: ${trimCap(payoffType, 60)}` : '',
    emotion ? `Cảm xúc: ${trimCap(emotion, 65)}` : '',
    impact ? `Đổi cục diện sau đoạn: ${trimCap(impact, 85)}` : '',
    roleReq ? `Nhân vật cần có: ${trimCap(roleReq, 75)}` : '',
    sceneReq ? `Bối cảnh & tiền đề: ${trimCap(sceneReq, 80)}` : '',
    chainDep ? `Thuộc chuỗi: ${trimCap(chainDep, 60)}` : '',
  ].filter(Boolean);

  if (!bits.length && !beats.length) return null;
  return {
    summary,
    causal,
    chain: chainDep,
    emotion,
    payoff_type: payoffType,
    impact,
    role_req: roleReq,
    scene_req: sceneReq,
    structure_dist: trimCap(structureLine, 120),
    plot_points: beats,
    compact: trimCap(bits.join(' | '), 380),
  };
}

function readProjectContext(projectDir) {
  if (!projectDir || !isDir(projectDir)) return null;
  const profile = readText(path.join(projectDir, 'thiet-lap', 'dinh-vi-the-loai.md')) || '';
  const lateSec = extractMarkdownSection(profile, /^Những thứ để dành mở sau/i);
  const lateItems = cleanBulletLines(lateSec, 5).map(cleanOne).filter(Boolean);
  const coreSec = extractMarkdownSection(profile, /^Thiết lập cốt lõi/i);
  const coreItems = cleanBulletLines(coreSec, 4).map(cleanOne).filter(Boolean);

  const roleDir = path.join(projectDir, 'thiet-lap', 'nhan-vat');
  const existingChars = isDir(roleDir)
    ? fs
        .readdirSync(roleDir)
        .filter((f) => f.endsWith('.md'))
        .map((f) => f.slice(0, -3))
        .sort()
    : [];

  let tracking = null;
  const statePath = path.join(projectDir, 'theo-doi', '_tracking-state.json');
  if (isFile(statePath)) {
    try {
      const parsed = JSON.parse(readText(statePath) || '');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) tracking = parsed;
    } catch {
      tracking = null;
    }
  }
  const activeChars =
    tracking && tracking.context && Array.isArray(tracking.context.active_character_names)
      ? tracking.context.active_character_names
      : [];
  const longConstraints =
    tracking && tracking.context && Array.isArray(tracking.context.long_term_constraints)
      ? tracking.context.long_term_constraints.slice(0, 4)
      : [];
  const lastChapter =
    tracking && Number.isInteger(tracking.last_committed_chapter) ? tracking.last_committed_chapter : 0;

  return {
    late_reveals: lateItems,
    core_settings: coreItems,
    existing_characters: existingChars,
    active_characters: activeChars,
    long_constraints: longConstraints,
    last_chapter: lastChapter,
  };
}

function buildUnitMatchEvaluation(pickedEntries, projectCtx, chapters) {
  if (!pickedEntries.length) return [];
  const firstCh = Array.isArray(chapters) && chapters[0] ? chapters[0] : 1;
  const lateGuard =
    projectCtx && projectCtx.late_reveals.length && firstCh <= 40
      ? ` (mục giữ lại cho phần sau: ${trimCap(projectCtx.late_reveals.slice(0, 2).join('; '), 90)} — kiểm tra xem có lật bài quá sớm không)`
      : '';
  const charPool =
    projectCtx && (projectCtx.active_characters.length || projectCtx.existing_characters.length)
      ? `nhân vật đã có/đang hoạt động: ${[...new Set([...projectCtx.active_characters, ...projectCtx.existing_characters])].slice(0, 6).join(', ')}`
      : 'kiểm tra trong thiet-lap/nhan-vat/ đã có đủ nhân vật tương ứng chưa';
  const constraintNote =
    projectCtx && projectCtx.long_constraints.length
      ? `; đối chiếu ràng buộc dài hạn: ${trimCap(projectCtx.long_constraints[0], 60)}`
      : '';

  return pickedEntries.map(({ unit, detail, chain }) => {
    const impactText = (detail && detail.impact) || unit.impact || 'cần đối chiếu mục tiêu phân đoạn này trong dàn ý tập';
    const roleText = (detail && detail.role_req) || unit.prereq || 'cần chốt đối thủ, đồng minh và người chứng kiến';
    const sceneText = (detail && detail.scene_req) || unit.prereq || 'cần đổi hẳn sang địa điểm và đồ vật của truyện này';
    const isLockedChain = Boolean(chain && /mạnh|không tách rời|bắt buộc liền/i.test(chain.strength));
    return {
      unit: unit.name,
      impact_check: `Rà đẩy tiến "${trimCap(impactText, 70)}" → xem có phục vụ mục tiêu đoạn này và không đốt sớm lá bài tẩy${lateGuard}`,
      role_check: `Rà nhân vật cần có "${trimCap(roleText, 65)}" → đối chiếu ${charPool}, xung đột thì theo thiết lập truyện này`,
      scene_check: `Rà bối cảnh & tiền đề "${trimCap(sceneText, 65)}" → đổi hẳn tên người, địa điểm và đạo cụ${constraintNote}`,
      chain_policy: isLockedChain
        ? `Thuộc chuỗi [Không tách rời] ${chain.id} "${chain.name}" (${chain.members}), cần viết lại trọn bộ theo thứ tự`
        : 'Dùng lẻ được, viết lại theo nhu cầu phân đoạn này',
    };
  });
}

function extractL1Skeleton(benchDir) {
  const overviewText = readBenchmarkStructure(path.join(benchDir, 'khai-quat.md')) || '';
  const storylineText = readBenchmarkStructure(path.join(benchDir, 'cot-truyen', 'tuyen-truyen.md')) || '';
  const rhythmText = readBenchmarkStructure(path.join(benchDir, 'cot-truyen', 'nhip-do.md')) || '';
  const fullReportText = readBenchmarkStructure(path.join(benchDir, 'bao-cao-phan-tich.md')) || '';
  const previewReportText = readBenchmarkStructure(path.join(benchDir, 'xem-nhanh.md')) || '';
  const reportText = fullReportText || previewReportText;

  const totalChapters = extractLabeledLine(overviewText, ['Tổng số chương', 'Số chương']);
  const totalWords = extractLabeledLine(overviewText, ['Tổng số từ', 'Tổng độ dài']);
  const volumeTable = formatTableCompact(overviewText, 6, 110);
  const summaryBody = cleanBulletLines(
    extractMarkdownSection(overviewText, /^(?:Khái quát toàn truyện|Bản khái quát đầu)/i),
    3
  )
    .map(cleanOne)
    .join(' ');

  const frameworkSec = extractMarkdownSection(storylineText, /^(?:Khung truyện|Khung vĩ mô|Tổng khung)/i) || '';
  const frameworkKv = parseKvTable(frameworkSec);
  const frameworkLines = formatTableCompact(frameworkSec || storylineText, 6, 150);

  const stageSkeletonSec = extractMarkdownSection(storylineText, /^(?:Cách đẩy tiến qua các giai đoạn|Khung nhịp giai đoạn)/i);
  const stageSkeletonRows = [];
  if (stageSkeletonSec) {
    for (const { header, rows } of parseMarkdownTables(stageSkeletonSec)) {
      if (header.length < 3) continue;
      for (const r of rows) {
        if (r.length < 3 || isPlaceholder(r[0])) continue;
        stageSkeletonRows.push({
          stage: (r[0] || '').trim(),
          chapters: (r[1] || '').trim(),
          goal: (r[2] || '').trim(),
          payoff: (r[3] || '').trim(),
          transition: (r[4] || '').trim(),
          line: `- [${(r[0] || '').trim()}] ${(r[1] || '').trim()} | Mục tiêu: ${trimCap(r[2] || '', 60)}${r[3] ? ` | Điểm đã chính: ${trimCap(r[3], 55)}` : ''}${r[4] ? ` | Chuyển giai đoạn: ${trimCap(r[4], 55)}` : ''}`,
        });
      }
    }
  }

  const storylineRows = [];
  for (const { header, rows } of parseMarkdownTables(storylineText)) {
    if (header.length >= 3 && /tiêu đề|tuyến truyện/i.test(header[0]) && /mô tả|cảm xúc|gồm/i.test(header.join(''))) {
      for (const r of rows) {
        if (!r[0] || isPlaceholder(r[0])) continue;
        const bits = [
          r[0].replace(/\*\*/g, '').trim(),
          r[1] && !isPlaceholder(r[1]) ? trimCap(r[1].replace(/\*\*/g, '').trim(), 90) : '',
          r[2] && !isPlaceholder(r[2]) ? `Mô-típ: ${trimCap(r[2].replace(/\*\*/g, '').trim(), 45)}` : '',
        ].filter(Boolean);
        storylineRows.push(`- ${bits.join(' | ')}`);
        if (storylineRows.length >= 5) break;
      }
    }
  }

  const rhythmOverviewSec = extractMarkdownSection(rhythmText, /^Tổng quan nhịp cảm xúc toàn truyện/i);
  const rhythmOverview = cleanBulletLines(rhythmOverviewSec, 5)
    .filter((l) => !/bản đồ phục bút xuyên chương/i.test(l))
    .map(cleanOne)
    .filter(Boolean);
  const loops = cleanBulletLines(extractMarkdownSection(rhythmText, /^Đơn vị vòng lặp/i), 5).map(cleanOne).filter(Boolean);
  const burst = cleanBulletLines(extractMarkdownSection(rhythmText, /^Tổng kết nhịp bùng nổ/i), 3).map(cleanOne).filter(Boolean);

  const foreshadowSec = extractMarkdownSection(rhythmText, /^Bảng phục bút xuyên chương/i);
  let foreshadowLines = formatTableCompact(foreshadowSec, 6, 130);
  if (!foreshadowLines.length && rhythmOverviewSec) {
    const fsBullet = rhythmOverviewSec
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => /bản đồ phục bút xuyên chương/i.test(l));
    if (fsBullet && !isPlaceholder(fsBullet)) {
      foreshadowLines = [`- ${trimCap(cleanOne(fsBullet), 180)}`];
    }
  }

  const coreFindings = cleanBulletLines(extractMarkdownSection(reportText, /^(?:Phát hiện lõi|Điểm tham khảo sớm)/i), 3)
    .map(cleanOne)
    .filter(Boolean);
  const readerWant = cleanBulletLines(extractMarkdownSection(reportText, /^(?:Độc giả đang chờ gì|Đánh giá mở đầu)/i), 3)
    .map(cleanOne)
    .filter(Boolean);
  const avoidLines = cleanBulletLines(extractMarkdownSection(reportText, /^Không nên bắt chước/i), 3)
    .map(cleanOne)
    .filter(Boolean);

  return {
    report_source: fullReportText ? 'bao-cao-phan-tich.md' : previewReportText ? 'xem-nhanh.md' : null,
    overview: {
      total_chapters: totalChapters || null,
      total_words: totalWords || null,
      volumes: volumeTable,
      summary: trimCap(summaryBody, 220),
    },
    framework_kv: frameworkKv,
    framework_lines: frameworkLines,
    stage_skeleton: stageSkeletonRows,
    storylines: storylineRows,
    rhythm_overview: rhythmOverview,
    rhythm_loops: loops,
    burst_summary: burst,
    foreshadow_map: foreshadowLines,
    reader_want: readerWant,
    core_findings: coreFindings,
    avoid_lines: avoidLines,
  };
}

function extractL2Opening(benchDir, chapters = [1, 3], l1Data = null) {
  const l1 = l1Data || extractL1Skeleton(benchDir);
  const previewText = readBenchmarkStructure(path.join(benchDir, 'xem-nhanh.md')) || '';
  const ch1Text = readBenchmarkStructure(path.join(benchDir, 'chuong', 'chuong-1-phan-tich-sau.md')) || '';

  let hookModel =
    extractLabeledLine(ch1Text, ['Nhịp cảm xúc mở đầu', 'Mô hình cảm xúc mở đầu']) ||
    extractLabeledLine(previewText, ['Nhịp cảm xúc mở đầu', 'Mô hình cảm xúc mở đầu']);
  let classic80 =
    extractLabeledLine(ch1Text, ['Kế thừa kinh điển (80%)', 'Kế thừa kinh điển']) ||
    extractLabeledLine(previewText, ['Kế thừa kinh điển (80%)', 'Kế thừa kinh điển']);
  let innovation20 =
    extractLabeledLine(ch1Text, ['Điểm đổi mới (20%)', 'Điểm đổi mới', 'Góc đổi mới (20%)']) ||
    extractLabeledLine(previewText, ['Điểm đổi mới (20%)', 'Điểm đổi mới', 'Góc đổi mới (20%)']);

  const sellingRaw = pickField(l1.framework_kv || {}, /điểm bán.*đổi mới|điểm bán lõi|điểm đổi mới/i);
  if (sellingRaw) {
    if (!classic80) {
      const m80 = /kế thừa kinh điển(?:\s*\(80%\))?[:：]\s*([^｜|\n]+)/i.exec(sellingRaw);
      if (m80) classic80 = m80[1].trim();
    }
    if (!innovation20) {
      const m20 = /(?:điểm|góc) đổi mới(?:\s*\(20%\))?[:：]\s*([^｜|\n]+)/i.exec(sellingRaw);
      if (m20) innovation20 = m20[1].trim();
    }
    if (!hookModel && !classic80 && !innovation20) {
      hookModel = sellingRaw;
    }
  }

  const auditMetrics = [];
  for (const { header, rows } of parseMarkdownTables(ch1Text)) {
    if (header.length >= 2 && /chỉ số kiểm tra|tiêu chí/i.test(header[0])) {
      for (const r of rows) {
        if (r.length >= 2 && r[0] && r[1] && !isPlaceholder(r[1])) {
          auditMetrics.push(`${r[0].replace(/\*\*/g, '').trim()}: ${r[1].replace(/\*\*/g, '').trim()}`);
        }
      }
      break;
    }
  }

  const first = Array.isArray(chapters) ? chapters[0] : 1;
  const last = Array.isArray(chapters) ? chapters[1] : 3;
  const goldenChapters = [];
  if (first <= 3) {
    for (let ch = Math.max(1, first); ch <= Math.min(3, last); ch += 1) {
      const g = extractGoldenChapterBenchmark(benchDir, ch);
      if (g && g.chapter === ch) {
        goldenChapters.push(g);
      }
    }
    if (!goldenChapters.length) {
      const g1 = extractGoldenChapterBenchmark(benchDir, 1);
      if (g1) goldenChapters.push(g1);
    }
  }

  const noviceArc =
    (l1.stage_skeleton || []).find((s) => /tân thủ|mở đầu|chương\s*1\s*[-–~]/i.test(`${s.stage} ${s.chapters}`)) ||
    (l1.stage_skeleton || [])[0] ||
    null;

  return {
    hook_model: hookModel || null,
    classic_80: classic80 || null,
    innovation_20: innovation20 || null,
    selling_raw: sellingRaw || null,
    golden_audit_metrics: auditMetrics.slice(0, 6),
    golden_chapters: goldenChapters,
    novice_arc: noviceArc,
  };
}

function extractL4Assets(benchDir) {
  const roleDir = path.join(benchDir, 'nhan-vat');
  const archetypes = [];
  if (isDir(roleDir)) {
    const files = fs
      .readdirSync(roleDir)
      .filter((f) => f.endsWith('.md') && f !== 'quan-he-nhan-vat.md')
      .sort();
    for (const f of files) {
      const text = readBenchmarkStructure(path.join(roleDir, f));
      if (!text) continue;
      const kv = parseKvTable(text);
      const rolePos = pickField(kv, /^vị trí$|vai trò nhân vật/i);
      const camp = pickField(kv, /phe phái|thế lực/i);
      const identity = pickField(kv, /ngoài mặt|thân phận ẩn|thân phận/i);
      const contrast = pickField(kv, /tương phản|tính cách.*tương phản|nhãn tương phản/i);
      const motive = pickField(kv, /động cơ lõi|ranh giới|động cơ/i);
      const arcMatch = /(?:đường cong trưởng thành|vòng cung nhân vật)[:：]\s*([^\n]+)/i.exec(text);
      const arc = arcMatch && !isPlaceholder(arcMatch[1]) ? arcMatch[1].replace(/\*\*/g, '').trim() : '';
      const rank = /nhân vật chính/i.test(rolePos) ? 0 : /phản diện/i.test(rolePos) ? 1 : /phụ cốt lõi/i.test(rolePos) ? 2 : 3;
      const bits = [
        rolePos ? `Vai trò: ${rolePos}` : '',
        camp ? `Phe: ${trimCap(camp, 24)}` : '',
        contrast ? `Tương phản: ${trimCap(contrast, 45)}` : identity ? `Tầng thân phận: ${trimCap(identity, 45)}` : '',
        motive ? `Động cơ/ranh giới: ${trimCap(motive, 55)}` : '',
        arc ? `Vòng cung: ${trimCap(arc, 45)}` : '',
      ].filter(Boolean);
      if (bits.length) {
        archetypes.push({
          rank,
          role_pos: rolePos || 'Nhân vật',
          summary: trimCap(bits.join(' | '), 160),
        });
      }
    }
    archetypes.sort((a, b) => a.rank - b.rank);
  }

  const relText = readBenchmarkStructure(path.join(benchDir, 'nhan-vat', 'quan-he-nhan-vat.md')) || '';
  const relRows = [];
  for (const { header, rows } of parseMarkdownTables(relText)) {
    if (header.length >= 5 && /chủ thể|quan hệ/i.test(header.join(''))) {
      const surfIdx = header.findIndex((h) => /bề ngoài|ngoài mặt/i.test(h));
      const realIdx = header.findIndex((h) => /thực chất|thật/i.test(h));
      const typeIdx = header.findIndex((h) => /loại|hành động/i.test(h));
      const campIdx = header.findIndex((h) => /phe phái/i.test(h));
      const knowIdx = header.findIndex((h) => /biết|thông tin/i.test(h));
      for (const r of rows) {
        if (r.length < 5 || /^\{.*\}$/.test(r[1] || '')) continue;
        let surf = surfIdx >= 0 ? (r[surfIdx] || '').trim() : (r[3] || '').trim();
        let real = realIdx >= 0 ? (r[realIdx] || '').trim() : (r[4] || '').trim();
        if (!surf && !real) continue;
        const relTag = (typeIdx >= 0 ? r[typeIdx] : campIdx === 2 ? 'Quan hệ' : r[2]) || 'Quan hệ';
        const extra = [
          campIdx >= 0 && r[campIdx] && r[campIdx] !== relTag ? `Phe: ${r[campIdx]}` : '',
          knowIdx >= 0 && r[knowIdx] ? `Mức biết: ${r[knowIdx]}` : '',
        ]
          .filter(Boolean)
          .join(' | ');
        if (surfIdx >= 0 && surfIdx === realIdx) {
          const combined = surf;
          const splitMatch = /^(?:bề ngoài[:：]?\s*)?(.+?)(?:\s*[\/｜|;；]\s*|\s+)thực chất[:：]?\s*(.+)$/i.exec(combined);
          if (splitMatch) {
            surf = splitMatch[1].trim();
            real = splitMatch[2].trim();
            relRows.push({
              diff: surf !== real ? 1 : 0,
              line: `- [${relTag}] Ngoài mặt: ${surf} → Thực chất: ${real}${extra ? ` (${extra})` : ''}`,
            });
          } else {
            relRows.push({
              diff: /bề ngoài|thực chất/i.test(combined) ? 1 : 0,
              line: `- [${relTag}] ${combined}${extra ? ` (${extra})` : ''}`,
            });
          }
        } else {
          surf = surf.replace(/^(?:bề ngoài|ngoài mặt)[:：]?\s*/i, '');
          real = real.replace(/^(?:thực chất|thật)[:：]?\s*/i, '');
          relRows.push({
            diff: surf !== real ? 1 : 0,
            line: `- [${relTag}] Ngoài mặt: ${surf} → Thực chất: ${real}${extra ? ` (${extra})` : ''}`,
          });
        }
      }
    }
  }
  relRows.sort((a, b) => b.diff - a.diff);

  const cheatText = readBenchmarkStructure(path.join(benchDir, 'thiet-lap', 'the-gioi', 'kim-chi-tay.md')) || '';
  let goldenFinger = [];
  if (cheatText && !/không có bàn tay vàng rõ rệt/i.test(cheatText)) {
    const kvLines = formatTableCompact(cheatText, 5, 130);
    if (kvLines.length) {
      goldenFinger = kvLines;
    } else {
      const flat = cheatText.replace(/^#+\s*/gm, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
      if (flat) goldenFinger = [`- ${trimCap(flat, 200)}`];
    }
  }

  const worldSystems = [];
  for (const [rel, label] of [
    ['thiet-lap/the-gioi/he-thong-suc-manh.md', 'Hệ thống sức mạnh / nâng cấp'],
    ['thiet-lap/the-gioi/boi-canh.md', 'Quy tắc thế giới quan'],
  ]) {
    const raw = readBenchmarkStructure(path.join(benchDir, rel));
    if (!raw || /không có thiết lập thế giới quan đặc biệt/i.test(raw)) continue;
    const tLines = formatTableCompact(raw, 4, 120);
    if (tLines.length) {
      worldSystems.push(`- ${label}: ${trimCap(tLines.map((l) => l.replace(/^-\s*/, '')).join('; '), 180)}`);
    } else {
      const flat = raw.replace(/^#+\s*/gm, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
      if (flat) worldSystems.push(`- ${label}: ${trimCap(flat, 180)}`);
    }
  }
  const factionDir = path.join(benchDir, 'thiet-lap', 'the-luc');
  if (isDir(factionDir)) {
    const factions = fs
      .readdirSync(factionDir)
      .filter((f) => f.endsWith('.md'))
      .sort()
      .slice(0, 3);
    if (factions.length) {
      worldSystems.push(`- Tham chiếu phân tầng thế lực (${factions.length} mức): ${factions.map((f) => f.slice(0, -3)).join(' / ')} (chỉ học cơ cấu kiềm chế, cấm chép tên thế lực)`);
    }
  }

  return {
    character_archetypes: archetypes.slice(0, 5),
    relations: relRows.slice(0, 4).map((x) => trimCap(x.line, 115)),
    golden_finger: goldenFinger,
    world_systems: worldSystems,
  };
}

function recallL3UnitsAndChains(primaryDir, secondaries, projectDir, queryHint, chapters = [1, 10]) {
  const { chains, units } = parseBenchmarkPlotCatalog(primaryDir);
  const projectCtx = readProjectContext(projectDir);

  const ranked = units
    .map((u, idx) => ({ u, score: scoreOverlap(u.raw, queryHint), idx, source: 'Truyện mẫu chính', dir: primaryDir }))
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx));

  const pickedEntries = [];
  for (const item of ranked.slice(0, 2)) {
    const detail = parsePlotUnitCardDetail(item.dir, item.u.file);
    let matchedChain = null;
    if (item.u.chain) {
      matchedChain = chains.find((c) => item.u.chain.includes(c.id) || (c.name && item.u.chain.includes(c.name))) || null;
    }
    const siblingSummaries = [];
    if (matchedChain && /mạnh|không tách rời|bắt buộc liền/i.test(matchedChain.strength)) {
      const siblings = units.filter(
        (other) =>
          other.file !== item.u.file &&
          other.chain &&
          (other.chain.includes(matchedChain.id) || (matchedChain.name && other.chain.includes(matchedChain.name)))
      );
      for (const sib of siblings.slice(0, 2)) {
        const sDetail = parsePlotUnitCardDetail(item.dir, sib.file);
        siblingSummaries.push({
          name: sib.name,
          span: sib.span,
          impact: (sDetail && sDetail.impact) || sib.impact || '',
          summary: (sDetail && sDetail.summary) || trimCap(sib.raw, 80),
        });
      }
    }
    pickedEntries.push({
      source: item.source,
      unit: item.u,
      detail,
      chain: matchedChain,
      siblings: siblingSummaries,
    });
  }

  if (Array.isArray(secondaries) && secondaries.length && queryHint) {
    let bestSec = null;
    for (const sec of secondaries) {
      const secCat = parseBenchmarkPlotCatalog(sec.dir);
      for (const u of secCat.units) {
        const sc = scoreOverlap(u.raw, queryHint);
        if (sc > 0 && (!bestSec || sc > bestSec.score)) {
          bestSec = { sec, u, score: sc };
        }
      }
    }
    if (bestSec) {
      const detail = parsePlotUnitCardDetail(bestSec.sec.dir, bestSec.u.file);
      pickedEntries.push({
        source: `Truyện mẫu phụ "${bestSec.sec.name}"`,
        unit: bestSec.u,
        detail,
        chain: null,
        siblings: [],
      });
    }
  }

  const evaluations = buildUnitMatchEvaluation(pickedEntries, projectCtx, chapters);
  return {
    chains,
    all_units_count: units.length,
    picked: pickedEntries,
    evaluations,
  };
}

function locateLongBenchmarks(projectDir, explicitBenchmark) {
  if (explicitBenchmark) {
    const asPath = path.resolve(explicitBenchmark);
    if (isDir(asPath)) {
      const styleFile = path.join(asPath, 'van-phong.md');
      return {
        primary: { dir: asPath, name: path.basename(asPath), file: isFile(styleFile) ? styleFile : null },
        secondaries: [],
        disabled: false,
      };
    }
    if (projectDir) {
      const cleanName = explicitBenchmark.replace(/^[《"]|[》"]$/g, '').trim();
      for (const rel of ['doi-chieu', 'kho-phan-tich', '../kho-phan-tich']) {
        const cand = path.resolve(projectDir, rel, cleanName);
        if (isDir(cand)) {
          const styleFile = path.join(cand, 'van-phong.md');
          return {
            primary: { dir: cand, name: cleanName, file: isFile(styleFile) ? styleFile : null },
            secondaries: [],
            disabled: false,
          };
        }
      }
    }
    return { primary: null, secondaries: [], disabled: false, error: `Không tìm thấy thư mục phân tích truyện mẫu: ${explicitBenchmark}` };
  }
  if (!projectDir) {
    return { primary: null, secondaries: [], disabled: false, error: 'Cần cung cấp --project <thu-muc-truyen> hoặc --benchmark <thu-muc-phan-tich>' };
  }
  const absProj = path.resolve(projectDir);
  if (benchmarkRegistry(absProj) === 'none') {
    return { primary: null, secondaries: [], disabled: true };
  }
  const primary = findPrimaryBenchmarkDir(absProj);
  const secondaries = primary ? findSecondaryBenchmarkDirs(absProj, 2) : [];
  return { primary, secondaries, disabled: false };
}

function buildStagePayload(stage, primary, secondaries, opts = {}) {
  const projectDir = opts.project ? path.resolve(opts.project) : null;
  const crossInfo = isPrimaryBenchmarkCrossGenre(projectDir, primary);
  const stylePath = path.join(primary.dir, 'van-phong.md');
  const styleRaw = !crossInfo.cross ? readText(stylePath) || '' : '';
  const queryHint = opts.query || '';
  const chapters = opts.chapters || (opts.chapter ? [opts.chapter, opts.chapter] : [1, 3]);
  const chapter = opts.chapter || chapters[0] || 1;

  if (stage === 'world') {
    const l1 = extractL1Skeleton(primary.dir);
    const l2 = extractL2Opening(primary.dir, [1, 3], l1);
    const l4 = extractL4Assets(primary.dir);
    return {
      benchmark: primary.name,
      dir: primary.dir,
      stage: 'world',
      cross_genre: crossInfo.cross,
      cross_reason: crossInfo.reason,
      l1_skeleton: l1,
      l2_opening: l2,
      l4_assets: l4,
      secondaries: secondaries.map((s) => ({ name: s.name, strength: s.strength, usage: s.usage || 'Tham khảo cấu trúc đơn điểm' })),
    };
  }

  if (stage === 'opening') {
    const l1 = extractL1Skeleton(primary.dir);
    const l2 = extractL2Opening(primary.dir, [1, 3], l1);
    const l3 = recallL3UnitsAndChains(primary.dir, secondaries, projectDir, queryHint || 'mở đầu 3 chương vàng tân thủ', [1, 10]);
    return {
      benchmark: primary.name,
      dir: primary.dir,
      stage: 'opening',
      cross_genre: crossInfo.cross,
      cross_reason: crossInfo.reason,
      l2_opening: l2,
      l3_opening_units: l3.picked,
      avoid_lines: l1.avoid_lines,
    };
  }

  if (stage === 'volume') {
    const l1 = extractL1Skeleton(primary.dir);
    const { chains, units } = parseBenchmarkPlotCatalog(primary.dir);
    const emText = readBenchmarkStructure(path.join(primary.dir, 'cot-truyen', 'mo-dun-cam-xuc.md')) || '';
    const emHeaders = [...emText.matchAll(/^###\s+(EM-\d+[^\n]*)$/gm)].map((m) => m[1].trim()).slice(0, 6);
    const engineRows = formatTableCompact(extractMarkdownSection(emText, /^Nhu cầu độc giả/i), 3, 110);
    return {
      benchmark: primary.name,
      dir: primary.dir,
      stage: 'volume',
      volume: opts.volume || null,
      cross_genre: crossInfo.cross,
      cross_reason: crossInfo.reason,
      l1_skeleton: l1,
      l3_chains: chains.slice(0, 6),
      l3_units_overview: units.slice(0, 10),
      em_engines: engineRows,
      em_headers: emHeaders,
      secondaries: secondaries.map((s) => ({ name: s.name, strength: s.strength, usage: s.usage || 'Tham khảo cấu trúc cục bộ' })),
    };
  }

  if (stage === 'outline') {
    const l1 = extractL1Skeleton(primary.dir);
    const l2 = chapters[0] <= 10 ? extractL2Opening(primary.dir, chapters, l1) : null;
    const l3 = recallL3UnitsAndChains(primary.dir, secondaries, projectDir, queryHint, chapters);
    const plotRecall = extractBenchmarkPlotRecall(primary.dir, chapters[0], queryHint, { includeSceneProgression: false });
    const sceneProg = extractBenchmarkSceneProgression(primary.dir, { outlineHint: queryHint, maxItems: 2 });
    const styleMetrics = !crossInfo.cross ? extractBenchmarkStyleMetrics(styleRaw) : null;
    const emotionAlt = !crossInfo.cross ? extractBenchmarkEmotionAlternation(styleRaw) : null;
    const secHints = projectDir ? extractSecondaryBenchmarkHints(projectDir, chapters[0], queryHint) : null;
    return {
      benchmark: primary.name,
      dir: primary.dir,
      stage: 'outline',
      chapters,
      cross_genre: crossInfo.cross,
      cross_reason: crossInfo.reason,
      l2_opening: l2,
      l3_units: l3,
      plot_recall: plotRecall,
      scene_progression: sceneProg,
      title_baseline: styleMetrics ? styleMetrics.titleBaseline : null,
      cross_chapter_rhythm: emotionAlt ? emotionAlt.cross : null,
      secondary_hints: secHints,
      avoid_lines: l1.avoid_lines,
    };
  }

  if (stage === 'draft') {
    const plotRecall = extractBenchmarkPlotRecall(primary.dir, chapter, queryHint);
    const sceneProg = extractBenchmarkSceneProgression(primary.dir, { outlineHint: queryHint, maxItems: 1 });
    const golden = chapter <= 3 ? extractGoldenChapterBenchmark(primary.dir, chapter) : null;
    const guardrails = extractBenchmarkGuardrails(primary.dir, styleRaw, queryHint, { compact: true });
    const proseSlices = !crossInfo.cross
      ? extractProseSlices(styleRaw, chapter, 2)
      : null;
    const secHints = projectDir ? extractSecondaryBenchmarkHints(projectDir, chapter, queryHint) : null;
    return {
      benchmark: primary.name,
      dir: primary.dir,
      stage: 'draft',
      chapter,
      cross_genre: crossInfo.cross,
      cross_reason: crossInfo.reason,
      golden_chapter: golden,
      plot_recall: plotRecall,
      scene_progression: sceneProg,
      prose_slices: proseSlices,
      guardrails,
      golden_quotes: [],
      secondary_hints: secHints,
      guardrail: 'Giai đoạn viết chính văn chỉ dùng đoạn mẫu cảm giác ngôn ngữ, neo nhịp gọn và điểm cần tránh (chuốt câu hay để --stage revise); cấm chép tên riêng, thoại gốc hay thứ tự tình tiết.',
    };
  }

  const l1 = extractL1Skeleton(primary.dir);
  const l2 = chapter <= 3 ? extractL2Opening(primary.dir, [chapter, chapter], l1) : null;
  const plotRecall = extractBenchmarkPlotRecall(primary.dir, chapter, queryHint);
  const styleMetrics = !crossInfo.cross ? extractBenchmarkStyleMetrics(styleRaw) : null;
  const guardrails = extractBenchmarkGuardrails(primary.dir, styleRaw, queryHint, { compact: false });
  const goldenQuotes = !crossInfo.cross
    ? extractBenchmarkGoldenQuotes(styleRaw, queryHint, { maxItems: 3, chapter })
    : [];
  const proseSlices = !crossInfo.cross
    ? extractProseSlices(styleRaw, chapter, 1)
    : null;
  return {
    benchmark: primary.name,
    dir: primary.dir,
    stage: 'revise',
    chapter,
    cross_genre: crossInfo.cross,
    cross_reason: crossInfo.reason,
    l2_opening_check: l2,
    plot_recall: plotRecall,
    style_targets: styleMetrics ? styleMetrics.proseSummary : null,
    guardrails,
    golden_quotes: goldenQuotes,
    prose_slice: proseSlices,
    avoid_lines: l1.avoid_lines,
    guardrail: 'Đối chiếu số liệu văn phong, lực cản cảnh đinh và mục cần tránh để sửa đúng điểm yếu; câu hay tham khảo chỉ học cấu trúc tương phản, cấm chép nguyên văn.',
  };
}

function renderStageText(payload) {
  const lines = [
    `<!-- long-benchmark: ${payload.benchmark} (stage=${payload.stage}, cross_genre=${Boolean(payload.cross_genre)}) -->`,
    `# Tham chiếu truyện mẫu dài (stage=${payload.stage}): "${payload.benchmark}"`,
  ];
  if (payload.cross_genre) {
    lines.push(
      `> Cách ly văn phong (chỉ mượn cấu trúc, không mượn văn phong): truyện mẫu chính (${payload.cross_reason || 'khác thể loại'}) đã bỏ qua đoạn mẫu gốc, số liệu văn phong và câu hay; chỉ giữ cấu trúc và nhịp độ.`
    );
  }
  const pushSec = (title, body) => {
    if (body && String(body).trim()) lines.push('', `## ${title}`, String(body).trim());
  };

  if (payload.stage === 'world') {
    const l1 = payload.l1_skeleton;
    const l2 = payload.l2_opening;
    const l4 = payload.l4_assets;
    const ov = l1.overview;
    const ovLines = [
      ov.total_chapters || ov.total_words ? `- Quy mô: ${[ov.total_chapters && `Tổng số chương ${ov.total_chapters}`, ov.total_words && `Tổng số từ ${ov.total_words}`].filter(Boolean).join(' | ')}` : '',
      ov.summary ? `- Khái quát: ${ov.summary}` : '',
      ...ov.volumes,
    ].filter(Boolean);
    pushSec('Quy mô toàn truyện và cấu trúc chia tập (khai-quat.md)', ovLines.join('\n'));
    pushSec('Khung tuyến chính và đa tuyến đan xen (cot-truyen/tuyen-truyen.md)', [...l1.framework_lines, ...l1.storylines].join('\n'));
    if (l1.stage_skeleton.length) {
      pushSec('Cách đẩy tiến qua từng giai đoạn toàn truyện', l1.stage_skeleton.map((s) => s.line).join('\n'));
    }
    const l2Lines = [
      l2.hook_model ? `- Nhịp cảm xúc mở đầu: ${l2.hook_model}` : '',
      l2.classic_80 ? `- Kế thừa kinh điển (80%): ${l2.classic_80}` : '',
      l2.innovation_20 ? `- Điểm đổi mới (20%): ${l2.innovation_20}` : '',
      l2.novice_arc ? `- Đẩy tiến 20–30 nghìn từ đầu: ${l2.novice_arc.line.replace(/^-\s*/, '')}` : '',
    ].filter(Boolean);
    pushSec('Nhịp cảm xúc mở đầu và công thức 80% cũ / 20% mới', l2Lines.join('\n'));
    const readerLines = [
      ...l1.reader_want.map((x) => `- Độc giả theo dõi: ${trimCap(x, 120)}`),
      ...l1.core_findings.map((x) => `- Phát hiện lõi: ${trimCap(x, 120)}`),
    ];
    pushSec('Điểm giữ chân độc giả và phát hiện lõi', readerLines.join('\n'));
    if (l4.character_archetypes.length) {
      pushSec(
        'Tham chiếu tương phản và vai trò nhân vật (nhan-vat/*.md; chỉ học cách xây, cấm chép tên/thân phận)',
        l4.character_archetypes.map((a) => `- [${a.role_pos}] ${a.summary}`).join('\n')
      );
    }
    if (l4.relations.length) {
      pushSec('Quan hệ sáng-tối và tương phản nhân vật (nhan-vat/quan-he-nhan-vat.md)', l4.relations.join('\n'));
    }
    if (l4.golden_finger.length) {
      pushSec('Cách dùng bàn tay vàng và trần phát triển (chỉ học nhịp phản hồi, đổi hẳn thiết lập)', l4.golden_finger.join('\n'));
    }
    if (l4.world_systems.length) {
      pushSec('Tham chiếu hệ thống sức mạnh và phân tầng thế giới', l4.world_systems.join('\n'));
    }
    if (l1.avoid_lines.length) {
      pushSec('Không nên bắt chước', l1.avoid_lines.map((x) => `- ${x}`).join('\n'));
    }
    return `${lines.join('\n')}\n`;
  }

  if (payload.stage === 'opening') {
    const l2 = payload.l2_opening;
    const l2Lines = [
      l2.hook_model ? `- Nhịp cảm xúc mở đầu: ${l2.hook_model}` : '',
      l2.classic_80 ? `- Kế thừa kinh điển (80%): ${l2.classic_80}` : '',
      l2.innovation_20 ? `- Điểm đổi mới (20%): ${l2.innovation_20}` : '',
      l2.golden_audit_metrics.length ? `- Kiểm tra định lượng 3 chương vàng: ${l2.golden_audit_metrics.join(' | ')}` : '',
      l2.novice_arc ? `- Đẩy tiến 20–30 nghìn từ đầu: ${l2.novice_arc.line.replace(/^-\s*/, '')}` : '',
    ].filter(Boolean);
    pushSec('Nhịp cảm xúc mở đầu và công thức 80% cũ / 20% mới', l2Lines.join('\n'));
    if (l2.golden_chapters.length) {
      pushSec(
        'Tham chiếu phân tích sâu từng chương trong 3 chương vàng',
        l2.golden_chapters.map((g) => `### Tham chiếu Chương ${g.chapter}\n${g.text}`).join('\n\n')
      );
    }
    if (payload.l3_opening_units && payload.l3_opening_units.length) {
      pushSec(
        'Các phân đoạn có thể mượn cấu trúc cho giai đoạn mở đầu',
        payload.l3_opening_units
          .map((e) => `- ${e.unit.name} (${e.unit.span || e.unit.type}): ${(e.detail && e.detail.compact) || trimCap(e.unit.raw, 150)}`)
          .join('\n')
      );
    }
    if (payload.avoid_lines && payload.avoid_lines.length) {
      pushSec('Không nên bắt chước', payload.avoid_lines.map((x) => `- ${x}`).join('\n'));
    }
    return `${lines.join('\n')}\n`;
  }

  if (payload.stage === 'volume') {
    const l1 = payload.l1_skeleton;
    if (l1.overview.volumes.length) pushSec('Tham chiếu quy mô chia tập (khai-quat.md)', l1.overview.volumes.join('\n'));
    if (l1.stage_skeleton.length) pushSec('Cách đẩy tiến các giai đoạn toàn truyện (cot-truyen/tuyen-truyen.md)', l1.stage_skeleton.map((s) => s.line).join('\n'));
    if (l1.storylines.length) pushSec('Cấu trúc đa tuyến đan xen', l1.storylines.join('\n'));
    const rhLines = [...l1.rhythm_overview, ...l1.rhythm_loops, ...l1.burst_summary].map((x) => `- ${trimCap(x, 125)}`);
    pushSec('Nhịp toàn truyện và chu kỳ vòng lặp (cot-truyen/nhip-do.md)', rhLines.join('\n'));
    if (l1.foreshadow_map.length) pushSec('Bố trí phục bút xuyên chương', l1.foreshadow_map.join('\n'));
    if (payload.l3_chains.length) {
      pushSec(
        'Danh sách chuỗi tình tiết liên hoàn (mục [Không tách rời] cần xếp trọn bộ)',
        payload.l3_chains
          .map((c) => {
            const strong = /mạnh|không tách rời|bắt buộc liền/i.test(c.strength) ? '[Không tách rời]' : `[${c.strength || 'Dùng lẻ được'}]`;
            const extra = [
              c.escalation ? `Leo thang: ${trimCap(c.escalation, 85)}` : '',
              c.handoff ? `Bàn giao kỳ vọng: ${trimCap(c.handoff, 85)}` : '',
            ]
              .filter(Boolean)
              .join(' | ');
            return `- ${c.id} ${c.name} ${strong}: ${c.members}${extra ? ` (${extra})` : ''}`;
          })
          .join('\n')
      );
    }
    if (payload.l3_units_overview.length) {
      pushSec(
        'Tổng quan các phân đoạn tình tiết',
        payload.l3_units_overview
          .map((u) => `- ${u.name} (${[u.type, u.tags, u.span, u.chain && `Chuỗi: ${u.chain}`, u.impact && `Đổi cục diện: ${u.impact}`].filter(Boolean).join(' | ')})`)
          .join('\n')
      );
    }
    if (payload.em_engines.length || payload.em_headers.length) {
      pushSec(
        'Chỉ mục nhu cầu độc giả và mô-đun cảm xúc',
        [...payload.em_engines, ...(payload.em_headers.length ? [`- Thẻ mô-đun tái sử dụng: ${payload.em_headers.join('; ')}`] : [])].join('\n')
      );
    }
    if (l1.avoid_lines.length) pushSec('Không nên bắt chước', l1.avoid_lines.map((x) => `- ${x}`).join('\n'));
    return `${lines.join('\n')}\n`;
  }

  if (payload.stage === 'outline') {
    if (payload.l2_opening) {
      const l2 = payload.l2_opening;
      const gParts = [
        l2.hook_model ? `- Nhịp cảm xúc mở đầu: ${l2.hook_model}` : '',
        l2.classic_80 ? `- Kế thừa kinh điển (80%): ${l2.classic_80}` : '',
        l2.innovation_20 ? `- Điểm đổi mới (20%): ${l2.innovation_20}` : '',
        l2.novice_arc ? `- Đẩy tiến 20–30 nghìn từ đầu: ${l2.novice_arc.line.replace(/^-\s*/, '')}` : '',
        ...l2.golden_chapters.map((g) => `Tham chiếu Chương ${g.chapter}:\n${g.text}`),
      ].filter(Boolean);
      pushSec('Nhịp cảm xúc mở đầu và tham chiếu 3 chương vàng', gParts.join('\n'));
    }
    if (payload.l3_units && payload.l3_units.picked.length) {
      const uLines = [];
      for (const e of payload.l3_units.picked) {
        uLines.push(
          `- [${e.source}] Phân đoạn "${e.unit.name}" (${[e.unit.type, e.unit.tags, e.unit.span].filter(Boolean).join(' · ')}): ${(e.detail && e.detail.compact) || trimCap(e.unit.raw, 160)}`
        );
        if (e.detail && e.detail.plot_points && e.detail.plot_points.length) {
          uLines.push(`  ↳ Các nút tình tiết then chốt: ${e.detail.plot_points.join(' → ')}`);
        }
        if (e.chain) {
          const isStrong = /mạnh|không tách rời|bắt buộc liền/i.test(e.chain.strength);
          const tag = isStrong ? '[Không tách rời]' : `[${e.chain.strength || 'Dùng lẻ được'}]`;
          const extra = [
            e.chain.escalation ? trimCap(e.chain.escalation, 85) : '',
            e.chain.handoff ? `Bàn giao kỳ vọng: ${trimCap(e.chain.handoff, 85)}` : '',
          ]
            .filter(Boolean)
            .join(' | ');
          uLines.push(`  ↳ Thuộc chuỗi ${tag} ${e.chain.id} "${e.chain.name}": ${e.chain.members}${extra ? ` (${extra})` : ''}`);
          for (const sib of e.siblings || []) {
            uLines.push(`    · Phân đoạn kế liền kề "${sib.name}" (${sib.span || 'cùng chuỗi'}): ${trimCap(sib.summary, 70)}${sib.impact ? ` | Đổi cục diện: ${trimCap(sib.impact, 50)}` : ''}`);
          }
        }
      }
      pushSec('Phân đoạn và chuỗi tình tiết có thể mượn cho đoạn này', uLines.join('\n'));
      if (payload.l3_units.evaluations.length) {
        const evalLines = payload.l3_units.evaluations.map(
          (ev) =>
            `- **${ev.unit}**:\n  1. ${ev.impact_check}\n  2. ${ev.role_check}\n  3. ${ev.scene_check}\n  4. Gợi ý viết lại: ${ev.chain_policy}`
        );
        pushSec('Đối chiếu 3 điểm trước khi mượn (cốt truyện, nhân vật, bối cảnh)', evalLines.join('\n'));
      }
    }
    if (payload.plot_recall) pushSec('Mô-đun cảm xúc và nhịp độ phù hợp', payload.plot_recall.text);
    if (payload.scene_progression && payload.scene_progression.length) {
      pushSec(
        'Tham chiếu cách mở thông tin ở cảnh đinh (lật bài từng bước)',
        payload.scene_progression.map((s) => `- ${s.scene}: ${trimCap(s.summary, 220)}`).join('\n')
      );
    }
    if (payload.cross_chapter_rhythm) pushSec('Tham chiếu nhịp cảm xúc xuyên chương', `- ${payload.cross_chapter_rhythm}`);
    if (payload.title_baseline) pushSec('Chuẩn đặt tên chương từ truyện mẫu chính', `- ${payload.title_baseline}`);
    if (payload.secondary_hints) pushSec('Tham chiếu cấu trúc đơn điểm từ truyện mẫu phụ', payload.secondary_hints);
    if (payload.avoid_lines && payload.avoid_lines.length) {
      pushSec('Không nên bắt chước', payload.avoid_lines.map((x) => `- ${x}`).join('\n'));
    }
    return `${lines.join('\n')}\n`;
  }

  if (payload.stage === 'draft') {
    lines.push(`> ${payload.guardrail}`);
    if (payload.prose_slices) pushSec('Đoạn mẫu gốc cùng thể loại', payload.prose_slices);
    if (payload.guardrails) pushSec('Neo nhịp và điểm cần tránh', payload.guardrails);
    if (payload.golden_chapter) {
      pushSec(`Neo nhập cuộc 3 chương vàng (Chương ${payload.golden_chapter.chapter})`, payload.golden_chapter.text);
    }
    if (payload.scene_progression && payload.scene_progression.length) {
      const s = payload.scene_progression[0];
      pushSec('Mở thông tin cảnh đinh này (chỉ học thứ tự)', `- ${s.scene}: ${trimCap(s.summary, 180)}`);
    } else if (payload.plot_recall) {
      pushSec('Neo cảm xúc và nhịp độ', trimCap(payload.plot_recall.text, 220));
    }
    return `${lines.join('\n')}\n`;
  }

  lines.push(`> ${payload.guardrail}`);
  if (payload.l2_opening_check) {
    const l2 = payload.l2_opening_check;
    const bits = [
      l2.hook_model ? `- Nhịp cảm xúc mở đầu: ${l2.hook_model}` : '',
      l2.golden_audit_metrics.length ? `- Tham chiếu thực đo 3 chương vàng: ${l2.golden_audit_metrics.join(' | ')}` : '',
      ...l2.golden_chapters.map((g) => `Đối chiếu Chương ${g.chapter}:\n${g.text}`),
    ].filter(Boolean);
    pushSec('Đối chiếu giữ chân mở đầu và nhịp cảm xúc', bits.join('\n'));
  }
  if (payload.plot_recall) pushSec('Đối chiếu đẩy tiến cảm xúc và mở thông tin cảnh đinh', payload.plot_recall.text);
  if (payload.style_targets) pushSec('Số liệu tham chiếu văn phong', `- ${payload.style_targets}`);
  if (payload.guardrails) pushSec('Giọng đối thoại, chuyển cảm xúc trong chương và điểm cần tránh', payload.guardrails);
  if (payload.golden_quotes && payload.golden_quotes.length) {
    pushSec(
      'Tham chiếu câu hay và chuốt cảm xúc (chỉ học cấu trúc tương phản, cấm chép nguyên câu)',
      payload.golden_quotes
        .map(
          (q) =>
            `- [${q.tag}] ${trimCap(q.quote, 85)}${q.template ? ` | Hướng biến hóa: ${trimCap(q.template, 70)}` : ''}`
        )
        .join('\n')
    );
  }
  if (payload.prose_slice) pushSec('Đối chiếu đoạn mẫu gốc cùng thể loại', payload.prose_slice);
  if (payload.avoid_lines && payload.avoid_lines.length) {
    pushSec('Điểm yếu bản gốc và lằn ranh không nên bắt chước', payload.avoid_lines.map((x) => `- ${x}`).join('\n'));
  }
  return `${lines.join('\n')}\n`;
}

function parseChapterRange(raw) {
  const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(String(raw || ''));
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2] || m[1]);
  if (a < 1 || b < a) return null;
  return [a, b];
}

function parseArgs(argv) {
  const opts = {
    stage: '',
    project: '',
    benchmark: '',
    volume: null,
    chapters: null,
    chapter: null,
    query: '',
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--stage' && argv[i + 1]) opts.stage = argv[++i];
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg === '--project' && argv[i + 1]) opts.project = argv[++i];
    else if (arg.startsWith('--project=')) opts.project = arg.slice('--project='.length);
    else if (arg === '--benchmark' && argv[i + 1]) opts.benchmark = argv[++i];
    else if (arg.startsWith('--benchmark=')) opts.benchmark = arg.slice('--benchmark='.length);
    else if (arg === '--volume' && argv[i + 1]) opts.volume = Number(argv[++i]);
    else if (arg.startsWith('--volume=')) opts.volume = Number(arg.slice('--volume='.length));
    else if (arg === '--chapters' && argv[i + 1]) opts.chapters = parseChapterRange(argv[++i]);
    else if (arg.startsWith('--chapters=')) opts.chapters = parseChapterRange(arg.slice('--chapters='.length));
    else if (arg === '--chapter' && argv[i + 1]) opts.chapter = Number(argv[++i]);
    else if (arg.startsWith('--chapter=')) opts.chapter = Number(arg.slice('--chapter='.length));
    else if (arg === '--query' && argv[i + 1]) opts.query = argv[++i];
    else if (arg.startsWith('--query=')) opts.query = arg.slice('--query='.length);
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
    process.stderr.write(`Lỗi tham số: ${opts.error || 'cần --stage world|opening|volume|outline|draft|revise|all'}\n${USAGE}`);
    return 2;
  }
  const located = locateLongBenchmarks(opts.project || null, opts.benchmark || null);
  if (located.error) {
    process.stderr.write(`${located.error}\n`);
    return 2;
  }
  if (!located.primary) {
    const message = located.disabled
      ? 'Tác giả đã ghi "Truyện mẫu chính: Không" trong thiet-lap/dinh-vi-the-loai.md; bỏ qua truy xuất truyện mẫu và dùng thẳng thiết lập cùng gói thể loại.'
      : 'Không tìm thấy bản phân tích truyện mẫu dài phù hợp; hãy dùng thẳng thiết lập và gói thể loại của truyện.';
    const payload = { ok: true, found: false, disabled: Boolean(located.disabled), stage: opts.stage, message };
    if (opts.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    else process.stdout.write(`${message}\n`);
    return 0;
  }

  if (opts.stage === 'all') {
    const stages = ['world', 'opening', 'volume', 'outline', 'draft', 'revise'];
    const results = {};
    for (const st of stages) {
      results[st] = buildStagePayload(st, located.primary, located.secondaries, opts);
    }
    if (opts.json) {
      process.stdout.write(`${JSON.stringify({ ok: true, found: true, stage: 'all', benchmark: located.primary.name, results }, null, 2)}\n`);
    } else {
      process.stdout.write(`${stages.map((st) => renderStageText(results[st])).join('\n')}`);
    }
    return 0;
  }

  const payload = buildStagePayload(opts.stage, located.primary, located.secondaries, opts);
  if (opts.json) {
    process.stdout.write(`${JSON.stringify({ ok: true, found: true, ...payload }, null, 2)}\n`);
  } else {
    process.stdout.write(renderStageText(payload));
  }
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  parseBenchmarkPlotCatalog,
  parsePlotUnitCardDetail,
  extractL1Skeleton,
  extractL2Opening,
  extractL4Assets,
  recallL3UnitsAndChains,
  buildUnitMatchEvaluation,
  buildStagePayload,
  renderStageText,
  main,
};

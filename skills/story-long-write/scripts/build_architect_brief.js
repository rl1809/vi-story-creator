#!/usr/bin/env node
'use strict';
/**
 * build_architect_brief.js — Đóng gói sổ tay quy trình, mẫu, gói thể loại và đoạn dàn ý tập
 * cần dùng để lập thiết lập, xuất dàn ý tập hoặc xuất một lô dàn ý chương thành gói nhiệm vụ story-architect.
 *
 * Cách dùng:
 *   node build_architect_brief.js --project <thu-muc-truyen> --task world|volume|outline [--volume N] [--chapters A-B] [--rules-only]
 * Mã thoát: 0 = đã xuất; 2 = thiếu tham số hoặc tài liệu.
 */

const fs = require('node:fs');
const path = require('node:path');
const { parse: parseVolume, sliceArc, stripRetired, unitChapterRange } = require('./outline_view.js');
const {
  selectedGenreCards,
  isPrimaryBenchmarkCrossGenre,
  sliceGenrePack,
  findPrimaryBenchmarkDir,
  findSecondaryBenchmarkDirs,
  benchmarkRegistry,
  extractBenchmarkSceneProgression,
  extractBenchmarkPlotRecall,
  extractBenchmarkStyleMetrics,
  extractBenchmarkEmotionAlternation,
  extractSecondaryBenchmarkHints,
} = require('./build_writer_prompt.js');
const {
  parseBenchmarkPlotCatalog,
  extractL1Skeleton,
  extractL2Opening,
  extractL4Assets,
  recallL3UnitsAndChains,
} = require('./recall_long_benchmark.js');
const {
  isFile,
  isDir,
  pad3,
  readText,
  readBenchmarkStructure,
  escapeRegExp,
  cleanOne,
  extractMarkdownSection,
  cleanBulletLines,
  trimCap,
  formatTableCompact,
} = require('./long_write_utils.js');

const SKILL_ROOT = path.resolve(__dirname, '..');
const REFERENCES = path.join(SKILL_ROOT, 'references');
const WORK_DIR = ['.story', 'work', 'dan-y'];
const FENCE_OPEN_RE = /^[ ]{0,3}(`{3,}|~{3,})([^\n]*)$/;
const FENCE_TAG_RE = /(?:^|\s)template=(\S+)/;

const BENCHMARK_REF = ['benchmark-recall.md', null, '`thiet-lap/dinh-vi-the-loai.md` mục "Đăng ký tham chiếu" có truyện mẫu hoặc >= 2 truyện mẫu'];
const CONDITIONAL = {
  world: [BENCHMARK_REF],
  volume: [BENCHMARK_REF],
  outline: [BENCHMARK_REF],
};
const TEMPLATE_TARGETS = {
  'dinh-vi-the-loai': 'thiet-lap/dinh-vi-the-loai.md',
  'tom-tat-truyen': 'thiet-lap/tom-tat-truyen.md',
  'quan-he': 'thiet-lap/quan-he.md',
  'the-nhan-vat-chinh': 'thiet-lap/nhan-vat/{ten}.md (nhân vật chính)',
  'the-nhan-vat-phu': 'thiet-lap/nhan-vat/{ten}.md (nhân vật phụ)',
  'dan-y': 'dan-y/dan-y.md',
  'dan-y-tap': 'dan-y/dan-y-tap-X.md',
  'dan-y-chuong': 'dan-y/dan-y-chuong-XXX.md',
  'ghi-chu-dan-y': '.story/ghi-chu-dan-y/{ma-phan-doan}.md',
};
const NEW_ADDITION_TIERS =
  '**Ba cấp xử lý chi tiết phát sinh** (ba cách xử lý khi thiếu dữ liệu; chỉ xét chương sau có cần biết nó từng tồn tại không):\n' +
  '- **Viết luôn**: cầu nối nhỏ, người qua đường, đồ vật, chi tiết địa danh, thoại dùng một lần, chi tiết hiện trường; không cần khai báo.\n' +
  '- **Bổ sung và ghi nhận**: nhân vật phụ có tên, thế lực, thuộc tính địa điểm tái sử dụng, dạng năng lực, luật lệ, thang đo, phục bút mới, quan hệ hoặc lời hứa mới, đồ vật để lại cho nhân vật chính; ' +
  'khi lập dàn ý hãy ghi vào hồ sơ thiết lập trước rồi mới trích dẫn, khi viết chính văn thì viết luôn và đưa vào bảng khai báo.\n' +
  '- **Hỏi tác giả trước**: sự kiện hoặc cú bẻ tuyến chính mới, quy tắc bàn tay vàng và bậc sức mạnh, chốt sự thật hoặc thu hồi phục bút, thang kinh tế, kỳ vọng độc giả, ' +
  'viết trước chương sau, đổi kết quả hay quyết định nhân vật đã chốt trong dàn ý, thêm tuyến chính hoặc tuyến truyện mới trong dàn ý tập, đụng tới tuyến chủ lực của tập hoặc bí mật để dành mở sau, ' +
  'mâu thuẫn với luật lệ hay lời hứa sẵn có; khi viết chính văn không được tự viết, khi lập dàn ý thì treo lại kèm phương án để phiên chính hỏi tác giả.\n' +
  'Không chắc: lúc viết xếp vào "Bổ sung và ghi nhận", lúc xử lý xếp vào "Hỏi tác giả trước".';

class BriefError extends Error {}

function fail(message) {
  throw new BriefError(message);
}

function readReference(name) {
  const filePath = path.join(REFERENCES, name);
  const text = isFile(filePath) ? readText(filePath) : null;
  if (text === null) {
    fail(`ERROR: Thiếu file tham chiếu: ${filePath}`);
  }
  return text;
}

function headings(text) {
  const found = [];
  let fence = null;
  const lines = text.split('\n');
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
    if (!fence) {
      const match = /^(#{1,6})\s+(.*\S)\s*$/.exec(line);
      if (match) {
        found.push([index, match[1].length, match[2]]);
      }
    }
  }
  return found;
}

function rstrip(str) {
  return str.replace(/\s+$/, '');
}

function section(text, ...names) {
  const lines = text.split('\n');
  const marks = headings(text);
  const parts = [];
  for (const name of names) {
    const hit = marks.findIndex(([, , title]) => title.startsWith(name));
    if (hit < 0) {
      fail(`ERROR: Không tìm thấy mục "${name}" trong tài liệu tham chiếu`);
    }
    const [start, level] = marks[hit];
    const nextMark = marks.slice(hit + 1).find(([, lv]) => lv <= level);
    const end = nextMark ? nextMark[0] : lines.length;
    parts.push(rstrip(lines.slice(start, end).join('\n')));
  }
  return parts.join('\n\n');
}

function stripSubsection(text, name) {
  const lines = text.split('\n');
  const marks = headings(text);
  const hit = marks.findIndex(([, , title]) => title.startsWith(name));
  if (hit < 0) return text;
  const [start, level] = marks[hit];
  const nextMark = marks.slice(hit + 1).find(([, lv]) => lv <= level);
  const end = nextMark ? nextMark[0] : lines.length;
  return rstrip([...lines.slice(0, start), ...lines.slice(end)].join('\n'));
}

function templateBlock(text, tag, source = 'tài liệu tham chiếu') {
  const lines = text.replace(/^\ufeff/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const hits = [];
  let index = 0;
  while (index < lines.length) {
    const opened = FENCE_OPEN_RE.exec(lines[index]);
    if (!opened || (opened[1][0] === '`' && opened[2].includes('`'))) {
      index += 1;
      continue;
    }
    const marker = opened[1];
    const found = FENCE_TAG_RE.exec(opened[2]);
    const closeRe = new RegExp(`^[ ]{0,3}${escapeRegExp(marker[0])}{${marker.length},}[ \\t]*$`);
    let end = lines.length;
    for (let row = index + 1; row < lines.length; row += 1) {
      if (closeRe.test(lines[row])) {
        end = row;
        break;
      }
    }
    if (found && found[1] === tag) {
      hits.push(lines.slice(index + 1, end).join('\n'));
    }
    index = end + 1;
  }
  if (hits.length !== 1) {
    const reason = !hits.length ? `không tìm thấy mẫu "${tag}"` : `mẫu "${tag}" xuất hiện ${hits.length} lần`;
    fail(`ERROR: Trong ${source} ${reason}`);
  }
  return hits[0];
}

function templates(name, ...tags) {
  const text = readReference(name);
  const blocks = ['Giữ nguyên tên tiểu mục và tên trường trong mẫu, không đổi tên: script viết chính văn và các skill khác đọc theo đúng tên.'];
  for (const tag of tags) {
    const body = templateBlock(text, tag, name);
    blocks.push(`### ${TEMPLATE_TARGETS[tag] || tag}\n\n\`\`\`markdown\n${body.trim()}\n\`\`\``);
  }
  return blocks.join('\n\n');
}

function conditionalReads(task) {
  const lines = [
    'Các tài liệu sau nằm ngoài gói, chỉ đọc khi đủ điều kiện; không đủ thì không đọc. Tài liệu nào quy trình có nhắc nhưng không liệt kê ở đây thì không cần tìm; nếu thiếu dữ liệu truyện mẫu thì dừng lại và báo rõ thiếu file nào:',
  ];
  for (const [name, part, when] of CONDITIONAL[task]) {
    const text = readReference(name);
    if (part) {
      section(text, part);
    }
    lines.push(
      `- ${when}: đọc \`agent-references/${name}\` ${part ? `mục "${part}"` : 'toàn bộ'}`
    );
  }
  return lines.join('\n');
}

function render(sections, chosen, span, preamble) {
  const out = preamble && preamble.length ? [rstrip(stripRetired(preamble, false).join('\n'))] : [];
  for (const sec of sections) {
    if (!chosen.has(sec)) continue;
    const body =
      /đường cong cảm xúc|lịch chương|xếp lịch/i.test(sec.title)
        ? sliceArc(sec, span)
        : sec.lines;
    out.push(rstrip(stripRetired(body, false).join('\n')));
  }
  return `${out.join('\n\n')}\n`;
}

function compress(numbers) {
  const spans = [];
  let start = numbers[0];
  for (let i = 0; i < numbers.length; i += 1) {
    const prev = numbers[i];
    const cur = i + 1 < numbers.length ? numbers[i + 1] : null;
    if (cur !== prev + 1) {
      spans.push(start !== prev ? `${start}-${prev}` : `${start}`);
      start = cur;
    }
  }
  return spans.join(', ');
}

function volumeOrderKey(fileName) {
  const m = /dan-y-tap-(\d+)/i.exec(fileName);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

function listVolumeFiles(project) {
  const dir = path.join(project, 'dan-y');
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return entries
    .filter((name) => /^dan-y-tap-.*\.md$/i.test(name))
    .sort((a, b) => volumeOrderKey(a) - volumeOrderKey(b) || a.localeCompare(b, 'vi'))
    .map((name) => path.join(dir, name));
}

function buildTrackingContinuityDigest(project, task, volume) {
  if (!project || (task !== 'volume' && task !== 'outline')) return null;
  const statePath = path.join(project, 'theo-doi', '_tracking-state.json');
  const ctxPath = path.join(project, 'theo-doi', 'ngu-canh.md');
  let state = null;
  if (isFile(statePath)) {
    try {
      const parsed = JSON.parse(readText(statePath) || '');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state = parsed;
    } catch {
      state = null;
    }
  }
  const lastChapter = state && Number.isInteger(state.last_committed_chapter) ? state.last_committed_chapter : 0;
  if (lastChapter <= 0) {
    if (task === 'volume' && volume && volume >= 2 && isFile(ctxPath)) {
      const rawCtx = readText(ctxPath);
      if (rawCtx && rawCtx.trim()) {
        return {
          label: 'Bàn giao liên mạch xuyên tập (theo-doi/ngu-canh.md)',
          text: trimCap(rawCtx.trim(), 1200),
        };
      }
    }
    return null;
  }

  const lines = [];
  const ctx = state.context && typeof state.context === 'object' ? state.context : {};
  const pos = ctx.position && typeof ctx.position === 'object' ? ctx.position : {};
  const posBits = [
    `Đã commit đến Chương ${lastChapter}`,
    pos.volume ? `Tập hiện tại: ${pos.volume}${pos.volume_start_chapter ? ` (từ Chương ${pos.volume_start_chapter})` : ''}` : '',
    pos.story_time ? `Thời điểm truyện: ${pos.story_time}` : '',
    pos.scene ? `Bối cảnh dừng bút: ${pos.scene}` : '',
  ].filter(Boolean);
  lines.push(`### Tiến độ viết hiện tại và vị trí dừng bút\n- ${posBits.join(' | ')}`);

  const foreshadowObj = state.foreshadow && typeof state.foreshadow === 'object' ? state.foreshadow : {};
  const openForeshadow = [];
  const resolvedIds = [];
  for (const [id, item] of Object.entries(foreshadowObj)) {
    if (!item || typeof item !== 'object') continue;
    if (item.status === 'Đã gài') {
      const target = item.planned_resolution_chapter ? `dự kiến thu hồi Chương ${item.planned_resolution_chapter}` : 'chưa chốt';
      openForeshadow.push(
        `- ${id} (gài Chương ${item.planted_chapter || '?'} | ${target} | ${item.importance || 'Trung'}): ${trimCap(item.summary || '', 90)}`
      );
    } else if (item.status === 'Đã thu hồi') {
      resolvedIds.push(id);
    }
  }
  if (openForeshadow.length || resolvedIds.length) {
    const fLines = [...openForeshadow.slice(0, 8)];
    if (resolvedIds.length) {
      fLines.push(`- Phục bút đã thu hồi (tuyệt đối không gài lại): ${resolvedIds.join(', ')}`);
    }
    lines.push(`### Danh sách kế thừa phục bút\n${fLines.join('\n')}`);
  }

  const charsObj = state.characters && typeof state.characters === 'object' ? state.characters : {};
  const activeSet = new Set(Array.isArray(ctx.active_character_names) ? ctx.active_character_names : []);
  const charNames = [
    ...[...activeSet].filter((n) => Object.prototype.hasOwnProperty.call(charsObj, n)),
    ...Object.keys(charsObj).filter((n) => !activeSet.has(n)),
  ].slice(0, 6);
  const charLines = [];
  for (const name of charNames) {
    const snap = charsObj[name];
    if (!snap || typeof snap !== 'object') continue;
    const tag = activeSet.has(name) ? '' : ' (tạm rời tuyến)';
    const bits = [
      snap.identity ? trimCap(snap.identity, 36) : '',
      snap.location ? `tại ${trimCap(snap.location, 24)}` : '',
      snap.state ? trimCap(snap.state, 60) : '',
    ].filter(Boolean);
    if (bits.length) charLines.push(`- ${name}${tag}: ${bits.join(' | ')}`);
  }
  if (charLines.length) {
    lines.push(`### Ảnh chụp trạng thái nhân vật cốt lõi mới nhất\n${charLines.join('\n')}`);
  }

  const constraints = Array.isArray(ctx.long_term_constraints) ? ctx.long_term_constraints.slice(0, 5) : [];
  const risks = Array.isArray(ctx.continuity_risks) ? ctx.continuity_risks.slice(0, 4) : [];
  if (constraints.length || risks.length) {
    const cLines = [
      ...constraints.map((c) => `- [Ràng buộc] ${trimCap(c, 100)}`),
      ...risks.map((r) => `- [Rủi ro] ${trimCap(r, 100)}`),
    ];
    lines.push(`### Ràng buộc dài hạn và rủi ro liền mạch\n${cLines.join('\n')}`);
  }

  if (task === 'volume' && volume && volume >= 2) {
    lines.push(
      `### Kiểm tra bắt buộc khi chuyển tập / đổi bản đồ (Tập ${volume})\n` +
        `- ① Rà soát toàn bộ phục bút chưa thu hồi ở trên: ghi rõ cái nào chuyển sang Tập ${volume} thu hồi, cái nào lùi sang tập sau; phục bút đã thu hồi tuyệt đối không gài lại.\n` +
        `- ② Đổi bản đồ bắt buộc mang theo ít nhất 1 món nợ cũ, quan hệ người quen cũ hoặc manh mối chưa khép của tập trước; mã phân đoạn tập mới đánh từ \`L${volume}-01\`, số chương đầu nối tiếp chương cuối tập trước (hiện đã viết đến Chương ${lastChapter}).\n` +
        `- ③ Khi commit theo dõi cho chương đầu Tập ${volume}, phải cập nhật đồng bộ \`context.position.volume\` và \`volume_start_chapter\`.`
    );
  }

  return {
    label:
      task === 'volume' && volume && volume >= 2
        ? `Bàn giao liên mạch xuyên tập (đã viết đến Chương ${lastChapter} · chuyển sang Tập ${volume})`
        : `Tiến độ viết tiếp và bàn giao phục bút (đã viết đến Chương ${lastChapter})`,
    text: trimCap(lines.join('\n\n'), 1500),
  };
}

function unitClosures(project, first, last) {
  const found = [];
  const covered = new Set();
  const undeclared = [];
  for (const volumePath of listVolumeFiles(project)) {
    const volumeName = path.basename(volumePath);
    const { lines, sections } = parseVolume(fs.readFileSync(volumePath, 'utf8').replace(/^\ufeff/, ''));
    for (const s of sections) {
      if (s.scope === null && s.unit && /phân đoạn/i.test(s.title)) {
        undeclared.push(`${volumeName} "${s.title.trim()}"`);
      }
    }
    if (sections.some((s) => s.scope && (s.kind === null || (s.kind !== 'Cấp tập' && s.unit === null)))) {
      fail(`ERROR: Chú thích tiêu đề (hoặc dòng phạm vi cũ) trong ${volumeName} chưa đúng; hãy chạy outline_view.js --check để sửa trước`);
    }
    const active = sections.filter((s) => s.status !== 'Đã bỏ');
    const shared = active.filter((s) => s.kind === 'Cấp tập' || s.scope === null);
    const units = [...new Set(active.filter((s) => s.unit && s.kind === 'Cấp phân đoạn').map((s) => s.unit))].sort();
    let given = false;
    for (const unit of units) {
      const span = unitChapterRange(active, unit);
      if (!(span && span[0] <= last && span[1] >= first)) continue;
      for (let ch = span[0]; ch <= span[1]; ch += 1) covered.add(ch);
      const live = active.filter((s) => s.unit === unit && s.kind === 'Cấp phân đoạn');
      let text;
      if (given) {
        text = `(Phần quy định toàn tập giống phân đoạn trên, không lặp lại.)\n\n${render(sections, new Set(live), span, null)}`;
      } else {
        text = render(
          sections,
          new Set([...shared, ...live]),
          span,
          sections.length ? lines.slice(0, sections[0].start) : null
        );
      }
      given = true;
      found.push([
        `${volumeName} · Phân đoạn ${unit} (Chương ${span[0]}-${span[1]}; ghi chú lập dàn ý lưu tại .story/ghi-chu-dan-y/${unit}.md)`,
        text,
      ]);
    }
  }
  const missing = [];
  for (let n = first; n <= last; n += 1) {
    if (!covered.has(n)) missing.push(n);
  }
  if (missing.length) {
    const hint = undeclared.length
      ? `; các phân đoạn sau thiếu chú thích mã phân đoạn ở cuối tiêu đề (vd <!-- L1-01 -->): ${undeclared.join(', ')}`
      : ' (cuối tiêu đề mỗi phân đoạn gắn mã, vd "### Phân đoạn 1: Sóng gió từ hôn <!-- L1-01 -->", trong thẻ ghi "Phạm vi chương: Chương A-B")';
    const where = !found.length ? 'không tìm thấy phân đoạn bao phủ' : 'chỉ bao phủ một phần, còn thiếu';
    fail(
      `ERROR: Trong dàn ý tập ${where} Chương ${compress(missing)}${hint}; hãy bổ sung dàn ý tập trước` +
        ' (`outline_view.js --check --strict` để liệt kê toàn bộ lỗi)'
    );
  }
  return found;
}

function buildBenchmarkPlanningDigest(project, task, chapters, unitTexts = []) {
  if (!project) return null;
  if (benchmarkRegistry(project) === 'none') return null;
  const primary = findPrimaryBenchmarkDir(project);
  if (!primary) return null;
  const secondaries = findSecondaryBenchmarkDirs(project, 2);
  const crossInfo = isPrimaryBenchmarkCrossGenre(project, primary);
  const blocks = [];
  const pinnedTailBlocks = [];
  const fullReportText = readBenchmarkStructure(path.join(primary.dir, 'bao-cao-phan-tich.md')) || '';
  const previewReportText = readBenchmarkStructure(path.join(primary.dir, 'xem-nhanh.md')) || '';
  const reportText = fullReportText || previewReportText;
  const reportSourceLabel = fullReportText ? 'bao-cao-phan-tich.md' : 'xem-nhanh.md';
  const avoidLines = cleanBulletLines(extractMarkdownSection(reportText, /^Không nên bắt chước/i), 3).map(cleanOne).filter(Boolean);

  if (task === 'world') {
    const l1 = extractL1Skeleton(primary.dir);
    const l2 = extractL2Opening(primary.dir, [1, 3], l1);
    const l4 = extractL4Assets(primary.dir);
    const storylineText = readBenchmarkStructure(path.join(primary.dir, 'cot-truyen', 'tuyen-truyen.md')) || '';
    const frameworkSec =
      extractMarkdownSection(storylineText, /^(?:Khung truyện|Khung vĩ mô|Tổng khung)/i) || storylineText;
    const frameworkLines = formatTableCompact(frameworkSec, 6, 150);
    if (frameworkLines.length || l1.storylines.length || l1.overview.volumes.length) {
      const ovBits = [
        l1.overview.total_chapters || l1.overview.total_words
          ? `- Tham chiếu quy mô (khai-quat.md): ${[l1.overview.total_chapters && `Tổng số chương ${l1.overview.total_chapters}`, l1.overview.total_words && `Tổng số từ ${l1.overview.total_words}`].filter(Boolean).join(' | ')}`
          : '',
        ...l1.overview.volumes.slice(0, 3),
        ...frameworkLines,
        ...l1.storylines.slice(0, 3),
      ].filter(Boolean);
      blocks.push(`### Khung tuyến chính và điểm bán lõi (cot-truyen/tuyen-truyen.md)\n${ovBits.join('\n')}`);
    }
    if (l1.stage_skeleton.length) {
      blocks.push(
        `### Cách đẩy tiến qua từng giai đoạn toàn truyện\n${l1.stage_skeleton
          .slice(0, 4)
          .map((s) => s.line)
          .join('\n')}`
      );
    }
    const l2Bits = [
      l2.hook_model ? `- Nhịp cảm xúc mở đầu: ${trimCap(l2.hook_model, 130)}` : '',
      l2.classic_80 ? `- Giữ phần kinh điển (80%): ${trimCap(l2.classic_80, 120)}` : '',
      l2.innovation_20 ? `- Điểm đổi mới (20%): ${trimCap(l2.innovation_20, 120)}` : '',
      l2.novice_arc ? `- Đẩy tiến 20–30 nghìn từ đầu: ${trimCap(l2.novice_arc.line.replace(/^-\s*/, ''), 120)}` : '',
    ].filter(Boolean);
    if (l2Bits.length) {
      blocks.push(`### Nhịp cảm xúc mở đầu và công thức 80% cũ / 20% mới\n${l2Bits.join('\n')}`);
    }
    const coreFindings = cleanBulletLines(
      extractMarkdownSection(reportText, /^(?:Phát hiện lõi|Điểm tham khảo sớm)/i),
      3
    )
      .map(cleanOne)
      .filter(Boolean);
    const readerWant = cleanBulletLines(
      extractMarkdownSection(reportText, /^(?:Độc giả đang chờ gì|Đánh giá mở đầu)/i),
      2
    )
      .map(cleanOne)
      .filter(Boolean);
    if (coreFindings.length || readerWant.length) {
      const lines = [
        ...readerWant.map((x) => `- ${fullReportText ? 'Độc giả theo dõi' : 'Đánh giá mở đầu'}: ${trimCap(x, 120)}`),
        ...coreFindings.map((x) => `- ${fullReportText ? 'Phát hiện lõi' : 'Tham khảo sớm'}: ${trimCap(x, 110)}`),
      ];
      blocks.push(`### Điểm giữ chân độc giả và phát hiện lõi (${reportSourceLabel})\n${lines.join('\n')}`);
    }
    if (l4.character_archetypes.length) {
      blocks.push(
        `### Tham chiếu độ tương phản và vai trò nhân vật (nhan-vat/*.md; chỉ học cách xây dựng, cấm chép tên/thân phận)\n${l4.character_archetypes
          .slice(0, 4)
          .map((a) => `- [${a.role_pos}] ${a.summary}`)
          .join('\n')}`
      );
    }
    if (l4.relations.length) {
      blocks.push(
        `### Tham chiếu quan hệ sáng-tối và tương phản nhân vật (nhan-vat/quan-he-nhan-vat.md)\n${l4.relations
          .slice(0, 4)
          .map((line) => trimCap(line, 110))
          .join('\n')}`
      );
    }
    if (l4.golden_finger.length) {
      blocks.push(`### Tham chiếu cơ chế bàn tay vàng (chỉ học nhịp phản hồi và trần phát triển, đổi hẳn thiết lập)\n${l4.golden_finger.join('\n')}`);
    }
    if (l4.world_systems.length) {
      blocks.push(`### Tham chiếu hệ thống sức mạnh và phân tầng thế giới (đổi hẳn thiết lập và tên thế lực)\n${l4.world_systems.join('\n')}`);
    }
    if (avoidLines.length) {
      pinnedTailBlocks.push(`### Không nên bắt chước\n- ${trimCap(avoidLines.join('; '), 200)}`);
    }
    if (secondaries.length) {
      pinnedTailBlocks.push(
        `### Hướng tham khảo truyện mẫu phụ (không đọc văn phong truyện mẫu phụ)\n${secondaries
          .map((s) => `- "${s.name}" (${s.strength}): ${s.usage || 'Tham khảo cấu trúc đơn điểm'}`)
          .join('\n')}`
      );
    }
    if (blocks.length || avoidLines.length || secondaries.length) {
      pinnedTailBlocks.push(
        '### Yêu cầu kế thừa và đổi mới\n- Giữ 80% điểm đã kinh điển hợp thị hiếu cùng thể loại, chỉ đổi 20% mới ở điểm mở màn, thân phận nhân vật hoặc lối chơi bàn tay vàng; hồ sơ nhân vật, tên riêng và tình tiết phải viết mới hoàn toàn.'
      );
    }
  } else if (task === 'volume') {
    const l1 = extractL1Skeleton(primary.dir);
    if (l1.stage_skeleton.length) {
      blocks.push(
        `### Cách đẩy tiến từng giai đoạn toàn truyện (cot-truyen/tuyen-truyen.md)\n${l1.stage_skeleton
          .slice(0, 5)
          .map((s) => s.line)
          .join('\n')}`
      );
    }
    if (l1.storylines.length) {
      blocks.push(`### Tham chiếu cấu trúc đa tuyến đan xen (cot-truyen/tuyen-truyen.md)\n${l1.storylines.slice(0, 4).join('\n')}`);
    }
    const rhythmText = readBenchmarkStructure(path.join(primary.dir, 'cot-truyen', 'nhip-do.md')) || '';
    const overview = cleanBulletLines(extractMarkdownSection(rhythmText, /^Tổng quan nhịp cảm xúc toàn truyện/i), 4).map(cleanOne).filter(Boolean);
    const loops = cleanBulletLines(extractMarkdownSection(rhythmText, /^Đơn vị vòng lặp/i), 4).map(cleanOne).filter(Boolean);
    const burst = cleanBulletLines(extractMarkdownSection(rhythmText, /^Tổng kết nhịp bùng nổ/i), 2).map(cleanOne).filter(Boolean);
    if (overview.length || loops.length || burst.length) {
      const lines = [...overview, ...loops, ...burst].map((x) => `- ${trimCap(x, 120)}`);
      blocks.push(`### Tổng nhịp và chu kỳ vòng lặp (cot-truyen/nhip-do.md)\n${lines.join('\n')}`);
    }
    if (l1.foreshadow_map.length) {
      blocks.push(`### Tham chiếu bố trí phục bút xuyên chương (cot-truyen/nhip-do.md)\n${l1.foreshadow_map.slice(0, 5).join('\n')}`);
    }
    const { chains, units } = parseBenchmarkPlotCatalog(primary.dir);
    if (chains.length) {
      const chainLines = chains.slice(0, 5).map((c) => {
        const strong = /mạnh|không tách rời|bắt buộc liền/i.test(c.strength) ? '[Không tách rời]' : `[${c.strength || 'Dùng lẻ được'}]`;
        const detailBits = [
          c.escalation ? `Leo thang: ${trimCap(c.escalation, 90)}` : '',
          c.handoff ? `Bàn giao kỳ vọng: ${trimCap(c.handoff, 90)}` : '',
        ].filter(Boolean);
        return `- ${c.id} ${c.name} ${strong}: ${c.members}${detailBits.length ? ` (${detailBits.join(' | ')})` : ''}`;
      });
      blocks.push(`### Danh sách chuỗi tình tiết liên hoàn (cot-truyen/README.md)\n${chainLines.join('\n')}`);
    }
    if (units.length) {
      const unitLines = units.slice(0, 8).map((u) => {
        const meta = [u.type, u.tags, u.span, u.chain ? `Chuỗi: ${u.chain}` : '', u.impact ? `Đổi cục diện: ${u.impact}` : '']
          .filter(Boolean)
          .join(' | ');
        return `- ${u.file.replace(/\.md$/, '')} (${trimCap(meta, 95)})`;
      });
      blocks.push(`### Tổng quan các phân đoạn tình tiết (cot-truyen/README.md)\n${unitLines.join('\n')}`);
    }
    const emText = readBenchmarkStructure(path.join(primary.dir, 'cot-truyen', 'mo-dun-cam-xuc.md')) || '';
    const emHeaders = [...emText.matchAll(/^###\s+(EM-\d+[^\n]*)$/gm)].map((m) => m[1].trim()).slice(0, 6);
    const engineRows = formatTableCompact(extractMarkdownSection(emText, /^Nhu cầu độc giả/i), 3, 110);
    if (engineRows.length || emHeaders.length) {
      const lines = [...engineRows];
      if (emHeaders.length) lines.push(`- Thẻ mô-đun tái sử dụng: ${emHeaders.join('; ')}`);
      blocks.push(`### Chỉ mục nhu cầu độc giả và mô-đun cảm xúc (cot-truyen/mo-dun-cam-xuc.md)\n${lines.join('\n')}`);
    }
    if (secondaries.length) {
      pinnedTailBlocks.push(
        `### Hướng tham khảo truyện mẫu phụ (không đọc văn phong truyện mẫu phụ)\n${secondaries
          .map((s) => `- "${s.name}" (${s.strength}): ${s.usage || 'Tham khảo cấu trúc cục bộ'}`)
          .join('\n')}`
      );
    }
    if (avoidLines.length) {
      pinnedTailBlocks.push(`### Không nên bắt chước\n- ${trimCap(avoidLines.join('; '), 200)}`);
    }
    if (blocks.length || avoidLines.length || secondaries.length) {
      pinnedTailBlocks.push(
        '### Sắp xếp chuỗi tình tiết và kiểm tra trước khi viết lại\n' +
          '- ① Chuỗi đánh dấu [Không tách rời] cần xếp trọn theo thứ tự để không đứt nhân quả;\n' +
          '- ② Đối chiếu biến đổi cục diện sau phân đoạn với dung lượng tập này (tránh đốt sớm kẻ thù cuối, chân tướng hay trần năng lực);\n' +
          '- ③ Rà lại nhân sự và điều kiện bối cảnh có xung đột với truyện này không, thay hẳn chất liệu, đối thủ và đạo cụ trước khi xếp vào tập.'
      );
    }
  } else {
    const first = chapters ? chapters[0] : 1;
    const last = chapters ? chapters[1] : first;
    const l1 = extractL1Skeleton(primary.dir);
    if (first <= 10) {
      const l2 = extractL2Opening(primary.dir, [first, last], l1);
      const goldenLines = [];
      if (l2.hook_model) goldenLines.push(`- Nhịp cảm xúc mở đầu: ${trimCap(l2.hook_model, 120)}`);
      if (l2.classic_80 || l2.innovation_20) {
        goldenLines.push(
          `- 80% kinh điển / 20% đổi mới: ${[l2.classic_80 && `80%: ${trimCap(l2.classic_80, 75)}`, l2.innovation_20 && `20%: ${trimCap(l2.innovation_20, 75)}`].filter(Boolean).join(' | ')}`
        );
      }
      if (l2.novice_arc) {
        goldenLines.push(`- Đẩy tiến 20–30 nghìn từ đầu: ${trimCap(l2.novice_arc.line.replace(/^-\s*/, ''), 120)}`);
      }
      for (const g of l2.golden_chapters) {
        goldenLines.push(`Tham chiếu Chương ${g.chapter}:\n${g.text}`);
      }
      if (goldenLines.length) {
        blocks.push(
          `### Phân tích sâu 3 chương vàng của truyện mẫu chính (chỉ học cách nhập cuộc và móc câu, cấm chép tình tiết)\n${trimCap(goldenLines.join('\n'), 850)}`
        );
      }
    }
    const queryHint = unitTexts.join('\n');
    const l3 = recallL3UnitsAndChains(primary.dir, secondaries, project, queryHint, [first, last]);
    if (l3.picked.length) {
      const unitBlocks = [];
      const surfacedChains = new Set();
      for (const entry of l3.picked) {
        const u = entry.unit;
        const detail = entry.detail;
        const srcPrefix = entry.source !== 'Truyện mẫu chính' ? `[${entry.source}] ` : '';
        unitBlocks.push(
          `- ${srcPrefix}Phân đoạn "${u.name}" (${[u.type, u.tags].filter(Boolean).join(' · ')}): ${(detail && detail.compact) || trimCap(u.raw, 150)}`
        );
        if (detail && detail.plot_points && detail.plot_points.length) {
          unitBlocks.push(`  ↳ Các nút tình tiết then chốt: ${trimCap(detail.plot_points.join(' → '), 200)}`);
        }
        if (entry.chain && !surfacedChains.has(entry.chain.id)) {
          const isStrong = /mạnh|không tách rời|bắt buộc liền/i.test(entry.chain.strength);
          if (isStrong || entry.chain.handoff) {
            surfacedChains.add(entry.chain.id);
            const tag = isStrong ? '[Không tách rời]' : `[${entry.chain.strength || 'Dùng lẻ được'}]`;
            const detailBits = [
              entry.chain.escalation ? trimCap(entry.chain.escalation, 90) : '',
              entry.chain.handoff ? `Bàn giao kỳ vọng: ${trimCap(entry.chain.handoff, 90)}` : '',
            ].filter(Boolean);
            unitBlocks.push(
              `  ↳ Thuộc chuỗi ${tag} ${entry.chain.id} "${entry.chain.name}": thứ tự ${entry.chain.members}${detailBits.length ? ` (${detailBits.join(' | ')})` : ''}`
            );
            for (const sib of entry.siblings || []) {
              unitBlocks.push(
                `    · Phân đoạn kế liền kề "${sib.name}" (${sib.span || 'cùng chuỗi'}): ${trimCap(sib.summary, 65)}${sib.impact ? ` | Đổi cục diện: ${trimCap(sib.impact, 45)}` : ''}`
              );
            }
          }
        }
      }
      if (unitBlocks.length) {
        blocks.push(`### Phân đoạn tình tiết truyện mẫu có thể mượn cấu trúc cho lô này\n${unitBlocks.join('\n')}`);
      }
      if (l3.evaluations.length) {
        const evalLines = l3.evaluations.map(
          (ev) =>
            `- **${ev.unit}**: ① ${ev.impact_check}; ② ${ev.role_check}; ③ ${ev.scene_check}; ④ ${ev.chain_policy}`
        );
        blocks.push(`### Đối chiếu 3 điểm trước khi mượn (cốt truyện, nhân vật, bối cảnh)\n${evalLines.join('\n')}`);
      }
    }
    const plotRecall = extractBenchmarkPlotRecall(primary.dir, first, queryHint, { includeSceneProgression: false });
    if (plotRecall) {
      blocks.push(`### Mô-đun cảm xúc và nhịp độ khớp với lô này\n${plotRecall.text}`);
    }
    const sceneProgRows = extractBenchmarkSceneProgression(primary.dir, { outlineHint: queryHint, maxItems: 2 });
    if (sceneProgRows.length) {
      const spLines = sceneProgRows.map((s) => `- ${s.scene}: ${trimCap(s.summary, 220)}`);
      blocks.push(`### Tham chiếu cách mở thông tin ở cảnh đinh (chỉ học nhịp lật bài từng bước, cấm chép tình tiết)\n${spLines.join('\n')}`);
    }
    if (!crossInfo.cross) {
      const styleRaw = readText(path.join(primary.dir, 'van-phong.md')) || '';
      const styleMetrics = extractBenchmarkStyleMetrics(styleRaw);
      const emotionAlt = extractBenchmarkEmotionAlternation(styleRaw);
      if (emotionAlt && emotionAlt.cross) {
        blocks.push(`### Tham chiếu nhịp cảm xúc xuyên chương của truyện mẫu chính\n- ${emotionAlt.cross}`);
      }
      if (styleMetrics && styleMetrics.titleBaseline) {
        pinnedTailBlocks.push(
          `### Chuẩn đặt tên chương từ truyện mẫu chính\n- ${styleMetrics.titleBaseline} (đặt tên chương ngắn gọn sắc nét, ưu tiên bám xung đột hoặc câu nói sống động, tránh viết tiêu đề tóm tắt dài lê thê)`
        );
      }
    }
    const secHints = extractSecondaryBenchmarkHints(project, first, queryHint);
    if (secHints) {
      pinnedTailBlocks.push(`### Tham chiếu cấu trúc đơn điểm từ truyện mẫu phụ\n${secHints}`);
    }
    if (avoidLines.length) {
      pinnedTailBlocks.push(`### Không nên bắt chước\n- ${trimCap(avoidLines.join('; '), 180)}`);
    }
    if (blocks.length || avoidLines.length || secondaries.length || secHints) {
      pinnedTailBlocks.push(
        '### Rà xung đột trước khi viết lại\n- Trước khi mượn mô-típ trên hãy rà: ① diễn xong có làm cục diện mở toang quá sớm không; ② nhân vật và phe phái có cãi nhau với thiết lập truyện này không; ③ bối cảnh và đạo cụ đã thay mới hoàn toàn chưa, cấm chép tên riêng và thứ tự sự kiện gốc.'
      );
    }
  }

  if (!blocks.length && !pinnedTailBlocks.length) return null;
  if (crossInfo.cross) {
    pinnedTailBlocks.unshift(
      `### Nhắc nhở cách ly văn phong khác thể loại\n- Truyện mẫu chính "${primary.name}" (${crossInfo.reason}): chỉ mượn cấu trúc, nhịp độ và khung bẻ lái; tuyệt đối không mượn văn phong, đoạn mẫu hay tên riêng thế giới quan; văn phong chính văn dùng gói thể loại của truyện này.`
    );
  }
  const tailText = pinnedTailBlocks.join('\n\n');
  const maxTotal = 3400;
  const primaryBudget = tailText ? Math.max(1200, maxTotal - tailText.length - 2) : maxTotal;
  const primaryText = blocks.length ? trimCap(blocks.join('\n\n'), primaryBudget) : '';
  const combined = [primaryText, tailText].filter(Boolean).join('\n\n');
  return {
    name: primary.name,
    text: combined,
  };
}

function build(task, volume, chapters, project = null, rulesOnly = false) {
  const outside = 'Kỹ thuật viết chỉ đọc trong gói này, cộng thêm các mục đủ điều kiện ở phần "Đọc có điều kiện" cuối gói.';
  const matchedCards = selectedGenreCards(project);
  const matchedPack = matchedCards[0]?.[0];
  const secondaryPack = matchedCards[1]?.[0];
  let head;
  let parts;
  if (task === 'world') {
    head =
      '# Gói nhiệm vụ: Đề xuất thiết lập cốt lõi\n\n' +
      'Theo "Phương pháp lập thiết lập cốt lõi" và mẫu dưới đây, hãy viết thiết lập cốt lõi ra file: `thiet-lap/dinh-vi-the-loai.md` (bổ sung trên phần đã có khi định hướng, để phần "Khung thể loại" cho lúc lập dàn ý tập, không xóa nội dung tác giả đã chốt), ' +
      '`thiet-lap/tom-tat-truyen.md`, `thiet-lap/quan-he.md`, thẻ nhân vật chính và nhân vật then chốt ở `thiet-lap/nhan-vat/{ten}.md`, các file thế giới quan ảnh hưởng toàn truyện ở `thiet-lap/the-gioi/{chu-de}.md`. ' +
      'Những điều tác giả chốt đều nằm trong `thiet-lap/dinh-vi-the-loai.md`, hãy đọc trước; thang giá cả, thu nhập, bậc sức mạnh là loại chi tiết cần hỏi tác giả trước nên chỉ đưa 1–2 phương án. ' +
      `Chưa xuất dàn ý tập, chưa viết chính văn. ${outside} Giao xong chỉ trả lời: đã viết file nào, một câu nhân vật chính và xung đột lõi, việc cần tác giả chốt (không có ghi "Không").`;
    const opening = readReference('flow-opening-plan.md');
    parts = [
      ['flow-opening-plan.md (Phương pháp lập thiết lập cốt lõi)', section(opening, 'Phương pháp lập thiết lập cốt lõi')],
      [
        'flow-opening-plan.md (Mẫu thiết lập và thẻ nhân vật)',
        templates('flow-opening-plan.md', 'dinh-vi-the-loai', 'tom-tat-truyen', 'quan-he', 'the-nhan-vat-chinh', 'the-nhan-vat-phu'),
      ],
    ];
  } else if (task === 'volume') {
    const label = volume ? `Tập ${volume}` : 'tập này';
    head =
      `# Gói nhiệm vụ: Xuất dàn ý ${label}\n\n` +
      `Chỉ giao bảng chia tập trong \`dan-y/dan-y.md\` (đã có thì bổ sung dòng tập này), \`dan-y/dan-y-tap-${volume || 'X'}.md\`, ` +
      'và bổ sung mục "Bước ngoặt then chốt" trong phần `## Khung thể loại` của `thiet-lap/dinh-vi-the-loai.md` (giữ nguyên các tiểu mục khác); ' +
      'chưa xuất dàn ý chi tiết chương, chưa viết chính văn, chưa tạo `theo-doi/`. Định hướng, thiết lập và quyết định tác giả đọc trong `thiet-lap/`. ' +
      `${outside} Giao xong chỉ trả lời: đã viết file nào, kết luận 4 câu hỏi xếp dàn ý tập, việc cần tác giả chốt (không có ghi "Không").`;
    const opening = readReference('flow-opening-plan.md');
    parts = [
      ['flow-opening-plan.md (Phương pháp xếp dàn ý tập)', section(opening, 'Phương pháp xếp dàn ý tập')],
      ['flow-opening-plan.md (Mẫu dàn ý tổng và dàn ý tập)', templates('flow-opening-plan.md', 'dan-y', 'dan-y-tap')],
    ];
  } else {
    const [first, last] = chapters;
    head =
      `# Gói nhiệm vụ: Xuất dàn ý chi tiết Chương ${first}-${last}\n\n` +
      `Chỉ giao \`dan-y/dan-y-chuong-${pad3(first)}.md\` đến \`dan-y-chuong-${pad3(last)}.md\`, ghi chú lập dàn ý (\`.story/ghi-chu-dan-y/{ma-phan-doan}.md\`) và bổ sung hồ sơ thiết lập cần thiết, ` +
      'không viết chính văn, không tạo `theo-doi/`. Các phân đoạn liên quan trong dàn ý tập đã được cắt sẵn ở cuối gói nên không đọc toàn bộ file dàn ý tập; thiết lập thì đọc đúng điểm cần trong `thiet-lap/`; ' +
      `${outside} Giao xong chỉ trả lời: đã viết file nào, một câu sự kiện lõi mỗi chương, việc cần tác giả chốt (không có ghi "Không").`;
    const outlineDoc = readReference('flow-outline.md');
    let methodBlock = section(outlineDoc, 'Phương pháp lên dàn ý chi tiết');
    let methodLabel = 'flow-outline.md (Phương pháp lên dàn ý chi tiết · kèm 3 chương vàng)';
    if (first > 3) {
      methodBlock = stripSubsection(methodBlock, 'Quy hoạch ba chương vàng');
      methodLabel = 'flow-outline.md (Phương pháp lên dàn ý chi tiết)';
    }
    parts = [
      [methodLabel, methodBlock],
      ['flow-outline.md (Mẫu dàn ý chi tiết chương và ghi chú lập dàn ý)', section(outlineDoc, 'Mẫu dàn ý chi tiết chương và ghi chú lập dàn ý dễ đọc')],
      ['flow-opening-plan.md (Mẫu thẻ nhân vật chính và nhân vật phụ)', templates('flow-opening-plan.md', 'the-nhan-vat-chinh', 'the-nhan-vat-phu')],
    ];
    const unitTexts = [];
    if (!rulesOnly) {
      for (const [name, text] of unitClosures(project, first, last)) {
        parts.push([`Đoạn cắt dàn ý tập: ${name}`, text]);
        unitTexts.push(text);
      }
    }
    if (!rulesOnly) {
      const continuity = buildTrackingContinuityDigest(project, 'outline', null);
      if (continuity) {
        parts.push([continuity.label, continuity.text]);
      }
      const benchDigest = buildBenchmarkPlanningDigest(project, 'outline', chapters, unitTexts);
      if (benchDigest) {
        parts.push([`Tham chiếu dàn ý từ truyện mẫu chính "${benchDigest.name}"`, benchDigest.text]);
      }
    }
  }
  if (!rulesOnly && task !== 'outline') {
    if (task === 'volume') {
      const continuity = buildTrackingContinuityDigest(project, 'volume', volume);
      if (continuity) {
        parts.push([continuity.label, continuity.text]);
      }
    }
    const benchDigest = buildBenchmarkPlanningDigest(project, task, chapters, []);
    if (benchDigest) {
      const labelMap = {
        world: 'Tham chiếu khung tuyến chính và quan hệ ngầm',
        volume: 'Tham chiếu nhịp cấp tập và chuỗi tình tiết liên hoàn',
      };
      parts.push([`Truyện mẫu chính "${benchDigest.name}" · ${labelMap[task] || 'Tham chiếu phân tích'}`, benchDigest.text]);
    }
  }
  if (matchedPack) {
    const packText = readText(matchedPack);
    if (packText) {
      const sliced = sliceGenrePack(packText, [1, 2, 3]);
      const baseName = path.basename(matchedPack);
      const label = sliced.sliced
        ? `genre-styles/${baseName} (Mục 1–3: tuyến truyện / cốt truyện / nhân vật)`
        : `genre-styles/${baseName}`;
      parts.push([label, sliced.text]);
    }
  }
  if (secondaryPack) {
    const secText = readText(secondaryPack);
    if (secText) {
      const secBase = path.basename(secondaryPack);
      const secLine = sliceGenrePack(secText, [1], { includeHeader: true });
      if (secLine.sliced && secLine.text) {
        parts.push([
          `Gói thể loại phụ genre-styles/${secBase} (thiết kế tuyến truyện, chỉ tham khảo tuyến phụ, không lấn gói chính)`,
          secLine.text,
        ]);
      }
    }
  }
  if (!matchedPack) head += '\nPhiên chính hãy đọc truyện rồi điền tên gói thể loại chính thức vào mục "Gói thể loại tham chiếu" trong thiet-lap/dinh-vi-the-loai.md, sau đó dựng lại gói nhiệm vụ.';
  parts.push(['SKILL.md (Ba cấp xử lý chi tiết phát sinh)', NEW_ADDITION_TIERS]);
  parts.push(['Đọc có điều kiện (ngoài gói)', conditionalReads(task)]);
  const body = [
    head +
      '\n\nCác lệnh script nhắc trong quy trình (cắt đoạn, `--check`, `check-outline-contract.js`) do phiên chính chạy sau khi bạn bàn giao; bạn không chạy lệnh, các đoạn cắt cần dùng đã nằm sẵn trong gói.',
  ];
  for (const [name, text] of parts) {
    const cleaned = text.trim().replace(/(?:\r?\n)+---[ \t]*$/, '').trimEnd();
    body.push(`\n---\n\n<!-- Tài liệu: ${name} -->\n\n${cleaned}\n`);
  }
  return { text: body.join('\n'), included: parts.map(([name]) => name) };
}

function parseRange(value) {
  const match = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(value || '');
  if (!match) {
    fail('ERROR: --chapters phải viết dạng A-B, ví dụ 1-10');
  }
  const first = Number(match[1]);
  const last = Number(match[2] || match[1]);
  if (first < 1 || last < first) {
    fail('ERROR: Khoảng --chapters không hợp lệ');
  }
  return [first, last];
}

const USAGE =
  'Cách dùng: node build_architect_brief.js --project DIR --task (world|volume|outline) [--volume N] [--chapters A-B] [--rules-only]\n';

function parseCliArgs(argv) {
  const args = { project: null, task: null, volume: null, chapters: null, rulesOnly: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      return { help: true };
    } else if (token === '--project') {
      if (i + 1 >= argv.length) return { error: '--project cần một giá trị' };
      args.project = argv[++i];
    } else if (token.startsWith('--project=')) {
      args.project = token.slice('--project='.length);
    } else if (token === '--task') {
      if (i + 1 >= argv.length) return { error: '--task cần một giá trị' };
      args.task = argv[++i];
    } else if (token.startsWith('--task=')) {
      args.task = token.slice('--task='.length);
    } else if (token === '--volume') {
      if (i + 1 >= argv.length) return { error: '--volume cần một số nguyên' };
      const raw = argv[++i];
      if (!/^-?\d+$/.test(raw)) return { error: `--volume không hợp lệ: ${raw}` };
      args.volume = Number(raw);
    } else if (token.startsWith('--volume=')) {
      const raw = token.slice('--volume='.length);
      if (!/^-?\d+$/.test(raw)) return { error: `--volume không hợp lệ: ${raw}` };
      args.volume = Number(raw);
    } else if (token === '--chapters') {
      if (i + 1 >= argv.length) return { error: '--chapters cần một giá trị' };
      args.chapters = argv[++i];
    } else if (token.startsWith('--chapters=')) {
      args.chapters = token.slice('--chapters='.length);
    } else if (token === '--rules-only') {
      args.rulesOnly = true;
    } else {
      return { error: `Tham số không nhận diện được: ${token}` };
    }
  }
  if (!args.project) return { error: 'Thiếu tham số bắt buộc --project' };
  if (!['world', 'volume', 'outline'].includes(args.task)) {
    return { error: 'Thiếu hoặc sai --task (chấp nhận world|volume|outline)' };
  }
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
  let text;
  let included;
  let chapters = null;
  try {
    if (!isDir(args.project)) {
      fail(`ERROR: Thư mục truyện không tồn tại: ${args.project}`);
    }
    chapters = args.task === 'outline' ? parseRange(args.chapters) : null;
    if (args.task === 'outline' && chapters[1] - chapters[0] >= 10) {
      fail('ERROR: Một lô dàn ý chi tiết tối đa 10 chương, hãy tách làm hai lô');
    }
    ({ text, included } = build(args.task, args.volume, chapters, args.project, args.rulesOnly));
  } catch (err) {
    if (err instanceof BriefError) {
      process.stderr.write(`${err.message}\n`);
      return 2;
    }
    throw err;
  }
  const outDir = path.join(args.project, ...WORK_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  const name =
    args.task === 'world'
      ? 'thiet-lap-cot-loi.md'
      : args.task === 'volume'
        ? args.volume
          ? `dan-y-tap-${args.volume}.md`
          : 'dan-y-tap.md'
        : `dan-y-chuong-${pad3(chapters[0])}-${pad3(chapters[1])}.md`;
  const out = path.join(outDir, name);
  fs.writeFileSync(out, text, 'utf8');
  process.stdout.write(
    `${JSON.stringify({ brief: out, chars: text.replace(/\s/g, '').length, includes: included })}\n`
  );
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { build, templateBlock, parseRange, sliceGenrePack, parseBenchmarkPlotCatalog, main };

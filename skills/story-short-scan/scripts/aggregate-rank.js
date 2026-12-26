#!/usr/bin/env node
/**
 * aggregate-rank.js — Tổng hợp các file bảng xếp hạng Markdown thành một bảng ngắn gọn.
 *
 * Đầu vào: file BXH xuất từ các script thu thập (hoặc tổng hợp tay theo cùng định dạng):
 *   Dòng đầu `# {Nền tảng} · {Tên BXH}`, mỗi mục `### #{Hạng} {Tên sách}` (hoặc `## #`),
 *   dòng sau `*Tác giả · Thể loại · ...*`; tùy chọn nhóm `## {Thể loại/Kênh} — N cuốn`,
 *   `**Tag:** a, b`, `**Số từ: X**`, `**Tổng đề cử: X**`, mục `**Tóm tắt**` hoặc `> Tóm tắt`.
 *
 * Cách dùng:
 *   node aggregate-rank.js <file-hoac-thu-muc>... [--out tong-hop-bxh.md] [--top 3]
 *        [--desc 30] [--sparse 15] [--scale long|short] [--json]
 *   node aggregate-rank.js <file-hoac-thu-muc>... --sample <the-loai/tag/tu-khoa> [--n 5]
 *
 * Tổng hợp theo nền tảng & thể loại: số lượng, tỷ trọng, trung vị độ hot, trung vị số từ,
 * tag phổ biến và đánh giá đủ mẫu hay chưa. Hỗ trợ đọc cả file BXH định dạng tiếng Việt lẫn tiếng Trung gốc.
 */

"use strict";

const fs = require("fs");
const path = require("path");

// Hiển thị ngày theo múi giờ địa phương để khớp tên file.
function localDay(stamp) {
  const text = stamp || "";
  const d = /T\d/.test(text) ? new Date(text) : null;
  if (!d || Number.isNaN(d.getTime())) return text.slice(0, 10);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const OWN_OUTPUT_PREFIXES = ["tong-hop-bxh", "quyet-dinh-de-tai", "ket-luan-quet-ngan"];
const SHORT_PLATFORMS = new Set(["dianzhong", "heiyan", "zhihu-yanyan", "truyen-ngan", "truyen-ngan-fanqie", "truyen-ngan-qimao"]);
const METRIC_PRIORITY = ["Đang đọc", "Độ hot", "Lưu trữ", "Thích", "Lượt đọc", "Đề cử", "Điểm"];
const SMALL_PLATFORM_SPARSE = { "ciweimao": 10 };
const DEFAULT_SPARSE = 15;
const UNRESOLVED_TITLES = new Set(["(chờ phân tích tiêu đề)", "(chờ phân tích tên sách)", ""]);

// ---------------------------------------------------------------------------
// Tham số CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = {
    inputs: [],
    out: "",
    top: 3,
    desc: 30,
    sparse: null,
    scale: "",
    json: false,
    sample: "",
    n: 5,
  };
  const valued = new Set(["--out", "--top", "--desc", "--sparse", "--scale", "--sample", "--n"]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") {
      opts.json = true;
    } else if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (valued.has(arg)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${arg} cần một giá trị`);
      }
      i++;
      const key = arg.slice(2);
      if (["top", "desc", "sparse", "n"].includes(key)) {
        const num = parseInt(value, 10);
        if (!Number.isFinite(num) || num < 0) throw new Error(`${arg} cần số nguyên không âm, nhận được ${value}`);
        opts[key] = num;
      } else {
        opts[key] = value;
      }
    } else if (arg.startsWith("--")) {
      throw new Error(`Tham số không xác định: ${arg}`);
    } else {
      opts.inputs.push(arg);
    }
  }
  if (opts.scale && !["long", "short"].includes(opts.scale)) {
    throw new Error(`--scale chỉ nhận long hoặc short, nhận được ${opts.scale}`);
  }
  return opts;
}

const USAGE = [
  "Cách dùng: node aggregate-rank.js <file-hoac-thu-muc>... [--out tong-hop-bxh.md] [--top 3] [--desc 30]",
  "                                  [--sparse 15, mặc định 10 cho ciweimao] [--scale long|short] [--json]",
  "           node aggregate-rank.js <file-hoac-thu-muc>... --sample <the-loai/tag/tu-khoa> [--n 5]",
].join("\n");

// ---------------------------------------------------------------------------
// Phân tích số và trường dữ liệu
// ---------------------------------------------------------------------------

/** Chuyển "12.3 vạn", "1,234", "45" thành số; rỗng/chưa rõ -> null. */
function parseNumber(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).replace(/[,，\s]/g, "");
  const m = text.match(/(\d+(?:\.\d+)?)(vạn|triệu|tỷ|k)?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  const unit = (m[2] || "").toLowerCase();
  if (unit === "vạn") n *= 10000;
    else if (unit === "triệu") n *= 1000000;
  else if (unit === "tỷ") n *= 1000000000;
  else if (unit === "k") n *= 1000;
  return Math.round(n);
}

const STATUS_RE = /^(Đang ra|Hoàn thành|Tạm dừng)$/i;
const WORDS_RE = /^(?:(?:Số từ)\s*)?([\d.,]+)\s*(vạn|k|triệu)?\s*(?:từ|chữ)$/i;
const READS_RE = /^([\d.,]+)\s*(vạn|k|triệu)?\s*(đang đọc|độ hot|phiếu tháng|lưu trữ|thích|lượt đọc)$/i;
const LABELED_RE = /^(lưu trữ|phiếu tháng|đang đọc|độ hot|điểm)\s*([\d.,]+)\s*(vạn|k|triệu)?$/i;
const SCORE_RE = /^(\d+(?:\.\d+)?)\s*điểm$/i;
const BARE_NUM_RE = /^[\d.,]+\s*(?:vạn)?$/i;
const IGNORED_RE = /^(?:VIP|Công khai|Miễn phí|Chưa rõ|\[chờ bổ sung\])$/i;

function classifySegments(segments) {
  const result = { status: "", words: null, metrics: {}, rest: [] };
  for (const seg of segments) {
    const s = seg.trim();
    if (!s) continue;
    let m;
    if (STATUS_RE.test(s)) {
      result.status = s;
    } else if ((m = s.match(WORDS_RE))) {
      result.words = parseNumber(m[1] + (m[2] || ""));
    } else if ((m = s.match(READS_RE))) {
      result.metrics[m[3]] = parseNumber(m[1] + (m[2] || ""));
    } else if ((m = s.match(LABELED_RE))) {
      result.metrics[m[1]] = parseNumber(m[2] + (m[3] || ""));
    } else if ((m = s.match(SCORE_RE))) {
      result.metrics["Điểm"] = parseFloat(m[1]);
    } else if (IGNORED_RE.test(s)) {
      continue;
    } else if (BARE_NUM_RE.test(s)) {
      result.metrics["Chỉ số BXH"] = parseNumber(s);
    } else {
      result.rest.push(s);
    }
  }
  return result;
}

function splitTags(text) {
  return String(text || "")
    .split(/[、,，+/／|｜\s]+/)
    .map((t) => t.trim())
    .filter((t) => t && t !== "Chưa rõ");
}

// ---------------------------------------------------------------------------
// Phân tích file Markdown
// ---------------------------------------------------------------------------

const TITLE_RE = /^#\s+(.+?)\s*·\s*(.+?)\s*$/;
const ENTRY_RE = /^#{2,3}\s+#(\d+)\s+(.*)$/;
const SECTION_RE = /^##\s+(.+?)\s+—\s+(.+)$/;
const HEADER_RE = /^-\s*([^：:]+)[：:]\s*(.*)$/;
const CAP_RE = /^-\s*(?:Giới hạn mỗi thể loại)\s*[≈:~：]?\s*(\d+)/i;

function parseRankFile(filePath) {
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/);
  const firstHeading = lines.find((line) => /^#\s/.test(line));
  const tm = firstHeading ? firstHeading.match(TITLE_RE) : null;
  if (!tm) return null;

  const file = {
    path: filePath,
    name: path.basename(filePath),
    platform: tm[1].trim(),
    list: tm[2].trim(),
    header: {},
    sections: [],
    entries: [],
  };

  let inHeader = true;
  let section = "";
  let current = null;

  const finish = () => {
    if (!current) return;
    while (current.raw.length && /^(---|\s*)$/.test(current.raw[current.raw.length - 1])) {
      current.raw.pop();
    }
    file.entries.push(parseEntry(current, file));
    current = null;
  };

  for (const line of lines) {
    if (inHeader) {
      const cm = line.match(CAP_RE);
      if (cm) {
        file.header["Giới hạn mỗi thể loại"] = cm[1];
        continue;
      }
      const hm = line.match(HEADER_RE);
      if (hm) {
        file.header[hm[1].trim()] = hm[2].trim();
        continue;
      }
      if (line.trim() === "---" || ENTRY_RE.test(line) || SECTION_RE.test(line)) {
        inHeader = false;
      }
      if (line.trim() === "---") continue;
    }
    const em = line.match(ENTRY_RE);
    if (em) {
      finish();
      current = { rank: parseInt(em[1], 10), title: em[2].trim(), section, raw: [line] };
      continue;
    }
    const sm = line.match(SECTION_RE);
    if (sm) {
      finish();
      section = sm[1].trim();
      const status = sm[2].trim();
      const count = parseNumber(status);
      file.sections.push({ name: section, status, count: /cuốn$/i.test(status) ? count : null });
      continue;
    }
    if (current) current.raw.push(line);
  }
  finish();
  return file;
}

function parseEntry(entry, file) {
  const body = entry.raw.slice(1);
  let metaLine = "";
  const tags = [];
  const metrics = {};
  let words = null;
  const descLines = [];
  let inDesc = false;

  for (const line of body) {
    const t = line.trim();
    if (!t) continue;
    if (!metaLine && /^\*[^*].*\*$/.test(t)) {
      metaLine = t.slice(1, -1);
      continue;
    }
    let m;
    if ((m = t.match(/^\*\*(?:Tag|Thẻ)[：:]\*\*\s*(.*)$/i))) {
      tags.push(...splitTags(m[1]));
      inDesc = false;
    } else if ((m = t.match(/^\*\*(?:Số từ)[：:]\s*(.*?)\*\*$/i))) {
      words = parseNumber(m[1]);
    } else if ((m = t.match(/^\*\*(Đề cử|Độ hot|Đang đọc|Lưu trữ)[：:]\s*(.*?)\*\*$/i))) {
      const value = parseNumber(m[2]);
      if (value !== null) metrics[m[1]] = value;
    } else if (t === "**Tóm tắt**" || t === "**Giới thiệu**") {
      inDesc = true;
    } else if (/^\*\*[^*]+[：:]/.test(t) || /^\[Trang truyện\]/.test(t)) {
      inDesc = false;
    } else if (t.startsWith(">")) {
      descLines.push(t.replace(/^>\s*/, ""));
    } else if (inDesc) {
      descLines.push(t);
    }
  }

  const segments = metaLine ? metaLine.split(/\s+·\s+/) : [];
  const cls = classifySegments(segments);
  Object.assign(metrics, Object.fromEntries(
    Object.entries(cls.metrics).filter(([, v]) => v !== null && v !== undefined)
  ));
  if (words === null) words = cls.words;

  let author = "";
  let metaGenre = "";
  const rest = cls.rest;
  if (file.platform === "ciweimao" && rest.length < 2) {
    if (entry.rank === 1) author = rest[0] || "";
    else metaGenre = rest[0] || "";
  } else {
    author = rest[0] || "";
    metaGenre = rest[1] || "";
    for (const extra of rest.slice(2)) tags.push(...splitTags(extra));
  }
  if (metaGenre.includes("/")) {
    const parts = metaGenre.split("/").filter(Boolean);
    metaGenre = parts[parts.length - 1] || metaGenre;
  }
  if (metaGenre.includes("·")) {
    const [main, ...subs] = metaGenre.split("·").map((x) => x.trim()).filter(Boolean);
    metaGenre = main || metaGenre;
    for (const sub of subs) tags.push(sub);
  }
  const sectionGenre = entry.section && !/^Tất cả/i.test(entry.section) ? entry.section : "";
  const genre = metaGenre || sectionGenre || "Chưa phân loại";

  return {
    platform: file.platform,
    list: file.list,
    file: file.name,
    rank: entry.rank,
    title: entry.title,
    resolved: !UNRESOLVED_TITLES.has(entry.title) && !/^bookId:/.test(entry.title),
    author,
    genre,
    section: entry.section || "",
    status: cls.status,
    words,
    metrics,
    tags: Array.from(new Set(tags)),
    desc: descLines.join(" ").replace(/\s+/g, " ").trim(),
    raw: entry.raw.join("\n"),
  };
}

function collectFiles(inputs) {
  const files = [];
  for (const input of inputs) {
    if (!fs.existsSync(input)) throw new Error(`Không tìm thấy đầu vào: ${input}`);
    const stat = fs.statSync(input);
    if (stat.isDirectory()) {
      const names = fs.readdirSync(input).filter((n) => n.endsWith(".md")).sort();
      for (const name of names) files.push(path.join(input, name));
    } else {
      files.push(input);
    }
  }
  return files.filter((f) => !OWN_OUTPUT_PREFIXES.some((p) => path.basename(f).startsWith(p)));
}

// ---------------------------------------------------------------------------
// Tổng hợp dữ liệu
// ---------------------------------------------------------------------------

function median(values) {
  const nums = values.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : Math.round((nums[mid - 1] + nums[mid]) / 2);
}

function countBy(items) {
  const map = new Map();
  for (const item of items) map.set(item, (map.get(item) || 0) + 1);
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "vi"));
}

function normKey(s) {
  return String(s || "").replace(/[\s《》「」“”"']/g, "").toLowerCase();
}

function wordBuckets(scale) {
  if (scale === "short") {
    return [
      ["Dưới 5 nghìn", 0, 5000],
      ["5-10 nghìn", 5000, 10000],
      ["1-2 vạn", 10000, 20000],
      ["2-4 vạn", 20000, 40000],
      ["Trên 4 vạn", 40000, Infinity],
    ];
  }
  return [
    ["Dưới 10 vạn", 0, 100000],
    ["10-30 vạn", 100000, 300000],
    ["30-50 vạn", 300000, 500000],
    ["50-100 vạn", 500000, 1000000],
    ["100-200 vạn", 1000000, 2000000],
    ["Trên 200 vạn", 2000000, Infinity],
  ];
}

function isNewList(list) {
  return /sách mới|tân binh|tiềm năng/i.test(list);
}

function detailPlannedCount(file) {
  const raw = file && file.header ? (file.header["Thu thập chi tiết"]) : "";
  if (!raw) return null;
  const m = String(raw).match(/^\d+\s*\/\s*(\d+)/);
  if (!m) return null;
  const planned = parseInt(m[1], 10);
  return Number.isFinite(planned) && planned > 0 ? planned : null;
}

function pickMetric(books, expectedCap = null) {
  const counts = new Map();
  for (const b of books) for (const k of Object.keys(b.metrics)) counts.set(k, (counts.get(k) || 0) + 1);
  const inMetric = books.filter((b) => b.inMetricList).length;
  const denom = expectedCap !== null && expectedCap > 0 ? Math.min(inMetric, expectedCap) : inMetric;
  const threshold = Math.max(1, Math.ceil(denom * 0.3));
  for (const k of METRIC_PRIORITY) if ((counts.get(k) || 0) >= threshold) return k;
  return "";
}

const MIN_HEAT_KNOWN = 3;

function titleGrams(titles, minCount) {
  const counter = new Map();
  for (const title of titles) {
    const clean = title.replace(/[^\p{L}\p{N}]/gu, "");
    const seen = new Set();
    for (let i = 0; i < clean.length - 1; i++) seen.add(clean.slice(i, i + 2));
    for (const g of seen) counter.set(g, (counter.get(g) || 0) + 1);
  }
  return Array.from(counter.entries())
    .filter(([, c]) => c >= minCount)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi"))
    .slice(0, 20);
}

function entrySignature(file) {
  if (!file.entries.length || file.entries.some((e) => !e.resolved)) return "";
  return file.platform + "\n" + file.entries.map((e) => `${e.rank}|${normKey(e.title)}|${normKey(e.author)}`).join("\n");
}

function markDuplicateLists(parsedFiles) {
  const firstBySignature = new Map();
  for (const file of parsedFiles) {
    const signature = entrySignature(file);
    if (!signature) continue;
    if (firstBySignature.has(signature)) file.duplicateOf = firstBySignature.get(signature).list;
    else firstBySignature.set(signature, file);
  }
}

function sparseFor(platform, opts) {
  if (opts.sparse !== null && opts.sparse !== undefined) return opts.sparse;
  return SMALL_PLATFORM_SPARSE[platform] || DEFAULT_SPARSE;
}

function aggregate(parsedFiles, opts) {
  markDuplicateLists(parsedFiles);

  const byPlatform = new Map();
  for (const file of parsedFiles) {
    if (!file.entries.length || file.duplicateOf) continue;
    if (!byPlatform.has(file.platform)) byPlatform.set(file.platform, []);
    byPlatform.get(file.platform).push(file);
  }

  const platforms = [];
  for (const [platform, files] of byPlatform) {
    const entries = files.flatMap((f) => f.entries);
    const scale = opts.scale || (SHORT_PLATFORMS.has(platform) ? "short" : "long");
    const sparse = sparseFor(platform, opts);
    const rankOnlyFiles = files.filter((f) => !f.entries.some((e) => Object.keys(e.metrics).length));
    const rankOnlyEntries = new Set(rankOnlyFiles.flatMap((f) => f.entries));

    const books = new Map();
    for (const e of entries) {
      const key = e.resolved ? `${normKey(e.title)}|${normKey(e.author)}` : `${e.file}|${e.list}|${e.rank}`;
      let book = books.get(key);
      if (!book) {
        book = { ...e, lists: [], bestRank: e.rank, metrics: { ...e.metrics }, tags: [...e.tags] };
        books.set(key, book);
      } else {
        for (const [k, v] of Object.entries(e.metrics)) {
          if (book.metrics[k] === undefined || v > book.metrics[k]) book.metrics[k] = v;
        }
        for (const t of e.tags) if (!book.tags.includes(t)) book.tags.push(t);
        if (book.words === null && e.words !== null) book.words = e.words;
        if (!book.desc && e.desc) book.desc = e.desc;
        if ((book.genre === "Chưa phân loại") && e.genre !== "Chưa phân loại") book.genre = e.genre;
        book.bestRank = Math.min(book.bestRank, e.rank);
      }
      const label = e.list;
      if (!book.lists.includes(label)) book.lists.push(label);
      if (isNewList(e.list)) book.inNewList = true;
      else book.inOtherList = true;
      if (!rankOnlyEntries.has(e)) book.inMetricList = true;
    }
    const uniq = Array.from(books.values());
    const metricFiles = files.filter((f) => !rankOnlyFiles.includes(f));
    const expectedMetricCap =
      metricFiles.length && metricFiles.some((f) => detailPlannedCount(f) !== null)
        ? metricFiles.reduce((sum, f) => {
            const planned = detailPlannedCount(f);
            return sum + (planned !== null ? Math.min(planned, f.entries.length) : f.entries.length);
          }, 0)
        : null;
    const metric = pickMetric(uniq, expectedMetricCap);
    const hasNew = entries.some((e) => isNewList(e.list));
    const hasOther = entries.some((e) => !isNewList(e.list));
    const sortKey = (b) => (metric && typeof b.metrics[metric] === "number" ? -b.metrics[metric] : 0);
    const byHeat = (a, b) => sortKey(a) - sortKey(b) || a.bestRank - b.bestRank;

    const genreMap = new Map();
    for (const b of uniq) {
      if (!genreMap.has(b.genre)) genreMap.set(b.genre, []);
      genreMap.get(b.genre).push(b);
    }
    const genres = Array.from(genreMap.entries())
      .map(([name, list]) => {
        const sorted = [...list].sort(byHeat);
        const heatKnown = metric ? list.filter((b) => typeof b.metrics[metric] === "number").length : 0;
        const heatShown = heatKnown === list.length || heatKnown >= MIN_HEAT_KNOWN;
        return {
          name,
          count: list.length,
          share: uniq.length ? list.length / uniq.length : 0,
          heatMedian: metric && heatShown ? median(list.map((b) => b.metrics[metric])) : null,
          heatKnown,
          wordsMedian: median(list.map((b) => b.words)),
          newCount: list.filter((b) => b.inNewList).length,
          topTags: countBy(list.flatMap((b) => b.tags)).slice(0, 3).map(([t]) => t),
          sparse: list.length < sparse,
          reps: sorted.filter((b) => b.resolved).slice(0, opts.top).map((b) => ({
            title: b.title,
            author: b.author,
            heat: metric ? b.metrics[metric] ?? null : null,
            words: b.words,
            tags: b.tags.slice(0, 4),
            desc: opts.desc > 0 ? truncate(b.desc, opts.desc) : "",
            lists: b.lists.length,
          })),
        };
      })
      .sort((a, b) => b.count - a.count || (b.heatMedian || 0) - (a.heatMedian || 0) || a.name.localeCompare(b.name, "vi"));

    const buckets = wordBuckets(scale).map(([label, lo, hi]) => ({
      label,
      count: uniq.filter((b) => typeof b.words === "number" && b.words >= lo && b.words < hi).length,
    }));
    const withMetric = metric ? uniq.filter((b) => typeof b.metrics[metric] === "number").map((b) => b.metrics[metric]).sort((a, b) => a - b) : [];
    const quantile = (q) => (withMetric.length ? withMetric[Math.min(withMetric.length - 1, Math.floor(q * (withMetric.length - 1) + 0.5))] : null);
    const cappedFiles = files.filter((f) => parseInt(f.header["Giới hạn mỗi thể loại"], 10) > 0);

    platforms.push({
      platform,
      scale,
      sparse,
      metric,
      rankOnlyLists: metric ? Array.from(new Set(rankOnlyFiles.map((f) => f.list))) : [],
      perGenreCap: cappedFiles.length
        ? { top: Math.max(...cappedFiles.map((f) => parseInt(f.header["Giới hạn mỗi thể loại"], 10))), lists: cappedFiles.map((f) => f.list) }
        : null,
      entryCount: entries.length,
      bookCount: uniq.length,
      unresolved: entries.filter((e) => !e.resolved).length,
      compareNew: hasNew && hasOther,
      genres,
      tags: countBy(uniq.flatMap((b) => b.tags)).slice(0, 30),
      words: { median: median(uniq.map((b) => b.words)), known: uniq.filter((b) => typeof b.words === "number").length, buckets },
      heat: metric ? { p25: quantile(0.25), p50: quantile(0.5), p75: quantile(0.75), max: quantile(1), known: withMetric.length } : null,
      status: countBy(uniq.map((b) => b.status || "Chưa ghi")),
      titleGrams: titleGrams(uniq.filter((b) => b.resolved).map((b) => b.title), 3),
      overlap: uniq
        .filter((b) => b.lists.length >= 2)
        .sort((a, b) => b.lists.length - a.lists.length || byHeat(a, b))
        .slice(0, 15)
        .map((b) => ({ title: b.title, genre: b.genre, lists: b.lists })),
    });
  }

  const files = parsedFiles.map((f) => {
    const problems = [];
    const quality = f.header["Chất lượng dữ liệu"] || "";
    const issueSummary = f.header["Tóm tắt vấn đề"] || "";
    if (issueSummary && issueSummary !== "Không") problems.push(issueSummary);
    const unresolved = f.entries.filter((e) => !e.resolved).length;
    if (unresolved) problems.push(`${unresolved} mục chờ phân tích tên sách`);
    const failed = f.sections.filter((s) => /lỗi|thất bại/i.test(s.status) || s.count === 0).map((s) => s.name);
    if (!f.entries.length) problems.push("không thu thập được: BXH không có cuốn nào");
    else if (failed.length) problems.push(`không thu thập được: ${failed.join(", ")}`);
    if (f.duplicateOf) problems.push(`trùng hoàn toàn với "${f.duplicateOf}", chỉ tính một lần`);
    return {
      name: f.name,
      platform: f.platform,
      list: f.list,
      duplicateOf: f.duplicateOf || "",
      time: localDay(f.header["Thời gian thu thập"]),
      entries: f.entries.length,
      quality: quality || "Chưa gắn nhãn",
      problems,
    };
  });

  platforms.sort((a, b) => b.bookCount - a.bookCount || a.platform.localeCompare(b.platform, "vi"));
  const explicitSparse = opts.sparse !== null && opts.sparse !== undefined;
  return { files, platforms, options: { top: opts.top, sparse: explicitSparse ? opts.sparse : DEFAULT_SPARSE, sparseExplicit: explicitSparse } };
}

function truncate(text, n) {
  const s = String(text || "");
  return s.length > n ? s.slice(0, n) + "…" : s;
}

// ---------------------------------------------------------------------------
// Kết xuất đầu ra
// ---------------------------------------------------------------------------

function fmtNum(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, "") + " trăm triệu";
  if (Math.abs(n) >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + " vạn";
  return String(Math.round(n * 10) / 10);
}

function pct(x) {
  return `${Math.round(x * 100)}%`;
}

function fmtHeatMedian(g) {
  if (!g.heatKnown || g.heatKnown === g.count) return fmtNum(g.heatMedian);
  if (g.heatMedian === null) return `— (chỉ ${g.heatKnown} cuốn có số)`;
  return `${fmtNum(g.heatMedian)} (${g.heatKnown} cuốn có số)`;
}

const QUALITY_WORDS = {
  "[OK]": "Bình thường",
  "Chưa gắn nhãn": "Chưa gắn nhãn chất lượng",
};

function qualityWords(quality) {
  if (Object.prototype.hasOwnProperty.call(QUALITY_WORDS, quality)) return QUALITY_WORDS[quality];
  return String(quality || "").replace(/^\[(.*)\]$/, "$1") || "Chưa gắn nhãn chất lượng";
}

function renderMarkdown(result) {
  const out = ["# Tổng hợp bảng xếp hạng", ""];
  out.push(`- Nguồn: ${result.files.length} file BXH, ${result.platforms.map((p) => `${p.platform} ${p.bookCount} cuốn`).join(", ")}`);
  const smallOnes = result.options.sparseExplicit
    ? []
    : result.platforms.filter((p) => p.sparse !== result.options.sparse).map((p) => `${p.platform} ${p.sparse} cuốn`);
  const smallNote = smallOnes.length ? ` (${smallOnes.join(", ")})` : "";
  out.push(`- Ngưỡng mẫu: thể loại có ít hơn ${result.options.sparse} cuốn${smallNote} sẽ gắn nhãn "Ít", không đủ để tự khẳng định tính khả thi cao`);
  out.push("- Tiêu chuẩn phân loại: thống kê theo phân loại gốc của BXH. Khi đánh giá thể loại hoặc cảm xúc độc giả, kết hợp đọc thêm tóm tắt hoặc nguyên tác.");
  out.push("");
  out.push("## Tình hình thu thập", "");
  for (const f of result.files) {
    const note = f.problems.length ? `; ${f.problems.join("; ")}` : "";
    out.push(`- ${f.platform} · ${f.list}: ${f.entries} mục, ${f.time || "chưa rõ ngày"}, ${qualityWords(f.quality)}${note}`);
  }
  out.push("");

  for (const p of result.platforms) {
    const metricLabel = p.metric || "không có chỉ số độ hot, xếp theo thứ hạng";
    out.push(`## ${p.platform} (${p.bookCount} cuốn, chỉ số độ hot: ${metricLabel})`, "");
    const newCol = p.compareNew;
    const head = ["Thể loại", "Số cuốn", "Tỷ trọng", "Trung vị hot", "Trung vị từ", "Tag phổ biến", "Mẫu"];
    if (newCol) head.splice(3, 0, "BXH mới");
    out.push(`| ${head.join(" | ")} |`);
    out.push(`|${head.map(() => "---").join("|")}|`);
    for (const g of p.genres) {
      const row = [
        g.name,
        String(g.count),
        pct(g.share),
        fmtHeatMedian(g),
        fmtNum(g.wordsMedian),
        g.topTags.join(", ") || "—",
        g.sparse ? "Ít" : p.perGenreCap ? "Mẫu thử" : "Đủ",
      ];
      if (newCol) row.splice(3, 0, String(g.newCount));
      out.push(`| ${row.join(" | ")} |`);
    }
    out.push("");

    if (p.heat) {
      out.push(`- Phân bố độ hot (${p.metric}, ${p.heat.known} cuốn có số): thấp ${fmtNum(p.heat.p25)} / trung vị ${fmtNum(p.heat.p50)} / cao ${fmtNum(p.heat.p75)} / tối đa ${fmtNum(p.heat.max)}`);
    }
    if (p.perGenreCap) {
      out.push(`- Giới hạn lấy top ${p.perGenreCap.top} cuốn mỗi thể loại (${p.perGenreCap.lists.join(", ")}): số lượng và tỷ trọng là kết quả lấy mẫu, cột Mẫu ghi "Mẫu thử".`);
    }
    if (p.rankOnlyLists.length) {
      out.push(`- BXH không có chỉ số độ hot (chỉ có thứ hạng): ${p.rankOnlyLists.join(", ")}; trung vị và phân bố chỉ tính các sách có chỉ số.`);
    }
    if (p.words.known) out.push(`- Phân bố số từ (${p.words.known} cuốn có số, trung vị ${fmtNum(p.words.median)} từ): ${p.words.buckets.map((b) => `${b.label} ${b.count}`).join(", ")}`);
    out.push(`- Trạng thái: ${p.status.map(([s, c]) => `${s} ${c}`).join(", ")}`);
    if (p.tags.length) out.push(`- Tag nổi bật: ${p.tags.map(([t, c]) => `${t}(${c})`).join(", ")}`);
    if (p.titleGrams.length) out.push(`- Cụm từ phổ biến trong tên sách: ${p.titleGrams.map(([t, c]) => `${t}(${c})`).join(", ")}`);
    if (p.overlap.length) {
      out.push(`- Trùng nhiều BXH: ${p.overlap.map((o) => `"${o.title}" (${o.genre}, ${o.lists.length} BXH)`).join(", ")}`);
    }
    out.push("");

    out.push(`### Tác phẩm tiêu biểu trên ${p.platform} (top ${result.options.top} mỗi thể loại)`, "");
    for (const g of p.genres) {
      if (!g.reps.length) continue;
      out.push(`**${g.name}**`);
      for (const r of g.reps) {
        const parts = [`"${r.title}"`];
        if (r.author) parts.push(r.author);
        if (p.metric && typeof r.heat === "number") parts.push(`${fmtNum(r.heat)} ${p.metric}`);
        if (r.words !== null && r.words !== undefined) parts.push(`${fmtNum(r.words)} từ`);
        if (r.tags.length) parts.push(r.tags.join(", "));
        if (r.lists >= 2) parts.push(`${r.lists} BXH`);
        let line = `- ${parts.join(" · ")}`;
        if (r.desc) line += ` | ${r.desc}`;
        out.push(line);
      }
      out.push("");
    }
  }
  return out.join("\n") + "\n";
}

function renderSample(parsedFiles, query, n) {
  const q = query.trim();
  markDuplicateLists(parsedFiles);
  const hits = parsedFiles
    .filter((f) => !f.duplicateOf)
    .flatMap((f) => f.entries)
    .filter((e) => e.genre === q || e.tags.includes(q) || e.title.includes(q) || (e.section && e.section === q));
  const metricOf = (e) => {
    for (const k of METRIC_PRIORITY) if (typeof e.metrics[k] === "number") return e.metrics[k];
    return null;
  };
  hits.sort((a, b) => (metricOf(b) ?? -1) - (metricOf(a) ?? -1) || a.rank - b.rank);
  const out = [`# Lấy mẫu: ${q} (khớp ${hits.length} mục, hiển thị ${Math.min(n, hits.length)} mục)`, ""];
  for (const e of hits.slice(0, n)) {
    out.push(`<!-- ${e.platform} · ${e.list} · ${e.file} -->`);
    out.push(e.raw, "");
  }
  return out.join("\n") + "\n";
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    process.stdout.write(USAGE + "\n");
    return 0;
  }
  if (!opts.inputs.length) {
    process.stderr.write(USAGE + "\n");
    return 2;
  }
  const parsed = collectFiles(opts.inputs).map(parseRankFile).filter(Boolean);
  if (!parsed.some((f) => f.entries.length)) {
    const empty = parsed.map((f) => f.name);
    process.stderr.write(
      "Không tìm thấy file BXH hợp lệ để tổng hợp (dòng đầu phải là \"# Nền tảng · Tên BXH\" và có mục \"### #Hạng Tên sách\")." +
        (empty.length ? ` Các BXH rỗng: ${empty.join(", ")}.` : "") + "\n"
    );
    return 1;
  }
  if (opts.sample) {
    process.stdout.write(renderSample(parsed, opts.sample, opts.n));
    return 0;
  }
  const result = aggregate(parsed, opts);
  const text = opts.json ? JSON.stringify(result, null, 2) + "\n" : renderMarkdown(result);
  if (opts.out) {
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    fs.writeFileSync(opts.out, text, "utf8");
  }
  process.stdout.write(text);
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`aggregate-rank: ${err && err.message ? err.message : err}\n`);
    process.exitCode = 2;
  }
}

module.exports = { parseRankFile, aggregate, renderMarkdown, parseNumber, classifySegments };

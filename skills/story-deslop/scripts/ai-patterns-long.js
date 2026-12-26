'use strict';

/**
 * Cấu hình ngưỡng và quy tắc phát hiện "mùi AI" cho TRUYỆN DÀI tiếng Việt
 * (quy mô tham chiếu: ~1.500–3.000 từ / chương).
 */

const OVERCOMPRESSED_PROSE_PARTICLE_PATTERN = /(?<![\p{L}\p{N}_])(?:của|là|đã|đang|sẽ|vẫn|cũng|mà|nhưng|nên|vì|khi|nếu|thì|lại|rồi|với|trong|trên|dưới|như)(?![\p{L}\p{N}_])/giu;
const OVERCOMPRESSED_PROSE_MIN_WORDS = 900;
const OVERCOMPRESSED_PROSE_MIN_PARAS = 40;
const OVERCOMPRESSED_PROSE_SHORT_MAX_WORDS = 8;
const OVERCOMPRESSED_PROSE_SHORT_RATIO = 0.55;
const OVERCOMPRESSED_PROSE_PARTICLE_PER_KILO = 65;

const COLLOQUIAL_CONNECTIVE_PATTERN = /(?<![\p{L}\p{N}_])(?:nhưng|nhưng mà|song|tuy nhiên|có điều|mặc dù|dù vậy|dù sao|bởi vì|cho nên|vì thế|thế nhưng|ai ngờ|không ngờ|may mà|hên là|quả nhiên|rốt cuộc|chẳng qua|thực ra|thật ra|dẫu sao|hóa ra|đằng nào|lỡ như|nhỡ đâu|chỉ là|trái lại|ngược lại|đành phải|đã|vẫn|cứ|lại|bỗng|chợt|vừa)(?![\p{L}\p{N}_])/giu;
const DRY_NARRATION_MIN_WORDS = 350;
const DRY_NARRATION_MIN_UNIQUE_PARAS = 8;
const DRY_NARRATION_MAX_CONN_PER_KILO = 10.0;
const DRY_NARRATION_MIN_PURE_MEDIAN = 26;

function findOvercompressedProseTic(proseLines, helpers) {
  let narrativeWords = 0;
  let narrativeParas = 0;
  let shortParas = 0;
  let particles = 0;
  let firstLine = null;
  const samples = [];

  for (const { text, lineNo } of proseLines) {
    const trimmed = text.trim();
    if (!trimmed || helpers.isDivider(trimmed) || helpers.isStructural(trimmed)) continue;
    const narrative = helpers.stripQuoted(trimmed).trim();
    const wc = helpers.wordCount(narrative);
    if (wc === 0) continue;

    if (firstLine === null) firstLine = lineNo;
    narrativeParas += 1;
    narrativeWords += wc;
    if (wc <= OVERCOMPRESSED_PROSE_SHORT_MAX_WORDS) {
      shortParas += 1;
      if (samples.length < 6) samples.push(narrative);
    }

    OVERCOMPRESSED_PROSE_PARTICLE_PATTERN.lastIndex = 0;
    while (OVERCOMPRESSED_PROSE_PARTICLE_PATTERN.exec(narrative) !== null) particles += 1;
  }

  if (narrativeWords < OVERCOMPRESSED_PROSE_MIN_WORDS || narrativeParas < OVERCOMPRESSED_PROSE_MIN_PARAS) return [];
  const shortRatio = shortParas / narrativeParas;
  if (shortRatio < OVERCOMPRESSED_PROSE_SHORT_RATIO) return [];
  const particlePerKilo = (particles / narrativeWords) * 1000;
  if (particlePerKilo >= OVERCOMPRESSED_PROSE_PARTICLE_PER_KILO) return [];

  return [{
    line: firstLine,
    column: 1,
    type: 'overcompressed-prose-tic',
    severity: 'advisory',
    review: 'semantic',
    message: `Quá nhiều đoạn cực ngắn kiểu điện tín: ${shortParas}/${narrativeParas} đoạn ≤${OVERCOMPRESSED_PROSE_SHORT_MAX_WORDS} từ (${(shortRatio * 100).toFixed(0)}%), mật độ hư từ/từ nối chỉ ${particlePerKilo.toFixed(1)}/1.000 từ. Đọc lại xem có bị khô như dàn ý không; giữ lại nếu là nhịp cắt cảnh có chủ đích.`,
    excerpt: helpers.compact(samples.join(' | ')),
  }];
}

function findLowConnectiveDensityTic(proseLines, helpers) {
  let bodyWords = 0;
  let connHits = 0;
  let firstLine = null;
  const pureNarrLens = [];
  const uniquePureNarr = new Set();
  const drySamples = [];

  for (const { text, lineNo } of proseLines) {
    const trimmed = text.trim();
    if (!trimmed || helpers.isDivider(trimmed) || helpers.isStructural(trimmed)) continue;
    if (!helpers.hasQuote(trimmed)) {
      const wc = helpers.wordCount(trimmed);
      if (wc > 0) {
        pureNarrLens.push(wc);
        uniquePureNarr.add(trimmed.toLowerCase());
        if (drySamples.length < 4 && wc >= DRY_NARRATION_MIN_PURE_MEDIAN) {
          drySamples.push(helpers.compact(trimmed));
        }
      }
    }
    const narrative = helpers.stripQuoted(trimmed).trim();
    const wc = helpers.wordCount(narrative);
    if (wc === 0) continue;
    if (firstLine === null) firstLine = lineNo;
    bodyWords += wc;
    COLLOQUIAL_CONNECTIVE_PATTERN.lastIndex = 0;
    while (COLLOQUIAL_CONNECTIVE_PATTERN.exec(narrative) !== null) connHits += 1;
  }

  if (bodyWords < DRY_NARRATION_MIN_WORDS || uniquePureNarr.size < DRY_NARRATION_MIN_UNIQUE_PARAS) return [];
  const sorted = [...pureNarrLens].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const connPerKilo = (connHits / bodyWords) * 1000;

  if (median >= DRY_NARRATION_MIN_PURE_MEDIAN && connPerKilo <= DRY_NARRATION_MAX_CONN_PER_KILO) {
    return [{
      line: firstLine,
      column: 1,
      type: 'low-connective-density-tic',
      severity: 'advisory',
      review: 'semantic',
      message: `Mật độ từ nối thấp (văn tường thuật khô kiểu báo cáo): trung vị đoạn trần thuật ${median} từ nhưng từ nối tự nhiên chỉ ${connPerKilo.toFixed(1)}/1.000 từ. Nên bổ sung mạch suy tính/chuyển ý tự nhiên của nhân vật.`,
      excerpt: helpers.compact(drySamples.join(' | ')),
    }];
  }
  return [];
}

const LONG_PROFILE = Object.freeze({
  mode: 'long',
  longParagraphMaxWords: 180,
  stutterMinRun: 6,
  stutterMaxSentenceWords: 5,
  metaphorMinHits: 8,
  emDash: Object.freeze({
    advisoryMinHits: 5,
    advisoryPerKilo: 2.0,
    allowReviewRequired: true,
    reviewMinHits: 10,
    reviewPerKilo: 4.0,
    advisoryPrefix: '',
  }),
  ellipsis: Object.freeze({
    minHits: 10,
    perKilo: 6.0,
  }),
  stockReaction: Object.freeze({
    minHits: 4,
    perKilo: 1.8,
  }),
  exclamation: Object.freeze({
    narPerKilo: 8.0,
    totalMinHits: 20,
    totalPerKilo: 14.0,
  }),
  dramatic: Object.freeze({
    coreMinHits: 5,
    corePerKilo: 2.2,
  }),
  negationPairMinHits: () => 3,
  notIsAdvisoryMinHits: 2,
  notIsBlockingThreshold: () => 5,
  voiceContrastAdvisoryMinHits: 2,
  negationParadeAdvisoryMinHits: 2,
  romance: Object.freeze({
    minHits: 4,
    perKilo: 1.8,
  }),
  trailer: Object.freeze({
    scanSpoilerAsReview: true,
    endingMessage: 'Kết chương kiểu "giới thiệu tập sau" ("chỉ mới bắt đầu", "không ai biết rằng", "bánh răng số phận"): nên dừng ở hành động, lời thoại hoặc hình ảnh cụ thể.',
    summaryMessage: 'Kết chương kiểu tóm tắt trạng thái ("đêm nay định sẵn...", "tất cả đã kết thúc"): hãy để độc giả tự cảm nhận qua cảnh kết thay vì kết luận hộ.',
  }),
  extraScanners(proseLines, _scale, helpers) {
    return [
      ...findOvercompressedProseTic(proseLines, helpers),
      ...findLowConnectiveDensityTic(proseLines, helpers),
    ];
  },
});

module.exports = { LONG_PROFILE };

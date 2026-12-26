'use strict';

/**
 * Cấu hình ngưỡng và quy tắc phát hiện "mùi AI" cho TRUYỆN NGẮN tiếng Việt
 * (quy mô tham chiếu: ~5.000–12.000 từ / truyện).
 */

const SHORT_PLASTIC_REACTION_PATTERN = /ánh mắt lóe lên một tia|đồng tử(?:\s+đột ngột)?\s+co rút|yết hầu(?:\s+khẽ)?\s+(?:động|nuốt|trượt)|đốt ngón tay trắng bệch|tức đến run người|sự im lặng chết chóc|khoảng lặng chết chóc/gi;
const SHORT_PLASTIC_REACTION_MIN_HITS = 4;
const SHORT_PLASTIC_REACTION_PER_KILO = 0.65;

function findShortPlasticReactionTic(proseLines, scale, helpers) {
  let hits = 0;
  let narrativeWords = 0;
  let firstLine = null;
  const samples = [];

  for (const { text, lineNo } of proseLines) {
    const trimmed = text.trim();
    if (!trimmed || helpers.isDivider(trimmed) || helpers.isStructural(trimmed)) continue;
    const narrative = helpers.stripQuoted(trimmed);
    narrativeWords += helpers.wordCount(narrative);
    SHORT_PLASTIC_REACTION_PATTERN.lastIndex = 0;
    let m;
    while ((m = SHORT_PLASTIC_REACTION_PATTERN.exec(narrative)) !== null) {
      hits += 1;
      if (firstLine === null) firstLine = lineNo;
      const sample = helpers.compact(m[0]);
      if (samples.length < 6 && !samples.includes(sample)) samples.push(sample);
    }
  }

  const minHits = Math.max(SHORT_PLASTIC_REACTION_MIN_HITS, Math.round(2 * scale));
  if (narrativeWords === 0 || hits < minHits) return [];
  const perKilo = (hits / narrativeWords) * 1000;
  if (perKilo < SHORT_PLASTIC_REACTION_PER_KILO) return [];
  return [{
    line: firstLine,
    column: 1,
    type: 'short-plastic-reaction-tic',
    severity: 'advisory',
    review: 'semantic',
    message: `Truyện ngắn lặp nhiều phản ứng cơ thể rập khuôn (${hits} lần, ${perKilo.toFixed(1)}/1.000 từ): hãy giữ lại chỗ thật sự đắt, phần còn lại thay bằng hành động cụ thể với đồ vật hoặc câu thoại phản đòn.`,
    excerpt: helpers.compact(samples.join(' | ')),
  }];
}

const SHORT_PROFILE = Object.freeze({
  mode: 'short',
  longParagraphMaxWords: 120,
  stutterMinRun: 8,
  stutterMaxSentenceWords: 5,
  metaphorMinHits: 12,
  emDash: Object.freeze({
    advisoryMinHits: 6,
    advisoryPerKilo: 1.8,
    allowReviewRequired: false,
    reviewMinHits: Infinity,
    reviewPerKilo: Infinity,
    advisoryPrefix: '[Truyện ngắn] ',
  }),
  ellipsis: Object.freeze({
    minHits: 6,
    perKilo: 3.5,
  }),
  stockReaction: Object.freeze({
    minHits: 7,
    perKilo: 2.5,
  }),
  exclamation: Object.freeze({
    narPerKilo: 10.0,
    totalMinHits: 24,
    totalPerKilo: 18.0,
  }),
  dramatic: Object.freeze({
    coreMinHits: 6,
    corePerKilo: 2.2,
  }),
  negationPairMinHits: (scale) => Math.max(5, Math.round(2.5 * scale)),
  notIsAdvisoryMinHits: 3,
  notIsBlockingThreshold: (scale) => Math.max(6, Math.round(3 * scale)),
  voiceContrastAdvisoryMinHits: 2,
  negationParadeAdvisoryMinHits: 2,
  romance: Object.freeze({
    minHits: 5,
    perKilo: 1.8,
  }),
  trailer: Object.freeze({
    scanSpoilerAsReview: false,
    endingMessage: 'Kết truyện ngắn kiểu "giới thiệu phần sau" ("chỉ mới bắt đầu", "mở màn"): hãy chốt bằng một quyết định, hành động, hình ảnh hoặc câu thoại khép vòng.',
    summaryMessage: 'Kết truyện kiểu tóm tắt trạng thái ("cuộc đời mới chỉ bắt đầu", "tất cả đã kết thúc", "bánh răng số phận"): thay bằng cảnh thanh toán/đối diện cụ thể.',
  }),
  extraScanners(proseLines, scale, helpers) {
    return findShortPlasticReactionTic(proseLines, scale, helpers);
  },
});

module.exports = { SHORT_PROFILE };

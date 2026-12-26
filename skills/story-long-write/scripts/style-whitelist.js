'use strict';

const fs = require('fs');
const path = require('path');

// Chỉ áp dụng phạm vi cục bộ trong thư mục sách, không kế thừa từ workspace khác.
function loadStyleWhitelist(file) {
  const parent = path.dirname(path.resolve(file));
  const base = path.basename(parent);
  const book = (base === 'chuong') ? path.dirname(parent) : parent;
  try {
    return fs.readFileSync(path.join(book, '.deslop-whitelist'), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .sort((a, b) => b.length - a.length);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function styleSpans(text, whitelist) {
  const spans = [];
  for (const literal of whitelist) {
    for (let at = text.indexOf(literal); at !== -1; at = text.indexOf(literal, at + 1)) {
      spans.push([at, at + literal.length]);
    }
  }
  return spans;
}

function maskStyleText(text, whitelist) {
  const chars = text.split('');
  for (const [start, end] of styleSpans(text, whitelist)) {
    chars.fill(' ', start, end);
  }
  return chars.join('');
}

module.exports = { loadStyleWhitelist, styleSpans, maskStyleText };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help') || args.length === 0) {
    console.log(
      'style-whitelist.js — Module thư viện dùng cho check-ai-patterns.js / normalize-punctuation.js để nạp danh sách miễn trừ .deslop-whitelist cục bộ của sách.\n' +
      'Cách dùng: const { loadStyleWhitelist, maskStyleText } = require("./style-whitelist");'
    );
    process.exit(0);
  }
  console.error('style-whitelist.js là module nội bộ, không hỗ trợ chạy trực tiếp tham số; hãy dùng --help để xem hướng dẫn.');
  process.exit(2);
}

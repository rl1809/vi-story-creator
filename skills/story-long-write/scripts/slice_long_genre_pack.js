#!/usr/bin/env node
'use strict';

/**
 * Bộ cắt gói thể loại truyện dài theo mục (cấu trúc chuẩn v5 năm phần)
 *
 * Đồng bộ với slice-genre-pack.js bên truyện ngắn, tái sử dụng sliceGenrePack / selectedGenreCards
 * từ build_writer_prompt.js để tránh nạp toàn bộ gói thể loại ~5.5K vào ngữ cảnh khi gọi
 * narrative-writer / story-architect / character-designer.
 *
 * Cách dùng:
 *   node skills/story-long-write/scripts/slice_long_genre_pack.js --list [--json]
 *   node skills/story-long-write/scripts/slice_long_genre_pack.js --stage plan|write|character --genre <ten-goi-chinh-thuc> [--no-examples] [--json]
 *   node skills/story-long-write/scripts/slice_long_genre_pack.js --stage plan|write|character --project <thu-muc-truyen> [--no-examples] [--json]
 *   node skills/story-long-write/scripts/slice_long_genre_pack.js --stage plan|write|character --file <duong-dan-goi> [--no-examples] [--json]
 */

const fs = require('fs');
const path = require('path');
const { selectedGenreCards, sliceGenrePack } = require('./build_writer_prompt.js');

const GENRE_DIR = path.resolve(__dirname, '..', 'references', 'genre-styles');
const STAGE_SECTIONS = {
  plan: [1, 2, 3],
  write: [4, 5],
  character: [3],
};

function listGenrePacks(genreDir = GENRE_DIR) {
  if (!fs.existsSync(genreDir)) return [];
  return fs.readdirSync(genreDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map(({ name }) => ({ name: name.slice(0, -3), file: name, path: path.join(genreDir, name) }))
    .sort((a, b) => a.file.localeCompare(b.file, 'vi'));
}

function findGenrePack(selection, packs = listGenrePacks()) {
  const value = String(selection || '').trim().replace(/^`([^`]+)`$/, '$1');
  if (!value) return null;
  const pack = packs.find((c) => value === c.name || value === `references/genre-styles/${c.file}`);
  return pack ? { pack, matched_by: value === pack.name ? 'exact_name' : 'path' } : null;
}

function parseArgs(argv) {
  const opts = { stage: '', genre: '', project: '', file: '', list: false, noExamples: false, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stage' && argv[i + 1]) opts.stage = argv[++i];
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg === '--genre' && argv[i + 1]) opts.genre = argv[++i];
    else if (arg.startsWith('--genre=')) opts.genre = arg.slice('--genre='.length);
    else if (arg === '--project' && argv[i + 1]) opts.project = argv[++i];
    else if (arg.startsWith('--project=')) opts.project = arg.slice('--project='.length);
    else if (arg === '--file' && argv[i + 1]) opts.file = argv[++i];
    else if (arg.startsWith('--file=')) opts.file = arg.slice('--file='.length);
    else if (arg === '--list') opts.list = true;
    else if (arg === '--no-examples') opts.noExamples = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.list && !opts.help) {
    const packs = listGenrePacks().map(({ name }) => name);
    console.log(opts.json ? JSON.stringify({ packs }) : packs.join('\n'));
    return;
  }
  if (opts.help || !STAGE_SECTIONS[opts.stage]) {
    const usage = 'Cách dùng: node slice_long_genre_pack.js --list [--json] hoặc --stage plan|write|character (--genre <ten-goi-chinh-thuc> | --project <thu-muc-truyen> | --file <duong-dan>) [--no-examples] [--json]';
    if (opts.help) {
      console.log(usage);
      process.exit(0);
    }
    console.error(usage);
    process.exit(2);
  }

  let packPath = '';
  let packName = '';
  let matchedBy = 'file';
  if (opts.file) {
    packPath = path.resolve(opts.file);
    if (!fs.existsSync(packPath)) {
      console.error(`Không tìm thấy file gói thể loại: ${packPath}`);
      process.exit(2);
    }
    packName = path.basename(packPath, '.md');
  } else if (opts.genre) {
    const resolved = findGenrePack(opts.genre);
    if (!resolved) {
      console.error(`Tên gói thể loại không hợp lệ: "${opts.genre}". Hãy dùng --list để xem 38 gói truyện dài chính thức; đề tài ngách chọn "truyen-dai-tong-hop".`);
      process.exit(2);
    }
    packPath = resolved.pack.path;
    packName = resolved.pack.name;
    matchedBy = resolved.matched_by;
  } else if (opts.project) {
    const cards = selectedGenreCards(path.resolve(opts.project));
    if (!cards.length) {
      console.error(`Chưa đọc được "Gói thể loại tham chiếu" hợp lệ trong "thiet-lap/dinh-vi-the-loai.md". Hãy dùng --list để xem tên gói chính thức; đề tài ngách chọn "truyen-dai-tong-hop".`);
      process.exit(2);
    }
    packPath = cards[0][0];
    packName = path.basename(packPath, '.md');
    matchedBy = 'project';
  } else {
    console.error('Hãy cung cấp --genre <ten-goi-chinh-thuc>, --project <thu-muc-truyen> hoặc --file <duong-dan>.');
    process.exit(2);
  }

  const rawText = fs.readFileSync(packPath, 'utf8');
  const wantedNums = opts.stage === 'write' && opts.noExamples ? [4] : STAGE_SECTIONS[opts.stage];
  const sliced = sliceGenrePack(rawText, wantedNums);
  if (opts.noExamples && !sliced.sliced) {
    console.error('Gói thể loại không đúng chuẩn 5 phần nên không thể tách riêng ví dụ; phiên chính hãy đọc riêng mục kỹ thuật viết chương.');
    process.exit(2);
  }

  if (opts.json) {
    console.log(JSON.stringify({
      stage: opts.stage,
      pack: packName,
      path: packPath,
      matched_by: matchedBy,
      sliced: sliced.sliced,
      sections: wantedNums,
      char_count: sliced.text.length,
      full_char_count: rawText.length,
      text: sliced.text,
    }, null, 2));
  } else {
    process.stdout.write(sliced.text + '\n');
  }
}

if (require.main === module) main();

module.exports = { listGenrePacks, findGenrePack, STAGE_SECTIONS };

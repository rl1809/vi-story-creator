#!/usr/bin/env node
/**
 * check-outline-copy.js — Phát hiện chép nguyên văn từ dàn ý sang chính văn
 *
 * Vấn đề cần xử lý: dàn ý viết các nút tình tiết thành câu văn hoàn chỉnh nên chính văn
 * chỉ còn việc chép lại, khiến chất lượng bị khóa chặt ở mức dàn ý.
 *
 * Nguyên tắc: chính văn trùng lặp liên tiếp với dàn ý cùng chương > ngưỡng (mặc định 15 từ)
 * sẽ được báo ra — dàn ý chỉ khóa chức năng và kết quả, câu chữ phải viết tại chỗ trong chính văn.
 *
 * Trùng mặt chữ không đồng nghĩa với chép xấu: bảng hệ thống, yêu cầu nhiệm vụ, tên riêng cố định
 * vốn cần giữ nguyên. Do đó script chỉ cung cấp bằng chứng (độ dài và đoạn trùng); việc có viết lại
 * hay không do agent đọc ngữ cảnh để quyết định (nhánh advisory như check-ai-patterns.js).
 * Mục được giữ lại chỉ do phiên chính bổ sung vào mục "Câu thoại giữ nguyên văn" trong dàn ý;
 * subagent không tự sửa dàn ý.
 *
 * Miễn trừ: các câu liệt kê trong "Câu thoại giữ nguyên văn" được phép xuất hiện nguyên từng chữ.
 * Chỉ trừ đúng khoảng khớp của câu neo; phần dư trước và sau vẫn xét theo ngưỡng.
 *
 * Cách dùng:
 *   node check-outline-copy.js <duong-dan-chuong...>                        # tự tìm dàn ý cùng chương; truyện ngắn tìm dan-y-phan.md
 *   node check-outline-copy.js --outline <duong-dan-dan-y> <duong-dan-chuong...>
 *
 * Mã thoát: 0 = sạch hoặc không tự tìm thấy dàn ý nên bỏ qua; 1 = có đoạn trùng cần rà soát;
 *           2 = lỗi tham số, không đọc được đầu vào hoặc lỗi bất thường.
 */

'use strict'
const fs = require('fs')
const path = require('path')

const MIN_RUN = 16 // Ngưỡng phát hiện: trùng liên tiếp >15 từ (tức >=16 từ)
const REPORT_TOP = 8 // Số đoạn trùng tối đa in ra

function readTextFile(p) {
  try {
    const stat = fs.statSync(p)
    if (!stat.isFile()) return { ok: false, reason: 'không phải file thường' }
    return { ok: true, text: fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '') }
  } catch (error) {
    if (error && error.code === 'ENOENT') return { ok: false, reason: 'không tồn tại' }
    if (error && error.code) return { ok: false, reason: `không đọc được (${error.code})` }
    return { ok: false, reason: `không đọc được: ${error instanceof Error ? error.message : String(error)}` }
  }
}

function reportInputError(kind, file, reason) {
  process.stderr.write(`Lỗi: không đọc được ${kind} "${file}": ${reason}.\n`)
}

function reportUsageError(message) {
  process.stderr.write(`Lỗi: ${message}.\n`)
  process.stderr.write('Cách dùng: node check-outline-copy.js [--json] [--outline <duong-dan-dan-y>] <duong-dan-chuong...>\n')
  return 2
}

/** Tách thành mảng từ/tiếng chuẩn hóa (bỏ dấu câu/markdown/chú thích, giữ chữ có dấu tiếng Việt và số) */
function wordsOf(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function wordKey(words) {
  return words.join(' ')
}

// Bản ghi hoàn thành điền sau khi viết không phải nguồn chép.
function stripCompletionRecord(outline) {
  let headingLevel = 0
  let inField = false
  return outline.split('\n').filter((line) => {
    const heading = line.match(/^ {0,3}(#{1,6})[\t ]+(.*)$/)
    if (headingLevel) {
      if (!heading || heading[1].length > headingLevel) return false
      headingLevel = 0
    }
    if (inField) {
      if (!heading && !/^[-*+][\t ]+/.test(line)) return false
      inField = false
    }
    if (heading && /tình hình hoàn thành thực tế/i.test(heading[2])) {
      headingLevel = heading[1].length
      return false
    }
    if (/^[-*+][\t ]+(?:\*\*|__)?tình hình hoàn thành thực tế[^:：]*[:：]/i.test(line)) {
      inField = true
      return false
    }
    return true
  }).join('\n')
}

function extractCommonDeclaredAnchors(outline) {
  const anchors = []
  const m = outline.match(/(?:câu thoại giữ nguyên văn|câu neo nguyên văn)[^:：\n]*[:：]([\s\S]*?)(?=\n[-*+]\s|\n#{1,6}\s|$)/i)
  if (m) {
    for (const line of m[1].split('\n')) {
      const cleaned = wordsOf(
        line.replace(/^\s*[-*+]?\s*(?:\d+[.、)]\s*)?(?:điểm\s*\d+\s*[:：])?/i, '')
      )
      if (cleaned.length >= 2) anchors.push(cleaned)
    }
  }
  return anchors
}

const RANGE_OUTLINE_RE = /^dan-y-chuong-0*(\d+)[-–—~～]0*(\d+)(?:[-_].*)?\.md$/
const SHORT_TABLE_HOOK_HEADER_RE = /\|[^|\n]*(?:điểm dừng cuối phần|nối kết cuối\s*\/\s*móc câu)[^|\n]*\|/i

function extractChapterSlice(text, chapter) {
  const lines = text.split(/\r?\n/)
  const targetRe = new RegExp(`^#{2,3}\\s*Chương\\s*0*${chapter}(?:[:：\\s]|$)`, 'i')
  const anyChapterRe = /^#{2,3}\s*Chương\s*\d+(?:[:：\s]|$)/i
  const start = lines.findIndex((line) => targetRe.test(line))
  if (start === -1) return null
  let end = lines.length
  for (let i = start + 1; i < lines.length; i += 1) {
    if (anyChapterRe.test(lines[i])) {
      end = i
      break
    }
  }
  return lines.slice(start, end).join('\n')
}

function parseProseChapter(proseFile) {
  const base = path.basename(proseFile)
  const m = base.match(/^chuong-0*(\d+)(?:[-_ .]|$)/i) || base.match(/^Chương\s*0*(\d+)(?:[:：\-_ .]|$)/i)
  return m ? Number(m[1]) : null
}

// ── Tách chiến lược giữa dàn ý chương truyện dài và dàn ý phần truyện ngắn ──
const LONG_OUTLINE_STRATEGY = Object.freeze({
  kind: 'long',
  outlineKindName: 'dàn ý chi tiết chương',
  detectLabel: 'Kiểm tra chép nguyên dàn ý',
  findOutline(proseFile) {
    const wanted = parseProseChapter(proseFile)
    if (!wanted) return null
    const dir = path.join(path.dirname(path.dirname(proseFile)), 'dan-y')
    try {
      const entries = fs.readdirSync(dir).sort()
      for (const file of entries) {
        const fm = file.match(/^dan-y-chuong-0*(\d+)(?:_(?!\d+).*|\.(?=md$))\.md$/) || file.match(/^dan-y-chuong-0*(\d+)\.md$/)
        if (fm && Number(fm[1]) === wanted) {
          return { file: path.join(dir, file), chapter: wanted, fromRangeFile: false }
        }
      }
      for (const file of entries) {
        const rm = file.match(RANGE_OUTLINE_RE)
        if (!rm) continue
        const start = Number(rm[1])
        const end = Number(rm[2])
        if (Number.isInteger(start) && Number.isInteger(end) && start <= wanted && wanted <= end) {
          return { file: path.join(dir, file), chapter: wanted, fromRangeFile: true }
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    return null
  },
  prepareOutline(outline, proseFile, outlineFile, discovered) {
    const chapter = discovered ? discovered.chapter : parseProseChapter(proseFile)
    const fromRangeFile = discovered
      ? discovered.fromRangeFile
      : Boolean(chapter && RANGE_OUTLINE_RE.test(path.basename(outlineFile)))
    if (!fromRangeFile || !chapter) return { ok: true, text: outline }
    const slice = extractChapterSlice(outline, chapter)
    if (slice === null) {
      return {
        ok: false,
        reason: 'chapter_slice_not_found',
        skipMessage: `${this.detectLabel}: bỏ qua "${proseFile}" (không tìm thấy mục Chương ${chapter} trong dàn ý dải chương "${path.basename(outlineFile)}").\n`,
      }
    }
    return { ok: true, text: slice }
  },
  extractExtraAnchors(outline) {
    const anchors = []
    // Móc đầu/cuối chương nếu có câu thoại/bảng hệ thống trong ngoặc kép thì được miễn trừ.
    // Móc đầu chương chỉ miễn phần trong ngoặc kép, không miễn lời dẫn dài không ngoặc.
    const hookRe = /^\s*[-*+]\s*\*{0,2}móc\s+(đầu|cuối)\s+chương\*{0,2}\s*[:：]\s*(.+)$/gim
    let hm
    while ((hm = hookRe.exec(outline)) !== null) {
      const kind = hm[1].toLowerCase()
      const rawHook = hm[2]
      const quoted = rawHook.match(/[“「『"【][^”」』"】\n]{2,}[”」』"】]/g)
      if (quoted) {
        for (const q of quoted) {
          const cleaned = wordsOf(q)
          if (cleaned.length >= 2) anchors.push(cleaned)
        }
      } else if (kind === 'cuối') {
        const cleaned = wordsOf(rawHook)
        if (cleaned.length >= 2 && cleaned.length <= 45) anchors.push(cleaned)
      }
    }
    return anchors
  },
  guidance:
    'Đối chiếu từng đoạn với nguyên văn: nếu đúng là chép lời kể từ dàn ý sang chính văn thì viết lại — dàn ý chỉ khóa vai trò và kết quả, câu chữ phải viết tại chỗ; bảng hệ thống, lời thề, nguyên văn hồ sơ, tên riêng cố định có thể giữ. Mục giữ lại do phiên chính bổ sung vào mục "Câu thoại giữ nguyên văn" của dàn ý; subagent chỉ viết lại chính văn hoặc đánh dấu `[Cần rà soát]` trả về, không tự sửa dàn ý.',
})

const SHORT_OUTLINE_STRATEGY = Object.freeze({
  kind: 'short',
  outlineKindName: 'dàn ý phần',
  detectLabel: 'Kiểm tra chép nguyên dàn ý phần',
  findOutline(proseFile) {
    const sibling = path.join(path.dirname(proseFile), 'dan-y-phan.md')
    return fs.existsSync(sibling) ? { file: sibling, chapter: null, fromRangeFile: false } : null
  },
  prepareOutline(outline) {
    return { ok: true, text: outline }
  },
  extractExtraAnchors(outline) {
    const anchors = []
    const outlineLines = outline.split(/\r?\n/)
    let hookColIdx = -1
    for (const line of outlineLines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) {
        if (hookColIdx >= 0) hookColIdx = -1
        continue
      }
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.replace(/\*\*/g, '').replace(/`/g, '').trim())
      if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue
      if (hookColIdx === -1) {
        const idx = cells.findIndex((c) => /^(?:điểm dừng cuối phần|nối kết cuối\s*\/\s*móc câu)$/i.test(c))
        if (idx >= 0) hookColIdx = idx
        continue
      }
      const hookCell = cells[hookColIdx] || ''
      const quoted = hookCell.match(/[“「『"【][^”」』"】\n]{2,}[”」』"】]/g)
      if (quoted) {
        for (const q of quoted) {
          const cleaned = wordsOf(q)
          if (cleaned.length >= 2) anchors.push(cleaned)
        }
      }
    }
    return anchors
  },
  guidance:
    'Đối chiếu từng đoạn với nguyên văn: nếu đúng là chép lời kể từ dàn ý phần sang bản thảo thì viết lại — dàn ý chỉ khóa vai trò và kết quả, câu chữ phải viết tại chỗ; lời thề, nguyên văn mấu chốt, tên riêng cố định có thể giữ. Mục giữ lại do phiên chính ghi dưới dòng "Câu thoại giữ nguyên văn:" trong dan-y-phan.md rồi kiểm tra lại; subagent chỉ viết lại bản thảo hoặc đánh dấu `[Cần rà soát]`, không tự sửa dan-y-phan.md.',
})

function resolveOutlineStrategy(proseFile, outlineFile = null, outlineText = '') {
  if (
    path.basename(proseFile) === 'ban-thao.md' ||
    (outlineFile && path.basename(outlineFile) === 'dan-y-phan.md')
  ) {
    return SHORT_OUTLINE_STRATEGY
  }
  if (parseProseChapter(proseFile) !== null) {
    return LONG_OUTLINE_STRATEGY
  }
  if (outlineText && SHORT_TABLE_HOOK_HEADER_RE.test(outlineText)) {
    return SHORT_OUTLINE_STRATEGY
  }
  return LONG_OUTLINE_STRATEGY
}

function extractAnchors(outline, strategy = LONG_OUTLINE_STRATEGY) {
  const seen = new Set()
  const out = []
  for (const arr of [...extractCommonDeclaredAnchors(outline), ...strategy.extractExtraAnchors(outline)]) {
    const key = wordKey(arr)
    if (!seen.has(key)) {
      seen.add(key)
      out.push(arr)
    }
  }
  return out
}

function findSubarrayIndices(hay, needle) {
  const positions = []
  if (!needle.length || needle.length > hay.length) return positions
  for (let i = 0; i <= hay.length - needle.length; i += 1) {
    let ok = true
    for (let j = 0; j < needle.length; j += 1) {
      if (hay[i + j] !== needle[j]) { ok = false; break }
    }
    if (ok) positions.push(i)
  }
  return positions
}

function arrayContains(hay, needle) {
  return findSubarrayIndices(hay, needle).length > 0
}

/**
 * Định vị chính xác khoảng xuất hiện của câu neo trong mảng từ trùng, cắt bỏ rồi trả về các đoạn còn lại.
 */
function splitByAnchors(fragWords, anchors) {
  if (anchors.some((a) => arrayContains(a, fragWords))) {
    return { rest: [], anchoredLen: fragWords.length }
  }

  const spans = []
  for (const a of anchors) {
    for (const at of findSubarrayIndices(fragWords, a)) {
      spans.push([at, at + a.length])
    }
  }
  if (!spans.length) return { rest: [fragWords], anchoredLen: 0 }

  spans.sort((x, y) => x[0] - y[0])
  const merged = [spans[0]]
  for (const [s, e] of spans.slice(1)) {
    const last = merged[merged.length - 1]
    if (s <= last[1]) last[1] = Math.max(last[1], e)
    else merged.push([s, e])
  }

  const rest = []
  let cursor = 0
  let anchoredLen = 0
  for (const [s, e] of merged) {
    if (s > cursor) rest.push(fragWords.slice(cursor, s))
    anchoredLen += e - s
    cursor = e
  }
  if (cursor < fragWords.length) rest.push(fragWords.slice(cursor))
  return { rest, anchoredLen }
}

function findOutline(proseFile) {
  return resolveOutlineStrategy(proseFile).findOutline(proseFile)
}

function main() {
  const proseFiles = []
  let explicitOutline = null
  let jsonOutput = false
  const argv = process.argv.slice(2)
  let positionalOnly = false
  for (let k = 0; k < argv.length; k++) {
    const arg = argv[k]
    if (!positionalOnly && arg === '--') {
      positionalOnly = true
    } else if (!positionalOnly && (arg === '--help' || arg === '-h')) {
      process.stdout.write('Cách dùng: node check-outline-copy.js [--json] [--outline <duong-dan-dan-y>] <duong-dan-chuong...>\n')
      return 0
    } else if (!positionalOnly && arg === '--json') {
      jsonOutput = true
    } else if (!positionalOnly && arg === '--outline') {
      if (explicitOutline !== null) return reportUsageError('Không được truyền --outline lặp lại')
      const value = argv[k + 1]
      if (!value || value.startsWith('--')) return reportUsageError('--outline thiếu đường dẫn')
      explicitOutline = value
      k++
    } else if (!positionalOnly && arg.startsWith('--')) {
      return reportUsageError(`Tùy chọn không hợp lệ: ${arg}`)
    } else {
      proseFiles.push(arg)
    }
  }
  if (!proseFiles.length) return reportUsageError('Thiếu đường dẫn file chính văn')
  if (
    !explicitOutline &&
    proseFiles.length >= 2 &&
    /^(?:dan-y-phan|dan-y-chuong-.*)\.md$/.test(path.basename(proseFiles[0]))
  ) {
    return reportUsageError(`Tham số đầu tiên "${proseFiles[0]}" là file dàn ý; hãy truyền rõ --outline "${proseFiles[0]}"`)
  }

  let status = 0
  const results = []
  for (const proseFile of proseFiles) {
    const item = checkOne(proseFile, explicitOutline, { quiet: jsonOutput })
    status = Math.max(status, item.status)
    results.push(item)
  }
  if (jsonOutput) {
    process.stdout.write(
      JSON.stringify(
        {
          ok: status === 0,
          status,
          files: results,
        },
        null,
        2
      ) + '\n'
    )
  }
  return status
}

function checkOne(proseFile, explicitOutline, { quiet = false } = {}) {
  const proseResult = readTextFile(proseFile)
  if (!proseResult.ok) {
    if (!quiet) reportInputError('chính văn', proseFile, proseResult.reason)
    return { prose_file: proseFile, outline_file: explicitOutline, status: 2, error: `Không đọc được chính văn "${proseFile}": ${proseResult.reason}` }
  }
  const prose = proseResult.text

  const initialStrategy = resolveOutlineStrategy(proseFile, explicitOutline)
  const discovered = explicitOutline ? null : initialStrategy.findOutline(proseFile)
  const outlineFile = explicitOutline || (discovered ? discovered.file : null)
  const pathStrategy = resolveOutlineStrategy(proseFile, outlineFile)
  if (!outlineFile) {
    if (!quiet) {
      process.stdout.write(`${pathStrategy.detectLabel}: bỏ qua "${proseFile}" (không tự tìm thấy ${pathStrategy.outlineKindName}).\n`)
    }
    return { prose_file: proseFile, outline_file: null, status: 0, skipped: true, reason: 'outline_not_found', hits: [] }
  }
  const outlineResult = readTextFile(outlineFile)
  if (!outlineResult.ok) {
    if (!quiet) {
      reportInputError(
        explicitOutline ? `${pathStrategy.outlineKindName} chỉ định` : `${pathStrategy.outlineKindName} tự tìm thấy`,
        outlineFile,
        outlineResult.reason
      )
    }
    return { prose_file: proseFile, outline_file: outlineFile, status: 2, error: `Không đọc được ${pathStrategy.outlineKindName} "${outlineFile}": ${outlineResult.reason}` }
  }
  const strategy = resolveOutlineStrategy(proseFile, outlineFile, outlineResult.text)
  const prepared = strategy.prepareOutline(outlineResult.text, proseFile, outlineFile, discovered)
  if (!prepared.ok) {
    if (!quiet) process.stdout.write(prepared.skipMessage)
    return { prose_file: proseFile, outline_file: outlineFile, status: 0, skipped: true, reason: prepared.reason, hits: [] }
  }
  const outline = prepared.text

  // Bỏ dòng tiêu đề (# hoặc "Chương N ...") trước khi đối chiếu
  const P = wordsOf(
    prose
      .replace(/^#.*$/gm, '')
      .replace(/^[ \t]*Chương[ \t]+\d+(?:[ \t:：\-][^\n]*)?$/gim, '')
  )
  const O = wordsOf(stripCompletionRecord(outline))
  if (P.length < MIN_RUN || O.length < MIN_RUN) {
    return { prose_file: proseFile, outline_file: outlineFile, status: 0, skipped: false, word_count: P.length, copied_words: 0, copy_rate: 0, hit_count: 0, hits: [], anchored_count: 0, anchored_words: 0 }
  }

  // Dùng Set n-gram độ dài MIN_RUN để tìm nhanh, sau đó xác minh bằng chuỗi ghép khoảng trắng
  const outlineStr = ` ${wordKey(O)} `
  const anchors = extractAnchors(outline, strategy)
  const hasSlice = (startIdx, len) => outlineStr.includes(` ${wordKey(P.slice(startIdx, startIdx + len))} `)

  const hits = []
  let copied = 0
  let anchored = 0
  let anchoredCount = 0
  let i = 0
  while (i < P.length) {
    let best = 0
    if (i + MIN_RUN <= P.length && hasSlice(i, MIN_RUN)) {
      best = MIN_RUN
      let lo = MIN_RUN
      let hi = Math.min(P.length - i, 200)
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        if (hasSlice(i, mid)) {
          best = mid
          lo = mid + 1
        } else hi = mid - 1
      }
    }
    if (best) {
      const fragWords = P.slice(i, i + best)
      const { rest, anchoredLen } = splitByAnchors(fragWords, anchors)
      if (anchoredLen) {
        anchored += anchoredLen
        anchoredCount++
      }
      for (const seg of rest) {
        if (seg.length >= MIN_RUN) {
          hits.push({ frag: wordKey(seg), len: seg.length })
          copied += seg.length
        }
      }
      i += best
    } else i++
  }
  if (!hits.length) {
    if (anchoredCount && !quiet) {
      process.stdout.write(
        `${strategy.detectLabel} (${path.basename(proseFile)}): không có đoạn chép trái phép; ` +
          `có ${anchoredCount} chỗ (${anchored} từ) là câu nguyên văn đã đăng ký.\n`
      )
    }
    return {
      prose_file: proseFile,
      outline_file: outlineFile,
      status: 0,
      skipped: false,
      word_count: P.length,
      copied_words: 0,
      copy_rate: 0,
      hit_count: 0,
      hits: [],
      anchored_count: anchoredCount,
      anchored_words: anchored,
    }
  }

  const rate = ((copied * 100) / P.length).toFixed(1)
  const sortedHits = hits.slice().sort((a, b) => b.len - a.len)
  if (!quiet) {
    const out = [
      `=== ${strategy.detectLabel} (${path.basename(proseFile)}) ===`,
      `Chính văn sau khi bỏ dấu câu có ${P.length} từ, trùng liên tiếp >${MIN_RUN - 1} từ với ${path.basename(outlineFile)} tại ${hits.length} chỗ, tổng ${copied} từ (${rate}%).`,
      strategy.guidance,
    ]
    sortedHits
      .slice(0, REPORT_TOP)
      .forEach((h) => out.push(`  · ${h.len} từ "${h.frag}"`))
    if (hits.length > REPORT_TOP) out.push(`  · ...còn ${hits.length - REPORT_TOP} chỗ khác`)
    if (anchoredCount) out.push(`(Có thêm ${anchoredCount} chỗ / ${anchored} từ là câu nguyên văn đã đăng ký, không tính là chép dàn ý)`)
    process.stdout.write(out.join('\n') + '\n')
  }
  return {
    prose_file: proseFile,
    outline_file: outlineFile,
    status: 1,
    skipped: false,
    word_count: P.length,
    copied_words: copied,
    copy_rate: Number(rate),
    hit_count: hits.length,
    hits: sortedHits.slice(0, REPORT_TOP),
    anchored_count: anchoredCount,
    anchored_words: anchored,
  }
}

try {
  process.exit(main())
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`Lỗi: kiểm tra chép nguyên dàn ý gặp ngoại lệ: ${message}.\n`)
  process.exit(2)
}

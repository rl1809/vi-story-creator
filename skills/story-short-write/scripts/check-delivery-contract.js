#!/usr/bin/env node
/**
 * Trình kiểm tra hợp đồng bàn giao và đếm phần cho story-short-write.
 *
 * Cách dùng:
 *   node scripts/check-delivery-contract.js --json [--strict] \
 *     --min-chars N --max-chars N --sections N [--min-section-chars N] [--check-contract] [project-dir]
 *   node scripts/check-delivery-contract.js --counts [--json] [project-dir-or-file]
 *
 * --check-contract chỉ kiểm tra tham số trước khi viết, không phải nghiệm thu bản thảo.
 * --counts in số từ hiển thị (visible_words_v1) của đoạn dẫn và từng phần mà không cần biên độ bàn giao.
 * Mã thoát: 0 = đạt (cho phép cảnh báo nhẹ trừ khi bật --strict),
 *           1 = có lỗi bàn giao chặn (hoặc cảnh báo nhẹ khi bật --strict),
 *           2 = tham số không hợp lệ.
 *
 * Script này chỉ kiểm tra dung lượng và hình thức hiển thị, không chấm văn phong hay chất lượng truyện.
 */

'use strict'

const fs = require('fs')
const path = require('path')

const MARKERS = [
  { style: 'numeric-heading', pattern: /^###\s*\d+\.?$/ },
  { style: 'chapter-heading', pattern: /^###\s*Chương\s+\d+(?:[\s:–—-].{1,40})?$/i },
  { style: 'zhihu-numeric', pattern: /^\d+\.$/ },
]

const LEAD_SEP_RE = /^(?:(?:…\s*){2,}|(?:\.\s*){3,}|(?:·\s*){3,}|[—\-]{2,}|0?1\.?)$/
const LEAD_HEADING_RE = /^###\s*Đoạn dẫn\s*$/i
const INLINE_LEAD_END_RE = /(?:…{2,}|\.{3,}|·{3,})$/
const DIVIDER_LINE_RE = /^(?:[—\-]{2,}|(?:…\s*){2,}|(?:\.\s*){3,}|(?:·\s*){3,}|[*_=~]{3,})$/
const POV_HEADER_LINE_RE = /^\s*\[[^\]]{1,24}(?:Góc nhìn|Ngoại truyện|Hậu ký|Kết vĩ)(?:[（(][^）)\]]{1,20}[）)])?\]\s*$/i

function readBody(file) {
  try {
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    return { ok: text.trim().length > 0, text }
  } catch (error) {
    return { ok: false, text: '', error: error.message }
  }
}

function visibleChars(text) {
  // Trong vi-story-creator, đơn vị chuẩn của bản thảo tiếng Việt là số từ (tách theo khoảng trắng sau khi loại dấu câu).
  const cleaned = String(text || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim()
  return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0
}

function markerFor(line) {
  const trimmed = line.trim()
  return MARKERS.find((entry) => entry.pattern.test(trimmed)) || null
}

function isStructuralNonProse(trimmed) {
  return /^#{1,6}\s/.test(trimmed) || LEAD_HEADING_RE.test(trimmed) || /^-{3,}$/.test(trimmed) || /^[*_]{3,}$/.test(trimmed)
}

function stripHtmlCommentsFromLines(rawLines) {
  const unclosed = new Set()
  for (;;) {
    const out = []
    let open = false
    let openedAt = null
    rawLines.forEach((raw, index) => {
      let text = ''
      let cursor = 0
      while (cursor < raw.length) {
        if (open) {
          const close = raw.indexOf('-->', cursor)
          if (close === -1) {
            cursor = raw.length
            break
          }
          cursor = close + 3
          open = false
          continue
        }
        const start = raw.indexOf('<!--', cursor)
        if (start === -1) {
          text += raw.slice(cursor)
          break
        }
        text += raw.slice(cursor, start)
        cursor = start + 4
        const key = `${index}:${start}`
        if (unclosed.has(key)) continue
        open = true
        openedAt = key
      }
      out.push(text)
    })
    if (!(open && openedAt !== null)) return out
    unclosed.add(openedAt)
  }
}

/**
 * Trích xuất dấu phân phần. Khi dùng tiêu đề chương (`### Chương N`),
 * dòng `1.` đứng riêng bên trong Phần 1 được xem là dấu ngắt đoạn dẫn nhúng thay vì dấu xung đột.
 */
function extractMarkers(lines) {
  const raw = lines
    .map((line, index) => ({ line: index + 1, marker: markerFor(line), text: line.trim() }))
    .filter((entry) => entry.marker)

  const outerStyle = ['chapter-heading', 'numeric-heading'].find(
    (style) => raw.filter((e) => e.marker.style === style).length >= 2
  )
  if (outerStyle) {
    const outerMarkers = raw.filter((e) => e.marker.style === outerStyle)
    const firstChLine = outerMarkers[0].line
    const secondChLine = outerMarkers[1].line
    const nonOuter = raw.filter((e) => e.marker.style !== outerStyle)
    const allInnerZhihu = nonOuter.length > 0 && nonOuter.every((e) => e.marker.style === 'zhihu-numeric')
    if (allInnerZhihu) {
      const onlyLeadSep = nonOuter.length === 1 && nonOuter[0].text === '1.'
        && nonOuter[0].line > firstChLine && nonOuter[0].line < secondChLine
      const innerSeq = nonOuter.every((e, i) => Number(e.text.match(/\d+/)[0]) === i + 1)
      if (onlyLeadSep || innerSeq) return outerMarkers
    }
  }
  return raw
}

function isBareBookTitleLine(trimmed, index) {
  return index <= 2 && /^《[^》]{1,60}》$/.test(trimmed)
}

function detectLead(cleanLines, markers) {
  if (markers.length < 1) {
    return { placement: 'none', chars: 0, separator: null, separatorLine: null, leadText: '', sec1StartIdx: null }
  }
  const preLines = []
  for (let i = 0; i < markers[0].line - 1; i++) {
    const trimmed = cleanLines[i].trim()
    if (!trimmed || isStructuralNonProse(trimmed) || DIVIDER_LINE_RE.test(trimmed)) continue
    if (isBareBookTitleLine(trimmed, i) && preLines.length === 0) continue
    preLines.push(trimmed)
  }
  const preChars = visibleChars(preLines.join('\n'))
  if (preChars > 0) {
    return {
      placement: 'before-first-marker',
      chars: preChars,
      separator: markers[0].text,
      separatorLine: markers[0].line,
      leadText: preLines.join('\n'),
      sec1StartIdx: markers[0].line,
    }
  }

  const sec1End = markers.length >= 2 ? markers[1].line - 1 : cleanLines.length
  const hasLaterProse = (afterIdx) => {
    for (let j = afterIdx + 1; j < sec1End; j++) {
      const t = cleanLines[j].trim()
      if (t && !isStructuralNonProse(t) && !DIVIDER_LINE_RE.test(t)) return true
    }
    return false
  }
  let embeddedChars = 0
  let seenProse = false
  const embeddedLines = []
  for (let i = markers[0].line; i < sec1End; i++) {
    const trimmed = cleanLines[i].trim()
    if (!trimmed || isStructuralNonProse(trimmed)) continue
    if (seenProse && LEAD_SEP_RE.test(trimmed)) {
      if (embeddedChars > 0 && embeddedChars <= 1500) {
        return {
          placement: 'ch1-top-embedded',
          chars: embeddedChars,
          separator: trimmed,
          separatorLine: i + 1,
          leadText: embeddedLines.join('\n'),
          sec1StartIdx: i + 1,
        }
      }
      break
    }
    if (DIVIDER_LINE_RE.test(trimmed)) continue
    seenProse = true
    const inlineEnd = trimmed.match(INLINE_LEAD_END_RE)
    embeddedLines.push(trimmed)
    embeddedChars += visibleChars(trimmed)
    if (inlineEnd && embeddedChars > 0 && embeddedChars <= 1500 && hasLaterProse(i)) {
      return {
        placement: 'ch1-top-embedded',
        chars: embeddedChars,
        separator: inlineEnd[0],
        separatorLine: null,
        leadText: embeddedLines.join('\n'),
        sec1StartIdx: i + 1,
      }
    }
    if (embeddedChars > 1600) break
  }

  return { placement: 'none', chars: 0, separator: null, separatorLine: null, leadText: '', sec1StartIdx: null }
}

/**
 * Phát hiện lặp nguyên văn giữa đoạn dẫn và phần mở đầu Phần 1.
 * Bỏ khoảng trắng và dấu câu để các chỉnh sửa dấu nhẹ không che giấu việc chép lại.
 */
function findLeadRewind(leadText, sec1HeadText, minRun = 24) {
  const leadNorm = Array.from(String(leadText || '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase())
  const secNorm = Array.from(String(sec1HeadText || '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase())
  if (leadNorm.length < minRun || secNorm.length < minRun) return null
  const leadStr = leadNorm.join('')
  const secStr = secNorm.join('')
  const indexMap = new Map()
  for (let j = 0; j <= secNorm.length - minRun; j++) {
    const gram = secStr.slice(j, j + minRun)
    if (!indexMap.has(gram)) indexMap.set(gram, [])
    indexMap.get(gram).push(j)
  }
  let bestLen = 0
  let bestStart = -1
  for (let i = 0; i <= leadNorm.length - minRun; i++) {
    const gram = leadStr.slice(i, i + minRun)
    const hits = indexMap.get(gram)
    if (!hits) continue
    for (const j of hits) {
      let k = minRun
      while (i + k < leadNorm.length && j + k < secNorm.length && leadNorm[i + k] === secNorm[j + k]) {
        k++
      }
      if (k > bestLen) {
        bestLen = k
        bestStart = i
      }
    }
  }
  if (bestLen < minRun) return null
  const excerpt = leadNorm.slice(bestStart, Math.min(bestStart + bestLen, bestStart + 45)).join('')
  return { length: bestLen, excerpt }
}

const ONOMATOPOEIA_EM_DASH_RE = /^(?:bùm|rầm|ầm|bốp|keng|cạch|tách|roẹt|vù|ào|tíc\s*tắc)+[—-]+[!?.,…]*$/i

function countNarrationEmDashes(bodyLines) {
  const speechRe = /(?:“[^”\n]*”|"[^"\n]*"|\[[^\]]*\])/g
  let count = 0
  for (const { line } of bodyLines) {
    if (DIVIDER_LINE_RE.test(line)) continue
    if (ONOMATOPOEIA_EM_DASH_RE.test(line.trim())) continue
    const narration = line.replace(speechRe, '')
    const matches = narration.match(/(?<!—)——(?!—)|(?<!—)—(?!—)/g)
    if (matches) count += matches.length
  }
  return count
}

function detectPaywallSection(project) {
  for (const name of ['thiet-lap.md', 'the-loai-va-dan-y.md']) {
    const file = path.join(project, name)
    if (!fs.existsSync(file)) continue
    try {
      const text = fs.readFileSync(file, 'utf8')
      const match = text.match(/Điểm trả phí\s*[：:]\s*(?:cuối\s*)?phần\s*(\d+)/i)
      if (match) return { section: Number(match[1]), source: name }
    } catch {
      // bỏ qua file tùy chọn không đọc được
    }
  }
  const outlineFile = path.join(project, 'dan-y-phan.md')
  if (fs.existsSync(outlineFile)) {
    try {
      const lines = fs.readFileSync(outlineFile, 'utf8').split(/\r?\n/)
      let inTable = false
      let rowIndex = 0
      const hits = []
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) {
          if (inTable && rowIndex > 0) break
          continue
        }
        const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim())
        if (!inTable) {
          if (cells[0] === 'Vị trí trong toàn truyện' || cells[0] === 'Đoạn cấu trúc / Vai trò 5 đoạn') inTable = true
          continue
        }
        if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue
        rowIndex++
        if (/điểm trả phí|paywall/i.test(trimmed)) hits.push(rowIndex)
      }
      if (hits.length === 1) return { section: hits[0], source: 'dan-y-phan.md' }
    } catch {
      // bỏ qua file tùy chọn không đọc được
    }
  }
  return { section: null, source: null }
}

function detectTargetChars(project) {
  if (!project) return null
  for (const name of ['thiet-lap.md', 'the-loai-va-dan-y.md']) {
    const file = path.join(project, name)
    if (!fs.existsSync(file)) continue
    try {
      const text = fs.readFileSync(file, 'utf8')
      const match = text.match(/Số từ mục tiêu\s*[：:]\s*(\d+)(?:\s*[-–—~～]\s*(\d+))?/i)
      if (match) {
        const low = Number(match[1])
        const high = match[2] ? Number(match[2]) : low
        if (low >= 1000 && high >= low) return Math.round((low + high) / 2)
      }
    } catch {
      // bỏ qua file tùy chọn không đọc được
    }
  }
  return null
}

function collectBodyLines(cleanLines, markers, lead) {
  const excludedLines = new Set(markers.map((entry) => entry.line - 1))
  if (lead.placement === 'ch1-top-embedded' && lead.separatorLine) {
    excludedLines.add(lead.separatorLine - 1)
  }
  return cleanLines
    .map((line, index) => ({ line: line.trim(), index }))
    .filter(({ line, index }) => (
      line !== ''
      && !excludedLines.has(index)
      && !isStructuralNonProse(line)
      && !DIVIDER_LINE_RE.test(line)
      && !isBareBookTitleLine(line, index)
    ))
}

function analyzeDialogue(bodyLines) {
  let quotedChars = 0
  let bracketChars = 0
  let dialogueSpans = 0
  let longDialogue45 = 0
  const speechRe = /(“[^”\n]*”|"[^"\n]*")|(\[[^\]]*\])/g
  for (const { line } of bodyLines) {
    const isPovHeader = POV_HEADER_LINE_RE.test(line)
    let m
    speechRe.lastIndex = 0
    while ((m = speechRe.exec(line)) !== null) {
      if (m[1]) {
        const inner = m[1].slice(1, -1)
        const len = visibleChars(inner)
        const wordLen = inner.trim().split(/\s+/).filter(Boolean).length
        quotedChars += len
        dialogueSpans++
        if (wordLen >= 45) longDialogue45++
      } else if (m[2] && !isPovHeader) {
        bracketChars += visibleChars(m[2].slice(1, -1))
      }
    }
  }
  return {
    quotedChars,
    bracketChars,
    speechChars: quotedChars + bracketChars,
    dialogueSpans,
    longDialogue45,
    longDialogue45Ratio: dialogueSpans === 0 ? 0 : Number((longDialogue45 / dialogueSpans).toFixed(4)),
  }
}

function computeMedian(lengths) {
  if (lengths.length === 0) return 0
  const sorted = [...lengths].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  return Number(median.toFixed(1))
}

function countSections(text, projectDir = null) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '\n').split('\n')
  const cleanLines = stripHtmlCommentsFromLines(lines)
  const markers = extractMarkers(lines)
  const lead = detectLead(cleanLines, markers)
  const bodyLines = collectBodyLines(cleanLines, markers, lead)

  const sections = markers.map((entry, index) => {
    const start = entry.line
    const end = index + 1 < markers.length ? markers[index + 1].line - 1 : cleanLines.length
    const secBody = bodyLines.filter((b) => b.index >= start && b.index < end)
    const secLines = secBody.length
    const secBodyChars = secBody.reduce((sum, b) => sum + visibleChars(b.line), 0)
    const avgChars = secLines > 0 ? Number((secBodyChars / secLines).toFixed(1)) : 0
    return { section: index + 1, marker: entry.text, chars: secBodyChars, lines: secLines, avg_chars: avgChars }
  })

  const paraLengths = bodyLines.map(({ line }) => visibleChars(line)).filter((len) => len > 0)
  const bodyChars = paraLengths.reduce((sum, len) => sum + len, 0)
  const medianParaChars = computeMedian(paraLengths)
  const avgParaChars = paraLengths.length > 0 ? Number((bodyChars / paraLengths.length).toFixed(1)) : 0
  const short30Ratio = paraLengths.length > 0
    ? Number((paraLengths.filter((len) => len <= 25).length / paraLengths.length).toFixed(4))
    : 0
  const paragraphRhythmHint = paraLengths.length >= 20 && short30Ratio > 0.85
    ? `Tỷ lệ đoạn ngắn ≤25 từ là ${(short30Ratio * 100).toFixed(1)}%, hơi vụn; khi dựng cảnh, đối chất hay kê chi tiết nên giữ mạch 35–65 từ cho liền hơi.`
    : null
  const dialogue = analyzeDialogue(bodyLines)

  const paywallInfo = projectDir ? detectPaywallSection(projectDir) : { section: null, source: null }
  const targetChars = projectDir ? detectTargetChars(projectDir) : null
  let paywallPreviewRatio = null
  if (paywallInfo.section !== null && paywallInfo.section >= 1 && paywallInfo.section <= markers.length && bodyChars > 0) {
    const endLineIdx = paywallInfo.section < markers.length ? markers[paywallInfo.section].line - 1 : cleanLines.length
    const cumBodyChars = bodyLines
      .filter(({ index }) => index < endLineIdx)
      .reduce((sum, { line }) => sum + visibleChars(line), 0)
    const denom = (targetChars && bodyChars < targetChars * 0.85) ? targetChars : bodyChars
    paywallPreviewRatio = Number((cumBodyChars / denom).toFixed(4))
  }

  const totalChars = visibleChars(text)
  const preMarkerLeadChars = lead.placement === 'before-first-marker' ? lead.chars : 0
  const denseSections = sections
    .filter((s) => s.lines > 0 && s.avg_chars > 140)
    .map((s) => ({ section: s.section, lines: s.lines, avg_chars: s.avg_chars }))
  return {
    total_chars: totalChars,
    raw_visible_chars: totalChars,
    body_chars: bodyChars,
    lead_chars: lead.chars,
    lead_placement: lead.placement,
    pre_marker_lead_chars: preMarkerLeadChars,
    median_para_chars: medianParaChars,
    avg_para_chars: avgParaChars,
    short_30_ratio: short30Ratio,
    paragraph_rhythm_hint: paragraphRhythmHint,
    long_dialogue_45_ratio: dialogue.longDialogue45Ratio,
    paywall_preview_ratio: paywallPreviewRatio,
    section_count: sections.length,
    dense_sections: denseSections,
    sections,
  }
}

function makeCheck(id, ok, evidence, expected, repair, severity = 'blocking') {
  return {
    id,
    ok,
    severity,
    file: 'ban-thao.md',
    evidence,
    expected,
    references: ['SKILL.md'],
    repair,
  }
}

function verify(projectDir, contract, options = {}) {
  const strict = Boolean(options && options.strict)
  const project = path.resolve(projectDir)
  const bodyFile = path.join(project, 'ban-thao.md')
  const bodyRead = readBody(bodyFile)
  const checks = []

  checks.push(makeCheck(
    'delivery.body-readable',
    bodyRead.ok,
    bodyRead.ok ? 'ban-thao.md tồn tại và có nội dung' : (bodyRead.error || 'ban-thao.md đang rỗng'),
    'Thư mục dự án phải có file ban-thao.md không rỗng',
    'Chỉ tạo bù hoặc khôi phục ban-thao.md; không sửa thiết lập và dàn ý.',
    'blocking'
  ))
  if (!bodyRead.ok) return report(project, contract, checks, { strict })

  const lines = bodyRead.text.replace(/\r\n?/g, '\n').replace(/\n+$/, '\n').split('\n')

  const placeholderLines = []
  lines.forEach((line, index) => {
    if (/\{[^}\n]*\}/.test(line)) placeholderLines.push(index + 1)
  })
  checks.push(makeCheck(
    'delivery.no-template-placeholders',
    placeholderLines.length === 0,
    placeholderLines.length
      ? `Bản thảo còn placeholder {} chưa điền (dòng: ${placeholderLines.join(', ')})`
      : 'Bản thảo không còn placeholder {} chưa điền',
    'Bản thảo không được để sót placeholder mẫu {}',
    'Chỉ thay placeholder {} ở các dòng được báo, không sửa phần chính văn khác.',
    'blocking'
  ))

  const cleanLines = stripHtmlCommentsFromLines(lines)
  const markers = extractMarkers(lines)
  const leadInfo = detectLead(cleanLines, markers)
  const bodyLines = collectBodyLines(cleanLines, markers, leadInfo)
  const paraLengths = bodyLines.map(({ line }) => visibleChars(line)).filter((len) => len > 0)
  const bodyChars = paraLengths.reduce((sum, len) => sum + len, 0)

  const actual = visibleChars(bodyRead.text)
  const hardFloorChars = Math.ceil(contract.minChars * 0.5)
  const catastrophicUnderLength = actual < contract.minChars * 0.5
  const inRange = actual >= contract.minChars && actual <= contract.maxChars
  checks.push({
    ...makeCheck(
      'delivery.visible-chars',
      inRange,
      `Ký tự Unicode hiển thị: ${actual} (raw_visible_chars=${actual}, body_chars=${bodyChars})` + (catastrophicUnderLength ? ` (dưới 50% ngưỡng tối thiểu: ${hardFloorChars})` : ''),
      `Yêu cầu ${contract.minChars}-${contract.maxChars} từ (ngưỡng cứng ≥ ${hardFloorChars} từ)`,
      catastrophicUnderLength
        ? 'Bản thảo hụt quá nửa ngưỡng tối thiểu, cần viết bù đầy đủ các cảnh còn thiếu trước khi bàn giao.'
        : (actual < contract.minChars
          ? 'Rà độ dài: nếu cần đủ chỉ tiêu, chỉ mở rộng hành động, hệ quả hoặc đối thoại của các nút tình tiết sẵn có, không đẻ thêm tuyến phụ.'
          : 'Rà độ dài: nếu cần rút gọn, chỉ cắt giải thích lặp và đoạn chuyển cảnh không chức năng, giữ nguyên bằng chứng và thanh toán cao trào.'),
      catastrophicUnderLength ? 'blocking' : 'advisory'
    ),
    actual_chars: actual,
    hard_floor_chars: hardFloorChars,
  })

  const sectionCounts = markers.map((entry, index) => {
    const start = entry.line
    const end = index + 1 < markers.length ? markers[index + 1].line - 1 : cleanLines.length
    const secBody = bodyLines.filter((b) => b.index >= start && b.index < end)
    const secLines = secBody.length
    const secBodyChars = secBody.reduce((sum, b) => sum + visibleChars(b.line), 0)
    const avgChars = secLines > 0 ? Number((secBodyChars / secLines).toFixed(1)) : 0
    return { section: index + 1, marker: entry.text, chars: secBodyChars, lines: secLines, avg_chars: avgChars }
  })

  checks.push(makeCheck(
    'delivery.section-count',
    markers.length === contract.sections,
    `Nhận diện ${markers.length} dấu phân phần: ${markers.map((entry) => entry.text).join(', ') || 'không có'}`,
    `Nên có đúng ${contract.sections} phần`,
    'Rà lại số phần: nếu đánh thiếu hoặc thừa tiêu đề phần thì sửa; nếu chủ đích gộp/tách và số thứ tự liên tục thì xác nhận giữ nguyên.',
    'advisory'
  ))

  if (contract.minSectionChars != null) {
    for (const [index, entry] of markers.entries()) {
      const count = sectionCounts[index].chars
      checks.push({
        ...makeCheck(
          'delivery.section-min-chars',
          count >= contract.minSectionChars,
          `${entry.text} có ${count} từ`,
          `Mỗi phần nên đạt tối thiểu ${contract.minSectionChars} từ (không tính dòng tiêu đề phần)`,
          `Rà lại dung lượng phần ${index + 1}: nếu quá vội thì bồi thêm hành động, hệ quả hoặc đối thoại; nếu cố ý viết nhịp nhanh thì giữ nguyên.`,
          'advisory'
        ),
        section: index + 1,
        actual_chars: count,
      })
    }
  }
  const styles = new Set(markers.map((entry) => entry.marker.style))
  checks.push(makeCheck(
    'delivery.section-style',
    markers.length > 0 && styles.size === 1,
    markers.length ? `Kiểu tiêu đề phần: ${Array.from(styles).join(', ')}` : 'Không tìm thấy dấu phân phần hợp lệ',
    'Toàn truyện nên thống nhất một kiểu đánh dấu phần (### 1. / ### Chương N / 1.)',
    'Chỉ chỉnh dòng tiêu đề phần cho thống nhất, không sửa nội dung chính văn.',
    'advisory'
  ))

  const numericSequence = markers.map((entry) => {
    const match = entry.text.match(/\d+/)
    return match ? Number(match[0]) : null
  })
  const sequenceOk = markers.length > 0 && (
    numericSequence.every((number) => number !== null)
      ? numericSequence.every((number, index) => number === index + 1)
      : new Set(markers.map((entry) => entry.text)).size === markers.length
  )
  checks.push(makeCheck(
    'delivery.section-sequence',
    sequenceOk,
    `Thứ tự phần: ${markers.map((entry) => entry.text).join(', ') || 'không có'}`,
    'Số phần phải tăng liên tục từ 1; tiêu đề không được trùng',
    'Chỉ sửa số thứ tự ở dòng tiêu đề phần, không sửa nội dung chính văn.',
    'blocking'
  ))

  const markerLines = new Set(markers.map((entry) => entry.line - 1))
  const blankAllowedNeighbors = new Set(markerLines)
  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (LEAD_HEADING_RE.test(trimmed) || POV_HEADER_LINE_RE.test(trimmed)) {
      blankAllowedNeighbors.add(index)
    }
  })
  const invalidBlankLines = []
  for (let index = 0; index < lines.length; index++) {
    if (lines[index].trim() !== '') continue
    const isEdge = index === 0 || index === lines.length - 1
    const touchesAllowed = blankAllowedNeighbors.has(index - 1) || blankAllowedNeighbors.has(index + 1)
    if (!isEdge && !touchesAllowed) invalidBlankLines.push(index + 1)
  }
  checks.push(makeCheck(
    'delivery.blank-lines',
    invalidBlankLines.length === 0,
    invalidBlankLines.length
      ? `Dòng trống giữa các đoạn chính văn: ${invalidBlankLines.join(', ')}`
      : 'Không có dòng trống thừa giữa các đoạn chính văn',
    'Chỉ nên đặt dòng trống ở đầu/cuối file, cạnh tiêu đề phần, ### Đoạn dẫn hoặc nhãn [Góc nhìn ...]',
    'Rà lại các dòng trống thừa nếu nền tảng yêu cầu xuống dòng liền mạch; nếu cố ý ngắt cảnh thì có thể giữ nguyên.',
    'advisory'
  ))

  let paraRhythmOk = true
  let paraRhythmEvidence = 'Bản thảo chưa có đoạn nội dung'
  if (paraLengths.length > 0) {
    const median = computeMedian(paraLengths)
    const shortRatio = paraLengths.filter((len) => len <= 25).length / paraLengths.length
    const over320Count = paraLengths.filter((len) => len > 90).length
    const over320Ratio = over320Count / paraLengths.length
    paraRhythmOk = median <= 130 && over320Ratio <= 0.05
    paraRhythmEvidence = `Tổng ${paraLengths.length} đoạn, trung vị ${median} từ, đoạn ≤25 từ ${(shortRatio * 100).toFixed(1)}%, đoạn >90 từ ${over320Count} đoạn (${(over320Ratio * 100).toFixed(1)}%)`
  }
  checks.push(makeCheck(
    'delivery.short-para-rhythm',
    paraRhythmOk,
    paraRhythmEvidence,
    'Nên giữ độ dài đoạn trung vị ≤40 từ và đoạn >90 từ ≤5% để dễ đọc trên điện thoại',
    'Tách các đoạn quá dài trộn nhiều hành động/thông tin theo từng nhịp cảnh hoặc câu đơn; có thể giữ nguyên đoạn suy luận/cảm xúc cố ý dài.',
    'advisory'
  ))

  let dialogueOk = true
  let dialogueEvidence = 'Bản thảo dưới 450 từ, bỏ qua kiểm tra tỷ lệ đối thoại'
  let longDialogueOk = true
  let longDialogueEvidence = 'Bản thảo dưới 450 từ, bỏ qua kiểm tra thoại dài'
  if (bodyChars >= 600) {
    const dial = analyzeDialogue(bodyLines)
    const dialogueRatio = dial.speechChars / bodyChars
    dialogueOk = dialogueRatio >= 0.15
    dialogueEvidence = dial.bracketChars > 0
      ? `Thoại trong ngoặc kép ${dial.quotedChars} + nội tâm/bình luận [] ${dial.bracketChars} (tổng ${dial.speechChars}/${bodyChars} từ, ${(dialogueRatio * 100).toFixed(1)}%)`
      : `Thoại trong ngoặc kép ${dial.quotedChars}/${bodyChars} từ (${(dialogueRatio * 100).toFixed(1)}%)`
    if (dial.dialogueSpans >= 5) {
      longDialogueOk = dial.longDialogue45Ratio <= 0.35
      longDialogueEvidence = `Thoại dài (≥45 từ) ${dial.longDialogue45}/${dial.dialogueSpans} lượt (${(dial.longDialogue45Ratio * 100).toFixed(1)}%)`
    } else {
      longDialogueEvidence = `Chưa đủ 5 lượt thoại (${dial.dialogueSpans} lượt), bỏ qua kiểm tra thoại dài`
    }
  }
  checks.push(makeCheck(
    'delivery.short-dialogue-share',
    dialogueOk,
    dialogueEvidence,
    'Truyện ngắn xung đột mạnh nên để thoại đẩy mạch (ngưỡng nhắc mềm ≥15%); dòng độc thoại/trinh thám có thể thấp hơn',
    'Nếu mạch truyện đang nặng kể lại xung đột bằng lời dẫn, chuyển thành đối chất trực tiếp; nếu cố ý viết độc thoại ngôi thứ nhất thì xác nhận giữ nguyên.',
    'advisory'
  ))
  checks.push(makeCheck(
    'delivery.short-long-dialogue',
    longDialogueOk,
    longDialogueEvidence,
    'Nên giữ tỷ lệ thoại dài ≥45 từ dưới 35%, tránh để nhân vật đọc diễn văn liền một hơi',
    'Cắt thoại dài thành hỏi đáp ngắn hoặc chèn hành động, ngắt lời và phản ứng khuôn mặt vào giữa.',
    'advisory'
  ))

  let emDashOk = true
  let emDashEvidence = 'Bản thảo dưới 450 từ, bỏ qua kiểm tra dấu gạch ngang'
  if (bodyChars >= 600) {
    const narrationEmDash = countNarrationEmDashes(bodyLines)
    const perK = (narrationEmDash / bodyChars) * 1000
    const per10k = perK * 10
    emDashOk = narrationEmDash < 6 || perK < 1.0
    emDashEvidence = `Dấu gạch ngang trong lời dẫn: ${narrationEmDash} chỗ (~${per10k.toFixed(1)}/10.000 từ)`
  }
  checks.push(makeCheck(
    'delivery.short-em-dash',
    emDashOk,
    emDashEvidence,
    'Lời dẫn truyện ngắn nên hạn chế lạm dụng dấu gạch ngang (nhắc khi ≥6 chỗ và ≥1.8/1.000 từ)',
    'Tách các chỗ giải thích bằng dấu gạch ngang thành hai câu gọn hoặc bỏ phần giải thích thừa.',
    'advisory'
  ))

  let leadOk = true
  let leadEvidence = 'Dưới 2 phần hoặc chưa có nội dung, bỏ qua kiểm tra đoạn dẫn'
  if (markers.length >= 2 && bodyChars > 0) {
    const leadChars = leadInfo.chars
    leadOk = leadChars > 0 && leadChars <= 1500
    if (leadChars === 0) {
      leadEvidence = 'Thiếu đoạn dẫn trước tiêu đề phần đầu tiên (0 từ)'
    } else if (leadInfo.placement === 'ch1-top-embedded') {
      leadEvidence = `Đoạn dẫn nhúng đầu phần 1: ${leadChars} từ (dấu ngắt: ${leadInfo.separator})`
    } else {
      leadEvidence = `Đoạn dẫn trước tiêu đề phần đầu tiên: ${leadChars} từ`
    }
  }
  checks.push(makeCheck(
    'delivery.short-lead-present',
    leadOk,
    leadEvidence,
    'Truyện ngắn nhiều phần nên có đoạn dẫn mở màn vào thẳng vấn đề (1–600 từ)',
    'Nếu nền tảng cần đoạn dẫn mở đầu, bổ sung đoạn dẫn ngắn gọn trước tiêu đề phần 1 (hoặc nhúng đầu phần 1 trước dấu ngắt).',
    'advisory'
  ))

  let rewindOk = true
  let rewindEvidence = 'Không có đoạn dẫn hoặc phần 1, bỏ qua kiểm tra lặp mở đầu'
  if (leadInfo.chars > 0 && leadInfo.sec1StartIdx !== null && markers.length >= 1) {
    const sec1End = markers.length >= 2 ? markers[1].line - 1 : cleanLines.length
    const sec1HeadLines = []
    let collected = 0
    for (let i = leadInfo.sec1StartIdx; i < sec1End && collected < 1200; i++) {
      const trimmed = cleanLines[i].trim()
      if (!trimmed || isStructuralNonProse(trimmed) || DIVIDER_LINE_RE.test(trimmed)) continue
      sec1HeadLines.push(trimmed)
      collected += visibleChars(trimmed)
    }
    const sec1HeadText = Array.from(sec1HeadLines.join('\n')).slice(0, 1400).join('')
    const rewind = findLeadRewind(leadInfo.leadText, sec1HeadText, 28)
    if (rewind) {
      rewindOk = false
      rewindEvidence = `Đoạn dẫn và phần mở đầu Phần 1 bị lặp nguyên câu ${rewind.length} ký tự ("${rewind.excerpt}")`
    } else {
      rewindEvidence = 'Đoạn dẫn và mở đầu Phần 1 nối tiếp thẳng, không lặp nguyên câu'
    }
  }
  checks.push(makeCheck(
    'delivery.short-lead-rewind',
    rewindOk,
    rewindEvidence,
    'Phần 1 nên nối tiếp trực tiếp từ đoạn dẫn, tránh chép lại nguyên câu ≥28 ký tự',
    'Xóa câu mở đầu Phần 1 bị lặp lại từ đoạn dẫn; đi thẳng vào diễn biến tiếp theo hoặc tăng mức cược.',
    'advisory'
  ))

  const paywallInfo = detectPaywallSection(project)
  let paywallRatioOk = true
  let paywallRatioEvidence = 'Chưa khai báo phần điểm trả phí, bỏ qua kiểm tra tỷ lệ thực tế'
  if (paywallInfo.section !== null && markers.length >= 2 && bodyChars > 0) {
    if (paywallInfo.section < 1 || paywallInfo.section > markers.length) {
      paywallRatioOk = false
      paywallRatioEvidence = `${paywallInfo.source} khai báo điểm trả phí ở phần ${paywallInfo.section}, nhưng bản thảo chỉ nhận diện ${markers.length} phần`
    } else {
      const endLineIdx = paywallInfo.section < markers.length ? markers[paywallInfo.section].line - 1 : cleanLines.length
      const cumBodyChars = bodyLines
        .filter(({ index }) => index < endLineIdx)
        .reduce((sum, { line }) => sum + visibleChars(line), 0)
      const ratio = Number((cumBodyChars / bodyChars).toFixed(4))
      paywallRatioOk = ratio >= 0.30 && ratio <= 0.45
      paywallRatioEvidence = `${paywallInfo.source} khai báo điểm trả phí cuối phần ${paywallInfo.section}: thực tế lũy kế ${cumBodyChars}/${bodyChars} từ (${(ratio * 100).toFixed(1)}%)`
    }
  }
  checks.push(makeCheck(
    'delivery.short-paywall-ratio',
    paywallRatioOk,
    paywallRatioEvidence,
    'Nên đặt điểm trả phí ở khoảng 30%–45% dung lượng chính văn thực tế',
    'Rà lại độ dài đoạn miễn phí: nếu cao quá thì nén mở đầu hoặc đẩy điểm ngắt lên sớm; nếu thấp quá thì bồi thêm mức cược trước điểm ngắt.',
    'advisory'
  ))

  return report(project, contract, checks, {
    strict,
    sectionCounts,
    leadChars: leadInfo.chars,
    leadPlacement: leadInfo.placement,
    totalChars: actual,
    bodyChars,
    rawVisibleChars: actual,
  })
}

function toScopeItem(item) {
  return {
    id: item.id,
    severity: item.severity,
    file: item.file,
    evidence: item.evidence,
    expected: item.expected,
    references: item.references,
    repair: item.repair,
    ...(item.section === undefined ? {} : { section: item.section, actual_chars: item.actual_chars }),
    ...(item.section === undefined && item.actual_chars !== undefined ? { actual_chars: item.actual_chars } : {}),
  }
}

function report(project, contract, checks, options = {}) {
  const strict = Boolean(options && options.strict)
  const hardFailures = checks.filter((check) => !check.ok && check.severity === 'blocking')
  const softWarnings = checks.filter((check) => !check.ok && check.severity === 'advisory')
  const findings = [...hardFailures, ...softWarnings]
  const failures = strict ? findings : hardFailures
  return {
    schema_version: 1,
    verifier: 'story-short-write.delivery-contract',
    scope: 'delivery',
    project,
    strict,
    contract: {
      metric: 'visible_words_v1',
      min_chars: contract.minChars,
      max_chars: contract.maxChars,
      sections: contract.sections,
      min_section_chars: contract.minSectionChars ?? null,
    },
    ...(options.sectionCounts ? {
      total_chars: options.totalChars ?? 0,
      raw_visible_chars: options.rawVisibleChars ?? 0,
      body_chars: options.bodyChars ?? 0,
      lead_chars: options.leadChars ?? 0,
      lead_placement: options.leadPlacement ?? 'none',
      section_counts: options.sectionCounts,
    } : {}),
    ok: failures.length === 0,
    status: failures.length > 0 ? 'fail' : (softWarnings.length > 0 ? 'warn' : 'pass'),
    checks,
    hard_failures: hardFailures,
    soft_warnings: softWarnings,
    findings,
    failures,
    advisories: softWarnings,
    repair_scope: failures.map(toScopeItem),
    review_scope: softWarnings.map(toScopeItem),
  }
}

function parsePositiveInteger(value) {
  if (!/^[1-9]\d*$/.test(value || '')) return null
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : null
}

function parseArgs(argv) {
  const values = {}
  const positional = []
  let strict = false
  let counts = false
  let json = false
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--json') { json = true; continue }
    if (arg === '--check-contract') continue
    if (arg === '--strict') { strict = true; continue }
    if (arg === '--counts') { counts = true; continue }
    if (['--min-chars', '--max-chars', '--sections', '--min-section-chars'].includes(arg)) {
      if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) return null
      values[arg] = parsePositiveInteger(argv[++index])
      if (values[arg] === null) return null
      continue
    }
    if (arg.startsWith('--')) return null
    positional.push(arg)
  }
  if (positional.length > 1) return null
  if (counts) {
    return {
      mode: 'counts',
      json,
      target: positional[0] || '.',
    }
  }
  if (!values['--min-chars'] || !values['--max-chars'] || !values['--sections']) return null
  if (values['--min-chars'] > values['--max-chars']) return null
  const sections = values['--sections']
  let minimum = sections * ((values['--min-section-chars'] ?? 0) + 1)
  for (let start = 1; start <= sections; start *= 10) minimum += sections - start + 1
  if (minimum > values['--max-chars']) return null
  return {
    mode: 'verify',
    json,
    project: positional[0] || '.',
    strict,
    contract: {
      minChars: values['--min-chars'],
      maxChars: values['--max-chars'],
      sections: values['--sections'],
      minSectionChars: values['--min-section-chars'] ?? null,
    },
  }
}

const USAGE =
  'Cách dùng: node scripts/check-delivery-contract.js --json [--strict] --min-chars N --max-chars N --sections N [--min-section-chars N] [--check-contract] [project-dir]\n' +
  '           node scripts/check-delivery-contract.js --counts [--json] [project-dir-or-file]\n' +
  'Lưu ý: --check-contract chỉ kiểm tra tham số trước khi viết (body_verified=false); khi nghiệm thu bản thảo hãy bỏ cờ --check-contract.\n'

function runCounts(target, asJson) {
  const resolved = path.resolve(target)
  const filePath = (fs.existsSync(resolved) && fs.statSync(resolved).isFile())
    ? resolved
    : path.join(resolved, 'ban-thao.md')
  const bodyRead = readBody(filePath)
  if (!bodyRead.ok) {
    const msg = bodyRead.error || 'ban-thao.md đang rỗng'
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ ok: false, file: filePath, error: msg }, null, 2)}\n`)
    } else {
      process.stderr.write(`Đọc file thất bại: ${msg}\n`)
    }
    return 1
  }
  const projectDir = (fs.existsSync(resolved) && fs.statSync(resolved).isFile())
    ? path.dirname(resolved)
    : resolved
  const result = countSections(bodyRead.text, projectDir)
  if (asJson) {
    process.stdout.write(`${JSON.stringify({ ok: true, file: filePath, ...result }, null, 2)}\n`)
  } else {
    if (result.lead_chars > 0) {
      const label = result.lead_placement === 'ch1-top-embedded' ? 'Đoạn dẫn (nhúng đầu phần 1)' : 'Đoạn dẫn'
      process.stdout.write(`${label} ${result.lead_chars}\n`)
    }
    for (const sec of result.sections) {
      process.stdout.write(`${sec.marker} ${sec.chars}\n`)
    }
    process.stdout.write(`Tổng cộng ${result.total_chars}\n`)
  }
  return 0
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(USAGE)
    return 0
  }
  const parsed = parseArgs(argv)
  if (!parsed) {
    process.stderr.write(`Thiếu tham số hoặc biên độ không đồng thời thỏa mãn.\n${USAGE}`)
    return 2
  }
  if (parsed.mode === 'counts') {
    return runCounts(parsed.target, parsed.json)
  }
  const result = argv.includes('--check-contract')
    ? {
      ...report(path.resolve(parsed.project), parsed.contract, [], { strict: parsed.strict }),
      scope: 'parameters-only',
      body_verified: false,
      note: '--check-contract chỉ kiểm tra hợp đồng tham số, chưa quét ban-thao.md; khi nghiệm thu bản thảo hãy bỏ cờ --check-contract.',
    }
    : { ...verify(parsed.project, parsed.contract, { strict: parsed.strict }), body_verified: true }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  return result.ok ? 0 : 1
}

if (require.main === module) process.exitCode = main(process.argv.slice(2))

module.exports = {
  markerFor,
  visibleChars,
  extractMarkers,
  detectLead,
  findLeadRewind,
  countNarrationEmDashes,
  countSections,
  verify,
}

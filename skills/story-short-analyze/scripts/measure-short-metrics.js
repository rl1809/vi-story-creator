#!/usr/bin/env node
/**
 * Công cụ đo chỉ số văn phong và nhịp đọc truyện ngắn cho story-short-analyze.
 *
 * Không phụ thuộc thư viện ngoài. Đo câu, đoạn, đối thoại và tổng độ dài theo
 * **số từ tiếng Việt** (tách bằng khoảng trắng, lọc bỏ token chỉ gồm dấu câu)
 * để điền bảng "Bảng đo định lượng cảm giác đọc" và `_meta.json.voice_metrics`.
 *
 * Cách dùng:
 *   node scripts/measure-short-metrics.js [--json] [--markdown] [--paywall-section N] <file-path>
 *
 * Mã thoát: 0 = thành công, 1 = lỗi đọc file, 2 = tham số không hợp lệ.
 */

'use strict'

const fs = require('fs')
const path = require('path')

const CHAPTER_HEADING_RE = /^#{2,3}\s*(?:Chương|Phần)\s+\d+(?:[\s:–—-].{0,50})?$/i
const NUMERIC_HEADING_RE = /^#{2,3}\s*\d+\.?$/
const MD_SUBHEADING_RE = /^###\s*[^\s#].{0,50}$/
const PLAIN_CHAPTER_RE = /^(?:Chương|Phần)\s+\d+(?:[\s:–—-].{0,40})?$/i
const CN_NUMERIC_RE = /^([IVXLCDM]+)[.、．](?:\s*.{0,40})?$/
const DOT_NUMERIC_RE = /^(\d{1,2})[.、．]$/
const BARE_NUMERIC_RE = /^(\d{1,2})$/
const SPECIAL_SECTION_RE = /^(?:#{1,4}\s*)?(?:Ngoại truyện|Phiên ngoại|Mở đầu|Lời tựa|Vĩ thanh|Hậu ký|Lời kết)(?:[\s:–—-][^.!?\n]{0,36})?$/i
const LEAD_SEP_RE = /^(?:(?:…\s*){2,}|(?:\.\s*){3,}|(?:·\s*){3,}|[—\-]{2,}|0?1\.?)$/
const INLINE_LEAD_END_RE = /(?:…{2,}|\.{3,}|·{3,})$/
const DIVIDER_LINE_RE = /^(?:[—\-]{2,}|(?:…\s*){2,}|(?:\.\s*){3,}|(?:·\s*){3,}|[*_=~]{3,})$/
const POV_HEADER_LINE_RE = /^\s*\[[^\]]{1,28}(?:Góc nhìn|Ngoại truyện|Hậu ký|Vĩ thanh)(?:[（(][^）)\]]{1,20}[）)])?\]\s*$/i

function isStructuralLine(trimmed) {
  if (!trimmed) return false
  if (/^-{3,}$|^[*_=~]{3,}$/.test(trimmed)) return true
  if (/^#{1,6}(?:\s|\S)/.test(trimmed)) {
    // Giữ lại hashtag dạng #chu_de# để không bị loại nhầm thành tiêu đề Markdown
    if (/^#[^#\s][^#\n]*#/.test(trimmed)) return false
    return true
  }
  return false
}

function decodeSource(rawBuf) {
  const start = rawBuf.length >= 3 && rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf ? 3 : 0
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(rawBuf.subarray(start))
  } catch {
    return new TextDecoder('gb18030', { fatal: true }).decode(rawBuf)
  }
}

function visibleChars(text) {
  return Array.from(String(text || '')).filter((ch) => !/\s/u.test(ch)).length
}

/**
 * Đếm số từ/tiếng tiếng Việt tách bằng khoảng trắng (chỉ tính token có chữ cái hoặc chữ số).
 */
function countWords(text) {
  const s = String(text || '').trim()
  if (!s) return 0
  return s.split(/\s+/).filter((tok) => /[\p{L}\p{N}]/u.test(tok)).length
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

function normalizeText(raw) {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
}

function isSequentialNumeric(candidates) {
  if (candidates.length < 2) return false
  if (candidates.length === 2) {
    return candidates[0].num <= 2 && candidates[1].num === candidates[0].num + 1
  }
  let prev = candidates[0].num
  let hits = 0
  for (let i = 1; i < candidates.length; i++) {
    const item = candidates[i]
    if (item.num === prev + 1) {
      hits++
      prev = item.num
    } else if (item.num > prev && item.num <= prev + 2) {
      prev = item.num
    }
  }
  return hits >= Math.max(2, Math.floor((candidates.length - 1) * 0.6))
}

function detectSections(cleanLines) {
  const groups = {
    'chapter-heading': [],
    'numeric-heading': [],
    'md-subheading': [],
    'plain-chapter': [],
    'cn-numeric': [],
    'dot-numeric': [],
    'bare-numeric': [],
    'special-section': [],
  }

  cleanLines.forEach((raw, index) => {
    const s = raw.trim()
    if (!s) return
    if (CHAPTER_HEADING_RE.test(s)) {
      groups['chapter-heading'].push({ line: index + 1, marker: s, style: 'chapter-heading' })
    } else if (NUMERIC_HEADING_RE.test(s)) {
      groups['numeric-heading'].push({ line: index + 1, marker: s, style: 'numeric-heading' })
    } else if (MD_SUBHEADING_RE.test(s)) {
      groups['md-subheading'].push({ line: index + 1, marker: s, style: 'md-subheading' })
    } else if (PLAIN_CHAPTER_RE.test(s)) {
      groups['plain-chapter'].push({ line: index + 1, marker: s, style: 'plain-chapter' })
    } else if (CN_NUMERIC_RE.test(s)) {
      groups['cn-numeric'].push({ line: index + 1, marker: s, style: 'cn-numeric' })
    } else if (SPECIAL_SECTION_RE.test(s)) {
      groups['special-section'].push({ line: index + 1, marker: s, style: 'special-section' })
    } else {
      const dm = s.match(DOT_NUMERIC_RE)
      if (dm) {
        groups['dot-numeric'].push({ line: index + 1, marker: s, style: 'zhihu-numeric', num: Number(dm[1]) })
      } else {
        const bm = s.match(BARE_NUMERIC_RE)
        if (bm && Number(bm[1]) >= 1 && Number(bm[1]) <= 60) {
          groups['bare-numeric'].push({ line: index + 1, marker: s, style: 'bare-numeric', num: Number(bm[1]) })
        }
      }
    }
  })

  const validDot = isSequentialNumeric(groups['dot-numeric']) ? groups['dot-numeric'] : []
  const validBare = isSequentialNumeric(groups['bare-numeric']) ? groups['bare-numeric'] : []
  const innerNumeric = validDot.length >= validBare.length ? validDot : validBare

  let primary = []
  let outerMarkers = []
  let echoMarkers = []
  let style = 'none'
  let dualNumbering = { detected: false, outer_count: 0, inner_count: 0 }
  let duplicateLeadMarker = null

  const hasProseBetween = (lineA, lineB) => {
    for (let i = lineA; i < lineB - 1; i++) {
      const t = cleanLines[i].trim()
      if (t && !isStructuralLine(t) && !DIVIDER_LINE_RE.test(t)) return true
    }
    return false
  }

  const findEchoMarkers = (primaryList, secondaryList) => {
    if (!primaryList.length || !secondaryList.length) return []
    const echoes = []
    for (const sec of secondaryList) {
      let prev = null
      for (const p of primaryList) {
        if (p.line < sec.line) prev = p
        else break
      }
      if (prev && !hasProseBetween(prev.line, sec.line)) {
        echoes.push(sec)
      }
    }
    return echoes
  }

  let cleanInnerNumeric = innerNumeric
  if (cleanInnerNumeric.length >= 3 && cleanInnerNumeric[0].num === 1 && cleanInnerNumeric[1].num === 1) {
    let betweenWords = 0
    for (let i = cleanInnerNumeric[0].line; i < cleanInnerNumeric[1].line - 1; i++) {
      const t = cleanLines[i].trim()
      if (t && !isStructuralLine(t) && !DIVIDER_LINE_RE.test(t)) betweenWords += countWords(t)
    }
    if (betweenWords > 0 && betweenWords <= 600) {
      duplicateLeadMarker = cleanInnerNumeric[0]
      cleanInnerNumeric = cleanInnerNumeric.slice(1)
    }
  }

  if (groups['chapter-heading'].length >= 2) {
    primary = groups['chapter-heading']
    style = 'chapter-heading'
    const plainEchoes = findEchoMarkers(primary, groups['plain-chapter'])
    if (plainEchoes.length > 0) echoMarkers.push(...plainEchoes)
    const numEchoes = findEchoMarkers(primary, cleanInnerNumeric)
    if (numEchoes.length > 0) echoMarkers.push(...numEchoes)
    if (cleanInnerNumeric.length >= 2 && numEchoes.length < cleanInnerNumeric.length) {
      dualNumbering = {
        detected: true,
        outer_count: primary.length,
        inner_count: cleanInnerNumeric.length,
      }
    }
  } else if (groups['numeric-heading'].length >= 2) {
    primary = groups['numeric-heading']
    style = 'numeric-heading'
    const numEchoes = findEchoMarkers(primary, cleanInnerNumeric)
    if (numEchoes.length > 0) echoMarkers.push(...numEchoes)
    if (cleanInnerNumeric.length >= 2 && numEchoes.length < cleanInnerNumeric.length) {
      dualNumbering = {
        detected: true,
        outer_count: primary.length,
        inner_count: cleanInnerNumeric.length,
      }
    }
  } else if (groups['md-subheading'].length >= 2) {
    primary = groups['md-subheading']
    style = 'md-subheading'
    if (cleanInnerNumeric.length >= 2) {
      dualNumbering = {
        detected: true,
        outer_count: primary.length,
        inner_count: cleanInnerNumeric.length,
      }
    }
  } else if (groups['plain-chapter'].length >= 2) {
    primary = groups['plain-chapter']
    style = 'plain-chapter'
    if (cleanInnerNumeric.length >= 2) {
      dualNumbering = {
        detected: true,
        outer_count: primary.length,
        inner_count: cleanInnerNumeric.length,
      }
    }
  } else if (groups['cn-numeric'].length >= 2) {
    primary = groups['cn-numeric']
    style = 'cn-numeric'
  } else if (cleanInnerNumeric.length >= 2) {
    primary = [...cleanInnerNumeric]
    style = cleanInnerNumeric[0].style
    const leadingCh1 = groups['plain-chapter'][0] || groups['chapter-heading'][0]
    if (leadingCh1 && leadingCh1.line < primary[0].line) {
      if (primary[0].num === 2) {
        primary.unshift(leadingCh1)
      } else {
        outerMarkers = [leadingCh1]
      }
    }
  } else if (groups['chapter-heading'].length === 1) {
    primary = groups['chapter-heading']
    style = 'chapter-heading'
  } else if (groups['numeric-heading'].length === 1) {
    primary = groups['numeric-heading']
    style = 'numeric-heading'
  } else if (groups['md-subheading'].length === 1) {
    primary = groups['md-subheading']
    style = 'md-subheading'
  } else if (groups['plain-chapter'].length === 1) {
    primary = groups['plain-chapter']
    style = 'plain-chapter'
  }

  let detectedPaywallAfterSection = null
  let detectedPaywallLine = null
  let pendingPaywallSplitLine = null
  if (dualNumbering.detected && dualNumbering.outer_count <= 3 && dualNumbering.inner_count >= dualNumbering.outer_count * 2) {
    outerMarkers = primary
    primary = cleanInnerNumeric
    style = `${style}+${cleanInnerNumeric[0].style}`
    if (outerMarkers.length === 2) {
      pendingPaywallSplitLine = outerMarkers[1].line
    }
  }

  if (primary.length >= 2 && groups['special-section'].length > 0) {
    const firstLine = primary[0].line
    const lastLine = primary[primary.length - 1].line
    const extras = groups['special-section'].filter((sp) => sp.line < firstLine || sp.line > lastLine)
    if (extras.length > 0) {
      primary = [...primary, ...extras].sort((a, b) => a.line - b.line)
    }
  }

  if (pendingPaywallSplitLine !== null) {
    let lastBefore = 0
    for (let i = 0; i < primary.length; i++) {
      if (primary[i].line < pendingPaywallSplitLine) lastBefore = i + 1
    }
    if (lastBefore >= 1 && lastBefore < primary.length) {
      detectedPaywallAfterSection = lastBefore
      detectedPaywallLine = pendingPaywallSplitLine
    }
  }

  return {
    markers: primary,
    outerMarkers,
    echoMarkers,
    duplicateLeadMarker,
    style,
    dualNumbering,
    innerNumeric: cleanInnerNumeric,
    detectedPaywallAfterSection,
    detectedPaywallLine,
  }
}

function detectLead(cleanLines, markers, outerMarkers = [], duplicateLeadMarker = null) {
  const outerLineSet = new Set(outerMarkers.map((m) => m.line - 1))
  if (duplicateLeadMarker) outerLineSet.add(duplicateLeadMarker.line - 1)

  const scanEmbedded = (startIdx, endIdx) => {
    const hasLaterProse = (afterIdx) => {
      for (let j = afterIdx + 1; j < endIdx; j++) {
        if (outerLineSet.has(j)) continue
        const t = cleanLines[j].trim()
        if (t && !isStructuralLine(t) && !DIVIDER_LINE_RE.test(t)) return true
      }
      return false
    }
    let words = 0
    let seenProse = false
    for (let i = startIdx; i < endIdx; i++) {
      if (outerLineSet.has(i)) continue
      const s = cleanLines[i].trim()
      if (!s) continue
      if (seenProse && LEAD_SEP_RE.test(s)) {
        if (words > 0 && words <= 600) {
          return {
            placement: 'ch1-top-embedded',
            chars: words,
            separator: s,
            separator_line: i + 1,
          }
        }
        return null
      }
      if (isStructuralLine(s)) continue
      if (DIVIDER_LINE_RE.test(s)) continue
      seenProse = true
      const inlineEnd = s.match(INLINE_LEAD_END_RE)
      words += countWords(s)
      if (inlineEnd && words >= 50 && words <= 500 && hasLaterProse(i)) {
        const nextLineBlank = i + 1 < endIdx && cleanLines[i + 1].trim() === ''
        if (nextLineBlank) {
          return {
            placement: 'ch1-top-embedded',
            chars: words,
            separator: inlineEnd[0],
            separator_line: null,
          }
        }
      }
      if (words > 650) break
    }
    return null
  }

  if (markers.length >= 1) {
    const preLines = []
    for (let i = 0; i < markers[0].line - 1; i++) {
      if (outerLineSet.has(i)) continue
      const s = cleanLines[i].trim()
      if (!s || isStructuralLine(s) || DIVIDER_LINE_RE.test(s)) continue
      if (/^《[^》]{1,60}》$/.test(s) && preLines.length === 0) continue
      preLines.push(s)
    }
    const preWords = countWords(preLines.join(' '))
    if (preWords > 0) {
      const wrappedByOuter = outerLineSet.size > 0
      return {
        placement: wrappedByOuter ? 'ch1-top-embedded' : 'before-first-marker',
        chars: preWords,
        separator: markers[0].marker,
        separator_line: markers[0].line,
      }
    }

    const sec1End = markers.length >= 2 ? markers[1].line - 1 : cleanLines.length
    const embedded = scanEmbedded(markers[0].line, sec1End)
    if (embedded) return embedded
  } else {
    const embedded = scanEmbedded(0, cleanLines.length)
    if (embedded) return embedded
  }

  return { placement: 'none', chars: 0, separator: null, separator_line: null }
}

function isSingleSentencePara(line) {
  const cleaned = line.trim()
  if (!cleaned) return false
  const matches = cleaned.match(/[.!?。！？]+[”’」』"'）】\]]*(?=[^\s”’」』"'）】\]])/g)
  return !matches || matches.length === 0
}

const ONOMATOPOEIA_EM_DASH_RE = /^(?:bùm|rầm|ầm|bốp|keng|cạch|tách|roẹt|vù|ào|tíc\s*tắc)+[—-]+[!?.,…]*$/i

function countNarrationEmDashes(proseLines) {
  const speechRe = /(?:“[^”\n]*”|「[^」\n]*」|『[^』\n]*』|"[^"\n]*"|\[[^\]]*\]|【[^】\n]*】)/g
  let count = 0
  for (const line of proseLines) {
    if (DIVIDER_LINE_RE.test(line)) continue
    if (ONOMATOPOEIA_EM_DASH_RE.test(line.trim())) continue
    const narration = line.replace(speechRe, '')
    const matches = narration.match(/(?<!—)——(?!—)|(?<!—)—(?!—)/g)
    if (matches) count += matches.length
  }
  return count
}

function measureShortMetrics(rawText, filePath = null, options = {}) {
  const paywallSection = options && options.paywallSection !== undefined ? options.paywallSection : null
  const normalized = normalizeText(rawText)
  const rawLines = normalized.split('\n')
  const cleanLines = stripHtmlCommentsFromLines(rawLines)

  const {
    markers,
    outerMarkers,
    echoMarkers,
    duplicateLeadMarker,
    style,
    dualNumbering,
    innerNumeric,
    detectedPaywallAfterSection,
    detectedPaywallLine,
  } = detectSections(cleanLines)
  const lead = detectLead(cleanLines, markers, outerMarkers, duplicateLeadMarker)

  const markerLineIndices = new Set(markers.map((m) => m.line - 1))
  for (const m of outerMarkers) markerLineIndices.add(m.line - 1)
  for (const m of echoMarkers) markerLineIndices.add(m.line - 1)
  if (duplicateLeadMarker) markerLineIndices.add(duplicateLeadMarker.line - 1)
  if (dualNumbering.detected) {
    for (const m of innerNumeric) markerLineIndices.add(m.line - 1)
  }
  if (lead.separator_line && lead.placement === 'ch1-top-embedded') {
    markerLineIndices.add(lead.separator_line - 1)
  }

  // Đếm số từ từng phần (không tính dòng tiêu đề phần và đường phân cách)
  const sections = markers.map((entry, idx) => {
    const start = entry.line
    const end = idx + 1 < markers.length ? markers[idx + 1].line - 1 : cleanLines.length
    let words = 0
    for (let i = start; i < end; i++) {
      if (markerLineIndices.has(i)) continue
      const s = cleanLines[i].trim()
      if (!s || isStructuralLine(s) || DIVIDER_LINE_RE.test(s)) continue
      words += countWords(s)
    }
    return { index: idx + 1, marker: entry.marker, line: entry.line, chars: words }
  })

  const firstSectionChars = sections.length > 0 ? sections[0].chars : null
  const subsequentSections = sections.slice(1)
  const subsequentAvgChars = subsequentSections.length > 0
    ? Math.round(subsequentSections.reduce((sum, s) => sum + s.chars, 0) / subsequentSections.length)
    : null

  const proseEntries = []
  cleanLines.forEach((raw, idx) => {
    if (markerLineIndices.has(idx)) return
    const s = raw.trim()
    if (!s || isStructuralLine(s) || DIVIDER_LINE_RE.test(s)) return
    if (idx <= 2 && /^《[^》]{1,60}》$/.test(s)) return
    proseEntries.push({ idx, line: s })
  })
  const proseLines = proseEntries.map((entry) => entry.line)

  const rawVisibleChars = countWords(normalized)
  const paraLengths = proseLines.map((line) => countWords(line)).filter((n) => n > 0)
  const bodyWords = paraLengths.reduce((sum, n) => sum + n, 0)

  sections.forEach((sec, idx) => {
    const endLineIdx = idx + 1 < markers.length ? markers[idx + 1].line - 1 : cleanLines.length
    const cumWords = proseEntries
      .filter(({ idx: lineIdx }) => lineIdx < endLineIdx)
      .reduce((sum, { line }) => sum + countWords(line), 0)
    sec.cumulative_chars = cumWords
    sec.cumulative_ratio = bodyWords === 0 ? 0 : Number((cumWords / bodyWords).toFixed(4))
  })

  const sortedLengths = [...paraLengths].sort((a, b) => a - b)
  const mid = Math.floor(sortedLengths.length / 2)
  const medianParaWords = sortedLengths.length === 0
    ? 0
    : (sortedLengths.length % 2 === 1
      ? sortedLengths[mid]
      : Number(((sortedLengths[mid - 1] + sortedLengths[mid]) / 2).toFixed(1)))
  const meanParaWords = paraLengths.length === 0 ? 0 : Number((bodyWords / paraLengths.length).toFixed(1))
  const rawMeanPara = paraLengths.length === 0 ? 0 : bodyWords / paraLengths.length
  const paraStddev = paraLengths.length === 0
    ? 0
    : Math.sqrt(paraLengths.reduce((sum, n) => sum + (n - rawMeanPara) ** 2, 0) / paraLengths.length)
  const paragraphCv = rawMeanPara === 0 ? 0 : Number((paraStddev / rawMeanPara).toFixed(4))
  const maxParaWords = sortedLengths.length === 0 ? 0 : sortedLengths[sortedLengths.length - 1]
  const le15Count = paraLengths.filter((n) => n <= 15).length
  const le15Ratio = paraLengths.length === 0 ? 0 : Number((le15Count / paraLengths.length).toFixed(4))
  const shortPara30Count = paraLengths.filter((n) => n <= 30).length
  const shortPara30Ratio = paraLengths.length === 0 ? 0 : Number((shortPara30Count / paraLengths.length).toFixed(4))
  const longPara80Count = paraLengths.filter((n) => n > 80).length
  const longPara80Ratio = paraLengths.length === 0 ? 0 : Number((longPara80Count / paraLengths.length).toFixed(4))

  const singleSentenceCount = proseLines.filter(isSingleSentencePara).length
  const singleSentenceRate = proseLines.length === 0 ? 0 : Number((singleSentenceCount / proseLines.length).toFixed(4))

  // Đối thoại, kiểu ngoặc kép và vị trí câu thoại đầu tiên (theo số từ tiếng Việt)
  const speechRe = /(“[^”\n]*”|「[^」\n]*」|『[^』\n]*』|"[^"\n]*")|(\[[^\]]*\]|【[^】\n]*】)/g
  let quotedWords = 0
  let bracketWords = 0
  let dialogueSpans = 0
  let shortDialogue15 = 0
  let longDialogue45 = 0
  let curlyCount = 0
  let cornerCount = 0
  let cornerShortCount = 0
  let straightCount = 0
  let firstDialogueWord = null
  let runningWords = 0

  for (const line of proseLines) {
    const isPovHeader = POV_HEADER_LINE_RE.test(line)
    speechRe.lastIndex = 0
    let m
    while ((m = speechRe.exec(line)) !== null) {
      if (m[1]) {
        const span = m[1]
        const inner = span.slice(1, -1)
        const wordLen = countWords(inner)
        const charBefore = m.index > 0 ? line.slice(0, m.index).trimEnd().slice(-1) : ''
        const isScareQuote =
          m.index > 0 &&
          !/[:：,，]/.test(charBefore) &&
          !/[.!?。！？…]/.test(inner) &&
          wordLen <= 3
        if (firstDialogueWord === null && wordLen > 0 && !isScareQuote) {
          firstDialogueWord = runningWords + countWords(line.slice(0, m.index)) + 1
        }
        quotedWords += wordLen
        dialogueSpans++
        if (wordLen <= 15) shortDialogue15++
        if (wordLen >= 45) longDialogue45++
        if (span.startsWith('“')) curlyCount++
        else if (span.startsWith('「') || span.startsWith('『')) {
          cornerCount++
          if (wordLen <= 6) cornerShortCount++
        } else if (span.startsWith('"')) straightCount++
      } else if (m[2] && !isPovHeader) {
        bracketWords += countWords(m[2].slice(1, -1))
      }
    }
    runningWords += countWords(line)
  }

  const speechWords = quotedWords + bracketWords
  const dialogueRatio = bodyWords === 0 ? 0 : Number((speechWords / bodyWords).toFixed(4))
  const shortDialogue15Ratio = dialogueSpans === 0 ? 0 : Number((shortDialogue15 / dialogueSpans).toFixed(4))
  const longDialogue45Ratio = dialogueSpans === 0 ? 0 : Number((longDialogue45 / dialogueSpans).toFixed(4))

  let quoteStyle = 'none'
  const effectiveCornerCount = curlyCount >= 3 && cornerCount - cornerShortCount === 0 && cornerShortCount <= 2
    ? 0
    : cornerCount
  const totalQuotes = curlyCount + effectiveCornerCount + straightCount
  if (totalQuotes > 0) {
    if (curlyCount / totalQuotes >= 0.85) quoteStyle = 'curly (“”)'
    else if (effectiveCornerCount / totalQuotes >= 0.85) quoteStyle = 'corner (「」)'
    else if (straightCount / totalQuotes >= 0.85) quoteStyle = 'straight ("")'
    else quoteStyle = 'mixed'
  }

  // Nhận diện ngôi kể ngoài đoạn thoại (đại từ tiếng Việt)
  let narrationWords = 0
  let firstPersonCount = 0
  let thirdPersonCount = 0
  const fpRe = /(?<!\p{L})(?:tôi|tớ|mình|ta|cháu|con|em)(?!\p{L})/giu
  const tpRe = /(?<!\p{L})(?:anh|chị|cô|ông|bà|cậu|hắn|nàng|y|nó|chàng|gã|họ)(?:\s+(?:ấy|ta))?(?!\p{L})/giu
  for (const line of proseLines) {
    const narration = line.replace(speechRe, '')
    narrationWords += countWords(narration)
    firstPersonCount += (narration.match(fpRe) || []).length
    thirdPersonCount += (narration.match(tpRe) || []).length
  }
  const firstPersonPerK = narrationWords === 0 ? 0 : Number(((firstPersonCount / narrationWords) * 1000).toFixed(2))
  const pov = firstPersonPerK >= 6 || (firstPersonCount >= 8 && firstPersonCount >= thirdPersonCount * 0.6)
    ? 'Ngôi thứ nhất'
    : 'Ngôi thứ ba'

  // Mật độ dấu câu tính trên mỗi 1.000 từ / 10.000 từ
  const fullProse = proseLines.join('\n')
  const bracketSpans = fullProse.match(/\[[^\]]*\]|【[^】\n]*】/g) || []
  const bracketExclamationCount = bracketSpans.reduce((sum, s) => sum + ((s.match(/[！!]/g) || []).length), 0)
  const proseWithoutBrackets = fullProse.replace(/\[[^\]]*\]|【[^】\n]*】/g, '')
  const exclamationCount = (proseWithoutBrackets.match(/[！!]/g) || []).length
  const questionCount = (fullProse.match(/[？?]/g) || []).length
  const ellipsisCount = (fullProse.match(/……|…|\.{3,}/g) || []).length
  const emDashNarrationCount = countNarrationEmDashes(proseLines)

  const perK = (n) => (bodyWords === 0 ? 0 : Number(((n / bodyWords) * 1000).toFixed(2)))
  const per10k = (n) => (bodyWords === 0 ? 0 : Number(((n / bodyWords) * 10000).toFixed(2)))

  let paywall = null
  let paywallCharRatio = null
  if (paywallSection !== null) {
    const valid = Number.isInteger(paywallSection) && paywallSection >= 1 && paywallSection <= markers.length
    if (valid && bodyWords > 0) {
      const endLineIdx = paywallSection < markers.length ? markers[paywallSection].line - 1 : cleanLines.length
      const cumWords = proseEntries
        .filter(({ idx }) => idx < endLineIdx)
        .reduce((sum, { line }) => sum + countWords(line), 0)
      paywallCharRatio = Number((cumWords / bodyWords).toFixed(4))
      paywall = {
        section: paywallSection,
        valid: true,
        cumulative_chars: cumWords,
        char_ratio: paywallCharRatio,
      }
    } else {
      paywall = {
        section: paywallSection,
        valid: false,
        cumulative_chars: null,
        char_ratio: null,
      }
    }
  }

  const detectedPaywallWords =
    detectedPaywallLine !== null && bodyWords > 0
      ? proseEntries
          .filter(({ idx }) => idx < detectedPaywallLine - 1)
          .reduce((sum, { line }) => sum + countWords(line), 0)
      : null
  const detectedPaywallRatio =
    detectedPaywallWords !== null && bodyWords > 0
      ? Number((detectedPaywallWords / bodyWords).toFixed(4))
      : detectedPaywallAfterSection !== null && sections[detectedPaywallAfterSection - 1]
        ? sections[detectedPaywallAfterSection - 1].cumulative_ratio
        : null
  const quotedRatio = bodyWords > 0 ? Number((quotedWords / bodyWords).toFixed(4)) : 0
  const candidatePaywallSections = sections.length >= 4
    ? sections
        .slice(0, -1)
        .filter((s) => s.cumulative_ratio >= 0.3 && s.cumulative_ratio <= 0.46)
        .map((s) => ({
          section: s.index,
          marker: s.marker,
          cumulative_chars: s.cumulative_chars,
          cumulative_ratio: s.cumulative_ratio,
        }))
        .sort((a, b) => Math.abs(a.cumulative_ratio - 0.38) - Math.abs(b.cumulative_ratio - 0.38))
    : []

  let openingWords = 0
  let openingParas = 0
  for (const len of paraLengths) {
    openingParas++
    openingWords += len
    if (openingWords >= 400) break
  }
  const openingWindow = {
    chars_checked: openingWords,
    para_count: openingParas,
    first_para_chars: paraLengths.length > 0 ? paraLengths[0] : 0,
    has_dialogue_in_500: firstDialogueWord !== null && firstDialogueWord <= 500,
  }

  return {
    schema_version: 1,
    file: filePath ? path.resolve(filePath) : null,
    total_chars: bodyWords,
    raw_visible_chars: rawVisibleChars,
    section_count: sections.length,
    section_style: style,
    dual_numbering: dualNumbering,
    first_section_chars: firstSectionChars,
    subsequent_avg_chars: subsequentAvgChars,
    sections,
    ...(paywall ? { paywall, paywall_char_ratio: paywallCharRatio } : {}),
    ...(detectedPaywallAfterSection !== null
      ? {
          detected_paywall_after_section: detectedPaywallAfterSection,
          detected_paywall_chars: detectedPaywallWords,
          detected_paywall_ratio: detectedPaywallRatio,
        }
      : {}),
    candidate_paywall_sections: candidatePaywallSections,
    opening_window: openingWindow,
    lead: {
      placement: lead.placement,
      chars: lead.chars,
      separator: lead.separator,
    },
    paragraphs: {
      count: paraLengths.length,
      median_chars: medianParaWords,
      mean_chars: meanParaWords,
      paragraph_cv: paragraphCv,
      max_chars: maxParaWords,
      le_15_count: le15Count,
      le_15_ratio: le15Ratio,
      short_30_count: shortPara30Count,
      short_30_ratio: shortPara30Ratio,
      over_80_count: longPara80Count,
      over_80_ratio: longPara80Ratio,
      single_sentence_rate: singleSentenceRate,
    },
    dialogue: {
      quoted_chars: quotedWords,
      quoted_ratio: quotedRatio,
      bracket_chars: bracketWords,
      speech_chars: speechWords,
      ratio: dialogueRatio,
      spans: dialogueSpans,
      short_15_ratio: shortDialogue15Ratio,
      long_45_ratio: longDialogue45Ratio,
      quote_style: quoteStyle,
      first_dialogue_char: firstDialogueWord,
    },
    pov: {
      label: pov,
      first_person_narration_count: firstPersonCount,
      first_person_per_k: firstPersonPerK,
    },
    punctuation: {
      exclamation_count: exclamationCount,
      bracket_exclamation_count: bracketExclamationCount,
      question_count: questionCount,
      exclamation_per_k: perK(exclamationCount),
      question_per_k: perK(questionCount),
      exclaim_question_per_k: perK(exclamationCount + questionCount),
      em_dash_narration_count: emDashNarrationCount,
      em_dash_narration_per_10k: per10k(emDashNarrationCount),
      ellipsis_count: ellipsisCount,
      ellipsis_per_k: perK(ellipsisCount),
    },
    voice_metrics_skeleton: {
      median_para_chars: Math.round(medianParaWords),
      single_sentence_para_rate: singleSentenceRate,
      dialogue_ratio: dialogueRatio,
      first_dialogue_char: firstDialogueWord,
      hook_rate: null,
      ending_type: null,
    },
  }
}

function pct(ratio) {
  return `${(ratio * 100).toFixed(1)}%`
}

function formatMarkdownTable(m) {
  const secSummary = m.section_count > 0
    ? `Tổng ${m.section_count} phần (Phần 1: ${m.first_section_chars} từ / các phần sau TB: ${m.subsequent_avg_chars ?? '-'} từ)`
    : 'Không có dấu phân phần rõ ràng'
  const dualNote = m.dual_numbering.detected
    ? `Đánh số kép (ngoài ${m.dual_numbering.outer_count} / trong ${m.dual_numbering.inner_count})`
    : (m.section_count > 1 && m.first_section_chars > (m.subsequent_avg_chars || 0) * 1.15 ? 'Phần đầu hơi dài' : 'Dung lượng cân đối')
  const leadNote = m.lead.placement === 'before-first-marker'
    ? `Đoạn dẫn tách riêng trước phần 1: ${m.lead.chars} từ`
    : (m.lead.placement === 'ch1-top-embedded'
      ? `Đoạn dẫn nhúng đầu phần 1: ${m.lead.chars} từ (dấu ngắt: ${m.lead.separator})`
      : 'Chưa thấy dấu ngắt đoạn dẫn riêng')
  const firstDial = m.dialogue.first_dialogue_char !== null ? `từ thứ ${m.dialogue.first_dialogue_char}` : 'không có thoại ngoặc kép'
  const topCandidate = Array.isArray(m.candidate_paywall_sections) && m.candidate_paywall_sections.length > 0
    ? m.candidate_paywall_sections[0]
    : null
  const paywallCell = m.paywall && m.paywall.valid && m.paywall_char_ratio !== null
    ? `Cuối phần ${m.paywall.section} (lũy kế ${m.paywall.cumulative_chars} từ, chiếm ${pct(m.paywall_char_ratio)})`
    : (m.detected_paywall_after_section && m.detected_paywall_ratio !== null
      ? `Ranh giới chương ngoài ở cuối phần ${m.detected_paywall_after_section} (chiếm ${pct(m.detected_paywall_ratio)})`
      : (topCandidate
        ? `{vị trí điểm trả phí, gợi ý: cuối phần ${topCandidate.section} khoảng ${pct(topCandidate.cumulative_ratio)}}`
        : '{vị trí điểm trả phí}'))

  const lines = [
    '#### Bảng đo định lượng cảm giác đọc',
    '',
    '| Chỉ số | Số đo thực tế | Ghi chú ngắn |',
    '|--------|---------------|--------------|',
    `| Tổng số từ | ${m.total_chars} từ | Không tính tiêu đề phần và vạch phân cách (tính cả tiêu đề: ${m.raw_visible_chars} từ); ${leadNote} |`,
    `| Số phần & dung lượng | ${secSummary} | ${dualNote} |`,
    `| Trung vị độ dài đoạn | ${m.paragraphs.median_chars} từ (≤15 từ: ${pct(m.paragraphs.le_15_ratio)}, ≤30 từ: ${pct(m.paragraphs.short_30_ratio)}, >80 từ: ${pct(m.paragraphs.over_80_ratio)}, dài nhất: ${m.paragraphs.max_chars} từ, hệ số biến thiên: ${m.paragraphs.paragraph_cv}) | Độ ngắn và nhịp điệu dài-ngắn |`,
    `| Tỷ lệ đoạn một câu | ${pct(m.paragraphs.single_sentence_rate)} | Tổng ${m.paragraphs.count} đoạn |`,
    `| Tỷ lệ đối thoại | ${pct(m.dialogue.ratio)} (thoại ngắn ≤15 từ: ${pct(m.dialogue.short_15_ratio)}, kiểu ngoặc: ${m.dialogue.quote_style}) | ${m.dialogue.bracket_chars > 0 ? `gồm [] nội tâm/bình luận ${m.dialogue.bracket_chars} từ` : 'thuần thoại ngoặc kép'} |`,
    `| Ngôi kể | ${m.pov.label} | Đại từ ngôi thứ nhất: ${m.pov.first_person_per_k}/1.000 từ |`,
    `| Vị trí xung đột đầu | {định vị ngữ nghĩa, ví dụ câu đầu đoạn dẫn / đầu phần 1} (thoại đầu ở ${firstDial}) | Dấu câu: "!+?" ${m.punctuation.exclaim_question_per_k}/1.000 từ, gạch ngang lời dẫn ${m.punctuation.em_dash_narration_count} chỗ (${m.punctuation.em_dash_narration_per_10k}/10.000 từ) |`,
    `| Tỷ lệ móc câu cuối phần | {chờ phân tích}% ({M}/{N-1} phần có móc câu cứng) | ${paywallCell} |`,
    '| Loại kết thúc | {Thanh toán sòng phẳng / Truy thê hối hận / HE ngọt / Kết mở rợn người / Dư vị tiết chế / Kết mở} | {đã viết đủ cái giá hoặc hô ứng đầu cuối chưa} |',
  ]
  return lines.join('\n')
}

const USAGE = 'Cách dùng: node scripts/measure-short-metrics.js [--json] [--markdown] [--paywall-section N] <duong-dan-nguyen-tac>\n'

function parsePositiveInt(val) {
  if (!/^[1-9]\d*$/.test(String(val || ''))) return null
  const num = Number(val)
  return Number.isSafeInteger(num) ? num : null
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(USAGE)
    return 0
  }
  let wantJson = false
  let wantMd = false
  let paywallSection = null
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') wantJson = true
    else if (arg === '--markdown') wantMd = true
    else if (arg === '--paywall-section') {
      if (i + 1 >= argv.length) {
        process.stderr.write(`--paywall-section cần một số nguyên dương\n${USAGE}`)
        return 2
      }
      paywallSection = parsePositiveInt(argv[++i])
      if (paywallSection === null) {
        process.stderr.write(`--paywall-section phải là số nguyên dương\n${USAGE}`)
        return 2
      }
    } else if (arg.startsWith('--paywall-section=')) {
      paywallSection = parsePositiveInt(arg.slice('--paywall-section='.length))
      if (paywallSection === null) {
        process.stderr.write(`--paywall-section phải là số nguyên dương\n${USAGE}`)
        return 2
      }
    } else if (arg.startsWith('--')) {
      process.stderr.write(`Tham số không hợp lệ: ${arg}\n${USAGE}`)
      return 2
    } else {
      positional.push(arg)
    }
  }
  if (positional.length !== 1) {
    process.stderr.write(`Cần đúng 1 đường dẫn file nguyên tác.\n${USAGE}`)
    return 2
  }
  const target = path.resolve(positional[0])
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    process.stderr.write(`File không tồn tại hoặc không đọc được: ${target}\n`)
    return 1
  }
  let text
  try {
    text = decodeSource(fs.readFileSync(target))
  } catch {
    process.stderr.write(`Mã hóa file không được hỗ trợ (chỉ hỗ trợ UTF-8 / GB18030): ${target}\n`)
    return 1
  }
  const metrics = measureShortMetrics(text, target, { paywallSection })

  if (wantJson && !wantMd) {
    process.stdout.write(`${JSON.stringify(metrics, null, 2)}\n`)
  } else if (wantMd && !wantJson) {
    process.stdout.write(`${formatMarkdownTable(metrics)}\n`)
  } else {
    process.stdout.write(`${formatMarkdownTable(metrics)}\n\n\`\`\`json\n${JSON.stringify(metrics, null, 2)}\n\`\`\`\n`)
  }
  return 0
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2))
}

module.exports = {
  visibleChars,
  countWords,
  decodeSource,
  isStructuralLine,
  detectSections,
  detectLead,
  isSingleSentencePara,
  countNarrationEmDashes,
  measureShortMetrics,
  formatMarkdownTable,
}

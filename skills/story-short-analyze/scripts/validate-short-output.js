#!/usr/bin/env node
/**
 * Trình kiểm tra hợp đồng Stage 6 cho đầu ra của story-short-analyze.
 *
 * Kiểm tra các file bắt buộc, schema `_meta.json` v2.1 & giá trị enum,
 * các mục/lát cắt bắt buộc trong `thu-phap-viet.md`, và tiêu đề nút trong
 * `nut-tinh-tiet.md` để `story-short-write` không đọc phải dữ liệu lỗi.
 *
 * Cách dùng:
 *   node scripts/validate-short-output.js [--json] <analysis-dir>
 *
 * Mã thoát: 0 = đạt, 1 = phát hiện lỗi, 2 = tham số không hợp lệ.
 */

'use strict'

const fs = require('fs')
const path = require('path')

const VALID_GENRES = new Set([
  'truy-the-hoa-tang-truong', 'tong-tai-hao-mon', 'the-tinh-va-mat', 'cong-so-phan-kich', 'trach-dau-cung-dau',
  'co-ngon-tinh-duyen', 'nien-dai-trong-sinh-va-mat', 'nao-dong-thiet-lap', 'bao-thu-va-mat', 'ngot-sung',
  'tinh-than-am-ap-cuu-roi', 'showbiz-ngoi-sao', 'nam-do-thi-phan-kich', 'nam-lich-su-gia-tuong', 'nam-trong-sinh-vuon-truong',
  'nam-huyen-huyen-cao-vo', 'dam-my-song-nam-chu', 'trinh-tham-huyen-bi', 'quy-tac-dan-gian-quai-dam', 'vuon-truong-thanh-xuan-tham-thich',
  'tien-hiep-ky-ao', 'mat-the-trong-sinh-sinh-ton', 'do-thi-huyen-hoc-ky-ao', 'truyen-ngan-tong-hop',
])

const VALID_REVERSAL_TYPES = new Set([
  'Cú ngoặt góc nhìn', 'Cú ngoặt thân phận', 'Cú ngoặt động cơ',
  'Cú ngoặt dòng thời gian', 'Cú ngoặt thông tin', 'Cú ngoặt nhận thức', 'Không có cú ngoặt',
])

const VALID_ENDING_TYPES = new Set([
  'Thanh toán sòng phẳng', 'Truy thê hối hận', 'HE ngọt',
  'Kết mở rợn người', 'Dư vị tiết chế', 'Kết mở',
])

const VALID_UNIT_SEGMENTS = new Set([
  'Mở đầu', 'Tạo đà', 'Điểm ngắt', 'Phản kích', 'Kết thúc',
  // Giá trị cũ tương thích ngược
  'Khai cuộc', 'Ép áp miễn phí', 'Điểm trả phí', 'Phản kích liên hoàn', 'Thanh toán khép lại',
])

const VALID_QUOTE_STAGES = new Set([
  'Móc câu mở đầu', 'Cãi vã phản đòn', 'Cao trào vả mặt', 'Câu đắt chạm cảm xúc',
  // Giá trị cũ tương thích ngược
  'Đối chất phản đòn', 'Cao trào thanh toán', 'Chạm cảm xúc',
])

const USAGE = 'Cách dùng: node scripts/validate-short-output.js [--json] <thu-muc-phan-tich>\n'

function isNonEmptyFile(filePath) {
  try {
    const st = fs.statSync(filePath)
    return st.isFile() && st.size > 0
  } catch {
    return false
  }
}

function readUtf8(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
}

function isScenePlaceholder(val) {
  const t = String(val || '').trim()
  if (!t) return true
  if (/^[-—–…·./]+$/.test(t)) return true
  if (/^\{[^}]*\}$/.test(t) || /\{[^}]{1,40}\}/.test(t)) return true
  if (/^\[(?:Chờ bổ sung|Cần bổ sung|Cần điền|Chờ hoàn thiện|Ví dụ|TODO|TBD)\]$/i.test(t)) return true
  if (/^(?:Chờ điền|Chờ bổ sung|Ví dụ|Mẫu|Giữ chỗ|Chưa có|N\/A|TODO|TBD)/i.test(t)) return true
  return false
}

function extractMarkdownSection(text, headingRe) {
  if (!text) return { found: false, body: '' }
  const lines = text.split('\n')
  let inFence = false
  let start = -1
  let level = 4
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (/^```/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = /^(#{1,6})\s+(.+)$/.exec(trimmed)
    if (m && headingRe.test(m[2].trim())) {
      start = i + 1
      level = m[1].length
      break
    }
  }
  if (start < 0) return { found: false, body: '' }
  const out = []
  inFence = false
  for (let i = start; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (/^```/.test(trimmed)) {
      inFence = !inFence
      out.push(lines[i])
      continue
    }
    if (!inFence) {
      const m = /^(#{1,6})\s+/.exec(trimmed)
      if (m && m[1].length <= level) break
    }
    out.push(lines[i])
  }
  return { found: true, body: out.join('\n').trim() }
}

function parseMarkdownTables(text) {
  if (!text) return []
  const lines = text.split('\n')
  const tables = []
  let inFence = false
  let i = 0
  while (i < lines.length) {
    const line = lines[i].trim()
    if (/^```/.test(line)) {
      inFence = !inFence
      i += 1
      continue
    }
    if (
      !inFence &&
      line.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim()) &&
      lines[i + 1].includes('-')
    ) {
      const parseRow = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|+|\|+$/g, '')
          .split('|')
          .map((c) => c.trim())
      const header = parseRow(line)
      const rows = []
      i += 2
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseRow(lines[i])
        if (cells.some(Boolean)) rows.push(cells)
        i += 1
      }
      tables.push({ header, rows })
      continue
    }
    i += 1
  }
  return tables
}

function validateShortOutput(dirPath) {
  const root = path.resolve(dirPath)
  const errors = []
  const warnings = []

  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, root, errors: [`Thư mục không tồn tại: ${root}`], warnings }
  }

  // 1) Các file bắt buộc
  const requiredFiles = ['bao-cao-phan-tich.md', 'nut-tinh-tiet.md', 'thu-phap-viet.md', '_meta.json']
  for (const name of requiredFiles) {
    if (!isNonEmptyFile(path.join(root, name))) {
      errors.push(`Thiếu hoặc rỗng file bắt buộc: ${name}`)
    }
  }
  const origDir = path.join(root, 'nguyen-tac')
  const hasOrig = fs.existsSync(origDir) && fs.statSync(origDir).isDirectory() &&
    fs.readdirSync(origDir).some((n) => isNonEmptyFile(path.join(origDir, n)))
  if (!hasOrig) {
    warnings.push('Thư mục nguyen-tac/ chưa có bản sao lưu nguyên tác')
  }

  // 2) Kiểm tra schema và enum của _meta.json
  const metaPath = path.join(root, '_meta.json')
  let meta = null
  if (isNonEmptyFile(metaPath)) {
    try {
      meta = JSON.parse(readUtf8(metaPath))
    } catch (err) {
      errors.push(`_meta.json không phân tích được JSON: ${err.message}`)
    }
  }

  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const version = String(meta.version || '')
    if (!/^2\.\d+$/.test(version)) {
      errors.push(`_meta.json.version phải có dạng 2.x (hiện tại: ${JSON.stringify(meta.version)})`)
    }
    if (!Number.isInteger(meta.word_count) || meta.word_count <= 0) {
      errors.push(`_meta.json.word_count phải là số nguyên dương (hiện tại: ${JSON.stringify(meta.word_count)})`)
    }
    if (!VALID_GENRES.has(meta.genre_detected)) {
      errors.push(`_meta.json.genre_detected không nằm trong 24 gói thể loại hợp lệ (hiện tại: ${JSON.stringify(meta.genre_detected)})`)
    }
    if (!Array.isArray(meta.stages_completed) || ![2, 3, 4, 5, 6].every((s) => meta.stages_completed.includes(s))) {
      errors.push(`_meta.json.stages_completed phải chứa [2,3,4,5,6] (hiện tại: ${JSON.stringify(meta.stages_completed)})`)
    }
    if (meta.last_stage_in_progress !== null && meta.last_stage_in_progress !== undefined) {
      errors.push(`_meta.json.last_stage_in_progress sau khi hoàn tất phải là null (hiện tại: ${JSON.stringify(meta.last_stage_in_progress)})`)
    }

    const sc = meta.structure_counts
    if (!sc || typeof sc !== 'object' || Array.isArray(sc)) {
      errors.push('_meta.json thiếu đối tượng structure_counts')
    } else {
      if (!Number.isInteger(sc.beats) || sc.beats < 1) {
        errors.push(`structure_counts.beats phải là số nguyên ≥1 (hiện tại: ${JSON.stringify(sc.beats)})`)
      }
      for (const k of ['hooks', 'setup_clues', 'character_archetypes', 'reusable_structures']) {
        if (!Number.isInteger(sc[k]) || sc[k] < 0) {
          errors.push(`structure_counts.${k} phải là số nguyên không âm (hiện tại: ${JSON.stringify(sc[k])})`)
        }
      }
      for (const optKey of ['plot_units', 'plot_chains', 'golden_quotes']) {
        if (sc[optKey] !== undefined && sc[optKey] !== null) {
          if (!Number.isInteger(sc[optKey]) || sc[optKey] < 0) {
            errors.push(`structure_counts.${optKey} nếu điền phải là số nguyên không âm (hiện tại: ${JSON.stringify(sc[optKey])})`)
          }
        }
      }
      if (!VALID_REVERSAL_TYPES.has(sc.reversal_type)) {
        errors.push(`structure_counts.reversal_type không hợp lệ (hiện tại: ${JSON.stringify(sc.reversal_type)})`)
      }
    }

    const isV21Plus = /^2\.([1-9]\d*)$/.test(version)
    const vm = meta.voice_metrics
    if (!vm || typeof vm !== 'object' || Array.isArray(vm)) {
      if (isV21Plus) errors.push('_meta.json v2.1+ thiếu đối tượng bắt buộc voice_metrics')
      else warnings.push('_meta.json bản cũ 2.0 chưa có voice_metrics')
    } else {
      if (typeof vm.median_para_chars !== 'number' || vm.median_para_chars <= 0) {
        errors.push(`voice_metrics.median_para_chars phải là số dương (hiện tại: ${JSON.stringify(vm.median_para_chars)})`)
      }
      for (const rateKey of ['single_sentence_para_rate', 'dialogue_ratio', 'hook_rate']) {
        if (typeof vm[rateKey] !== 'number' || vm[rateKey] < 0 || vm[rateKey] > 1) {
          errors.push(`voice_metrics.${rateKey} phải nằm trong 0~1 (hiện tại: ${JSON.stringify(vm[rateKey])})`)
        }
      }
      if (vm.paywall_ratio !== undefined && vm.paywall_ratio !== null) {
        if (typeof vm.paywall_ratio !== 'number' || vm.paywall_ratio < 0 || vm.paywall_ratio > 1) {
          errors.push(`voice_metrics.paywall_ratio nếu điền phải nằm trong 0~1 hoặc null (hiện tại: ${JSON.stringify(vm.paywall_ratio)})`)
        }
      }
      if (vm.first_dialogue_char !== null && (!Number.isInteger(vm.first_dialogue_char) || vm.first_dialogue_char < 1)) {
        errors.push(`voice_metrics.first_dialogue_char phải là số nguyên dương hoặc null (hiện tại: ${JSON.stringify(vm.first_dialogue_char)})`)
      }
      if (!VALID_ENDING_TYPES.has(vm.ending_type)) {
        errors.push(`voice_metrics.ending_type không hợp lệ (hiện tại: ${JSON.stringify(vm.ending_type)})`)
      }
    }
  }

  // 3) thu-phap-viet.md: các mục bắt buộc & 3 lát cắt
  const craftPath = path.join(root, 'thu-phap-viet.md')
  if (isNonEmptyFile(craftPath)) {
    const craft = readUtf8(craftPath)
    for (const heading of ['Bảng đo định lượng cảm giác đọc', 'Lát cắt cảm giác ngôn từ gốc', 'Phân tích thủ pháp cốt lõi']) {
      if (!new RegExp(`^#{2,4}\\s+${heading}`, 'im').test(craft)) {
        errors.push(`thu-phap-viet.md thiếu mục bắt buộc "${heading}"`)
      }
    }
    const sliceMatches = craft.match(/^\*\*Lát cắt\s*[123]\s*[｜|]/gim) || []
    if (sliceMatches.length < 3) {
      errors.push(`thu-phap-viet.md chưa đủ 3 lát cắt cảm giác ngôn từ gốc (tìm thấy ${sliceMatches.length} đoạn, cần **Lát cắt 1/2/3 | ...**)`)
    } else {
      const sliceBlocks = []
      let curSlice = null
      for (const rawLine of craft.split('\n')) {
        const line = rawLine.trim()
        const sm = /^\*\*Lát cắt\s*(\d+)\s*[｜|]([^*]+)\*\*/i.exec(line)
        if (sm) {
          if (curSlice) sliceBlocks.push(curSlice)
          curSlice = { index: Number(sm[1]), quoteWords: 0, hasFence: false }
          continue
        }
        if (/^#{2,4}\s+/.test(line)) {
          if (curSlice) {
            sliceBlocks.push(curSlice)
            curSlice = null
          }
          continue
        }
        if (!curSlice) continue
        if (/^```/.test(line)) {
          curSlice.hasFence = true
        } else if (/^>\s?/.test(line)) {
          const body = line.replace(/^>\s?/, '').trim()
          if (body && !/^\{.*\}$/.test(body) && !/^Điểm minh họa[：:]/i.test(body)) {
            curSlice.quoteWords += body.split(/\s+/).filter((tok) => /[\p{L}\p{N}]/u.test(tok)).length
          }
        }
      }
      if (curSlice) sliceBlocks.push(curSlice)
      const sliceIndices = new Set(sliceBlocks.map((b) => b.index))
      if (![1, 2, 3].every((n) => sliceIndices.has(n))) {
        errors.push(`thu-phap-viet.md phải có đủ 3 lát cắt phân biệt 1, 2, 3 (hiện tìm thấy: ${[...sliceIndices].sort((a, b) => a - b).join(', ')})`)
      }
      for (const blk of sliceBlocks.slice(0, 3)) {
        if (blk.quoteWords < 50) {
          const fenceHint = blk.hasFence ? ' (dùng khối trích dẫn >, không dùng ``` code block)' : ''
          errors.push(`thu-phap-viet.md Lát cắt ${blk.index} thiếu nội dung trích dẫn > hợp lệ (chỉ ${blk.quoteWords} từ, cần ≥50 từ liên tiếp)${fenceHint}`)
        }
      }
    }
    if (/\{(?:chờ phân tích|định vị ngữ nghĩa|vị trí điểm trả phí|trích nguyên văn)\}/i.test(craft)) {
      errors.push('thu-phap-viet.md còn sót placeholder mẫu chưa điền')
    }

    const sceneSec = extractMarkdownSection(craft, /^Triển khai thông tin cảnh trọng tâm(?:\s|$|[（(])/i)
    if (sceneSec.found) {
      const sceneTables = parseMarkdownTables(sceneSec.body).filter((t) => t.header.length >= 5)
      if (!sceneTables.length) {
        errors.push('thu-phap-viet.md mục "Triển khai thông tin cảnh trọng tâm" thiếu bảng Markdown ≥5 cột')
      } else {
        const validRows = sceneTables
          .flatMap((t) => t.rows)
          .filter((r) => r.length >= 5 && r.slice(0, 5).every((c) => !isScenePlaceholder(c)))
        if (validRows.length < 1) {
          errors.push('thu-phap-viet.md mục "Triển khai thông tin cảnh trọng tâm" thiếu ít nhất 1 dòng dữ liệu hợp lệ đủ 5 cột')
        } else if (validRows.length > 4) {
          warnings.push(`thu-phap-viet.md mục "Triển khai thông tin cảnh trọng tâm" có ${validRows.length} cảnh, chỉ nên chọn 1–3 cảnh đắt giá nhất`)
        }
      }
    }

    const quoteSec = extractMarkdownSection(craft, /^(?:Câu hay và thoại đắt|Câu đắt và ngữ liệu đồng cảm)(?:\s|$|[（(])/i)
    if (quoteSec.found) {
      const quoteTables = parseMarkdownTables(quoteSec.body).filter((t) => t.header.length >= 4)
      if (!quoteTables.length) {
        errors.push('thu-phap-viet.md mục "Câu hay và thoại đắt" thiếu bảng Markdown ≥4 cột')
      } else {
        const isTemplateColPlaceholder = (val) => {
          const t = String(val || '').trim()
          if (!t || /^[-—–…·./]+$/.test(t)) return true
          if (/^\{[^}]*\}$/.test(t)) return true
          if (/^(?:Chờ điền|Chờ bổ sung|Ví dụ|Mẫu|Giữ chỗ|Chưa có|N\/A|TODO|TBD)/i.test(t)) return true
          return false
        }
        const allRows = quoteTables.flatMap((t) => t.rows).filter((r) => r.length >= 4)
        const validRows = allRows.filter(
          (r) => !isScenePlaceholder(r[0]) && !isScenePlaceholder(r[1]) && !isScenePlaceholder(r[2]) && !isTemplateColPlaceholder(r[3])
        )
        if (validRows.length < 1) {
          errors.push('thu-phap-viet.md mục "Câu hay và thoại đắt" thiếu ít nhất 1 dòng dữ liệu hợp lệ đủ 4 cột')
        }
        const badTags = allRows
          .map((r) => r[0].replace(/\*\*/g, '').trim())
          .filter((tag) => !isScenePlaceholder(tag) && !VALID_QUOTE_STAGES.has(tag))
        if (badTags.length > 0) {
          errors.push(`thu-phap-viet.md mục "Câu hay và thoại đắt" có nhãn bối cảnh không hợp lệ: ${badTags.join(', ')} (chỉ dùng: Móc câu mở đầu / Cãi vã phản đòn / Cao trào vả mặt / Câu đắt chạm cảm xúc)`)
        }
      }
    }
  }

  // 4) nut-tinh-tiet.md: tiêu đề nút và đoạn cốt truyện/chuỗi tình tiết
  const nodesPath = path.join(root, 'nut-tinh-tiet.md')
  if (isNonEmptyFile(nodesPath)) {
    const nodes = readUtf8(nodesPath)
    const nodeHits = nodes.match(/^N\d+\s+\*\*[^*]+\*\*[：:]/gm) || []
    if (nodeHits.length < 3) {
      errors.push(`nut-tinh-tiet.md có quá ít nút hợp lệ (${nodeHits.length} nút, cần theo mẫu N1 **Sự kiện**:)`)
    }
    if (/\{(?:tóm tắt sự kiện|phần N|trích dẫn gốc|tên chuỗi)\}/i.test(nodes)) {
      errors.push('nut-tinh-tiet.md còn sót placeholder mẫu chưa điền')
    }

    const unitsWrap = extractMarkdownSection(nodes, /^(?:Đoạn cốt truyện và chuỗi tình tiết|Đơn vị cốt truyện và chuỗi cốt truyện)(?:\s|$|[（(])/i)
    if (unitsWrap.found) {
      const unitSec = extractMarkdownSection(unitsWrap.body, /^(?:Đoạn cốt truyện|Đơn vị cốt truyện)(?:\s|$|[（(])/i)
      if (!unitSec.found) {
        errors.push('nut-tinh-tiet.md mục "Đoạn cốt truyện và chuỗi tình tiết" thiếu mục con "### Đoạn cốt truyện"')
      } else {
        const unitTables = parseMarkdownTables(unitSec.body).filter((t) => t.header.length >= 8)
        if (!unitTables.length) {
          errors.push('nut-tinh-tiet.md mục "### Đoạn cốt truyện" thiếu bảng Markdown ≥8 cột')
        } else {
          const allUnitRows = unitTables.flatMap((t) => t.rows).filter((r) => r.length >= 8)
          const validUnits = allUnitRows.filter((r) => r.slice(0, 8).every((c) => !isScenePlaceholder(c)))
          if (validUnits.length < 1) {
            errors.push('nut-tinh-tiet.md mục "### Đoạn cốt truyện" thiếu ít nhất 1 dòng dữ liệu hợp lệ đủ 8 cột')
          }
          const badSegs = allUnitRows
            .map((r) => r[1].replace(/\*\*/g, '').trim())
            .filter((seg) => !isScenePlaceholder(seg) && !VALID_UNIT_SEGMENTS.has(seg))
          if (badSegs.length > 0) {
            errors.push(`nut-tinh-tiet.md mục "### Đoạn cốt truyện" có nhãn vị trí không hợp lệ: ${badSegs.join(', ')} (chỉ dùng: Mở đầu / Tạo đà / Điểm ngắt / Phản kích / Kết thúc)`)
          }
        }
      }

      const chainSec = extractMarkdownSection(unitsWrap.body, /^(?:Chuỗi tình tiết|Chuỗi cốt truyện)(?:\s|$|[（(])/i)
      if (chainSec.found) {
        const chainTables = parseMarkdownTables(chainSec.body).filter((t) => t.header.length >= 5)
        if (!chainTables.length) {
          errors.push('nut-tinh-tiet.md mục "### Chuỗi tình tiết" thiếu bảng Markdown ≥5 cột')
        } else {
          const validChains = chainTables
            .flatMap((t) => t.rows)
            .filter((r) => r.length >= 5 && r.slice(0, 5).every((c) => !isScenePlaceholder(c)))
          if (validChains.length < 1) {
            errors.push('nut-tinh-tiet.md mục "### Chuỗi tình tiết" thiếu ít nhất 1 dòng dữ liệu hợp lệ đủ 5 cột')
          }
        }
      }
    }
  }

  // 5) bao-cao-phan-tich.md: các mục cốt lõi
  const reportPath = path.join(root, 'bao-cao-phan-tich.md')
  if (isNonEmptyFile(reportPath)) {
    const report = readUtf8(reportPath)
    for (const heading of ['Lõi truyện', 'Phân chia cấu trúc', 'Đánh giá 5 chiều', 'Cấu trúc tái sử dụng']) {
      if (!new RegExp(`^#{2,4}\\s+${heading}`, 'im').test(report)) {
        errors.push(`bao-cao-phan-tich.md thiếu mục bắt buộc "${heading}"`)
      }
    }
    if (/\{(?:tiền đề kích hoạt|giằng co và áp lực|một câu điểm bán|cơ chế nổ)\}/i.test(report)) {
      errors.push('bao-cao-phan-tich.md còn sót placeholder mẫu chưa điền')
    }
  }

  return { ok: errors.length === 0, root, errors, warnings }
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(USAGE)
    return 0
  }
  let wantJson = false
  const positional = []
  for (const arg of argv) {
    if (arg === '--json') wantJson = true
    else if (arg.startsWith('--')) {
      process.stderr.write(`Tham số không hợp lệ: ${arg}\n${USAGE}`)
      return 2
    } else {
      positional.push(arg)
    }
  }
  if (positional.length !== 1) {
    process.stderr.write(`Cần đúng 1 đường dẫn thư mục phân tích.\n${USAGE}`)
    return 2
  }
  const result = validateShortOutput(positional[0])
  if (wantJson) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  } else if (result.ok) {
    process.stdout.write(`PASS: ${result.root}${result.warnings.length ? ` (cảnh báo: ${result.warnings.join('; ')})` : ''}\n`)
  } else {
    process.stdout.write(`FAIL: ${result.root}\n` + result.errors.map((e) => `- ${e}`).join('\n') + '\n')
  }
  return result.ok ? 0 : 1
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2))
}

module.exports = {
  VALID_GENRES,
  VALID_REVERSAL_TYPES,
  VALID_ENDING_TYPES,
  VALID_UNIT_SEGMENTS,
  VALID_QUOTE_STAGES,
  validateShortOutput,
}

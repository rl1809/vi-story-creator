#!/usr/bin/env node
/**
 * Trình kiểm tra hợp đồng Phase 2 cho story-short-write.
 *
 * Script này chỉ kiểm tra cơ học: hai tài liệu Phase 2 có đầy đủ trường và cấu trúc
 * bảng theo quy ước của skill hay không. Không đánh giá chất lượng văn chương.
 *
 * Cách dùng: node scripts/check-phase2-contract.js --json [--strict] [project-dir]
 * Mã thoát: 0 = đạt (không có lỗi chặn; cảnh báo nhẹ vẫn qua trừ khi bật --strict),
 *           1 = có lỗi hợp đồng chặn (hoặc cảnh báo nhẹ khi bật --strict),
 *           2 = tham số không hợp lệ.
 */

'use strict'

const fs = require('fs')
const path = require('path')
const { listGenrePacks, resolveGenreSelection } = require('./slice-genre-pack.js')

// Dàn ý phần tìm cột theo tên, không theo vị trí để tương thích cả bảng 5 cột hiện hành và bảng cũ.
const OUTLINE_COLUMNS = [
  { role: 'stage', names: ['Vị trí trong toàn truyện', 'Đoạn cấu trúc / Vai trò 5 đoạn'] },
  { role: 'progress', names: ['Chuyện xảy ra trong phần này', 'Đẩy tiến tình tiết', 'Sự kiện con ×3-5'] },
  { role: 'emotion', names: ['Cảm xúc'] },
  { role: 'hook', names: ['Điểm dừng cuối phần', 'Nối kết cuối / Móc câu'] },
  { role: 'words', names: ['Số từ mục tiêu'] },
]
// Các cột tùy chọn: có thì giữ nguyên, không có cũng không báo lỗi.
const OPTIONAL_COLUMNS = [
  'Sự kiện chính', 'Thay đổi nhân vật / quan hệ', 'Nhân quả', 'Chuỗi nhân quả / logic',
  'Độc giả mới biết gì', 'Phục bút / vật phẩm', 'Phần này đẩy tiến nhờ đâu',
  'Đối thoại làm thay đổi gì', 'Dạng cảnh', 'Vai trò thoại', 'Động / tĩnh', 'Mật độ thoại',
]
const OUTLINE_HEADERS = OUTLINE_COLUMNS.map((column) => column.names[0])
const STAGE_NAMES = OUTLINE_COLUMNS[0].names

function cleanCell(value) {
  return value.replace(/\*\*/g, '').replace(/`/g, '').trim()
}

function parseTableLine(line) {
  const trimmed = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  return trimmed.slice(1, -1).split('|').map(cleanCell)
}

function isSeparatorRow(cells) {
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function readUtf8(file) {
  try {
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    return { ok: text.trim().length > 0, text }
  } catch (error) {
    return { ok: false, text: '', error: error.message }
  }
}

function makeCheck(id, ok, file, evidence, expected, references, repair, severity = 'blocking') {
  return { id, ok, severity, file, evidence, expected, references, repair }
}

function verify(projectDir, options = {}) {
  const strict = Boolean(options && options.strict)
  const project = path.resolve(projectDir)
  const primarySettings = path.join(project, 'thiet-lap.md')
  const altSettings = path.join(project, 'the-loai-va-dan-y.md')
  const settingsName = fs.existsSync(primarySettings)
    ? 'thiet-lap.md'
    : (fs.existsSync(altSettings) ? 'the-loai-va-dan-y.md' : 'thiet-lap.md')
  const settingsFile = path.join(project, settingsName)
  const outlineFile = path.join(project, 'dan-y-phan.md')
  const charactersFile = path.join(project, 'nhan-vat.md')
  const settingsRead = readUtf8(settingsFile)
  const outlineRead = readUtf8(outlineFile)
  const checks = []

  checks.push(makeCheck(
    'phase2.settings-readable',
    settingsRead.ok,
    settingsName,
    settingsRead.ok ? 'File tồn tại và có nội dung' : (settingsRead.error || 'File rỗng'),
    'Thư mục dự án có file thiet-lap.md (hoặc the-loai-va-dan-y.md) không rỗng',
    ['SKILL.md'],
    'Chỉ tạo bù hoặc bổ sung thiet-lap.md (hoặc the-loai-va-dan-y.md), không sửa dan-y-phan.md đã đạt.',
    'blocking'
  ))
  checks.push(makeCheck(
    'phase2.outline-readable',
    outlineRead.ok,
    'dan-y-phan.md',
    outlineRead.ok ? 'File tồn tại và có nội dung' : (outlineRead.error || 'File rỗng'),
    'Thư mục dự án có file dan-y-phan.md không rỗng',
    ['SKILL.md'],
    'Chỉ tạo bù hoặc bổ sung dan-y-phan.md, không sửa thiet-lap.md đã đạt.',
    'blocking'
  ))
  if (fs.existsSync(charactersFile)) {
    const charactersRead = readUtf8(charactersFile)
    checks.push(makeCheck(
      'phase2.characters-readable',
      charactersRead.ok,
      'nhan-vat.md',
      charactersRead.ok ? 'File tồn tại và có nội dung' : (charactersRead.error || 'File rỗng'),
      'Nếu đã tạo nhan-vat.md thì file phải đọc được và không rỗng',
      ['SKILL.md'],
      'Bổ sung nhan-vat.md, hoặc nếu đã ghi nhân vật ở mục Phác thảo nhân vật trong thiet-lap.md thì xóa file rỗng.',
      'blocking'
    ))
  }

  if (!settingsRead.ok || !outlineRead.ok) return report(project, checks, { strict })

  const settings = settingsRead.text
  const outline = outlineRead.text
  const isImportedSettings = /^#{1,6}[ \t]*(?:Lối viết phần đã có|Nền tảng viết tiếp)/im.test(settings)
  const isImportedPartial = isImportedSettings && /bản dở dang|viết dở/i.test(settings)
  const isImportedOrLegacySettings =
    isImportedSettings || /^#{1,6}[ \t]*Kiểm tra thiết kế Phase 2/im.test(settings)

  const platformMatch = settings.match(/Nền tảng mục tiêu\s*[：:]\s*([^\n|]+?)(?:\s*$|\s*[（(])/im)
  const platformVal = platformMatch ? platformMatch[1].trim() : ''
  const knownPlatform = /^(?:Fanqie|Zhihu|Qimao|Heiyan|Dianzhong|Wattpad|TruyenFull|Metruyenchu|NovelToon|Dreame|Kakaopage|Chưa chốt|Chưa định|Khác)/i.test(platformVal)
  checks.push(makeCheck(
    'phase2.platform-declared',
    Boolean(knownPlatform),
    settingsName,
    platformVal ? `Nền tảng mục tiêu: ${platformVal}` : 'Chưa thấy trường Nền tảng mục tiêu hợp lệ',
    'Nên ghi rõ "Nền tảng mục tiêu: Fanqie / Zhihu / Wattpad / NovelToon / Metruyenchu / Chưa chốt" hoặc nền tảng bạn đăng',
    ['SKILL.md'],
    'Rà lại nền tảng mục tiêu: nếu tự chọn nền tảng khác thì có thể giữ nguyên; nếu thiếu thì bổ sung vào thông tin cơ bản của thiet-lap.md.',
    'advisory'
  ))

  const genrePacks = listGenrePacks()
  const genreNames = genrePacks.map((pack) => pack.name)
  const genreSelection = resolveGenreSelection(settings, genrePacks)
  const pendingImport = isImportedSettings && /^\[?(?:Chờ bổ sung|Cần bổ sung)\]?$/i.test(genreSelection.value)
  const genreOk = genreSelection.ok || pendingImport
  const genreEvidence = genreSelection.ok ? `Thể loại: ${genreSelection.pack.name}`
    : pendingImport ? 'Truyện ngắn nhập vào tạm ghi [Chờ bổ sung], khi lên ý tưởng viết tiếp cần chọn tên gói chính thức'
    : `Cần chọn lại thể loại: ${genreSelection.message} Hãy điền đúng một tên gói thể loại chính thức.`
  checks.push(makeCheck(
    'phase2.genre-reference-declared',
    genreOk,
    settingsName,
    genreEvidence,
    `Nên ghi trong mục Điểm ý tưởng: "Thể loại: <tên-gói>" (một trong: ${genreNames.join(' / ')}; nếu không khớp nhánh riêng thì chọn "truyen-ngan-tong-hop")`,
    ['SKILL.md', 'references/genre-styles/*.md'],
    'Chọn lại gói theo xung đột chính, kỳ vọng độc giả và kết truyện rồi cập nhật "Thể loại:". Nếu không có gói chuyên biệt thì dùng "truyen-ngan-tong-hop".',
    'advisory'
  ))

  const movesMatch = settings.match(/(?:Chiêu thức cốt lõi|Mô-típ cốt lõi)\s*[：:]\s*([^\n]+)/i)
  let moves = []
  if (movesMatch) {
    moves = movesMatch[1].split(/[；;]|\s\/\s/).map((item) => item.trim()).filter(Boolean)
  } else {
    const section = settings.match(/^#{2,6}[ \t]*(?:Mô-típ dùng trong truyện|Công thức dùng trong truyện)[^\n]*\n([\s\S]*?)(?=^#{1,6}[ \t]|(?![\s\S]))/im)
    if (section) {
      moves = section[1].split(/\r?\n/)
        .map((line) => line.match(/^[ \t]*[-*][ \t]+(.+)$/))
        .filter(Boolean)
        .map((match) => match[1].trim())
        .filter((item) => item && !/^\[(?:Chờ bổ sung|Cần bổ sung)\]$/i.test(item) && !/^Cấu trúc tham chiếu/i.test(item))
    }
  }
  checks.push(makeCheck(
    'phase2.genre-moves-declared',
    moves.length >= 2 && moves.length <= 3,
    settingsName,
    moves.length ? `Nhận diện ${moves.length} mô-típ` : 'Mục "Mô-típ dùng trong truyện" chưa có mục nào',
    'Nên ghi 2–3 mô-típ dưới mục "Mô-típ dùng trong truyện", mỗi dòng một ý',
    ['SKILL.md'],
    'Rà lại số lượng mô-típ: nên gom về 2–3 ý rõ ràng; nếu chủ đích tăng giảm theo độ dài thì giữ nguyên sau khi xác nhận.',
    'advisory'
  ))

  const villainSkipped = /Phản diện(?:\s*\/\s*thiết kế phản diện)?\s*[：:]\s*(?:Không có|Không áp dụng|Không)\s*[（(][^)）]+[)）]/i.test(settings)
  const villainFields = ['Thân phận', 'Động cơ', 'Cách gây hại', 'Điểm yếu chí tử', 'Kết cục']
  const missingVillainFields = villainFields.filter((field) => !new RegExp(`(?:^|\\n)\\s*[-*]?\\s*${field}\\s*[：:]`, 'im').test(settings))
  const villainOk = villainSkipped || missingVillainFields.length === 0
  checks.push(makeCheck(
    'phase2.villain-contract',
    villainOk,
    settingsName,
    villainSkipped ? 'Đã nêu rõ không có phản diện' : (villainOk ? 'Đủ 5 trường phản diện' : `Thiếu trường: ${missingVillainFields.join(', ')}`),
    'Nếu không có phản diện, nên ghi "Phản diện: Không có (lý do)"; nếu có thì điền đủ Thân phận, Động cơ, Cách gây hại, Điểm yếu chí tử, Kết cục',
    ['SKILL.md'],
    'Rà lại thiết lập phản diện: nếu có phản diện cụ thể thì bổ sung trường còn thiếu; nếu không có phản diện thì giải thích ngắn gọn.',
    'advisory'
  ))

  const placeholderFields = [
    'Tham khảo thể loại', 'Thể loại', 'Chiêu thức cốt lõi', 'Mô-típ cốt lõi',
    'Thiết kế phản diện', 'Phản diện', 'Loại cú ngoặt', 'Vị trí cú ngoặt',
    'Cú ngoặt ở', 'Điểm trả phí', 'Nền tảng mục tiêu', 'Số từ mục tiêu',
  ]
  const fieldLine = new RegExp(`^[ \\t]*[-*]?[ \\t]*(?:${placeholderFields.join('|')})[ \\t]*[：:]`, 'i')
  let inMoves = false
  const placeholderLines = []
  settings.split(/\r?\n/).forEach((text, index) => {
    if (/^#{1,6}[ \t]/.test(text)) inMoves = /(?:Mô-típ dùng trong truyện|Công thức dùng trong truyện)/i.test(text)
    const watched = fieldLine.test(text) || (inMoves && /^[ \t]*[-*][ \t]/.test(text))
    if (watched && /\{[^}]*\}/.test(text)) placeholderLines.push({ line: index + 1, text })
  })
  checks.push(makeCheck(
    'phase2.no-template-placeholders',
    placeholderLines.length === 0,
    settingsName,
    placeholderLines.length
      ? `Các dòng còn placeholder mẫu {}: ${placeholderLines.map((entry) => entry.line).join(', ')}`
      : 'Phần ý tưởng và mô-típ không còn placeholder {} bỏ trống',
    'Điền nội dung thiết kế thực tế cho ý tưởng và "Mô-típ dùng trong truyện", không để sót placeholder {}',
    ['SKILL.md'],
    'Chỉ thay placeholder {} ở các dòng được báo bằng thiết kế thật của truyện, không viết lại trường khác.',
    'blocking'
  ))

  const lines = outline.split(/\r?\n/)
  let headerAt = -1
  let headerCells = null
  for (let index = 0; index < lines.length; index++) {
    const cells = parseTableLine(lines[index])
    if (cells && STAGE_NAMES.includes(cells[0])) {
      headerAt = index
      headerCells = cells
      break
    }
  }
  const column = {}
  const unknownCells = []
  const duplicateRoles = []
  if (headerCells) {
    headerCells.forEach((cell, index) => {
      const spec = OUTLINE_COLUMNS.find((item) => item.names.includes(cell))
      if (spec) {
        if (spec.role in column) duplicateRoles.push(cell)
        else column[spec.role] = index
      } else if (!OPTIONAL_COLUMNS.includes(cell)) {
        unknownCells.push(cell)
      }
    })
  }
  const missingColumns = OUTLINE_COLUMNS.filter((item) => !(item.role in column)).map((item) => item.names[0])
  const legacyHeader = Boolean(headerCells) && headerCells.some((cell) =>
    OUTLINE_COLUMNS.some((item) => item.names.indexOf(cell) > 0))
  const coreHeaderOk = Boolean(headerCells) && missingColumns.length === 0 && duplicateRoles.length === 0
  let headerEvidence = `Chưa tìm thấy bảng Markdown mở đầu bằng cột "${STAGE_NAMES[0]}"`
  if (headerCells) {
    const problems = []
    if (missingColumns.length) problems.push(`thiếu cột: ${missingColumns.join(', ')}`)
    if (duplicateRoles.length) problems.push(`trùng cột: ${duplicateRoles.join(', ')}`)
    headerEvidence = `Tiêu đề bảng ${headerCells.length} cột: ${headerCells.join(' | ')}` +
      (problems.length ? `; ${problems.join('; ')}` : (legacyHeader ? ' (tên cột cũ, vẫn chấp nhận)' : ''))
  }
  checks.push(makeCheck(
    'phase2.outline-header',
    coreHeaderOk,
    'dan-y-phan.md',
    headerEvidence,
    `Bảng phải có đủ 5 cột cốt lõi: ${OUTLINE_HEADERS.join(' | ')}; các cột khác là tùy chọn`,
    ['SKILL.md'],
    'Chỉ sửa các cột cốt lõi bị thiếu hoặc trùng ở dòng tiêu đề, không động tới nội dung đã chốt ở từng phần.',
    'blocking'
  ))
  checks.push(makeCheck(
    'phase2.outline-custom-columns',
    unknownCells.length === 0,
    'dan-y-phan.md',
    unknownCells.length ? `Cột tự đặt/chưa đăng ký: ${unknownCells.join(', ')}` : 'Không có cột tự đặt ngoài chuẩn',
    `Các cột chuẩn là ${OUTLINE_HEADERS.join(' | ')} cùng các cột tùy chọn đã biết`,
    ['SKILL.md'],
    'Kiểm tra cột tự đặt: nếu cố ý thêm cột phụ và mọi dòng đều khớp thì có thể giữ; nếu gõ sai tên cột thì đổi về tên chuẩn.',
    'advisory'
  ))

  const rows = []
  if (headerAt >= 0) {
    for (let index = headerAt + 1; index < lines.length; index++) {
      const cells = parseTableLine(lines[index])
      if (!cells) {
        if (rows.length) break
        continue
      }
      if (isSeparatorRow(cells)) continue
      rows.push({ line: index + 1, cells })
    }
  }
  const width = headerCells ? headerCells.length : 0
  const rowShapeFailures = rows.filter((row) => row.cells.length !== width)
  checks.push(makeCheck(
    'phase2.outline-data-rows',
    rows.length > 0 && rowShapeFailures.length === 0,
    'dan-y-phan.md',
    rows.length === 0
      ? 'Không có dòng dữ liệu nào dưới tiêu đề bảng'
      : (rowShapeFailures.length
        ? `Các dòng lệch số cột: ${rowShapeFailures.map((row) => row.line).join(', ')}`
        : `Nhận diện ${rows.length} phần, số cột khớp với tiêu đề`),
    'Dưới tiêu đề bảng phải có ít nhất 1 dòng dữ liệu và mỗi dòng có số cột bằng tiêu đề',
    ['SKILL.md'],
    'Chỉ bổ sung phần bị thiếu hoặc sửa lệch cột ở các dòng được báo.',
    'blocking'
  ))

  const shapedRows = coreHeaderOk ? rows.filter((item) => item.cells.length === width) : []
  const cell = (row, role) => (role in column ? (row.cells[column[role]] || '') : '')
  const emptyProgress = shapedRows.filter((row) => !cell(row, 'progress').trim()).map((row) => row.line)
  checks.push(makeCheck(
    'phase2.outline-subevents',
    shapedRows.length > 0 && emptyProgress.length === 0,
    'dan-y-phan.md',
    emptyProgress.length
      ? `Các dòng bỏ trống cột "Chuyện xảy ra trong phần này": ${emptyProgress.join(', ')}`
      : (shapedRows.length ? `Cả ${shapedRows.length} phần đều đã ghi chuyện xảy ra` : 'Tiêu đề hoặc số cột bảng đang lỗi, xem hai mục trước'),
    'Mỗi phần ghi một câu tóm tắt chuyện xảy ra trong phần đó',
    ['SKILL.md'],
    'Chỉ bổ sung cột "Chuyện xảy ra trong phần này" ở các dòng bị báo, không viết lại cột khác hay phần khác.',
    'blocking'
  ))

  // Chuẩn hóa cách viết "khoảng 10.000-13.000 từ" / "5k" / "1,2 vạn" về số nguyên trước khi đọc.
  const targetLine = (settings.match(/Số từ mục tiêu\s*[：:][^\n]*/i) || [''])[0]
    .replace(/(\d+(?:[.,]\d+)?)\s*k\b/gi, (_, a) => String(Math.round(Number(a.replace(',', '.')) * 1000)))
    .replace(/(\d+(?:\.\d+)?)\s*((?:[-–—~～]|đến|tới)\s*)(\d+(?:\.\d+)?)\s*vạn/gi,
      (_, a, sep, b) => `${Math.round(Number(a) * 10000)}${sep}${Math.round(Number(b) * 10000)}`)
    .replace(/(\d+(?:\.\d+)?)\s*vạn/gi, (_, a) => String(Math.round(Number(a) * 10000)))
  const targetMatch = targetLine.match(/Số từ mục tiêu\s*[：:]\s*(?:khoảng\s*)?([\d.,]+)\s*(?:từ)?\s*(?:[-–—~～]|đến|tới)\s*([\d.,]+)\s*(?:từ)?/i) ||
    targetLine.match(/Số từ mục tiêu\s*[：:]\s*(?:khoảng\s*)?([\d.,]+)\s*(?:từ)?/i)
  const toNumber = (value) => Number(String(value).replace(/[.,]/g, ''))
  const targetLow = targetMatch ? toNumber(targetMatch[1]) : null
  const targetHigh = targetMatch && targetMatch[2] !== undefined ? toNumber(targetMatch[2]) : targetLow
  const statedTarget = targetLow
  const rowTargets = shapedRows.map((row) => {
    const match = cell(row, 'words').match(/([\d.,]+)/)
    return match ? Number(match[1].replace(/[.,]/g, '')) : null
  })
  const targetSum = rowTargets.every((value) => Number.isFinite(value))
    ? rowTargets.reduce((sum, value) => sum + value, 0)
    : null
  const isRange = targetHigh !== null && targetHigh !== targetLow
  const targetPendingOnImport = isImportedPartial && /\[(?:Chờ bổ sung|Cần bổ sung)\]/i.test(targetLine)
  const statedTargetOk = targetPendingOnImport ||
    (statedTarget !== null && statedTarget >= 1000 && targetHigh <= 200000 && targetHigh >= targetLow)
  checks.push(makeCheck(
    'phase2.target-wordcount',
    statedTargetOk,
    settingsName,
    targetPendingOnImport
      ? 'Bản nhập dở dang tạm ghi [Chờ bổ sung] cho số từ mục tiêu, sẽ chốt khi lên ý tưởng viết tiếp'
      : (statedTarget === null ? 'Không nhận diện hoặc không phân tích được số từ mục tiêu' : `Mục tiêu thiết lập: ${isRange ? `${targetLow}-${targetHigh}` : statedTarget}`),
    'Số từ mục tiêu trong thiet-lap.md phải là số nguyên dương từ 1000–200000 hoặc khoảng hợp lệ (min ≤ max)',
    ['SKILL.md'],
    'Chỉ bổ sung hoặc sửa số từ mục tiêu hợp lệ trong phần thông tin cơ bản của thiet-lap.md.',
    'blocking'
  ))

  const targetSumOk = statedTargetOk && shapedRows.length > 0 && shapedRows.length === rows.length && targetSum !== null &&
    (isImportedPartial
      ? (targetPendingOnImport || targetSum <= targetHigh * 1.05)
      : (isRange
        ? targetSum >= targetLow && targetSum <= targetHigh
        : Math.abs(targetSum - statedTarget) <= statedTarget * 0.05))
  checks.push(makeCheck(
    'phase2.target-word-sum',
    targetSumOk,
    `${settingsName}, dan-y-phan.md`,
    isImportedPartial
      ? `Tổng số từ các phần đã nhập: ${targetSum === null ? 'có giá trị không phải số' : targetSum} (mục tiêu toàn truyện: ${targetPendingOnImport ? '[Chờ bổ sung]' : (isRange ? `${targetLow}-${targetHigh}` : statedTarget)})`
      : `Mục tiêu thiết lập: ${statedTarget === null ? 'chưa rõ' : (isRange ? `${targetLow}-${targetHigh}` : statedTarget)}; tổng dàn ý: ${targetSum === null ? 'có giá trị không phải số' : targetSum}`,
    'Nên ghi số từ mục tiêu dạng số cho từng dòng dàn ý; tổng nằm trong khoảng mục tiêu hoặc sai số ≤ 5% nếu là số cố định',
    ['SKILL.md'],
    'Rà lại phân bổ số từ từng phần: nếu lệch nhiều thì điều chỉnh nhẹ phân bổ, không thêm/bớt tình tiết chỉ để khớp số.',
    'advisory'
  ))

  const reversalMatch = settings.match(/(?:Vị trí cú ngoặt|Cú ngoặt ở)\s*[：:]\s*Phần\s*(\d+)/i)
  const noReversal = /Loại cú ngoặt\s*[：:]\s*Không có cú ngoặt/i.test(settings) &&
    /(?:Vị trí cú ngoặt|Cú ngoặt ở)\s*[：:]\s*Không áp dụng\s*[（(][^)）]+[)）]/i.test(settings)
  let reversalOk = false
  let reversalEvidence = 'Chưa thấy dòng "Cú ngoặt ở: Phần X (tổng Y phần)"'
  if (noReversal) {
    reversalOk = true
    reversalEvidence = 'Loại cú ngoặt là không có cú ngoặt, vị trí đã ghi không áp dụng kèm lý do'
  } else if (reversalMatch) {
    const reveal = Number(reversalMatch[1])
    reversalOk = reveal >= 1 && reveal <= rows.length
    reversalEvidence = `Khai báo cú ngoặt ở phần ${reveal}; dàn ý nhận diện ${rows.length} phần`
  }
  checks.push(makeCheck(
    'phase2.reversal-position',
    reversalOk,
    settingsName,
    reversalEvidence,
    'Khi có cú ngoặt nên ghi "Cú ngoặt ở: Phần X (tổng Y phần)" với X nằm trong số phần dàn ý; không có thì ghi "Loại cú ngoặt: Không có cú ngoặt" và "Cú ngoặt ở: Không áp dụng (lý do)"',
    ['SKILL.md'],
    'Kiểm tra số phần cú ngoặt có vượt quá tổng số phần trong dàn ý không; nếu truyện không có cú ngoặt và đã giải thích rõ thì giữ nguyên.',
    'advisory'
  ))

  const paywallMatch = settings.match(/Điểm trả phí\s*[：:]\s*(?:cuối\s*)?phần\s*(\d+)/i)
  const paywallSection = paywallMatch ? Number(paywallMatch[1]) : null
  const paywallRows = rows
    .map((row, index) => ({ section: index + 1, hook: cell(row, 'hook') }))
    .filter((row) => /điểm trả phí|paywall/i.test(row.hook))
  const paywallOk = paywallSection !== null && paywallRows.length === 1 &&
    paywallRows[0].section === paywallSection
  let paywallEvidence = `${settingsName} chưa khai báo theo mẫu "Điểm trả phí: cuối phần X"`
  if (paywallSection !== null && paywallRows.length === 0) {
    paywallEvidence = `${settingsName} khai báo cuối phần ${paywallSection}; cột "Điểm dừng cuối phần" trong dàn ý chưa đánh dấu điểm trả phí`
  } else if (paywallSection !== null && paywallRows.length > 0) {
    paywallEvidence = `${settingsName} khai báo cuối phần ${paywallSection}; dàn ý đánh dấu ở phần ${paywallRows.map((row) => row.section).join(', ')}`
  }
  checks.push(makeCheck(
    'phase2.paywall-in-both',
    paywallOk,
    `${settingsName}, dan-y-phan.md`,
    paywallEvidence,
    'Với nền tảng cần điểm ngắt trả phí, nên ghi "Điểm trả phí: cuối phần X" trong thiet-lap.md và đánh dấu tương ứng ở cột "Điểm dừng cuối phần" trong dan-y-phan.md',
    ['SKILL.md'],
    'Rà lại điểm trả phí: nếu nền tảng cần một điểm ngắt duy nhất thì đồng bộ cả hai file; nếu đăng miễn phí thì có thể giữ nguyên.',
    'advisory'
  ))

  let leadOk = false
  let leadEvidence = `${settingsName} chưa khai báo đoạn dẫn mở đầu hoặc mở lạnh`
  if (isImportedOrLegacySettings) {
    leadOk = true
    leadEvidence = 'Thiết lập nhập vào hoặc bản cũ, bỏ qua kiểm tra khai báo đoạn dẫn mở đầu'
  } else {
    const leadSection = settings.match(/^#{2,6}[ \t]*[^\n]*(?:Đoạn dẫn|Mở đầu|Mở lạnh)[^\n]*\n([\s\S]*?)(?=^#{1,6}[ \t]|(?![\s\S]))/im)
    const stripHtmlComments = (text) => {
      const src = text || ''
      let out = ''
      let cursor = 0
      while (cursor < src.length) {
        const start = src.indexOf('<!--', cursor)
        if (start === -1) {
          out += src.slice(cursor)
          break
        }
        out += src.slice(cursor, start)
        const end = src.indexOf('-->', start + 4)
        if (end === -1) {
          out += src.slice(start + 4)
          break
        }
        cursor = end + 3
      }
      return out
    }
    const leadBody = leadSection
      ? stripHtmlComments(leadSection[1]).split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !/^\{[^}]*\}$/.test(line) && !/^\[(?:Chờ bổ sung|Cần bổ sung)\]$/i.test(line))
      : []
    const leadField = settings.match(/^[ \t]*[-*]?[ \t]*(?:Đoạn dẫn|Mở lạnh)[^：:\n]*[：:][ \t]*([^\n]+)$/im)
    const leadFieldVal = leadField ? leadField[1].trim() : ''
    const hasLeadField = Boolean(leadFieldVal) && !/^\{[^}]*\}$/.test(leadFieldVal) && !/^(?:\[?(?:Chờ bổ sung|Cần bổ sung)\]?|không|không có)$/i.test(leadFieldVal)
    if (leadBody.length > 0 || hasLeadField) {
      leadOk = true
      leadEvidence = leadBody.length > 0 ? `${settingsName} đã có mục đoạn dẫn / mở lạnh` : `${settingsName} đã khai báo trường đoạn dẫn / mở lạnh`
    }
  }
  checks.push(makeCheck(
    'phase2.lead-declared',
    leadOk,
    settingsName,
    leadEvidence,
    'Nên khai báo đoạn dẫn mở đầu trong thiet-lap.md (100–250 từ vào thẳng điểm hút và móc câu) để vào chính văn là đụng xung đột ngay',
    ['SKILL.md'],
    'Rà lại đoạn dẫn: nếu viết kiểu truyện ngắn mạng vào thẳng tình huống thì bổ sung nháp đoạn dẫn hoặc ý chính mở màn; nếu cố ý bỏ qua thì giữ nguyên.',
    'advisory'
  ))

  let paywallRatioOk = true
  let paywallRatioEvidence = 'Chưa khai báo điểm trả phí hoặc tổng dưới 5 phần, bỏ qua kiểm tra tỷ lệ vị trí điểm trả phí'
  if (paywallSection !== null && rows.length >= 5) {
    const ratio = paywallSection / rows.length
    const pct = Math.round(ratio * 100)
    const sectionRatioOk = ratio >= 0.20 && ratio <= 0.55
    const hasValidRowTargets = shapedRows.length === rows.length && targetSum !== null && targetSum > 0 &&
      paywallSection >= 1 && paywallSection <= rowTargets.length
    if (hasValidRowTargets) {
      const cumTarget = rowTargets.slice(0, paywallSection).reduce((sum, val) => sum + val, 0)
      const charRatio = cumTarget / targetSum
      const charPct = Math.round(charRatio * 100)
      paywallRatioOk = sectionRatioOk && charRatio >= 0.20 && charRatio <= 0.55
      paywallRatioEvidence = `Điểm trả phí ở phần ${paywallSection} / ${rows.length} phần (theo số phần ${pct}%, theo số từ mục tiêu ${cumTarget}/${targetSum} ≈ ${charPct}%)`
    } else {
      paywallRatioOk = sectionRatioOk
      paywallRatioEvidence = `Điểm trả phí ở phần ${paywallSection} / ${rows.length} phần (${pct}%)`
    }
  }
  checks.push(makeCheck(
    'phase2.paywall-position-ratio',
    paywallRatioOk,
    `${settingsName}, dan-y-phan.md`,
    paywallRatioEvidence,
    'Khi có ≥5 phần, điểm trả phí nên rơi vào khoảng 32%–44% (biên độ chấp nhận 20%–55%, thường cuối phần 2–4)',
    ['SKILL.md'],
    'Rà lại vị trí điểm trả phí: quá muộn dễ loãng đoạn miễn phí, quá sớm dễ thiếu dồn nén; tinh chỉnh theo tỷ lệ đọc thử của nền tảng.',
    'advisory'
  ))

  return report(project, checks, { strict })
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
  }
}

function report(project, checks, options = {}) {
  const strict = Boolean(options && options.strict)
  const hardFailures = checks.filter((check) => !check.ok && check.severity === 'blocking')
  const softWarnings = checks.filter((check) => !check.ok && check.severity === 'advisory')
  const findings = [...hardFailures, ...softWarnings]
  const failures = strict ? findings : hardFailures
  return {
    schema_version: 1,
    verifier: 'story-short-write.phase2-contract',
    project,
    strict,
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

const USAGE = 'Cách dùng: node scripts/check-phase2-contract.js --json [--strict] [project-dir]\n'

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(USAGE)
    return 0
  }
  let strict = false
  const args = []
  for (const arg of argv) {
    if (arg === '--json') continue
    if (arg === '--strict') { strict = true; continue }
    args.push(arg)
  }
  if (args.length > 1 || args.some((arg) => arg.startsWith('--'))) {
    process.stderr.write(USAGE)
    return 2
  }
  const result = verify(args[0] || '.', { strict })
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  return result.ok ? 0 : 1
}

if (require.main === module) process.exitCode = main(process.argv.slice(2))

module.exports = { OUTLINE_HEADERS, OPTIONAL_COLUMNS, verify }

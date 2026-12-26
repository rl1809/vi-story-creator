#!/usr/bin/env node
/**
 * Bộ kiểm tra cấu trúc dàn ý chi tiết chương xác định cho story-long-write (đồng bộ sang story-import).
 *
 * Cách dùng:
 *   node scripts/check-outline-contract.js --json [--strict] <duong-dan-dan-y...>
 *   node scripts/check-outline-contract.js --json [--strict] --project <thu-muc-truyen> --chapter N
 * Mã thoát: 0 = đạt (không lỗi chặn; cảnh báo mềm được phép trừ khi bật --strict),
 *           1 = lỗi chặn hợp đồng dàn ý (hoặc cảnh báo mềm khi bật --strict),
 *           2 = tham số không hợp lệ.
 */

'use strict'

const fs = require('fs')
const path = require('path')
const {
  METRIC: CALIBER,
  parseTargetField: parseWordcountTarget,
  parseRangeField: parseWordcountRange,
  parseMetricField,
} = require('./wordcount_core.js')

const FIELD_NAMES = [
  ['Sự kiện lõi'],
  ['Mục tiêu số từ', 'Mục tiêu độ dài'],
  ['Thuộc phân đoạn', 'Mã phân đoạn / Vị trí'],
  ['Cảm xúc mục tiêu'],
  ['Mục tiêu chính / Lựa chọn then chốt'],
  ['Móc đầu chương'],
  ['Điểm đã'],
]
const FIELDS = FIELD_NAMES.map((names) => names[0])
const SOFT_FIELD_NAMES = [
  ['Sự kiện lõi'],
  ['Thuộc phân đoạn', 'Mã phân đoạn / Vị trí'],
  ['Móc đầu chương'],
  ['Điểm đã'],
]
const SOFT_FIELDS = SOFT_FIELD_NAMES.map((names) => names[0])
const SUBSECTION_NAMES = [
  ['Diễn biến chương', 'Tóm tắt nội dung'],
  ['Bố cục tình tiết'],
  ['Quan hệ nhân vật và thứ tự xuất hiện'],
  ['Chi tiết hóa tình tiết'],
]
const FIVE_ACT = ['Mở đầu', 'Diễn biến', 'Bước ngoặt', 'Cao trào', 'Kết thúc']
const PLOT_HEADER_FIRST = /^(?:#|STT|Số thứ tự)$/i
const INTENT_FIELDS = ['Cảm xúc mục tiêu', 'Mục tiêu chính / Lựa chọn then chốt']
const REF_DIR_PREFIX = /^(?:thiet-lap|dan-y|theo-doi|chuong|ghi-chu-doc-gia|doi-chieu|tham-chieu)\//
const TEMPLATE_REFERENCES = ['references/flow-outline.md', 'references/outline-reverse-rules.md']
  .filter((rel) => fs.existsSync(path.join(__dirname, '..', rel)))

const parseWordcountCaliber = (text) => parseMetricField(text).ok

function fieldPattern(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^\\s*[-*+]\\s*\\*{0,2}${escaped}\\*{0,2}\\s*[：:]`, 'm')
}

function readUtf8(file) {
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) {
      return {
        ok: false,
        text: '',
        error: `Đường dẫn không phải file dàn ý thường (đang truyền thư mục hoặc file đặc biệt): ${file}; hãy truyền đường dẫn .md cụ thể hoặc dùng --project <thu-muc-truyen> --chapter N`,
      }
    }
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    return { ok: text.trim().length > 0, text }
  } catch (error) {
    return { ok: false, text: '', error: error.message }
  }
}

function makeCheck(id, ok, file, evidence, expected, repair, severity = 'blocking') {
  return { id, ok, severity, file, evidence, expected, references: TEMPLATE_REFERENCES, repair }
}

function parseTableRow(line) {
  const trimmed = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  return trimmed.slice(1, -1).split('|').map((cell) => cell.replace(/\*\*/g, '').replace(/`/g, '').trim())
}

function resolveBookRoot(file, projectRoot) {
  if (projectRoot) return path.resolve(projectRoot)
  const parent = path.dirname(path.resolve(file))
  return path.basename(parent) === 'dan-y' ? path.dirname(parent) : null
}

function hasExistingChapterProse(file, projectRoot) {
  const bookRoot = resolveBookRoot(file, projectRoot)
  const chMatch = path.basename(file).match(/^dan-y-chuong-0*(\d+)(?:[-_].*)?\.md$/)
  if (!bookRoot || !chMatch) return false
  const wanted = Number(chMatch[1])
  if (!Number.isInteger(wanted) || wanted < 1) return false
  const proseDir = path.join(bookRoot, 'chuong')
  try {
    return fs.readdirSync(proseDir).some((entry) => {
      if (entry.includes('_ban-goc_') || entry.includes('_nguyen-ban_')) return false
      const match = entry.match(/^chuong-0*(\d+)(?:[_\- ].*)?\.md$/)
      if (!match || Number(match[1]) !== wanted) return false
      try { return fs.statSync(path.join(proseDir, entry)).isFile() } catch { return false }
    })
  } catch {
    return false
  }
}

function checkSettingRefs(text, name, file, projectRoot) {
  const bookRoot = resolveBookRoot(file, projectRoot)
  if (!bookRoot) {
    return makeCheck(
      'outline.setting-refs-exist',
      true,
      name,
      'Không xác định được thư mục truyện, bỏ qua',
      'Mọi file nội bộ dự án được dàn ý trích dẫn đều tồn tại thực tế',
      'Không cần sửa.',
      'advisory'
    )
  }
  const refs = new Set()
  const pattern = /`([^`\n]+?\.md)[^`\n]*`/g
  let match
  while ((match = pattern.exec(text)) !== null) {
    const token = match[1].trim().replace(/\\/g, '/')
    if (token.includes('{') || token.includes('}')) continue
    if (REF_DIR_PREFIX.test(token) || /^\.{1,2}\//.test(token)) refs.add(token)
  }
  const missing = []
  for (const token of refs) {
    const base = /^\.{1,2}\//.test(token) ? path.dirname(path.resolve(file)) : bookRoot
    try { if (!fs.statSync(path.resolve(base, token)).isFile()) missing.push(token) } catch { missing.push(token) }
  }
  return makeCheck(
    'outline.setting-refs-exist',
    missing.length === 0,
    name,
    missing.length ? `Đường dẫn trích dẫn không phải file hợp lệ: ${missing.join(', ')}` : `${refs.size} trích dẫn nội bộ đều tồn tại`,
    'Mỗi file .md nội bộ dự án được dàn ý trích dẫn đều tồn tại thực tế',
    'Rà lại đường dẫn trích dẫn: nếu là thiết lập đã chốt thì tạo bổ sung theo quy tắc ba cấp hoặc sửa đúng đường dẫn; nếu chỉ là ý tưởng tạm có thể giữ nguyên.',
    'advisory'
  )
}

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

function verify(file, projectRoot = null, options = {}) {
  const strict = Boolean(options && options.strict)
  const chapter = options && options.chapter ? Number(options.chapter) : null
  const name = path.basename(file)
  const read = readUtf8(file)
  const checks = [makeCheck(
    'outline.readable',
    read.ok,
    name,
    read.ok ? 'File tồn tại và có nội dung' : (read.error || 'File rỗng'),
    'File dàn ý chi tiết tồn tại và có nội dung',
    'Chỉ bổ sung file dàn ý còn thiếu, không sửa các chương khác cùng lô.',
    'blocking'
  )]
  if (!read.ok) return report(file, checks, {}, { strict })
  let text = read.text
  if (chapter && options.fromRangeFile) {
    const slice = extractChapterSlice(read.text, chapter)
    if (slice === null) {
      checks.push(makeCheck(
        'outline.chapter-slice-found',
        false,
        name,
        `Không tìm thấy tiểu mục Chương ${chapter} trong file dàn ý dải chương ${name}`,
        `File dàn ý dải chương phải có mục "## Chương ${chapter}" hoặc "### Chương ${chapter}"`,
        `Bổ sung mục Chương ${chapter} vào ${name}, hoặc tạo file riêng dan-y-chuong-${String(chapter).padStart(3, '0')}.md.`,
        'blocking'
      ))
      return report(file, checks, {}, { strict })
    }
    text = slice
  }

  const missingSoftFields = SOFT_FIELD_NAMES
    .filter((names) => !names.some((f) => fieldPattern(f).test(text)))
    .map((names) => names[0])
  checks.push(makeCheck(
    'outline.required-fields',
    missingSoftFields.length === 0,
    name,
    missingSoftFields.length ? `Thiếu trường thường/tùy chọn: ${missingSoftFields.join(', ')}` : `Đủ ${SOFT_FIELDS.length} trường thường`,
    `Nên điền đủ theo mẫu chuẩn: ${SOFT_FIELDS.join(', ')}; chưa rõ có thể ghi [Cần bổ sung]`,
    'Rà lại các trường thiếu: bổ sung hoặc ghi [Cần bổ sung]; nếu cấu trúc chương cố ý lược bỏ thì xác nhận giữ nguyên.',
    'advisory'
  ))

  const missingIntent = []
  const hollowIntent = []
  for (const field of INTENT_FIELDS) {
    const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = text.match(new RegExp(`^\\s*[-*+]\\s*\\*{0,2}${escaped}\\*{0,2}\\s*[：:]\\s*(.*)$`, 'm'))
    if (!match) {
      missingIntent.push(field)
    } else if (match[1].replace(/\[(?:Cần bổ sung|Chưa điền)\]|\{[^}]*\}/gi, '').replace(/[\s、，,。;；]/g, '').length === 0) {
      hollowIntent.push(field)
    }
  }
  const intentProblems = []
  if (missingIntent.length) intentProblems.push(`Thiếu trường ý định cốt lõi: ${missingIntent.join(', ')}`)
  if (hollowIntent.length) intentProblems.push(`Chỉ có chữ giữ chỗ, chưa có nội dung thật: ${hollowIntent.join(', ')}`)
  checks.push(makeCheck(
    'outline.intent-fields-substantive',
    intentProblems.length === 0,
    name,
    intentProblems.length ? intentProblems.join('; ') : 'Cả "Cảm xúc mục tiêu" và "Mục tiêu chính / Lựa chọn then chốt" đều có nội dung thực tế',
    '"Cảm xúc mục tiêu" ghi rõ trạng thái trước → sau; "Mục tiêu chính / Lựa chọn then chốt" ghi rõ chương này muốn gì và phải chọn gì. Hai mục này bắt buộc, không nhận [Cần bổ sung]',
    'Bổ sung và thay hai trường này bằng biến đổi cảm xúc và lựa chọn thực tế của chương; giữ nguyên các trường khác.',
    'blocking'
  ))

  const missingSubs = SUBSECTION_NAMES
    .filter((names) => !names.some((sub) => new RegExp(`^#{3,4}\\s*${sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm').test(text)))
    .map((names) => names[0])
  checks.push(makeCheck(
    'outline.subsections',
    missingSubs.length === 0,
    name,
    missingSubs.length ? `Thiếu tiểu mục: ${missingSubs.join(', ')}` : 'Đủ bốn tiểu mục',
    'Nên có đủ 4 tiểu mục: Diễn biến chương / Bố cục tình tiết / Quan hệ nhân vật và thứ tự xuất hiện / Chi tiết hóa tình tiết (vẫn nhận tên cũ "Tóm tắt nội dung")',
    'Kiểm tra có sót thông tin cần thiết không; nếu chỉ đặt tiêu đề riêng mà đủ nội dung thì có thể giữ nguyên.',
    'advisory'
  ))

  const missingActs = FIVE_ACT.filter((act) => !fieldPattern(act).test(text))
  checks.push(makeCheck(
    'outline.five-act',
    missingActs.length === 0,
    name,
    missingActs.length ? `"Diễn biến chương" còn thiếu: ${missingActs.join(', ')}` : '"Diễn biến chương" đủ 5 dòng',
    'Nên viết đủ trong "Diễn biến chương": Mở đầu / Diễn biến / Bước ngoặt / Cao trào / Kết thúc',
    'Rà lại nhịp đẩy chương; chương chuyển tiếp hoặc đời thường không cần ép đủ 5 phần thì có thể giữ nguyên.',
    'advisory'
  ))

  let header = null
  for (const line of text.split(/\r?\n/)) {
    const cells = parseTableRow(line)
    if (cells && cells.length >= 3 && cells.length <= 5 && PLOT_HEADER_FIRST.test(cells[0])) {
      header = cells
      break
    }
  }
  const extraColumnsOk = (extra) => {
    const kinds = extra.map((cell) => (/độ phân giải|chi tiết/i.test(cell) ? 'res' : (/ranh giới|chừng mực|giới hạn/i.test(cell) ? 'bound' : null)))
    return !kinds.includes(null) && new Set(kinds).size === kinds.length && (!kinds.includes('bound') || kinds[kinds.length - 1] === 'bound')
  }
  const headerOk = Boolean(header) && /nhãn vai trò|tác dụng|vai trò/i.test(header[2]) && extraColumnsOk(header.slice(3))
  checks.push(makeCheck(
    'outline.plotpoint-table',
    headerOk,
    name,
    header ? `Tiêu đề bảng: ${header.join(' | ')}` : 'Không tìm thấy tiêu đề bảng | # | Nút tình tiết | Tác dụng |',
    'Mục "Chi tiết hóa tình tiết" nên dùng bảng 3 cột: # / Nút tình tiết (ai làm gì) / Tác dụng (tương thích cột phụ "độ phân giải", "ranh giới" cũ)',
    'Kiểm tra xem các nút tình tiết có rõ ràng và triển khai được không; nếu cần chuẩn hóa thì chuyển thành bảng 3 cột.',
    'advisory'
  ))

  checks.push(checkSettingRefs(text, name, file, projectRoot))

  const hasProse = hasExistingChapterProse(file, projectRoot)
  const [minTarget, maxTarget] = hasProse ? [1, 500000] : [500, 20000]
  const targetParse = parseWordcountTarget(text)
  const rangeParse = parseWordcountRange(text)
  const target = targetParse.value
  const caliberOk = parseWordcountCaliber(text)
  const targetLabel = {
    ok: target,
    missing: 'chưa nhận diện được',
    invalid: `sai định dạng (${targetParse.raw.join(', ')})`,
    conflict: `nhiều giá trị khác nhau (${targetParse.raw.join(', ')})`,
  }[targetParse.status]
  const rangeLabel = rangeParse.status === 'invalid'
    ? `; khoảng số từ sai định dạng (${rangeParse.raw.join(', ')})`
    : (rangeParse.value ? `; khoảng số từ: ${rangeParse.value.min}-${rangeParse.value.max}` : '')
  checks.push(makeCheck(
    'outline.wordcount-target',
    targetParse.status === 'ok' && target >= minTarget && target <= maxTarget && caliberOk && rangeParse.status !== 'invalid',
    name,
    `Mục tiêu số từ: ${targetLabel}; đơn vị đếm (không bắt buộc, nếu ghi phải là ${CALIBER}): ${caliberOk ? 'hợp lệ' : 'không hợp lệ'}${rangeLabel}`,
    `Mục tiêu số từ là số nguyên dương trong khoảng ${minTarget}-${maxTarget}; không cần ghi đơn vị đếm (nếu ghi chỉ chấp nhận ${CALIBER}); khi tác giả cho cận trên/dưới thì thêm dòng "Khoảng số từ: 2000-2600"`,
    'Chỉ bổ sung mục tiêu số từ, khoảng số từ hoặc xóa dòng đơn vị đếm sai; không sửa bố cục tình tiết.',
    'blocking'
  ))

  return report(file, checks, {
    wordcount: { target, target_status: targetParse.status, range: rangeParse.value, range_status: rangeParse.status },
  }, { strict })
}

function toScopeItem({ id, severity, file, evidence, expected, references, repair }) {
  return { id, severity, file, evidence, expected, references, repair }
}

function report(file, checks, extra = {}, options = {}) {
  const strict = Boolean(options && options.strict)
  const hardFailures = checks.filter((check) => !check.ok && check.severity === 'blocking')
  const softWarnings = checks.filter((check) => !check.ok && check.severity === 'advisory')
  const findings = [...hardFailures, ...softWarnings]
  const failures = strict ? findings : hardFailures
  return {
    schema_version: 1,
    verifier: 'story-long-write.outline-contract',
    file: path.resolve(file),
    strict,
    ok: failures.length === 0,
    status: failures.length > 0 ? 'fail' : (softWarnings.length > 0 ? 'warn' : 'pass'),
    ...extra,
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

function resolveChapter(project, chapter) {
  const dir = path.join(project, 'dan-y')
  let entries
  try { entries = fs.readdirSync(dir) } catch (error) { return { error: `Không đọc được ${dir}: ${error.message}` } }
  const wanted = Number(chapter)
  const hit = entries.find((entry) => {
    const match = entry.match(/^dan-y-chuong-0*(\d+)(?:_(?!\d+).*)?\.md$/) || entry.match(/^dan-y-chuong-0*(\d+)\.md$/)
    return match && Number(match[1]) === wanted
  })
  if (hit) return { file: path.join(dir, hit), fromRangeFile: false }
  const rangeHit = entries.find((entry) => {
    const match = entry.match(/^dan-y-chuong-0*(\d+)[-–—~～]0*(\d+)(?:[-_].*)?\.md$/)
    if (!match) return false
    const start = Number(match[1])
    const end = Number(match[2])
    return Number.isInteger(start) && Number.isInteger(end) && start <= wanted && wanted <= end
  })
  return rangeHit
    ? { file: path.join(dir, rangeHit), fromRangeFile: true }
    : { error: `Không có dàn ý cho Chương ${wanted} trong ${dir}` }
}

function parseArgs(argv) {
  const files = []
  let project = null
  let chapter = null
  let strict = false
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--json') continue
    if (arg === '--strict') { strict = true; continue }
    if (arg === '--project' || arg === '--chapter') {
      if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) return null
      if (arg === '--project') project = argv[++index]
      else chapter = argv[++index]
      continue
    }
    if (arg.startsWith('--')) return null
    files.push(arg)
  }
  if (project || chapter) {
    if (!project || !chapter || files.length || !/^\d+$/.test(chapter)) return null
    return { project, chapter, strict }
  }
  return files.length ? { files, strict } : null
}

const USAGE = 'Cách dùng: node scripts/check-outline-contract.js --json [--strict] <duong-dan-dan-y...> | --json [--strict] --project <thu-muc-truyen> --chapter N\n'

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(USAGE)
    return 0
  }
  const parsed = parseArgs(argv)
  if (!parsed) {
    process.stderr.write(USAGE)
    return 2
  }
  let targets = parsed.files
  let fromRangeFile = false
  if (!targets) {
    const resolved = resolveChapter(parsed.project, parsed.chapter)
    if (resolved.error) { process.stderr.write(`${resolved.error}\n`); return 2 }
    targets = [resolved.file]
    fromRangeFile = Boolean(resolved.fromRangeFile)
  }
  const reports = targets.map((file) =>
    verify(file, parsed.project || null, { strict: parsed.strict, chapter: parsed.chapter, fromRangeFile })
  )
  process.stdout.write(`${JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2)}\n`)
  return reports.every((entry) => entry.ok) ? 0 : 1
}

if (require.main === module) process.exitCode = main(process.argv.slice(2))

module.exports = { verify, parseWordcountTarget, parseWordcountRange, FIELDS, FIELD_NAMES, SOFT_FIELDS, SOFT_FIELD_NAMES, FIVE_ACT }

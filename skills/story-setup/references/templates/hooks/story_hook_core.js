"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const CURRENT_AGENTS_VERSION = 51

function readSentinel(root) {
  const file = path.join(root, ".story-deployed")
  if (!fs.existsSync(file)) return null
  let text = ""
  try {
    text = fs.readFileSync(file, "utf8")
  } catch {
    return {}
  }
  const fields = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const idx = rawLine.indexOf(":")
    if (idx <= 0) continue
    const key = rawLine.slice(0, idx).trim()
    if (!key || Object.prototype.hasOwnProperty.call(fields, key)) continue
    let value = rawLine.slice(idx + 1).trim()
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1).trim()
    }
    fields[key] = value
  }
  return fields
}

function agentsVersionNotice(root, options = {}) {
  const sentinel = options.sentinel !== undefined ? options.sentinel : readSentinel(root)
  if (sentinel === null) return ""
  const setupCmd = options.setupCommand || "/story-setup"
  const versionRaw = sentinel.agents_version || ""
  if (!/^[0-9]+$/.test(versionRaw)) {
    return `[WARN] .story-deployed thiếu số phiên bản agents_version. Hãy chạy lại ${setupCmd}.`
  }
  const version = Number.parseInt(versionRaw, 10)
  if (version < CURRENT_AGENTS_VERSION) {
    return `[WARN] story-setup agents_version=${version} thấp hơn v${CURRENT_AGENTS_VERSION}. Hãy chạy lại ${setupCmd} để làm mới hooks, agents và references (sau khi triển khai cần mở phiên mới).`
  }
  if (version > CURRENT_AGENTS_VERSION) {
    return `[WARN] story-setup agents_version=${version} cao hơn mức v${CURRENT_AGENTS_VERSION} mà hook này hỗ trợ. Đừng ghi đè hạ phiên bản; hãy cập nhật vi-story-creator trước.`
  }
  return ""
}

function realpathNative(value) {
  return typeof fs.realpathSync.native === "function"
    ? fs.realpathSync.native(value)
    : fs.realpathSync(value)
}

function canonicalPath(value) {
  let cur = path.resolve(value)
  const tail = []
  while (true) {
    try {
      const real = realpathNative(cur)
      return tail.length ? path.join(real, ...tail.reverse()) : real
    } catch {
      const parent = path.dirname(cur)
      if (parent === cur) return path.resolve(value)
      tail.push(path.basename(cur))
      cur = parent
    }
  }
}

function existingDir(value) {
  if (typeof value !== "string" || !value.trim()) return null
  try {
    const resolved = realpathNative(path.resolve(value))
    return fs.statSync(resolved).isDirectory() ? resolved : null
  } catch {
    return null
  }
}

function safeRelative(root, target) {
  try {
    const isInsideRel = (rel) =>
      Boolean(rel) && rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
    const rel = path.relative(path.resolve(root), path.resolve(target))
    if (isInsideRel(rel)) return rel.split(path.sep).join("/")
    const canonRel = path.relative(canonicalPath(root), canonicalPath(target))
    if (isInsideRel(canonRel)) return canonRel.split(path.sep).join("/")
    return String(target)
  } catch {
    return String(target)
  }
}

function resolveTarget(root, target, base = root) {
  const normalized = String(target || "").replace(/\\/g, "/")
  if (path.isAbsolute(normalized)) return path.resolve(normalized)
  if (/^[A-Za-z]:\//.test(normalized)) return "/" + path.win32.normalize(normalized).replace(/\\/g, "/")
  return path.resolve(base || root, normalized)
}

function firstLine(file) {
  try {
    return fs.readFileSync(file, "utf8").split(/\r?\n/, 1)[0].trim()
  } catch {
    return ""
  }
}

const SKIP_DISCOVERY_DIRS = new Set(["node_modules", "kho-phan-tich", "tham-khao"])

function isSkippedDiscoveryEntry(name) {
  return name.startsWith(".") || SKIP_DISCOVERY_DIRS.has(name)
}

function findFirst(base, maxDepth, predicate) {
  // maxDepth tương tự `find -maxdepth N`: mục trực tiếp của root ở độ sâu 1, thấy được độ sâu N, không thấy N+1.
  if (maxDepth <= 0) return null
  let entries = []
  try {
    entries = fs.readdirSync(base, { withFileTypes: true })
  } catch {
    return null
  }
  for (const entry of entries) {
    if (isSkippedDiscoveryEntry(entry.name)) continue
    const full = path.join(base, entry.name)
    if (predicate(full, entry)) return full
  }
  if (maxDepth === 1) return null
  for (const entry of entries) {
    if (!entry.isDirectory() || isSkippedDiscoveryEntry(entry.name)) continue
    const found = findFirst(path.join(base, entry.name), maxDepth - 1, predicate)
    if (found) return found
  }
  return null
}

function discoverActiveBook(root) {
  const declared = firstLine(path.join(root, ".active-book"))
  if (declared) {
    const candidate = existingDir(resolveTarget(root, declared))
    if (candidate) {
      // So sánh root theo realpath: existingDir đã giải candidate về đường dẫn thật, nên nếu root nằm
      // dưới symlink (như /tmp, /var trên macOS hoặc thư mục nhà dạng symlink), path.relative chưa giải
      // có thể trả về tiền tố ".." giả và bỏ qua .active-book hợp lệ.
      const rel = path.relative(existingDir(root) || path.resolve(root), candidate)
      if (!rel.startsWith("..") && !path.isAbsolute(rel)) return candidate
    }
  }
  const tracking = findFirst(root, 4, (_full, entry) => entry.isDirectory() && entry.name === "theo-doi")
  if (tracking) return path.dirname(tracking)
  const body = findFirst(root, 4, (_full, entry) => entry.isDirectory() && entry.name === "chuong")
  if (body) return path.dirname(body)
  const bodyFile = findFirst(root, 4, (_full, entry) => entry.isFile() && entry.name === "ban-thao.md")
  return bodyFile ? path.dirname(bodyFile) : null
}

function discoverAllBooks(root) {
  const books = new Map()
  function walk(base, depth) {
    if (depth <= 0) return
    let entries = []
    try { entries = fs.readdirSync(base, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (isSkippedDiscoveryEntry(entry.name)) continue
      const full = path.join(base, entry.name)
      if (entry.isDirectory() && (entry.name === "theo-doi" || entry.name === "chuong")) {
        books.set(path.dirname(full), path.dirname(full))
      } else if (entry.isFile() && entry.name === "ban-thao.md") {
        books.set(path.dirname(full), path.dirname(full))
      }
    }
    if (depth === 1) return
    for (const entry of entries) {
      if (!entry.isDirectory() || isSkippedDiscoveryEntry(entry.name)) continue
      walk(path.join(base, entry.name), depth - 1)
    }
  }
  walk(root, 4)
  return [...books.values()]
}

function inspectTrackingCheckpoint(book, requireState = false, expectedLastCommitted = null) {
  const state = path.join(book, "theo-doi", "_tracking-state.json")
  if (!fs.existsSync(state)) {
    return {
      hard: requireState
        ? `thiếu theo-doi/_tracking-state.json; dự án đã có bản thảo hãy chạy /story-import (luồng chuyển đổi dữ liệu theo dõi cũ) để dựng lại theo dõi, sách mới hãy khởi tạo bằng tracking_commit.js init`
        : null,
      warnings: [],
    }
  }
  let document
  try {
    document = JSON.parse(fs.readFileSync(state, "utf8"))
  } catch {
    return {
      hard: `không phân tích được theo-doi/_tracking-state.json; hãy dừng viết chương mới và chạy lại /story-import, không đoán hoặc tự sửa tay`,
      warnings: [],
    }
  }
  if (!document || typeof document !== "object" || Array.isArray(document) || document.schema_version !== 4) {
    return {
      hard: `theo-doi/_tracking-state.json không phải schema_version=4 hiện hành; hãy dừng viết chương mới và chạy lại /story-import, không giữ tương thích cấu trúc cũ`,
      warnings: [],
    }
  }
  if (!Number.isInteger(document.state_revision)) {
    return {
      hard: `theo-doi/_tracking-state.json thiếu số nguyên state_revision; hãy dừng viết chương mới và chạy lại /story-import`,
      warnings: [],
    }
  }
  if (expectedLastCommitted !== null && !Number.isInteger(document.last_committed_chapter)) {
    return {
      hard: `theo-doi/_tracking-state.json thiếu số nguyên last_committed_chapter; hãy dừng viết chương mới và chạy lại /story-import`,
      warnings: [],
    }
  }

  // Hai mục sau là tín hiệu linh hoạt khi sáng tác/cộng tác (tác giả có thể sửa tay ghi chú theo dõi
  // hoặc chủ ý nhảy chương), không chặn cứng mà cảnh báo mềm để agent rà soát trước khi tiếp tục.
  const warnings = []
  const context = path.join(book, "theo-doi", "ngu-canh.md")
  let contextRevision = null
  try {
    const contextText = fs.readFileSync(context, "utf8")
    const match = contextText.match(/Trạng thái sửa đổi[:：]\s*(\d+)/i)
    if (match) contextRevision = Number(match[1])
  } catch {}
  if (contextRevision !== document.state_revision) {
    const shown = contextRevision === null ? "thiếu" : contextRevision
    warnings.push(
      `phiên bản sửa đổi trong theo-doi/ngu-canh.md (${shown}) không khớp với state_revision (${document.state_revision}) trong _tracking-state.json — hãy kiểm tra xem tác giả có sửa tay file theo dõi không; nếu cần dựng lại view phái sinh từ JSON, hãy gửi giao dịch mode=revision (expected_state_revision lấy từ trường state_revision của theo-doi/_tracking-state.json)`
    )
  }
  if (expectedLastCommitted !== null) {
    // Số chương đã nằm trong phạm vi theo dõi = viết lại / đổi tên / giữ bản nháp cũ, không phải tạo mới: bỏ qua nhắc thứ tự.
    if (expectedLastCommitted >= document.last_committed_chapter && document.last_committed_chapter !== expectedLastCommitted) {
      warnings.push(
        `theo dõi đã chốt đến Chương ${document.last_committed_chapter}, nay tạo mới Chương ${expectedLastCommitted + 1} — hãy xác nhận đây là chủ ý nhảy chương của tác giả; nếu quên chốt Chương ${expectedLastCommitted}, nên chốt giao dịch theo dõi của Chương ${expectedLastCommitted} trước khi viết tiếp`
      )
    }
  }
  return { hard: null, warnings }
}

function trackingCheckpointIssue(book, requireState = false, expectedLastCommitted = null) {
  return inspectTrackingCheckpoint(book, requireState, expectedLastCommitted).hard
}

function continuityFindings(root) {
  const messages = []
  for (const book of discoverAllBooks(root)) {
    const bodyDir = path.join(book, "chuong")
    let chapters = []
    try {
      chapters = fs.readdirSync(bodyDir)
        .filter((file) => /^chuong-.*\.md$/i.test(file))
        .map((file) => path.join(bodyDir, file))
    } catch {}

    const context = path.join(book, "theo-doi", "ngu-canh.md")
    const checkpoint = inspectTrackingCheckpoint(book, chapters.length > 0)
    if (checkpoint.hard) {
      messages.push(`[continuity] ${safeRelative(root, book)}: ${checkpoint.hard}.`)
    }
    for (const warning of checkpoint.warnings) {
      messages.push(`[continuity] ${safeRelative(root, book)}: ${warning}.`)
    }
    if (chapters.length && fs.existsSync(context)) {
      try {
        const newest = Math.max(...chapters.map((file) => fs.statSync(file).mtimeMs))
        const contextTime = fs.statSync(context).mtimeMs
        if (newest > contextTime + 1000) {
          const latest = chapters.reduce((left, right) => fs.statSync(left).mtimeMs > fs.statSync(right).mtimeMs ? left : right)
          messages.push(`[continuity] ${safeRelative(root, book)}: bản thảo đã cập nhật đến "${path.basename(latest)}" nhưng thẻ ngữ cảnh theo-doi/ngu-canh.md cũ hơn — hãy gửi giao dịch tracking_commit.js cho chương đó và kiểm tra đạt rồi mới viết tiếp, không sửa tay rời rạc ngu-canh.md / phuc-but.md.`)
        }
      } catch {}
    }

    // Ngân sách dung lượng thẻ ngữ cảnh: ngu-canh.md do công cụ giao dịch dựng lại toàn bộ, giới hạn cứng 12288 byte.
    if (fs.existsSync(context)) {
      try {
        const contextSize = fs.statSync(context).size
        if (contextSize > 12288) {
          messages.push(`[continuity] ${safeRelative(root, book)}: theo-doi/ngu-canh.md đã nặng ${contextSize} byte, vượt giới hạn 12288 byte — hãy gửi giao dịch mode=revision để tracking_commit.js dựng lại toàn bộ, đừng sửa tay hay nối thêm nữa.`)
        }
      } catch {}
    }

    const titles = new Map()
    for (const chapter of chapters) {
      const match = path.basename(chapter, ".md").match(/^chuong-0*\d+[_\- ]+(.+)$/i)
      if (!match) continue
      const title = match[1].trim()
      if (title) titles.set(title, [...(titles.get(title) || []), path.basename(chapter)])
    }
    for (const [title, files] of titles.entries()) {
      if (files.length > 1) {
        messages.push(`[continuity] ${safeRelative(root, book)}: ${files.length} chương trùng tiêu đề "${title}" (${files.join(", ").slice(0, 60)}), nên đổi tên.`)
      }
    }
  }
  return messages
}

function readShellWord(value, start) {
  let word = ""
  let quote = ""
  let escaped = false
  let started = false
  let index = start
  for (; index < value.length; index++) {
    const ch = value[index]
    if (escaped) {
      word += ch
      escaped = false
      started = true
      continue
    }
    if (ch === "\\" && quote !== "'") {
      word += ch
      escaped = true
      started = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = ""
      else word += ch
      started = true
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      started = true
      continue
    }
    if ([" ", "\t", "\r", "\n", ";", "&", "|", "<", ">", "(", ")"].includes(ch)) break
    word += ch
    started = true
  }
  return { word: started ? word : "", next: index }
}

function readHeredocDelimiter(value, start) {
  let word = ""
  let quote = ""
  let escaped = false
  let started = false
  let index = start
  for (; index < value.length; index++) {
    const ch = value[index]
    if (escaped) {
      word += ch
      escaped = false
      started = true
      continue
    }
    if (ch === "\\" && quote !== "'") {
      const next = value[index + 1] || ""
      if (quote === '"' && !["$", "`", '"', "\\", "\n"].includes(next)) {
        word += ch
      } else {
        escaped = true
      }
      started = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = ""
      else word += ch
      started = true
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      started = true
      continue
    }
    if ([" ", "\t", "\r", "\n", ";", "&", "|", "<", ">", "(", ")"].includes(ch)) break
    word += ch
    started = true
  }
  return { word: started ? word : "", next: index }
}

function heredocDeclarations(line) {
  const declarations = []
  let quote = ""
  let escaped = false
  for (let index = 0; index < line.length; index++) {
    const ch = line[index]
    if (escaped) {
      escaped = false
      continue
    }
    if (ch === "\\" && quote !== "'") {
      escaped = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = ""
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch !== "<" || line[index + 1] !== "<" || line[index - 1] === "<" || line[index + 2] === "<") continue
    let cursor = index + 2
    let stripTabs = false
    if (line[cursor] === "-") {
      stripTabs = true
      cursor++
    }
    while (line[cursor] === " " || line[cursor] === "\t") cursor++
    const parsed = readHeredocDelimiter(line, cursor)
    if (parsed.word) declarations.push({ delimiter: parsed.word, stripTabs })
    index = Math.max(index, parsed.next - 1)
  }
  return declarations
}

function maskHeredocBodies(command) {
  const pending = []
  return String(command).split("\n").map((line) => {
    if (pending.length) {
      const current = pending[0]
      const comparable = current.stripTabs ? line.replace(/^\t+/, "") : line
      if (comparable === current.delimiter) {
        pending.shift()
        return line
      }
      return " ".repeat(line.length)
    }
    pending.push(...heredocDeclarations(line))
    return line
  }).join("\n")
}

function commandWordIndex(words) {
  let index = 0
  while (index < words.length) {
    while (index < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[index]) || words[index] === "noglob")) index++
    if (words[index] === "command") {
      index++
      while (index < words.length) {
        const option = words[index]
        if (option === "--") { index++; break }
        if (option === "-v" || option === "-V" || /^-[p]*[vV]/.test(option)) return words.length
        if (option === "-p" || /^-p+$/.test(option)) { index++; continue }
        break
      }
      continue
    }
    if (words[index] === "env") {
      index++
      while (index < words.length) {
        const option = words[index]
        if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(option) || ["-i", "--ignore-environment"].includes(option)) {
          index++
          continue
        }
        if (option === "-u" || option === "--unset") {
          index += 2
          continue
        }
        if (option.startsWith("--unset=") || (/^-u.+/.test(option) && option !== "-u")) {
          index++
          continue
        }
        if (option === "--") index++
        break
      }
      continue
    }
    break
  }
  return index
}

function nestedShellCommand(args) {
  const valueOptions = new Set(["-o", "+o", "-O", "+O"])
  for (let index = 0; index < args.length; index++) {
    const option = args[index]
    if (option === "--") return ""
    if (option === "-c" || (/^-[^-]+$/.test(option) && option.slice(1).includes("c"))) {
      return args[index + 1] || ""
    }
    if (valueOptions.has(option)) {
      index++
      continue
    }
    if (!option.startsWith("-") && !option.startsWith("+")) break
  }
  return ""
}

function commandSubstitutions(command) {
  const value = String(command)
  const substitutions = []
  let quote = ""
  let escaped = false
  for (let index = 0; index < value.length; index++) {
    const ch = value[index]
    if (escaped) {
      escaped = false
      continue
    }
    if (ch === "\\" && quote !== "'") {
      escaped = true
      continue
    }
    if (quote === "'") {
      if (ch === "'") quote = ""
      continue
    }
    if (ch === '"') {
      quote = quote === '"' ? "" : '"'
      continue
    }
    if (!quote && ch === "'") {
      quote = "'"
      continue
    }
    if (ch === "$" && value[index + 1] === "(" && value[index + 2] !== "(") {
      let depth = 1
      let innerQuote = ""
      let innerEscaped = false
      let end = index + 2
      for (; end < value.length; end++) {
        const inner = value[end]
        if (innerEscaped) { innerEscaped = false; continue }
        if (inner === "\\" && innerQuote !== "'") { innerEscaped = true; continue }
        if (innerQuote) {
          if (inner === innerQuote) innerQuote = ""
          continue
        }
        if (inner === '"' || inner === "'") { innerQuote = inner; continue }
        if (inner === "(") depth++
        else if (inner === ")" && --depth === 0) break
      }
      if (depth === 0) {
        substitutions.push(value.slice(index + 2, end))
        index = end
      }
      continue
    }
    if (ch === "`") {
      let end = index + 1
      let tickEscaped = false
      for (; end < value.length; end++) {
        const inner = value[end]
        if (tickEscaped) { tickEscaped = false; continue }
        if (inner === "\\") { tickEscaped = true; continue }
        if (inner === "`") break
      }
      if (end < value.length) {
        substitutions.push(value.slice(index + 1, end))
        index = end
      }
    }
  }
  return substitutions
}

// Nhận diện chuỗi đường dẫn có khả năng trỏ tới thư mục chương (`chuong/`) hoặc bản thảo truyện ngắn (`ban-thao.md`).
function isLikelyProseTargetString(value) {
  return /(?:^|[\\/])chuong(?:[\\/]|$)|(?:^|[\\/])ban-thao\.md$/i.test(String(value || ""))
}

// keepAll: khi lệnh có `cd`, đích tương đối phải ghép với thư mục sau `cd` rồi mới kiểm tra có phải
// bản thảo hay không (`cd chuong && cat > chuong-003.md`), nên lấy hết trước rồi caller lọc sau.
function redirectTargets(command, keepAll = false) {
  const value = String(command)
  const targets = []
  let quote = ""
  let escaped = false
  for (let index = 0; index < value.length; index++) {
    const ch = value[index]
    if (escaped) { escaped = false; continue }
    if (ch === "\\" && quote !== "'") { escaped = true; continue }
    if (quote) {
      if (ch === quote) quote = ""
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; continue }
    if (ch !== ">") continue
    let cursor = index + (value[index + 1] === ">" ? 2 : 1)
    if (value[cursor] === "|" || value[cursor] === "&") cursor++
    while (value[cursor] === " " || value[cursor] === "\t") cursor++
    const parsed = readShellWord(value, cursor)
    if (keepAll || isLikelyProseTargetString(parsed.word)) targets.push(parsed.word)
    index = Math.max(index, parsed.next - 1)
  }
  return targets
}

function writeOperands(command, args) {
  const operands = []
  const valueOptions = command === "touch"
    ? new Set(["-d", "--date", "-r", "--reference", "-t", "--time"])
    : new Set()
  let options = true
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (options && arg === "--") {
      options = false
      continue
    }
    if (options && valueOptions.has(arg)) {
      i++
      continue
    }
    if (options && [...valueOptions].some((option) => option.startsWith("--") && arg.startsWith(`${option}=`))) continue
    if (options && arg.startsWith("-") && arg !== "-") continue
    operands.push(arg)
  }
  return operands
}

function commandBasename(value) {
  const parts = String(value || "").split(/[\\/]/)
  return parts[parts.length - 1]
}

// Đích ghi dạng thư mục luôn nối bằng "/" để so sánh đồng nhất trên Linux/macOS/Windows
// (resolveTarget sau đó cũng chuẩn hóa \ thành /).
function joinPosix(directory, name) {
  return `${String(directory).replace(/[\\/]+$/, "")}/${name}`
}

function copyLikeTargets(command, args) {
  const positionals = []
  let targetDirectory = ""
  let directoryOnly = false
  let options = true
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (options && arg === "--") {
      options = false
      continue
    }
    if (options && (arg === "-t" || arg === "--target-directory")) {
      targetDirectory = args[++i] || ""
      continue
    }
    if (options && arg.startsWith("--target-directory=")) {
      targetDirectory = arg.slice("--target-directory=".length)
      continue
    }
    if (options && command === "install" && (arg === "-d" || arg === "--directory")) {
      directoryOnly = true
      continue
    }
    if (options && arg.startsWith("-") && arg !== "-") continue
    positionals.push(arg)
  }
  if (directoryOnly || !positionals.length) return []
  if (targetDirectory) {
    return positionals.map((source) => joinPosix(targetDirectory, commandBasename(source)))
  }
  if (positionals.length < 2) return []
  const destination = positionals[positionals.length - 1]
  const normalized = destination.replace(/\\/g, "/")
  if (normalized.endsWith("/") || normalized.split("/").pop() === "chuong") {
    return positionals.slice(0, -1).map((source) => joinPosix(destination, commandBasename(source)))
  }
  return [destination]
}

function extractProseTargets(command, depth = 0) {
  const targets = []
  const scannable = maskHeredocBodies(command)
  if (depth < 8) {
    for (const nested of commandSubstitutions(scannable)) {
      targets.push(...extractProseTargets(nested, depth + 1))
    }
  }
  // `cd thu-muc-sach && cat > chuong/...`: nối đích tương đối vào thư mục sau `cd` để bộ bảo vệ
  // tìm đúng dàn ý thay vì báo nhầm thiếu dàn ý. Nếu lệnh không có `cd` thì quét như cũ.
  // Chuẩn hóa `>|`, `>&file`, `&>` về `>` để không cắt mất đích khi tách đoạn lệnh.
  const segments = shellSegments(scannable.replace(/&>/g, " >").replace(/>\|/g, ">").replace(/>&(?!\d)/g, ">"))
  const parsed = segments.map((raw) => {
    const words = shellWords(beforeShellRedirection(raw))
    const commandIndex = commandWordIndex(words)
    return { raw, name: commandBasename(words[commandIndex]), args: words.slice(commandIndex + 1) }
  })
  const hasCd = parsed.some((item) => item.name === "cd")
  if (!hasCd) targets.push(...redirectTargets(scannable))
  let cwd = ""
  const isAbsolute = (value) => /^([\\/~]|[A-Za-z]:[\\/])/.test(value)
  const underCwd = (value) => (cwd && !isAbsolute(value) ? joinPosix(cwd, value) : value)
  for (const { raw, name: commandName, args: commandArgs } of parsed) {
    // Tách từ có nhận biết dấu ngoặc kép (như shellWords) để không làm vỡ đường dẫn có khoảng trắng.
    if (commandName === "cd") {
      const directory = commandArgs.find((arg) => !arg.startsWith("-"))
      if (directory) cwd = isAbsolute(directory) || !cwd ? directory : joinPosix(cwd, directory)
      continue
    }
    if (hasCd) targets.push(...redirectTargets(raw, true).map(underCwd).filter((target) => isLikelyProseTargetString(target)))
    if (["sh", "bash", "dash", "ksh", "zsh"].includes(commandName)) {
      const nested = nestedShellCommand(commandArgs)
      if (nested) targets.push(...extractProseTargets(nested, depth + 1))
    }
    if (commandName === "tee" || commandName === "touch") {
      for (const destination of writeOperands(commandName, commandArgs).map(underCwd)) {
        if (isLikelyProseTargetString(destination)) targets.push(destination)
      }
    }
    if (commandName === "cp" || commandName === "mv" || commandName === "install") {
      for (const destination of copyLikeTargets(commandName, commandArgs).map(underCwd)) {
        if (isLikelyProseTargetString(destination)) targets.push(destination)
      }
    }
  }
  return [...new Set(targets.filter(Boolean))]
}

// Trích xuất đích ghi từ apply_patch. Phải bắt cả `*** Move to:` (lệnh con đổi tên/di chuyển của Update File)
// vì đường dẫn thật sau khi áp dụng là đích đến chứ không phải file nguồn. Nếu không thay thế nguồn bằng đích,
// bản nháp không có dàn ý có thể lọt vào `chuong/`. Delete File không đưa vào danh sách vì xóa không phải ghi;
// tuy nhiên nếu Delete đi kèm Move to thì vẫn đưa đích Move vào.
function extractPatchTargets(patchText) {
  const targets = []
  let sourceIndex = -1
  for (const line of String(patchText).split(/\r?\n/)) {
    // Dòng điều khiển của apply_patch bắt đầu từ cột 0; không trim trước để tránh giả mạo từ nội dung diff.
    const file = line.match(/^\*\*\* (Add|Update|Delete) File: (.+)$/)
    if (file) {
      if (file[1] === "Delete") {
        sourceIndex = -1
        continue
      }
      targets.push(file[2].trim())
      sourceIndex = targets.length - 1
      continue
    }
    const move = line.match(/^\*\*\* Move to: (.+)$/)
    if (move) {
      const destination = move[1].trim()
      if (!destination) continue
      if (sourceIndex >= 0) targets[sourceIndex] = destination
      else targets.push(destination)
      sourceIndex = -1
    }
  }
  return targets
}

// Biến shell chưa được mở rộng: $VAR / ${VAR} / $(cmd).
const UNEXPANDED_SHELL_VAR = /\$(\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*|\()/

// Dấu miễn trừ khử mùi AI: `<!-- bo-mui-ai:bo-qua -->` hoặc `<!-- deslop:skip -->` trong 6 dòng đầu file.
// Chấp nhận dấu hai chấm nửa/toàn rộng và khoảng trắng/tab trong comment HTML.
const DESLOP_SKIP_MARKER = /<!--[ \t]*(?:bo-mui-ai|khu-mui|khử mùi|deslop)[ \t]*[:：][ \t]*(?:bo-qua|bỏ qua|skip)[ \t]*-->/i
function hasDeslopSkipMarker(text) {
  return DESLOP_SKIP_MARKER.test(text.split(/\r?\n/).slice(0, 6).join("\n"))
}

// Dàn ý chi tiết "rỗng về thực chất": sau khi bỏ BOM đầu file và dấu # đầu dòng tiêu đề Markdown,
// phần ký tự không phải khoảng trắng còn lại ít hơn OUTLINE_MIN_CHARS ký tự. Chỉ đo xem đã viết nội dung
// chưa, không ràng buộc cứng định dạng để tương thích dàn ý cũ. Nếu không đọc được hoặc không phải UTF-8
// hợp lệ thì tạm cho qua (fail-open).
const OUTLINE_MIN_CHARS = 30
function outlineIsEmpty(file) {
  let text
  try {
    const bytes = fs.readFileSync(file)
    text = bytes.toString("utf8")
    if (!Buffer.from(text, "utf8").equals(bytes)) return false
  } catch {
    return false
  }
  if (text.startsWith("\uFEFF")) text = text.slice(1)
  const body = text.split("\n").map((line) => line.replace(/^[ \t]*#+/, "")).join("")
  return Array.from(body.replace(/[ \t\r\n\f\v\u3000]/g, "")).length < OUTLINE_MIN_CHARS
}

function hasShortProjectMeta(dir) {
  return fs.existsSync(path.join(dir, "thiet-lap.md")) || fs.existsSync(path.join(dir, "the-loai-va-dan-y.md"))
}

// ── Tách biệt chính sách Hook truyện dài / truyện ngắn (một file dùng chung 5 host) ──────────────
function classifyProseTarget(absolute) {
  if (typeof absolute !== "string" || !absolute) return null
  const base = path.basename(absolute)
  const dir = path.dirname(absolute)
  if (base === "ban-thao.md") {
    return { kind: "short", book: dir, chapter: null }
  }
  if (path.basename(dir) === "chuong" && /^chuong-.*\.md$/i.test(base)) {
    const match = base.match(/^chuong-0*(\d+)/i)
    return { kind: "long", book: path.dirname(dir), chapter: match ? match[1] : null }
  }
  return null
}

function classifyBookKind(book) {
  if (existingDir(path.join(book, "chuong")) || existingDir(path.join(book, "theo-doi"))) return "long"
  if (fs.existsSync(path.join(book, "ban-thao.md"))) return "short"
  return "unknown"
}

const SHORT_HOOK_POLICY = Object.freeze({
  kind: "short",
  isProsePath(target) {
    return hasShortProjectMeta(target.book) || fs.existsSync(path.join(target.book, "dan-y-phan.md"))
  },
  blockReason(root, absolute, target) {
    if (fs.existsSync(absolute)) return null
    if (fs.existsSync(path.join(root, "kho-phan-tich", path.basename(target.book)))) return null
    if (!hasShortProjectMeta(target.book)) return null
    if (!fs.existsSync(path.join(target.book, "dan-y-phan.md"))) {
      return `⛔ Chặn viết bản thảo: ${safeRelative(root, absolute)} thiếu file dan-y-phan.md cùng thư mục. Hãy hoàn thành "dan-y-phan.md" theo story-short-write trước khi viết.`
    }
    return null
  },
  preWriteWarnings() {
    return []
  },
  rescanHint() {
    return "Quét đầy đủ: node <skill>/scripts/check-ai-patterns.js --check <file-ban-thao>"
  },
  toxicConfig: Object.freeze({
    notIsThreshold: (scale) => Math.max(6, Math.round(3 * scale)),
    checkTrailerEnding: (docChars) => docChars >= TOXIC_SHORT_TRAILER_MIN_CHARS,
    trailerPatternSource: () => TOXIC_TRAILER_CLICHE_PATTERN.source,
    trailerEndingFix: "Xóa câu kiểu trailer ở cuối bài, dừng lại ở quyết định, hành động, hình ảnh hoặc câu thoại cụ thể.",
    trailerSummaryFix: "Xóa câu tổng kết trạng thái ở cuối bài, kết bằng hành động, hình ảnh hoặc thoại cụ thể thay vì kết luận hộ độc giả.",
    footer: (rescan) => `Nhắc nhở rà soát văn phong truyện ngắn (không chặn; giữ lại nếu thực sự phục vụ cảm xúc hoặc nhịp độ). ${rescan}`,
  }),
  afterWriteSectionHeader(hasHard) {
    return hasHard
      ? "[Lỗi suy thoái / từ khóa kỹ thuật / câu rập khuôn AI] (tín hiệu cứng: cắt cụt / câu từ chối / từ kỹ thuật → viết lại đoạn đó; câu rập khuôn → chỉnh tại chỗ ngay)"
      : "[Nhắc nhở rà soát văn phong truyện ngắn (không chặn)] (nếu thực sự cần cho cảm xúc, plot twist hoặc nhịp truyện thì có thể giữ, còn lại tinh chỉnh khi rà soát)"
  },
  afterWriteLead(hasHard) {
    return hasHard
      ? "Lưới kiểm tra xác định tự động quét lại (độc lập model). Xử lý theo từng loại rồi quét lại đến khi sạch:"
      : "Lưới kiểm tra xác định tự động quét lại (nhắc nhẹ truyện ngắn, không chặn):"
  },
  extraAfterWriteFindings() {
    return []
  },
  detectGaps(book, bookName) {
    const warnings = []
    if (!fs.existsSync(path.join(book, "dan-y-phan.md"))) {
      warnings.push(`[WARN] ${bookName}: đã có bản thảo nhưng thiếu dan-y-phan.md, nên dựng dàn ý trước.`)
    }
    return warnings
  },
})

const LONG_HOOK_POLICY = Object.freeze({
  kind: "long",
  isProsePath(target) {
    // dan-y/theo-doi/thiet-lap phải là thư mục; thiet-lap.md là file.
    return ["dan-y", "theo-doi", "thiet-lap"].some((name) => existingDir(path.join(target.book, name)))
      || fs.existsSync(path.join(target.book, "thiet-lap.md"))
  },
  blockReason(root, absolute, target) {
    if (!target.chapter) return null
    const { book, chapter } = target
    const state = path.join(book, "theo-doi", "_tracking-state.json")
    // Trường hợp chuẩn: agent có thể tạo mới {sach}/chuong/chuong-XXX.md trước khi có đủ khung thư mục.
    // Trong khoảng trống story-import đang chép chương cũ mà chưa init tracking thì cho qua;
    // một khi state đã tồn tại thì áp dụng đầy đủ quy tắc bảo vệ.
    if (fs.existsSync(path.join(root, "kho-phan-tich", path.basename(book))) && !fs.existsSync(state)) return null
    const exists = fs.existsSync(absolute)
    const outlineDir = path.join(book, "dan-y")
    let found = false
    if (!exists) {
      const chapterNum = Number(chapter)
      let outlines = []
      try {
        outlines = fs.readdirSync(outlineDir).filter((file) => {
          const range = file.match(/^dan-y-chuong-0*(\d+)[-–—~～]0*(\d+)(?:[-_ ].*)?\.md$/i)
          if (range) {
            const start = Number(range[1])
            const end = Number(range[2])
            return start <= end && chapterNum >= start && chapterNum <= end
          }
          const single = file.match(/^dan-y-chuong-0*(\d+)(?:[-_ ].*)?\.md$/i)
          if (single) return Number(single[1]) === chapterNum
          return false
        }).sort()
      } catch {}
      found = outlines.length > 0
      // Nếu một chương có nhiều file dàn ý (đơn/dải chương, khác cách đệm số 0) thì chỉ cần một file có nội dung.
      if (found && outlines.every((file) => outlineIsEmpty(path.join(outlineDir, file)))) {
        return `⛔ Chặn viết chương: dàn ý chi tiết của Chương ${chapter} (${safeRelative(root, path.join(outlineDir, outlines[0]))}) đang trống (không tính # và khoảng trắng chưa tới ${OUTLINE_MIN_CHARS} ký tự). Hãy viết đầy đủ dàn ý chi tiết theo quy trình story-long-write trước khi viết bản thảo.`
      }
      if (!found) {
        if (UNEXPANDED_SHELL_VAR.test(safeRelative(root, absolute)) && !fs.existsSync(book)) {
          return `⛔ Chặn viết chương: đường dẫn ghi chứa biến shell chưa mở rộng (${safeRelative(root, absolute)}), không thể xác nhận dàn ý tương ứng. Hãy dùng đường dẫn dự án cụ thể (vd: ten-sach/chuong/chuong-${chapter.padStart(3, "0")}.md).`
        }
        return `⛔ Chặn viết chương: Chương ${chapter} thiếu dàn ý chi tiết (${safeRelative(root, outlineDir)}/dan-y-chuong-${chapter.padStart(3, "0")}.md). Hãy bổ sung dàn ý theo quy trình story-long-write trước khi viết bản thảo.`
      }
    }
    const checkpointIssue = trackingCheckpointIssue(book, true, exists ? null : Number(chapter) - 1)
    if (checkpointIssue) {
      return `⛔ Chặn viết chương: ${safeRelative(root, book)} — ${checkpointIssue}.`
    }
    return null
  },
  preWriteWarnings(root, absolute, target) {
    if (!target.chapter) return []
    const { book, chapter } = target
    const state = path.join(book, "theo-doi", "_tracking-state.json")
    if (fs.existsSync(path.join(root, "kho-phan-tich", path.basename(book))) && !fs.existsSync(state)) return []
    const exists = fs.existsSync(absolute)
    const warnings = []

    const checkpoint = inspectTrackingCheckpoint(book, true, exists ? null : Number(chapter) - 1)
    if (!checkpoint.hard) {
      for (const item of checkpoint.warnings) {
        warnings.push(`⚠ Nhắc rà soát trước khi viết (${safeRelative(root, book)}): ${item}.`)
      }
    }

    if (!exists) {
      const prevNum = Number(chapter) - 1
      if (prevNum >= 1) {
        let prevFile = null
        try {
          const candidates = fs.readdirSync(path.dirname(absolute))
            .filter((file) => {
              const pm = file.match(/^chuong-0*(\d+).*\.md$/i)
              return pm && Number(pm[1]) === prevNum && !file.includes("_ban-cu_") && !file.includes("_goc_")
            })
            .sort()
          if (candidates.length) prevFile = path.join(path.dirname(absolute), candidates[0])
        } catch {}
        if (prevFile) {
          let prevText = null
          try { prevText = fs.readFileSync(prevFile, "utf8") } catch {}
          if (prevText !== null && !hasDeslopSkipMarker(prevText)) {
            const hits = toxicPhraseFindings(prevText, loadStyleWhitelist(prevFile)).filter((line) => line.startsWith("Dòng "))
            if (hits.length) {
              const shown = hits.slice(0, 6)
              const more = hits.length - shown.length
              let note = `⚠ Nhắc rà soát trước khi viết (không chặn): chương trước (${path.basename(prevFile)}) có ${hits.length} chỗ nghi là câu rập khuôn kiểu AI, nên rà soát lại trước khi mở viết Chương ${chapter} (có thể giữ nếu cốt truyện cần):\n${shown.join("\n")}`
              if (more > 0) note += `\n(Còn ${more} chỗ khác, ${toxicRescanHint(prevFile)})`
              warnings.push(note)
            }
          }
        }
      }
    }

    return warnings
  },
  rescanHint(_absolute, target) {
    if (target && target.chapter) {
      return `Kiểm tra đầy đủ: node <story-long-write>/scripts/storyctl.js chapter check --project <thu-muc-sach> --chapter ${target.chapter}`
    }
    return "Quét đầy đủ: node <skill>/scripts/check-ai-patterns.js --check <file-ban-thao>"
  },
  toxicConfig: Object.freeze({
    notIsThreshold: (scale) => TOXIC_NOT_IS_MIN_HITS * scale,
    checkTrailerEnding: () => true,
    trailerPatternSource: () => TOXIC_TRAILER_PATTERN.source,
    trailerEndingFix: "Xóa câu kiểu trailer ở cuối chương, kết bằng hành động hoặc hình ảnh đang diễn ra.",
    trailerSummaryFix: "Xóa câu tổng kết trạng thái ở cuối chương, cụ thể hóa kết thúc trong dàn ý bằng hành động, hình ảnh hoặc câu thoại cuối.",
    footer: (rescan) => `Nhắc nhở cổng mềm về văn phong (không chặn): ưu tiên viết lại tự nhiên; nếu thực sự phục vụ cốt truyện thì giữ lại và giải trình bằng --ack khi nộp. ${rescan}`,
  }),
  afterWriteSectionHeader() {
    return "[Lỗi suy thoái / từ khóa kỹ thuật / câu rập khuôn AI] (tín hiệu cứng: cắt cụt / câu từ chối / từ kỹ thuật → viết lại đoạn đó; câu rập khuôn → chỉnh tại chỗ ngay, đừng để sang chương sau)"
  },
  afterWriteLead() {
    return "Lưới kiểm tra xác định tự động quét lại (độc lập model). Xử lý theo từng loại rồi quét lại đến khi sạch:"
  },
  extraAfterWriteFindings(absolute) {
    return duplicateTitleFindings(absolute)
  },
  detectGaps(book, bookName) {
    const warnings = []
    const bodyDir = path.join(book, "chuong")
    const settingDir = path.join(book, "thiet-lap")
    const trackingDir = path.join(book, "theo-doi")
    const outlineDir = path.join(book, "dan-y")

    const hasBodyDir = existingDir(bodyDir)
    const chapterCount = hasBodyDir ? countMarkdownFiles(bodyDir) : 0
    const settingCount = existingDir(settingDir) ? countMarkdownFiles(settingDir) : 0
    if (chapterCount > 10 && settingCount < 3) {
      warnings.push(`[WARN] ${bookName}: đã có ${chapterCount} chương nhưng chỉ có ${settingCount} file thiết lập, nên bổ sung thiết lập.`)
    }

    const foreshadowFile = path.join(trackingDir, "phuc-but.md")
    if (fs.existsSync(foreshadowFile) && hasAbnormalForeshadowing(foreshadowFile)) {
      warnings.push(`[WARN] ${bookName}: phát hiện mục phục bút quá hạn hoặc bất thường trong phuc-but.md, nên chạy /story-review lean hoặc kiểm toán phục bút.`)
    }

    if (hasBodyDir && !existingDir(outlineDir)) {
      warnings.push(`[WARN] ${bookName}: đã có chuong/ nhưng thiếu dan-y/, nên dựng dàn ý trước.`)
    }
    return warnings
  },
})

const HOOK_POLICIES = Object.freeze({
  long: LONG_HOOK_POLICY,
  short: SHORT_HOOK_POLICY,
})

function proseBlockReason(root, absolute) {
  const target = classifyProseTarget(absolute)
  return target ? HOOK_POLICIES[target.kind].blockReason(root, absolute, target) : null
}

// Cảnh báo cổng mềm trước khi viết (không chặn): chỉ chứa tín hiệu gợi ý/cộng tác, không bao giờ chặn Write/Edit/Bash.
function prosePreWriteWarnings(root, absolute) {
  const target = classifyProseTarget(absolute)
  return target ? HOOK_POLICIES[target.kind].preWriteWarnings(root, absolute, target) : []
}

function formatPreWriteAdvisory(warnings) {
  const unique = [...new Set((warnings || []).filter(Boolean))]
  if (!unique.length) return ""
  return `=== Nhắc nhở cổng mềm trước khi viết (không chặn, vui lòng rà soát) ===\n${unique.join("\n\n")}\n=== Đã cho phép ghi lần này; nếu là chủ ý của tác giả thì tiếp tục, nếu không hãy xử lý luôn ===`
}

// Tập dấu câu kết dòng hợp lệ (hỗ trợ cả tiếng Việt/Latinh lẫn CJK).
const TERMINAL = new Set(Array.from("。！？…”』」）)!?.~～—】］]}》\"'’»"))
const SOFT_PATTERNS = [
  // Tự xưng là AI / mô hình ngôn ngữ / trợ lý ảo (tiếng Việt + dự phòng cũ)
  [/(?:với tư cách là|là)\s+(?:một\s+)?(?:AI|trí tuệ nhân tạo|mô hình ngôn ngữ(?:\s+lớn)?|trợ lý ảo|trợ lý AI|chatbot)(?=[\s,.;:!?)”"']|$)/i, "tự xưng AI"],
  [/^(Sure|Certainly|Here'?s|As an AI|I (?:cannot|can't|am unable|apologize)|Chắc chắn rồi|Tất nhiên rồi|Dưới đây là|Tôi (?:không thể|xin lỗi không thể))/i, "giọng điệu AI mở đầu"],
  [/tôi\s+(?:không thể|không được phép)\s+(?:tiếp tục\s+)?(?:viết|sáng tác|tạo|sinh|hoàn thành)(?:\s+(?:chương|truyện|nội dung|văn bản|bản thảo|yêu cầu))?/i, "câu từ chối viết"],
]
// Từ khóa kỹ thuật thuộc quy trình lập dàn ý/viết truyện (quét ngoài dấu ngoặc kép và khung hệ thống 【】).
const ENG_WORD_PATTERN = /(dàn ý chi tiết|nút tình tiết|dàn ý tập|nhãn chức năng|cảm xúc mục tiêu|mục tiêu số từ|móc câu đầu chương|móc câu cuối chương|cấm tiết lộ ở chương này|ghi chú lập dàn ý|bản nháp dàn ý|điểm dừng cuối đoạn|nối kết cuối)/i
const HARD_PATTERNS = [
  [/[（(\[](?:(?:đoạn|phần|nội dung|tiếp theo)?\s*(?:lược bỏ|bỏ qua|tạm lược|lược bớt)|lược|ellipsis|omitted)[^）)\]]{0,20}[）)\]]/i, "placeholder (lược bỏ trong ngoặc)"],
  [/(?:TODO|TBD|FIXME|placeholder|chờ bổ sung|điền sau|đang cập nhật|còn tiếp\.\.\.|\[(?:tên|địa điểm|nội dung)\])/i, "placeholder"],
  [/\*\*[^*\n]{2,80}\*\*/, "sót định dạng đậm Markdown"],
  [/\uFFFD/, "ký tự lỗi mã hóa"],
]

const TOXIC_END_SIGNOFF = /^[-—~～＜<【\[（(《\s]*(?:HẾT|Hết|hết|TOÀN VĂN HOÀN|HOÀN|Hoàn|END|End|end|THE\s+END|The\s+End|the\s+end)[-—~～＞>】\]）)》.。！!\s]*$/

// Mẫu phát hiện từ né kiểm duyệt / lách chữ kiểu mạng và lời tác giả rò rỉ ở đầu chương.
const CENSORED_PINYIN_RE = /(?:^|[^\p{L}\p{N}_])(?:ch\*t|gi\*t|m\*u|s\*x|đ\*t|c\*c|l\*n|ch3t|gi3t|chết ti\*t|t\* sát)(?=$|[^\p{L}\p{N}_])/iu
const AUTHOR_META_HEADER_RE = /(?:tác giả nói|lời tác giả|cất não vào đây|gửi não lại|để não sang một bên|cầu (?:đề cử|bình luận|đánh giá|5 sao|hoa|vote|theo dõi|đẩy chương|cày chương)|truyện còn có tên khác|mới ra mắt mong ủng hộ|không hợp gu vui lòng lướt qua|ai khó tính cân nhắc trước khi đọc|lưu ý né mìn)/i
const AUTHOR_META_HEADER_MAX_CHARS = 500

function skippableLine(line) {
  return !line || line.startsWith("#") || line === "---" || /^[-—─=*·•.~～…\s]+$/.test(line) || TOXIC_END_SIGNOFF.test(line)
}

// ── Mẫu câu rập khuôn kiểu AI (lưới quét nhanh sau khi ghi bản thảo) ────────────────────────────
// Loại trừ lời thoại trong ngoặc kép / khung hệ thống 【】 bằng cách thay ký tự bằng '？' giữ nguyên độ dài;
// dòng còn sót dấu ngoặc kép lẻ (hội thoại vắt dòng) được bỏ qua để tránh báo nhầm.
const TOXIC_QUOTE_SPANS = [/「[^」]*」/g, /『[^』]*』/g, /【[^】]*】/g, /“[^”]*”/g, /(?<![A-Za-z0-9_])‘(?:[^’]|(?<=[A-Za-z0-9_])’(?=[A-Za-z0-9_]))*(?!(?<=[A-Za-z0-9_])’[A-Za-z0-9_])’/g, /"[^"]*"/g, /(?<![A-Za-z0-9_])'(?:[^']|(?<=[A-Za-z0-9_])'(?=[A-Za-z0-9_]))*(?!(?<=[A-Za-z0-9_])'[A-Za-z0-9_])'/g]
const TOXIC_QUOTE_CHARS = new Set(Array.from("「」『』【】“”‘’\"'"))
const TOXIC_CLAUSE_BOUNDARY = new Set(Array.from(",.!?;:，,。.！!？?；;：:、…—~ \t\u3000"))
const TOXIC_TRAILER_WINDOW = 700
const TOXIC_TRAILER_MAX_LINES = 8
const TOXIC_TRAILER_LINE_CAP_MIN_DOC_CHARS = 1000
const TOXIC_SCALE_UNIT_CHARS = 9000
const TOXIC_NOT_IS_MIN_HITS = 3
const TOXIC_VOICE_MIN_HITS = 2
const TOXIC_CALM_SIMILE_MIN_HITS = 2
const TOXIC_PARADE_MIN_HITS = 2
const TOXIC_TRAILER_MIN_HITS = 2

const TOXIC_SENTENCE_PATTERNS = [
  [/(?:giọng(?: nói)?|thanh âm|ngữ điệu|tông giọng)\s+(?:không|chẳng)\s+(?:lớn|cao|mạnh|to|nặng)[^.!?;\n]{0,30}(?<![\p{L}\p{N}_])(?:nhưng|mà lại|lại|vẫn)(?![\p{L}\p{N}_])/giu, "voice-contrast", "Xóa kiểu tương phản \"giọng không lớn nhưng...\", viết thẳng sức nặng câu thoại hoặc phản ứng của người nghe."],
  [/(?:bình tĩnh|bình thản|điềm tĩnh|lạnh nhạt|lạnh lùng|thản nhiên|dửng dưng|nhẹ tênh)\s+(?:đến mức|một cách)?\s*(?:như thể|tựa như|giống như|hệt như|như đang|như thể đang)[^.!?,\n]{0,40}/giu, "calm-simile", "Xóa lối ví von \"bình tĩnh như thể...\" kiểu AI, tả thẳng lời thoại, ánh mắt hoặc hành động thực tế."],
  [/(?:(?<![\p{L}\p{N}_])không\s+[^.!?\n,;]{1,24}[,;]\s*){2,}/giu, "negation-parade", "Rút gọn chuỗi liệt kê phủ định \"không..., không...\", thay bằng chi tiết cụ thể đang hiện diện."],
  [/(?<![\p{L}\p{N}_])là\s+[^.!?\n,;]{1,28}[,;]\s*(?:chứ\s+)?không\s+phải(?![\p{L}\p{N}_])/giu, "reverse-not-is", "Bỏ vế phủ định đối chiếu \"là A, không phải B\", viết trực tiếp điều cần nhấn mạnh."],
  [/(?<![\p{L}\p{N}_])không\s+phải\s+[^.!?\n,;]{1,28}[,;.]\s*(?:(?:cũng\s+)?không\s+phải\s+[^.!?\n,;]{1,28}[,;.]\s*)*(?:mà\s+)?là(?![\p{L}\p{N}_])/giu, "not-is-comparison", "Bỏ cấu trúc đối lập \"không phải A, mà là B\", viết thẳng ý chính hoặc cảm xúc/chi tiết cụ thể."],
]

const TOXIC_TRAILER_CLICHE_PATTERN = /(?:mọi chuyện|tất cả|cuộc chơi|trò chơi|mọi thứ)\s+(?:chỉ\s+)?mới\s+(?:bắt đầu|chớm bắt đầu)|(?<!chính thức )mở ra\s+(?:một\s+)?(?:chương mới|kỷ nguyên mới|màn kịch)|sắp\s+(?:bắt đầu|ập đến|giáng xuống)|bão tố\s+(?:đang|sắp)\s+(?:kéo đến|ập tới)/iu
const TOXIC_TRAILER_PATTERN = new RegExp(`(?:không ai|chẳng ai|chả ai)\\s+biết\\s+(?!làm sao|cách|ai|đâu|gì|chuyện gì)|(?:họ|hắn|anh|cô|nàng|y)\\s+(?:vẫn\\s+)?không\\s+(?:hề\\s+)?biết\\s+(?:rằng|một điều)|không ai ngờ tới|${TOXIC_TRAILER_CLICHE_PATTERN.source}`, "iu")
const TOXIC_SHORT_TRAILER_MIN_CHARS = 12000
const TOXIC_TRAILER_SUMMARY_PATTERN = /(?:đêm|ngày|khoảnh khắc|trận|ván|năm)\s+(?:đó|ấy|này)[,]?[^.!?,\n]{0,18}(?<![\p{L}\p{N}_])đã\s+định sẵn(?![\p{L}\p{N}_])|(?:cứ\s+như\s+thế|như\s+vậy)[,]\s+(?:tất cả|mọi thứ|mọi chuyện)\s+(?:đã\s+)?(?:kết thúc|khép lại)[.!]|(?:tất cả|mọi chuyện|mọi thứ)\s+(?:này|đó)[,]?\s+(?:đều\s+)?(?:chứng minh|có nghĩa là|đã kết thúc)(?![\p{L}\p{N}_])|(?:bánh xe|guồng quay)\s+(?:của\s+)?(?:số phận|định mệnh)|(?:đây|đó)\s+(?:chính\s+)?là\s+ý nghĩa\s+(?:lớn nhất|thực sự)|người sống sót\s+là\s+một|mất\s+(?:cả\s+)?(?:nhiều\s+)?năm\s+mới\s+hiểu\s+ra|(?:cuối cùng\s+)?đã\s+tìm\s+thấy\s+(?:sự\s+)?(?:tự do thực sự|giải thoát)/iu

function maskQuotedSpans(line) {
  let out = line
  for (const spans of TOXIC_QUOTE_SPANS) out = out.replace(spans, (m) => "？".repeat(m.length))
  return out
}

function stripQuotedSpans(line) {
  let out = line
  for (const spans of TOXIC_QUOTE_SPANS) out = out.replace(spans, "")
  return out
}

// Loại trừ câu điều kiện/hỏi tu từ ("nếu không phải", "giá như không phải", "không phải sao/à/chứ").
function toxicNotIsExcluded(line, matched, start) {
  const before = line.slice(Math.max(0, start - 16), start).toLowerCase()
  if (/(?:nếu|lỡ|trừ khi|chẳng lẽ|giá như|chẳng phải|có phải)\s+$/u.test(before)) return true
  const after = line.slice(start + matched.length, start + matched.length + 12).toLowerCase()
  if (/^\s+(?:sao|à|chứ|nhỉ|ư|hả|phải không)(?![\p{L}\p{N}_])/u.test(after)) return true
  return false
}

// Chỉ nhận dạng "là A, không phải B" ở đầu mệnh đề; loại trừ liên từ "nhưng là/chỉ là/cũng là/hay là/đúng là" và đuôi hỏi tu từ.
function toxicReverseNotIsExcluded(line, matched, start) {
  const before = line.slice(Math.max(0, start - 16), start).toLowerCase()
  if (/(?:nhưng|chỉ|cũng|hay|đúng|thì|vẫn|đều|hẳn|chính)\s+$/u.test(before)) return true
  const prev = start > 0 ? line[start - 1] : ""
  if (prev !== "" && !TOXIC_CLAUSE_BOUNDARY.has(prev)) return true
  const after = line.slice(start + matched.length, start + matched.length + 16).toLowerCase()
  if (/^\s+(?:sao|à|chứ|nhỉ|ư|hả|thế sao)(?![\p{L}\p{N}_])/u.test(after)) return true
  return false
}

// Trích xuất các câu khớp không chồng lấn trong một dòng để đếm mật độ toàn chương.
function matchToxicSentences(line) {
  const candidates = []
  for (let order = 0; order < TOXIC_SENTENCE_PATTERNS.length; order += 1) {
    const [regex, label, fix] = TOXIC_SENTENCE_PATTERNS[order]
    regex.lastIndex = 0
    let match
    while ((match = regex.exec(line)) !== null) {
      if (label === "not-is-comparison" && toxicNotIsExcluded(line, match[0], match.index)) continue
      if (label === "reverse-not-is" && toxicReverseNotIsExcluded(line, match[0], match.index)) continue
      const cpStart = Array.from(line.slice(0, match.index)).length
      const cpEnd = cpStart + Array.from(match[0]).length
      candidates.push([cpStart, cpEnd, order, label, fix, match[0]])
    }
  }
  candidates.sort((a, b) => a[0] - b[0] || a[2] - b[2])
  const accepted = []
  for (const item of candidates) {
    if (accepted.some((prev) => item[0] < prev[1] && item[1] > prev[0])) continue
    accepted.push(item)
  }
  return accepted.map(([, , , label, fix, text]) => [label, fix, text])
}

function codePointSlice(value, start, end) {
  return Array.from(value).slice(start, end).join("")
}

// Danh sách trắng cục bộ theo từng cuốn sách (.deslop-whitelist), không kế thừa chéo sang sách khác.
function loadStyleWhitelist(file) {
  const parent = path.dirname(path.resolve(file));
  const book = path.basename(parent) === "chuong" ? path.dirname(parent) : parent;
  try {
    return fs.readFileSync(path.join(book, ".deslop-whitelist"), "utf8")
      .split(/\r?\n/).map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .sort((a, b) => b.length - a.length);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function styleSpans(text, whitelist) {
  if (!Array.isArray(whitelist) && !(whitelist instanceof Set)) return [];
  const spans = [];
  for (const literal of whitelist) {
    if (typeof literal !== "string" || !literal) continue;
    for (let at = text.indexOf(literal); at !== -1; at = text.indexOf(literal, at + 1)) {
      spans.push([at, at + literal.length]);
    }
  }
  return spans;
}

function maskStyleText(text, whitelist) {
  const chars = text.split("");
  for (const [start, end] of styleSpans(text, whitelist)) {
    chars.fill("？", start, end);
  }
  return chars.join("");
}

function toxicRescanHint(absolute) {
  const target = classifyProseTarget(absolute)
  return target
    ? HOOK_POLICIES[target.kind].rescanHint(absolute, target)
    : SHORT_HOOK_POLICY.rescanHint()
}

// Chú thích HTML (ví dụ <!-- khu-mui:bo-qua -->) là siêu dữ liệu, thay bằng khoảng trắng cùng độ dài.
function maskHtmlCommentLines(lines) {
  const unclosed = new Set()
  for (;;) {
    const out = []
    let open = false
    let openedAt = null
    lines.forEach((line, index) => {
      let text = ""
      let cursor = 0
      while (cursor < line.length) {
        if (open) {
          const close = line.indexOf("-->", cursor)
          const end = close === -1 ? line.length : close + 3
          text += " ".repeat(Array.from(line.slice(cursor, end)).length)
          cursor = end
          if (close !== -1) open = false
          continue
        }
        const start = line.indexOf("<!--", cursor)
        if (start === -1) {
          text += line.slice(cursor)
          break
        }
        text += line.slice(cursor, start) + "    "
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

function stripZeroWidth(text) {
  return String(text || "").replace(/[\u200B-\u200D\uFEFF]/g, "")
}

function toxicPhraseFindings(text, whitelist = [], rescan = toxicRescanHint(""), options = {}) {
  const mode = options && options.mode === "short" ? "short" : "long"
  const toxicCfg = HOOK_POLICIES[mode].toxicConfig
  const findings = []
  const content = []
  let docChars = 0
  maskHtmlCommentLines(stripZeroWidth(text).split("\n")).forEach((raw, index) => {
    const line = raw.trim()
    if (skippableLine(line)) return
    docChars += Array.from(line.replace(/[ \t\r\n\f\v\u3000]+/g, "")).length
    const masked = maskQuotedSpans(maskStyleText(line, whitelist))
    for (const ch of masked) {
      if (TOXIC_QUOTE_CHARS.has(ch)) return
    }
    content.push([index + 1, masked])
  })
  const scale = Math.max(1, Math.floor((docChars + Math.floor(TOXIC_SCALE_UNIT_CHARS / 2)) / TOXIC_SCALE_UNIT_CHARS))
  const notIsThreshold = toxicCfg.notIsThreshold(scale)
  const sentenceHits = []
  const counts = new Map()
  const crossLineNotIsEnd = /(?<![\p{L}\p{N}_])không phải\s+[^.!?\n,;]{1,28}[.!?]$/iu
  const crossLineYesStart = /^(?:mà\s+)?là(?![\p{L}\p{N}_])/iu
  for (let i = 0; i < content.length; i++) {
    const [lineNo, masked] = content[i]
    const lineHits = matchToxicSentences(masked)
    for (const [label, fix, matched] of lineHits) {
      sentenceHits.push([lineNo, label, fix, matched])
      counts.set(label, (counts.get(label) || 0) + 1)
    }
    if (lineHits.length === 0 && i + 1 < content.length) {
      const mEnd = masked.match(crossLineNotIsEnd)
      const nextMasked = content[i + 1][1]
      const mStart = mEnd ? nextMasked.match(crossLineYesStart) : null
      if (mEnd && mStart && !matchToxicSentences(nextMasked).some(([lbl]) => lbl === "reverse-not-is")) {
        const joined = `${masked}\n${nextMasked}`
        const negStart = masked.length - mEnd[0].length
        const span = `${mEnd[0]}\n${mStart[0]}`
        if (!toxicNotIsExcluded(joined, span, negStart)) {
          sentenceHits.push([
            lineNo,
            "not-is-comparison",
            "Bỏ cấu trúc đối lập \"không phải A. Là B.\", viết thẳng ý chính hoặc cảm xúc/chi tiết cụ thể.",
            `${mEnd[0]} ${codePointSlice(nextMasked, 0, 18)}`,
          ])
          counts.set("not-is-comparison", (counts.get("not-is-comparison") || 0) + 1)
        }
      }
    }
  }
  const notIsCombined = (counts.get("not-is-comparison") || 0) + (counts.get("reverse-not-is") || 0)
  for (const [lineNo, label, fix, matched] of sentenceHits) {
    if ((label === "not-is-comparison" || label === "reverse-not-is") && notIsCombined < notIsThreshold) continue
    if (label === "voice-contrast" && (counts.get("voice-contrast") || 0) < TOXIC_VOICE_MIN_HITS * scale) continue
    if (label === "calm-simile" && (counts.get("calm-simile") || 0) < TOXIC_CALM_SIMILE_MIN_HITS * scale) continue
    if (label === "negation-parade" && (counts.get("negation-parade") || 0) < TOXIC_PARADE_MIN_HITS * scale) continue
    findings.push(`Dòng ${lineNo} mẫu AI [${label}]: "${codePointSlice(matched, 0, 40)}" — ${fix}`)
  }
  const maxWindowLines = docChars >= TOXIC_TRAILER_LINE_CAP_MIN_DOC_CHARS ? TOXIC_TRAILER_MAX_LINES : Infinity
  let acc = 0
  let linesTaken = 0
  let cut = content.length
  while (cut > 0 && acc < TOXIC_TRAILER_WINDOW && linesTaken < maxWindowLines) {
    cut -= 1
    linesTaken += 1
    acc += Array.from(content[cut][1]).length
  }
  const checkTrailerEnding = toxicCfg.checkTrailerEnding(docChars)
  const trailerRe = new RegExp(toxicCfg.trailerPatternSource(), "giu")
  const summaryRe = new RegExp(TOXIC_TRAILER_SUMMARY_PATTERN.source, "giu")
  const windowRows = []
  let totalTrailers = 0
  for (let i = cut; i < content.length; i++) {
    const [lineNo, masked] = content[i]
    const trailers = []
    const summaries = []
    let match
    if (checkTrailerEnding) {
      trailerRe.lastIndex = 0
      while ((match = trailerRe.exec(masked)) !== null) trailers.push(match[0])
    }
    summaryRe.lastIndex = 0
    while ((match = summaryRe.exec(masked)) !== null) summaries.push(match[0])
    totalTrailers += trailers.length
    windowRows.push([lineNo, trailers, summaries])
  }
  for (const [lineNo, trailers, summaries] of windowRows) {
    if (totalTrailers >= TOXIC_TRAILER_MIN_HITS) {
      for (const hit of trailers) {
        findings.push(`Dòng ${lineNo} mẫu AI [trailer-ending]: "${codePointSlice(hit, 0, 40)}" — ${toxicCfg.trailerEndingFix}`)
      }
    }
    for (const hit of summaries) {
      findings.push(`Dòng ${lineNo} mẫu AI [trailer-summary]: "${codePointSlice(hit, 0, 40)}" — ${toxicCfg.trailerSummaryFix}`)
    }
  }
  if (findings.length) {
    findings.push(toxicCfg.footer(rescan))
  }
  return findings
}

function proseDegenerationFindings(text) {
  const findings = []
  const content = []
  stripZeroWidth(text).split("\n").forEach((raw, index) => {
    const line = raw.trim()
    if (skippableLine(line)) return
    const lineNo = index + 1
    content.push([lineNo, line])
    let hit = false
    // Chỉ miễn trừ nội dung bên trong ngoặc kép đôi và khung hệ thống 【】.
    const outsideQuotes = maskQuotedSpans(line)
    for (const [regex, label] of SOFT_PATTERNS) {
      const match = outsideQuotes.match(regex)
      if (match) {
        findings.push(`Dòng ${lineNo} rò rỉ siêu dữ liệu (${label}): "${codePointSlice(match[0], 0, 40)}"`)
        hit = true
        break
      }
    }
    if (hit) return
    const engMatch = outsideQuotes.match(ENG_WORD_PATTERN)
    if (engMatch) {
      findings.push(`Dòng ${lineNo} rò rỉ từ khóa kỹ thuật: "${codePointSlice(engMatch[0], 0, 40)}"`)
      return
    }
    for (const [regex, label] of HARD_PATTERNS) {
      const match = line.match(regex)
      if (match) {
        findings.push(`Dòng ${lineNo} ${label}: "${codePointSlice(match[0], 0, 40)}"`)
        break
      }
    }
  })
  for (let i = 1; i < content.length; i++) {
    const previous = content[i - 1][1]
    const [lineNo, current] = content[i]
    // Bỏ thoại/khung hệ thống trước khi kiểm tra lặp nguyên dòng để tránh báo nhầm khẩu hiệu lặp.
    const narChars = Array.from(stripQuotedSpans(current).trim())
    if (previous === current && narChars.length >= 16) {
      findings.push(`Dòng ${lineNo} lặp sát dòng: trùng hoàn toàn với dòng ngay trên "${codePointSlice(current, 0, 40)}"`)
    }
  }
  if (content.length) {
    const [lineNo, last] = content[content.length - 1]
    if (!TERMINAL.has(Array.from(last).pop())) findings.push(`Dòng ${lineNo} nghi cắt cụt: kết thúc "…${codePointSlice(last, -20)}" chưa có dấu câu kết dòng`)
  }
  return findings
}

const BLANK_LINE_STRUCTURAL_RE = /^(?:#{1,6}(?:\s|\d|Chương\s+\d+|Mở đầu|Lời mở đầu|Ngoại truyện|Vĩ thanh)|(?:[—\-]{2,}|(?:…\s*){2,}|(?:\.\s*){3,}|(?:·\s*){3,}|[*_=~]{3,})$|\d+\.$|【[^】]{1,28}(?:góc nhìn|ngoại truyện|hậu ký|vĩ thanh)[^】]*】$|<!--)/i

function proseBlankLineFindings(text) {
  const lines = stripZeroWidth(text).replace(/\r\n?/g, "\n").split("\n")
  let firstNonEmpty = -1
  let lastNonEmpty = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== "") {
      if (firstNonEmpty === -1) firstNonEmpty = i
      lastNonEmpty = i
    }
  }
  if (firstNonEmpty === -1 || firstNonEmpty === lastNonEmpty) return []

  let inFence = false
  let inComment = false
  let runLen = 0
  let runStart = -1
  let multiRunCount = 0
  let firstMultiLine = null
  const illegalSingleLines = []

  const flushRun = (nextIdx) => {
    if (runLen === 0) return
    const prevLine = runStart > 0 ? lines[runStart - 1].trim() : ""
    const nextLine = nextIdx < lines.length ? lines[nextIdx].trim() : ""
    if (runLen >= 2) {
      multiRunCount += 1
      if (firstMultiLine === null) firstMultiLine = runStart + 1
    } else if (
      prevLine &&
      nextLine &&
      !BLANK_LINE_STRUCTURAL_RE.test(prevLine) &&
      !BLANK_LINE_STRUCTURAL_RE.test(nextLine) &&
      !prevLine.endsWith("-->")
    ) {
      illegalSingleLines.push(runStart + 1)
    }
    runLen = 0
    runStart = -1
  }

  for (let i = firstNonEmpty; i <= lastNonEmpty; i++) {
    const trimmed = lines[i].trim()
    if (/^(?:`{3,}|~{3,})/.test(trimmed)) {
      flushRun(i)
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (inComment) {
      if (trimmed.includes("-->")) inComment = false
      continue
    }
    if (trimmed.startsWith("<!--") && !trimmed.includes("-->")) {
      flushRun(i)
      inComment = true
      continue
    }
    if (trimmed === "") {
      if (runLen === 0) runStart = i
      runLen += 1
    } else {
      flushRun(i)
    }
  }

  const findings = []
  if (multiRunCount > 0) {
    findings.push(
      `Dòng ${firstMultiLine} dư dòng trống liên tiếp [blank-lines]: phát hiện ${multiRunCount} chỗ ≥2 dòng trống liên tiếp — hãy xóa bớt để đoạn văn gọn gàng (chỉ chừa 1 dòng trống cạnh tiêu đề/mốc chuyển cảnh).`
    )
  } else if (illegalSingleLines.length >= 3) {
    findings.push(
      `Dòng ${illegalSingleLines[0]} thừa dòng trống giữa đoạn [blank-lines]: phát hiện ${illegalSingleLines.length} chỗ dư dòng trống (dòng ${illegalSingleLines.slice(0, 5).join(", ")}${illegalSingleLines.length > 5 ? " v.v." : ""}) — nên xếp gọn đoạn văn bằng xuống dòng đơn.`
    )
  }
  return findings
}

function proseSoftDegenerationFindings(text) {
  const findings = []
  let scannedChars = 0
  stripZeroWidth(text).split("\n").forEach((raw, index) => {
    const line = raw.trim()
    if (skippableLine(line)) return
    const lineNo = index + 1
    const pinyinMatch = line.match(CENSORED_PINYIN_RE)
    if (pinyinMatch) {
      findings.push(`Dòng ${lineNo} từ né kiểm duyệt [censored-pinyin-leak]: "${codePointSlice(pinyinMatch[0], 0, 30)}" — đổi sang cách diễn đạt tự nhiên.`)
    }
    if (scannedChars < AUTHOR_META_HEADER_MAX_CHARS) {
      const headerMatch = line.match(AUTHOR_META_HEADER_RE)
      if (headerMatch) {
        findings.push(`Dòng ${lineNo} lời tác giả đầu chương [author-meta-header]: "${codePointSlice(headerMatch[0], 0, 30)}" — 500 ký tự đầu chương không nên lẫn lời tác giả / kêu gọi đánh giá / nhắc gửi não.`)
      }
    }
    const vis = line.match(/[\p{L}\p{N}]/gu)
    scannedChars += vis ? vis.length : 0
  })
  findings.push(...proseBlankLineFindings(text))
  return findings
}

function proseNetFindings(text, whitelist = [], rescan = toxicRescanHint(""), options = {}) {
  const findings = proseDegenerationFindings(text)
  findings.push(...proseSoftDegenerationFindings(text))
  // Miễn trừ `<!-- khu-mui:bo-qua -->` (6 dòng đầu): bỏ qua gợi ý câu rập khuôn AI, các kiểm tra khác vẫn chạy.
  if (!hasDeslopSkipMarker(text)) {
    findings.push(...toxicPhraseFindings(text, whitelist, rescan, options))
  }
  return findings
}

function hasHardProseFindings(root, absolute) {
  if (!fs.existsSync(absolute) || !isProsePath(absolute)) return false
  try {
    if (fs.statSync(absolute).size < 200) return true
    const text = fs.readFileSync(absolute, "utf8")
    return proseDegenerationFindings(text).length > 0
  } catch {
    return false
  }
}

function isProsePath(absolute) {
  const target = classifyProseTarget(absolute)
  return target ? HOOK_POLICIES[target.kind].isProsePath(target) : false
}

function duplicateTitleFindings(absolute) {
  const bodyDir = path.dirname(absolute)
  if (path.basename(bodyDir) !== "chuong") return []
  const titles = new Map()
  try {
    for (const file of fs.readdirSync(bodyDir)) {
      const match = file.replace(/\.md$/, "").match(/^chuong-0*\d+[_\- ]+(.+)$/i)
      if (!match) continue
      const title = match[1].trim()
      if (title) titles.set(title, [...(titles.get(title) || []), file])
    }
  } catch {}
  const findings = []
  for (const [title, files] of titles.entries()) {
    if (files.length > 1) findings.push(`${files.length} chương trùng tiêu đề "${title}" (${files.join(", ").slice(0, 60)}), nên đổi tên.`)
  }
  return findings
}

function proseAfterWrite(root, absolute) {
  if (typeof absolute !== "string" || !absolute) return ""
  const safeRoot = typeof root === "string" ? root : ""
  const target = classifyProseTarget(absolute)
  if (!target || !fs.existsSync(absolute)) return ""
  const policy = HOOK_POLICIES[target.kind]
  if (!policy.isProsePath(target)) return ""
  const findings = []
  let hasHard = false
  try {
    const bytes = fs.statSync(absolute).size
    if (bytes < 200) {
      hasHard = true
      findings.push(`[Lưu file] Bản thảo chỉ có ${bytes} byte, nghi chưa viết xong hoặc lỗi lưu file (hết quota/quá giờ?), vui lòng kiểm tra và viết bổ sung.`)
    }
    const text = fs.readFileSync(absolute, "utf8")
    const hard = proseDegenerationFindings(text)
    if (hard.length) hasHard = true
    const net = proseNetFindings(text, loadStyleWhitelist(absolute), policy.rescanHint(absolute, target), {
      mode: policy.kind,
    })
    if (net.length) {
      findings.push(policy.afterWriteSectionHeader(hasHard))
      findings.push(...net)
    }
  } catch {
    return ""
  }
  findings.push(...policy.extraAfterWriteFindings(absolute))
  if (!findings.length) return ""
  return `=== Hậu kiểm bản thảo (${safeRelative(safeRoot, absolute)}) ===\n${policy.afterWriteLead(hasHard)}\n${findings.join("\n")}`
}

// Tách từ tuyến tính không dùng regex có nhánh lặp mơ hồ (tránh ReDoS khi gặp dấu ngoặc kép chưa đóng).
// Giữ nguyên nội dung trong ngoặc kép (bỏ cặp ngoặc, nếu chưa đóng thì lấy đến hết đoạn), tách theo
// khoảng trắng ASCII (dấu cách/Tab/CR/LF). Không giải escape `\` vì resolveTarget xem `\` là phân cách đường dẫn.
function shellWords(segment) {
  const words = []
  let current = ""
  let started = false
  let quote = ""
  let escaped = false
  for (const ch of String(segment)) {
    if (escaped) {
      current += ch
      escaped = false
      started = true
      continue
    }
    if (ch === "\\" && quote !== "'") {
      current += ch
      escaped = true
      started = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = ""
      else current += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      started = true
      continue
    }
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      if (started) words.push(current)
      current = ""
      started = false
      continue
    }
    started = true
    current += ch
  }
  if (started) words.push(current)
  return words
}

function shellSegments(command) {
  const segments = []
  let current = ""
  let quote = ""
  let escaped = false
  for (const ch of String(command)) {
    if (escaped) {
      current += ch
      escaped = false
      continue
    }
    if (ch === "\\" && quote !== "'") {
      current += ch
      escaped = true
      continue
    }
    if (quote) {
      current += ch
      if (ch === quote) quote = ""
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
      continue
    }
    if (ch === ";" || ch === "&" || ch === "|" || ch === "\n") {
      if (current) segments.push(current)
      current = ""
      continue
    }
    current += ch
  }
  if (current) segments.push(current)
  return segments
}

function beforeShellRedirection(segment) {
  let current = ""
  let quote = ""
  let escaped = false
  for (const ch of String(segment)) {
    if (escaped) {
      current += ch
      escaped = false
      continue
    }
    if (ch === "\\" && quote !== "'") {
      current += ch
      escaped = true
      continue
    }
    if (quote) {
      current += ch
      if (ch === quote) quote = ""
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
      continue
    }
    if (ch === "<" || ch === ">") {
      return current.replace(/\d+$/, "")
    }
    current += ch
  }
  return current
}

function isGitCommitCommand(command) {
  const valueOptions = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--super-prefix", "--config-env"])
  // Flatten subshell/brace grouping to spaces so `(git commit)` / `{ git commit; }` still expose
  // the git verb; split on separators; skip leading shell wrappers and control words
  // (then/do/else/elif) so a commit inside if/for/while is detected consistently across all 5 hook hosts.
  for (const rawSegment of String(command).replace(/\r/g, "").replace(/[(){}]/g, " ").split(/[;&|\n]+/)) {
    const words = shellWords(rawSegment)
    let i = 0
    while (i < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i]) || ["command", "noglob", "then", "do", "else", "elif"].includes(words[i]))) i++
    if (words[i] === "env") {
      i++
      while (i < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i]) || ["-i", "--ignore-environment"].includes(words[i]))) i++
    }
    if (words[i] !== "git") continue
    i++
    while (i < words.length) {
      const token = words[i]
      if (token === "commit") return true
      if (valueOptions.has(token)) { i += 2; continue }
      if ([...valueOptions].some((option) => option.startsWith("--") && token.startsWith(`${option}=`))) { i++; continue }
      if (token.startsWith("-")) { i++; continue }
      break
    }
  }
  return false
}

// File thiết lập cấp dự án trực thuộc thiet-lap/ (không phải hồ sơ nhân vật nên không bắt buộc trường tên).
const SETTING_NON_CHARACTER_FILES = new Set([
  "quan-he.md",
  "dinh-vi-the-loai.md",
  "tom-tat-truyen.md",
  "the-nhac-the-loai.md",
  "van-phong.md",
  "quy-tac-the-gioi.md",
  "the-gioi.md",
  "kim-chi-tay.md",
  "boi-canh.md",
])

// Chỉ kiểm tra hồ sơ nhân vật theo 3 nhánh thống nhất:
// ① File trong thiet-lap/nhan-vat/ → hồ sơ nhân vật;
// ② Thư mục con khác dưới thiet-lap/<thu-muc>/ → bỏ qua (the-gioi, the-luc, bao-cao...);
// ③ File phẳng trực tiếp dưới thiet-lap/ → trừ file cấp dự án kể trên đều coi là hồ sơ nhân vật.
function isCharacterSheetPath(relative) {
  const segments = relative.split("/")
  const last = segments.length - 1
  // Nhánh ①: thiet-lap/nhan-vat/<file>
  for (let i = 0; i + 1 < last; i++) {
    if (segments[i] === "thiet-lap" && segments[i + 1] === "nhan-vat") return true
  }
  // Nhánh ②: thư mục con khác bên trong thiet-lap/
  for (let i = 0; i + 1 < last; i++) {
    if (segments[i] === "thiet-lap") return false
  }
  // Nhánh ③: file phẳng trực tiếp trong thiet-lap/
  return last >= 1 && segments[last - 1] === "thiet-lap" && !SETTING_NON_CHARACTER_FILES.has(segments[last])
}

function stagedMarkdownWarnings(root) {
  let output
  try {
    output = spawnSync("git", ["-C", root, "-c", "core.quotepath=false", "diff", "--cached", "--relative", "--name-only", "--diff-filter=ACM", "-z", "--", "."], {
      encoding: "buffer",
      stdio: ["ignore", "pipe", "ignore"],
      // Windows: tránh nháy cửa sổ console mỗi khi chạy hook.
      windowsHide: true,
    })
    if (output.status !== 0 || !output.stdout) return ""
  } catch {
    return ""
  }
  const warnings = []
  for (const relative of output.stdout.toString("utf8").split("\0").filter(Boolean)) {
    if (!relative.endsWith(".md")) continue
    const full = path.join(root, relative)
    let text = ""
    try { text = fs.readFileSync(full, "utf8") } catch { continue }
    if (relative === "ban-thao.md" || relative.includes("/ban-thao.md") || relative.startsWith("chuong/") || relative.includes("/chuong/")) {
      const hits = []
      text.split(/\r?\n/).forEach((line, index) => {
        if (/(chiều cao|cân nặng|tuổi)[\s\u3000]*[:：][\s\u3000]*[0-9]+/i.test(line)) hits.push(`${index + 1}:${line}`)
      })
      if (hits.length) warnings.push(`⚠ ${relative}: bản thảo ghi cứng thuộc tính nhân vật, nên dẫn chiếu file thiết lập:\n${hits.join("\n")}`)
    }
    if (isCharacterSheetPath(relative) && !/^[\s\u3000]*(tên|họ tên|ten|name)[\s\u3000]*[:：]/im.test(text)) {
      warnings.push(`⚠ ${relative}: file thiết lập nhân vật thiếu trường bắt buộc tên/name.`)
    }
  }
  return warnings.length ? `=== Story Commit Warnings (chỉ nhắc nhở) ===\n${warnings.join("\n")}\n=== End Warnings ===` : ""
}

// Đồng bộ trạng thái phục bút (hỗ trợ cả tiếng Việt lẫn nhãn gốc từ tracking_commit.js).
const FORESHADOW_NORMAL_STATUSES = new Set(["Đã gài", "Đã thu hồi", "Từ bỏ", "Bỏ qua"])
const FORESHADOW_WARN_STATUSES = new Set(["Đã quá hạn"])

function countMarkdownFiles(dir) {
  let count = 0
  function walk(base) {
    let entries = []
    try { entries = fs.readdirSync(base, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      const full = path.join(base, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && entry.name.endsWith(".md")) count += 1
    }
  }
  walk(dir)
  return count
}

function analysisIncomplete(progressFile) {
  let text = ""
  try { text = fs.readFileSync(progressFile, "utf8") } catch { return true }
  const match = text.match(/Trạng thái cuối[:：]\s*([A-Za-z_]+)/i)
  if (!match) return true
  return match[1] !== "completed" && match[1] !== "completed_with_errors"
}

function discoverIncompleteAnalyses(root) {
  const libDir = path.join(root, "kho-phan-tich")
  if (!existingDir(libDir)) return []
  const results = []
  function walk(base) {
    let entries = []
    try { entries = fs.readdirSync(base, { withFileTypes: true }) } catch { return }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    for (const entry of entries) {
      const full = path.join(base, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && entry.name === "_progress.md" && analysisIncomplete(full)) {
        results.push(full)
      }
    }
  }
  walk(libDir)
  return results
}

function hasAbnormalForeshadowing(foreshadowFile) {
  let text = ""
  try { text = fs.readFileSync(foreshadowFile, "utf8") } catch { return false }
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.startsWith("|")) continue
    if (/^\|[-:\s|]+$/.test(rawLine)) continue
    const cols = rawLine.split("|")
    // Cột 6 tương ứng split('|')[5]
    const status = String(cols[5] || "").replace(/^[\s\u3000]+|[\s\u3000]+$/g, "")
    if (!status || status === "Trạng thái" || /^Trạng thái\{/.test(status)) continue
    if (FORESHADOW_WARN_STATUSES.has(status) || !FORESHADOW_NORMAL_STATUSES.has(status)) return true
  }
  return false
}

function detectStoryGaps(root) {
  const books = discoverAllBooks(root)
  if (!books.length) return ""
  const blocks = []
  for (const book of books) {
    const bookName = path.basename(book)
    const kind = classifyBookKind(book)
    const warnings = HOOK_POLICIES[kind] ? HOOK_POLICIES[kind].detectGaps(book, bookName) : []
    if (warnings.length) {
      blocks.push(`Kiểm tra: ${bookName}\n${warnings.join("\n")}`)
    }
  }

  for (const progressFile of discoverIncompleteAnalyses(root)) {
    blocks.push(`[WARN] Phân tích chưa hoàn tất: ${safeRelative(root, progressFile)}, chạy /story-long-analyze để tiếp tục.`)
  }
  blocks.push(...continuityFindings(root))
  if (!blocks.length) return ""
  return `=== Phát hiện khoảng trống viết truyện ===\n${blocks.join("\n")}\n`
}

function isPathInside(root, candidate, pathApi = path) {
  const relation = pathApi.relative(root, candidate)
  return relation === "" || (
    !pathApi.isAbsolute(relation)
    && relation !== ".."
    && !relation.startsWith(`..${pathApi.sep}`)
  )
}

function readHookJsonInput() {
  if (process.stdin.isTTY) return {}
  try {
    const raw = fs.readFileSync(0, "utf8")
    if (raw.trim()) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed
    }
  } catch {}
  return {}
}

function hookContextEnvelope(event, text) {
  return {
    hookSpecificOutput: {
      hookEventName: event,
      additionalContext: text,
    },
  }
}

function gitNullList(root, args) {
  try {
    const result = spawnSync("git", ["-C", root, "-c", "core.quotepath=false", ...args], {
      encoding: "buffer",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
    if (result.status !== 0 || !result.stdout) return null
    return result.stdout.toString("utf8").split("\0").filter(Boolean)
  } catch {
    return null
  }
}

function resolveProjectRoot({ envVars = [], hooksDir = "", dotDir = "", inputCwd = "", realpath = false } = {}) {
  for (const name of envVars) {
    const candidate = existingDir(process.env[name])
    if (candidate) return candidate
  }
  if (hooksDir && dotDir) {
    try {
      const resolvedHooks = path.resolve(hooksDir)
      if (path.basename(resolvedHooks) === "hooks" && path.basename(path.dirname(resolvedHooks)) === dotDir) {
        const root = path.dirname(path.dirname(resolvedHooks))
        if (!realpath) return root
        if (fs.existsSync(root) && fs.statSync(root).isDirectory()) return fs.realpathSync(root)
      }
    } catch {}
  }
  const cwd = existingDir(inputCwd) || process.cwd()
  try {
    const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
    if (result.status === 0 && result.stdout.trim()) {
      if (!realpath) return path.resolve(result.stdout.trim())
      const gitRoot = existingDir(result.stdout.trim())
      if (gitRoot) return gitRoot
    }
  } catch {}
  return realpath ? (existingDir(cwd) || path.resolve(cwd)) : path.resolve(cwd)
}

function sessionStartMessages(root, { host, setupCommand, missingTargetMsg, wrongTargetMsg, bookContextMsg, bookProjectMsg }) {
  const messages = []
  const sentinel = readSentinel(root)
  if (sentinel !== null) {
    const versionNotice = agentsVersionNotice(root, { sentinel, setupCommand })
    if (versionNotice) messages.push(versionNotice)
    const targetCli = sentinel.target_cli || ""
    if (!targetCli) {
      messages.push(missingTargetMsg)
    } else if (!targetCli.split(",").map((item) => item.trim()).includes(host)) {
      messages.push(wrongTargetMsg)
    }
  }
  const book = discoverActiveBook(root)
  if (book) {
    const context = path.join(book, "theo-doi", "ngu-canh.md")
    const bookRel = safeRelative(root, book)
    if (fs.existsSync(context)) messages.push(bookContextMsg(bookRel, safeRelative(root, context)))
    else messages.push(bookProjectMsg(bookRel))
  }
  messages.push(...continuityFindings(root))
  return messages
}

function evaluatePreToolProse(root, targets) {
  const warnings = []
  for (const target of targets) {
    const reason = proseBlockReason(root, target)
    if (reason) return { blocked: reason, warnings: [] }
    warnings.push(...prosePreWriteWarnings(root, target))
  }
  return { blocked: "", warnings, advisory: formatPreWriteAdvisory(warnings) }
}

module.exports = {
  CURRENT_AGENTS_VERSION,
  readSentinel,
  agentsVersionNotice,
  existingDir,
  safeRelative,
  resolveTarget,
  isPathInside,
  readHookJsonInput,
  hookContextEnvelope,
  gitNullList,
  resolveProjectRoot,
  sessionStartMessages,
  evaluatePreToolProse,
  firstLine,
  findFirst,
  discoverActiveBook,
  discoverAllBooks,
  inspectTrackingCheckpoint,
  trackingCheckpointIssue,
  continuityFindings,
  extractProseTargets,
  extractPatchTargets,
  proseBlockReason,
  prosePreWriteWarnings,
  formatPreWriteAdvisory,
  isProsePath,
  duplicateTitleFindings,
  proseAfterWrite,
  hasHardProseFindings,
  shellWords,
  isGitCommitCommand,
  isCharacterSheetPath,
  stagedMarkdownWarnings,
  FORESHADOW_NORMAL_STATUSES,
  FORESHADOW_WARN_STATUSES,
  DESLOP_SKIP_MARKER,
  analysisIncomplete,
  discoverIncompleteAnalyses,
  detectStoryGaps,
  TERMINAL,
  SOFT_PATTERNS,
  HARD_PATTERNS,
  skippableLine,
  proseDegenerationFindings,
  proseBlankLineFindings,
  proseSoftDegenerationFindings,
  proseNetFindings,
  maskQuotedSpans,
  toxicPhraseFindings,
  toxicRescanHint,
  loadStyleWhitelist,
}

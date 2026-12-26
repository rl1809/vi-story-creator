#!/usr/bin/env node
"use strict"

// story_hook_cli.js — Bộ điều hợp Node.js Hook thống nhất cho Claude Code
// Xử lý toàn bộ 8 sự kiện hook của Claude Code được đăng ký trong .claude/settings.local.json,
// cùng với bộ bảo vệ nội tuyến `analysis-input-guard` trong frontmatter của chapter-extractor.md.
// Toàn bộ logic bảo vệ viết chương / quét hậu kiểm / phát hiện khoảng trống / nhất quán / kiểm tra commit
// đều đến từ story_hook_core.js cùng thư mục.

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const REQUIRED_HOOK_FILES = ["run-story-hook.sh", "story_hook_cli.js", "story_hook_core.js"]
const NESTED_INPUT_KEYS = ["tool_input", "input", "parameters", "args"]

function readStdin() {
  if (process.stdin.isTTY) return ""
  try {
    return fs.readFileSync(0, "utf8")
  } catch {
    return ""
  }
}

function readRawInput() {
  return process.env.CLAUDE_TOOL_INPUT || process.env.HOOK_INPUT || readStdin()
}

function digString(value, keys, allowEmpty = false) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of keys) {
      const found = value[key]
      if (typeof found === "string" && (allowEmpty || found)) return found
    }
    for (const key of NESTED_INPUT_KEYS) {
      const found = digString(value[key], keys, allowEmpty)
      if (found) return found
    }
  }
  return ""
}

const digTargetPath = (value) => digString(value, ["file_path", "path", "filePath"])
const digCommand = (value) => digString(value, ["command", "cmd", "script"], true)
const digWorkingDirectory = (value) =>
  digString(value, ["cwd", "working_directory", "workingDirectory"])

function existingDirFallback(value) {
  if (typeof value !== "string" || !value.trim()) return null
  try {
    const resolved = fs.realpathSync(path.resolve(value))
    return fs.statSync(resolved).isDirectory() ? resolved : null
  } catch {
    return null
  }
}

function deployedWorkspaceRoot() {
  try {
    const hooksDir = path.resolve(__dirname)
    if (path.basename(hooksDir) === "hooks" && path.basename(path.dirname(hooksDir)) === ".claude") {
      const root = path.dirname(path.dirname(hooksDir))
      if (fs.existsSync(root) && fs.statSync(root).isDirectory()) return fs.realpathSync(root)
    }
  } catch {}
  return null
}

function projectRoot(input = null) {
  const envRoot = existingDirFallback(process.env.CLAUDE_PROJECT_DIR)
  if (envRoot) return envRoot
  const inputCwd = input ? existingDirFallback(digWorkingDirectory(input)) : null
  const cwd = inputCwd || process.cwd()
  try {
    const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
    if (result.status === 0 && result.stdout.trim()) {
      const gitRoot = existingDirFallback(result.stdout.trim())
      if (gitRoot) return gitRoot
    }
  } catch {}
  const deployed = deployedWorkspaceRoot()
  if (deployed) return deployed
  return existingDirFallback(cwd) || path.resolve(cwd)
}

function isPathInside(root, candidate, pathApi = path) {
  const relation = pathApi.relative(root, candidate)
  return relation === "" || (
    !pathApi.isAbsolute(relation)
    && relation !== ".."
    && !relation.startsWith(`..${pathApi.sep}`)
  )
}

function targetBase(root, obj) {
  const requested = existingDirFallback(digWorkingDirectory(obj))
  if (requested && isPathInside(root, requested)) return requested
  return root
}

function gitText(root, args) {
  try {
    const result = spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
    if (result.status === 0 && result.stdout) return result.stdout.replace(/\r?\n$/, "")
  } catch {}
  return ""
}

function gitNullCount(root, args) {
  try {
    const result = spawnSync("git", ["-C", root, "-c", "core.quotepath=false", ...args], {
      encoding: "buffer",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
    if (result.status === 0 && result.stdout) {
      return result.stdout.toString("utf8").split("\0").filter(Boolean).length
    }
  } catch {}
  return 0
}

function compareSemver(a, b) {
  const pa = String(a).split(".").map((n) => Number.parseInt(n, 10) || 0)
  const pb = String(b).split(".").map((n) => Number.parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

function checkVersionUpdate(root) {
  if (process.env.STORY_NO_UPDATE_CHECK) return ""
  const home = process.env.HOME || process.env.USERPROFILE || os.homedir() || ""
  const candidates = [
    path.join(root, ".claude", "skills", "story", "VERSION"),
    home ? path.join(home, ".claude", "skills", "story", "VERSION") : "",
  ].filter(Boolean)
  const vfile = candidates.find((candidate) => fs.existsSync(candidate))
  if (!vfile) return ""
  let cur = ""
  try {
    cur = fs.readFileSync(vfile, "utf8").replace(/[^0-9.]/g, "")
  } catch {
    return ""
  }
  if (!cur) return ""

  const cacheBase = home || root
  const cacheFile = path.join(cacheBase, ".claude", ".story-update-cache")
  const now = Math.floor(Date.now() / 1000)
  let last = 0
  let latest = ""
  try {
    if (fs.existsSync(cacheFile)) {
      const lines = fs.readFileSync(cacheFile, "utf8").split(/\r?\n/)
      const parsedLast = Number.parseInt(lines[0] || "0", 10)
      if (Number.isFinite(parsedLast)) last = parsedLast
      latest = (lines[1] || "").trim()
    }
  } catch {}

  if (now - last < 86400) return ""

  latest = ""
  let latestRepo = "vi-story-creator"
  try {
    const res = spawnSync(
      "curl",
      ["-fsSL", "--max-time", "5", "https://api.github.com/repos/rl1809/vi-story-creator/releases/latest"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true }
    )
    if (res.status === 0 && res.stdout) {
      const tagMatch = res.stdout.match(/"tag_name"\s*:\s*"([^"]+)"/)
      const verMatch = tagMatch && tagMatch[1].match(/[0-9][0-9.]*/)
      if (verMatch) latest = verMatch[0]
      const urlMatch = res.stdout.match(/"html_url"\s*:\s*"https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/releases\//)
      if (urlMatch) latestRepo = urlMatch[1]
    }
  } catch {}

  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true })
    fs.writeFileSync(cacheFile, `${now}\n${latest}\n`, "utf8")
  } catch {}

  if (latest && latest !== cur && compareSemver(latest, cur) > 0) {
    return `[INFO] Bộ công cụ viết truyện đã có phiên bản mới v${latest} (hiện tại v${cur}). Cập nhật: npx skills add ${latestRepo} -y -g rồi chạy lại /story-setup; hoặc nói với /story "kiểm tra cập nhật". Tắt nhắc nhở: export STORY_NO_UPDATE_CHECK=1\n`
  }
  return ""
}

function countFileLines(file) {
  try {
    const text = fs.readFileSync(file, "utf8")
    if (!text) return 0
    return text.endsWith("\n") ? text.split("\n").length - 1 : text.split("\n").length
  } catch {
    return 0
  }
}

function hasTopLevelMarkdown(dirPath) {
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true }).some((entry) => entry.isFile() && entry.name.endsWith(".md"))
  } catch {
    return false
  }
}

function handleSessionStart(core) {
  const raw = readRawInput()
  let obj = {}
  try {
    if (raw.trim()) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed
    }
  } catch {}

  const root = projectRoot(obj)
  const source = typeof obj.source === "string" ? obj.source : ""
  let output = ""

  const pendingRestart = path.join(root, ".claude", ".agents-pending-restart")
  if (fs.existsSync(pendingRestart) && source !== "compact" && source !== "clear") {
    output += "[INFO] story-setup vừa triển khai/cập nhật agents, phiên này đã nạp lại — các custom agent như story-architect, narrative-writer hiện đã sẵn sàng.\n"
    output += "  Nếu skill viết vẫn báo lỗi spawn / chuyển sang solo, hãy mở một phiên Claude Code mới.\n\n"
    try { fs.unlinkSync(pendingRestart) } catch {}
  }

  const sentinel = core.readSentinel(root)
  if (sentinel !== null) {
    const missingHooks = REQUIRED_HOOK_FILES.filter((file) => !fs.existsSync(path.join(root, ".claude", "hooks", file)))
    if (missingHooks.length) {
      output += `[WARN] Có .story-deployed nhưng thiếu hook: ${missingHooks.join(" ")} \n`
      output += "  Cách khắc phục: chạy lại /story-setup để khôi phục các hook bị thiếu.\n\n"
    }

    const versionNotice = core.agentsVersionNotice(root, { sentinel, setupCommand: "/story-setup" })
    if (versionNotice) {
      output += `${versionNotice}\n\n`
    }

    for (const field of ["setup_skill_version", "target_cli", "resolver_strategy", "references_dir"]) {
      if (!sentinel[field]) {
        output += `[WARN] .story-deployed thiếu trường ${field}. Hãy chạy lại /story-setup để làm mới thông tin triển khai.\n\n`
      }
    }

    const refsRaw = sentinel.references_dir || ""
    if (refsRaw) {
      const missingRefs = []
      for (const entry of refsRaw.split(",").map((item) => item.trim()).filter(Boolean)) {
        const resolved = path.isAbsolute(entry) ? entry : path.resolve(root, entry)
        if (!hasTopLevelMarkdown(resolved)) missingRefs.push(entry)
      }
      if (missingRefs.length) {
        output += `[WARN] Gói tài liệu tham khảo của story-setup bị thiếu hoặc rỗng: ${missingRefs.join(", ")}. Hãy chạy lại /story-setup; nếu vẫn báo lỗi, gói skill có thể cài chưa đủ — hãy cài lại vi-story-creator theo cách cài ban đầu rồi triển khai lại.\n\n`
      }
    }
  } else {
    output += "[WARN] Môi trường viết truyện chưa được triển khai. Chạy /story-setup để khởi tạo.\n\n"
  }

  const branch = gitText(root, ["branch", "--show-current"])
  if (branch) {
    output += "=== Tiến độ viết truyện ===\n"
    output += `Nhánh: ${branch}\n`
    const recent = gitText(root, ["log", "--oneline", "-5"])
    if (recent) output += `${recent}\n`
    output += "\n"
  }

  const book = core.discoverActiveBook(root)
  if (book) {
    const contextFile = path.join(book, "theo-doi", "ngu-canh.md")
    if (fs.existsSync(contextFile)) {
      let snapshot = ""
      try {
        snapshot = fs.readFileSync(contextFile, "utf8").split(/\r?\n/).slice(0, 18).join("\n")
      } catch {}
      output += `--- Vị trí hiện tại ---\n${snapshot}\n---\n\n`
    }
  }

  const incomplete = core.discoverIncompleteAnalyses(root)
  if (incomplete.length > 0) {
    output += `[INFO] Trong kho-phan-tich/ có ${incomplete.length} bản phân tích chưa hoàn tất. Chạy /story-long-analyze hoặc /story-short-analyze.\n`
  }

  output += checkVersionUpdate(root)

  if (output) process.stdout.write(output)
}

function handleDetectStoryGaps(core) {
  const root = projectRoot()
  const out = core.detectStoryGaps(root)
  if (out) process.stdout.write(out)
}

function formatLocalTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0")
  const offsetMin = -date.getTimezoneOffset()
  const sign = offsetMin >= 0 ? "+" : "-"
  const abs = Math.abs(offsetMin)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`
}

function handleSessionEnd(core) {
  if (process.env.STORY_SESSION_LOG !== "1") return
  const root = projectRoot()
  const book = core.discoverActiveBook(root)
  if (!book) return
  const trackingDir = path.join(book, "theo-doi")
  try {
    if (fs.existsSync(trackingDir) && fs.statSync(trackingDir).isDirectory()) {
      fs.appendFileSync(path.join(trackingDir, "session-log.txt"), `[${formatLocalTimestamp(new Date())}] session ended\n`, "utf8")
    }
  } catch {}
}

function handlePreCompact(core) {
  const root = projectRoot()
  const lines = ["=== Pre-Compact Summary ==="]
  const book = core.discoverActiveBook(root)
  const ctx = book ? path.join(book, "theo-doi", "ngu-canh.md") : ""
  if (book && fs.existsSync(ctx)) {
    lines.push(`Ngữ cảnh viết: ${core.safeRelative(root, ctx)} (${countFileLines(ctx)} dòng)`)
  } else {
    lines.push("Trạng thái hoạt động: chưa tìm thấy")
  }
  const changed = gitNullCount(root, ["diff", "--name-only", "-z"])
  const staged = gitNullCount(root, ["diff", "--name-only", "--cached", "-z"])
  lines.push(`Git: ${changed} unstaged, ${staged} staged`)
  lines.push("=== Pre-Compact Complete ===")
  process.stdout.write(lines.join("\n") + "\n")
}

function handlePostCompact(core) {
  const root = projectRoot()
  const book = core.discoverActiveBook(root)
  const ctx = book ? path.join(book, "theo-doi", "ngu-canh.md") : ""
  if (book && fs.existsSync(ctx)) {
    process.stdout.write(`Ngữ cảnh đã được compact. Hãy đọc ${core.safeRelative(root, ctx)} (${countFileLines(ctx)} dòng) để khôi phục ngữ cảnh viết.\n`)
  } else {
    process.stdout.write("Ngữ cảnh đã được compact. Hãy kiểm tra theo-doi/ngu-canh.md để khôi phục ngữ cảnh.\n")
  }
}

function handlePreToolProseGuard(core) {
  const raw = readRawInput()
  if (!raw || !raw.trim()) return
  let obj
  try {
    obj = JSON.parse(raw)
  } catch (error) {
    const detail = error && error.message ? error.message : String(error)
    process.stderr.write(`⚠ Bộ bảo vệ ghi bản thảo qua Bash không phân tích được đầu vào, tạm cho qua (fail-open); hãy dùng Write/Edit hoặc sửa hook: ${detail}\n`)
    return
  }

  const root = projectRoot(obj)
  const base = targetBase(root, obj)
  const directTarget = digTargetPath(obj)
  if (directTarget) {
    const abs = core.resolveTarget(root, directTarget, base)
    const reason = core.proseBlockReason(root, abs)
    if (reason) {
      process.stderr.write(`${reason}\n`)
      process.exit(2)
    }
    const advisory = core.formatPreWriteAdvisory(core.prosePreWriteWarnings(root, abs))
    if (advisory) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          additionalContext: advisory,
        },
      }) + "\n")
    }
    return
  }

  const shellCommand = digCommand(obj)
  if (!shellCommand) return
  const seen = new Set()
  const warnings = []
  for (const target of core.extractProseTargets(shellCommand)) {
    const abs = core.resolveTarget(root, target, base)
    if (seen.has(abs)) continue
    seen.add(abs)
    const reason = core.proseBlockReason(root, abs)
    if (reason) {
      process.stderr.write(`${reason} (Đã nhận diện đích ghi bản thảo từ lệnh Bash.)\n`)
      process.exit(2)
    }
    warnings.push(...core.prosePreWriteWarnings(root, abs))
  }
  const advisory = core.formatPreWriteAdvisory(warnings)
  if (advisory) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        additionalContext: advisory,
      },
    }) + "\n")
  }
}

function handlePreToolCommitAdvisory(core) {
  let command = process.env.STORY_COMMIT_COMMAND || ""
  let obj = {}
  if (!command) {
    const raw = readRawInput()
    if (!raw || !raw.trim()) return
    try {
      obj = JSON.parse(raw)
    } catch {
      return
    }
    command = digCommand(obj)
  }
  if (!command || !core.isGitCommitCommand(command)) return
  const root = projectRoot(obj)
  const warnings = core.stagedMarkdownWarnings(root)
  if (warnings) process.stdout.write(`${warnings}\n`)
}

function handlePostToolProseCheck(core) {
  const raw = readRawInput()
  if (!raw || !raw.trim()) return
  let obj
  try {
    obj = JSON.parse(raw)
  } catch {
    return
  }
  const target = digTargetPath(obj)
  if (!target) return
  const root = projectRoot(obj)
  const base = targetBase(root, obj)
  const abs = core.resolveTarget(root, target, base)
  const out = core.proseAfterWrite(root, abs)
  if (out) process.stdout.write(`${out}\n`)
}

function canonicalPath(value) {
  let cur = path.resolve(value)
  const tail = []
  while (true) {
    try {
      const real = fs.realpathSync(cur)
      return tail.length ? path.join(real, ...tail.reverse()) : real
    } catch {
      const parent = path.dirname(cur)
      if (parent === cur) return path.resolve(value)
      tail.push(path.basename(cur))
      cur = parent
    }
  }
}

function handleAnalysisInputGuard() {
  // Bộ bảo vệ nội tuyến PreToolUse(Write) cho chapter-extractor: chỉ cho phép ghi kết quả lô vào
  // {thu-muc-phan-tich}/_analysis_cache/dau-vao-{RAW|REUSE}-{chuong-dau}-{chuong-cuoi}.md.
  // Thư mục phân tích được nhận diện qua sự tồn tại của chapter_index.csv hoặc _progress.md,
  // và phải nằm trong thư mục gốc dự án. exit 2 để chặn và trả lý do cho subagent;
  // nếu không đọc được đầu vào thì cho qua (script nộp lô vẫn sẽ kiểm tra đầy đủ nội dung file).
  const raw = readRawInput()
  let obj
  try {
    obj = JSON.parse(raw)
  } catch {
    process.exit(0)
  }
  const target = digTargetPath(obj)
  if (!target) process.exit(0)
  const root = canonicalPath(process.env.CLAUDE_PROJECT_DIR || digString(obj, ["cwd"]) || process.cwd())
  const absolute = canonicalPath(path.resolve(root, target))
  const reasons = []
  const match = /^dau-vao-(RAW|REUSE)-(\d+)-(\d+)\.md$/.exec(path.basename(absolute))
  if (!match) reasons.push("Tên file phải là dau-vao-{RAW|REUSE}-{chuong-dau}-{chuong-cuoi}.md")
  else if (Number(match[2]) < 1 || Number(match[3]) < Number(match[2])) reasons.push("Phạm vi số chương của lô không hợp lệ")
  const cacheDir = path.dirname(absolute)
  const bookDir = path.dirname(cacheDir)
  if (path.basename(cacheDir) !== "_analysis_cache") reasons.push("Chỉ được ghi trong thư mục _analysis_cache/ của thư mục phân tích")
  else if (!["chapter_index.csv", "_progress.md"].some((name) => fs.existsSync(path.join(bookDir, name)))) {
    reasons.push("Thư mục cha không phải thư mục phân tích (thiếu cả chapter_index.csv lẫn _progress.md)")
  }
  if (!isPathInside(root, absolute)) reasons.push("Đường dẫn nằm ngoài thư mục dự án")
  if (reasons.length) {
    process.stderr.write(
      `⛔ Chặn thao tác ghi của chapter-extractor: ${target}\n${reasons.join("; ")}.\n` +
        "Chỉ được phép ghi vào {thu-muc-phan-tich}/_analysis_cache/dau-vao-{MA-LO}.md (ví dụ mã lô: RAW-4-6), không ghi file khác."
    )
    process.exit(2)
  }
}

function main() {
  const command = process.argv[2] || ""
  if (command === "analysis-input-guard") {
    handleAnalysisInputGuard()
    return
  }

  let core
  try {
    core = require("./story_hook_core.js")
  } catch (error) {
    const detail = error && error.message ? error.message : String(error)
    if (command === "pre-tool-prose-guard") {
      process.stderr.write(`⚠ Bộ bảo vệ ghi bản thảo qua Bash không nạp được core, tạm cho qua (fail-open); hãy dùng Write/Edit hoặc sửa hook: ${detail}\n`)
      return
    }
    if (command === "session-start") {
      process.stdout.write(`[WARN] Nạp story_hook_core.js thất bại: ${detail}. Hãy chạy lại /story-setup để khôi phục.\n`)
      return
    }
    process.stderr.write(`[vi-story-creator claude hook] Không nạp được story_hook_core.js: ${detail}\n`)
    return
  }

  try {
    if (command === "session-start") handleSessionStart(core)
    else if (command === "detect-story-gaps") handleDetectStoryGaps(core)
    else if (command === "session-end") handleSessionEnd(core)
    else if (command === "pre-compact") handlePreCompact(core)
    else if (command === "post-compact") handlePostCompact(core)
    else if (command === "pre-tool-prose-guard") handlePreToolProseGuard(core)
    else if (command === "pre-tool-commit-advisory") handlePreToolCommitAdvisory(core)
    else if (command === "post-tool-prose-check") handlePostToolProseCheck(core)
    else {
      process.stderr.write(`Sự kiện hook Claude của vi-story-creator không hợp lệ: ${command}\n`)
      process.exit(2)
    }
  } catch (error) {
    const detail = error && error.message ? error.message : String(error)
    if (command === "pre-tool-prose-guard") {
      process.stderr.write(`⚠ Bộ bảo vệ ghi bản thảo qua Bash gặp lỗi, tạm cho qua (fail-open); hãy dùng Write/Edit hoặc sửa hook: ${detail}\n`)
      return
    }
    process.stderr.write(`[vi-story-creator claude hook] ${detail}\n`)
  }
}

if (require.main === module) main()

function loadCoreOrNull() {
  try {
    return require("./story_hook_core.js")
  } catch {
    return null
  }
}

module.exports = {
  get CURRENT_AGENTS_VERSION() {
    const core = loadCoreOrNull()
    return core ? core.CURRENT_AGENTS_VERSION : undefined
  },
  REQUIRED_HOOK_FILES,
  projectRoot,
  checkVersionUpdate,
  readSentinel(root) {
    const core = loadCoreOrNull()
    return core ? core.readSentinel(root) : null
  },
  isPathInside,
}

#!/usr/bin/env node
"use strict"

// Sinh các OpenCode 2.x agents (dùng danh sách quy tắc `permissions:`), slash commands
// và AGENTS.md.tmpl từ template chuẩn của Claude khi triển khai. Không có phụ thuộc
// bên thứ ba; chạy được độc lập bên trong bản cài story-setup.

import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { SAFE_NAME_RE, isMainModule, parseCapabilityList, publishFiles } from "./agent-gen-utils.mjs"

export { publishFiles }

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_AGENTS_SOURCE = path.resolve(SCRIPT_DIR, "../references/templates/agents")
const DEFAULT_CLAUDE_TMPL = path.resolve(SCRIPT_DIR, "../references/templates/CLAUDE.md.tmpl")
const DEFAULT_OPENCODE_AGENTS_TMPL = path.resolve(SCRIPT_DIR, "../references/opencode/AGENTS.md.tmpl")

// Mẫu mô tả bước chạy shell trong thân agent (hỗ trợ cả tiếng Việt lẫn tiếng Trung gốc).
const BODY_COMMAND_RE = /(?:thực thi|chạy) `([^`]+)`/gi
const BODY_DELEGATION_RE = /(bên gọi|luồng cha|phiên chính|người dùng|tác giả)/i
const WRITE_GUARD_RE = /story_hook_cli\.js\s+([a-z][a-z0-9-]*-guard)\b/
const WRITE_HOOK_MATCHER_RE = /^\s*-?\s*matcher:\s*["']?([^"'\n]*)/gm

const TOOL_PERMISSIONS = [
  ["read", new Set(["Read"])],
  ["glob", new Set(["Glob"])],
  ["grep", new Set(["Grep"])],
  ["edit", new Set(["Write", "Edit"])],
  ["shell", new Set(["Bash"])],
]
const SUPPORTED_TOOLS = new Set(["Read", "Glob", "Grep", "Write", "Edit", "Bash"])

const WRITE_GUARD_EDIT_RESOURCES = {
  "analysis-input-guard": [
    "_analysis_cache/dau-vao-RAW-*.md",
    "*/_analysis_cache/dau-vao-RAW-*.md",
    "_analysis_cache/dau-vao-REUSE-*.md",
    "*/_analysis_cache/dau-vao-REUSE-*.md",
  ],
}

export const COMMANDS = [
  ["browser-cdp", "Điều khiển trình duyệt qua giao thức CDP, tái sử dụng phiên đăng nhập Chrome sẵn có để tự động hóa thao tác.", "Hãy dùng skill browser-cdp để giúp tôi thực hiện tự động hóa trình duyệt qua giao thức CDP (thu thập dữ liệu hoặc điều khiển trang)."],
  ["story-cover", "Thiết kế và tạo ảnh bìa truyện mạng chuyên nghiệp dựa trên tên sách và thể loại.", "Hãy dùng skill story-cover để giúp tôi phân tích và tạo ảnh bìa cho truyện."],
  ["story-deslop", "Khử mùi AI trong truyện mạng. Quét và viết lại các mẫu câu rập khuôn kiểu AI để văn phong tự nhiên hơn.", "Hãy dùng skill story-deslop để giúp tôi kiểm tra và khử mùi AI trong văn bản."],
  ["story-import", "Nhập ngược bản thảo tiểu thuyết có sẵn thành cấu trúc dự án chuẩn.", "Hãy dùng skill story-import để giúp tôi nhập tiểu thuyết đã có vào cấu trúc dự án viết truyện chuẩn."],
  ["story-long-analyze", "Phân tích chuyên sâu tiểu thuyết dài kỳ: 3 chương đầu, nhân vật, điểm đã và nhịp độ.", "Hãy dùng skill story-long-analyze để giúp tôi phân tích tiểu thuyết dài kỳ."],
  ["story-long-scan", "Quét bảng xếp hạng truyện dài từ nhiều nền tảng để rút ra xu hướng thị trường.", "Hãy dùng skill story-long-scan để giúp tôi quét và phân tích bảng xếp hạng truyện dài."],
  ["story-long-write", "Hỗ trợ viết tiểu thuyết dài kỳ từ dàn ý đến bản thảo từng chương.", "Hãy dùng skill story-long-write để giúp tôi viết tiểu thuyết dài kỳ."],
  ["story-publish", "Chuẩn bị hồ sơ đăng truyện lên nền tảng, đối chiếu nguồn dữ liệu, điều kiện áp dụng và các trường cần xác nhận.", "Hãy dùng skill story-publish để chuẩn bị hồ sơ sách đăng lên nền tảng và rà soát thông tin hiện hành."],
  ["story-review", "Rà soát phản biện đa góc độ bằng nhiều Agent cho tác phẩm.", "Hãy dùng skill story-review để giúp tôi thẩm định đa góc độ tác phẩm."],
  ["story-setup", "Triển khai và kiểm tra môi trường viết truyện (hooks, rules, agents, chỉ dẫn dự án); truyền `check` để chỉ kiểm tra không sửa đổi.", "Hãy dùng skill story-setup để xử lý hạ tầng bộ công cụ viết truyện: không tham số thì triển khai, tham số `check` thì chỉ kiểm tra và báo cáo."],
  ["story-short-analyze", "Phân tích truyện ngắn: hạt nhân câu chuyện, cấu trúc, tuyến cảm xúc và thiết kế cú twist.", "Hãy dùng skill story-short-analyze để giúp tôi phân tích truyện ngắn."],
  ["story-short-scan", "Quét bảng xếp hạng truyện ngắn và xu hướng cảm xúc nổi bật.", "Hãy dùng skill story-short-scan để giúp tôi quét và phân tích bảng xếp hạng truyện ngắn."],
  ["story-short-write", "Hỗ trợ viết truyện ngắn từ ý tưởng đến bản thảo hoàn chỉnh.", "Hãy dùng skill story-short-write để giúp tôi viết truyện ngắn."],
  ["story", "Cổng điều phối bộ công cụ viết truyện. Tự động định tuyến theo ý định của bạn.", "Hãy dùng skill story để tự động điều phối tới công cụ viết truyện phù hợp với nhu cầu của tôi."],
]

const USAGE =
  "Cách dùng: node generate-opencode-assets.mjs [--source DIR] [--opencode-dir DIR] [--agents-dest DIR] [--commands-dest DIR] [--agents-md-source FILE] [--agents-md-dest FILE] [--check-agents-md] [-h|--help]\n"

export function bodyBashCommands(body) {
  const commands = []
  for (const line of body.split(/\r?\n/)) {
    if (BODY_DELEGATION_RE.test(line)) continue
    BODY_COMMAND_RE.lastIndex = 0
    let match
    while ((match = BODY_COMMAND_RE.exec(line)) !== null) {
      const command = match[1].trim()
      if (command && !commands.includes(command)) commands.push(command)
    }
  }
  return commands
}

export function parseFrontmatter(content) {
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")
  if (!normalized.startsWith("---\n")) return [{}, content]
  const end = normalized.indexOf("\n---\n", 3)
  if (end < 0) return [{}, content]
  const fmText = normalized.slice(3, end).trim()
  const body = normalized.slice(end + 4)
  const fm = {}
  const lines = fmText.split("\n")
  let i = 0
  while (i < lines.length) {
    const stripped = lines[i].trim()
    if (!stripped || stripped.startsWith("#")) {
      i += 1
      continue
    }
    const colon = stripped.indexOf(":")
    if (colon >= 0) {
      const key = stripped.slice(0, colon).trim()
      const val = stripped.slice(colon + 1).trim()
      if (val === "|") {
        const continuation = []
        i += 1
        while (i < lines.length) {
          const contLine = lines[i]
          if ((contLine.startsWith(" ") || contLine.startsWith("\t")) && contLine.trim()) {
            continuation.push(contLine.trim())
            i += 1
          } else if (!contLine.trim()) {
            continuation.push("")
            i += 1
          } else {
            break
          }
        }
        fm[key] = continuation.join("\n").trim()
        continue
      }
      fm[key] = val
    }
    i += 1
  }
  return [fm, body]
}

export function frontmatterWriteGuard(content) {
  const normalized = content.replace(/\r\n/g, "\n")
  const end = normalized.indexOf("\n---\n", 3)
  const frontmatter = normalized.startsWith("---\n") && end > 0 ? normalized.slice(0, end) : ""
  const guardMatch = WRITE_GUARD_RE.exec(frontmatter)
  if (guardMatch) return guardMatch[1]
  const matchers = []
  WRITE_HOOK_MATCHER_RE.lastIndex = 0
  let m
  while ((m = WRITE_HOOK_MATCHER_RE.exec(frontmatter)) !== null) {
    matchers.push(m[1])
  }
  const writeTools = new Set(["Write", "Edit", "MultiEdit", "*", ".*", ""])
  const writeHooked =
    frontmatter.includes("PreToolUse") &&
    (matchers.length === 0 ||
      matchers.some((matcher) => matcher.split("|").some((tool) => writeTools.has(tool.trim()))))
  if (writeHooked) {
    throw new Error(
      "frontmatter có gắn hook PreToolUse cho Write/Edit nhưng không nhận diện được tên guard trong story_hook_cli.js; " +
        "hãy cập nhật WRITE_GUARD_RE và WRITE_GUARD_EDIT_RESOURCES, không được tự mở quyền edit"
    )
  }
  return null
}

function parseList(val, field) {
  return parseCapabilityList(val, field, SUPPORTED_TOOLS, "OpenCode")
}

export function convertClaudeToOpencode(fm, body, writeGuard = null) {
  if (typeof body !== "string") {
    throw new TypeError("convertClaudeToOpencode cần chuỗi nội dung thân agent")
  }
  const result = {}
  const name = fm.name || ""
  if ("description" in fm) result.description = fm.description
  result.mode = "subagent"

  const tools = "tools" in fm ? parseList(fm.tools, "tools") : []
  const disallowed = "disallowedTools" in fm ? parseList(fm.disallowedTools, "disallowedTools") : []
  const deniedTools = new Set(disallowed)
  const explicitTools = "tools" in fm
  const baseTools = explicitTools ? new Set(tools) : new Set(SUPPORTED_TOOLS)
  const effectiveTools = new Set([...baseTools].filter((t) => !deniedTools.has(t)))

  // Giữ nguyên thứ tự quy tắc (OpenCode áp dụng quy tắc khớp cuối cùng).
  const perm = new Map()
  if (explicitTools) perm.set("*", { action: "*", resource: "*", effect: "deny" })
  for (const [action, sourceTools] of TOOL_PERMISSIONS) {
    if (explicitTools) {
      const allowed = [...sourceTools].some((t) => effectiveTools.has(t))
      perm.set(action, { action, resource: "*", effect: allowed ? "allow" : "deny" })
    } else if ([...sourceTools].every((t) => deniedTools.has(t))) {
      perm.set(action, { action, resource: "*", effect: "deny" })
    }
  }

  const mentionedBash = bodyBashCommands(body)
  if (!effectiveTools.has("Bash") && mentionedBash.length > 0) {
    throw new Error(
      `${name || "<unnamed>"}: agent chưa được cấp quyền Bash nhưng nội dung yêu cầu chạy ` +
        mentionedBash.map((c) => `\`${c}\``).join(", ") +
        "; hãy viết lại nội dung để dùng workspace và Read/Glob/Grep, không mở ngoại lệ shell."
    )
  }

  if (writeGuard && perm.get("edit")?.effect === "allow") {
    const resources = WRITE_GUARD_EDIT_RESOURCES[writeGuard]
    if (!resources) {
      throw new Error(`${name || "<unnamed>"}: guard ghi ${writeGuard} chưa đăng ký quy tắc đường dẫn edit cho OpenCode`)
    }
    perm.set("edit", { action: "edit", resource: "*", effect: "deny" })
    for (const resource of resources) {
      perm.set(`edit::${resource}`, { action: "edit", resource, effect: "allow" })
    }
  }

  if (perm.size > 0) result.permissions = [...perm.values()]

  if ("maxTurns" in fm) {
    const parsed = Number.parseInt(fm.maxTurns, 10)
    if (Number.isFinite(parsed) && String(parsed) === String(fm.maxTurns).trim()) {
      result.steps = parsed
    }
  }
  return result
}

export function formatFrontmatter(fm) {
  const lines = ["---"]
  for (const [key, value] of Object.entries(fm)) {
    if (key === "permissions") {
      lines.push("permissions:")
      const entries = Array.isArray(value)
        ? value
        : Object.entries(value).map(([action, effect]) => ({ action, resource: "*", effect }))
      for (const { action, resource, effect } of entries) {
        const actionText = action === "*" ? '"*"' : action
        lines.push(`  - action: ${actionText}`)
        lines.push(`    resource: "${resource}"`)
        lines.push(`    effect: ${effect}`)
      }
    } else if (key === "description" && typeof value === "string" && value.includes("\n")) {
      lines.push("description: |")
      for (const descLine of value.split("\n")) {
        lines.push(`  ${descLine}`)
      }
    } else {
      lines.push(`${key}: ${value}`)
    }
  }
  lines.push("---")
  return `${lines.join("\n")}\n`
}

export function replaceClaudePaths(body) {
  const replacements = [
    [".claude/skills/", ".opencode/skills/"],
    [".claude/agents/", ".opencode/agents/"],
    [".claude/hooks/", ".opencode/hooks/"],
    ["~/.claude/", "~/.config/opencode/"],
    ["$HOME/.claude/", "$HOME/.config/opencode/"],
    ["CLAUDE.md", "AGENTS.md"],
  ]
  let out = body
  for (const [oldStr, newStr] of replacements) {
    if (out.includes(oldStr)) out = out.replaceAll(oldStr, newStr)
  }
  return out.replace(/`Agent\(subagent_type:\s*"([A-Za-z0-9_-]+)"\)`/g, "subagent OpenCode `$1`")
}

export function fixPathRulesSection(body) {
  const sectionCandidates = ["## Quy tắc đường dẫn file tham khảo"]
  const sectionStart = sectionCandidates.map((s) => body.indexOf(s)).find((i) => i >= 0) ?? -1
  if (sectionStart < 0) return body
  const rootCandidates = ["**Xác định thư mục gốc dự án:**"]
  const rootAnchor = rootCandidates.map((s) => body.indexOf(s, sectionStart)).find((i) => i >= 0) ?? -1
  if (rootAnchor < 0) return body
  const readCandidates = ["Khi đọc file tham khảo"]
  const readStart = readCandidates.map((s) => body.indexOf(s, rootAnchor)).find((i) => i >= 0) ?? -1
  if (readStart < 0) return body

  // Tìm điểm kết thúc mục mà không dùng regex dễ backtracking.
  const forbidCandidates = ["Cấm chỉ đọc"]
  const forbidIdx = forbidCandidates.map((s) => body.indexOf(s, readStart)).find((i) => i >= 0) ?? -1
  let nextHeadingIdx = body.indexOf("\n## ", readStart)
  if (nextHeadingIdx >= 0 && body[nextHeadingIdx - 1] === "\r") nextHeadingIdx -= 1

  let endIdx = -1
  if (forbidIdx >= 0 && (nextHeadingIdx < 0 || forbidIdx < nextHeadingIdx)) {
    endIdx = forbidIdx
    while (endIdx > readStart && /\s/.test(body[endIdx - 1])) endIdx -= 1
  } else if (nextHeadingIdx >= 0) {
    endIdx = nextHeadingIdx
  }
  if (endIdx < 0) return body

  const replacement =
    "Khi đọc file tham khảo, hãy dùng Read trực tiếp đường dẫn chuẩn của bản triển khai OpenCode hiện tại, không tìm kiếm trước bằng Glob/Grep:\n" +
    "1. `{thu-muc-goc}/skills/story-setup/references/agent-references/{ten-file}`\n" +
    "\n" +
    "Nếu file không tồn tại, báo rõ thiếu file để phiên chính nhắc chạy lại `/story-setup`; không dò tìm thư mục của CLI khác."
  return body.slice(0, readStart) + replacement + body.slice(endIdx)
}

export function renderAgents(srcDir = DEFAULT_AGENTS_SOURCE) {
  if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) {
    throw new Error(`Thư mục nguồn không tồn tại: ${srcDir}`)
  }
  const sources = fs.readdirSync(srcDir).filter((n) => n.endsWith(".md")).sort()
  if (sources.length === 0) {
    throw new Error(`Không tìm thấy file markdown agent nào trong ${srcDir}`)
  }
  const rendered = {}
  for (const filename of sources) {
    const filePath = path.join(srcDir, filename)
    const stem = path.basename(filename, ".md")
    const content = fs.readFileSync(filePath, "utf8")
    const [fm, body] = parseFrontmatter(content)
    const name = String(fm.name || "").trim()
    const description = String(fm.description || "").trim()
    if (!name) throw new Error(`${filePath}: thiếu tên agent`)
    if (name !== stem || !SAFE_NAME_RE.test(name)) {
      throw new Error(`${filePath}: tên agent ${JSON.stringify(name)} phải khớp với tên file ${JSON.stringify(stem)}`)
    }
    if (!description) throw new Error(`${filePath}: thiếu mô tả agent`)
    const newFm = convertClaudeToOpencode(fm, body, frontmatterWriteGuard(content))
    let newBody = replaceClaudePaths(body)
    newBody = fixPathRulesSection(newBody)
    const output = `${(formatFrontmatter(newFm) + newBody).replace(/\n+$/, "")}\n`
    if (filename in rendered) throw new Error(`Trùng tên file agent được sinh ra: ${filename}`)
    rendered[filename] = output
  }
  return rendered
}

export function renderCommands() {
  const rendered = {}
  for (const [name, description, prompt] of COMMANDS) {
    rendered[`${name}.md`] =
      `---\ndescription: ${description}\n---\n\n${prompt}\n\nTham số người dùng: $ARGUMENTS\n`
  }
  return rendered
}

export function renderAgentsMd(srcPath = DEFAULT_CLAUDE_TMPL) {
  if (!fs.existsSync(srcPath) || !fs.statSync(srcPath).isFile()) {
    throw new Error(`Không tìm thấy template nguồn: ${srcPath}`)
  }
  const content = fs.readFileSync(srcPath, "utf8")
  let out = replaceClaudePaths(content)
  out = out.replaceAll("bộ nhớ tích hợp của công cụ lập trình (như auto memory)", "bộ nhớ tích hợp của công cụ lập trình")
  out = out.replaceAll("triển khai một chạm hooks/rules/agents", "triển khai một chạm plugins/agents/commands")
  return `${out.replace(/\n+$/, "")}\n`
}

function parseArgs(argv) {
  const result = {
    source: DEFAULT_AGENTS_SOURCE,
    opencodeDir: null,
    agentsDest: null,
    commandsDest: null,
    agentsMdSource: DEFAULT_CLAUDE_TMPL,
    agentsMdDest: null,
    checkAgentsMd: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === "-h" || token === "--help") {
      process.stdout.write(USAGE)
      process.exit(0)
    } else if (token === "--check-agents-md") {
      result.checkAgentsMd = true
    } else if (
      token === "--source" ||
      token === "--opencode-dir" ||
      token === "--agents-dest" ||
      token === "--commands-dest" ||
      token === "--agents-md-source" ||
      token === "--agents-md-dest"
    ) {
      const value = argv[++i]
      if (!value) throw new Error(`${token} cần một đường dẫn`)
      const map = {
        "--source": "source",
        "--opencode-dir": "opencodeDir",
        "--agents-dest": "agentsDest",
        "--commands-dest": "commandsDest",
        "--agents-md-source": "agentsMdSource",
        "--agents-md-dest": "agentsMdDest",
      }
      result[map[token]] = path.resolve(value)
    } else {
      throw new Error(`Tham số không xác định: ${token}`)
    }
  }
  if (result.opencodeDir) {
    if (!result.agentsDest) result.agentsDest = path.join(result.opencodeDir, "agents")
    if (!result.commandsDest) result.commandsDest = path.join(result.opencodeDir, "commands")
  }
  return result
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (!opts.agentsDest && !opts.commandsDest && !opts.agentsMdDest && !opts.checkAgentsMd) {
    throw new Error("Cần chỉ định --opencode-dir, --agents-dest, --commands-dest, --agents-md-dest hoặc --check-agents-md")
  }

  // Kiểm tra và kết xuất mọi đầu ra trước khi chạm vào thư mục đích.
  const renderedAgents = opts.agentsDest ? renderAgents(opts.source) : null
  const renderedCommands = opts.commandsDest ? renderCommands() : null
  const renderedAgentsMd = opts.agentsMdDest || opts.checkAgentsMd ? renderAgentsMd(opts.agentsMdSource) : null

  if (opts.checkAgentsMd) {
    const target = opts.agentsMdDest || DEFAULT_OPENCODE_AGENTS_TMPL
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== renderedAgentsMd) {
      throw new Error(`OpenCode AGENTS.md.tmpl không đồng bộ với ${opts.agentsMdSource}`)
    }
    process.stdout.write(`OK: ${target} đồng bộ với ${opts.agentsMdSource}\n`)
    return
  }

  if (renderedAgents) {
    publishFiles(renderedAgents, opts.agentsDest)
    process.stdout.write(`Đã sinh ${Object.keys(renderedAgents).length} OpenCode agents tại ${opts.agentsDest}\n`)
  }
  if (renderedCommands) {
    publishFiles(renderedCommands, opts.commandsDest)
    process.stdout.write(`Đã sinh ${Object.keys(renderedCommands).length} OpenCode commands tại ${opts.commandsDest}\n`)
  }
  if (renderedAgentsMd && opts.agentsMdDest) {
    fs.mkdirSync(path.dirname(opts.agentsMdDest), { recursive: true })
    fs.writeFileSync(opts.agentsMdDest, renderedAgentsMd, "utf8")
    process.stdout.write(`Đã sinh OpenCode AGENTS.md.tmpl tại ${opts.agentsMdDest}\n`)
  }
}

if (isMainModule(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`generate-opencode-assets: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(2)
  }
}

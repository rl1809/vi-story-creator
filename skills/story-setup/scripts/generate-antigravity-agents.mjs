#!/usr/bin/env node
"use strict"

// Sinh các agent Markdown cho Antigravity 2.0 từ nguồn chuẩn của Claude.
// Cả hai đều dùng phần thân Markdown nhưng khác nhau ở frontmatter, tên công cụ,
// cấp độ model và thư mục gốc của file tham khảo sau triển khai.

import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { parseCapabilityList as parseSharedCapabilityList } from "./agent-gen-utils.mjs"

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SOURCE = path.resolve(SCRIPT_DIR, "../references/templates/agents")
const DEFAULT_DEST = path.resolve(SCRIPT_DIR, "../references/antigravity/agents")

const TOOL_MAP = new Map([
  ["Read", ["view_file"]],
  ["Glob", ["find_by_name"]],
  ["Grep", ["grep_search"]],
  ["Write", ["write_to_file"]],
  ["Edit", ["replace_file_content", "multi_replace_file_content"]],
  ["Bash", ["run_command"]],
])
const CAPABILITY_FIELDS = new Set(["tools", "disallowedTools"])

function fail(message) {
  process.stderr.write(`generate-antigravity-agents: ${message}\n`)
  process.exit(2)
}

const USAGE = "Cách dùng: node generate-antigravity-agents.mjs [--source DIR] [--dest DIR] [-h|--help]\n"

function parseArgs(argv) {
  const result = { source: DEFAULT_SOURCE, dest: DEFAULT_DEST }
  for (let index = 0; index < argv.length; index++) {
    const token = argv[index]
    if (token === "-h" || token === "--help") {
      process.stdout.write(USAGE)
      process.exit(0)
    } else if (token === "--source" || token === "--dest") {
      const value = argv[++index]
      if (!value) fail(`${token} cần một đường dẫn`)
      result[token.slice(2)] = path.resolve(value)
    } else {
      fail(`Tham số không xác định: ${token}`)
    }
  }
  return result
}

function parseFrontmatter(text, source) {
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  if (!normalized.startsWith("---\n")) fail(`${source}: thiếu frontmatter`)
  const end = normalized.indexOf("\n---\n", 4)
  if (end < 0) fail(`${source}: frontmatter chưa được đóng`)
  const raw = normalized.slice(4, end)
  const body = normalized.slice(end + 5).replace(/^\s+/, "")
  const data = {}
  const lines = raw.split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(/^([A-Za-z_][A-Za-z0-9_-]*):(?:\s*(.*))?$/)
    if (!match) continue
    const [, key, rawValue = ""] = match
    if (rawValue.trim() === "|") {
      const block = []
      while (index + 1 < lines.length && /^(?:\s|$)/.test(lines[index + 1])) {
        const line = lines[++index]
        block.push(line.startsWith("  ") ? line.slice(2) : line.trimStart())
      }
      data[key] = block.join("\n").trim()
    } else {
      const value = rawValue.trim()
      data[key] = CAPABILITY_FIELDS.has(key)
        ? value
        : value.replace(/^['"]|['"]$/g, "")
    }
  }
  return { data, body }
}

function parseCapabilityList(value, field, source) {
  if (value === undefined) return []
  try {
    return parseSharedCapabilityList(value, field, TOOL_MAP, "Antigravity")
  } catch (error) {
    fail(`${source}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function parseInlineList(value) {
  const match = String(value || "").match(/^\[(.*)\]$/)
  if (!match) return []
  return match[1].split(",").map((item) => item.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean)
}

function replaceAnyRequired(text, candidates, replacement, label) {
  for (const pattern of candidates) {
    const next = typeof pattern === "string"
      ? text.replaceAll(pattern, replacement)
      : text.replace(pattern, replacement)
    if (next !== text) return next
  }
  fail(`Lệch mẫu khi chuyển đổi story-researcher: không tìm thấy ${label}`)
}

function adaptBody(body, name, tools) {
  let adapted = body
    .replaceAll(".claude/skills/story-setup/references/agent-references/", ".agents/skills/story-setup/references/agent-references/")
    .replaceAll("bản triển khai Claude hiện tại", "bản triển khai Antigravity hiện tại")
    .replaceAll("Claude Code subagent", "Antigravity custom subagent")
    .replaceAll("subagent_type", "TypeName")

  for (const [source, targets] of TOOL_MAP) {
    adapted = adapted.replace(new RegExp(`\\b${source}\\b`, "g"), targets.join("/"))
  }

  if (name === "story-researcher" && /WebSearch|websearch|webReader|Độ ưu tiên công cụ/i.test(adapted)) {
    adapted = replaceAnyRequired(
      adapted,
      [
        "**Nguyên tắc cốt lõi: CDP ưu tiên, WebSearch dự phòng.**",
      ],
      "**Nguyên tắc cốt lõi: chỉ nghiên cứu khi CDP khả dụng; nếu không hãy giao lại cho phiên cha.**",
      "core principle line",
    )
    adapted = replaceAnyRequired(
      adapted,
      [
        "CDP có thể mở trang thực tế để trích xuất nội dung chính, còn tóm tắt tìm kiếm dùng để định vị nguồn;",
      ],
      "Antigravity custom subagent chỉ dùng CDP qua `run_command`; không giả định có công cụ truy cập mạng khác.",
      "CDP note line",
    )
    adapted = replaceAnyRequired(
      adapted,
      [
        "3. WebSearch / webReader → dự phòng (khi CDP không khả dụng hoặc trang không mở được)",
      ],
      "3. CDP không khả dụng hoặc không mở được trang → trả về research gap có cấu trúc để phiên cha tiếp tục",
      "tool priority item 3",
    )
    adapted = replaceAnyRequired(
      adapted,
      [
        "chuyển thẳng sang WebSearch/webReader",
      ],
      "trả về research gap có cấu trúc để phiên cha tiếp tục",
      "step 1 fallback phrase",
    )
    adapted = replaceAnyRequired(
      adapted,
      [
        "hạ cấp xuống dự phòng WebSearch/webReader",
      ],
      "trả về research gap có cấu trúc để phiên cha tiếp tục",
      "step 2 fallback phrase",
    )
    adapted = replaceAnyRequired(
      adapted,
      [
        /### Bước 3: WebSearch\/webReader \(dự phòng\)[\s\S]*?(?=\n### Bước 4: Sắp xếp đầu ra)/,
      ],
      "### Bước 3: Giao lại cho phiên cha khi CDP không khả dụng\n\nTrả về `status: \"failed\"`, nêu rõ trong `gaps` rằng CDP không khả dụng hoặc trích xuất trang thất bại, kèm từ khóa tìm kiếm gợi ý và loại nguồn ứng viên. Không tự nhận đã chạy dự phòng mạng và không bịa đặt nội dung.\n",
      "step 3 WebSearch fallback section",
    )
    adapted = replaceAnyRequired(
      adapted,
      ['"search_engine": "google | bing | websearch"'],
      '"search_engine": "google | bing"',
      "JSON search_engine enum",
    )
    if (/websearch|webreader/i.test(adapted)) {
      fail("Lệch mẫu khi chuyển đổi story-researcher: còn sót tham chiếu WebSearch/webReader trong nội dung")
    }
  }

  const researchNote = name === "story-researcher"
    ? "- Custom subagent này không có công cụ WebSearch/webReader. Ưu tiên dùng CDP qua `run_command`; nếu CDP không khả dụng, trả về research gap có cấu trúc cho agent cha và không bao giờ báo đã chạy tìm kiếm dự phòng.\n"
    : ""

  return `${adapted.trimEnd()}\n\n---\n\nGhi chú thích ứng Antigravity:\n` +
    `- Gọi agent này qua \`invoke_subagent\` với \`TypeName: "${name}"\`, một \`Role\` ngắn gọn và \`Prompt\`; \`invoke_subagent\` chạy bất đồng bộ ở nền nên hãy gửi kết quả/biên nhận có cấu trúc về hội thoại cha qua \`send_message\` (hoặc phản hồi cuối) khi xong.\n` +
    "- Trong Antigravity CLI (`agy` / `oneharness`), các công cụ `view_file`, `write_to_file`, `replace_file_content` trong frontmatter tương ứng với `read_file`, `write_file`, `edit_file` (tham số đường dẫn là `Path`). Nếu `find_by_name` hoặc `grep_search` không có sẵn ở chế độ CLI, hãy đọc đường dẫn cụ thể do agent cha cung cấp qua `read_file` hoặc chỉ dùng `run_command` khi được khai báo trong `tools`.\n" +
    "- Nếu runtime Antigravity không cung cấp custom subagents, chuyển sang chạy solo/direct và báo rõ cho tác giả.\n" +
    "- Giữ đúng ranh giới vai trò của agent này; giao lại việc liên quan ngoài phạm vi cho agent cha.\n" +
    "- Chỉ dùng `.agents/skills/story-setup/references/agent-references/`; nếu thiếu thì báo bản triển khai chưa đầy đủ, không dò tìm thư mục của CLI khác.\n" +
    "- Tên công cụ và frontmatter của Antigravity là chuẩn; không giả định sự tồn tại của các trường riêng của Claude.\n" +
    researchNote
}

function renderAgent(sourceFile) {
  const text = fs.readFileSync(sourceFile, "utf8")
  const { data, body } = parseFrontmatter(text, sourceFile)
  const name = data.name || path.basename(sourceFile, ".md")
  if (name !== path.basename(sourceFile, ".md") || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) {
    fail(`${sourceFile}: tên agent không an toàn hoặc không khớp tên file: ${JSON.stringify(name)}`)
  }
  if (!data.description) fail(`${sourceFile}: thiếu description`)
  if (data.tools === undefined) fail(`${sourceFile}: tools: Antigravity yêu cầu danh sách công cụ tường minh`)
  const sourceTools = parseCapabilityList(data.tools, "tools", sourceFile)
  const deniedTools = new Set(parseCapabilityList(data.disallowedTools, "disallowedTools", sourceFile))
  const effectiveSourceTools = sourceTools.filter((tool) => !deniedTools.has(tool))
  const tools = [...new Set(effectiveSourceTools.flatMap((tool) => TOOL_MAP.get(tool)))]
  if (!tools.length) fail(`${sourceFile}: không ánh xạ được công cụ Antigravity hợp lệ nào`)
  const sourceModel = String(data.model || "").toLowerCase()
  const model = sourceModel === "haiku" ? "flash" : "pro"
  const sourceSkills = parseInlineList(data.skills)
  const rawDescription = String(data.description)
  const description = name === "story-researcher" && /WebSearch|webReader/i.test(rawDescription)
    ? replaceAnyRequired(
        rawDescription,
        ["WebSearch/webReader làm phương án dự phòng"],
        "trả về thiếu sót khi CDP không khả dụng để phiên cha tra cứu mạng",
        "description WebSearch fallback",
      )
    : rawDescription

  const frontmatter = [
    "---",
    `name: ${name}`,
    "description: |",
    ...description.split("\n").map((line) => `  ${line}`),
    "tools:",
    ...tools.map((tool) => `  - ${tool}`),
    "mainAgent: false",
    "subagent: true",
    `model: ${model}`,
    "commandExecutionPolicy: sandbox",
  ]
  if (sourceSkills.length) {
    frontmatter.push("skills:", ...sourceSkills.map((skill) => `  - skills/${skill}`))
  }
  frontmatter.push("---", "")
  return `${frontmatter.join("\n")}\n${adaptBody(body, name, tools)}`
}

function prepareManagedDirectory(target) {
  try {
    const info = fs.lstatSync(target)
    if (info.isSymbolicLink() || !info.isDirectory()) {
      fs.rmSync(target, { recursive: true, force: true })
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error
  }
  fs.mkdirSync(target, { recursive: true })
}

function publish(rendered, destination) {
  if (fs.existsSync(destination) && fs.lstatSync(destination).isSymbolicLink()) {
    fail(`Thư mục đích không được là symlink: ${destination}`)
  }
  if (fs.existsSync(destination) && !fs.statSync(destination).isDirectory()) {
    fail(`Đích phải là một thư mục: ${destination}`)
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  const staging = fs.mkdtempSync(path.join(path.dirname(destination), `.${path.basename(destination)}.staging-`))
  const existed = fs.existsSync(destination)
  const replacement = `${destination}.replacement-${process.pid}`
  const backup = `${destination}.backup-${process.pid}`
  try {
    if (existed) {
      for (const entry of fs.readdirSync(destination)) {
        fs.cpSync(path.join(destination, entry), path.join(staging, entry), { recursive: true, force: true })
      }
    }
    for (const [relative, content] of rendered) {
      const name = relative.split(path.sep)[0]
      fs.rmSync(path.join(staging, `${name}.md`), { recursive: true, force: true })
      const agentDir = path.join(staging, name)
      prepareManagedDirectory(agentDir)
      const target = path.join(staging, relative)
      fs.rmSync(target, { recursive: true, force: true })
      fs.writeFileSync(target, content, "utf8")
    }
    fs.rmSync(replacement, { recursive: true, force: true })
    fs.rmSync(backup, { recursive: true, force: true })
    fs.renameSync(staging, replacement)
    if (existed) fs.renameSync(destination, backup)
    fs.renameSync(replacement, destination)
    fs.rmSync(backup, { recursive: true, force: true })
  } catch (error) {
    if (!fs.existsSync(destination) && fs.existsSync(backup)) fs.renameSync(backup, destination)
    throw error
  } finally {
    fs.rmSync(staging, { recursive: true, force: true })
    fs.rmSync(replacement, { recursive: true, force: true })
    fs.rmSync(backup, { recursive: true, force: true })
  }
}

function main() {
  const { source, dest } = parseArgs(process.argv.slice(2))
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) fail(`Thiếu thư mục nguồn: ${source}`)
  const sources = fs.readdirSync(source).filter((name) => name.endsWith(".md")).sort()
  if (!sources.length) fail(`Thư mục nguồn không có file Markdown agent nào: ${source}`)
  const rendered = new Map(sources.map((filename) => [
    path.join(path.basename(filename, ".md"), "agent.md"),
    renderAgent(path.join(source, filename)),
  ]))
  publish(rendered, dest)
  process.stdout.write(`Đã sinh ${rendered.size} Antigravity agents tại ${dest}\n`)
}

main()

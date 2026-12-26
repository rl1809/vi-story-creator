#!/usr/bin/env node
"use strict"

// Generate Codex custom-agent TOML files from the canonical Claude agent
// Markdown templates. Designed to run at deploy time inside standalone
// story-setup installs with zero third-party dependencies.

import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { SAFE_NAME_RE, isMainModule, parseCapabilityList, publishFiles } from "./agent-gen-utils.mjs"

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SOURCE = path.resolve(SCRIPT_DIR, "../references/templates/agents")

const MUTATING_TOOLS = new Set(["Write", "Edit", "Bash", "NotebookEdit", "PowerShell"])
const SUPPORTED_TOOLS = new Set([...MUTATING_TOOLS, "Read", "Glob", "Grep"])
const CAPABILITY_FIELDS = new Set(["tools", "disallowedTools"])

const NICKNAMES = {
  "chapter-extractor": ["Chapter Extractor", "Scene Splitter"],
  "character-designer": ["Character Designer", "Voice Crafter"],
  "consistency-checker": ["Consistency Checker", "Continuity Guard"],
  "narrative-writer": ["Narrative Writer", "Prose Crafter"],
  "story-architect": ["Story Architect", "Plot Architect"],
  "story-explorer": ["Story Explorer", "Lore Scout"],
  "story-researcher": ["Story Researcher", "Source Scout"],
}

const USAGE = "Usage: node generate-codex-agents.mjs [--source DIR] --dest DIR [-h|--help]\n"

export function parseFrontmatter(text) {
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")
  if (!normalized.startsWith("---\n")) throw new Error("missing frontmatter")
  const end = normalized.indexOf("\n---\n", 4)
  if (end < 0) throw new Error("unterminated frontmatter")
  const raw = normalized.slice(4, end)
  const body = normalized.slice(end + 5).trimStart()
  const data = {}
  const lines = raw.split("\n")
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim() || line.trimStart().startsWith("#")) {
      i += 1
      continue
    }
    const match = /^([A-Za-z_][A-Za-z0-9_-]*):(?:\s*(.*))?$/.exec(line)
    if (!match) {
      i += 1
      continue
    }
    const key = match[1]
    const value = (match[2] || "").trimEnd()
    if (value === "|") {
      const block = []
      i += 1
      while (i < lines.length) {
        const nxt = lines[i]
        if (nxt && !nxt.startsWith(" ") && !nxt.startsWith("\t")) break
        block.push(nxt.startsWith("  ") ? nxt.slice(2) : nxt.trimStart())
        i += 1
      }
      data[key] = block.join("\n").trim()
      continue
    }
    const trimmed = value.trim()
    data[key] = CAPABILITY_FIELDS.has(key)
      ? trimmed
      : trimmed.replace(/^["']+/, "").replace(/["']+$/, "")
    i += 1
  }
  return { data, body }
}

function tomlBasicString(value) {
  const escaped = value.replaceAll("\\", "\\\\").replaceAll('"""', '\\"\\"\\"')
  return `"""\n${escaped.trimEnd()}\n"""`
}

function tomlList(values) {
  return `[${values.map((v) => JSON.stringify(v)).join(", ")}]`
}

export function parseToolList(value, field) {
  return new Set(parseCapabilityList(value, field, SUPPORTED_TOOLS, "Codex"))
}

export function isReadOnly(meta) {
  const declared = "tools" in meta ? parseToolList(meta.tools, "tools") : new Set()
  const denied = "disallowedTools" in meta ? parseToolList(meta.disallowedTools, "disallowedTools") : new Set()
  if (!("tools" in meta)) return false
  const effective = new Set([...declared].filter((tool) => !denied.has(tool)))
  if (effective.size === 0) {
    throw new Error("tools: Codex sandbox_mode cannot represent zero effective tools")
  }
  for (const tool of effective) {
    if (MUTATING_TOOLS.has(tool)) return false
  }
  return true
}

export function adaptBodyForCodex(body, name) {
  let adapted = body
    .replaceAll("subagent_type", "agent_type")
    .replaceAll(
      ".claude/skills/story-setup/references/agent-references/",
      ".codex/skills/story-setup/references/agent-references/"
    )
    .replaceAll("triển khai Claude hiện tại", "triển khai Codex hiện tại")
    .replace(/(?<![A-Za-z0-9_])\/(story(?:-[a-z0-9]+)*)/g, (_, slug) => `$${slug}`)
    .replaceAll("Claude Code subagent", "Codex custom agent")
  return (
    adapted.trimEnd() +
    "\n\n---\n\n" +
    "Ghi chú thích ứng Codex CLI:\n" +
    `- Khi gọi trong Codex, hãy yêu cầu custom agent này bằng \`agent_type: "${name}"\` nếu runtime hỗ trợ custom agent cục bộ.\n` +
    "- Nếu Codex báo `unknown agent_type` hoặc chưa nạp registry custom agent, quy trình cha phải chuyển sang chế độ solo/direct fallback và báo rõ thay vì dừng lỗi.\n" +
    "- Giữ đúng ranh giới vai trò của agent này; việc ngoài phạm vi hãy trả về agent cha.\n" +
    "- Chỉ đọc đường dẫn tài liệu tham chiếu Codex đã triển khai: `.codex/skills/story-setup/references/agent-references/`. Nếu thiếu, báo thiếu triển khai thay vì quét sang thư mục CLI khác.\n" +
    "- Không giả định các tên tool hoặc trường frontmatter riêng của Claude có mặt trong Codex.\n"
  )
}

export function renderFile(srcPath) {
  const text = fs.readFileSync(srcPath, "utf8")
  const { data: meta, body } = parseFrontmatter(text)
  const stem = path.basename(srcPath, ".md")
  const name = meta.name || stem
  if (name !== stem || !SAFE_NAME_RE.test(name)) {
    throw new Error(`${srcPath}: agent name ${JSON.stringify(name)} must match its safe filename stem ${JSON.stringify(stem)}`)
  }
  const description = String(meta.description || "").trim()
  if (!description) throw new Error(`${srcPath}: missing description`)
  const instructions = adaptBodyForCodex(body, name)
  const out = [
    `name = "${name}"`,
    `description = ${tomlBasicString(description)}`,
    `nickname_candidates = ${tomlList(NICKNAMES[name] || [name])}`,
  ]
  if (isReadOnly(meta)) out.push('sandbox_mode = "read-only"')
  out.push(`developer_instructions = ${tomlBasicString(instructions)}`)
  return [`${name}.toml`, `${out.join("\n")}\n`]
}

export function publishRendered(rendered, dstDir, options = {}) {
  return publishFiles(rendered, dstDir, { suffix: ".toml", ...options })
}

function parseArgs(argv) {
  const result = { source: DEFAULT_SOURCE, dest: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === "-h" || token === "--help") {
      process.stdout.write(USAGE)
      process.exit(0)
    } else if (token === "--source" || token === "--dest") {
      const value = argv[++i]
      if (!value) throw new Error(`${token} requires a path`)
      result[token.slice(2)] = path.resolve(value)
    } else {
      throw new Error(`unknown argument: ${token}`)
    }
  }
  if (!result.dest) throw new Error("--dest is required")
  return result
}

export function main(argv = process.argv.slice(2)) {
  const { source, dest } = parseArgs(argv)
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) {
    throw new Error(`source directory does not exist: ${source}`)
  }
  const sources = fs.readdirSync(source).filter((n) => n.endsWith(".md")).sort()
  if (sources.length === 0) {
    throw new Error(`source directory contains no agent markdown files: ${source}`)
  }
  const rendered = {}
  for (const filename of sources) {
    const [outName, output] = renderFile(path.join(source, filename))
    if (outName in rendered) throw new Error(`duplicate generated agent filename: ${outName}`)
    rendered[outName] = output
  }
  const generated = publishRendered(rendered, dest)
  process.stdout.write(`Generated ${generated.length} Codex agent files in ${dest}\n`)
  return generated
}

if (isMainModule(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`generate-codex-agents: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(2)
  }
}

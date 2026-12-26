import type { Plugin } from "@opencode/plugin"
import * as fs from "node:fs"
import * as path from "node:path"
import { execSync } from "node:child_process"
import {
  sessionStartMessages,
  discoverActiveBook,
  safeRelative,
  resolveTarget,
  extractProseTargets,
  extractPatchTargets,
  proseBlockReason,
  prosePreWriteWarnings,
  formatPreWriteAdvisory,
  proseAfterWrite,
  isGitCommitCommand,
  stagedMarkdownWarnings,
} from "./lib/story_hook_core.js"

// Chỉ hỗ trợ plugin API của OpenCode 2.x (default export `{ id, setup }`). Loader 1.x không đọc
// được dạng này và sẽ bỏ qua sau một dòng cảnh báo, nên story-setup cần kiểm tra phiên bản trước khi triển khai.
//
// Toàn bộ logic kiểm tra bản thảo (quét khử mùi AI xác định, chốt chặn dàn ý, kiểm tra file rỗng,
// chống trùng tiêu đề, trích xuất đích ghi bản thảo) dùng chung story_hook_core.js với Claude/Codex/
// ZCode/Antigravity, triển khai tại .opencode/plugins/lib/story_hook_core.js. Đặt trong lib/ thay vì
// đặt trực tiếp trong plugins/ vì OpenCode nạp mọi .ts/.js ở cấp ngoài như một plugin; trong lib/ không
// được đặt các file entry như server.* / index.* / tui.* / rpc.*.

type ToolInput = Record<string, unknown>
type TextPart = { type: "text"; text: string }

function realpathBest(value: string): string {
  try {
    return typeof fs.realpathSync.native === "function"
      ? fs.realpathSync.native(value)
      : fs.realpathSync(value)
  } catch {
    return path.resolve(value)
  }
}

// Dịch vụ nền OpenCode 2.x phục vụ nhiều dự án trong cùng tiến trình, process.cwd() không phải dự án
// của người dùng; mọi đường dẫn lấy gốc từ ctx.location.directory (thư mục làm việc của phiên).
function projectRoot(directory: string): string {
  try {
    return realpathBest(
      execSync("git rev-parse --show-toplevel", {
        cwd: directory,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
        // Windows: tránh nháy cửa sổ console khi nạp plugin.
        windowsHide: true,
      }).trim()
    )
  } catch {
    return realpathBest(directory)
  }
}

// Gốc phân giải đường dẫn tương đối: dùng workdir của công cụ (shell) nếu nằm trong gốc dự án, ngược lại dùng thư mục phiên.
function targetBase(root: string, directory: string, input: ToolInput): string {
  const raw = input.workdir
  if (typeof raw !== "string" || !raw.trim()) return directory
  let candidate = path.resolve(directory, raw)
  let canonicalRoot = path.resolve(root)
  try {
    if (!fs.statSync(candidate).isDirectory()) return directory
    candidate = realpathBest(candidate)
    canonicalRoot = realpathBest(root)
  } catch {
    return directory
  }
  const relative = path.relative(canonicalRoot, candidate)
  return relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)
    ? directory
    : candidate
}

function tryGit(root: string, args: string): string {
  try {
    return execSync(`git ${args}`, {
      cwd: root,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      // Windows: tránh nháy cửa sổ console khi nạp plugin.
      windowsHide: true,
    }).trim()
  } catch {
    return ""
  }
}

function asInput(value: unknown): ToolInput {
  return value && typeof value === "object" ? (value as ToolInput) : {}
}

function text(input: ToolInput, key: string): string {
  const value = input[key]
  return typeof value === "string" ? value : ""
}

const STORY_SUBAGENTS = new Set([
  "chapter-extractor",
  "character-designer",
  "consistency-checker",
  "narrative-writer",
  "story-architect",
  "story-explorer",
  "story-researcher",
])

// Trích xuất đích ghi của công cụ thay đổi file (write/edit/patch), tái sử dụng nhân dùng chung
// (kể cả *** Move to: của patch để không lách chốt chặn dàn ý khi di chuyển file nháp vào chuong/).
function mutationTargets(tool: string, input: ToolInput): string[] {
  if (tool === "write" || tool === "edit") {
    const filePath = text(input, "path")
    return filePath ? [filePath] : []
  }
  if (tool === "patch") return extractPatchTargets(text(input, "patchText"))
  return []
}

function proseTargets(tool: string, input: ToolInput): string[] {
  return tool === "shell" ? extractProseTargets(text(input, "command")) : mutationTargets(tool, input)
}

function sessionContextOutput(directory: string): string {
  return sessionStartMessages(projectRoot(directory), {
    host: "opencode",
    setupCommand: "/story-setup",
    missingTargetMsg: "[story-setup] .story-deployed thiếu trường target_cli; nên chạy lại /story-setup.",
    wrongTargetMsg:
      "[story-setup] Đánh dấu triển khai hiện tại chưa gồm opencode; nếu cần tích hợp OpenCode, hãy chạy lại /story-setup và chọn OpenCode.",
    bookContextMsg: (bookRel: string, ctxRel: string) =>
      `[ngữ cảnh truyện] Sách đang viết: ${bookRel}. Đọc ${ctxRel} trước khi viết tiếp truyện dài.`,
    bookProjectMsg: (bookRel: string) => `[ngữ cảnh truyện] Đã phát hiện dự án viết truyện: ${bookRel}.`,
  }).join("\n")
}

function preCompactOutput(directory: string): string {
  const root = projectRoot(directory)
  const lines = ["=== Pre-Compact Summary ==="]
  const bookDir = discoverActiveBook(root)
  if (bookDir) {
    const ctxPath = path.join(bookDir, "theo-doi", "ngu-canh.md")
    if (fs.existsSync(ctxPath)) {
      const lineCount = fs.readFileSync(ctxPath, "utf-8").split("\n").length
      const relPath = safeRelative(root, ctxPath)
      lines.push(`Ngữ cảnh viết: ${relPath} (${lineCount} dòng)`)
    } else {
      lines.push("Trạng thái hoạt động: chưa tìm thấy")
    }
  } else {
    lines.push("Trạng thái hoạt động: chưa tìm thấy")
  }

  const changed = tryGit(root, "diff --name-only")
  const staged = tryGit(root, "diff --name-only --cached")
  const changedCount = changed ? changed.split("\n").filter(Boolean).length : 0
  const stagedCount = staged ? staged.split("\n").filter(Boolean).length : 0
  lines.push(`Git: ${changedCount} unstaged, ${stagedCount} staged`)

  lines.push("=== Pre-Compact Complete ===")
  return lines.join("\n")
}

function resultContains(
  result: { content?: string | ReadonlyArray<unknown>; output?: unknown },
  needle: string
): boolean {
  if (typeof result.content === "string") return result.content.includes(needle)
  if (Array.isArray(result.content)) {
    return result.content.some(
      (part) =>
        Boolean(part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") &&
        (part as { text: string }).text.includes(needle)
    )
  }
  const output = typeof result.output === "string" ? result.output : JSON.stringify(result.output ?? "")
  return output.includes(needle)
}

// Nối ghi chú phát hiện vào cuối kết quả trả về của công cụ mà không làm mất nội dung gốc.
function appendNote(
  result: { content?: string | ReadonlyArray<unknown>; output?: unknown },
  note: string
): string | ReadonlyArray<unknown> {
  const content = result.content
  if (typeof content === "string") return `${content}\n\n${note}`
  const base: ReadonlyArray<unknown> =
    content && content.length > 0
      ? content
      : [{ type: "text", text: typeof result.output === "string" ? result.output : JSON.stringify(result.output ?? "") }]
  return [...base, { type: "text", text: note } satisfies TextPart]
}

export default {
  id: "vi-story-creator.story-hooks",
  async setup(ctx) {
    const directory = realpathBest(ctx.location.directory)
    const seenSessions = new Set<string>()
    const pendingCommitWarnings = new Map<string, string>()
    const pendingPreWriteWarnings = new Map<string, string>()

    // Nạp trạng thái triển khai, ngữ cảnh sách hiện tại và cảnh báo tính nhất quán ở lượt đầu phiên.
    await ctx.session.hook("context", (event) => {
      if (typeof event.agent === "string" && STORY_SUBAGENTS.has(event.agent)) return
      const sessionID = typeof event.sessionID === "string" ? event.sessionID : ""
      if (sessionID) {
        if (seenSessions.has(sessionID)) return
        seenSessions.add(sessionID)
      }
      const contextMsg = sessionContextOutput(directory)
      if (contextMsg) event.system.push({ type: "text", text: contextMsg })
    })

    // Ghi vị trí file ngữ cảnh viết vào system trước khi compact để bản tóm tắt giữ được mạch viết.
    await ctx.session.hook("compaction", (event) => {
      const preMsg = preCompactOutput(directory)
      if (preMsg) event.system.push({ type: "text", text: preMsg })
    })

    await ctx.tool.hook("execute.before", (event) => {
      const input = asInput(event.input)
      const command = event.tool === "shell" ? text(input, "command") : ""
      const targets = proseTargets(event.tool, input)
      const isCommit = event.tool === "shell" && isGitCommitCommand(command)

      // Trả về sớm với công cụ không ghi và không phải git commit để tránh fork git không cần thiết.
      if (targets.length === 0 && !isCommit) return

      const root = projectRoot(directory)
      const callKey = typeof event.id === "string" && event.id ? event.id : "__default__"
      if (targets.length > 0) {
        const base = targetBase(root, directory, input)
        const warnings: string[] = []
        for (const target of [...new Set(targets)]) {
          const abs = resolveTarget(root, target, base)
          const reason = proseBlockReason(root, abs)
          if (reason) {
            const source = event.tool === "shell" ? "Đã nhận diện đích ghi bản thảo từ lệnh Shell." : "Đã nhận diện đích ghi bản thảo."
            throw new Error(`${reason} (${source})`)
          }
          warnings.push(...prosePreWriteWarnings(root, abs))
        }
        const advisory = formatPreWriteAdvisory(warnings)
        if (advisory) pendingPreWriteWarnings.set(callKey, advisory)
        else pendingPreWriteWarnings.delete(callKey)
      }

      if (isCommit) {
        const warning = stagedMarkdownWarnings(root)
        if (warning) pendingCommitWarnings.set(callKey, warning)
        else pendingCommitWarnings.delete(callKey)
      }
    })

    // Hậu kiểm bản thảo sau khi ghi và gắn kèm cảnh báo trước khi ghi / cảnh báo git commit nếu có.
    await ctx.tool.hook("execute.after", (event) => {
      const callKey = typeof event.id === "string" && event.id ? event.id : "__default__"
      const commitWarning = pendingCommitWarnings.get(callKey) ?? ""
      pendingCommitWarnings.delete(callKey)
      const preWriteWarning = pendingPreWriteWarnings.get(callKey) ?? ""
      pendingPreWriteWarnings.delete(callKey)
      if (event.status !== "completed") return
      const input = asInput(event.input)
      const targets = proseTargets(event.tool, input)
      if (targets.length === 0 && !commitWarning && !preWriteWarning) return
      try {
        const notes: string[] = []
        if (preWriteWarning) notes.push(preWriteWarning)
        if (targets.length > 0) {
          const root = projectRoot(directory)
          const base = targetBase(root, directory, input)
          for (const target of [...new Set(targets)]) {
            const note = proseAfterWrite(root, resolveTarget(root, target, base))
            if (note) notes.push(note)
          }
        }
        if (commitWarning && !resultContains(event.result, "Story Commit Warnings")) {
          notes.push(commitWarning)
        }
        if (notes.length) {
          event.result = { ...event.result, content: appendNote(event.result, notes.join("\n\n")) }
        }
      } catch {
        // Lưới hậu kiểm không được làm kẹt quy trình: nếu lỗi phân tích thì cho qua.
      }
    })
  },
} satisfies Plugin.Plugin

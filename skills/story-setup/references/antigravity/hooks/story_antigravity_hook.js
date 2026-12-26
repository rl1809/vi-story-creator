#!/usr/bin/env node
"use strict"

// Bộ điều hợp hook Antigravity 2.0 cho dự án viết truyện vi-story-creator. Logic bảo vệ
// dùng chung nằm trong story_hook_core.js; file này chỉ chuyển đổi hợp đồng hook
// camelCase của Antigravity và chuyển tiếp PostToolUse (bắt buộc trả {}) sang
// PreInvocation kế tiếp thông qua thư mục artifact của phiên làm việc.

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

function loadStoryHookCore() {
  const sibling = path.join(__dirname, "story_hook_core.js")
  if (fs.existsSync(sibling)) return require(sibling)
  return require(path.join(__dirname, "../../templates/hooks/story_hook_core.js"))
}
const core = loadStoryHookCore()

function emit(value) {
  process.stdout.write(JSON.stringify(value && typeof value === "object" ? value : {}))
}

const hookInput = core.readHookJsonInput()

function deployedRoot() {
  try {
    const hooks = path.resolve(__dirname)
    if (path.basename(hooks) === "hooks" && path.basename(path.dirname(hooks)) === ".agents") {
      return path.dirname(path.dirname(hooks))
    }
  } catch {}
  return null
}

function projectRoot() {
  const deployed = deployedRoot()
  if (deployed && fs.existsSync(deployed)) return deployed
  for (const candidate of Array.isArray(hookInput.workspacePaths) ? hookInput.workspacePaths : []) {
    const existing = core.existingDir(candidate)
    if (existing) return existing
  }
  return path.resolve(process.cwd())
}

function toolCall() {
  const value = hookInput.toolCall
  return value && typeof value === "object" && !Array.isArray(value) ? value : null
}

function callArgs(call) {
  const value = call && call.args
  return value && typeof value === "object" && !Array.isArray(value) ? value : {}
}

function firstString(object, keys) {
  for (const key of keys) {
    if (typeof object[key] === "string" && object[key]) return object[key]
  }
  return ""
}

function isInside(root, candidate) {
  return core.isPathInside(path.resolve(root), path.resolve(candidate))
}

function targetPaths(call) {
  if (!call) return []
  const root = projectRoot()
  const args = callArgs(call)
  const requestedCwd = core.existingDir(firstString(args, ["Cwd", "cwd", "WorkingDirectory"]))
  const base = requestedCwd && isInside(root, requestedCwd) ? requestedCwd : root
  const raw = []
  const direct = firstString(args, ["Path", "TargetFile", "targetFile", "FilePath", "filePath", "path"])
  if (direct) raw.push(direct)
  if (call.name === "run_command") {
    const command = firstString(args, ["CommandLine", "command", "cmd"])
    raw.push(...core.extractProseTargets(command), ...core.extractPatchTargets(command))
  }
  return [...new Set(raw.filter(Boolean).map((value) => core.resolveTarget(root, value, base)))]
}

function pendingPath() {
  const artifact = core.existingDir(hookInput.artifactDirectoryPath)
  if (artifact) return path.join(artifact, "vi-story-creator-pending.json")
  const conversation = String(hookInput.conversationId || "").replace(/[^A-Za-z0-9_-]/g, "")
  return conversation ? path.join(os.tmpdir(), `vi-story-creator-antigravity-${conversation}.json`) : null
}

function readPending() {
  const file = pendingPath()
  if (!file) return { findings: {}, hardFindings: {}, stopAttempts: 0 }
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"))
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("trạng thái pending không hợp lệ")
    const findings = value.findings && typeof value.findings === "object" && !Array.isArray(value.findings) ? value.findings : {}
    // Tương thích pending JSON cũ (chưa có hardFindings thì coi như tín hiệu cứng cho an toàn)
    const hardFindings = value.hardFindings && typeof value.hardFindings === "object" && !Array.isArray(value.hardFindings)
      ? value.hardFindings
      : Object.fromEntries(Object.keys(findings).map((key) => [key, true]))
    return { findings, hardFindings, stopAttempts: Number.isInteger(value.stopAttempts) ? value.stopAttempts : 0 }
  } catch {
    return { findings: {}, hardFindings: {}, stopAttempts: 0 }
  }
}

function writePending(state) {
  const file = pendingPath()
  if (!file) return
  const keys = Object.keys(state.findings || {})
  if (!keys.length) {
    try { fs.unlinkSync(file) } catch {}
    return
  }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temporary = `${file}.${process.pid}.tmp`
    fs.writeFileSync(
      temporary,
      JSON.stringify({
        findings: state.findings,
        hardFindings: state.hardFindings || {},
        stopAttempts: state.stopAttempts || 0,
      }),
      "utf8"
    )
    fs.renameSync(temporary, file)
  } catch {}
}

function pendingMessage(state) {
  const notes = Object.values(state.findings || {}).filter((value) => typeof value === "string" && value)
  if (!notes.length) return ""
  return "[vi-story-creator kiểm tra bản thảo tự động]\n" + notes.join("\n\n") +
    "\nHãy xử lý các phát hiện trên trong những file bản thảo bị ảnh hưởng và lưu sửa đổi trước khi chuyển sang chương khác hoặc kết thúc tác vụ."
}

function hardPendingMessage(state) {
  const hardMap = state.hardFindings || {}
  const notes = Object.entries(state.findings || {})
    .filter(([key, value]) => Boolean(hardMap[key]) && typeof value === "string" && value)
    .map(([, value]) => value)
  if (!notes.length) return ""
  return "[vi-story-creator kiểm tra bản thảo tự động]\n" + notes.join("\n\n") +
    "\nHãy khắc phục dứt điểm các lỗi bản thảo xác định (cắt cụt / rò rỉ siêu dữ liệu / placeholder / lặp dòng) trước khi kết thúc tác vụ."
}

function preToolUse() {
  const call = toolCall()
  const root = projectRoot()
  const { blocked, advisory } = core.evaluatePreToolProse(root, targetPaths(call))
  if (blocked) return emit({ decision: "deny", reason: blocked })

  const advisories = []
  if (advisory) advisories.push(advisory)

  if (call && call.name === "run_command") {
    const command = firstString(callArgs(call), ["CommandLine", "command", "cmd"])
    if (command && core.isGitCommitCommand(command)) {
      const commitWarnings = core.stagedMarkdownWarnings(root)
      if (commitWarnings) advisories.push(commitWarnings)
    }
  }
  if (advisories.length) return emit({ decision: "allow", reason: advisories.join("\n\n") })
  emit({ decision: "allow" })
}

function postToolUse() {
  const call = toolCall()
  if (!call || hookInput.error) return emit({})
  const root = projectRoot()
  const state = readPending()
  let changed = false
  for (const target of targetPaths(call)) {
    const key = path.resolve(target)
    const finding = core.proseAfterWrite(root, key)
    if (finding) {
      state.findings[key] = finding
      state.hardFindings[key] = core.hasHardProseFindings(root, key)
    } else {
      delete state.findings[key]
      delete state.hardFindings[key]
    }
    changed = true
  }
  if (changed) {
    state.stopAttempts = 0
    writePending(state)
  }
  emit({})
}

function sessionContext() {
  if (hookInput.invocationNum !== 0 || Number(hookInput.initialNumSteps || 0) > 1) return ""
  return core.sessionStartMessages(projectRoot(), {
    host: "antigravity",
    setupCommand: "story-setup",
    missingTargetMsg: "[story-setup] .story-deployed thiếu trường target_cli; hãy chạy lại story-setup.",
    wrongTargetMsg: "[story-setup] Bản triển khai này chưa gồm antigravity; hãy chạy lại story-setup và chọn Antigravity.",
    bookContextMsg: (bookRel, ctxRel) =>
      `[ngữ cảnh truyện] Sách đang viết: ${bookRel}. Đọc ${ctxRel} trước khi viết tiếp truyện dài.`,
    bookProjectMsg: (bookRel) => `[ngữ cảnh truyện] Đã phát hiện dự án viết truyện: ${bookRel}.`,
  }).join("\n")
}

function preInvocation() {
  const messages = [sessionContext(), pendingMessage(readPending())].filter(Boolean)
  emit(messages.length ? { injectSteps: messages.map((message) => ({ ephemeralMessage: message })) } : {})
}

function stop() {
  const state = readPending()
  // Chỉ kéo lại tối đa 1 lần khi Stop nếu còn lỗi cứng xác định (file <200B / cắt cụt /
  // câu từ chối AI / placeholder / từ khóa kỹ thuật / lặp sát dòng); nếu chỉ còn nhắc nhẹ
  // về văn phong, câu rập khuôn AI hoặc trùng tiêu đề thì giữ nhắc mềm ở PreInvocation.
  const message = hardPendingMessage(state)
  const termination = String(hookInput.terminationReason || "")
  const mayContinue = termination === "" || termination === "model_stop" || termination === "NO_TOOL_CALL"
  if (message && hookInput.fullyIdle !== false && mayContinue && state.stopAttempts < 1) {
    state.stopAttempts += 1
    writePending(state)
    return emit({ decision: "continue", reason: message })
  }
  emit({ decision: "stop" })
}

function main() {
  const event = process.argv[2] || ""
  try {
    if (event === "pre-tool-use") preToolUse()
    else if (event === "post-tool-use") postToolUse()
    else if (event === "pre-invocation") preInvocation()
    else if (event === "stop") stop()
    else {
      process.stderr.write(`Sự kiện hook Antigravity của vi-story-creator không hợp lệ: ${event}\n`)
      process.exitCode = 2
    }
  } catch (error) {
    process.stderr.write(`[vi-story-creator antigravity hook] ${error instanceof Error ? error.message : String(error)}\n`)
    if (event === "pre-tool-use") emit({ decision: "allow" })
    else if (event === "stop") emit({ decision: "stop" })
    else emit({})
  }
}

if (require.main === module) main()

module.exports = { isInside, targetPaths, pendingMessage }

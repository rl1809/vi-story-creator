#!/usr/bin/env node
// setup-cdp-chrome.js
// Chuẩn bị môi trường Chrome có bật gỡ lỗi CDP (Chrome DevTools Protocol) đa nền tảng.
// Qua script này, agent-browser có thể tái sử dụng phiên đăng nhập Chrome sẵn có của người dùng.
//
// Cách dùng:
//   node setup-cdp-chrome.js [port] [options]
//
// Tùy chọn:
//   --detect-only            Chỉ dò trạng thái hiện tại (đầu ra có cấu trúc), không sửa đổi gì
//   --yes                    Xác nhận đóng Chrome đang chạy, bỏ qua hỏi tương tác
//   --reset                  Xóa ~/chrome-debug-profile rồi sao chép lại từ đầu
//   --profile <name>         Dùng profile Chrome chỉ định (mặc định: Default)
//   --dry-run                In ra các bước sẽ thực hiện mà không chạy thật
//
// Lưu ý: Mặc định nếu cổng CDP đã sẵn sàng thì tái sử dụng ngay và thoát 0; nhưng nếu truyền
//        --reset hoặc --profile tường minh thì không tái sử dụng mà đóng Chrome hiện tại để dựng lại
//        debug profile (trong chế độ không TTY cần --yes, nếu không thoát mã 3 báo NEEDS_CONSENT).
//        Hai chốt an toàn cứng trên luồng dựng lại: sau khi đóng tiến trình, cổng TCP phải thực sự
//        ngừng lắng nghe trước khi động vào profile; sau khi khởi chạy, phải chứng minh được endpoint
//        đang trả lời thuộc đúng tiến trình vừa spawn.
//
// Mã thoát:
//   0  Thành công / hoàn tất detect-only
//   1  Lỗi chung (thiếu môi trường, quá thời gian chờ...)
//   2  Người dùng từ chối (nhập N ở chế độ TTY)
//   3  Cần đồng ý nhưng đang ở chế độ không TTY và chưa truyền --yes
//
// Đầu ra detect-only (stdout, mỗi dòng KEY=value):
//   CDP_STATUS=ready|needs-setup
//   CDP_URL=...                    (chỉ khi ready)
//   BROWSER=...                    (chỉ khi ready)
//   CHROME_RUNNING=yes|no
//   CHROME_PID_COUNT=N             (chỉ khi CHROME_RUNNING=yes)

"use strict";

const { execSync, spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const readline = require("readline");

// ---------------------------------------------------------------------------
// Phân tích tham số
// ---------------------------------------------------------------------------

const USAGE_TEXT = [
  "Cách dùng: node setup-cdp-chrome.js [port] [options]",
  "",
  "Tùy chọn:",
  "  -h, --help               Hiển thị trợ giúp này rồi thoát",
  "  --detect-only            Chỉ dò trạng thái hiện tại (đầu ra có cấu trúc), không sửa đổi gì",
  "  --yes, -y                Xác nhận đóng Chrome đang chạy, bỏ qua hỏi tương tác",
  "  --reset                  Xóa ~/chrome-debug-profile rồi sao chép lại",
  "  --profile <name>         Dùng profile Chrome chỉ định (mặc định: Default)",
  "  --dry-run                In ra các bước sẽ thực hiện mà không chạy thật",
].join("\n");

const SAFE_PROFILE_RE = /^[A-Za-z0-9 ._()-]+$/;

function parseArgs(argv) {
  const flags = { dryRun: false, yes: false, detectOnly: false, reset: false };
  let profile = "Default";
  // Đánh dấu có truyền --profile tường minh hay không để phân biệt tái sử dụng vs dựng lại.
  let profileExplicit = false;
  let port = null;

  const setProfile = (next) => {
    if (!next || !next.trim() || next.startsWith("-")) {
      console.error("❌ --profile cần một tên hợp lệ (ví dụ: --profile \"Profile 1\"), không được trống hoặc bắt đầu bằng -");
      process.exit(2);
    }
    if (
      next.includes("..") ||
      next.includes("/") ||
      next.includes("\\") ||
      /^\.+$/.test(next.trim()) ||
      !SAFE_PROFILE_RE.test(next)
    ) {
      console.error(`❌ Tên --profile không hợp lệ (cấm duyệt đường dẫn, chỉ dấu chấm hoặc ký tự đặc biệt): ${next}`);
      process.exit(2);
    }
    profile = next;
    profileExplicit = true;
  };
  const setPort = (raw) => {
    if (!raw || !/^\d+$/.test(raw)) {
      console.error(`❌ Cổng không hợp lệ: ${raw ?? ""}. Phải là số nguyên trong khoảng 1-65535.`);
      process.exit(2);
    }
    if (port !== null) {
      console.error(`❌ Truyền trùng tham số cổng: ${raw}`);
      process.exit(2);
    }
    port = parseInt(raw, 10);
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--profile=")) {
      setProfile(a.slice("--profile=".length));
      continue;
    }
    if (a.startsWith("--port=")) {
      setPort(a.slice("--port=".length));
      continue;
    }
    switch (a) {
      case "-h":
      case "--help":
        console.log(USAGE_TEXT);
        process.exit(0);
      case "--dry-run": flags.dryRun = true; break;
      case "--yes": case "-y": flags.yes = true; break;
      case "--detect-only": flags.detectOnly = true; break;
      case "--reset": flags.reset = true; break;
      case "--port":
        setPort(argv[++i]);
        break;
      case "--profile":
        setProfile(argv[++i]);
        break;
      default:
        if (/^\d+$/.test(a)) {
          setPort(a);
        } else {
          console.error(`❌ Tham số không hợp lệ hoặc không rõ: ${a}\n\n${USAGE_TEXT}`);
          process.exit(2);
        }
    }
  }

  if (port === null) port = 9222;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`❌ Cổng không hợp lệ: ${port}. Phải là số nguyên trong khoảng 1-65535.`);
    process.exit(2);
  }

  return { flags, profile, profileExplicit, port };
}

const ARGS = parseArgs(process.argv.slice(2));
const CDP_PORT = ARGS.port;
const PLATFORM = os.platform();

// ---------------------------------------------------------------------------
// Cấu hình theo nền tảng
// ---------------------------------------------------------------------------

const PLATFORM_CONFIG = {
  darwin: {
    chromePaths: [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ],
    profileDir: path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "Google",
      "Chrome"
    ),
    findChrome() {
      for (const p of this.chromePaths) if (fs.existsSync(p)) return p;
      return null;
    },
    listChromePids() {
      try {
        const out = execSync("pgrep -x 'Google Chrome'", { encoding: "utf-8" }).trim();
        return out.split("\n").map(Number).filter((n) => n > 0);
      } catch { return []; }
    },
    killChrome() {
      try { execSync("pkill -9 -x 'Google Chrome'", { stdio: "ignore" }); } catch {}
    },
  },
  win32: {
    chromePaths: [
      path.join(process.env["PROGRAMFILES(X86)"] || "", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env.PROGRAMFILES || "", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
    ],
    profileDir: path.join(
      process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
      "Google", "Chrome", "User Data"
    ),
    findChrome() {
      for (const p of this.chromePaths) if (p && fs.existsSync(p)) return p;
      return null;
    },
    listChromePids() {
      try {
        const out = execSync('tasklist /FI "IMAGENAME eq chrome.exe" /NH /FO CSV', { encoding: "utf-8" }).trim();
        return out.split("\n").map((line) => {
          const m = line.match(/"chrome.exe","(\d+)"/i);
          return m ? parseInt(m[1], 10) : 0;
        }).filter((n) => n > 0);
      } catch { return []; }
    },
    killChrome() {
      try { execSync("taskkill /F /IM chrome.exe", { stdio: "ignore" }); } catch {}
    },
  },
  linux: {
    chromePaths: [
      "/usr/bin/google-chrome-stable",
      "/usr/bin/google-chrome",
      "/opt/google/chrome/google-chrome",
    ],
    profileDir: path.join(os.homedir(), ".config", "google-chrome"),
    findChrome() {
      for (const p of this.chromePaths) if (fs.existsSync(p)) return p;
      return null;
    },
    listChromePids() {
      // Bao quát các tên tiến trình Chrome thường gặp
      const patterns = ["google-chrome-stable", "google-chrome", "chrome"];
      const pids = new Set();
      for (const pat of patterns) {
        try {
          const out = execSync(`pgrep -x ${pat}`, { encoding: "utf-8" }).trim();
          out.split("\n").map(Number).filter((n) => n > 0).forEach((n) => pids.add(n));
        } catch {}
      }
      return [...pids];
    },
    killChrome() {
      for (const pat of ["google-chrome-stable", "google-chrome", "chrome"]) {
        try { execSync(`pkill -9 -x ${pat}`, { stdio: "ignore" }); } catch {}
      }
    },
  },
};

// ---------------------------------------------------------------------------
// Hàm tiện ích
// ---------------------------------------------------------------------------

function log(msg) { console.log(msg); }
function warn(msg) { console.warn("⚠️  " + msg); }
function ok(msg) { console.log("✅ " + msg); }
function err(msg) { console.error("❌ " + msg); }

function getConfig() {
  const config = PLATFORM_CONFIG[PLATFORM];
  if (!config) {
    err(`Nền tảng chưa được hỗ trợ: ${PLATFORM}. Chỉ hỗ trợ darwin/win32/linux.`);
    process.exit(1);
  }
  return config;
}

/** Chờ đồng bộ ms mili giây (không phụ thuộc setTimeout hay lệnh sleep hệ thống) */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Gửi HTTP GET kiểm tra endpoint CDP. Từ chối 4xx/5xx và tắt keepAlive (agent: false)
 * để tránh tái sử dụng socket chết sau khi sleepSync chặn event loop.
 */
function httpGet(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: 3000, agent: false }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}`));
        } else {
          resolve(body);
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("timeout"));
    });
  });
}

async function probeCDP(port) {
  try {
    const version = await httpGet(`http://127.0.0.1:${port}/json/version`);
    return version;
  } catch {
    return null;
  }
}

/** Dò TCP thô: HTTP 500 hay JSON lỗi vẫn nghĩa là cổng đang bị chiếm. */
function probeTcp(port, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    let settled = false;
    const done = (listening) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(listening);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}

/**
 * Lấy định danh phân biệt phiên bản chạy Chrome từ /json/version (browser GUID ở cuối webSocketDebuggerUrl).
 * Trả null nếu không lấy được (bên gọi phải coi là "không thể đối chiếu").
 */
function cdpIdentity(version) {
  if (!version) return null;
  try {
    const obj = JSON.parse(version);
    if (obj.webSocketDebuggerUrl) return String(obj.webSocketDebuggerUrl);
  } catch {}
  return null;
}

/** Chờ cổng TCP thực sự ngừng lắng nghe; true = đã rảnh, false = hết thời gian vẫn bị chiếm. */
async function waitForPortFree(port, maxMs = 8000, stepMs = 500, needQuiet = 2) {
  const start = Date.now();
  let quiet = 0;
  for (;;) {
    if (await probeTcp(port)) {
      quiet = 0;
    } else if (++quiet >= needQuiet) {
      return true;
    }
    if (Date.now() - start >= maxMs) return false;
    sleepSync(stepMs);
  }
}

/** Cố gắng tìm tiến trình đang giữ cổng để hỗ trợ chẩn đoán (không ảnh hưởng quyết định nếu lỗi). */
function describePortHolder(port) {
  const cmd =
    PLATFORM === "win32"
      ? `netstat -ano -p tcp | findstr LISTENING | findstr :${port}`
      : `lsof -nP -iTCP:${port} -sTCP:LISTEN`;
  try {
    const out = execSync(cmd, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const line = out
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !/^COMMAND\s/.test(l))[0];
    return line ? line.slice(0, 200) : null;
  } catch {
    return null;
  }
}

/** Chạy lệnh truy vấn chỉ đọc và lấy stdout; trả null nếu lệnh thiếu, lỗi hoặc quá giờ. */
function queryStdout(cmd) {
  try {
    const out = execSync(cmd, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
      maxBuffer: 8 * 1024 * 1024,
    });
    return typeof out === "string" ? out : String(out);
  } catch {
    return null;
  }
}

/**
 * Liệt kê PID đang LISTEN trên cổng chỉ định. Chỉ gọi sau khi đã thấy CDP phản hồi,
 * nên kết quả rỗng nghĩa là không thể xác minh (trả null) chứ không phải không có tiến trình nào giữ cổng.
 */
function listPortListenerPids(port) {
  const queries =
    PLATFORM === "win32"
      ? [
          {
            kind: "pid",
            cmd: `powershell -NoProfile -NonInteractive -Command "Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess"`,
          },
          {
            kind: "pid",
            cmd: `pwsh -NoProfile -NonInteractive -Command "Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess"`,
          },
          { kind: "netstat", cmd: "netstat -ano -p tcp" },
        ]
      : [
          { kind: "pid", cmd: `lsof -nP -iTCP:${port} -sTCP:LISTEN -t` },
          // Trên Linux lsof có thể không cài sẵn, dự phòng bằng ss / fuser
          { kind: "ss", cmd: `ss -H -ltnp "sport = :${port}"` },
          { kind: "pid", cmd: `fuser -n tcp ${port}` },
        ];
  for (const { kind, cmd } of queries) {
    const out = queryStdout(cmd);
    if (out === null) continue;
    const pids = new Set();
    if (kind === "netstat") {
      // Không dựa vào chuỗi trạng thái địa phương hóa: nhận diện bằng TCP + localPort + foreignPort=0 + PID cuối dòng.
      for (const line of out.split("\n")) {
        const fields = line.trim().split(/\s+/);
        if (fields.length < 5 || fields[0].toUpperCase() !== "TCP") continue;
        const localPort = Number((fields[1].match(/:(\d+)$/) || [])[1]);
        const foreignPort = Number((fields[2].match(/:(\d+)$/) || [])[1]);
        const pid = Number(fields[fields.length - 1]);
        if (localPort === port && foreignPort === 0 && Number.isInteger(pid) && pid > 0) {
          pids.add(pid);
        }
      }
    } else if (kind === "ss") {
      for (const m of out.matchAll(/pid=(\d+)/g)) pids.add(Number(m[1]));
    } else {
      for (const tok of out.split(/\s+/)) {
        const n = Number(tok);
        if (Number.isInteger(n) && n > 0) pids.add(n);
      }
    }
    const list = [...pids].filter((n) => n > 0);
    if (list.length > 0) return list;
  }
  return null;
}

/** Bảng ánh xạ pid -> ppid toàn hệ thống; trả null nếu không đọc được. */
function listProcessParents() {
  const cmds =
    PLATFORM === "win32"
      ? [
          "wmic process get ProcessId,ParentProcessId /format:csv",
          'powershell -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId | ConvertTo-Csv -NoTypeInformation"',
          'pwsh -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId | ConvertTo-Csv -NoTypeInformation"',
        ]
      : ["ps -A -o pid=,ppid="];
  for (const cmd of cmds) {
    const out = queryStdout(cmd);
    if (out === null) continue;
    const map = new Map();
    if (PLATFORM === "win32") {
      const lines = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const head = lines.findIndex(
        (l) => /processid/i.test(l) && /parentprocessid/i.test(l)
      );
      if (head < 0) continue;
      const cols = lines[head]
        .split(",")
        .map((c) => c.replace(/"/g, "").trim().toLowerCase());
      const pidCol = cols.indexOf("processid");
      const ppidCol = cols.indexOf("parentprocessid");
      if (pidCol < 0 || ppidCol < 0) continue;
      for (const line of lines.slice(head + 1)) {
        const cells = line.split(",").map((c) => c.replace(/"/g, "").trim());
        const pid = Number(cells[pidCol]);
        const ppid = Number(cells[ppidCol]);
        if (pid > 0 && Number.isInteger(ppid)) map.set(pid, ppid);
      }
    } else {
      for (const line of out.split("\n")) {
        const m = line.trim().match(/^(\d+)\s+(\d+)$/);
        if (m) map.set(Number(m[1]), Number(m[2]));
      }
    }
    if (map.size > 0) return map;
  }
  return null;
}

/** Lấy dòng lệnh đầy đủ của một PID; trả null nếu không đọc được. */
function processCommandLine(pid) {
  const cmds =
    PLATFORM === "win32"
      ? [
          `wmic process where "ProcessId=${pid}" get CommandLine /value`,
          `powershell -NoProfile -NonInteractive -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
          `pwsh -NoProfile -NonInteractive -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
        ]
      : [`ps -ww -o command= -p ${pid}`];
  for (const cmd of cmds) {
    const out = queryStdout(cmd);
    if (out === null) continue;
    const text =
      PLATFORM === "win32" ? out.replace(/^\s*CommandLine=/im, "") : out;
    const trimmed = text.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

/** Kiểm tra pid có nằm trong cây tiến trình gốc rootPid không. */
function isInProcessTree(pid, rootPid, parents) {
  let cur = pid;
  for (let hops = 0; hops < 64; hops++) {
    if (cur === rootPid) return true;
    if (!Number.isInteger(cur) || cur <= 1) return false;
    const next = parents.get(cur);
    if (next === undefined || next === cur) return false;
    cur = next;
  }
  return false;
}

function commandLineHasArgument(commandLine, argument) {
  const escaped = argument.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[\\s"'])${escaped}(?=$|[\\s"'])`).test(commandLine);
}

/**
 * Xác minh endpoint đang trả lời trên cổng thực sự thuộc cây tiến trình do lần spawn này tạo ra
 * và có ít nhất một tiến trình mang tham số --remote-debugging-port=<port>.
 */
function verifyPortOwnedByLaunch(port, rootPid) {
  const fail = (code, lines) => ({ ok: false, code, lines: [`${code}: ${lines[0]}`, ...lines.slice(1)] });
  const unverifiable = (why) =>
    fail("CDP_OWNER_UNVERIFIABLE", [
      `Không thể xác minh chủ sở hữu đang LISTEN cổng ${port} (${why}).`,
      "Từ chối báo thành công: không thể chứng minh endpoint này thuộc lần khởi chạy vừa rồi.",
      PLATFORM === "win32"
        ? "Máy cần netstat kèm wmic hoặc PowerShell để kiểm tra quyền sở hữu tiến trình."
        : "Máy cần lsof (hoặc ss / fuser) kèm ps để kiểm tra quyền sở hữu tiến trình.",
      `Cách xử lý: cài các công cụ trên rồi chạy lại, hoặc tự xác nhận Chrome trên cổng ${port} là bản vừa khởi chạy.`,
    ]);

  if (!rootPid) return unverifiable("spawn không trả về pid");
  const listeners = listPortListenerPids(port);
  if (!listeners) return unverifiable("không tra được tiến trình đang lắng nghe cổng");

  let outside = listeners.filter((pid) => pid !== rootPid);
  if (outside.length > 0) {
    const parents = listProcessParents();
    if (!parents) return unverifiable("không đọc được bảng tiến trình (pid/ppid)");
    outside = outside.filter((pid) => !isInProcessTree(pid, rootPid, parents));
  }
  if (outside.length > 0) {
    const holder = describePortHolder(port);
    return fail("CDP_PORT_NOT_OURS", [
      `Tiến trình giữ cổng ${port} (pid ${outside.join(", ")}) không nằm trong cây tiến trình vừa khởi chạy (root pid ${rootPid}).`,
      "Từ chối báo thành công: cổng đang bị tiến trình khác giữ.",
      ...(holder ? [`Tiến trình chiếm cổng: ${holder}`] : []),
      `Cách xử lý: tắt tiến trình đang chiếm cổng ${port} rồi chạy lại, hoặc đổi cổng khác.`,
    ]);
  }

  const marker = `--remote-debugging-port=${port}`;
  let sawCommandLine = false;
  for (const pid of listeners) {
    const cmdline = processCommandLine(pid);
    if (cmdline === null) continue;
    sawCommandLine = true;
    if (commandLineHasArgument(cmdline, marker)) return { ok: true, pids: listeners, pid };
  }
  if (!sawCommandLine) return unverifiable("không đọc được dòng lệnh của tiến trình giữ cổng");
  return fail("CDP_OWNER_NOT_LAUNCHED_INSTANCE", [
    `Các tiến trình giữ cổng ${port} (pid ${listeners.join(", ")}) nằm trong cây vừa khởi chạy nhưng không tiến trình nào mang ${marker}.`,
    "Từ chối báo thành công: endpoint phản hồi không phải Chrome CDP vừa khởi chạy.",
    `Cách xử lý: kiểm tra cổng ${port} hoặc đổi sang cổng khác rồi chạy lại.`,
  ]);
}

/** Kiểm tra tiến trình con vừa spawn còn sống không. */
function isChildAlive(child) {
  if (!child || !child.pid) return false;
  if (child.exitCode !== null || child.signalCode !== null) return false;
  try {
    process.kill(child.pid, 0);
    return true;
  } catch {
    return false;
  }
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Chỉ dừng đúng cây tiến trình vừa spawn; không gọi killChrome toàn cục. */
function terminateLaunchTree(rootPid) {
  if (!Number.isInteger(rootPid) || rootPid <= 0) return;
  if (PLATFORM === "win32") {
    try {
      execSync(`taskkill /F /T /PID ${rootPid}`, { stdio: "ignore" });
    } catch {}
    return;
  }

  const parents = listProcessParents();
  const tree = [];
  if (parents) {
    for (const pid of parents.keys()) {
      if (pid !== process.pid && isInProcessTree(pid, rootPid, parents)) tree.push(pid);
    }
  }
  if (!tree.includes(rootPid)) tree.push(rootPid);

  // Dừng tiến trình con trước, tiến trình cha sau.
  const depth = (pid) => {
    let current = pid;
    for (let hops = 0; hops < 64; hops++) {
      if (current === rootPid) return hops;
      const next = parents?.get(current);
      if (!next || next === current) return -1;
      current = next;
    }
    return -1;
  };
  tree.sort((left, right) => depth(right) - depth(left));
  for (const pid of tree) {
    try { process.kill(pid, "SIGTERM"); } catch {}
  }
  sleepSync(200);
  for (const pid of tree) {
    if (!isPidAlive(pid)) continue;
    try { process.kill(pid, "SIGKILL"); } catch {}
  }
}

/** Sao chép file an toàn (bỏ qua ENOENT; cảnh báo với lỗi khác). */
function copyFileSafe(src, dest) {
  try {
    fs.copyFileSync(src, dest);
    return true;
  } catch (e) {
    if (e.code !== "ENOENT") {
      warn(`Sao chép thất bại: ${src} -> ${dest} (${e.code || e.message})`);
    }
    return false;
  }
}

/** Sao chép thư mục đệ quy */
function copyDirRecursive(src, dest) {
  fs.cpSync(src, dest, { recursive: true, force: true });
}

/** Xóa thư mục đệ quy */
function rmDirSafe(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Làm mới các file liên quan đến phiên đăng nhập trên nhánh cập nhật tăng dần. */
function refreshAuthFiles(srcDefault, destDefault) {
  const bases = [
    "Cookies",
    "Login Data",
    "Login Data For Account",
    "Web Data",
    path.join("Network", "Cookies"),
  ];
  const suffixes = ["", "-journal", "-wal", "-shm"];
  let copied = 0;
  for (const base of bases) {
    for (const suffix of suffixes) {
      const rel = `${base}${suffix}`;
      const src = path.join(srcDefault, rel);
      if (!fs.existsSync(src)) continue;
      const dest = path.join(destDefault, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (copyFileSafe(src, dest)) copied++;
    }
  }
  return copied;
}

/** Xóa khóa singleton của Chrome để tránh lỗi khởi chạy sau khi tắt đột ngột. */
function clearSingletonLocks(profileDir) {
  const names = ["SingletonLock", "SingletonCookie", "SingletonSocket"];
  for (const n of names) {
    try { fs.unlinkSync(path.join(profileDir, n)); } catch {}
  }
}

/** Chờ danh sách PID Chrome trống. */
function waitForChromeExit(config, maxMs = 8000, stepMs = 500) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (config.listChromePids().length === 0) return true;
    sleepSync(stepMs);
  }
  return false;
}

/** Hỏi xác nhận y/N ở chế độ TTY. */
function promptYesNo(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(/^y(es)?$/i.test((answer || "").trim()));
    });
  });
}

// ---------------------------------------------------------------------------
// Chế độ detect-only
// ---------------------------------------------------------------------------

async function runDetectOnly(config) {
  const version = await probeCDP(CDP_PORT);
  if (version) {
    log("CDP_STATUS=ready");
    log(`CDP_URL=http://127.0.0.1:${CDP_PORT}/json/version`);
    try {
      const obj = JSON.parse(version);
      if (obj.Browser) log(`BROWSER=${obj.Browser}`);
    } catch {}
    process.exit(0);
  }
  log("CDP_STATUS=needs-setup");
  const pids = config.listChromePids();
  if (pids.length > 0) {
    log("CHROME_RUNNING=yes");
    log(`CHROME_PID_COUNT=${pids.length}`);
  } else {
    log("CHROME_RUNNING=no");
  }
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Luồng xin phép: trả true để tiếp tục, false nếu người dùng từ chối
// ---------------------------------------------------------------------------

async function ensureConsentToKill(pids) {
  if (pids.length === 0) return true;
  if (ARGS.flags.yes) return true;

  // Chế độ không TTY: không âm thầm tắt tiến trình mà báo rõ mã NEEDS_CONSENT.
  if (!process.stdin.isTTY) {
    err(`NEEDS_CONSENT: ${pids.length} tiến trình Chrome đang chạy sẽ bị đóng.`);
    err("Truyền --yes để xác nhận (sau khi hỏi người dùng), hoặc tự đóng Chrome trước.");
    process.exit(3);
  }

  warn(`Phát hiện ${pids.length} tiến trình Chrome đang chạy.`);
  warn("Tiếp tục sẽ đóng chúng, công việc chưa lưu trong Chrome thường có thể bị mất.");
  return promptYesNo("Tiếp tục? [y/N] ");
}

// ---------------------------------------------------------------------------
// Luồng chính
// ---------------------------------------------------------------------------

async function main() {
  const config = getConfig();
  const debugProfile = path.join(os.homedir(), "chrome-debug-profile");

  // 1) Tìm file thực thi Chrome
  const chromePath = config.findChrome();

  // detect-only: không thay đổi trạng thái
  if (ARGS.flags.detectOnly) {
    if (!chromePath) {
      log("CDP_STATUS=needs-setup");
      log("CHROME_INSTALLED=no");
      process.exit(0);
    }
    return runDetectOnly(config);
  }

  log("=== Chuẩn bị môi trường Chrome CDP ===");
  log(`Nền tảng: ${PLATFORM} | Cổng CDP: ${CDP_PORT} | profile: ${ARGS.profile}`);
  if (!chromePath) {
    err("Không tìm thấy Google Chrome. Hãy đảm bảo đã cài đặt.");
    err(`Các đường dẫn đã tìm: ${JSON.stringify(config.chromePaths, null, 2)}`);
    process.exit(1);
  }
  log(`Đường dẫn Chrome: ${chromePath}`);

  // 2) dry-run: in kế hoạch trước mọi tác dụng phụ
  const defaultProfile = path.join(config.profileDir, ARGS.profile);
  const hasProfile = fs.existsSync(defaultProfile);

  if (ARGS.flags.dryRun) {
    const cdpAlive = !!(await probeCDP(CDP_PORT));
    const tcpOccupied = await probeTcp(CDP_PORT);
    const willReuse = cdpAlive && !ARGS.flags.reset && !ARGS.profileExplicit;
    const cdpNote = !tcpOccupied
      ? "Chưa lắng nghe"
      : !cdpAlive
        ? "Có lắng nghe TCP nhưng không phải CDP khỏe (chạy thật sẽ dừng trước khi đụng profile)"
      : willReuse
        ? "Đã sẵn sàng (chạy thật sẽ tái sử dụng ngay)"
        : "Đã sẵn sàng (nhưng có truyền --reset/--profile nên sẽ dựng lại, không tái sử dụng)";
    log(`Chrome profile: ${defaultProfile} (${hasProfile ? "tồn tại" : "không tồn tại"})`);
    log(`Cổng CDP ${CDP_PORT}: ${cdpNote}`);
    const runningPids = config.listChromePids();
    log(`Phát hiện ${runningPids.length} tiến trình Chrome`);
    log("\n--- Chế độ dry-run: chỉ in thao tác, không thực thi ---");
    if (willReuse) {
      log("0. CDP đã sẵn sàng, chạy thật sẽ tái sử dụng và thoát 0 (các bước dưới chỉ tham khảo)");
    } else if (cdpAlive) {
      log("0. CDP đã sẵn sàng, nhưng có truyền --reset/--profile: chạy thật sẽ dựng lại theo các bước sau");
    }
    let stepNo = 0;
    const step = (msg) => log(`${++stepNo}. ${msg}`);
    if (runningPids.length > 0) {
      step(`${ARGS.flags.yes ? "(Đã đồng ý) " : "Sau khi xin phép, "}đóng ${runningPids.length} tiến trình Chrome`);
    } else {
      step("Không có tiến trình Chrome nào cần đóng");
    }
    step(`Kiểm tra TCP xác nhận cổng ${CDP_PORT} đã rảnh (nếu vẫn bị chiếm thì hủy ngay)`);
    if (ARGS.flags.reset) step(`Xóa ${debugProfile}`);
    if (hasProfile) {
      step(`Sao chép profile: ${defaultProfile} -> ${debugProfile}/Default`);
    } else {
      step("⚠️ Không có profile người dùng, sẽ khởi chạy bằng profile trống");
    }
    step("Dọn SingletonLock / SingletonCookie / SingletonSocket");
    step("Khởi chạy Chrome (chỉ lắng nghe 127.0.0.1, kèm --remote-allow-origins=*, --no-first-run...)");
    step(
      `Xác minh http://127.0.0.1:${CDP_PORT}/json/version đến từ đúng tiến trình vừa khởi chạy` +
        " (định danh mới + tiến trình còn sống + chủ cổng thuộc cây tiến trình)"
    );
    ok("Hoàn tất dry-run.");
    process.exit(0);
  }

  // 3) Nếu CDP đã sẵn sàng và không truyền --reset / --profile tường minh thì tái sử dụng.
  const existing = await probeCDP(CDP_PORT);
  const portWasListening = await probeTcp(CDP_PORT);
  if (existing) {
    if (!ARGS.flags.reset && !ARGS.profileExplicit) {
      ok("CDP đã sẵn sàng, tái sử dụng Chrome hiện tại.");
      log(existing.split("\n").slice(0, 5).join("\n"));
      process.exit(0);
    }
    const requested = ARGS.flags.reset ? "--reset" : `--profile ${ARGS.profile}`;
    warn(`Cổng CDP ${CDP_PORT} đang lắng nghe nhưng có truyền ${requested}: không tái sử dụng, sẽ đóng Chrome hiện tại để dựng lại debug profile.`);
  }
  const staleIdentity = cdpIdentity(existing);

  if (!hasProfile) {
    err(`Không tìm thấy Chrome profile: ${defaultProfile}`);
    err("Hãy đảm bảo đã cài và mở Google Chrome ít nhất một lần, hoặc dùng --profile <name> để chỉ định profile khác.");
    process.exit(1);
  }

  // 4) Xin phép trước khi đóng Chrome
  const runningPids = config.listChromePids();
  const consented = await ensureConsentToKill(runningPids);
  if (!consented) {
    err("Người dùng đã từ chối, hủy thao tác.");
    process.exit(2);
  }

  // 5) Đóng các tiến trình Chrome hiện tại
  if (runningPids.length > 0) {
    log(`Đang dừng ${runningPids.length} tiến trình Chrome...`);
    config.killChrome();
    if (!waitForChromeExit(config, 6000)) {
      warn("Sau lượt kill đầu vẫn còn tiến trình Chrome, thử lại...");
      config.killChrome();
      waitForChromeExit(config, 4000);
    }
    const remain = config.listChromePids();
    if (remain.length > 0) {
      err(`Vẫn còn ${remain.length} tiến trình Chrome chưa thoát, đã hủy.`);
      err("Chưa xóa hay sửa debug profile và chưa khởi chạy Chrome mới.");
      process.exit(1);
    } else {
      ok("Chrome đã thoát.");
    }
  }

  // 5.5) Chốt an toàn cứng: cổng phải thực sự trống trước khi động vào profile.
  const graceMs = runningPids.length > 0 ? 8000 : 1000;
  if (!(await waitForPortFree(CDP_PORT, graceMs))) {
    const remain = config.listChromePids();
    err(
      existing
        ? `Phiên Chrome cũ trên cổng CDP ${CDP_PORT} vẫn đang phản hồi, đã hủy.`
        : `Cổng CDP ${CDP_PORT} vẫn đang bị chiếm chưa giải phóng, đã hủy.`
    );
    if (remain.length > 0) {
      err(`Nguyên nhân: ${remain.length} tiến trình Chrome chưa thoát (kill không hiệu lực hoặc bị treo).`);
    } else if (runningPids.length === 0) {
      err("Nguyên nhân: cổng bị tiến trình không xác định chiếm dụng — không tìm thấy tiến trình Chrome nào để đóng.");
    } else {
      err("Nguyên nhân: Chrome đã thoát nhưng vẫn còn tiến trình khác giữ cổng.");
    }
    const holder = describePortHolder(CDP_PORT);
    if (holder) err(`Tiến trình chiếm cổng: ${holder}`);
    err("Chưa xóa hay sửa debug profile và chưa khởi chạy Chrome mới.");
    err(`Cách xử lý: tự đóng tiến trình đang chiếm cổng ${CDP_PORT} rồi chạy lại, hoặc đổi cổng khác (node setup-cdp-chrome.js <cong-khac> ...).`);
    process.exit(1);
  }
  if (portWasListening) {
    ok(`Cổng CDP ${CDP_PORT} đã được giải phóng.`);
  }

  // 6) --reset: xóa sạch debug profile
  if (ARGS.flags.reset) {
    log(`Đang xóa debug profile: ${debugProfile}`);
    rmDirSafe(debugProfile);
  }

  // 7) Sao chép / làm mới profile
  const debugDefault = path.join(debugProfile, "Default");
  const srcLocalState = path.join(config.profileDir, "Local State");
  if (!fs.existsSync(debugDefault)) {
    log("Đang sao chép Chrome profile sang thư mục debug...");
    fs.mkdirSync(debugProfile, { recursive: true });
    try { fs.chmodSync(debugProfile, 0o700); } catch {}
    if (fs.existsSync(srcLocalState)) {
      copyFileSafe(srcLocalState, path.join(debugProfile, "Local State"));
    }
    copyDirRecursive(defaultProfile, debugDefault);
    ok(`Đã sao chép profile tới: ${debugProfile}`);
  } else {
    log("debug profile đã tồn tại, đang làm mới các file phiên đăng nhập...");
    try { fs.chmodSync(debugProfile, 0o700); } catch {}
    if (fs.existsSync(srcLocalState)) {
      copyFileSafe(srcLocalState, path.join(debugProfile, "Local State"));
    }
    const n = refreshAuthFiles(defaultProfile, debugDefault);
    ok(`Đã làm mới ${n} file phiên đăng nhập`);
  }

  // 8) Xóa khóa singleton
  clearSingletonLocks(debugProfile);

  // 9) Khởi chạy Chrome ở chế độ CDP
  log(`Đang khởi chạy Chrome ở chế độ CDP (cổng ${CDP_PORT})...`);
  const chromeArgs = [
    "--remote-debugging-address=127.0.0.1",
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${debugProfile}`,
    "--remote-allow-origins=*",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=ChromeWhatsNewUI",
  ];
  const child = spawn(chromePath, chromeArgs, { detached: true, stdio: "ignore" });
  const childPid = child.pid;
  let spawnError = null;
  child.on("error", (e) => { spawnError = e; });
  child.unref();

  /** Dọn dẹp nếu kiểm tra sau khi khởi chạy thất bại (chỉ dọn cây tiến trình vừa spawn). */
  function abortAfterLaunch(reasons) {
    for (const line of reasons) err(line);
    err("Đang dọn dẹp tiến trình Chrome vừa khởi chạy...");
    terminateLaunchTree(childPid);
    process.exit(1);
  }

  // 10) Chờ khởi chạy và xác minh 4 điều kiện sở hữu endpoint
  log("Đang chờ Chrome khởi động...");
  let identityMisses = 0;
  for (let i = 1; i <= 15; i++) {
    sleepSync(2000);
    if (spawnError) {
      abortAfterLaunch([`Khởi chạy Chrome thất bại: ${spawnError.message}`]);
    }
    const version = await probeCDP(CDP_PORT);
    if (version) {
      const identity = cdpIdentity(version);
      if (identity === null) {
        if (++identityMisses < 3) {
          log(`   Cổng đã phản hồi nhưng chưa lấy được định danh phiên, thử lại ${identityMisses}/3...`);
          continue;
        }
        abortAfterLaunch([
          `CDP_IDENTITY_UNVERIFIABLE: Cổng ${CDP_PORT} có phản hồi HTTP nhưng /json/version không có webSocketDebuggerUrl.`,
          "Từ chối báo thành công: không lấy được định danh thì không thể chứng minh đây là phiên mới khởi chạy.",
          `Cách xử lý: kiểm tra cổng ${CDP_PORT} đúng là endpoint CDP của Chrome hoặc đổi cổng khác rồi chạy lại.`,
        ]);
      }
      if (staleIdentity && identity === staleIdentity) {
        abortAfterLaunch([
          `Cổng ${CDP_PORT} vẫn trả lời bằng phiên cũ trước khi dựng lại (${identity}), không phải Chrome mới.`,
          "Từ chối báo thành công.",
        ]);
      }
      if (!isChildAlive(child)) {
        const holder = describePortHolder(CDP_PORT);
        abortAfterLaunch([
          `Cổng ${CDP_PORT} có phản hồi CDP nhưng tiến trình Chrome vừa khởi chạy (pid ${childPid}) đã thoát.`,
          "Từ chối báo thành công: endpoint này không thuộc lần khởi chạy vừa rồi.",
          ...(holder ? [`Tiến trình chiếm cổng: ${holder}`] : []),
          `Cách xử lý: kiểm tra cổng ${CDP_PORT} có bị tiến trình khác chiếm không hoặc đổi cổng khác rồi chạy lại.`,
        ]);
      }
      const owner = verifyPortOwnedByLaunch(CDP_PORT, childPid);
      if (!owner.ok) abortAfterLaunch(owner.lines);
      ok(`Đã khởi chạy Chrome ở chế độ CDP thành công (cổng ${CDP_PORT})`);
      log(version.split("\n").slice(0, 5).join("\n"));
      process.exit(0);
    }
    log(`   Thử lần ${i}/15...`);
  }

  // 11) Dọn dẹp khi hết thời gian chờ
  err("Không thể khởi chạy Chrome CDP trong vòng 30 giây.");
  err("Đang dọn dẹp tiến trình Chrome vừa khởi chạy...");
  terminateLaunchTree(childPid);
  err("Nguyên nhân có thể:");
  err("  - Chrome không hỗ trợ --remote-debugging-port");
  err(`  - Cổng ${CDP_PORT} đã bị tiến trình khác chiếm`);
  err("  - Thư mục debug profile bị hỏng (thử chạy lại với --reset)");
  process.exit(1);
}

main().catch((e) => {
  err(`Khởi chạy thất bại: ${e.message}`);
  process.exit(1);
});

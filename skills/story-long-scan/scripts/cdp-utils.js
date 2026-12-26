/**
 * Hàm tiện ích CDP — thư viện dùng chung cho các script thu thập bảng xếp hạng
 *
 * Cách dùng:
 *   const { ab, sleep, evalJSON, evalJSONBase64, scrollLoad, getArg, safeStr, localDateStamp } = require("./cdp-utils");
 *
 * Điều kiện trước:
 *   node {SKILL_DIR}/browser-cdp/scripts/setup-cdp-chrome.js 9222
 */

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

/**
 * Trên Windows, `agent-browser` là npm shim (agent-browser.cmd/.ps1) chuyển tiếp
 * sang file thực thi thật. Node từ chối execFile trực tiếp file `.cmd` không qua shell
 * (CVE-2024-27980), còn chạy qua shell dễ làm hỏng mảng argv. Vì vậy đọc file `.cmd`
 * để lấy chương trình gốc và gọi trực tiếp không qua shell.
 */
function resolveWindowsAgentBrowser(argv) {
  const dirs = String(process.env.PATH || "").split(path.delimiter);
  let cmdPath = null;
  for (const dir of dirs) {
    if (!dir) continue;
    const candidate = path.join(dir, "agent-browser.cmd");
    if (fs.existsSync(candidate)) {
      cmdPath = candidate;
      break;
    }
  }
  if (!cmdPath) return { file: "agent-browser", args: argv };
  const dir = path.dirname(cmdPath);
  const forwardLine =
    fs
      .readFileSync(cmdPath, "utf8")
      .split(/\r?\n/)
      .find((line) => line.includes("%*")) || "";
  const tokens = [...forwardLine.matchAll(/"([^"]*)"/g)]
    .map((m) => m[1])
    .map((t) =>
      t
        .replace(/%~dp0/gi, () => dir + path.sep)
        .replace(/%dp0%/gi, () => dir + path.sep)
    );
  const jsIndex = tokens.findIndex((t) => /\.[cm]?js$/i.test(t));
  if (jsIndex >= 0) {
    return { file: process.execPath, args: [...tokens.slice(jsIndex), ...argv] };
  }
  if (tokens.length > 0) {
    return { file: tokens[0], args: [...tokens.slice(1), ...argv] };
  }
  return { file: "agent-browser", args: argv };
}

/** Tạo cấu hình gọi agent-browser không qua shell. */
function buildAgentBrowserInvocation(port, args, platform = process.platform) {
  const argv = ["--cdp", String(port), ...args.map(String)];
  if (platform !== "win32") {
    return { file: "agent-browser", args: argv };
  }
  return resolveWindowsAgentBrowser(argv);
}

// ---------------------------------------------------------------------------
// Hàm tiện ích agent-browser
// ---------------------------------------------------------------------------

/**
 * Gọi CLI agent-browser
 * @param {number} port - Cổng CDP
 * @param  {...string} args - Tham số agent-browser
 * @returns {string} stdout (đã trim)
 */
function ab(port, ...args) {
  const invocation = buildAgentBrowserInvocation(port, args);
  try {
    return execFileSync(
      invocation.file,
      invocation.args,
      {
        encoding: "utf-8",
        timeout: 20000,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      }
    ).trim();
  } catch (error) {
    const stderr = error && error.stderr ? String(error.stderr).trim() : "";
    const stdout = error && error.stdout ? String(error.stdout).trim() : "";
    const detail = stderr || stdout || (error && error.message) || "lỗi không xác định";
    throw new Error(`agent-browser thất bại: ${detail}`, { cause: error });
  }
}

/** Chờ ms mili giây (đa nền tảng, không phụ thuộc lệnh sleep của hệ thống) */
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function parseJSONResult(raw) {
  if (!raw || raw === "ERR") {
    throw new Error("agent-browser không trả về kết quả JSON");
  }
  try {
    let parsed = JSON.parse(raw);
    if (typeof parsed === "string") {
      try { parsed = JSON.parse(parsed); } catch {}
    }
    return parsed;
  } catch (error) {
    throw new Error(`agent-browser trả về JSON không hợp lệ: ${String(raw).slice(0, 160)}`, {
      cause: error,
    });
  }
}

/** Thực thi JS trong trình duyệt qua base64 (-b) để tránh lỗi escape dòng lệnh, rồi parse JSON. */
function evalJSON(port, js) {
  return evalJSONBase64(port, js);
}

/** Thực thi JS phức tạp qua tham số base64 của agent-browser. */
function evalJSONBase64(port, js) {
  const encoded = Buffer.from(String(js), "utf8").toString("base64");
  return parseJSONResult(ab(port, "eval", "-b", encoded));
}

/**
 * Chèn giá trị an toàn vào chuỗi eval của trình duyệt bằng JSON.stringify.
 * @param {*} val - Giá trị cần chèn
 * @returns {string} Chuỗi JSON (kèm ngoặc kép)
 */
function safeStr(val) {
  return JSON.stringify(String(val));
}

/**
 * Cuộn trang để tải thêm nội dung
 * @param {number} port - Cổng CDP
 * @param {number} times - Số lần cuộn
 * @param {number} [interval=1000] - Khoảng nghỉ mỗi lần cuộn (ms)
 */
function scrollLoad(port, times, interval = 1000) {
  for (let i = 0; i < times; i++) {
    ab(port, "eval", "window.scrollBy(0, window.innerHeight)");
    sleep(interval);
  }
}

/** Đọc giá trị tham số --xxx */
function getArg(args, name) {
  const i = args.indexOf(name);
  if (i >= 0) return i + 1 < args.length ? args[i + 1] : null;
  const prefix = `${name}=`;
  const inline = args.find((arg) => String(arg).startsWith(prefix));
  return inline === undefined ? null : String(inline).slice(prefix.length);
}

/**
 * Dấu ngày (YYYYMMDD) dùng cho tên file đầu ra, luôn lấy theo ngày lịch địa phương
 * (không dùng toISOString().slice(0,10) vì đó là UTC, có thể lệch ngày).
 * @param {Date} [date] - Mặc định thời điểm hiện tại
 * @returns {string} YYYYMMDD
 */
function localDateStamp(date) {
  const d = date instanceof Date ? date : new Date();
  const y = String(d.getFullYear()).padStart(4, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * Chạy điểm vào scraper và chuyển kết quả rỗng/thiếu thành mã thoát CLI rõ ràng.
 */
function runCli(main, label) {
  Promise.resolve()
    .then(main)
    .then((result) => {
      const outcome = Number.isInteger(result)
        ? { planned: result, written: result, failed: 0, partial: false, partialReasons: [] }
        : result;
      if (!outcome || !Number.isInteger(outcome.written) || outcome.written < 1) {
        throw new Error("không có file đầu ra nào được ghi");
      }
      const failed = Number.isInteger(outcome.failed) ? outcome.failed : 0;
      const planned = Number.isInteger(outcome.planned)
        ? outcome.planned
        : outcome.written + failed;
      const reasons = Array.isArray(outcome.partialReasons)
        ? outcome.partialReasons.filter(Boolean).map(String)
        : [];
      if (outcome.partial || failed > 0) {
        const details = [`đã ghi ${outcome.written}/${planned}`];
        if (failed > 0) details.push(`lỗi ${failed}`);
        details.push(...reasons);
        console.error(`${label} hoàn tất một phần: ${details.join("; ")}`);
        process.exitCode = 2;
      }
    })
    .catch((error) => {
      const message = error && error.message ? error.message : String(error);
      console.error(`${label} thất bại: ${message}`);
      process.exitCode = 1;
    });
}

module.exports = {
  ab,
  sleep,
  evalJSON,
  evalJSONBase64,
  buildAgentBrowserInvocation,
  safeStr,
  scrollLoad,
  getArg,
  localDateStamp,
  runCli,
};

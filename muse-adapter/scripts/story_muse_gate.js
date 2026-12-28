#!/usr/bin/env node
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const HOME = os.homedir();
const DEFAULT_REPO = path.join(HOME, "workspace/repos/vi-story-creator");
const DEFAULT_STORIES = path.join(HOME, "workspace/stories");
const WRAPPER_VERSION = "1.1.0";
const WRAPPER_DIR = path.join(HOME, "workspace/custom-skills/vi_story_creator");
const SETTING_PACKS = new Set([
  "trung-quoc-co-dai",
  "trung-quoc-hien-dai",
  "viet-nam-do-thi-hien-dai",
  "viet-nam-linh-di-dan-gian",
  "viet-nam-lich-su-gia-tuong",
  "viet-nam-dien-van-kinh-doanh",
]);
const ADULT_PACKS = new Set([
  "sac-do-thi-truong-thanh",
  "sac-huyen-huyen-song-tu",
  "sac-ngon-tinh-nong",
  "sac-co-dai-cung-dinh",
  "sac-nu-tan-chu-dong",
  "sac-truyen-ngan",
]);
const R4_TERMS = ["bú cặc", "liếm lồn", "đụ", "chịch", "cặc", "lồn", "buồi", "địt"];
const R3_TERMS = ["song tu", "dương vật", "âm đạo", "cực khoái", "xuất tinh", "thân mật", "ham muốn"];
const EXPECTED_SKILLS = [
  "browser-cdp",
  "story",
  "story-cover",
  "story-deslop",
  "story-import",
  "story-long-analyze",
  "story-long-scan",
  "story-long-write",
  "story-publish",
  "story-review",
  "story-setup",
  "story-short-analyze",
  "story-short-scan",
  "story-short-write",
];
const ROLES = new Set([
  "story-architect",
  "narrative-writer",
  "consistency-checker",
  "character-designer",
  "story-explorer",
  "story-researcher",
  "chapter-extractor",
]);

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      out._.push(arg);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq >= 0) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      out[arg.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      out[arg.slice(2)] = true;
    }
  }
  return out;
}

function expand(p) {
  if (!p) return p;
  if (p === "~") return HOME;
  if (p.startsWith("~/")) return path.join(HOME, p.slice(2));
  return path.resolve(p);
}

function repoDir(args) {
  return expand(args.repo || process.env.VI_STORY_CREATOR_REPO || DEFAULT_REPO);
}

function storiesDir(args) {
  return expand(args.stories || process.env.VI_STORY_STORIES_DIR || DEFAULT_STORIES);
}

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function readText(p) {
  return fs.readFileSync(p, "utf8");
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  return {
    status: typeof result.status === "number" ? result.status : 2,
    stdout: result.stdout || "",
    stderr: result.stderr || "",
    error: result.error ? String(result.error.message || result.error) : null,
  };
}

function check(id, ok, message, severity = "blocking") {
  return { id, ok: Boolean(ok), severity, message };
}

function finish(args, result) {
  const exitCode = result.status === "pass" ? 0 : result.status === "review" ? 3 : 2;
  if (args.json) {
    console.log(JSON.stringify({ ...result, exit_code: exitCode }, null, 2));
  } else {
    console.log(`${result.command}: ${result.status}`);
    for (const item of result.checks || []) {
      const mark = item.ok ? "OK" : item.severity === "warning" ? "WARN" : "FAIL";
      console.log(`- [${mark}] ${item.message}`);
    }
    for (const line of result.notes || []) console.log(`- ${line}`);
    if (result.output_file) console.log(`- Gói việc: ${result.output_file}`);
  }
  process.exitCode = exitCode;
  return result;
}

function statusFromChecks(checks) {
  if (checks.some((c) => !c.ok && c.severity === "blocking")) return "fail";
  if (checks.some((c) => !c.ok && c.severity === "warning")) return "review";
  return "pass";
}

function resolveProject(args) {
  if (args.project) return expand(args.project);
  const stories = storiesDir(args);
  let book = args.book;
  if (!book) {
    const activeFile = path.join(stories, ".active-book");
    if (exists(activeFile)) book = readText(activeFile).trim().split(/\r?\n/)[0].trim();
  }
  if (!book) throw new Error("Chưa xác định được sách: thiếu --project, --book hoặc .active-book");
  return path.isAbsolute(book) ? book : path.join(stories, book);
}

function bookConfig(project) {
  const file = path.join(project, "thiet-lap/dinh-vi-the-loai.md");
  const text = exists(file) ? readText(file) : "";
  const EMPTY_PACK_VALUES = new Set(["không chọn", "không", "chưa chọn", "none", "null", "n/a", "na", "-"]);
  const pick = (label) => {
    const match = text.match(new RegExp(`^-\\s*${label}:\\s*(.+)$`, "mi"));
    if (!match) return null;
    const value = match[1].trim();
    return EMPTY_PACK_VALUES.has(value.toLowerCase()) ? null : value;
  };
  const ratingRaw = pick("Mức trưởng thành") || "R1";
  const ratingMatch = ratingRaw.match(/R([0-4])/i);
  return {
    genre_pack: pick("Gói thể loại tham chiếu"),
    setting_pack: pick("Gói bối cảnh tham chiếu") || "trung-quoc-co-dai",
    adult_pack: pick("Gói trưởng thành tham chiếu"),
    rating: ratingMatch ? Number(ratingMatch[1]) : 1,
    language_register: pick("Thanh ngôn ngữ") || "gợi cảm",
  };
}

function configChecks(project) {
  const config = bookConfig(project);
  const checks = [];
  const settingKnown = SETTING_PACKS.has(config.setting_pack);
  const settingFile = path.join(
    WRAPPER_DIR,
    "references/setting-styles",
    `${config.setting_pack}.md`,
  );
  checks.push(
    check(
      "setting-pack",
      settingKnown && (config.setting_pack.startsWith("trung-quoc-") || exists(settingFile)),
      settingKnown
        ? `Gói bối cảnh: ${config.setting_pack}`
        : `Gói bối cảnh chưa hỗ trợ: ${config.setting_pack}`,
      settingKnown ? "blocking" : "warning",
    ),
  );
  if (config.adult_pack) {
    const adultFile = path.join(
      WRAPPER_DIR,
      "references/adult-styles",
      `${config.adult_pack}.md`,
    );
    checks.push(
      check(
        "adult-pack",
        ADULT_PACKS.has(config.adult_pack) && exists(adultFile),
        `Gói trưởng thành: ${config.adult_pack} (R${config.rating}, ${config.language_register})`,
      ),
    );
  } else {
    checks.push(
      check("adult-pack", true, `Mức trưởng thành: R${config.rating} (${config.language_register})`),
    );
  }
  return { config, checks };
}

function adultChecks(project, file) {
  const { config } = configChecks(project);
  const text = readText(file).toLowerCase();
  const checks = [];
  const termHit = (term) =>
    new RegExp(`(?<![\\p{L}])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text);
  const r4Hits = R4_TERMS.filter(termHit);
  const r3Hits = R3_TERMS.filter(termHit);
  checks.push(
    check(
      "adult-rating",
      !(r4Hits.length && config.rating < 4) && !(r3Hits.length && config.rating < 2),
      r4Hits.length
        ? `Ngôn ngữ sex trực diện R4: ${r4Hits.join(", ")}; sách chốt R${config.rating}`
        : r3Hits.length
          ? `Dấu hiệu sắc R2-R3: ${r3Hits.join(", ")}; sách chốt R${config.rating}`
          : `Không thấy dấu hiệu vượt mức R${config.rating}`,
      r4Hits.length && config.rating < 4 ? "blocking" : "warning",
    ),
  );
  if (config.rating >= 2) {
    const charDir = path.join(project, "thiet-lap/nhan-vat");
    const minors = listFiles(charDir, /\.md$/).filter((name) => {
      const body = readText(path.join(charDir, name));
      const ages = [...body.matchAll(/(?:tuổi\s*[:：]?\s*(\d+)|(\d+)\s*tuổi)/gi)]
        .map((match) => Number(match[1] || match[2]));
      return ages.some((age) => age < 18);
    });
    checks.push(
      check(
        "adult-age",
        minors.length === 0,
        minors.length
          ? `Sách R${config.rating} có nhân vật dưới 18 (${minors.join(", ")}); xác nhận họ không tham gia cảnh tình cảm/tình dục`
          : "Không thấy hồ sơ nhân vật dưới 18",
        "warning",
      ),
    );
    const explicitParagraphs = text
      .split(/\n\s*\n/)
      .filter((p) => [...R4_TERMS, ...R3_TERMS].some((term) => p.includes(term)));
    if (explicitParagraphs.length) {
      const minorNames = listFiles(charDir, /\.md$/)
        .map((name) => {
          const body = readText(path.join(charDir, name));
          const ages = [...body.matchAll(/(?:tuổi\s*[:：]?\s*(\d+)|(\d+)\s*tuổi)/gi)]
            .map((match) => Number(match[1] || match[2]));
          const heading = body.match(/^#\s+(?:Nhân vật[:\s]*)?(.+)$/m);
          const shortName = heading ? heading[1].trim().split(/\s+/).pop() : null;
          return ages.some((age) => age < 18) && shortName ? shortName.toLowerCase() : null;
        })
        .filter(Boolean);
      const minorInScene = minorNames.filter((name) =>
        explicitParagraphs.some((p) => p.includes(name)),
      );
      checks.push(
        check(
          "adult-participants",
          minorInScene.length === 0,
          minorInScene.length
            ? `Nhân vật dưới 18 xuất hiện trong đoạn thân mật: ${minorInScene.join(", ")}`
            : "Không thấy nhân vật dưới 18 trong đoạn thân mật",
          minorInScene.length ? "blocking" : "warning",
        ),
      );
      const consentMarkers = [
        "đồng ý", "gật đầu", "muốn", "tiếp tục", "đừng dừng", "chịu", "tự nguyện",
        "ranh giới", "điều kiện", "không được", "dừng lại", "thỏa thuận",
      ];
      const hasConsent = consentMarkers.some((marker) => text.includes(marker));
      checks.push(
        check(
          "adult-consent",
          hasConsent,
          hasConsent
            ? "Có dấu hiệu đồng thuận/ranh giới trong chương"
            : "Chương có đoạn thân mật nhưng không thấy dấu hiệu đồng thuận/ranh giới; tổng biên phải xác nhận",
          "warning",
        ),
      );
    }
  }
  // Rà logic tình tiết và đồng bộ xưng hô (bài học rà soát Chương 1 Trường Sinh + cụm 1-10 Nứt Mạch).
  const ancient = /co-dai|lich-su/.test(config.setting_pack || "");
  const modernPronouns = ancient ? (text.match(/["“][^"”]*\btôi\b[^"”]*["”]/g) || []).length : 0;
  const narrationOnly = text.replace(/["“][^"”\n]*["”]/g, " ");
  const modernNarrationHits = ancient
    ? (narrationOnly.match(/(?<![\p{L}])(?:anh ấy|cô ấy|cậu ấy|chị ấy|anh)(?![\p{L}])/gu) || []).length
    : 0;
  const pronounNotes = [];
  if (modernPronouns > 0) pronounNotes.push(`thoại dùng "tôi" ${modernPronouns} chỗ`);
  if (modernNarrationHits >= 3) {
    pronounNotes.push(`lời kể cổ đại dùng đại từ hiện đại ("anh"/...) ${modernNarrationHits} chỗ; cân nhắc hắn/y/tên riêng`);
  }
  checks.push(
    check(
      "pronoun-register",
      pronounNotes.length === 0,
      pronounNotes.length
        ? `Xưng hô lệch bối cảnh cổ đại: ${pronounNotes.join("; ")}`
        : "Xưng hô hợp bối cảnh",
      "warning",
    ),
  );
  const convenient = text.match(/bỏ quên[^.]{0,60}(sổ|bằng chứng|thư|khế|ấn)/g) || [];
  checks.push(
    check(
      "convenient-evidence",
      convenient.length === 0,
      convenient.length
        ? `Phản diện bỏ quên bằng chứng quá tiện lợi: ${convenient.join("; ")}`
        : "Không thấy bằng chứng bị bỏ quên tiện lợi",
      "warning",
    ),
  );
  const words = text.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const grams = new Map();
  for (let i = 0; i + 5 <= words.length; i += 1) {
    const gram = words.slice(i, i + 5).join(" ");
    grams.set(gram, (grams.get(gram) || 0) + 1);
  }
  const repeated = [...grams.entries()].filter(([, n]) => n >= 3).slice(0, 5);
  checks.push(
    check(
      "repetition",
      repeated.length === 0,
      repeated.length
        ? `Cụm 5 từ lặp từ 3 lần: ${repeated.map(([g, n]) => `"${g}" x${n}`).join("; ")}`
        : "Không thấy cụm 5 từ lặp từ 3 lần",
      "warning",
    ),
  );
  return checks;
}

function chapterNumber(args) {
  const n = Number(args.chapter);
  if (!Number.isInteger(n) || n < 1) throw new Error("Cần --chapter là số nguyên dương");
  return n;
}

function padded(n) {
  return String(n).padStart(3, "0");
}

function doctor(args) {
  const repo = repoDir(args);
  const stories = storiesDir(args);
  const checks = [];
  checks.push(check("repo", exists(path.join(repo, "skills")), `Repo vi-story-creator: ${repo}`));
  checks.push(check("stories", exists(stories), `Thư mục truyện: ${stories}`));
  const missingSkills = EXPECTED_SKILLS.filter(
    (name) => !exists(path.join(repo, "skills", name, "SKILL.md")),
  );
  checks.push(
    check(
      "skills",
      missingSkills.length === 0,
      missingSkills.length
        ? `Thiếu skill: ${missingSkills.join(", ")}`
        : "Đủ 14 skill gốc",
    ),
  );
  const requiredScripts = [
    "skills/story-long-write/scripts/check-outline-contract.js",
    "skills/story-long-write/scripts/tracking_commit.js",
    "skills/story-long-write/scripts/storyctl.js",
    "skills/story-deslop/scripts/check-ai-patterns.js",
    "skills/story-deslop/scripts/check-degeneration.js",
    "skills/story-deslop/scripts/normalize-punctuation.js",
  ];
  const missingScripts = requiredScripts.filter((p) => !exists(path.join(repo, p)));
  checks.push(
    check(
      "scripts",
      missingScripts.length === 0,
      missingScripts.length
        ? `Thiếu script lõi: ${missingScripts.join(", ")}`
        : "Đủ script dàn ý, tracking và khử mùi AI",
    ),
  );
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  checks.push(check("node", nodeMajor >= 18, `Node ${process.versions.node}`));

  if (!args.quick && exists(repo)) {
    for (const [id, script] of [
      ["sync-assets", "scripts/sync-shared-assets.py"],
      ["sync-refs", "scripts/shared-references.py"],
    ]) {
      const result = run("python3", [path.join(repo, script), "check"], { cwd: repo });
      checks.push(
        check(
          id,
          result.status === 0,
          result.status === 0
            ? `${id} đạt`
            : `${id} lỗi: ${(result.stderr || result.stdout).trim().split(/\r?\n/)[0]}`,
        ),
      );
    }
  }

  return finish(args, {
    command: "doctor",
    status: statusFromChecks(checks),
    repo,
    stories,
    checks,
    notes: ["Host: muse; browser-cdp và API key tạo ảnh không nằm trong đường chạy mặc định."],
  });
}

function listFiles(dir, pattern) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((name) => pattern.test(name)).sort();
}

function status(args) {
  const project = resolveProject(args);
  const chapters = listFiles(path.join(project, "chuong"), /^chuong-\d+\.md$/);
  const chapterNumbers = chapters
    .map((name) => Number(name.match(/\d+/)[0]))
    .filter(Number.isInteger);
  const outlines = listFiles(path.join(project, "dan-y"), /^dan-y-chuong-.*\.md$/);
  const tracking = exists(path.join(project, "theo-doi/_tracking-state.json"));
  const sqliteTracking = exists(path.join(project, "theo-doi/story.sqlite3"));
  const hasTracking = tracking || sqliteTracking;
  const sentinel = exists(path.join(project, ".story-muse.json"));
  const checks = [
    check("project", exists(project), `Sách: ${project}`),
    check("sentinel", sentinel, sentinel ? "Đã có dấu hiệu Muse" : "Chưa có .story-muse.json", "warning"),
    check(
      "tracking",
      hasTracking,
      sqliteTracking
        ? tracking
          ? "Tracking đã khởi tạo (SQLite + legacy JSON)"
          : "Tracking đã khởi tạo (SQLite-first)"
        : tracking
          ? "Tracking đã khởi tạo"
          : "Tracking chưa khởi tạo",
      "warning",
    ),
  ];
  const nextChapter = chapterNumbers.length ? Math.max(...chapterNumbers) + 1 : 1;
  return finish(args, {
    command: "status",
    status: statusFromChecks(checks),
    project,
    chapters_written: chapterNumbers,
    next_chapter: nextChapter,
    outline_files: outlines,
    tracking_initialized: hasTracking,
    tracking_mode: sqliteTracking ? "sqlite" : tracking ? "legacy-json" : "none",
    checks,
    notes: [
      `Chương đã chốt trong chuong/: ${chapterNumbers.length}`,
      `Chương tiếp theo dự kiến: ${nextChapter}`,
      `File dàn ý chi tiết: ${outlines.length}`,
    ],
  });
}

function initClaude(args) {
  const stories = storiesDir(args);
  const project = resolveProject(args);
  const repo = repoDir(args);
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(stories, { recursive: true });
  const sentinelPath = path.join(project, ".story-muse.json");
  const previous = exists(sentinelPath)
    ? JSON.parse(readText(sentinelPath))
    : {};
  const sentinel = {
    host: "muse",
    wrapper: "vi_story_creator",
    wrapper_version: WRAPPER_VERSION,
    repo,
    stories_dir: stories,
    book: path.basename(project),
    deployed_at: previous.deployed_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    browser_route: "muse-browser",
    cover_route: "muse-media",
    hooks: "soft-gates",
  };
  fs.writeFileSync(sentinelPath, `${JSON.stringify(sentinel, null, 2)}\n`);
  fs.writeFileSync(path.join(stories, ".active-book"), `${path.basename(project)}\n`);
  return finish(args, {
    command: "init-muse",
    status: "pass",
    project,
    checks: [check("sentinel", true, `Đã ghi dấu hiệu Muse cho ${path.basename(project)}`)],
    notes: [`Sách đang hoạt động: ${path.basename(project)}`],
  });
}

function preflight(args) {
  const repo = repoDir(args);
  const project = resolveProject(args);
  const chapter = chapterNumber(args);
  const checks = [];
  checks.push(check("project", exists(project), `Sách: ${project}`));
  checks.push(
    check(
      "genre-positioning",
      exists(path.join(project, "thiet-lap/dinh-vi-the-loai.md")),
      "Có định vị thể loại",
    ),
  );
  checks.push(
    check(
      "voice",
      exists(path.join(project, "thiet-lap/van-phong.md")),
      "Có văn phong của sách",
    ),
  );

  const outlineScript = path.join(
    repo,
    "skills/story-long-write/scripts/check-outline-contract.js",
  );
  const outline = run(
    "node",
    [outlineScript, "--json", "--project", project, "--chapter", String(chapter)],
    { cwd: repo },
  );
  let outlineOk = outline.status === 0;
  let outlineMessage = `Dàn ý chi tiết chương ${chapter} đạt kiểm tra`;
  try {
    const parsed = JSON.parse(outline.stdout);
    outlineOk = outlineOk && parsed.ok !== false && !(parsed.hard_failures || []).length;
    if (!outlineOk) outlineMessage = `Dàn ý chi tiết chương ${chapter} chưa đạt kiểm tra`;
  } catch {
    outlineOk = false;
    outlineMessage = `Không đọc được kết quả kiểm tra dàn ý chương ${chapter}`;
  }
  checks.push(check("outline", outlineOk, outlineMessage));

  const trackingState = path.join(project, "theo-doi/_tracking-state.json");
  const sqliteDb = path.join(project, "theo-doi/story.sqlite3");
  if (exists(sqliteDb)) {
    checks.push(
      check(
        "tracking",
        true,
        exists(trackingState)
          ? "Tracking SQLite-first (khuyến nghị bỏ _tracking-state.json trùng lặp)"
          : "Tracking SQLite-first (theo-doi/story.sqlite3)",
      ),
    );
  } else if (exists(trackingState)) {
    const tracking = run(
      "node",
      [
        path.join(repo, "skills/story-long-write/scripts/tracking_commit.js"),
        "check",
        "--project",
        project,
      ],
      { cwd: repo },
    );
    checks.push(
      check(
        "tracking",
        tracking.status === 0,
        tracking.status === 0
          ? "Tracking nhất quán"
          : `Tracking cần sửa trước khi viết: ${(tracking.stderr || tracking.stdout).trim().split(/\r?\n/)[0]}`,
      ),
    );
  } else {
    checks.push(
      check(
        "tracking",
        false,
        chapter === 1
          ? "Tracking chưa khởi tạo; chạy longform.cli init story.sqlite3 hoặc tracking legacy trước khi commit Chương 1"
          : "Tracking chưa khởi tạo nhưng đã qua Chương 1",
        chapter === 1 ? "warning" : "blocking",
      ),
    );
  }

  checks.push(...configChecks(project).checks);

  const arcFiles = listFiles(path.join(project, "dan-y"), /^dan-y-arc-.*\.md$/);
  if (arcFiles.length) {
    const arcBody = readText(path.join(project, "dan-y", arcFiles[0]));
    const arcLow = arcBody.toLowerCase();
    const arcWords = (arcBody.match(/\p{L}+/gu) || []).length;
    const pillars = [
      ["Mục tiêu", /mục tiêu|muc tieu/],
      ["Đối lực", /phản diện|phan dien|đối thủ|đối lực|trở lực|xung đột/],
      ["Lời hứa độc giả", /bàn tay vàng|ban tay vang|cơ chế cốt lõi|kim thủ chỉ|lời hứa độc giả|động lực truyện/],
      ["Chuyển biến", /cảnh giới|canh gioi|đột phá|dot pha|thực lực|chuyển biến|bước ngoặt/],
      ["Bản đồ", /bản đồ|ban do|không gian|khong gian|địa bàn/],
      ["Payoff", /payoff|cao trào|cao trao|kết arc|ket arc|phần thưởng/],
    ];
    const missingPillars = pillars.filter(([, re]) => !re.test(arcLow)).map(([name]) => name);
    const arcOk = arcWords >= 80 && missingPillars.length === 0;
    checks.push(
      check(
        "arc-outline-depth",
        arcOk,
        arcOk
          ? `Dàn ý Arc đủ 6 trụ cột (${arcWords} từ)`
          : `Dàn ý Arc còn mỏng (${arcWords} từ)${missingPillars.length ? `; thiếu: ${missingPillars.join(", ")}` : ""}`,
        "warning",
      ),
    );
  }

  const chapterFile = path.join(project, `chuong/chuong-${padded(chapter)}.md`);
  if (exists(chapterFile)) {
    checks.push(
      check(
        "chapter-exists",
        false,
        `Chương ${chapter} đã có trong chuong/; xác nhận đây là sửa chương, không phải viết mới`,
        "warning",
      ),
    );
  }

  return finish(args, {
    command: "preflight",
    status: statusFromChecks(checks),
    project,
    chapter,
    checks,
  });
}

function postflight(args) {
  const repo = repoDir(args);
  const project = resolveProject(args);
  const chapter = chapterNumber(args);
  const file = args.file
    ? expand(args.file)
    : path.join(project, `chuong/chuong-${padded(chapter)}.md`);
  const checks = [check("chapter-file", exists(file), `File chương: ${file}`)];
  if (!exists(file)) {
    return finish(args, {
      command: "postflight",
      status: "fail",
      project,
      chapter,
      file,
      checks,
    });
  }

  const wordcount = run(
    "node",
    [
      path.join(repo, "skills/story-long-write/scripts/storyctl.js"),
      "wordcount",
      "measure",
      "--file",
      file,
      "--chapter",
      String(chapter),
    ],
    { cwd: repo },
  );
  let visibleWords = null;
  try {
    visibleWords = JSON.parse(wordcount.stdout).actual;
  } catch {
    visibleWords = null;
  }
  checks.push(
    check(
      "wordcount",
      wordcount.status === 0 && Number.isInteger(visibleWords),
      visibleWords ? `Độ dài: ${visibleWords} từ hiển thị` : "Không đo được độ dài chương",
    ),
  );

  const ai = run(
    "node",
    [
      path.join(repo, "skills/story-deslop/scripts/check-ai-patterns.js"),
      "--mode=long",
      "--json",
      "--fail-on=blocking",
      file,
    ],
    { cwd: repo },
  );
  let findings = [];
  try {
    findings = JSON.parse(ai.stdout).findings || [];
  } catch {
    findings = [];
  }
  const blocking = findings.filter((f) => f.severity === "blocking").length;
  const review = findings.filter((f) => f.severity === "review_required").length;
  const advisory = findings.filter((f) => f.severity === "advisory").length;
  checks.push(
    check(
      "ai-patterns",
      ai.status === 0 && blocking === 0,
      `Mùi AI: blocking=${blocking}, cần rà=${review}, cảnh báo=${advisory}`,
      blocking ? "blocking" : review || advisory ? "warning" : "blocking",
    ),
  );
  if (review || advisory) {
    const item = checks[checks.length - 1];
    item.ok = false;
    item.severity = "warning";
  }

  const degeneration = run(
    "node",
    [path.join(repo, "skills/story-deslop/scripts/check-degeneration.js"), file],
    { cwd: repo },
  );
  checks.push(
    check(
      "degeneration",
      degeneration.status === 0,
      degeneration.status === 0
        ? "Không thấy thoái hóa văn bản"
        : `Thoái hóa văn bản cần sửa: ${(degeneration.stdout || degeneration.stderr).trim().split(/\r?\n/)[0]}`,
    ),
  );

  const punctuation = run(
    "node",
    [
      path.join(repo, "skills/story-deslop/scripts/normalize-punctuation.js"),
      "--check",
      file,
    ],
    { cwd: repo },
  );
  checks.push(
    check(
      "punctuation",
      punctuation.status === 0,
      punctuation.status === 0
        ? "Dấu câu đạt"
        : `Dấu câu cần chuẩn hóa: ${(punctuation.stdout || punctuation.stderr).trim().split(/\r?\n/)[0]}`,
      punctuation.status === 0 ? "blocking" : "warning",
    ),
  );

  checks.push(...adultChecks(project, file));

  return finish(args, {
    command: "postflight",
    status: statusFromChecks(checks),
    project,
    chapter,
    file,
    config: bookConfig(project),
    visible_words: visibleWords,
    ai_findings: findings,
    checks,
  });
}

function roleBrief(args) {
  const repo = repoDir(args);
  const project = resolveProject(args);
  const role = args.role;
  if (!ROLES.has(role)) throw new Error(`Vai trò không hợp lệ: ${role || "(thiếu)"}`);
  const task = args.task || "Thực hiện đúng vai trò trong dự án truyện hiện tại.";
  const templatePath = path.join(
    repo,
    "skills/story-setup/references/templates/agents",
    `${role}.md`,
  );
  if (!exists(templatePath)) throw new Error(`Thiếu mẫu vai trò: ${templatePath}`);
  const out = args.out
    ? expand(args.out)
    : path.join(
        project,
        ".story/work/muse",
        `${new Date().toISOString().replace(/[:.]/g, "-")}-${role}.md`,
      );
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const body = [
    `# Gói việc Muse: ${role}`,
    "",
    `- Host: muse`,
    `- Repo gốc: ${repo}`,
    `- Thư mục sách: ${project}`,
    `- Nhiệm vụ: ${task}`,
    "",
    "## Ràng buộc Muse",
    "",
    "- Đọc mẫu vai trò bên dưới và chỉ làm đúng phạm vi nhiệm vụ.",
    "- Không dùng browser-cdp, không tái sử dụng profile Chrome, không cần API key tạo ảnh.",
    "- Không sửa file ngoài phạm vi được giao; vai trò chỉ đọc thì không ghi file.",
    "- Trả kết quả kèm bằng chứng kiểm tra; phiên chính Muse là tổng biên nghiệm thu.",
    "- Viết chính văn tuần tự từng chương, tối đa ba chương một lô.",
    "",
    "## Mẫu vai trò gốc",
    "",
    readText(templatePath).trim(),
    "",
  ].join("\n");
  fs.writeFileSync(out, body);
  return finish(args, {
    command: "role-brief",
    status: "pass",
    project,
    role,
    output_file: out,
    checks: [check("role-brief", true, `Đã tạo gói việc ${role}`)],
  });
}

function chapterFiles(project) {
  return listFiles(path.join(project, "chuong"), /^chuong-\d+\.md$/)
    .map((name) => ({ name, n: Number(name.match(/\d+/)[0]) }))
    .sort((a, b) => a.n - b.n);
}

function snapshot(args) {
  const project = resolveProject(args);
  const chapters = chapterFiles(project);
  const last = chapters.length ? chapters[chapters.length - 1].n : 0;
  const out = args.out
    ? expand(args.out)
    : path.join(project, ".story/work/muse", `snapshot-chuong-${padded(last)}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tracking = path.join(project, "theo-doi/_tracking-state.json");
  const body = [
    `# Ảnh chụp trạng thái tới chương ${last}`,
    "",
    `- Sách: ${path.basename(project)}`,
    `- Cấu hình: ${JSON.stringify(bookConfig(project))}`,
    `- Tracking: ${exists(tracking) ? tracking : "chưa khởi tạo"}`,
    "",
    "## Điền trước khi viết arc tiếp theo",
    "",
    "- Năng lực, quan hệ và giới hạn hiện tại:",
    "- Tài nguyên, tiền bạc, vật phẩm quan trọng:",
    "- Quan hệ đang hoạt động, mức thân mật, lời hứa chưa trả:",
    "- Kẻ địch/thế lực đang mở:",
    "- Bí mật độc giả đã biết / nhân vật chưa biết:",
    "- Phục bút chưa thu và chương dự kiến thu:",
    "- Nhân vật biến mất quá lâu cần quay lại hoặc đóng tuyến:",
    "- Mục tiêu đại arc tiếp theo và thay đổi địa vị cuối arc:",
    "",
  ].join("\n");
  fs.writeFileSync(out, body);
  return finish(args, {
    command: "snapshot",
    status: "pass",
    project,
    last_chapter: last,
    output_file: out,
    checks: [check("snapshot", true, `Đã tạo ảnh chụp trạng thái tới chương ${last}`)],
  });
}

function audit(args) {
  const project = resolveProject(args);
  const chapters = chapterFiles(project);
  const checks = [check("chapters", chapters.length > 0, `Chương đã chốt: ${chapters.length}`)];
  const nums = chapters.map((c) => c.n);
  const missing = [];
  for (let n = 1; n <= (nums.length ? Math.max(...nums) : 0); n += 1) {
    if (!nums.includes(n)) missing.push(n);
  }
  checks.push(
    check("sequence", missing.length === 0, missing.length ? `Thiếu chương: ${missing.join(", ")}` : "Dãy chương liên tục", "warning"),
  );
  const recent = chapters.slice(-10);
  const gramCounts = new Map();
  for (const { name } of recent) {
    const words = readText(path.join(project, "chuong", name))
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean);
    const seen = new Set();
    for (let i = 0; i + 5 <= words.length; i += 1) seen.add(words.slice(i, i + 5).join(" "));
    for (const gram of seen) gramCounts.set(gram, (gramCounts.get(gram) || 0) + 1);
  }
  const repeated = [...gramCounts.entries()]
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  checks.push(
    check(
      "cross-chapter-repetition",
      repeated.length === 0,
      repeated.length
        ? `Cụm 5 từ lặp ở từ 3 chương gần nhất: ${repeated.map(([g, n]) => `"${g}" (x${n}ch)`).join("; ")}`
        : "Không thấy cụm 5 từ lặp ở từ 3 chương gần nhất",
      "warning",
    ),
  );
  const snapshots = listFiles(path.join(project, ".story/work/muse"), /^snapshot-chuong-\d+\.md$/);
  checks.push(
    check(
      "snapshot-cadence",
      chapters.length < 50 || snapshots.length > 0,
      snapshots.length ? `Ảnh chụp trạng thái: ${snapshots.length}` : "Chưa có ảnh chụp trạng thái (cần mỗi 50 chương)",
      "warning",
    ),
  );
  const lastChapter = nums.length ? Math.max(...nums) : 0;
  const { rows } = parseLedger(project);
  const overdue = rows.filter((r) => /đang mở/i.test(r.status) && r.due < lastChapter);
  checks.push(
    check(
      "ledger-overdue",
      overdue.length === 0,
      overdue.length
        ? `Phục bút quá hạn trả: ${overdue.map((r) => `${r.id} (hạn ${r.due})`).join(", ")}`
        : rows.length
          ? `Sổ lời hứa ${rows.length} mục, không mục nào quá hạn`
          : "Chưa có sổ lời hứa (theo-doi/so-loi-hua.md)",
      "warning",
    ),
  );
  const charDir = path.join(project, "thiet-lap/nhan-vat");
  const absent = [];
  for (const name of listFiles(charDir, /\.md$/)) {
    const body = readText(path.join(charDir, name));
    const heading = body.match(/^#\s+(?:Nhân vật[:\s]*)?(.+)$/m);
    if (!heading) continue;
    const shortName = heading[1].trim().split(/\s+/).pop();
    let lastSeen = 0;
    for (const { name: chapterName, n } of chapters) {
      if (readText(path.join(project, "chuong", chapterName)).includes(shortName)) lastSeen = n;
    }
    if (lastChapter - lastSeen > 50) absent.push(`${shortName} (lần cuối chương ${lastSeen || "chưa xuất hiện"})`);
  }
  checks.push(
    check(
      "character-absence",
      absent.length === 0,
      absent.length
        ? `Nhân vật vắng mặt trên 50 chương: ${absent.join(", ")}`
        : "Không có nhân vật vắng mặt trên 50 chương",
      "warning",
    ),
  );
  return finish(args, {
    command: "audit",
    status: statusFromChecks(checks),
    project,
    chapters_written: nums,
    checks,
    notes: ["Kiểm toán sâu mỗi 100 chương: phục bút quá hạn, nhân vật biến mất, sức mạnh phình, tuyến quan hệ đứng yên."],
  });
}

function parseLedger(project) {
  const file = path.join(project, "theo-doi/so-loi-hua.md");
  if (!exists(file)) return { file, rows: [] };
  const rows = [];
  for (const line of readText(file).split(/\r?\n/)) {
    const cells = line.split("|").map((c) => c.trim()).filter(Boolean);
    if (cells.length >= 6 && /^[A-Z]+\d+$/i.test(cells[0])) {
      rows.push({
        id: cells[0],
        type: cells[1],
        content: cells[2],
        planted: Number(cells[3]),
        due: Number(cells[4]),
        status: cells[5],
      });
    }
  }
  return { file, rows };
}

function ledger(args) {
  const project = resolveProject(args);
  const file = path.join(project, "theo-doi/so-loi-hua.md");
  if (args.init && !exists(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      "# Sổ lời hứa và phục bút\n\n| ID | Loại | Nội dung | Gài chương | Hạn trả | Trạng thái |\n|---|---|---|---|---|---|\n",
    );
  }
  const { rows } = parseLedger(project);
  const chapters = chapterFiles(project);
  const last = chapters.length ? chapters[chapters.length - 1].n : 0;
  const overdue = rows.filter((r) => /đang mở/i.test(r.status) && r.due < last);
  const checks = [
    check("ledger-file", exists(file), exists(file) ? `Sổ lời hứa: ${rows.length} mục` : "Chưa có theo-doi/so-loi-hua.md; chạy ledger --init", "warning"),
    check(
      "ledger-overdue",
      overdue.length === 0,
      overdue.length
        ? `Phục bút quá hạn trả: ${overdue.map((r) => `${r.id} (hạn ${r.due})`).join(", ")}`
        : "Không có phục bút quá hạn trả",
      "warning",
    ),
  ];
  return finish(args, {
    command: "ledger",
    status: statusFromChecks(checks),
    project,
    last_chapter: last,
    rows,
    overdue,
    checks,
  });
}

function exportBook(args) {
  const project = resolveProject(args);
  const mode = args.mode || "full";
  if (!["full", "clean"].includes(mode)) throw new Error("--mode phải là full hoặc clean");
  const chapters = chapterFiles(project);
  const out = args.out
    ? expand(args.out)
    : path.join(project, "xuat-ban", `${path.basename(project)}-${mode}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const parts = [];
  let faded = 0;
  for (const { name } of chapters) {
    let text = readText(path.join(project, "chuong", name)).trim();
    if (mode === "clean") {
      const paragraphs = text.split(/\n\s*\n/);
      const kept = paragraphs.filter((p) => {
        const lower = p.toLowerCase();
        const explicit = [...R4_TERMS, ...R3_TERMS].some((term) => lower.includes(term));
        if (explicit) faded += 1;
        return !explicit;
      });
      text = kept.join("\n\n");
    }
    parts.push(text);
  }
  fs.writeFileSync(out, `${parts.join("\n\n---\n\n")}\n`);
  return finish(args, {
    command: "export",
    status: "pass",
    project,
    mode,
    chapters: chapters.length,
    faded_paragraphs: faded,
    output_file: out,
    checks: [check("export", true, `Đã xuất ${chapters.length} chương bản ${mode}${mode === "clean" ? `, fade ${faded} đoạn` : ""}`)],
  });
}

function usage() {
  console.log(`Cách dùng:
  node story_muse_gate.js doctor [--quick] [--json]
  node story_muse_gate.js status [--book SLUG|--project DIR] [--json]
  node story_muse_gate.js init-muse [--book SLUG|--project DIR] [--json]
  node story_muse_gate.js preflight --chapter N [--book SLUG|--project DIR] [--json]
  node story_muse_gate.js postflight --chapter N [--file FILE] [--book SLUG|--project DIR] [--json]
  node story_muse_gate.js role-brief --role ROLE --task TEXT [--out FILE] [--json]
  node story_muse_gate.js snapshot [--out FILE] [--json]
  node story_muse_gate.js audit [--json]
  node story_muse_gate.js ledger [--init] [--json]
  node story_muse_gate.js export --mode full|clean [--out FILE] [--json]

Tùy chọn chung: --repo DIR --stories DIR
Mã thoát: 0 đạt, 3 cần rà lại, 2 chặn.`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  try {
    if (!command || command === "help" || args.help) return usage();
    if (command === "doctor") return doctor(args);
    if (command === "status") return status(args);
    if (command === "init-muse") return initClaude(args);
    if (command === "preflight") return preflight(args);
    if (command === "postflight") return postflight(args);
    if (command === "role-brief") return roleBrief(args);
    if (command === "snapshot") return snapshot(args);
    if (command === "audit") return audit(args);
    if (command === "ledger") return ledger(args);
    if (command === "export") return exportBook(args);
    throw new Error(`Lệnh không hợp lệ: ${command}`);
  } catch (error) {
    const result = {
      command: command || "unknown",
      status: "fail",
      checks: [check("error", false, String(error.message || error))],
    };
    return finish(args, result);
  }
}

if (require.main === module) main();

module.exports = { parseArgs, resolveProject, statusFromChecks, bookConfig };

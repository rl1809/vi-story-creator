"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const GATE = path.join(__dirname, "../scripts/story_muse_gate.js");
const VM_REPO = path.join(os.homedir(), "workspace/repos/vi-story-creator");
const REPO = process.env.VI_STORY_REPO || (fs.existsSync(VM_REPO) ? VM_REPO : path.resolve(__dirname, "../.."));

function runGate(args, options = {}) {
  const result = spawnSync("node", [GATE, ...args], {
    encoding: "utf8",
    cwd: options.cwd,
    env: { ...process.env, ...(options.env || {}) },
  });
  let json = null;
  try {
    json = JSON.parse(result.stdout);
  } catch {
    json = null;
  }
  return { ...result, json };
}

function tempStories() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vi-story-muse-"));
  const stories = path.join(root, "stories");
  const book = path.join(stories, "sach-thu");
  fs.mkdirSync(path.join(book, "thiet-lap"), { recursive: true });
  fs.mkdirSync(path.join(book, "dan-y"), { recursive: true });
  fs.mkdirSync(path.join(book, "chuong"), { recursive: true });
  fs.writeFileSync(path.join(stories, ".active-book"), "sach-thu\n");
  fs.writeFileSync(path.join(book, "thiet-lap/dinh-vi-the-loai.md"), "# Định vị\n");
  fs.writeFileSync(path.join(book, "thiet-lap/van-phong.md"), "# Văn phong\n");
  return { root, stories, book };
}

test("doctor nhận đủ repo gốc", () => {
  const vmStories = path.join(os.homedir(), "workspace/stories");
  const stories = fs.existsSync(vmStories) ? vmStories : tempStories().stories;
  const result = runGate(["doctor", "--quick", "--json", "--repo", REPO, "--stories", stories]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.json.status, "pass");
});

test("init-muse và status giữ đúng sách đang hoạt động", () => {
  const { stories, book } = tempStories();
  const init = runGate(["init-muse", "--json", "--stories", stories, "--repo", REPO]);
  assert.equal(init.status, 0, init.stdout + init.stderr);
  assert.equal(fs.existsSync(path.join(book, ".story-muse.json")), true);

  const status = runGate(["status", "--json", "--stories", stories, "--repo", REPO]);
  assert.equal(status.status, 3, status.stdout + status.stderr);
  assert.equal(status.json.next_chapter, 1);
  assert.equal(status.json.tracking_initialized, false);
});

test("preflight chặn khi thiếu dàn ý chi tiết", () => {
  const { stories } = tempStories();
  const result = runGate([
    "preflight",
    "--chapter",
    "1",
    "--json",
    "--stories",
    stories,
    "--repo",
    REPO,
  ]);
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.equal(result.json.status, "fail");
});

test("postflight đo chương sạch và trả mã đạt hoặc cần rà", () => {
  const { stories, book } = tempStories();
  const chapter = path.join(book, "chuong/chuong-001.md");
  fs.writeFileSync(
    chapter,
    [
      "# Chương 1: Cửa kho",
      "",
      "Trần Đình Lộc đặt cuốn sổ xuống bàn rồi nhìn thẳng vào quản sự.",
      "",
      "\"Khoản này ai ký?\" hắn hỏi.",
      "",
      "Quản sự không trả lời ngay. Ngoài sân, tiếng chuông chấp pháp vừa vang lên, và mọi người trong kho đều quay đầu nhìn về phía cửa.",
      "",
    ].join("\n"),
  );
  const result = runGate([
    "postflight",
    "--chapter",
    "1",
    "--json",
    "--stories",
    stories,
    "--repo",
    REPO,
  ]);
  assert.ok([0, 3].includes(result.status), result.stdout + result.stderr);
  assert.ok(result.json.visible_words > 20);
});

test("role-brief tạo gói việc Muse từ mẫu vai trò gốc", () => {
  const { stories, book } = tempStories();
  const out = path.join(book, ".story/work/muse/architect.md");
  const result = runGate([
    "role-brief",
    "--role",
    "story-architect",
    "--task",
    "Lên dàn ý chương 1",
    "--out",
    out,
    "--json",
    "--stories",
    stories,
    "--repo",
    REPO,
  ]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(fs.readFileSync(out, "utf8"), /Host: muse/);
  assert.match(fs.readFileSync(out, "utf8"), /Không dùng browser-cdp/);
});

test("postflight chặn ngôn ngữ R4 trong sách chốt R1", () => {
  const { stories, book } = tempStories();
  fs.writeFileSync(
    path.join(book, "thiet-lap/dinh-vi-the-loai.md"),
    "# Định vị\n\n- Gói bối cảnh tham chiếu: viet-nam-do-thi-hien-dai\n- Mức trưởng thành: R1\n- Thanh ngôn ngữ: gợi cảm\n",
  );
  fs.writeFileSync(
    path.join(book, "chuong/chuong-001.md"),
    "# Chương 1\n\nCô chửi một tiếng đụ rồi bỏ đi, để lại cả phòng im lặng.\n",
  );
  const result = runGate([
    "postflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO,
  ]);
  assert.equal(result.json.config.setting_pack, "viet-nam-do-thi-hien-dai");
  assert.equal(result.json.config.rating, 1);
  assert.equal(result.status, 2, result.stdout + result.stderr);
});

test("postflight đọc đúng tuổi tu tiên trăm năm và vẫn bắt tuổi dưới 18", () => {
  const { stories, book } = tempStories();
  fs.writeFileSync(
    path.join(book, "thiet-lap/dinh-vi-the-loai.md"),
    "# Định vị\n\n- Gói bối cảnh tham chiếu: trung-quoc-co-dai\n- Gói trưởng thành tham chiếu: sac-huyen-huyen-song-tu\n- Mức trưởng thành: R4\n- Thanh ngôn ngữ: thô tục\n",
  );
  fs.mkdirSync(path.join(book, "thiet-lap/nhan-vat"), { recursive: true });
  fs.writeFileSync(
    path.join(book, "thiet-lap/nhan-vat/thanh-la.md"),
    "# Thẩm Thanh La\n\n- Tuổi: 128 tuổi\n- Cảnh giới: Trúc Cơ viên mãn\n",
  );
  fs.writeFileSync(
    path.join(book, "thiet-lap/nhan-vat/vo-tran.md"),
    "# Tạ Vô Trần\n\n- Năm tu luyện: 340 tuổi\n- Cảnh giới: Kim Đan viên mãn\n",
  );
  fs.writeFileSync(
    path.join(book, "chuong/chuong-001.md"),
    "# Chương 1\n\nThanh La đứng trước cấm địa, nhìn dấu ấn trên cổ tay rồi bước vào trong.\n",
  );
  const adult = runGate([
    "postflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO,
  ]);
  const adultAge = adult.json.checks.find((item) => item.id === "adult-age");
  assert.equal(adultAge.ok, true, adult.stdout + adult.stderr);

  fs.writeFileSync(
    path.join(book, "thiet-lap/nhan-vat/de-tu.md"),
    "# Đệ tử nhỏ\n\n- Tuổi: 16 tuổi\n",
  );
  const minor = runGate([
    "postflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO,
  ]);
  const minorAge = minor.json.checks.find((item) => item.id === "adult-age");
  assert.equal(minorAge.ok, false, minor.stdout + minor.stderr);
  assert.match(minorAge.message, /de-tu\.md/);
});

test("postflight chặn nhân vật dưới 18 trong đoạn thân mật", () => {
  const { stories, book } = tempStories();
  fs.mkdirSync(path.join(book, "thiet-lap/nhan-vat"), { recursive: true });
  fs.writeFileSync(
    path.join(book, "thiet-lap/dinh-vi-the-loai.md"),
    "# Định vị\n\n- Mức trưởng thành: R4\n- Thanh ngôn ngữ: thô tục\n",
  );
  fs.writeFileSync(path.join(book, "thiet-lap/nhan-vat/lan.md"), "# Lan\n\n- Tuổi: 16\n");
  fs.writeFileSync(
    path.join(book, "chuong/chuong-001.md"),
    "# Chương 1\n\nLan gật đầu đồng ý rồi cảnh thân mật bắt đầu, ham muốn dâng lên.\n",
  );
  const result = runGate([
    "postflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO,
  ]);
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.ok(result.json.checks.some((c) => c.id === "adult-participants" && !c.ok));
});

test("audit giả lập 100 chương bắt phục bút quá hạn và nhân vật biến mất", () => {
  const { stories, book } = tempStories();
  fs.mkdirSync(path.join(book, "thiet-lap/nhan-vat"), { recursive: true });
  fs.mkdirSync(path.join(book, "theo-doi"), { recursive: true });
  fs.writeFileSync(path.join(book, "thiet-lap/nhan-vat/lan.md"), "# Lan\n\n- Tuổi: 30\n");
  fs.writeFileSync(
    path.join(book, "theo-doi/so-loi-hua.md"),
    "# Sổ\n\n| ID | Loại | Nội dung | Gài chương | Hạn trả | Trạng thái |\n|---|---|---|---|---|---|\n| F001 | Phục bút | Bí mật cũ | 1 | 60 | Đang mở |\n",
  );
  for (let n = 1; n <= 100; n += 1) {
    const name = `chuong-${String(n).padStart(3, "0")}.md`;
    fs.writeFileSync(path.join(book, "chuong", name), `# Chương ${n}\n\n${n === 1 ? "Lan xuất hiện." : "Hành trình tiếp tục với thử thách mới."}\n`);
  }
  const result = runGate(["audit", "--json", "--stories", stories, "--repo", REPO]);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.ok(result.json.checks.some((c) => c.id === "ledger-overdue" && !c.ok));
  assert.ok(result.json.checks.some((c) => c.id === "character-absence" && !c.ok));
});

test("bookConfig bỏ qua 'không chọn' và status/preflight nhận tracking SQLite-first", () => {
  const { stories, book } = tempStories();
  fs.mkdirSync(path.join(book, "theo-doi"), { recursive: true });
  fs.writeFileSync(
    path.join(book, "thiet-lap/dinh-vi-the-loai.md"),
    "# Định vị\n\n- Gói bối cảnh tham chiếu: trung-quoc-co-dai\n- Gói trưởng thành tham chiếu: không chọn\n- Mức trưởng thành: R1\n",
  );
  fs.writeFileSync(path.join(book, "theo-doi/story.sqlite3"), "");
  fs.writeFileSync(
    path.join(book, "dan-y/dan-y-chuong-002.md"),
    "# Dàn ý\n\n## Cảnh 1\n- Mục tiêu: kiểm tra\n- Xung đột: nhẹ\n- Kết quả: đạt\n",
  );
  const st = runGate(["status", "--json", "--stories", stories, "--repo", REPO]);
  assert.equal(st.json.tracking_initialized, true);
  assert.equal(st.json.tracking_mode, "sqlite");

  const pf = runGate(["preflight", "--chapter", "2", "--json", "--stories", stories, "--repo", REPO]);
  const adult = pf.json.checks.find((c) => c.id === "adult-pack");
  const tracking = pf.json.checks.find((c) => c.id === "tracking");
  assert.equal(adult.ok, true, pf.stdout + pf.stderr);
  assert.equal(tracking.ok, true, pf.stdout + pf.stderr);
  assert.match(tracking.message, /SQLite-first/);
});

test("postflight cảnh báo đại từ hiện đại trong lời kể cổ đại và audit bắt 5-gram chéo", () => {
  const { stories, book } = tempStories();
  fs.writeFileSync(
    path.join(book, "thiet-lap/dinh-vi-the-loai.md"),
    "# Định vị\n\n- Gói bối cảnh tham chiếu: trung-quoc-co-dai\n- Mức trưởng thành: R1\n",
  );
  const samples = [
    "# Chương 1\n\nAnh mở sổ. Anh bước ra. Anh đứng nhìn trời, tay đặt lên đầu gối.\n\n\"Tiểu nhân đã rõ.\"\n",
    "# Chương 2\n\nHôm sau gió nổi lớn ngoài sân kho, hắn lặng im, tay đặt lên đầu gối.\n",
    "# Chương 3\n\nĐêm khuya bên bếp lửa tàn, người tạp dịch mệt mỏi, tay đặt lên đầu gối.\n",
  ];
  for (let n = 1; n <= 3; n += 1) {
    fs.writeFileSync(path.join(book, `chuong/chuong-00${n}.md`), samples[n - 1]);
  }
  const post = runGate(["postflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO]);
  const pronoun = post.json.checks.find((c) => c.id === "pronoun-register");
  assert.equal(pronoun.ok, false, post.stdout + post.stderr);
  assert.match(pronoun.message, /đại từ hiện đại/);

  const aud = runGate(["audit", "--json", "--stories", stories, "--repo", REPO]);
  const rep = aud.json.checks.find((c) => c.id === "cross-chapter-repetition");
  assert.equal(rep.ok, false, aud.stdout + aud.stderr);
  assert.match(rep.message, /tay đặt lên đầu gối/);
});

test("preflight cảnh báo dàn ý Arc mỏng thiếu 6 trụ cột", () => {
  const { stories, book } = tempStories();
  fs.writeFileSync(
    path.join(book, "dan-y/dan-y-arc-1.md"),
    "# Arc 1\n- 1-10: cắt khẩu phần\n- 11-20: kiểm sổ than\n",
  );
  fs.writeFileSync(
    path.join(book, "dan-y/dan-y-chuong-001.md"),
    "# Dàn ý\n\n## Cảnh 1\n- Mục tiêu: kiểm tra\n- Xung đột: nhẹ\n- Kết quả: đạt\n",
  );
  const pf = runGate(["preflight", "--chapter", "1", "--json", "--stories", stories, "--repo", REPO]);
  const arc = pf.json.checks.find((c) => c.id === "arc-outline-depth");
  assert.ok(arc, pf.stdout + pf.stderr);
  assert.equal(arc.ok, false);
  assert.match(arc.message, /thiếu:/);
});

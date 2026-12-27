"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const root = path.join(__dirname, "..");
const setting = ["viet-nam-do-thi-hien-dai", "viet-nam-linh-di-dan-gian", "viet-nam-lich-su-gia-tuong", "viet-nam-dien-van-kinh-doanh"];
const adult = ["README", "sac-do-thi-truong-thanh", "sac-huyen-huyen-song-tu", "sac-ngon-tinh-nong", "sac-co-dai-cung-dinh", "sac-nu-tan-chu-dong", "sac-truyen-ngan"];
for (const skill of ["story-long-write", "story-short-write"]) {
  test(`${skill} có đủ gói bối cảnh Việt và trưởng thành`, () => {
    for (const name of setting) assert.ok(fs.existsSync(path.join(root, "skills", skill, "references/setting-styles", `${name}.md`)), name);
    for (const name of adult) assert.ok(fs.existsSync(path.join(root, "skills", skill, "references/adult-styles", `${name}.md`)), name);
    assert.ok(fs.existsSync(path.join(root, "skills", skill, "references/vietnamese-prose.md")));
    assert.match(fs.readFileSync(path.join(root, "skills", skill, "SKILL.md"), "utf8"), /R0-R4/);
  });
}

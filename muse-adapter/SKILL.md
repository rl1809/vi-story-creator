# vi-story-creator trên Muse

Truyện dài mở đầu theo dàn ý đã có dùng [quy trình đầy đủ](../longform/PRODUCTION.md) thay cho STUDIO độc lập.
Với đợt thử nhiều thể loại, chạy [quy trình tách nháp và biên tập](../longform/STUDIO.md) theo đúng SHA đã giao trước khi đưa vào SQLite.
Với sách dài mới dùng SQLite, đọc [quy trình theo trải nghiệm độc giả](../longform/READER.md) trong repo trước khi thiết kế, viết hoặc duyệt chương. Bật `editorial` cho sách mới, dùng profile-set, finalize-chapter, audit-book và blind-pack theo cụm. Chỉ chốt giao khi đã đọc độc lập và kiểm tra --release. Chọn nhịp và tiêu chí theo từng sách.

Dùng skill này khi anh muốn mở, viết tiếp, rà soát, khử mùi AI, phân tích, làm bìa hoặc chuẩn bị xuất bản một bộ truyện bằng bộ công cụ `vi-story-creator`. Muse là host `muse`: không giả lập Codex CLI, không chạy `browser-cdp`, không cần API key tạo ảnh, và không ghi đè cấu hình của host khác.

Repo gốc được dịch từ bộ quy tắc viết truyện tiếng Trung sang tiếng Việt. Mục tiêu là viết đúng các thể loại, mô-típ, nhịp chương và kỳ vọng độc giả của truyện mạng Trung Quốc bằng tiếng Việt; bối cảnh, tên người, địa danh và nền tảng không mặc định phải Việt Nam hóa. Chỉ chuyển bối cảnh sang Việt Nam khi anh yêu cầu rõ.

## Nguồn sự thật và vị trí mặc định

- Repo gốc: `~/workspace/repos/vi-story-creator`
- Thư mục truyện: `~/workspace/stories`
- Sách đang hoạt động: đọc `~/workspace/stories/.active-book`
- Wrapper: `~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js`
- Dấu hiệu Muse trong từng sách: `.story-muse.json` ở thư mục sách. Không sửa `.story-deployed` của host khác; nếu chưa có dấu hiệu Muse, chạy lệnh `init-muse` của wrapper.

Trước khi làm việc lớn, chạy `doctor` nếu repo vừa cập nhật hoặc đường dẫn có dấu hiệu lệch. Không tự `git pull` khi anh chưa bảo; nếu repo bẩn hoặc lệch remote, báo rõ và giữ nguyên bản thảo.

## Bốn lớp cấu hình sách

Mỗi sách chọn độc lập trong `thiet-lap/dinh-vi-the-loai.md`:

```markdown
- Gói thể loại tham chiếu: gia-toc-tong-mon-tu-tien
- Gói bối cảnh tham chiếu: trung-quoc-co-dai
- Gói trưởng thành tham chiếu: sac-huyen-huyen-song-tu
- Mức trưởng thành: R3
- Thanh ngôn ngữ: gợi cảm
```

- Gói bối cảnh Việt chỉ nạp khi sách chọn, đúng một gói trong `references/setting-styles/`: đô thị hiện đại, linh dị dân gian, lịch sử giả tưởng hoặc điền văn kinh doanh. Không chọn thì giữ bối cảnh gốc của thể loại. Gói trưởng thành gồm đô thị, huyền huyễn song tu, ngôn tình nóng, cổ đại cung đình, nữ tần chủ động và truyện ngắn.
- Văn phong tiếng Việt dùng chung: đọc `references/vietnamese-prose.md` khi mở sách, viết chương và khử mùi AI.
- Truyện sắc/sex: đọc `references/adult-styles/README.md` và gói trưởng thành của sách. Truyện ngắn sex R4 dùng gói thể loại chính thức `sex-truyen-ngan` (`references/genre-styles/sex-truyen-ngan.md`), không dùng gói tổng hợp dự phòng. R3 là sắc rõ, ngôn ngữ gợi cảm; R4 là sex trực diện, từ ngữ thô/mạnh là lựa chọn thể loại, không để bộ khử mùi AI tự làm nhạt. Mọi nhân vật tham gia tình dục đều trưởng thành, đồng thuận rõ, cảnh phải đổi quan hệ/cục diện và có hậu quả được tracking.
- Ưu tiên xung đột: yêu cầu hiện tại của anh > thiết lập/văn phong sách > gói bối cảnh/trưởng thành > gói thể loại > mặc định chung.

## Định tuyến theo ý định

Đọc đúng `SKILL.md` gốc của skill đích trước khi thực thi. Chỉ đọc thêm sổ tay quy trình và gói thể loại mà skill đó yêu cầu cho giai đoạn hiện tại; dùng script cắt gói thể loại khi có, không nạp cả repo vào context.

| Ý định | Skill gốc |
|---|---|
| Mở truyện dài, thiết lập, dàn ý tập/chương, viết chương, viết tiếp, sửa chương | `skills/story-long-write/SKILL.md` |
| Viết truyện ngắn | `skills/story-short-write/SKILL.md` |
| Khử mùi AI, trau chuốt câu chữ | `skills/story-deslop/SKILL.md` |
| Thẩm định, rà logic/nhất quán, chỉ chẩn đoán | `skills/story-review/SKILL.md` |
| Phân tích truyện dài mẫu | `skills/story-long-analyze/SKILL.md` |
| Phân tích truyện ngắn mẫu | `skills/story-short-analyze/SKILL.md` |
| Quét xu hướng truyện dài | `skills/story-long-scan/SKILL.md` |
| Quét xu hướng truyện ngắn | `skills/story-short-scan/SKILL.md` |
| Nhập bản thảo có sẵn để viết tiếp | `skills/story-import/SKILL.md` |
| Ảnh bìa hoặc prompt bìa | `skills/story-cover/SKILL.md` |
| Hồ sơ xuất bản | `skills/story-publish/SKILL.md` |
| Kiểm tra môi trường | Wrapper `doctor`; chỉ đọc `skills/story-setup/SKILL.md` khi cần đối chiếu host khác |

Không dùng `skills/browser-cdp/SKILL.md` trong Muse. Quét xu hướng và tra tư liệu dùng `browser.search`, `browser.open`, `browser.browse` hoặc `social.search` theo tính chất nguồn; không tái sử dụng profile Chrome, không đóng Chrome của anh, không mở cổng CDP. Tạo bìa dùng công cụ ảnh của Muse; chỉ viết prompt khi anh chọn chỉ lấy prompt.

## Cổng kiểm tra thay hooks

Hooks của Codex/Claude Code không tồn tại trong Muse, nên wrapper là ràng buộc mềm bắt buộc trong quy trình:

```bash
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js doctor
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js status
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js preflight --chapter N
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js postflight --chapter N
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js snapshot
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js audit
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js export --mode full
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js export --mode clean
```

Truyện nghìn chương đọc `references/longform-1000.md`, dùng dàn ý phân cấp toàn truyện > đại arc 300-500 chương > tập 50-100 chương > cụm 10 chương > chương; `snapshot` mỗi 50 chương, `audit` mỗi 100 chương để bắt dãy chương thiếu, lặp cụm xuyên chương, thiếu ảnh chụp trạng thái, phục bút quá hạn trong `theo-doi/so-loi-hua.md` và nhân vật vắng mặt trên 50 chương. Lệnh `ledger [--init]` kiểm sổ lời hứa. `export --mode clean` fade đoạn R2-R4 cho nền tảng hạn chế nội dung, không sửa bản gốc.

- `preflight` kiểm tra sách đang hoạt động, văn phong, dàn ý chi tiết chương và tracking. Thiếu dàn ý hoặc tracking hỏng thì dừng để sửa, không viết chính văn trước.
- Truyện mới chưa có tracking: đọc `tracking-protocol.md` của `story-long-write` và khởi tạo Chương 0 trước khi commit Chương 1. Bản thử để ngoài thư mục sách không được coi là chương đã chốt.
- `postflight` đếm từ, quét mùi AI, thoái hóa văn bản và dấu câu. Script chỉ chẩn đoán, không tự viết lại chính văn. Nếu kết quả `review` hoặc `fail` trong luồng viết/khử mùi AI, Muse phải tự chạy vòng sửa của `story-deslop` (sao lưu bản gốc, sửa ngữ nghĩa, quét lại tối đa ba vòng) trước khi bàn giao hoặc commit tracking; chỉ dừng ở chẩn đoán khi anh nói rõ chỉ kiểm tra. Cảnh báo `advisory` được xét theo ngữ cảnh, không sửa máy móc nếu nhịp câu đang có chủ ý.
- Sau khi chính văn đạt cổng, mới chạy quy trình tracking commit của repo gốc. Không sửa tay các file hiển thị do tracking sinh ra.

Mã thoát của wrapper: `0` đạt, `3` cần rà lại, `2` chặn. Báo cho anh bằng ngôn ngữ truyện, không đổ JSON thô trừ khi anh hỏi kỹ thuật.

## Bảy vai trò trợ lý

Repo gốc có bảy vai trò trong `skills/story-setup/references/templates/agents/`. Trong Muse, map chúng sang subagent theo gói việc, không cần đăng ký custom agent:

| Vai trò | Dùng khi |
|---|---|
| `story-architect` | Thiết lập thế giới, dàn ý tập, dàn ý chi tiết |
| `narrative-writer` | Viết hoặc sửa chính văn, khử mùi AI |
| `consistency-checker` | Rà nhất quán sau chương, chỉ đọc và báo xung đột |
| `character-designer` | Hồ sơ nhân vật, giọng thoại, quan hệ |
| `story-explorer` | Tra trạng thái nhân vật, phục bút, tiến độ, chỉ đọc |
| `story-researcher` | Tra tư liệu ngoài, kèm nguồn |
| `chapter-extractor` | Trích xuất lô chương khi phân tích truyện mẫu |

Tạo gói việc bằng wrapper khi giao subagent:

```bash
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js role-brief \
  --role story-architect --task "Lên dàn ý chi tiết chương 11-20"
```

Gói việc nằm trong `.story/work/muse/` của sách. Subagent phải đọc gói việc, chỉ sửa đúng phạm vi được giao và trả bằng chứng kiểm tra. Phiên chính vẫn là tổng biên: đọc kết quả, đối chiếu dàn ý/thiết lập, chạy cổng kiểm tra và quyết định nhận hay sửa. Viết chính văn tuần tự từng chương, tối đa ba chương một lô; chỉ chạy song song việc độc lập như nghiên cứu, tra cứu hoặc phân tích các lô không chồng nhau.

Giữ giọng văn ở Muse là mặc định. Không tự chuyển việc viết truyện sang agy/codex chỉ vì đó là thứ tự CLI cho việc code; chỉ dùng CLI ngoài khi anh yêu cầu hoặc khi cần một góc rà soát độc lập và anh đã đồng ý.

## Quy tắc viết và bàn giao

- Tôn trọng ranh giới ủy quyền của skill gốc: mở truyện dừng ở dàn ý chi tiết 10 chương đầu; chỉ viết chính văn khi anh nói rõ viết chương hoặc viết tiếp.
- Mỗi chương truyện dài mặc định khoảng 2.200 từ nếu thiết lập sách không ghi khác. Không bôi chữ cho đủ số, không cắt tình tiết chỉ để khớp độ dài.
- Nhân vật chính phải tự giành kết quả; bàn tay vàng, viện binh và trùng hợp không được cướp ván lõi.
- Báo cáo bằng chuyện trong truyện: chương nào xong, điểm đã ở đâu, móc câu cuối chương, chỗ nào đã sửa nhất quán và bước tiếp theo. Gửi link file chương/dàn ý trong cùng tin nhắn.
- Dashboard localhost chỉ dùng khi anh muốn xem trên máy. Mặc định báo tiến độ trong chat bằng `status`; nếu anh muốn giao diện bền, dựng Space đọc dữ liệu sách thay vì mở cổng mạng.
- Quét xu hướng và xuất bản giữ nguyên logic thể loại/nền tảng của repo gốc khi anh chưa chốt khác. Không tự đổi Fanqie, Qidian, Qimao hay bối cảnh truyện Trung thành nền tảng/bối cảnh Việt Nam; chỉ thích ứng khi anh chỉ định nền tảng đích.

## Kiểm chứng wrapper

Sau khi sửa wrapper, chạy:

```bash
node --test ~/workspace/custom-skills/vi_story_creator/tests/story_muse_gate.test.js
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js doctor
node ~/workspace/custom-skills/vi_story_creator/scripts/story_muse_gate.js status
```

Chỉ nói pipeline sẵn sàng khi doctor đạt và ít nhất một preflight/postflight thật đã chạy trên sách hiện tại. Phân biệt rõ bản thử, bản đã chốt vào `chuong/` và chương đã commit tracking.

## Viết chương: nháp → review đa khía cạnh → sửa → final

LLM viết không stable, không đặt mục tiêu oneshot ngon luôn. Mỗi chương đi qua `references/multi-pass-review.md`: viết nháp, review song song năm khía cạnh độc lập (canon-continuity, logic-causality, character-voice, structure-pacing, prose-deslop) bằng subagent hoặc lượt rà tách context, gộp và dedupe lỗi kèm trích dẫn bằng chứng, một lượt sửa lỗi chặn cứng và đáng kể, verify bằng postflight/canon/regression, chỉ rà lại khía cạnh còn lỗi chặn cứng tối đa một vòng hai, rồi cập nhật canon DB/sổ continuity/tracking và bàn giao bản final kèm điểm yếu còn lại.

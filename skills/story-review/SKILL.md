---
name: story-review
version: 1.1.1
description: "Thẩm định bản thảo đa góc nhìn kiểu tổng biên tập (chỉ chẩn đoán, không sửa). Kiểm tra điểm bán câu chuyện, điểm độc thương mại và giữ chân, nhân vật OOC và độ căng đối thoại, nhất quán dữ kiện và phục bút xuyên chương; chế độ full 3 góc nhìn, lean 2 góc nhìn, thiếu trợ lý tự động hạ cấp về solo; không chấm cấp S1–S4 cho văn phong AI bề mặt. Cách kích hoạt: $story-review, \"đánh giá giúp tôi\", \"thẩm định chương này\", \"review bản thảo\"."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-review: Thẩm định bản thảo đa góc nhìn kiểu tổng biên tập (chỉ chẩn đoán, không sửa)

Với sách dài mới dùng SQLite, đọc [quy trình theo trải nghiệm độc giả](../../longform/READER.md) trong repo trước khi thiết kế, viết hoặc duyệt chương. Khi có blind-pack, đọc riêng văn bản trong doc và ghi nhận xét trước khi xem hồ sơ, điểm cũ hay kết quả audit-book. Giữ nguyên bản thảo và dữ liệu sách.

> Phiên bản: đọc trước `agents_version` trong `.story-deployed` ở gốc dự án. Khi khác `agents_version: 51` (thiếu / không phải số nguyên / nhỏ hơn hoặc lớn hơn 51), **vẫn kiểm tra vai trò của môi trường hiện tại và spawn bình thường**, chỉ nhắc một câu dễ hiểu trong mục "Lần này thẩm định thế nào" (<51 nhắc chạy `$story-setup` rồi mở phiên mới, ZCode cập nhật plugin trước; >51 nhắc thêm cập nhật `vi-story-creator` trước, đừng dùng bản cũ hạ cấp ghi đè). Nhắc phiên bản không kích hoạt hạ cấp.

**Định vị**: kiểm tra "câu chuyện có hay không, có logic không, có giữ chân độc giả không, thiết lập có sụp không" — chuyên soi điểm độc thương mại, trượt màn hình đầu, nhịp điểm bán và móc câu, nhân vật OOC / độ căng CP, tính nhất quán dữ kiện và phục bút xuyên chương; chỉ đưa chẩn đoán và hướng sửa tối thiểu, không đụng vào bản thảo (có thể hiệu đính dữ liệu theo dõi truyện dài). **Câu chữ bề mặt, giọng AI, dấu câu và trình bày màn hình dọc thuộc về `$story-deslop`; skill này không chấm cấp S1–S4 cho câu chữ bề mặt.** **Thứ tự vàng**: chạy `$story-review` chốt cốt truyện và logic trước, sau đó mới chạy `$story-deslop` trau chuốt câu văn khử giọng AI.

**Kỷ luật thực thi: thẩm định chỉ để tìm lỗi, không đứng ra bảo chứng cho bản thảo gốc; vượt qua kiểm tra script không thay thế được thẩm định câu chuyện và logic.**

**Phân xử văn phong**: đọc trước [references/style-resolution.md](references/style-resolution.md), nạp văn phong của truyện này, tái sử dụng `style_resolution` và sở thích tác giả từ bên gọi; khi gọi độc lập thì phân xử theo yêu cầu hiện tại và văn phong truyện rồi truyền cho các người thực thi phía sau. Chỉ nhận sở thích bên gọi truyền vào, gọi độc lập thì không tra và không ghi bộ nhớ tác giả; sở thích không được hạ cấp mức độ nghiêm trọng hay bỏ qua xung đột sự thật.

## Phase 0: Kiểm tra trước và hạ cấp (bắt buộc chạy đầu tiên)

1. **Chốt chế độ yêu cầu**:
   - `full` (**mặc định khuyên dùng**, 3 Agent trực giao: `story-architect` cấu trúc và giữ chân thương mại, `character-designer` thiết lập nhân vật và đối thoại, `consistency-checker` sự thật và logic)
   - `lean` (`story-architect` cộng 1 trợ lý): yêu cầu rõ đối chiếu dòng thời gian, phục bút hay thiết lập thì chọn `consistency-checker`; yêu cầu rõ đối chiếu nhân vật, đối thoại hay quan hệ thì chọn `character-designer`. Chỉ định cả hai thì chạy `full`; nếu nói rõ chỉ cần 2 góc nhìn thì phiên hiện tại kiểm bù phần trọng tâm chưa giao. Chưa chỉ định thì đọc tóm tắt và cảnh then chốt để chọn trợ lý theo rủi ro chính của bản thảo, không phân theo kênh nam/nữ.
   - `solo` (phiên hiện tại thẩm định trực tiếp). Nếu đang chạy bên trong subagent thì cấm spawn đệ quy, hạ cấp thẳng về `solo`.
2. **Kiểm tra vai trò và công cụ của môi trường hiện tại** (chỉ kiểm tra nguồn của môi trường đang chạy, không quét chéo, không vì file hay dấu hiệu của môi trường khác mà hạ cấp):

| Môi trường | Nguồn vai trò và tiêu chí hợp lệ | Công cụ giao việc |
|---|---|---|
| Claude Code | `.claude/agents/{agent}.md`, frontmatter `name:` khớp mục tiêu | `subagent_type` |
| OpenCode | `.opencode/agents/{agent}.md`, frontmatter gồm `mode: subagent` và danh sách `permissions:` số nhiều (`permission:` số ít xem như chờ triển khai lại) | `subagent` (`agent`) |
| Codex | `.codex/agents/{agent}.toml`, TOML đọc được và gồm `name`, `description`, `developer_instructions` | `agent_type` |
| Antigravity | `.agents/agents/agent-name/agent.md`, frontmatter gồm `name` khớp, `mainAgent: false`, `subagent: true`, `tools` khác rỗng | `invoke_subagent` (`TypeName`) |
| ZCode | Vai trò cùng tên đã đăng ký trong plugin đang bật (không yêu cầu `.zcode/agents/`); không đọc trực tiếp định nghĩa thì lấy đăng ký runtime làm chuẩn | `Agent` (theo schema hiện tại) |

3. **Quy tắc hạ cấp**: bất kỳ vai trò bắt buộc nào thiếu/hỏng, công cụ giao việc hiện tại không khả dụng, hoặc có một lần spawn thất bại khi chạy thì dừng giao tiếp ngay và đổi sang `solo` thẩm định lại (không lấy kết quả dở dang làm kết luận full/lean). Cách thực hiện thực tế và lý do hạ cấp chỉ nói dễ hiểu ở đầu báo cáo mục "Lần này thẩm định thế nào", không chèn dòng ghi chú kỹ thuật.

## Chuẩn thẩm định và quy tắc tài liệu tham khảo

### Báo cáo hướng tới tác giả (bắt buộc tuân thủ)

Viết cho tác giả đọc: đã thẩm định những gì, chỗ nào cần sửa, vì sao (dùng cảm nhận độc giả và hậu quả câu chuyện, đính kèm trích dẫn nguyên văn), việc cần tác giả chốt và bước tiếp theo. Không đưa tên reviewer, S1–S4, Gate, tên nhóm bộ dò, tên script, PASS/FAIL hay tên trường nội bộ vào phần chính; vị trí ghi kiểu `Chương N / Phần N "trích dẫn"` hoặc `Chương N / Phần N đoạn M`. Đổi mức ưu tiên sang lời dễ hiểu: S1/S2 -> **Bắt buộc sửa**, S3 -> **Nên sửa**, S4 -> **Có thể giữ nguyên** (báo cáo một chương tập trung **Top 3–5 vấn đề chí mạng**, tinh chỉnh vụn thì thu gọn hoặc lược bỏ).

### Thứ tự tìm nạp tài liệu tham khảo

Lấy lớp khớp đầu tiên (không chép tay `references/`): `{goc-du-an}/{.claude,.opencode,.codex,.zcode}/skills/{duong-dan-chuan}` -> `{goc-du-an}/skills/{duong-dan-chuan}` (OpenClaw/Reasonix/generic) -> `{goc-du-an}/.agents/skills/{duong-dan-chuan}` (Antigravity) -> thư mục skill hiện đang nạp hoặc thư mục cùng tên toàn cục.

Đường dẫn chuẩn (cấm tên file trần, cấm đọc chéo `references/` của skill khác):

| Công dụng | Đường dẫn chuẩn |
|---|---|
| Rubric nội dung chung | `story-review/references/quality-rubric.md` |
| Bảo vệ điểm bán truyện ngắn và ghi đè quy tắc | `story-review/references/short-deslop.md` |
| Rubric nền tảng | `story-review/references/rubrics/{fanqie,qidian,female,zhihu,short-shuang}.md` |
| Script kiểm tra nhẹ | `story-review/scripts/check-degeneration.js` · `story-review/scripts/check-ai-patterns.js` |

### Gói chuẩn thẩm định tích hợp sẵn (chỉ dùng khi không đọc được file tham khảo)

Khi file tham khảo không đọc được thì áp dụng mục này và ghi chú trong "Lần này thẩm định thế nào" rằng đã thẩm định theo chuẩn tích hợp sẵn:

Rubric nội dung truyện mạng chung:
- Phủ quyết một phiếu với điểm độc thương mại: tự dưng mất não chịu thiệt ngầm, thánh mẫu tha tử địch, đổ bức tường thiết lập, lừa đảo kỳ vọng hoặc nhân vật phụ cướp điểm sáng cốt lõi (S1/S2)
- Kiểm tra trượt 120–150 từ màn hình đầu (chỉ mở đầu / 3 chương đầu hoặc lời dẫn): 120–150 từ đầu dựng nhân vật, hoàn cảnh và bất thường/tiền cược, cấm bức tường thiết lập hoặc diễn lại lời dẫn (S2/S3)
- Điểm bán cốt lõi: đẩy tiến bám sát điểm bán rõ ràng, thiếu điểm bán tối thiểu S2
- Đẩy tiến xung đột: có trở ngại thật, phản công hay đẩy thông tin (chương chùng chấm theo định vị), cấm đi lướt không lực cản (S2)
- Điểm kẹt nhiệm vụ: bị cản phải sinh ra biến số, cái giá hoặc phục bút, cấm đoạn nước xóa được (S3)
- Sổ cái dồn nén và giải phóng cảm xúc: nhịp dồn nén và xả khớp với độ dài cùng nền tảng, kỵ nén liên tiếp gây mỏi hoặc lật bài quá sớm (S2/S3)
- Móc câu và kỳ vọng: đầu/cuối chương giữ câu hỏi kéo tiếp, không có kỳ vọng tối thiểu S2
- Vòng lặp cốt truyện: chương căng "mục tiêu -> cản trở -> cắn ngược -> cái giá -> kỳ vọng mới", chương chùng bàn giao biến đổi trạng thái (S2)
- Dựng cao trào: tích lực, chênh lệch và hồi đáp có tầng bậc, thiếu dọn đường hoặc rơi hẫng chấm S2/S3
- Động cơ nhân vật: hành vi hợp tư lợi và áp lực hoàn cảnh, cấm phản diện giấy và kiểm soát vượt ranh giới (S1/S2)
- Chất lượng đối thoại: có chênh lệch thông tin, phân biệt giọng nói và giao tranh, cấm "miệng sách giáo khoa" và diễn văn dài (S2/S3)
- Tiến triển quan hệ: biên độ khớp giai đoạn và có sự kiện kích hoạt, cấm nhảy cóc không kích hoạt hoặc tẩy trắng giới hạn đỏ (S1/S2)
- Tính nhất quán thiết lập: giữ quy tắc, dòng thời gian, lưu chuyển đồ vật, ranh giới hay biết, chỉ số và lẽ thường (S1/S2)
- Trạng thái phục bút: theo dõi được trạng thái; mật độ chỉ để nhắc, gây rối loạn nâng S2+

Fallback nền tảng: Fanqie/Qimao truyện dài (120–150 từ dựng khủng hoảng, thoại nhanh, cấm bảng cảnh giới); Qidian truyện dài (hòa thiết lập vào xung đột, thăng cấp rõ, móc câu dài hạn); Nữ/JJWXC (khử kiểm soát gia trưởng, nữ chính chủ thể chống tranh đấu nữ cấp thấp, vách đá cảm xúc bằng vật chứng); Zhihu YanYan (lời dẫn 120–250 từ nối thẳng, cà khịa ngôi thứ nhất, điểm gấp 32%–44%); Truyện ngắn thương mại (vào thẳng xung đột, điểm khóa 32%–44% giữ bài tẩy, thanh toán sổ sách). Câu chữ bề mặt và giọng AI chuyển sang `$story-deslop`.

## Phase 1: Thu thập nội dung chờ thẩm định và phân luồng tình huống

1. **Chốt phạm vi, tình huống và chia lô**: người dùng chỉ định file/chương thì chỉ thẩm định mục đó; không chỉ định thì trong kho git thẩm định bản thảo/thiết lập/dàn ý trong `git diff --name-only`, không có git thì truyện dài thẩm định chương mới sửa gần nhất trong `chuong/`, truyện ngắn thẩm định `ban-thao.md`. Truyền cho reviewer bằng đường dẫn / tên chương / số dòng (file đơn hoặc đoạn ngắn có thể kèm trích đoạn 250–1.000 từ), không dán cả cuốn vào prompt. Nhiều chương / nguyên tập / toàn truyện đọc trước [references/batch-review.md](references/batch-review.md) để chia lô. Phân luồng trọng tâm theo đối tượng:
   - **Dàn ý / Dàn ý tập / Dàn ý chi tiết**: bỏ qua script bản thảo, tập trung soi điểm bán, điểm độc, sổ cái cảm xúc, phục bút và ranh giới thiết lập;
   - **3 chương vàng mở đầu / Lời dẫn truyện ngắn**: đặt lên đầu bài kiểm tra "trượt 120–150 từ màn hình đầu" + "phủ quyết một phiếu điểm độc thương mại" + chuẩn mở đầu nền tảng;
   - **Chương cập nhật hằng ngày truyện dài**: chấm theo định vị căng/chùng của chương (không áp cứng chuẩn cao trào cho chương tích lực / nuôi dưỡng / hé lộ thông tin / chuyển tiếp nhẹ), tập trung Top 3–5 vấn đề chí mạng;
   - **Thành phẩm truyện ngắn**: kiểm thẳng việc nối tiếp lời dẫn, điểm khóa trả phí 32%–44% và giữ bài tẩy, thanh toán khép bài cùng giữ vững thiết lập nhân vật (không có theo dõi).
2. **Đọc tài liệu chống đỡ**: solo và chia lô do bạn đọc bản thảo, thiết lập liên quan, dàn ý, `theo-doi/ngu-canh.md` và phục bút; full/lean chỉ đọc file cần để chốt phạm vi, nền tảng và mục mở, phần còn lại reviewer tự đọc theo đường dẫn. Thiếu tư liệu gắn nhãn "Thiếu bằng chứng".
3. **Xác định độ dài và nền tảng, nạp rubric**: có `chuong/` hoặc `thiet-lap/` là truyện dài, có `ban-thao.md` hoặc `thiet-lap.md` là truyện ngắn. Nền tảng ưu tiên theo chỉ định lần này, sau đó truyện dài đọc `thiet-lap/dinh-vi-the-loai.md`, truyện ngắn đọc mục "Nền tảng mục tiêu" trong `thiet-lap.md` (`.active-book` chỉ xác định thư mục sách). Lần nào cũng nạp rubric chung, cộng thêm bảng nền tảng theo bảng dưới (không đọc được dùng tóm tắt tích hợp sẵn):

| Độ dài | Nền tảng mục tiêu | Bảng nền tảng chồng thêm |
|---|---|---|
| Truyện dài | Qidian | `story-review/references/rubrics/qidian.md` |
| Truyện dài | JJWXC | `story-review/references/rubrics/female.md` |
| Truyện dài | Fanqie, Qimao | `story-review/references/rubrics/fanqie.md` (đọc bản thảo, ý đồ tác giả và độc giả mục tiêu; khi xác nhận hợp tiêu chí kênh nữ thì chồng thêm `story-review/references/rubrics/female.md`) |
| Truyện dài | Khác, chưa định, không ghi | Kênh nữ chồng `story-review/references/rubrics/female.md`, còn lại không chồng thêm |
| Truyện ngắn | Zhihu YanYan (hoặc YanXuan) | `story-review/references/rubrics/zhihu.md` (kênh nữ chồng thêm `story-review/references/rubrics/female.md` khi cần) |
| Truyện ngắn | Fanqie, Qimao, Heiyan, Mini-app, Dianzhong, chưa định, không ghi | `story-review/references/rubrics/short-shuang.md` (kênh nữ chồng thêm `story-review/references/rubrics/female.md` khi cần) |

   Truyện ngắn đồng thời bắt buộc đọc `story-review/references/short-deslop.md` (bảo vệ tình tiết và điểm đã/ngược quen thuộc của truyện ngắn, không lấy chuẩn chậm rãi để đánh giá nhầm), và kiểm tra lời dẫn cùng ngôi kể theo mục "Tông giọng nền tảng" trong `thiet-lap.md`. Đồng bộ trích tên gói thể loại đã chọn của sách (truyện dài đọc `Gói tham khảo thể loại` trong `thiet-lap/dinh-vi-the-loai.md`, truyện ngắn đọc `Thể loại` trong `thiet-lap.md`), nén cùng chuẩn đã nạp thành tóm tắt 5–12 mục dùng chung cho solo / subagent.
4. **Kiểm tra xác định nhẹ (chỉ báo cáo không sửa bản thảo; bỏ qua với dàn ý/dàn ý tập)**: khi có đường dẫn bản thảo nội bộ thì chạy lệnh nhẹ của skill này (truyện ngắn chỉ tự nhận diện khi cùng thư mục `ban-thao.md` có `thiet-lap.md`, `dan-y-phan.md` hoặc `the-loai-va-dan-y.md`; trường hợp khác truyền rõ `--mode=short`):
   ```bash
   node scripts/check-degeneration.js --check --fail-on=blocking <file-ban-thao...>
   node scripts/check-ai-patterns.js --summary --mode=auto <file-ban-thao...>
   ```
   - Lỗi thoái hóa cứng mức blocking do `check-degeneration.js` bắt được (lặp dòng/câu dài, cắt cụt, ký tự rác/chỗ trống/câu từ chối, còn sót in đậm trong thân bài, từ kỹ thuật tier1) xếp lần lượt lên đầu mục "Bắt buộc sửa" và không tính vào trần số lượng; còn lỗi thoái hóa cứng thì không được kết luận "Đăng được". Nếu script báo lỗi hoặc không đọc được bản thảo thì phải liệt kê phạm vi chưa kiểm, không được xem như 0 lỗi;
   - `check-ai-patterns.js --summary` chỉ lấy con số đếm và đính 1 dòng nhắc dễ hiểu cuối báo cáo: "Kiểm tra câu chữ có N gợi ý, chốt xong cốt truyện có thể chạy `$story-deslop`", **không chấm cấp S1–S4 cho câu chữ / dấu câu / trình bày bề mặt**;
   - `story-review` không sửa bản thảo, thiết lập hay dàn ý; chỉ duy trì theo dõi ở chế độ full/lean mới đụng `theo-doi/`, chia lô có thể ghi `.story-review/state.md`.

## Schema Findings thống nhất

Toàn bộ reviewer sắp xếp theo cấu trúc này trước rồi mới chuyển thành báo cáo dễ hiểu cho tác giả; `location` dùng số dòng gốc hiển thị khi đọc file. Trường `fix` của các nhóm `consistency`/`factual`/`causal`/`rule_boundary` chỉ ghi hướng thống nhất sự thật, không viết gợi ý sáng tác văn học.

```yaml
- severity: S1 | S2 | S3 | S4
  category: structure | character | consistency | platform | factual | causal | rule_boundary
  location: đường dẫn file:số dòng hoặc mô tả chương/đoạn
  evidence: "trích dẫn bản gốc hoặc bằng chứng cụ thể"
  issue: "mô tả vấn đề"
  fix: "gợi ý sửa thực thi được"
```

Mức độ nghiêm trọng: S1 (phá vỡ tuyến chính / động cơ / quy tắc thế giới / giới hạn đỏ điểm độc thương mại / lòng tin độc giả, bắt buộc sửa), S2 (làm tổn hại rõ giữ chân / nhịp / hiệu quả chương / độ tin cậy nhân vật, bắt buộc sửa), S3 (đẩy tiến cục bộ yếu hoặc chi tiết phụ lệch nhẹ, nên sửa), S4 (gợi ý nâng cấp tùy chọn, có thể giữ nguyên).

## Phase 2–4: Thực thi, phân xử và đầu ra

- **Phase 2 (Spawn song song)**: chế độ thực tế là full/lean thì đọc [references/agent-prompts.md](references/agent-prompts.md) để giao việc song song; không giao Agent thiếu, mỗi prompt tự chứa đủ đường dẫn, phạm vi, loại tình huống và Schema.
- **Phase 3 (Tổng hợp phân xử)**: thu đủ kết quả rồi gộp, khử trùng theo mục "Tổng hợp phân xử" trong `agent-prompts.md`, tập trung Top 3–5 vấn đề chí mạng và nêu rõ bất đồng nếu có.
- **Phase 4 (Xuất báo cáo)**: full/lean dùng mẫu báo cáo trong `agent-prompts.md`; hạ cấp hoặc chỉ định solo thì đọc [references/solo.md](references/solo.md) để thực hiện và xuất báo cáo.
- **Duy trì file theo dõi**: với truyện dài có `theo-doi/_tracking-state.json` và chế độ thực tế là full/lean, lúc chốt sổ đọc [references/review-tracking.md](references/review-tracking.md) để hiệu đính dữ liệu theo dõi; solo không sửa `theo-doi/`.

## Kết nối quy trình

Cần sửa cốt truyện, dàn ý hay thiết lập nhân vật thì chuyển sang `$story-long-write` hoặc `$story-short-write`; chốt xong cốt truyện muốn trau chuốt câu văn, khử giọng AI và chỉnh dấu câu trình bày thì chuyển sang `$story-deslop`.

# story-review: Giao subagent và tổng hợp ở chế độ full/lean

Chỉ đọc file này khi chế độ thực tế vẫn là full/lean.

Giao việc song song bằng công cụ Agent của môi trường hiện tại (Claude `subagent_type`, OpenCode `subagent` trường `agent`, Codex `agent_type`, Antigravity `invoke_subagent` + `TypeName`, ZCode `Agent`). Subagent không kế thừa ngữ cảnh cha nên prompt phải tự chứa đủ đường dẫn, phạm vi, tình huống, độ dài và Schema; không ghi đường dẫn tài liệu của skill này (mỗi reviewer nạp theo mẫu riêng của nó). Mọi reviewer chỉ đọc, không sửa bất kỳ file nào.

- **Số phiên bản sửa đổi theo dõi truyện dài**: khi có `theo-doi/_tracking-state.json`, trước khi giao `consistency-checker` phải chạy `node scripts/tracking_commit.js check --project {goc-du-an}`, điền `last_committed_chapter` và `state_revision` vào prompt (`drift_warnings` ghi chú lấy `_tracking-state.json` làm chuẩn; exit 2 ghi `check thất bại, file theo dõi không đáng tin: {dong-dau-bao-loi}` và giải thích dễ hiểu trong báo cáo). **Truyện ngắn** nhất loạt ghi `Không có theo dõi`, không chạy script này.
- **Tiền truy vấn tùy chọn**: chỉ ở chế độ `full`/`lean`, không đệ quy và môi trường có `story-explorer` mới tiền truy vấn (truyền `Thư mục dự án`, `Loại truy vấn: setting_appearances`, `Tham số truy vấn`); không thì tìm kiếm trực tiếp.

## Giao thức đầu vào và đầu ra dùng chung (Agent 1–2)

```text
Nhiệm vụ của bạn là [TÌM LỖI], không phải chứng minh bản thảo đúng. Soi khắt khe dưới góc nhìn tổng biên tập truyện mạng thương mại, nhưng chấm theo định vị của chương/bài này (chương chùng / tích lực / chuyển tiếp không áp cứng chuẩn chương cao trào).
Thẩm định chỉ đọc: không sửa file nào, không làm thay $story-deslop chấm cấp cho câu chữ bề mặt, dấu câu hay trình bày; chỉ xuất VERDICT / FINDINGS / RECOMMENDATIONS theo Schema Findings thống nhất.
Đường dẫn dự án: {goc-du-an}
Độ dài và tình huống: {Truyện dài | Truyện ngắn} | {Dàn ý dàn ý tập | 3 chương vàng / lời dẫn | Chương cập nhật hằng ngày | Thành phẩm truyện ngắn}
Gói tham khảo thể loại: {tên gói chính thức đọc từ thiết lập, không có ghi "Không"}
Phạm vi thẩm định: {đường dẫn file / chương / trích đoạn cần thiết}
Đường dẫn văn phong: {đường dẫn đầy đủ văn phong truyện này, không có ghi "Không"}
style_resolution: {yêu cầu có hiệu lực và nguồn, điều khoản mặc định bị ghi đè, ranh giới sự thật}
Tóm tắt gói chuẩn thẩm định: {5–12 mục rubric chung + nền tảng nén từ Phase 1, bắt buộc nhúng trực tiếp}
Rubric Source: file | embedded fallback
```

**Agent 1: `story-architect`** (thẩm định cấu trúc và giữ chân thương mại; gọi ở cả full/lean)
```text
Bạn là story-architect, đối chiếu "Tóm tắt gói chuẩn thẩm định" bên dưới để chỉ thẩm định cấu trúc câu chuyện và khả năng giữ chân thương mại (không soi câu chữ bề mặt, dấu câu hay từ sáo cuối chương).
{Đầu vào dùng chung}
Đường dẫn file liên quan: {đường dẫn thiết lập / dàn ý / dàn ý chi tiết hoặc dàn ý phần}
Mục mở kế thừa (chỉ bắt buộc khi thẩm định chia lô truyện dài, một chương/truyện ngắn ghi "Không"): {móc câu lô này cần thu trong theo-doi/phuc-but.md + findings chưa giải lô trước}
Trọng tâm thẩm định:
1. Kiểm tra lần lượt theo gói chuẩn: phủ quyết một phiếu điểm độc thương mại, trượt 120–150 từ màn hình đầu (mở đầu/lời dẫn), điểm bán cốt lõi, lực cản và trí thông minh phản diện, vòng lặp cốt truyện / cao trào và móc câu.
2. Chuyên đề độ dài — truyện dài kiểm số nhịp dồn nén liên tiếp, kiểm soát phạm vi cấp tập/chương và hồi đáp mục mở kế thừa; truyện ngắn kiểm nối tiếp lời dẫn, điểm khóa trả phí 32%–44% cùng giữ bài tẩy, thanh toán khép bài (nghiệm thu theo xung đột và cảm xúc, đừng áp tiến độ máy móc theo nhãn).
Xuất thêm INHERITED_ITEMS: liệt kê từng mục mở kế thừa + Đã kiểm / Chưa thể kiểm (không có ghi "Không").
```

**Agent 2: `character-designer`** (thẩm định thiết lập nhân vật, đối thoại và quan hệ; bắt buộc gọi ở full, theo nhu cầu ở lean)
```text
Bạn là character-designer, đối chiếu "Tóm tắt gói chuẩn thẩm định" bên dưới để chỉ thẩm định động cơ nhân vật, giọng nói đối thoại và ranh giới quan hệ (không làm thay $story-deslop bắt tính từ sến lặt vặt).
{Đầu vào dùng chung}
File nhân vật liên quan: {đường dẫn thẻ nhân vật hoặc thiết lập truyện ngắn}
Trọng tâm thẩm định:
1. Động cơ nhân vật và OOC (truyện dài đối chiếu mục "Thiết kế nhân vật" của gói thể loại đã chọn để kiểm tương phản và hệ sinh thái phản diện), phân biệt giọng nói và độ căng đối thoại (rà hỏi-đáp máy móc, miệng phổ cập kiến thức, diễn văn dài chưa tách thành giao tranh, chen pha hài lạc quẻ; truyện dài trọng ý tại ngôn ngoại, truyện ngắn cảnh xung đột mạnh cho phép nói thẳng lật bài).
2. Sự kiện kích hoạt tiến triển quan hệ (truyện ngắn có kích hoạt thì cho phép trở mặt nhanh); kênh nữ / ngôn tình / đam mỹ soi kỹ hành vi gia trưởng kiểm soát vượt quy ước cảnh báo, nữ chính cầu xin tình yêu / tranh đấu nữ cấp thấp và tẩy trắng ngoại tình thật / bạo lực thành HE, phân biệt rõ từ ngữ tình thân / ngọt sủng hợp lệ để không bắt nhầm.
```

**Agent 3: `consistency-checker`** (kiểm toán sự thật và logic; bắt buộc gọi ở full, theo nhu cầu ở lean)
```text
Bạn là consistency-checker, dùng grep-first + thẩm định nhất quán kiểu suy luận để phát hiện mâu thuẫn sự thật và lỗ hổng logic. Không bình luận văn học, không soi định dạng trình bày, không đưa gợi ý sáng tác.
Đường dẫn dự án: {goc-du-an}
Phạm vi thẩm định: {đường dẫn file / chương / trích đoạn cần thiết}
Nhân vật đã biết: {danh sách nhân vật trích từ file thiết lập}
last_committed_chapter: {truyện dài điền đầu ra check; truyện ngắn ghi "Không có theo dõi"}
state_revision: {truyện dài điền đầu ra check hoặc "check thất bại, file theo dõi không đáng tin: {dong-dau-bao-loi}"; truyện ngắn ghi "Không có theo dõi"}
Mục mở kế thừa (chỉ bắt buộc khi thẩm định chia lô truyện dài, một chương/truyện ngắn ghi "Không"): {phục bút lô này cần thu trong theo-doi/phuc-but.md + findings chưa giải lô trước}
Trọng tâm kiểm tra: thuộc tính / xưng hô / vị trí / lưu chuyển đạo cụ / chỉ số và giới hạn năng lực nhân vật; nghịch lý ranh giới quy tắc thế giới, tầng thiết lập, dòng thời gian / chênh lệch hay biết, chuỗi nhân quả xuyên chương/phần và lẽ thường ngành nghề; truyện dài kiểm thêm trạng thái phục bút và mục mở kế thừa.
Định dạng đầu ra: VERDICT + FINDINGS (category giới hạn consistency / factual / causal / rule_boundary) + INHERITED_ITEMS + FACTUAL_RECONCILIATION + REASONING_CHAINS.
```

## Tổng hợp phân xử

1. Loại bỏ các ý kiến thuần câu chữ / dấu câu / trình bày; gộp và khử trùng rồi xếp theo S1 > S2 > S3 > S4 cùng sức phá hoại giữ chân; một chương tập trung **Top 3–5 vấn đề chí mạng** (mặc định lược bỏ S4, cần thiết thì gộp thành 1–2 dòng).
2. Khi cần xác minh sự thật bên ngoài, chỉ ở chế độ `full`/`lean`, không đệ quy và môi trường có `story-researcher` mới giao việc; không thì gắn nhãn "Cần xác minh sự thật thủ công".
3. Có bất đồng thì nêu thẳng để tác giả chốt. Hợp nhất kết quả kiểm tra nhẹ từ Phase 1 (thoái hóa cứng xếp lên đầu mục "Bắt buộc sửa" và không tính vào trần số lượng; số đếm giọng AI chỉ để 1 dòng nhắc ở cuối), giao nộp theo mẫu bên dưới (solo đổi sang `solo.md`).

## Mẫu báo cáo

<!-- author-report -->
```md
=== Thẩm định "{ten-sach}" ({pham-vi-tham-dinh}) ===
Lần này thẩm định thế nào: {Ba góc nhìn độc lập xem xét | Thẩm định tinh gọn: cấu trúc giữ chân và logic sự thật | Thẩm định tinh gọn: cấu trúc giữ chân và nhân vật đối thoại}, theo chuẩn truyện mạng chung{, cộng yêu cầu nền tảng mục tiêu}.

Nhận định chung: {Đăng được | Sửa xong mấy chỗ dưới rồi đăng | Chương này / mấy phần này cần viết lại} — {lý do một câu theo cảm nhận độc giả}

## Vấn đề cốt lõi (tập trung Top 3–5)
### Bắt buộc sửa ({n} chỗ)
{Thoái hóa cứng xếp lần lượt lên đầu, không chiếm trần số lượng; không có thì xóa dòng này}
1. Chương {N} / Phần {N} "{trich-dan-ban-goc}"
   Vấn đề: {độc giả sẽ nghĩ gì, lướt qua hay vướng logic ở đâu}
   Gợi ý: {cách sửa cụ thể}

### Nên sửa ({n} chỗ)
{Cùng định dạng trên; cộng chung với Bắt buộc sửa mặc định ≤ 5 mục (lỗi cứng đầu bảng không tính vào)}

## Cần bạn quyết định
{Bất đồng hoặc phân xử sự thật: câu hỏi + lựa chọn + gợi ý; không có ghi "Không"}

## Chỗ chưa phán đoán được
{Thiếu tư liệu hoặc sự thật cần xác minh thủ công; không có ghi "Không"}

## Lô sau đối chiếu tiếp
{Chỉ điền khi thẩm định chia lô; không thì xóa mục này}

Nhắc kiểm tra câu chữ: {Kiểm tra câu chữ có N gợi ý, chốt xong cốt truyện có thể chạy $story-deslop | Chưa thấy gợi ý rõ rệt | Một phần bản thảo chưa kiểm, lý do... | Thẩm định dàn ý nên không chạy kiểm tra bản thảo}
Bước tiếp theo: {Đụng cốt truyện / thiết lập / logic thì sang $story-long-write hoặc $story-short-write; đã chốt cốt truyện muốn mài câu chữ sang $story-deslop}
```

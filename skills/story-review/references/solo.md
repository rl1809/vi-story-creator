# story-review: Chế độ solo

Phiên hiện tại trực tiếp thẩm định, không spawn Agent. Nạp rubric chung theo Phase 1 và chồng bảng nền tảng (không đọc được thì dùng gói chuẩn tích hợp sẵn; truyện ngắn chồng `short-deslop.md` bảo vệ điểm bán truyện ngắn). **Chỉ thẩm định câu chuyện, giữ chân thương mại, nhân vật đối thoại và logic sự thật; không chấm cấp S1–S4 cho câu chữ / dấu câu / giọng AI bề mặt** (chỉ đính gợi ý số đếm kiểm tra nhẹ từ Phase 1 ở cuối báo cáo để chuyển sang `$story-deslop`).

Lần lượt thẩm định thẳng theo 3 góc nhìn:
1. **Cấu trúc và giữ chân thương mại**: đặt lên đầu bài kiểm tra "phủ quyết một phiếu điểm độc thương mại" và "trượt 120–150 từ màn hình đầu" (mở đầu/lời dẫn); kiểm điểm bán cốt lõi, điểm khóa trả phí 32%–44% cùng giữ bài tẩy (truyện ngắn), lực cản và trí thông minh phản diện (phản diện mất não dâng đầu / đi lướt không lực cản chấm S2), sổ cái dồn nén/giải phóng cảm xúc cùng móc câu kéo đọc tiếp; chấm theo định vị căng/chùng của chương này (chương tích lực / nuôi dưỡng / chuyển tiếp không áp cứng chương cao trào), đồng thời đối chiếu bảng nền tảng chồng thêm.
2. **Thiết lập nhân vật, đối thoại và quan hệ**: kiểm động cơ nhân vật và OOC, phân biệt giọng nói, cảm giác giao tranh đối thoại (cấm miệng sách giáo khoa và diễn văn dài một người) cùng sự kiện kích hoạt tiến triển quan hệ; kênh nữ / ngôn tình / đam mỹ kiểm giới hạn kiểm soát gia trưởng vượt ranh giới của nam chính và tính chủ thể / chống tranh đấu nữ cấp thấp của nữ chính (không bắt nhầm từ tình thân / ngọt sủng hợp lệ).
3. **Thiết lập và logic sự thật**: grep tên nhân vật, thuộc tính, thiết lập và từ khóa phục bút + kiểm nghịch lý ranh giới quy tắc, chuỗi nhân quả xuyên chương, chênh lệch hay biết hai dòng thời gian, lưu chuyển đồ vật, sổ sách chỉ số, đặt trước manh mối và lẽ thường thời đại / ngành nghề.
4. **Nhắc nhở theo dõi**: trong dự án truyện dài nếu bằng chứng bản thảo cho thấy `theo-doi/` có sai sót thì không sửa `theo-doi/`, đưa sự thật cần sửa vào mục "Cần bạn quyết định", nhắc cài trợ lý thẩm định rồi chạy `$story-review` hoặc nộp kèm khi sửa chương đó ở `$story-long-write`.
5. Sắp xếp theo Schema Findings thống nhất, gộp khử trùng, một chương tập trung **Top 3–5 vấn đề chí mạng**, chuyển thành báo cáo dễ hiểu bên dưới.

### Định dạng đầu ra chế độ solo

<!-- author-report -->
```md
=== Thẩm định "{ten-sach}" ({pham-vi-tham-dinh}) (tự thẩm định) ===
Lần này thẩm định thế nào: một mình tôi xem xét theo ba chiều cấu trúc giữ chân, nhân vật đối thoại và logic sự thật{; một câu nói rõ lý do}, {theo chuẩn truyện mạng chung | theo chuẩn tích hợp sẵn}{, cộng thêm yêu cầu Fanqie/Qimao truyện dài | Qidian truyện dài | JJWXC/kênh nữ truyện dài | nền tảng truyện ngắn}.

Nhận định chung: {Đăng được | Sửa xong mấy chỗ dưới rồi đăng | Chương này / mấy phần này cần viết lại} — {lý do một câu}

## Đối chiếu sự thật và logic
- Mâu thuẫn trước sau: {Không phát hiện | Chương/Phần N "..." mâu thuẫn với Chương/Phần M "..."}
- Nhân quả, quy tắc và chênh lệch hay biết: {Không phát hiện | ...}

## Vấn đề cốt lõi (tập trung Top 3–5)
### Bắt buộc sửa ({n} chỗ)
{Lỗi cứng do kiểm tra câu chữ bắt được như lặp, cắt cụt, ký tự rác xếp lần lượt lên đầu, không chiếm trần số lượng bên dưới; không có thì xóa dòng này}
1. Chương {N} / Phần {N} "{trich-dan-ban-goc}"
   Vấn đề: {độc giả sẽ nghĩ gì, lướt qua hay vướng logic ở đâu}
   Gợi ý: {cách sửa cụ thể}

### Nên sửa ({n} chỗ)
{Cùng định dạng trên; cộng chung với Bắt buộc sửa mặc định không quá 5 mục (lỗi cứng đầu bảng không tính vào)}

## Cần bạn quyết định
{Câu hỏi + lựa chọn + gợi ý của tôi; không có ghi "Không"}

## Chỗ chưa phán đoán được
{Thiếu tư liệu hoặc sự thật bên ngoài cần xác minh thủ công; không có ghi "Không"}

## Lô sau đối chiếu tiếp
{Chỉ điền khi thẩm định chia lô; không thì xóa mục này}

Nhắc kiểm tra câu chữ: {Kiểm tra câu chữ có N gợi ý, chốt xong cốt truyện có thể chạy $story-deslop | Chưa thấy gợi ý rõ rệt | Một phần bản thảo chưa kiểm được, lý do là... | Lần này thẩm định dàn ý nên không chạy kiểm tra bản thảo}
Bước tiếp theo: {gói hành động tối thiểu một câu: đụng cốt truyện/nhân vật/logic sang $story-long-write hoặc $story-short-write; đã chốt cốt truyện, chỉ mài câu chữ sang $story-deslop}
```

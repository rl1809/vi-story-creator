# story-review: Thẩm định chia lô nhiều chương

Đọc file này khi thẩm định nhiều chương, nguyên tập hoặc toàn truyện phải tách từ 2 lô trở lên (áp dụng cho cả full, lean, solo); thẩm định xong trong 1 lượt thì không cần đọc.

## Quy ước lưu trạng thái thẩm định xuyên lô

Khi chia lô duy trì file **{goc-du-an}/.story-review/state.md**:

1. Lô đầu chốt đầy đủ phạm vi và thứ tự; sau mỗi lô dùng file tạm cùng thư mục + rename để ghi đè nguyên tử `state.md`, không chỉ giữ trong hội thoại.
2. Chỉ ghi phạm vi đầy đủ, phần đã xong, lô kế tiếp và "tóm tắt findings chưa giải của lô trước" (gồm `location`, `issue`, phạm vi chương dự kiến kiểm lại / hồi đáp).
3. Trước khi mở lô kế tiếp đọc `state.md`, tiêm tóm tắt chưa giải vào prompt reviewer; các mục đã giải quyết hoặc người dùng bỏ qua thì không kế thừa nữa nhưng phải nói rõ ở lô này.
4. Mỗi dự án chỉ có đúng 1 phiên thẩm định xuyên lô; nếu phạm vi mới khác với mục chưa hoàn thành thì báo trước sẽ bỏ tiến độ cũ và chờ xác nhận, xong lô đầu mới ghi đè. Khi chạy tiếp nếu thấy `state.md` thiếu / hỏng hoặc vượt phạm vi thì báo lỗi dừng ngay, không đoán mò. Không chia lô thì không tạo file này.

**.story-review/** chỉ lưu tiến độ, không được mượn đường này sửa bản thảo, thiết lập, dàn ý hay `theo-doi/`.

## Trước khi mở mỗi lô

- **Tính liên tục xuyên lô**: đọc trước các dòng trong `theo-doi/phuc-but.md` đang ở trạng thái `Đã gieo` và chương dự kiến thu ≤ chương cuối của lô này, các file `theo-doi/nhat-ky-chuong/` liên quan và ảnh chụp nhân vật; tiêm tóm tắt chưa giải từ `state.md` làm "mục mở kế thừa" cho reviewer / consistency-checker (solo tự kiểm). Móc câu mở chưa đăng ký thì xếp vào ứng viên bảo trì, có bằng chứng bản thảo mới đưa vào giao dịch hiệu đính.
- **Nhắc nhở lộn thứ tự / chồng lấn**: khi thẩm định đoạn sau trước (ví dụ 300–400) rồi mới thẩm định đoạn trước (200–300), chỉ khi lô này thêm mới/sửa mục mở và chương dự kiến hồi đáp rơi đúng vào phạm vi đoạn sau đã thẩm định thì nhắc và đưa lựa chọn: "Thẩm định lại các chương bị ảnh hưởng / Thẩm định lại toàn lượng / Chỉ ghi việc cần làm (mặc định)".

## 4 bài kiểm tra trôi dạt chiều dọc ở giữa-cuối truyện (≥ Chương 30 / bắt buộc với chia lô)

1. **Trôi dạt giọng nói nhân vật**: đối chiếu 5 chương đầu, kiểm xem thay đổi về giọng điệu hay lập trường có căn cứ cốt truyện không;
2. **Mất cảm giác vì lạm phát**: kiểm xem cảnh giới / tài sản có phá trần không phanh, chiêu cũ bị vứt xó hay thoát khỏi thước đo vật giá đời thường không;
3. **Đánh rơi nhân vật phụ cũ**: kiểm xem đổi bản đồ có quét sạch nhân vật phụ cũ không, nhân vật phụ cốt lõi có biến mất > 40 chương không một lời giải thích không;
4. **Lặp và tự đánh nhau**: kiểm xem cùng chương có lặp máy móc cùng một lượt thoại, nhầm tên gần giống hay lệch tuổi tác / cấp bậc không.

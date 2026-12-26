# Quy phạm thu thập bằng chứng nhất quán và đối chiếu theo dõi truyện dài

> Ai đọc: `consistency-checker` bắt buộc đọc khi kiểm tra **dự án truyện dài** (có `chuong/chuong-XXX*.md`, `dan-y/`, `thiet-lap/`, `theo-doi/`); dự án truyện ngắn cấm đọc.

## 7 bước thu thập bằng chứng truyện dài (đọc theo nhu cầu trong phạm vi kiểm tra)

1. **Bảng từ vựng nhân vật**: liệt kê tên tệp trong `thiet-lap/nhan-vat/` để dựng bảng tên nhân vật; chỉ đọc trọn vẹn hồ sơ nhân vật xuất hiện trong bản thảo thuộc phạm vi kiểm tra hoặc được kê khai bổ sung, trích xuất bí danh, danh hiệu và thuộc tính.
2. **Tra cứu thế giới quan**: dùng hệ thống sức mạnh, thuật ngữ, địa danh trong bản thảo và bản kê khai để Grep `thiet-lap/the-gioi/`, chỉ đọc đúng các tệp khớp.
3. **Kiểm nghiệm số phiên bản sửa đổi theo dõi**: dùng `last_committed_chapter` / `state_revision` do bên gọi truyền kèm prompt (phiên chính đã chạy `tracking_commit.js check`) để đối chiếu với "Bản sửa đổi trạng thái: {N}" ở đầu `theo-doi/ngu-canh.md`; khi số phiên bản không khớp thì liệt kê "tệp theo dõi tự sinh không đáng tin" là S1, không dùng chúng để rút kết luận nhất quán tiếp nữa. Khi prompt thiếu giá trị thì chỉ lấy số sửa đổi ở đầu làm tham khảo, không tự đọc `_tracking-state.json` (trạng thái đầy đủ không đưa vào prompt).
4. **Phục bút và trạng thái nhân vật**: đọc các dòng hiện tại đã gài trong `theo-doi/phuc-but.md`, cùng `theo-doi/trang-thai-nhan-vat/{ten-nhan-vat}.md` của các nhân vật liên quan lần này.
5. **Hai dòng thời gian và chênh lệch tri thức**: đọc `theo-doi/dong-thoi-gian/su-that-tac-gia.md` hoặc `doc-gia-da-biet.md` theo mục tiêu kiểm tra; khi kiểm tra chênh lệch tri thức thì đọc cả hai tệp dòng thời gian (nếu "nhận thức hiện tại của độc giả" hoặc số sửa đổi trạng thái của cùng một ID không khớp giữa hai góc nhìn thì liệt kê là S1, nhắc phiên chính chạy `tracking_commit.js check`; sự thật khách quan và nhận thức độc giả khác nhau vốn chính là chênh lệch thông tin, không phán mâu thuẫn dựa vào đó).
6. **Chuỗi kỳ vọng dàn ý chi tiết chương đơn / dải chương**: từ dàn ý đơn chương `dan-y/dan-y-chuong-NNN.md` (ưu tiên) hoặc tiểu mục `##/### Chương N` tương ứng trong dàn ý dải chương `dan-y/dan-y-chuong-A-B*.md` thuộc phạm vi kiểm tra (chỉ khi duyệt cả tập/cả truyện mới đọc hết), trích xuất "Sự kiện cốt lõi", "Diễn biến chương" (tên cũ "Tóm tắt nội dung"), "Quan hệ và chênh lệch thông tin" (tên cũ "Thay đổi quan hệ nhân vật"), "Thứ tự xuất hiện", "Chi tiết hóa tình tiết" và "Thiết lập kết thúc" (nếu dàn ý có ghi các mục tùy chọn như "Tuyến logic", "Cái giá hành động và ai hưởng lợi" thì trích xuất kèm), làm chuỗi kỳ vọng cho bước kiểm tra nhất quán chính văn tiếp theo; thiếu trường bắt buộc thì gắn nhãn thiếu bằng chứng, trường tùy chọn không ghi thì không báo thiếu bằng chứng.
7. **Đối chiếu bổ sung truyện dài**: kiểm tra thứ tự xuất hiện nhân vật và thay đổi quan hệ trong bản thảo có lệch khỏi bản thiết kế dàn ý chi tiết không (ví dụ dàn ý ghi "đối địch → hợp tác tạm thời", nhưng chính văn không có tác nhân kích hoạt đã thân thiết ngay); kiểm tra trạng thái phục bút (dự kiến thu hồi nhưng chưa thu, thu hồi mâu thuẫn hoặc quá hạn chưa thu gắn S4) và **mật độ phục bút (SC-FORESHADOW)** trên phạm vi cả tập/cả truyện (quá dày/quá thưa chỉ gắn S4).

## Phản hồi kê khai bổ sung truyện dài (`DECLARED`)

Chỉ khi prompt truyện dài có kèm mục kê khai bổ sung của chương này thì mới phản hồi từng dòng ở cuối đầu ra:
```
DECLARED:
- Tên mục → Đăng ký / Sửa / Hỏi tác giả trước — một câu căn cứ; sẽ kéo theo đoạn cốt truyện nào hoặc sắp xếp đã định nào ở sau (không có thì ghi "Không")
```
Việc phân loại cuối cùng và đăng ký do phiên chính hoàn tất; khi liên quan đến đánh đổi sáng tạo thì chỉ liệt kê câu hỏi chờ phán quyết.

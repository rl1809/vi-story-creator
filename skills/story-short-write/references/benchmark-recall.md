# Tìm kiếm truyện mẫu tham chiếu và triệu hồi lát cắt giọng văn cho truyện ngắn

> Ai đọc: chỉ đọc khi dự án có `tham-chieu/`, `kho-phan-tich/` hoặc tác giả cung cấp truyện tham khảo; bình thường không đọc.

Truyện tham khảo không chỉ là "bằng chứng công thức": **độ dài đoạn dọc, nhịp khẩu ngữ, mật độ hội thoại và điểm rơi cảm xúc của truyện mẫu cùng thể loại có thể dùng thẳng để căn giọng văn cho bài này**; truyện mẫu khác thể loại chỉ mượn cấu trúc và nhịp điểm treo, không làm lệch chất giọng của thể loại đang viết.

> **Quy ước thư mục**: `kho-phan-tich/{tên truyện}/` ở gốc dự án lưu bản phân tích; `{thư mục truyện ngắn}/tham-chieu/{tên truyện}/` lưu bản sao riêng của bài này; tìm ở `tham-chieu/` trước rồi mới tới `kho-phan-tich/`.

## 1. Sàng lọc và khớp mẫu

1. **Liệt kê ứng viên, loại trừ chính bài này**: tra `kho-phan-tich/` và `tham-chieu/`, loại trừ chính truyện này và thư mục tự phân tích bản nhập vào; không có ứng viên thì viết theo gói thể loại.
2. **Xét theo cốt truyện xem mượn được gì**: so sánh xung đột chính, kỳ vọng độc giả và màn trả thưởng cuối giữa bài này với truyện ứng viên. Chỉ khi mượn được văn phong mới điền "Cùng thể loại" ở cột "Cùng thể loại / Khác thể loại" của truyện đó. Nếu khác thể loại hoặc chưa đủ căn cứ thì ghi lần lượt "Khác thể loại" hoặc "Chờ đánh giá", chỉ mượn cấu trúc và nhịp điểm treo. Trường thể loại của bản phân tích chỉ để tham khảo, trùng tên không tự động mở quyền. Nếu ghi chú cũ và giá trị cột mâu thuẫn, phải đánh giá lại và cập nhật cột trước khi gọi.
3. **Mời tác giả chốt**: liệt kê các truyện ứng viên cùng lựa chọn "Không dùng, viết thẳng theo gói thể loại". Truyện được chọn ghi vào mục "Sách tham khảo" trong `thiet-lap.md`, và chép `kho-phan-tich/{tên truyện}/` sang `{thư mục truyện ngắn}/tham-chieu/{tên truyện}/`. Có nhiều truyện mẫu thì chỉ chốt 1 bộ "Tham khảo chính", các bộ còn lại làm "Tham khảo thêm" chỉ mượn 1–2 cách xử lý cấu trúc. Khi chỉ định thư mục tham chiếu khác, chỉ đúng bộ "Tham khảo chính" đã đăng ký mới được kế thừa quyền mượn văn phong.

## 2. Trích xuất tham khảo truyện mẫu theo giai đoạn bằng script

Ưu tiên trích bằng script (kho cũ thiếu mục mới sẽ tự bỏ qua):

- **Ý tưởng / lên dàn ý (Phase 2)**: `node {gốc skill}/scripts/recall_short_benchmark.js --stage plan --project {thư mục truyện ngắn}` — tự đọc `_meta.json` (`genre_detected`, `structure_counts.reversal_type`, `voice_metrics`), `bao-cao-phan-tich.md` (đường đi cảm xúc lõi và công thức 8 quen 2 mới, 5 đoạn, đường cong cảm xúc, điểm nổ và điểm ngắt trả phí, mở đầu/kết thúc, đảo chiều, đầy đủ nhân vật và quan hệ, thu hồi móc câu và điểm yếu), `nut-tinh-tiet.md` để xem vị trí/chức năng/cảm xúc của từng nút, trích đoạn cốt truyện và chuỗi liên hoàn (trước khi mượn kiểm tra 3 việc: cốt truyện, nhân vật, bối cảnh; đánh dấu các đoạn liên hoàn không thể tách rời) cùng tối đa 3 cảnh trọng tâm được bung kỹ và điểm tránh hố trong `thu-phap-viet.md`; sách "Tham khảo thêm" chỉ mượn cấu trúc.
- **Viết theo lô (Phase 3)**: chạy `--stage opening|mid|climax` (gọn nhẹ khi đặt bút: chỉ nạp 1 xung đột/điểm treo của đoạn này; chỉ khi đã đăng ký cùng thể loại mới nạp đoạn mẫu nguyên tác và ≤2 câu thoại ngắn, không chất bảng thống kê hay đạo lý; dữ liệu đầy đủ và điểm tránh hố để dành `--stage revise`). Khi triệu hồi thành công nguyên tác cùng thể loại thì cắt gói thêm `--no-examples` để chỉ lấy mục "4. Kỹ thuật chính văn"; khi khác thể loại hoặc chờ đánh giá thì bỏ qua đoạn mẫu và thoại, chỉ giữ xung đột và nhịp độ.
- **Tinh chỉnh khử mùi AI (Phase 4)**: chạy `--stage revise --project {thư mục truyện ngắn}`, đối chiếu số liệu tham khảo văn phong, tỷ lệ trả phí, điểm yếu cần tránh, nhịp câu hay cùng thể loại và `state-check`.
- **Chưa phân tích & lằn ranh đỏ**: nếu mới có bản gốc thì nhắc chạy `$story-short-analyze` trước; nếu viết thẳng, chỉ khi đã đăng ký cùng thể loại mới được trích tay 2–3 đoạn mẫu nguyên tác dán vào mục "Sách tham khảo". Chỉ học cách ngắt đoạn, nhịp khẩu ngữ, cách đẩy cảnh và tương phản câu cú; cấm dùng lại tên người, đồ vật, câu gốc hay thứ tự tình tiết; số liệu thống kê không xem là mệnh lệnh cứng.

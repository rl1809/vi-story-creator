# Tìm kiếm truyện mẫu tham chiếu và triệu hồi trước khi viết (`benchmark-recall`)

> Ai đọc: đọc khi dự án có `tham-chieu/`, `kho-phan-tich/`, hoặc khi `build_writer_prompt.js` báo "Không đủ điều kiện rút gọn tham chiếu"; không có truyện mẫu và không cần tra lát cắt thì không đọc.

---

## 1. Tìm truyện mẫu tham chiếu khi mở truyện (Phase 1)

1. **Liệt kê ứng viên và loại trừ chính truyện này**: quét `kho-phan-tich/` ở gốc dự án và `tham-chieu/` trong thư mục truyện, loại bỏ thư mục trùng tên với chính truyện (tự phân tích bản thảo nhập vào không phải truyện mẫu tham chiếu, cấm sao chép vào `tham-chieu/`).
2. **Tiêu chuẩn chọn mẫu**: ưu tiên tác phẩm tầm trung chất lượng, cùng nền tảng, cùng thể loại và khung cấu trúc rõ ràng. Truyện mẫu chính chỉ chọn **1 bộ**. Phiên chính đọc đối chiếu tóm tắt và chính văn để kiểm tra kỳ vọng, cách đẩy tiến, góc nhìn và giọng văn. Chỉ khi hợp nhau và mượn được văn phong mới điền "Cùng thể loại" ở cột "Mượn văn phong" của dòng chính; còn lại điền "Chỉ mượn cấu trúc". Đổi sách phải đánh giá lại, bảng cũ thì bổ sung cột. Truyện mẫu phụ (≤2 bộ) chỉ mượn cấu trúc đơn điểm.
3. **Đăng ký và sao chép**: sau khi xác nhận thì ghi vào mục "Đăng ký tham chiếu" trong `thiet-lap/dinh-vi-the-loai.md`; lần đầu sao chép các thư mục/file `chuong/`, `nhan-vat/`, `cot-truyen/`, `thiet-lap/`, `van-phong.md` và `bao-cao-phan-tich.md` từ `kho-phan-tich/{truyen}/` sang `{thư mục truyện}/tham-chieu/{truyen}/`. Nếu không dùng truyện mẫu thì ghi "Truyện mẫu chính: Không".

## 2. Triệu hồi trước khi viết và tự động nạp theo giai đoạn

- **Thứ tự ưu tiên đường dẫn**: tìm ở `{thư mục truyện}/tham-chieu/{tên truyện}/` trước, không có thì lùi về `kho-phan-tich/{tên truyện}/`.
- **Xác định không có truyện mẫu**: đã ghi "Truyện mẫu chính: Không", hoặc chưa đăng ký và loại bỏ chính truyện xong không còn ứng viên. Lúc này bỏ qua bước rút truyện mẫu, dùng thẳng `thiet-lap/van-phong.md` của truyện (không có thì dùng đoạn mẫu trong gói thể loại).
- **Thứ tự thẩm quyền**: `cot-truyen/mo-dun-cam-xuc.md` quản lý nhu cầu độc giả và công thức tình tiết; `cot-truyen/nhip-do.md` quản lý cách đẩy thông tin, bung cảnh trọng tâm và điểm bùng nổ; `van-phong.md` chỉ quản lý cú pháp, độ dài đoạn, hội thoại, câu hay và đoạn mẫu; `thiet-lap/van-phong.md` của truyện cao hơn truyện mẫu.

### Triệu hồi tinh gọn và điều khiển bằng script

- **Rút gọn hợp lệ**: truyện có văn phong riêng (hoặc không có truyện mẫu), đã khớp gói thể loại, đồng thời mục "Cảm xúc mục tiêu" trong dàn ý chi tiết chương và các mục "Đoạn này cho độc giả mong gì / Cách xếp đoạn này" trong dàn ý tập đều hợp lệ.
- **Script triệu hồi độc lập**: khi tự viết hoặc đại tu, chạy `recall_long_benchmark.js --stage world|opening|volume|outline|draft|revise --project {thư mục truyện}` (kho cũ thiếu mục sẽ tự động bỏ qua).
- **Tự động nạp khi lập kế hoạch**: `build_architect_brief.js` nạp theo giai đoạn — `world` nạp cách chia tập/đa tuyến/tiến triển từng giai đoạn, đường đi cảm xúc mở đầu và công thức "8 phần quen thuộc 2 phần đổi mới", tương phản nhân vật/quan hệ sáng tối/bàn tay vàng và hệ thống sức mạnh; `volume` nạp vòng lặp nhịp độ/bảng phục bút xuyên chương và chuỗi cốt truyện liên hoàn (không tách rời + bàn giao kỳ vọng); `outline` nạp giai đoạn mở đầu (Chương 1–10), phân đoạn cốt truyện ứng viên (gồm nút tình tiết bên trong, đoạn kế nối liền, và **kiểm tra 3 điểm trước khi mượn: cốt truyện/nhân vật/bối cảnh**), ≤2 cảnh trọng tâm được bung kỹ và nền cảm xúc/đặt tên chương xuyên chương.
- **Viết chính văn và đại tu**: theo nguyên tắc "Lập kế hoạch ăn khung xương, chính văn chỉ ăn giọng văn và tính liên tục" — `build_writer_prompt.js` và `recall_long_benchmark.js --stage draft` chỉ nạp lát cắt nguyên tác cùng thể loại, neo nhịp tinh gọn/điểm tránh hố, neo nhập cuộc 3 chương vàng và 1 cảnh trọng tâm được bung (khác thể loại chỉ mượn cấu trúc không mượn văn phong); câu hay, chuyển cảm xúc trong chương và tổng kết đa chiều để dành cho `--stage revise --chapter {X}`.

### Triệu hồi toàn phần (khi không đủ điều kiện rút gọn)

1. **Mô-đun cảm xúc**: đọc `cot-truyen/mo-dun-cam-xuc.md` của truyện mẫu chính, chọn 1 thẻ `selected_emotion_module` sát nhất (độc giả muốn xem gì, chuỗi cảm xúc, đơn vị kịch tính, hạng mục thay thế được, hạng mục cấm sao chép); thiếu thì nhắc chạy `$story-long-analyze` bổ sung Giai đoạn 3.
2. **Nhịp độ**: đọc `cot-truyen/nhip-do.md` của truyện mẫu chính, chọn 1 mục `rhythm_reference` khớp (thông tin then chốt → cách mở rộng → chức năng đẩy tiến → hiệu quả nhịp độ); thiếu cũng nhắc như trên.
3. **Gói thể loại và văn phong**: lấy gói theo tên chính thức phiên chính đã chọn; văn phong ưu tiên `thiet-lap/van-phong.md` của truyện, nếu không có thì chỉ đọc `van-phong.md` của truyện mẫu chính đã xác nhận cùng thể loại (thiếu thì nhắc bổ sung Giai đoạn 6).
4. **Chương khớp và lát cắt nguyên tác**: chỉ khi được phép mượn văn phong, đọc cảnh rồi chọn 1 chương tương đồng về tóm tắt, kèm 1–2 đoạn mẫu nguyên tác khoảng 200–300 từ từ `van-phong.md` đưa vào chính văn (chỉ học nhịp xuống dòng và khẩu ngữ, cấm dùng lại tên riêng/đồ vật/câu gốc/chuỗi tình tiết).

## 3. Ngân sách khi có nhiều truyện mẫu (≥2 bộ)

- **Truyện mẫu chính** độc quyền văn phong và lát cắt nguyên tác; **truyện mẫu phụ** (Phụ > Tham khảo) không đọc `van-phong.md` hay nguyên tác của nó, chỉ mượn 1–2 điểm cấu trúc hoặc ý tưởng tình tiết rồi gộp vào mục "Triệu hồi cảm xúc & nhịp độ".
- Nếu đã triển khai `story-explorer`, có thể tra `benchmark_style_load`, vẫn kiểm tra lại quyền mượn văn phong; gặp `missing_primary_contract` thì dừng bổ sung phân tích, gặp `benchmark_book_missing` thì kiểm tra lại tên sách, không tự ý đổi truyện.

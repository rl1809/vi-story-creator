---
name: story-short-scan
version: 1.1.0
description: "Quét bảng xếp hạng truyện mạng ngắn. Phân tích dữ liệu truyện ngắn hot trên Fanqie truyện ngắn, Zhihu YanYan, Qimao, Heiyan, Dianzhong... để bắt nhanh các đề tài đón đầu xu hướng. Cách kích hoạt: $story-short-scan, \"quét bảng truyện ngắn\", \"truyện ngắn đang hot gì\", \"bảng xếp hạng truyện Zhihu\", \"bảng Fanqie truyện ngắn\"."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-short-scan: Quét bảng xếp hạng truyện mạng ngắn

Phân tích thị trường truyện ngắn dựa trên mẫu bảng xếp hạng thực tế, rút ra trải nghiệm cảm xúc độc giả, định hướng thể loại và cách kiểm chứng từ đề tài cùng phần giới thiệu. Độ nóng chỉ so sánh trong cùng chuẩn của một nền tảng (thứ hạng và tương tác phản ánh mức độ quan tâm chứ không phải chất lượng câu chuyện); xu hướng truyện ngắn đổi rất nhanh nên báo cáo bắt buộc ghi rõ ngày mẫu, phạm vi bao phủ, độ tin cậy và ngày cần quét lại.

---

## Quy trình quét bảng

### Phase 1: Xác nhận nền tảng và định hướng

Nếu người dùng đã nêu nền tảng hoặc định hướng thì dùng luôn (có hướng cụ thể thì quét sâu định hướng, không có hướng thì tổng quan toàn bảng, nhiều nền tảng thì so sánh), chỉ hỏi phần còn thiếu: **"Bạn muốn xem nền tảng nào, kênh nam hay kênh nữ, dạng truyện ngắn nào? Dianzhong thu thập trực tiếp được; Heiyan cần có tài khoản quản trị Heiyan và đăng nhập trước; Fanqie truyện ngắn, Zhihu YanYan và Qimao truyện ngắn vui lòng gửi ảnh chụp, văn bản hoặc liên kết bảng xếp hạng. Nếu có yêu cầu tuyển bài của biên tập viên thì gửi kèm luôn."**

---

### Phase 2: Xác định nguồn dữ liệu

| Chế độ | Mô tả | Khi nào dùng |
|---|---|---|
| **Thu thập bằng script** | Dianzhong, Heiyan: lấy dữ liệu trang nền tảng, xuất file có cấu trúc | Khi có môi trường Chrome (ưu tiên) |
| **Tác giả cung cấp** | Nền tảng chưa có script, hoặc tác giả đã có bảng xếp hạng | Fanqie truyện ngắn / Zhihu YanYan / Qimao truyện ngắn... |
| **Kiến thức tích hợp sẵn** | Dùng tư liệu thực chứng lịch sử để đề xuất đề tài chờ kiểm chứng | Khi không có mạng và tác giả cũng không có dữ liệu |

`scripts/` trong câu lệnh tính tương đối từ thư mục gốc skill này.

1. Chỉ đọc đúng tài liệu nền tảng đã chọn: [Dianzhong](references/platform-dianzhong.md) / [Heiyan](references/platform-heiyan.md) / [Nền tảng chưa có script](references/manual-rank-input.md). Trong đó có URL, câu lệnh, trường dữ liệu, xử lý lỗi, chiều phân tích và định dạng chuẩn hóa bảng do tác giả cung cấp.
2. Mỗi lần quét tạo mới thư mục đầu ra `quet-bang/{YYYYMMDD}/` (cùng ngày quét thêm gắn `-2`) để lưu bảng đợt này, không ghi nối vào thư mục cũ kẻo trộn bảng. Script tự đặt tên file, bảng của tác giả đặt theo quy ước trong tài liệu nền tảng; nền tảng nào lỗi thì bỏ qua. Khi so sánh thì đọc `tong-hop-quet-bang.md` của thư mục ngày trước.
3. Tổng hợp: `node scripts/aggregate-rank.js {thu-muc-dau-ra} --out {thu-muc-dau-ra}/tong-hop-quet-bang.md --sparse 10 --scale short`. **Phiên chính chỉ đọc bản tổng hợp này**; cần xem giới thiệu gốc và thông tin thiết lập nhân vật thì mới lấy mẫu: `node scripts/aggregate-rank.js {thu-muc-dau-ra} --sample {the-loai/nhan/tu-ten-sach} --n 5`.
4. Kiểm tra mục "Tình trạng thu thập" trong bản tổng hợp: bảng bị đánh dấu vấn đề (chưa giải mã được tên sách, không lấy được, chưa lấy được chi tiết) thì kiểm tra theo tài liệu nền tảng rồi quét lại; không quét lại được thì ghi rõ trong báo cáo kết luận không gồm bảng đó.
5. Tác giả gửi yêu cầu tuyển bài: lưu nguyên văn vào `yeu-cau-tuyen-bai.md` trong thư mục đầu ra; thể loại, số từ và hạn chót xem là điều kiện cứng.

**Kiến thức tích hợp sẵn:** bỏ qua bước tổng hợp, nạp [references/real-market-data.md](references/real-market-data.md), ghi rõ: "Phân tích dưới đây dựa trên dữ liệu thực chứng thị trường lịch sử; trước khi kiểm chứng bằng bảng xếp hạng thời gian thực chỉ nên xem là giả thuyết ứng viên", đồng thời liệt kê các trang nền tảng cần quét lại.

---

### Phase 3: Phân tích dữ liệu

Khi có mẫu thật, lấy kết quả tổng hợp và mục "Chiều phân tích" của tài liệu nền tảng làm chuẩn. Đánh giá xu hướng cần so sánh nhiều kỳ mẫu cùng quy chuẩn; khi chỉ dùng kiến thức tích hợp sẵn thì chỉ đưa ứng viên chờ kiểm chứng, không điền số lượng, tỷ trọng hay tăng/giảm hiện tại.

1. **Bảng xếp hạng cảm xúc**: phiên chính đọc giới thiệu hoặc bản gốc sẵn có để xem xung đột chính được giải quyết ra sao và kết bài hồi đáp điều gì. Mỗi bài tính đúng 1 cảm xúc chính theo bảng dưới. Tên sách và nhãn chỉ để tìm mẫu; thiếu nội dung tính "Chờ xác định". Ví dụ cùng gắn nhãn trinh thám, lật trần sự thật thiên về "Sốc lật kèo", còn để lại mối đe dọa không giải thích nổi thiên về "Nghĩ kỹ rợn người".
2. **Đề tài nóng**: tìm tín hiệu lặp từ bản tổng hợp, sau đó đọc mẫu xác nhận tuyến chính, thiết lập hoặc bối cảnh xuất hiện đi xuất hiện lại. Cần gợi ý thể loại thì nêu ứng viên theo nội dung thực kèm căn cứ, xem [Khớp đề tài](references/topic-match.md).
3. **Phân bố độ dài**: xem phân bố số từ và trung vị số từ từng thể loại trong bản tổng hợp.
4. **Cách viết giới thiệu và tên sách**: lấy mẫu xem phần giới thiệu đưa xung đột lên trước và để treo hồi hộp thế nào, quy cách tên sách (phân biệt tên hình ảnh/khái niệm cực ngắn kiểu Zhihu vs tiêu đề dài 2 vế ngôi thứ nhất ở nền tảng đại chúng); có thể đối chiếu quy luật thực chứng trong [real-market-data.md](references/real-market-data.md).
5. **Loại kết bài**: phân loại theo kết cục nhận diện được (Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở, hoặc ghi gọn HE / BE / Mở); chỉ thống kê trên các mẫu nhìn rõ kết cục.
6. **Mô hình nhân vật**: các kiểu nhân vật chính xuất hiện lặp lại trong giới thiệu lấy mẫu.

| Cảm xúc | Xem cảm giác đọng lại cho độc giả sau khi giải quyết xung đột |
|---|---|
| Day dứt khó quên | Quan hệ hoặc cơ hội then chốt bị bỏ lỡ và không thể cứu vãn |
| Sốc lật kèo | Sự thật mới khiến độc giả hiểu lại toàn bộ tình tiết trước đó |
| Xả cảm giác đã | Nén ức chế cuối cùng cũng phản công, lật đời hoặc thanh toán |
| Chữa lành ấm áp | Được đón nhận, che chở hoặc quan hệ dần hàn gắn |
| Nghĩ kỹ rợn người | Bề ngoài tưởng xong nhưng vẫn thấy mối đe dọa hiện hữu |
| Đồng cảm xúc động | Hoàn cảnh đời thường hoặc lựa chọn khó khăn khiến độc giả nhập tâm |

---

### Phase 4: Xuất báo cáo quét bảng

Báo cáo nêu kết luận thị trường và các hướng có thể viết. Không đưa tên script, câu lệnh hay trạng thái thu thập vào báo cáo; nền tảng không lấy được nói gọn một câu lý do. Mục nào trong mẫu thiếu dữ liệu thì bỏ hẳn; mẫu đơn kỳ không viết mục "Biến động", tư liệu lịch sử không điền số lượng hay độ nóng hiện tại. Dianzhong và Heiyan lấy danh mục đang đăng chứ không phải bảng độ nóng: khi chỉ có dữ liệu của hai nơi này thì "Số lượng trên bảng" đổi thành "Số lượng đang đăng", cột trung vị độ nóng với Dianzhong ghi "Trung vị điểm đánh giá", với Heiyan thì bỏ đi, không khẳng định bài nào đang nổ.

Hiển thị báo cáo cho tác giả đồng thời ghi vào `ket-luan-quet-bang-truyen-ngan.md` trong thư mục đầu ra: chưa có file thì tạo phần đầu theo mẫu trong [references/topic-match.md](references/topic-match.md) trước, sau đó ghi báo cáo thành mục "Kết luận quét bảng" (đã có thì thay nguyên mục).

<!-- author-report -->
```md
## Kết luận quét bảng: {Tên nền tảng}

### Tổng quan thị trường
- Ngày quét: {ngày}
- Phát hiện cốt lõi: {tóm tắt một câu}
- Độ tin cậy: {bao nhiêu bài mẫu, từ những bảng nào}; nên quét lại quanh ngày {ngày}

### Bảng xếp hạng cảm xúc
| Hạng | Cảm xúc | Số lượng trên bảng | Tác phẩm tiêu biểu |
|---|---|---|---|
| 1 | {cảm xúc} | {N bài} | {tiêu đề} |

### Đề tài nóng
| Thể loại | Số lượng trên bảng | Trung vị độ nóng ({đơn vị độ nóng}) | Tác phẩm tiêu biểu |
|---|---|---|---|
| {thể loại} | {N bài} | {số liệu} | {tiêu đề} |

### Góc nhìn dữ liệu then chốt
- Khoảng độ dài: mẫu tập trung trong {X}–{Y} từ
- Cách viết giới thiệu: {cách viết tần suất cao}
- Xu hướng kết bài: {tỷ trọng Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở (hoặc HE/BE/Mở)}
- Đặc trưng tiêu đề: {quy luật đặt tên}
- Từ khóa thiết lập nhân vật: {kiểu nhân vật chính tần suất cao}

### Biến động (so với {ngày kỳ trước})
- Tăng nhiệt: {thể loại hoặc cảm xúc} — {số bài hoặc độ nóng thay đổi thế nào}
- Hạ nhiệt: {thể loại hoặc cảm xúc} — {số bài hoặc độ nóng thay đổi thế nào}

### Hướng đáng viết
1. {Hướng + cách giằng co cảm xúc + số bài cùng hướng}
2. {Hướng + cách giằng co cảm xúc + số bài cùng hướng}
3. {Hướng + cách giằng co cảm xúc + số bài cùng hướng}

### Chốt một câu
{kết luận sắc gọn}
```

---

### Phase 5: Khớp đề tài

Đọc trước mục "Kết luận quét bảng" trong `ket-luan-quet-bang-truyen-ngan.md` cùng `tong-hop-quet-bang.md` và `yeu-cau-tuyen-bai.md` (nếu có) trong cùng thư mục; chế độ kiến thức tích hợp không có bảng tổng hợp thì chỉ đọc ứng viên lịch sử.

Tập trung hỏi một câu cho các thông tin tác giả chưa cung cấp: **"Bạn dự định gửi nền tảng nào (hay tự đăng)? Trong tay có tư liệu gì, sở trường viết gì? Dự định viết khoảng bao nhiêu từ?"** Nếu tác giả không muốn trả lời thì cứ đưa hướng theo mẫu, tính khả thi tối đa ghi "Trung bình".

Ghi mục "Khớp đề tài" vào cùng file theo [references/topic-match.md](references/topic-match.md). Ưu tiên các hướng có tín hiệu mẫu rõ ràng và tư liệu/điều kiện của tác giả đỡ nổi.

---

## Kết nối quy trình

Tìm được hướng muốn phân tích truyện mẫu -> `$story-short-analyze`; viết ngay -> `$story-short-write`; hợp truyện dài hơn -> `$story-long-scan`.

---
name: story-long-scan
version: 1.0.0
description: "Quét bảng xếp hạng truyện mạng dài kỳ. Phân tích bảng xếp hạng và dữ liệu sách mới trên Qidian, Fanqie, JJWXC, Qimao, Ciweimao... để rút ra xu hướng thị trường và đề tài hot. Cách kích hoạt: $story-long-scan, \"quét bảng truyện dài\", \"truyện dài đang hot gì\", \"bảng xếp hạng Qidian\", \"quét sách mới Qimao\"."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-long-scan: Quét bảng xếp hạng truyện mạng dài kỳ

Bạn phụ trách nhận diện các đề tài ứng viên từ các mẫu lặp lại trên bảng xếp hạng truyện dài, kết hợp điều kiện của tác giả để đưa ra tính khả thi, rủi ro thất bại và hành động kiểm chứng. Thứ hạng của một cuốn lẻ chỉ mang tính manh mối; chỉ có mô thức lặp lại trên nhiều bảng và nhiều tác phẩm gần đây mới đủ cơ sở nhận định xu hướng. Độ nóng mỗi nền tảng chỉ so sánh theo chỉ số công khai của chính nền tảng đó (Fanqie xem lượt đang đọc, Qidian xem bảng trả phí và tổng đề cử, JJWXC xem lượt lưu, dịch dinh dưỡng và điểm tích lũy, Qimao xem chỉ số độ nóng); dữ liệu hậu trường như tỷ lệ đọc hết, lượng theo dõi sát hay tỷ lệ chuyển đổi đặt mua khi chưa có thì không đưa kết luận.

---

## Quy trình quét bảng

### Phase 1: Xác nhận nền tảng và định hướng

Kế thừa các điều kiện tác giả đã cung cấp; phần nào thiếu thì hỏi một lần kèm lựa chọn:

- Nền tảng: Qidian / Fanqie / JJWXC / Qimao / Ciweimao / So sánh nhiều nền tảng
- Kênh (chỉ Fanqie và Qimao mới chia): Nam / Nữ / Xem cả hai
- Xem gì: Sách mới đang nổi lên (lấy thêm mẫu sách mới) / Mặt bằng trưởng thành (chỉ lấy bảng mặc định)
- Có định hướng thể loại nào đang quan tâm không (không có thì tổng quan toàn bảng)

---

### Phase 2: Xác định nguồn dữ liệu

| Chế độ | Mô tả | Khi nào dùng |
|---|---|---|
| **Thu thập bằng script** | Lấy trực tiếp dữ liệu trang nền tảng, xuất file bảng xếp hạng có cấu trúc | Ưu tiên; bảng xếp hạng Qidian không cần Chrome |
| **Tác giả cung cấp** | Tác giả dán văn bản bảng xếp hạng, ảnh chụp màn hình hoặc gửi file có sẵn | Khi tác giả đã có dữ liệu hoặc script không lấy được |
| **Kiến thức tích hợp sẵn** | Chỉ phân tích dựa trên các đề tài ứng viên lịch sử | Khi không có mạng và tác giả cũng không có dữ liệu |

#### Chế độ thu thập bằng script

`scripts/` trong câu lệnh tính tương đối từ thư mục gốc skill này.

1. Mỗi lần quét tạo mới thư mục `quet-bang/{YYYYMMDD}/` trong thư mục làm việc (cùng ngày quét thêm thì gắn `-2`), bên dưới gọi là `{outdir}`. Không ghi nối vào thư mục cũ kẻo bước tổng hợp trộn nhầm bảng cũ.
2. Chỉ đọc tài liệu nền tảng đã chọn: [Qidian](references/platform-qidian.md) / [Fanqie](references/platform-fanqie.md) / [Qimao](references/platform-qimao.md) / [JJWXC](references/platform-jjwxc.md) / [Ciweimao](references/platform-ciweimao.md). Chạy lệnh mặc định theo kênh và mục "Xem gì" ở Phase 1; nền tảng cần Chrome thì khởi động bằng `$browser-cdp` trước.
3. Tổng hợp: `node scripts/aggregate-rank.js {outdir} --out {outdir}/tong-hop-quet-bang.md`. **Phiên chính ban đầu chỉ đọc bản tổng hợp**: phân bố thể loại, số sách sau khử trùng, trung vị độ nóng và số từ, nhãn, từ ngữ tên sách, trùng lặp đa bảng và tác phẩm tiêu biểu. Phân loại và nhãn trên bảng chỉ phản ánh cách gắn của nền tảng. Khi khái quát thể loại, độc giả hoặc cách viết, phiên chính phải đọc tóm tắt hoặc bản gốc sẵn có để dẫn chứng từ mâu thuẫn chính, lý do đọc tiếp liên tục và hồi đáp cao trào; thiếu bằng chứng thì chỉ báo phân bố nền tảng.
4. Xem mục "Tình trạng thu thập" trong bản tổng hợp: các bảng có đánh dấu vấn đề (chưa giải mã được tên sách, không lấy được, chỉ có danh sách sách, không lấy được chi tiết) thì kiểm tra theo mục "Khi không thu thập được" của tài liệu nền tảng rồi quét lại; không quét lại được thì ghi rõ trong báo cáo rằng kết luận không bao gồm bảng đó. Bảng chỉ thiếu số độ nóng không tính là lỗi: thể loại và số từ vẫn dùng bình thường, chỉ không đưa vào kết luận độ nóng.
5. Khi phân tích thiết lập nhân vật mới, góc cắt mới và tình tiết mới thì lấy mẫu theo nhu cầu: `node scripts/aggregate-rank.js {outdir} --sample {the-loai/nhan/tu-ten-sach} --n 5`, mỗi lần một hướng. Số lần trúng có thể gồm trùng đa bảng; số lượng mẫu phải khử trùng theo tên sách + tác giả cùng nền tảng.

#### Tác giả cung cấp

Nếu đã có file bảng xếp hạng thì đưa vào `{outdir}` để tổng hợp. Nếu tác giả gửi liên kết, nhờ tác giả sao chép nội dung trang hoặc chụp màn hình (Fanqie, Qidian có chống bot nên lấy thẳng trang thường thất bại). Chuyển văn bản/ảnh chụp về định dạng: dòng đầu `# {Nền tảng} · {Tên bảng}`, tên nền tảng chỉ dùng Qidian / Fanqie / JJWXC / Qimao / Ciweimao để gộp được với dữ liệu script; mỗi cuốn một đoạn `### #{Thứ hạng} {Tên sách}`, dòng sau `*Tác giả · Thể loại · Đang ra · 1.200.000 từ · 35.000 lượt lưu*` (độ nóng ghi "con số + đơn vị", có nhãn thì thêm `**Nhãn:** a, b`). Lưu vào `{outdir}` rồi tổng hợp tương tự.

#### Kiến thức tích hợp sẵn

Đọc [references/genre-trends.md](references/genre-trends.md); đầu báo cáo ghi rõ: "Phân tích dưới đây dựa trên các đề tài ứng viên lịch sử, chưa có dữ liệu bảng xếp hạng thời gian thực đối chiếu, chỉ nên xem là giả thuyết chờ kiểm chứng", đồng thời liệt kê các bảng cần quét lại.

---

### Phase 3: Phân tích dữ liệu

Lấy kết quả tổng hợp làm chính, xem theo mục "Chiều phân tích" của nền tảng đã chọn trước rồi mới xem các chiều chung:

1. **Phân bố thể loại**: số cuốn, tỷ trọng và trung vị độ nóng. Fanqie lấy mẫu đều theo từng thể loại (bản tổng hợp sẽ ghi chú), nên số cuốn là trần lấy mẫu; độ nóng/lạnh của thể loại phải nhìn trung vị độ nóng và ngưỡng cao của nền tảng (top 25%).
2. **Tín hiệu đề tài mới**: bảng sách mới, mẫu sách mới trong kho và độ trùng lặp đa bảng; bản tổng hợp chỉ hiển thị cột "Bảng sách mới" khi đồng thời thu thập được cả bảng sách mới lẫn bảng khác. Khi thư mục ngày trước có `tong-hop-quet-bang.md`, so sánh trên cùng nền tảng, cùng bảng và phạm vi lọc.
3. **Sách cũ nhóm đầu**: các bộ dài hàng triệu từ, ra nhiều năm trên bảng nguyệt phiếu, bán chạy hay đọc nhiều chỉ đại diện cho lượng độc giả tồn kho của thể loại đó, không đại diện cho khả năng mở sách mới hiện tại sẽ bứt lên; đánh giá hướng mới lấy bảng sách mới và sách mới trong kho làm chính.
4. **Biến động đề tài kinh điển**: đề tài gạo cội đang tăng, ổn định hay giảm; không có dữ liệu kỳ trước thì chỉ mô tả hiện trạng.
5. **Số từ**: phân bố số từ và trung vị số từ từng thể loại.
6. **Mô thức tên sách**: từ ngữ thường gặp trong tên sách + tên tác phẩm tiêu biểu.
7. **Điểm bán trong phần giới thiệu**: từ khóa nhãn hot + giới thiệu tác phẩm tiêu biểu. Dữ liệu chỉ có giới thiệu (tổng hợp cắt còn ~30 ký tự/từ ngắn, thu thập cắt còn ~100 ký tự/cụm), cách viết mở đầu để dành cho bước phân tích truyện xác minh.
8. **Yếu tố mới**: lấy mẫu bản ghi gốc cho các hướng ứng viên, đánh dấu thiết lập nhân vật mới, góc cắt mới và mô-típ tình tiết mới.

---

### Phase 4: Xuất báo cáo quét bảng

Báo cáo trình bày các kết luận được mẫu đợt này nâng đỡ và các hướng tác giả có thể viết; quét đơn kỳ thì bỏ cột "Xu hướng" (chỉ thêm khi so sánh với kỳ trước). Không đưa tên script, câu lệnh hay trạng thái thu thập vào báo cáo; khi thiếu bảng nói rõ "Bảng XX đợt này chưa lấy được (lý do), kết luận không bao gồm bảng này". Bảng xếp hạng độ nóng thể loại xếp từ trung vị cao xuống thấp; nền tảng không có số độ nóng thì xếp theo số cuốn; so sánh toàn nền tảng nói bằng lời dễ hiểu như "nóng hơn ba phần tư số sách toàn nền tảng", không viết P75.

Trình bày báo cáo cho tác giả đồng thời ghi vào `{outdir}/quyet-dinh-de-tai.md`: chưa có file thì tạo phần đầu theo mẫu trong [references/topic-decision.md](references/topic-decision.md) trước, sau đó ghi báo cáo thành mục "Kết luận quét bảng" (đã có mục cùng tên thì thay nguyên mục). Dù tác giả chỉ quét bảng chưa chọn đề tài thì kết luận vẫn được lưu lại.

<!-- author-report -->
```md
## Kết luận quét bảng: {Tên nền tảng}

### Tổng quan thị trường
- Ngày quét: {ngày}
- Phát hiện cốt lõi: {tóm tắt một câu}

### Bảng xếp hạng độ nóng thể loại
| Hạng | Thể loại | Số cuốn | Trung vị độ nóng | Tác phẩm tiêu biểu |
|---|---|---|---|---|
| 1 | {thể loại} | {N cuốn} | {số + đơn vị độ nóng} | {tên sách} |

### Tín hiệu đề tài mới
- {đề tài mới xuất hiện hoặc đang tăng, kèm căn cứ}

### Diễn biến đề tài kinh điển
- {hiện trạng các đề tài lâu năm, kèm căn cứ}

### Trích xuất yếu tố mới
- Thiết lập nhân vật mới: {mô tả mô thức mới + tác phẩm tiêu biểu}
- Góc cắt mới: {điểm vào thấy từ giới thiệu + tác phẩm tiêu biểu}
- Tình tiết / mô-típ mới: {mô tả tình tiết mới + tác phẩm tiêu biểu}

### Góc nhìn dữ liệu then chốt
- Khoảng số từ: các tác phẩm lên bảng tập trung ở {X}–{Y} từ
- Đặc trưng tên sách: {tóm tắt mô thức đặt tên}
- Từ khóa nhãn hot: {các nhãn xuất hiện nhiều}

### Các hướng đáng chú ý
1. {Hướng + vì sao đáng chú ý + số cuốn cùng hướng, có xuất hiện ở sách mới không}
2. {Hướng + vì sao đáng chú ý + số cuốn cùng hướng, có xuất hiện ở sách mới không}
3. {Hướng + vì sao đáng chú ý + số cuốn cùng hướng, có xuất hiện ở sách mới không}

### Chốt một câu
{kết luận một câu}
```

---

### Phase 5: Quyết định đề tài

Làm theo 4 bước chọn đề tài, quy tắc tính khả thi và mẫu trong [references/topic-decision.md](references/topic-decision.md), ghi 2–3 đề tài đề xuất vào `{outdir}/quyet-dinh-de-tai.md`.

**Nối tiếp từ file:** đọc trước mục "Kết luận quét bảng" trong `{outdir}/quyet-dinh-de-tai.md` và `tong-hop-quet-bang.md`, không dựa vào trí nhớ hội thoại; thiếu cả hai thì quay về Phase 2.

**Khi thiếu thông tin, hỏi bù điều kiện dự án từ tác giả:** "Nền tảng mục tiêu, tư liệu sẵn có, thể loại thế mạnh hoặc giới hạn viết, và độ dài dự kiến của bạn là gì?"

---

## Kết nối quy trình

**Chuỗi quy trình:** Truyện dài (Bước 1/3) — muốn phân tích sách đối chiếu trước thì chạy `$story-long-analyze`, muốn mở sách viết ngay chạy `$story-long-write`, hợp truyện ngắn hơn thì chuyển sang `$story-short-scan`.

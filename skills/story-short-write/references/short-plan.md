# Truyện ngắn Phase 1–2: Chốt điểm bán, chọn gói và lập kế hoạch gọn nhẹ

> Chỉ đọc khi khởi tạo ý tưởng truyện ngắn, chọn gói thể loại, hoặc viết/bổ sung `thiet-lap.md` và `dan-y-phan.md`; Phase 3 viết bản thảo và Phase 4 nghiệm thu không nạp file này.

## Phase 1: Chốt móc câu cốt lõi, nền tảng và thể loại

Quét lên/xuống 3 cấp thư mục (gồm `quet-bxh/` và thư mục ngày mới nhất `quet-bxh/{YYYYMMDD}/`); nếu có `ket-luan-quet-bxh-truyen-ngan.md` mới nhất thì đọc đề xuất đầu tiên trong mục "Khớp đề tài"; quá ngày cần quét lại thì nhắc đã hết hạn.

Hỏi gọn trong một câu để chốt mâu thuẫn lõi / ý tưởng não động, nền tảng (Yanyan / Qimao / Fanqie / Heiyan / Mini-program / Chưa định) và cảm xúc chủ đạo; rõ rồi thì chọn gói sang Phase 2, mơ hồ thì đối chiếu bảng sau:

| Loại cảm xúc | Bối cảnh phù hợp | Gói thể loại thường gặp |
|---|---|---|
| Ý nan bình | Ngược luyến, tiếc nuối, bỏ lỡ | Truy thê hỏa táng trường / Cổ ngôn tình duyên / Ngọt sủng (ngược trước ngọt sau) / Vườn trường thanh xuân thầm thích / Tình thân ấm áp cứu rỗi |
| Đảo chiều gây sốc | Trinh thám, lệch thân phận, phá lối mòn | Trinh thám huyền bí / Não động thiết lập / Đô thị huyền học kỳ ảo / Tiên hiệp kỳ ảo |
| Giải tỏa sảng khoái | Vả mặt, nghịch tập, phản sát | Thế tình vả mặt / Công sở phản kích / Báo thù vả mặt / Tổng tài hào môn / Showbiz ngôi sao / Nam đô thị phản kích / Nam lịch sử giả tưởng / Nam trọng sinh vườn trường / Nam huyền huyễn cao võ / Niên đại trọng sinh vả mặt / Trạch đấu cung đấu / Tiên hiệp kỳ ảo / Mạt thế trọng sinh sinh tồn |
| Chữa lành ấm áp | Trưởng thành, ngọt sủng, cứu rỗi | Ngọt sủng / Đam mỹ song nam chủ / Vườn trường thanh xuân thầm thích / Tình thân ấm áp cứu rỗi |
| Nghĩ kỹ rợn người | Trinh thám, quy tắc, dân gian | Trinh thám huyền bí / Quy tắc dân gian quái đàm |
| Đồng cảm xúc động | Hiện thực, gia đình, hôn nhân | Thế tình vả mặt / Tình thân ấm áp cứu rỗi / Truy thê hỏa táng trường / Vườn trường thanh xuân thầm thích |

## Phase 2: Viết `thiet-lap.md` và `dan-y-phan.md`

Trước tiên chạy `slice-genre-pack.js --list` để xem tên gói chính thức, sau đó đọc phần mở đầu và điểm bán lõi của các gói ứng viên. Chọn một gói dựa vào **xung đột chính, điểm trả thưởng độc giả chờ nhất và cái kết**. Ví dụ cùng viết hào môn: tranh cổ phần chọn `tong-tai-hao-mon`, dứt tình rồi hối hận chọn `truy-the-hoa-tang-truong`. Thật sự không có gói chuyên thì chọn `truyen-ngan-tong-hop`, yếu tố phụ ghi vào tóm tắt. Chốt xong ghi vào mục "Thể loại:", chạy `--stage plan --genre {tên gói chính thức}` lấy **mục 1–3**; có truyện mẫu thì đối chiếu cốt truyện, nhân vật và bối cảnh theo `benchmark-recall.md`.

**Truyện nhập sẵn**: khi đã có mục "Cách viết của phần đã viết", chỉ bổ sung các chỗ `[Chờ bổ sung]`, giữ nguyên các phần đã viết. Nếu thể loại đang là `[Chờ bổ sung]`, bí danh cũ hoặc mô tả tự do thì trước khi viết tiếp phải chọn lại tên gói chính thức theo chính văn đã có. Đường dẫn tương đối đầy đủ của gói sẵn có cũng giữ lại được. Đặt tên nhân vật né tên sáo mòn hay gặp của AI, trừ khi tác giả chỉ định.

<!-- Máy đọc theo tên mục: Nền tảng mục tiêu, Số từ mục tiêu, Tông nền tảng, Tóm tắt một câu, Điểm tựa giữ bài, Mô-típ dùng trong truyện, Quy ước văn phong, Tác giả đã chốt, Điểm chính ý tưởng (Thể loại, 5 trường Phản diện, Loại cú ngoặt, Cú ngoặt ở, Điểm trả phí); 5 tên cột trong dan-y-phan.md và "Câu thoại giữ nguyên văn". Nếu đổi tên phải kiểm tra đồng bộ script và mẫu nhập. -->

```markdown template=thiet-lap-truyen-ngan
## Khung cốt lõi truyện ngắn

### Thông tin cơ bản
- Tiêu đề (tạm định): {}
- Số từ mục tiêu: {chưa định ghi 8000-11000}
- Nền tảng mục tiêu: {Zhihu Yanyan / Fanqie / Qimao / Heiyan / Dianzhong / Mini-program / Chưa định}
- Tông nền tảng: {góc nhìn, nhịp độ, dấu câu và ký hiệu ngoặc kép, chương đầu và điểm treo trả phí}
- Cảm xúc mục tiêu: {Giải tỏa sảng khoái / Ý nan bình / Đảo chiều gây sốc / Chữa lành ấm áp / Nghĩ kỹ rợn người / Đồng cảm xúc động}

### Tóm tắt một câu
{Điểm nổ mở đầu + giằng co cốt lõi + móc trả phí + thanh toán cuối cùng}

### Nháp lời dẫn mở đầu
{Bản nháp lời dẫn đi thẳng vào vấn đề 150–300 từ: 3 câu đầu lao ngay vào sự kiện / lời thoại / tiền cược, không thuần tả cảnh}

### Điểm tựa giữ bài
- Hướng đi tổng thể: {nén trước bật sau / vươn lên xuyên suốt / nhiều lần lên xuống / ngọt trước vỡ sau / bẻ gắt phút cuối}
- Cuối cùng trả thưởng gì: {thanh toán sổ sách rõ ràng, kết quả vả mặt hoặc sự thật cốt lõi}
- Phía trước gài thế nào: {tiền cược, lá bài ngầm hoặc chênh lệch thông tin}

### Phác họa nhân vật nhanh
- {Nhân vật chính}: {nhãn dễ nhận diện}; giọng điệu: {}; lá bài tẩy: {}
- {Phản diện}: {nhãn dễ nhận diện, đặc điểm ăn nói và lập trường khi xuất hiện}
- Quan hệ: {xung đột lõi và vị trí đám đông vây xem / kẻ tiếp tay}

### Mô-típ dùng trong truyện
- {Giới hạn 2–3 mục; Mô-típ 1}: {rơi ở phần nào, đánh nổ ra sao}
- {Mô-típ 2}: {rơi ở phần nào, nâng cấp lật kèo ra sao}

### Quy ước văn phong
- {yêu cầu khẩu ngữ, ngôi kể hoặc dấu câu; không có ghi "Không"}

### Tác giả đã chốt
- {lằn ranh đỏ, sở thích hoặc phương án đã loại; không có ghi "Không"}

### Sách tham khảo (khi có truyện mẫu)
| Tên truyện | Tham khảo chính / Tham khảo thêm | Cùng thể loại / Khác thể loại | Cách viết học được |
|---|---|---|---|
> Đoạn mẫu tham khảo (chỉ dán khi truyện đó đăng ký là Cùng thể loại; chỉ học cách ngắt đoạn và nhịp khẩu ngữ)

## Điểm chính ý tưởng
- Thể loại: {một tên gói thể loại chính thức}
- Phản diện:
  - Thân phận: {}
  - Động cơ: {}
  - Cách gây hại: {}
  - Điểm yếu chí tử: {}
  - Kết cục: {}
- Loại cú ngoặt: {Đảo chiều thân phận / Đảo chiều góc nhìn / Đảo chiều động cơ / Đảo chiều dòng thời gian / Đảo chiều thông tin / Đảo chiều nhận thức / Không đảo chiều}
- Cú ngoặt ở: Phần {X} (tổng {Y} phần)
- Điểm trả phí: Cuối phần {N}
```

Không có phản diện thì ghi `- Phản diện: Không ({lý do})`; không có đảo chiều truyền thống thì ghi `- Loại cú ngoặt: Không đảo chiều` và `- Cú ngoặt ở: Không áp dụng ({lý do})`.

```markdown template=dan-y-phan
| Vị trí trong toàn truyện | Chuyện xảy ra trong phần này | Cảm xúc | Điểm dừng cuối phần | Số từ mục tiêu |
|---|---|---|---|---|
```

- `Vị trí trong toàn truyện`: `Mở đầu nhập cuộc` / `Nâng cấp miễn phí` / `Điểm treo trả phí` / `Phản kích liên hoàn` (hoặc `Đảo chiều`) / `Thanh toán khép lại`.
- `Chuyện xảy ra trong phần này`: đoạn miễn phí (phần 1–3) mỗi phần tập trung 1 cảnh, ghi rõ xung đột, biến đổi cục diện và lực cản/phản đòn thật của phản diện (cấm nhồi số dòng và cấm phản diện thay vỏ tự nộp đầu); cảnh trọng tâm viết ý định động tác theo nhịp "mầm mống → phản ứng đầu → tăng áp → lật bài và phản ứng tầng hai", cấm viết câu thành phẩm để tránh chép lại; phần thường/chuyển tiếp nhẹ nhàng được miễn.
- `Điểm dừng cuối phần`: viết **động tác điểm treo hoặc ý định cục diện, hạn chế chép nguyên câu thoại dài**, chừa đất cho chính văn ứng biến (câu gốc bắt buộc xuất hiện từng chữ thì liệt kê riêng cuối dàn ý dưới mục `Câu thoại giữ nguyên văn:`, mỗi dòng thụt lề); phần 3–4 đánh dấu `Điểm trả phí`; phần cuối ghi khung hình thanh toán.
- Chạy `node {gốc skill}/scripts/check-phase2-contract.js --json {thư mục truyện ngắn}`: lỗi cứng (exit 1) sửa trúng đích tối đa 2 vòng, vẫn trượt thì dừng báo tác giả; exit 2 hoặc chưa chạy thành công cấm tuyên bố đã đạt; lời nhắc mềm rà theo nhu cầu. Báo cáo với tác giả bằng lời thường về tóm tắt, lời dẫn và điểm trả phí (không nhắc tên script, tên trường hay số cột); xác nhận xong **trong cùng phiên chuyển vào Phase 3**.

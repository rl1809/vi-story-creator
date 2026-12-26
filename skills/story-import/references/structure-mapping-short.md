# Di chuyển cấu trúc (truyện ngắn)

Chuyển `kho-phan-tich/{ten-sach-nhap}/` thành dự án truyện ngắn dạng file đơn `{ten-sach-nhap}/` (`thiet-lap.md`, `dan-y-phan.md`, `ban-thao.md`, tùy chọn `doi-chieu/{ten-sach-doi-chieu}/`; **tuyệt đối cấm** tạo các thư mục kiểu truyện dài như `theo-doi/`, `dan-y/`, `chuong/`). Tên thư mục bắt buộc trùng với thư mục phân tích. Các mục thiếu bằng chứng trong bản gốc điền `[Cần bổ sung]`, không để trống, không để `{}`.

## Các bước di chuyển

1. **Di chuyển bản thảo**: chuyển `kho-phan-tich/{ten-sach-nhap}/nguyen-tac/` thành file đơn `{ten-sach-nhap}/ban-thao.md`: giữ nguyên cách ngắt đoạn, dấu ngoặc kép, dấu câu và câu chữ bản gốc, chỉ chỉnh vỏ ngoài — nếu đã có ký hiệu phần kiểu `###1.` / `###Chương N` / `1.` thì giữ lại, không thì đổi theo nền tảng (Zhihu YanYan `1.`, Fanqie/Qimao `###Chương N`, còn lại `###1.`); xóa dòng trống giữa các đoạn (các đoạn liền nhau chỉ giữ một lần xuống dòng), bỏ thụt đầu dòng và ký hiệu Markdown trong phần thân.
2. **Tạo thiết lập**: suy ngược `thiet-lap.md` từ `bao-cao-phan-tich.md` (hạt nhân câu chuyện / thể loại / phân tích nhân vật / đường cong cảm xúc / phân tích cú lật / phân tích điểm nổ), `thu-phap-viet.md` (bảng khám sức khỏe độ bắt mắt trực tuyến và lát cắt cảm giác ngôn từ) và `nut-tinh-tiet.md`; không kế thừa đăng ký tự đối chiếu.
3. **Tạo dàn ý từng phần**: suy ngược `dan-y-phan.md` theo mục "Phân chia cấu trúc" trong `bao-cao-phan-tich.md` và `nut-tinh-tiet.md`, mỗi phần một dòng, ghi rõ nhịp đẩy xung đột và thay đổi cục diện trong phần đó (không cố nhồi số lượng sự kiện cho đủ); bản dở chỉ ghi các phần đã viết.
4. **Đối chiếu ngoài (tùy chọn)**: chỉ khi nhật ký nhập gắn rõ `{ten-sach-doi-chieu}` độc lập bên ngoài mới sao chép `kho-phan-tich/{ten-sach-doi-chieu}/` (`nguyen-tac/`, `bao-cao-phan-tich.md`, `nut-tinh-tiet.md`, `thu-phap-viet.md`, `_meta.json`, bỏ qua `_archive_*/`) sang `{ten-sach-nhap}/doi-chieu/{ten-sach-doi-chieu}/`; cấm sao chép `kho-phan-tich/{ten-sach-nhap}/`.

Chuyển xong vượt qua danh sách kiểm tra cuối file, đánh dấu "Di chuyển cấu trúc", nhảy thẳng sang Phase 5.

---

## Mẫu `thiet-lap.md`

Tên trường đồng bộ với quy trình viết truyện ngắn; khi viết tiếp chỉ bổ sung mục còn thiếu chứ không viết lại, đi thẳng vào điểm bán, điểm khóa trả phí và đích thanh toán mâu thuẫn.

```markdown
## Khung cốt lõi truyện ngắn

### Thông tin cơ bản
- Tiêu đề (tạm định): {ten-sach-nhap}
- Mục tiêu độ dài: {đã hoàn thành thì điền tổng các phần; đang dở ưu tiên số từ toàn bài tác giả chốt hoặc ước lượng số nguyên (ví dụ 8000), chưa định ghi [Cần bổ sung]} từ
- Nền tảng mục tiêu: {Zhihu YanYan / Fanqie / Qimao / Heiyan / Dianzhong / Mini-app / Chưa định}
- Tông giọng nền tảng: {ký hiệu phần, dấu ngoặc kép, thói quen ngắt đoạn và đối thoại thực tế của bản gốc; ngôi kể, điểm khóa và cách kết}
- Cảm xúc mục tiêu: {chắt lọc cảm giác đã/ngược/hài/hồi hộp cốt lõi từ mục "Đường cong cảm xúc" và "Phân tích điểm nổ" của báo cáo phân tích}

### Tóm tắt một câu
{Điểm nổ mở đầu + giằng co cốt lõi + móc câu trả phí + thanh toán cuối cùng (lấy từ "Hạt nhân câu chuyện" của báo cáo phân tích)}

### Bản nháp lời dẫn
{Trích lời dẫn đi thẳng vào vấn đề của bản gốc (120–250 từ); không có lời dẫn riêng ghi [Cần bổ sung]}

### Bài này dựa vào gì để giữ lực
- Hướng đi tổng thể: {Ép trước nâng sau / Lên thẳng một mạch / Nhiều nhịp lên xuống / Ngọt trước vỡ sau / Cua gắt ở cuối, kèm một câu nhịp điệu dễ hiểu}
- Cuối cùng hồi đáp gì: {kết cục thực chất của phản diện và vị thế cao cuối cùng của nhân vật chính; chưa viết tới ghi [Cần bổ sung]}
- Đằng trước dọn đường thế nào: {quân cược, bài ngầm hoặc chênh lệch thông tin rà ngược từ mục "Phân tích cú lật" và nút tình tiết}

### Phác họa nhân vật
- {Nhân vật chính}: {nhãn thân phận tương phản}; Cách nói chuyện: {đặc trưng đối thoại}; Điều cấm kỵ: {không có ghi [Cần bổ sung]}
- {Phản diện/nhân vật phụ}: {nhãn kéo thù hận hoặc gợi đồng cảm}; Lối nói tiêu biểu: {đặc trưng câu thoại gốc}; Kết cục/vai trò: {chưa viết tới ghi [Cần bổ sung]}
- Quan hệ: {quan hệ áp bức và đảo chiều cốt lõi}

### Các mô-típ bài này dùng
- {mô-típ đã xuất hiện trong bản gốc và phần chứa nó; khi viết tiếp bổ sung lên 2–3 mục theo thể loại tương ứng}

### Quy ước văn phong
- {khái quát thói quen ngắt đoạn, đối thoại, ngôi kể và dấu câu từ bản gốc và thủ pháp viết (không chép số liệu thống kê trần); không có ghi "Không"}

### Tác giả đã chốt
- {sở thích, giới hạn đỏ và quyết định bản nháp dở trong mục "Tác giả dặn dò" của nhật ký nhập; không có ghi "Không"}

### Lật kèo và hé lộ (nếu có cú lật)
- Cách hé lộ: {nghe lén bắt gặp / tung vật chứng / nhân chứng / bóc hành; chưa viết tới ghi [Cần bổ sung]}
- Manh mối then chốt: Phần {X} {manh mối hoặc đánh lạc hướng}

## Cách viết phần đã có
- Đã viết tới: Phần {N}, {Đã hoàn thành | Đang viết dở}
- Cấu trúc câu chuyện: {khái quát các đoạn đã viết từ mục "Phân chia cấu trúc" của báo cáo phân tích}
- Nhịp độ và độ bắt mắt: {vị trí xung đột đầu tiên, tỷ trọng đối thoại, phần chứa đỉnh cảm xúc}

## Trọng tâm ý tưởng
- Thể loại: {tên một gói thể loại truyện ngắn chọn sau khi đọc bản gốc; chưa định ghi [Cần bổ sung]}
- Phản diện: Không có ({lý do})
- Loại cú lật: {Thân phận / Góc nhìn / Động cơ / Dòng thời gian / Thông tin / Nhận thức / Không có cú lật}
- Cú lật ở: Phần {X} (trên tổng {Y} phần)
- Điểm trả phí: Cuối Phần {N}
```

- Khi nhập, kết hợp bản gốc hoặc báo cáo phân tích có dẫn chứng chương/phần để chọn một tên chính thức trong danh sách gói truyện ngắn của skill viết điền vào "Thể loại", dựa trên xung đột, kỳ vọng độc giả và kết cục (bản dở dựa vào bước ngoặt then chốt đã viết). `_meta.json.genre_detected` và nhãn bảng xếp hạng chỉ mang tính tham khảo. Thiếu tư liệu thì điền `[Cần bổ sung]` để chọn lại khi lên ý tưởng viết tiếp; nếu có phản diện, dựa vào "Phân tích nhân vật" trong báo cáo phân tích để thay dòng "Phản diện: Không có" bằng 5 dòng: thân phận, động cơ, cách gây hại, điểm yếu chí mạng, báo ứng (thiếu điền `[Cần bổ sung]`).
- Không có cú lật thì ghi `Loại cú lật: Không có cú lật` và `Cú lật ở: Không áp dụng ({lý do})`; có cú lật nhưng chưa viết tới thì điền `[Cần bổ sung]`.
- Khi nhận diện được điểm trả phí (thường cuối phần nằm trong khoảng 32%–44%) thì ghi số phần và đánh dấu "Điểm trả phí" ở dòng tương ứng trong dàn ý, nếu không thì ghi `[Cần bổ sung]`; khi gắn đối chiếu ngoài thì thêm sau "Tác giả đã chốt" mục `### Sách tham khảo (nếu có đối chiếu)` (cột bảng `| Tên sách | Tham khảo chính / Tham khảo phụ | Cùng thể loại / Khác thể loại | Cách viết học được |`; phiên chính đối chiếu xung đột, kỳ vọng độc giả và giọng điệu của hai bên, xác nhận hợp nhịp mới ghi "Cùng thể loại" và đính kèm `> Đoạn tham khảo` để học nhịp ngắt đoạn và khẩu ngữ, còn lại chỉ mượn cấu trúc).

---

## Quy tắc suy ngược `dan-y-phan.md`

Giữ nguyên tên và thứ tự 5 cột; cột `Đoạn nào trong toàn bài` điền 5 đoạn chuẩn truyện ngắn mạng: **Mở màn nhập cuộc** (lời dẫn + Phần 1 vào cuộc), **Nâng cấp miễn phí** (15%–32% dồn áp lực), **Điểm khóa trả phí** (32%–44% móc câu mạnh), **Phản công liên hoàn** (45%–85% đẩy theo thể loại: vả mặt / lật kèo / não động ngọt sủng / ngược trước dồn nén bùng nổ), **Thanh toán khép bài** (85%–100% cái giá thực chất / hô ứng đầu cuối / dư vị ngọt hoặc bỏ ngỏ hồi hộp). Cột `Chuyện xảy ra trong phần này` ghi rõ nhịp đẩy xung đột và thay đổi cục diện (không cố nhồi cho đủ số sự kiện), `Mục tiêu độ dài` điền số nguyên chỉ số từ của phần đó trong bản gốc.

```markdown
| Đoạn nào trong toàn bài | Chuyện xảy ra trong phần này | Cảm xúc | Cuối phần dừng ở đâu | Mục tiêu độ dài |
|---|---|---|---|---|
| Mở màn nhập cuộc | Nhịp A (tung xung đột) -> Nhịp B (đối thoại giằng co / ép áp lực) -> Nhịp C (bài ngầm hoặc tuyệt vọng) | Trạng thái trước -> Trạng thái sau | Dừng ở đâu (kèm đánh dấu Điểm trả phí nếu có) | Số từ gốc của phần này |
```

---

## Danh sách kiểm tra chất lượng

- [ ] Có file đơn `ban-thao.md`, ký hiệu phần thống nhất (`###1.` / `###Chương N` / `1.`), không có dòng trống giữa các đoạn, giữ nguyên ngắt đoạn và dấu ngoặc kép bản gốc
- [ ] `thiet-lap.md` đủ mọi tiểu mục của mẫu, không còn chỗ trống `{}`; số dòng trong `dan-y-phan.md` = số phần bản thảo và mỗi dòng ghi rõ nhịp đẩy xung đột cùng thay đổi cục diện, với bản hoàn thành tổng độ dài khớp thiết lập
- [ ] Chưa tạo thư mục kiểu truyện dài; `kho-phan-tich/{ten-sach-nhap}/` chưa bị sao chép vào `doi-chieu/`

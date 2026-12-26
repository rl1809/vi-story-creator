# Stage 2–3: Cấu trúc 5 đoạn, nút tình tiết, tuyến cảm xúc, điểm nổ và móc câu

Đọc file này ở chặng Stage 2–3. Phương pháp và bảng tra nhanh đặt trước, mẫu đầu ra đặt sau; viết xong mỗi giai đoạn tự kiểm tra theo mục "Danh sách kiểm tra chất lượng" trong [output-contract.md](output-contract.md).

## Phương pháp

### Stage 2: Cấu trúc 5 đoạn + Nút tình tiết

- **Phân tích cấu trúc**: lấy tổng số từ, cách chia phần (tương thích `##` / `###` / `Chương N` / `1.` / đánh số kép) và dung lượng từng phần thực đo từ script làm nền; chắt lọc **hạt nhân câu chuyện** (gồm **đường cảm xúc cốt lõi** cùng tỷ lệ 80% kế thừa - 20% làm mới), **tóm tắt câu chuyện** (180–300 từ), ngôi kể và dòng thời gian; ghi thực tế theo 5 đoạn: **Lời dẫn vào thẳng / Dồn áp miễn phí / Điểm khóa trả phí mạnh / Phản công lật kèo liên hoàn / Thanh toán sổ sách khép bài** (bản dở ghi các đoạn đã có).
- **Xem nhịp thực tế theo xung đột chính và kết cục** (tỷ lệ % chỉ dùng để so sánh mẫu): (1) vả mặt sảng văn (35%–45% bắt đầu phản công, 85%–100% thanh toán); (2) người chết / truy phu / nam phản sát (dồn nén tới **50%–55%** mới bùng nổ); (3) não động cà khịa / ngọt sủng (đẩy bằng lệch pha khái niệm cao / điểm đường); (4) trinh thám / thế tình (xem quy tắc manh mối hoặc dư vị kiềm chế).
- **Nút tình tiết -> Phân đoạn cốt truyện và chuỗi liên hoàn**: trước tiên cắt `N1..Nk` theo biến đổi trạng thái thực (cùng chuỗi động tác gộp ghi 1 mục, kèm số phần, vị trí từ, 6 giá trị chức năng, hướng cảm xúc và trích ngắn); sau đó ở cuối file `nut-tinh-tiet.md` gộp các nút liền kề thành **3–6 phân đoạn cốt truyện** (bỏ tên người và địa danh sách gốc, ghi rõ mỗi đoạn đẩy truyện thế nào, cần nhân vật và bối cảnh gì), gắn nhãn **chuỗi cốt truyện liên hoàn** cho các đoạn không tách được (`Không thể tách rời` / `Thay được cùng đoạn`).

### Stage 3: Đường cong cảm xúc, điểm nổ và điểm khóa móc câu

- **Đường cong cảm xúc**: chấm điểm ở chỗ lập trường / kỳ vọng / áp lực đổi hướng (gồm đầu và cuối), ghi điểm khởi, hướng đi, đáy-đỉnh, số lần lật, vị trí xung đột đầu / thoại đầu và phân bố điểm đã giữa 40% đầu vs 60% sau.
- **Điểm nổ và cảm giác kỳ vọng**: bóc tách dọn đường, tích lũy, trì hoãn, điểm bùng nổ, dư âm, điểm nhớ và chuỗi điểm nổ liên hoàn; tổng hợp đẩy tiến kỳ vọng theo 5 đoạn (cấm viết lan man từng phần).
- **Móc câu và điểm ngắt trả phí 32%–44%**: tính **tỷ lệ điểm khóa cuối phần (trừ phần cuối)** = `Số phần không phải phần cuối có móc cứng / (Tổng số phần - 1)`. Tỷ trọng trả phí đọc từ `sections[].cumulative_ratio` và `candidate_paywall_sections` (hoặc `--paywall-section N`) do script xuất, kiểm tra móc treo ở **32%–44%** và màn hồi đáp ngay sau điểm trả phí, cảnh giác bệnh **45% đã đánh xong trận lớn sớm**; với hỏa táng trường **chuyển sang góc nhìn kẻ bạc tình ở 38%–45%**, xét riêng xem có kéo kịch độ ức chế lên chưa. Không có gắn nhãn từ nền tảng thì ghi "Điểm ngắt trả phí ứng viên mạnh".

## Bảng tra nhanh phán đoán

### Chức năng nút tình tiết (6 giá trị cố định, cấm tự chế)

| Chức năng | Tiêu chuẩn phán đoán |
|---|---|
| Nút cảm xúc | Chuyển đổi cảm xúc rõ rệt như bị nhục chết tâm, tủi thân bùng nổ, xả cơn đã |
| Nút thông tin | Nhả sự thật mới, lá bài tẩy hoặc chứng cứ làm đổi phán đoán nhân vật/độc giả |
| Nút xung đột | Hai bên đối đầu áp bức, làm nhục, từ chối hoặc phản sát công khai |
| Nút bước ngoặt | Quyền chủ động đổi tay, quan hệ đứt gãy hoặc hướng truyện rẽ ngoặt |
| Nút đối thoại | Đẩy cốt truyện bằng câu trói đạo đức, khiêu khích dao mềm hoặc một câu khóa họng |
| Nút bầu không khí | Chuyển cảnh nhanh không-thời gian, đổi bối cảnh hoặc đột biến bất thường trinh thám |

### Loại cảm xúc và hướng đi

- **Loại**: `Phẫn nộ / Ức chế`, `Tan nát / Chết tâm`, `Sốc / Lật kèo`, `Sảng khoái / Hả dạ`, `Căng thẳng / Ma quái`, `Rung động / Ngọt cao`, `Buồn cười / Hoang đường`.
- **Điểm rơi hướng đi**: dùng lời dễ hiểu đánh dấu vị trí cảm xúc — đáy thấp chịu nhục/áp bức, tích thế bài ngầm, phản chế cục bộ, lật bàn công khai / xác nhận ngọt cao, tổng thanh toán hoặc sụp đổ muộn màng.
- **Hình thái đường cong**: `Chữ V` (ép trước nâng sau), `Bậc thang đi lên` (từ 40% đã nhỏ -> đã lớn hoặc hài nhẹ tăng tiến), `Hình sóng` (nhiều đợt ngược ngọt / giằng co), `Tích lực bùng nổ` (dồn nén tới 45%–55% bùng tập trung), `Rơi vực thẳng đứng` (sụp đổ đột ngột / văn học người chết / kinh dị trinh thám), `Hỗn hợp` (ghi rõ chính phụ).

### Loại chức năng móc câu (`structure_counts.hooks` đếm thực tế các móc đứng vững, có thể là 0)

| Loại | Tín hiệu đứng vững | Dương tính giả thường gặp |
|---|---|---|
| Hành động chưa hoàn thành | Cái tát sắp hạ xuống, cửa bị đạp tung, bản thỏa thuận vừa rút ra để sang phần sau | Chỉ viết "hắn quyết định rồi", phần sau chẳng hành động |
| Lời gắt và ép điều kiện | Ném ra tiền cược nâng cấp hoặc điều kiện vô lý ép nhân vật chính chọn | Lặp lại đúng một câu mắng, tiền cược không tăng |
| Báo trước lá bài / thân phận | Hé một góc bài ngầm, spoil màn phản sát hoặc hậu quả hỏa táng trường | Hô rỗng "mọi chuyện chỉ mới bắt đầu", không có sự kiện cụ thể |
| Chứng cứ / sự thật lộ một góc | Camera / ghi âm / báo cáo vừa lật đến chỗ then chốt hoặc nghe lén bắt gặp | Chỉ bổ sung một mẩu bối cảnh |
| Đám đông sốc và lật công khai | Nơi công khai lật thân phận / chứng cứ khiến xưng hô hay lập trường quay xe | Người qua đường hô sốc suông nhưng không có sự thật hay đổi vị thế |
| Đổi hướng quan hệ và chết tâm | Bắt gặp phản bội rồi chết tâm đóng băng, cắt viện trợ rời đi | Chỉ cãi nhau chứ không đổi phe hay lựa chọn |
| Rủi ro / đếm ngược hạ xuống | Hạn chót rõ ràng, tiền cược cỡ sinh mạng / tài sản áp sát | Chỉ chất tính từ không đổi điều kiện hành động |
| Hậu quả đánh ngược | Việc ác hoặc màn phản chế vừa rơi đã kích hoạt phản phệ dây chuyền | Bỗng dưng rơi xuống khủng hoảng mới chẳng liên quan |

> Nhiều phần liên tiếp chỉ áp bức mà không có phản chế hay bài ngầm thì ghi "thuần ngược quay không tải"; mở thêm vấn đề mới chẳng liên quan thì ghi "đứt mạch xích".

---

## Mẫu đầu ra

## Cấu trúc toàn bài

<!-- output to: bao-cao-phan-tich.md (thông tin cơ bản + thể loại + hạt nhân câu chuyện + tóm tắt + phân chia cấu trúc + dòng thời gian tự sự; khi đọc tham khảo cơ chế cốt lõi thì thêm mục cơ chế cốt lõi) -->

Số từ {X} từ | Số phần {N} (Phần 1 {X1} từ / các phần sau TB {X2} từ) | Nền tảng {nền tảng nguồn, chưa rõ ghi Chưa rõ} | Kết bài {Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở} | Ngôi kể {Ngôi thứ nhất / Ngôi thứ ba}

### Thể loại

Điền theo "Định dạng báo cáo" trong `analysis-short-genres.md`; thể loại chính chính là `_meta.json.genre_detected`.

### Hạt nhân câu chuyện

**Thiết lập**: {tiền đề kích hoạt}
**Xung đột**: {áp bức và mục tiêu cốt lõi + chạm trúng sự đồng cảm / giới hạn đỏ nào}
**Hành động cốt lõi**: {phản chế, phá vây hoặc lựa chọn của nhân vật chính}
**Bù đắp tầng cao**: {đổi được sự thay thế tốt hơn gì trên cùng chiều và cách trao; thuần ngược / trinh thám ghi "Bản gốc không có"}
**Một câu chốt**: {gộp thành một câu điểm bán khái niệm cao}
**Đường cảm xúc cốt lõi**: {đường đi cảm xúc và tình tiết từ đầu đến cuối, ví dụ: chịu nhục công khai -> ngầm giữ chứng cứ -> khóa bài lật bàn -> mượn lực khiến kẻ xấu nội chiến}
**Kế thừa kinh điển (80%)**: {mô-típ chín muồi, gắn kết 3 tầng và nhịp bắt buộc giữ của thể loại, viết bài mới giữ lại được}
**Điểm làm mới (20%)**: {góc cắt tươi mới, miền đồng cảm, tương phản nhân vật hoặc đạo cụ của bản gốc, viết bài mới cần dịch chuyển thay thế}

### Tóm tắt câu chuyện

{180–320 từ khái quát toàn bài, gồm móc câu lời dẫn, điểm khóa trả phí, đẩy tiến / phản công cốt lõi và điểm rơi cuối cùng}

### Phân chia cấu trúc (chức năng 5 đoạn truyện ngắn mạng; bản dở ghi các đoạn đã có)

| Đoạn | Khoảng số từ | Tỷ trọng | Chức năng | Phần tương ứng |
|---|---|---|---|---|
| Lời dẫn vào thẳng | {0}-{Y} | {Z%} | {vào thẳng xung đột / spoil đảo ngược / tiền cược} | Lời dẫn |
| Dồn áp miễn phí | {X}-{Y} | {Z%} | {áp bức bậc thang / lệch pha hài hước / gieo bài ngầm} | {số phần} |
| Điểm khóa trả phí mạnh | {X}-{Y} | {Z%} | {khoảng treo 32%–44% / sắp tung bài} | {số phần} |
| Phản công lật kèo liên hoàn | {X}-{Y} | {Z%} | {45%–85% vả mặt liên tục / 50%–55% bùng nổ / đẩy khái niệm cao} | {số phần} |
| Thanh toán sổ sách khép bài | {X}-{Y} | {Z%} | {85%–100% cái giá thực chất / dư vị ngọt / hô ứng đầu cuối hoặc bỏ ngỏ} | {số phần} |

### Dòng thời gian tự sự

| Đặc trưng | Mô tả |
|---|---|
| Loại dòng thời gian | {lời dẫn đảo ngược + thân bài thuận chiều / tuyến tính / song tuyến trọng sinh / xen kẽ hồi tưởng} |
| Độ dài thời gian | {khoảng thời gian bên trong câu chuyện} |
| Bước nhảy thời gian then chốt | {vị trí và độ dài, không có ghi Không} |
| Mục đích điều khiển thời gian | {đẩy xung đột gắt nhất lên đầu / nén cảnh chuyển / kéo chênh lệch thông tin} |

<!-- Xuất mục này khi đã đọc hướng dẫn cơ chế cốt lõi -->
### Cơ chế cốt lõi

Điền theo "Định dạng báo cáo" trong `analysis-short-mechanics.md`.

---

## Nút tình tiết

<!-- output to: nut-tinh-tiet.md (chỉ lưu một bản gồm nút mịn + mục cuối "## Phân đoạn cốt truyện và chuỗi liên hoàn"; bao-cao-phan-tich.md chỉ ghi một dòng "Toàn bộ nút và phân đoạn cốt truyện xem nut-tinh-tiet.md", không chép lại tóm tắt) -->

### Mẫu nút

```markdown
N{stt} **{Tóm tắt sự kiện}**: Vị trí {Phần N, khoảng từ X} | Chức năng {Cảm xúc/Thông tin/Xung đột/Bước ngoặt/Đối thoại/Bầu không khí} | Cảm xúc {loại + đáy/tích thế/phản công/cao trào} | Liên quan {tên đầy đủ} | Thủ pháp {nếu có}

Trích dẫn bản gốc (≤ 200 từ)
```

### Mẫu phân đoạn cốt truyện và chuỗi liên hoàn (ghi cuối `nut-tinh-tiet.md`)

```markdown
## Phân đoạn cốt truyện và chuỗi liên hoàn

### Phân đoạn cốt truyện

| Mã | Đoạn nào trong toàn bài | Nút bao gồm | Diễn biến thế nào | Điểm đã hoặc cú lật | Đẩy tiến câu chuyện | Cần nhân vật gì | Bối cảnh và điều kiện trước |
|---|---|---|---|---|---|---|---|
| U1 | {Mở đầu/Dọn đường/Khóa bài/Phản công/Kết bài} | N1–N3 | {diễn biến sau khi bỏ tên sách gốc} | {vả mặt/lật kèo/phát đường...} | {diễn xong cục diện đổi gì} | {cần kiểu quan hệ nhân vật nào} | {bối cảnh, đạo cụ hoặc điều kiện trước} |

### Chuỗi cốt truyện liên hoàn

| Mã | Tên chuỗi | Gồm các đoạn nào | Có tách rời được không | Trước-sau nối và nâng cấp thế nào |
|---|---|---|---|---|
| C1 | {tên chuỗi} | U1 -> U2 -> U3 | {Không thể tách rời / Thay được cùng đoạn} | {rắc rối hay móc câu đoạn trước để lại kéo đoạn sau ra thế nào} |
```

---

## Tuyến cảm xúc và phân tích điểm nổ

<!-- output to: bao-cao-phan-tich.md (đường cong cảm xúc + phân tích điểm nổ + phân tích cảm giác kỳ vọng + móc câu và điểm ngắt trả phí; thêm mục hồi hộp và chênh thông tin khi đọc tham khảo hồi hộp) -->

### A. Đường cong cảm xúc

| Vị trí và nút | Cảm xúc | Hướng đi | Sự kiện kích hoạt | Loại móc câu |
|---|---|---|---|---|
| Lời dẫn / Mở đầu (N{N}) | {loại} | {nhập cuộc/chịu áp/tương phản} | {sự kiện} | {loại móc / Không} |
| {khóa bài / bùng nổ / cao trào...} (N{N}) | {loại} | {dồn áp/lật bàn/giằng co} | {sự kiện} | {loại móc / Không} |
| Kết bài (N{N}) | {loại} | {tổng thanh toán/phát đường/bỏ ngỏ} | {sự kiện} | {loại móc / Không} |

Đặc trưng đường cong: Khởi đầu {...} | Hướng đi {Chữ V / Bậc thang đi lên / Hình sóng / Tích lực bùng nổ / Rơi vực thẳng đứng / Hỗn hợp} | Đáy thấp nhất và đỉnh cao nhất {vị trí và sự kiện} | Số lần lật {N} | Vị trí xung đột đầu {ví dụ câu đầu lời dẫn / đoạn đầu Phần 1} | Phân bố điểm đã 40% đầu vs 60% sau {đầu N lần / sau M lần}

### B. Phân tích điểm nổ

| Chiều đánh giá | Phân tích |
|---|---|
| Dọn đường | {tiền cược / bất công / đồng cảm bị chạm nào khiến độc giả vào vai ngay, hoàn tất ở đâu} |
| Tích lũy | {chuỗi nâng cấp áp bức hoặc quá trình gom điểm cười / manh mối} |
| Trì hoãn | {điểm khóa trả phí / chênh lệch thông tin / cơ chế giả vờ thuận theo} |
| Điểm bùng nổ | {khoảnh khắc tung bài công khai / lật trần sự thật}, câu gốc: "{trích dẫn}" |
| Dư âm | {cắt lỗ xả giận (phản diện vỡ trận / quay xe / cái giá thực chất) + bù đắp tầng cao cùng chiều (bạn đời tốt hơn / chỗ dựa / thân phận, không có ghi Không)} |
| Điểm nhớ | {câu vàng hoặc khung hình tương phản độc giả muốn chụp màn hình chia sẻ} |

**Chuỗi điểm nổ / điểm nổ chồng lớp** (nếu có): Điểm nổ 1 {sự kiện + vị trí} -> Điểm nổ 2 {sự kiện + vị trí} -> Điểm nổ 3 {sự kiện + vị trí}

### C. Phân tích cảm giác kỳ vọng

| Đoạn nào (phần) | Kỳ vọng tạo ra | Thỏa mãn / Nâng cấp / Treo lại | Kỳ vọng còn lại |
|---|---|---|---|
| Mở đầu và dọn đường (1–3) | {Kỳ vọng A} | {Tạo / Nâng cấp} | {A} |

Kiểm tra kỳ vọng: mỗi lần treo lại đã giao nộp thứ gì, sau điểm khóa trả phí có hồi đáp ngay lời hứa không.

### D. Móc câu và điểm ngắt trả phí

```markdown
Móc câu then chốt: {vị trí, loại, biến đổi ranh giới}
Tỷ lệ điểm khóa cuối phần (trừ phần cuối): {M}/{N-1} ({X}%)
Chuỗi móc câu: {tiếp sức nhân quả, thuần ngược quay không tải hoặc đứt mạch xích}
Điểm ngắt trả phí: {vị trí và tỷ trọng số từ, thủ pháp khóa bài, cách hồi đáp ngay sau khi trả phí}
Ranh giới yếu hoặc móc câu giả: {vị trí và lý do}
```

<!-- Xuất mục này khi đã đọc hướng dẫn hồi hộp -->
### E. Hồi hộp và chênh lệch thông tin

Điền theo "Định dạng báo cáo" trong `analysis-short-suspense.md`.

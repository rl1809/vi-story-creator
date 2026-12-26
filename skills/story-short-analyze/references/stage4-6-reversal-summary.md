# Stage 4–6: Cú lật và thủ pháp viết, nhân vật và đầu cuối, cấu trúc gửi bài và đánh giá tổng hợp

Đọc file này ở chặng Stage 4–6. Phương pháp và bảng tra nhanh đặt trước, mẫu đầu ra đặt sau; viết xong mỗi giai đoạn tự kiểm tra theo mục "Danh sách kiểm tra chất lượng" trong [output-contract.md](output-contract.md).

## Phương pháp

### Stage 4: Cú lật / Báo ứng + Độ bắt mắt thực đo và thủ pháp viết

- **Cú lật và báo ứng**: viết thiết kế cú lật chính / báo ứng trước, sau đó viết cú lật tiền đề (không có cú lật tiền đề thì ghi một dòng "Cú lật tiền đề: Không"). Khi không có cú lật: dạng báo ứng thì điền bảng "Thiết kế báo ứng", không phải báo ứng thì ghi rõ cách đẩy tiến; khi có cú lật thì liệt kê manh mối dọn đường, hướng đánh lạc, hiện trường hé lộ và tỷ trọng vị trí, `reversal_type` lấy tầng ảnh hưởng mạnh nhất tới chung cục.
- **Thủ pháp viết (ghi vào `thu-phap-viet.md`)**:
  1. **Bảng khám sức khỏe định lượng độ bắt mắt (`[BLOCK]`)**: chạy `node scripts/measure-short-metrics.js --markdown` lấy khung thực đo, điền bổ sung "Vị trí xung đột đầu / Tỷ lệ điểm khóa cuối phần / Loại kết bài", **cấm ước lượng bịa số**.
  2. **3 đoạn trích cảm giác ngôn từ gốc (`[BLOCK]`)**: chép nguyên văn không sửa một chữ 3 đoạn liên tục, mỗi đoạn khoảng 120–220 từ — (1) lời dẫn vào thẳng, (2) đối thoại giao tranh hoặc áp bức (ngọt sủng lấy tương tác giằng co), (3) cao trào vả mặt hoặc thanh toán (ngọt sủng lấy hồi đáp đường cao), mỗi đoạn chỉ kèm 1 câu chú nhịp.
  3. **Phân tích thủ pháp cốt lõi (≥ 5 mục)**: phủ góc nhìn cà khịa, giao tranh đối thoại phản sát, câu đoạn màn hình dọc và dấu câu, ép áp chênh thông tin, đám đông khuếch đại và kẻ xấu nội chiến, cắt nhanh thời gian, cơ chế đặc biệt; riêng `Trinh thám huyền bí` bóc thêm manh mối công bằng và bỏ ngỏ.
  4. **Câu hay và lời thoại đắt giá (3–6 mục, `[WARN]`)**: chọn các câu gốc giàu va đập cảm xúc hoặc dễ lan truyền nhất (phân loại theo `Móc câu mở đầu / Cãi phản đòn / Cao trào vả mặt / Câu vàng chạm tim`), ghi rõ vì sao hút người và cách hóa dụng sau khi bỏ tên sách gốc (cấm chép nguyên câu).
  5. **Khai triển thông tin cảnh cốt lõi (1–3 cảnh, `[WARN]`)**: chỉ chọn 1–3 cảnh nặng nhất toàn bài, bóc rõ thứ tự nhả thông tin theo "Mầm mống / Bất thường -> Phán đoán sai hoặc phản ứng đầu -> Dồn áp / Cản trở -> Lật bài và phản ứng cấp hai", cấm liệt kê từng phần.

### Stage 5: Nhân vật và hô ứng đầu cuối

- **Trích xuất nhân vật**: trích nhân vật có họ tên (có hành động/thoại) hoặc xuất hiện ≥ 2 phần đảm nhận chức năng. Gắn vai trò 2 chiều, nhãn chức năng và tương phản nhân vật / điểm kéo thù hận. **Nhân vật có tương phản** (tính vào `character_archetypes`) bắt buộc phải có đối chiếu hành vi giữa thân phận / biểu hiện bề ngoài / lá bài thật. Bóc sâu chuỗi động cơ, tương phản 3 tầng hoặc tuyến tình cảm thì đọc thêm [analysis-characters.md](analysis-characters.md).
- **Lời dẫn và mở đầu**: nhận diện 4 dạng lời dẫn — **lời dẫn độc lập** (trước `1.`), **lời dẫn nhúng đầu phần 1** (đầu phần 1 tới `...`/`1.`), **lời dẫn đặt ngoài ở phần giới thiệu nền tảng** (Qimao... hay để lời dẫn ở giới thiệu, thân bài Phần 1 nối tiếp) và **lời dẫn siêu ngắn phần 1** (Phần 1 ≤ 120 từ làm lời dẫn); kiểm tra động cơ mở bài, 4 yếu tố và **nối tiếp trực tiếp** (cấm kể lại tóm tắt lời dẫn).
- **Thanh toán khép bài và hô ứng đầu cuối**: kiểm tra kết bài theo thể loại — vả mặt/báo thù/nam phản kích xem cái giá thực chất; người chết/hỏa táng trường xem sụp đổ muộn màng hoặc ngoại truyện phản diện; thế tình cho phép dư vị kiềm chế; bản dở/chưa hết ghi vào `Mở` và chú thích "Đang dở / Chưa hoàn thành"; kiểm tra **hô ứng đầu cuối** và **cấm kết bài loãng kiểu đọc bản tin / phán quyết tòa án**.

### Stage 6: Mô thức cấu trúc, tầng gửi bài, phát hiện điểm yếu và đánh giá tổng hợp

Đối chiếu 3 bảng tra nhanh dưới đây để hoàn thành cấu trúc chính, tầng gửi bài, điểm yếu bản gốc, đánh giá 5 chiều và cấu trúc tái sử dụng; **đồng bộ 1–3 cái bẫy chí mạng nhất từ "Điểm yếu bản gốc" sang mục "Lưu ý tránh bẫy" trong `thu-phap-viet.md`** (tránh lệch trước sau), rồi ghi một lần `structure_counts` cùng `voice_metrics` vào `_meta.json`.

## Bảng tra nhanh phán đoán

### 1. Các mô thức cấu trúc truyện ngắn thường gặp (đối chiếu cấu trúc chính)

| Mô thức | Chuỗi chức năng | Bằng chứng đứng vững |
|---|---|---|
| Mở cửa nhập cuộc — khóa bài dồn áp — vả mặt thanh toán liên hoàn | Lời dẫn tung tiền cược -> Phần 1–3 dồn áp -> khóa bài hé tín hiệu -> từ 40% phản sát thanh toán liên hoàn | Áp bức, phản công và kết cục thực chất đối ứng 1-1 |
| Sân khấu công khai — tung lá bài tẩy — cả khán phòng quay xe xét xử | Bàn tiệc / đại hội cổ đông chịu nhục -> tung chứng cứ thép hoặc thân phận nghiền ép -> đám đông quay xe phản diện vỡ trận | Xưng hô và quyền lực đảo chiều ngay tại chỗ |
| Nghe lén chết tâm — dứt áo rời đi — hỏa táng trường truy hối | Hy sinh bị chà đạp -> bắt gặp sự thật chết tâm -> cắt viện trợ rời đi -> kẻ bạc tình cuống cuồng truy tìm bị từ chối | Chết tâm dứt khoát, tương phản truy hối đủ mạnh |
| Trọng sinh nhường hố — chọn ngược đời — kẻ xấu tự hủy | Viết thấm kiểu chết kiếp trước -> mở mắt nhường mối hôn/hố lớn cho phản diện -> nhìn hắn tự hủy | Bước đầu kiếp này đã ngược hẳn lẽ thường |
| Bàn tay vàng lên sóng — tương phản khái niệm cao — cà khịa / lật kèo khép bài | Lời dẫn diễn thử bình luận bay / hệ thống / tiếng lòng / thiết lập phá mô-típ -> cách chơi nâng cấp từng phần -> lật kèo hoặc ngọt đã khép bài | Thiết lập liên tục đẻ tương phản mới, không tụt về nhật ký thường |
| Tích lũy việc ác — âm thầm giữ chứng — thanh toán kiểu sổ sách / dư vị | Họ hàng / hôn nhân tiêu chuẩn kép bóc lột -> lặng lẽ lưu chứng -> ở 50%–55% lật bàn tính sổ + dư vị hoặc cắn nhau | Số tiền, đồ vật chính xác, ranh giới rõ ràng |
| Quy tắc bất thường — phạm giới ứng nghiệm — lật kèo hoặc bỏ ngỏ (trinh thám) | Lập quy tắc / tung chi tiết bất khả thi -> lần từng lớp lật đáy -> hồi cứu vật chứng nhỏ hoặc bỏ ngỏ | Sự thật cũ vẫn đúng dưới cách giải thích mới |
| Ở chung lệch pha — đối xử ngoại lệ — xác nhận đường cao (ngọt sủng / đam mỹ) | Ép chung khung hình -> ngoài miệng cứng trong lòng mềm / giằng co nhiệt độ -> vạch trần lệch pha góc nhìn -> HE phát đường | Điểm đường đẩy tần suất cao, nguyên nhân ngược rửa trắng được |
| Chết vắng mặt — bàng quan / lật nhật ký — sụp đổ muộn màng | Dồn nén đến 50% chết / rời đi -> di vật / nhật ký / camera hé sự thật -> người sống câm lặng sụp đổ | Áp lực không thể đảo ngược "không kịp nữa rồi" kéo kịch trần |

### 2. Tầng gửi bài và đặc trưng đa nền tảng

| Nền tảng | Quy cách tên sách và lời dẫn | Đặc trưng trình bày, đối thoại và kết bài |
|---|---|---|
| Zhihu YanYan | Tên sách hay dùng hình ảnh ngắn hoặc câu não động; lời dẫn độc lập trước `1.` (thường 120–250 từ) | Chia phần `1.`, ngắn gọn mạch lạc; cà khịa / đại nữ chủ nghiêng độc thoại nội tâm; não động / song nam chủ / chiếm hữu / học bá nổ mạnh |
| Qimao / Dianzhong | Tiêu đề dài 2 vế ngôi thứ nhất (thường có dấu phẩy); lời dẫn nhúng đầu Chương 1 (sau đó nối `...`/`1.`) hay dùng luôn làm tóm tắt | `Chương N` / `###Chương N`, chương đầu hơi dài, tự sự và đối thoại cân bằng; thiên thanh toán sổ sách, văn học người chết hoặc thế tình dư vị |
| Heiyan | Tiêu đề dài 2 vế giàu cảm xúc; `###Chương 1` nhúng lời dẫn (sau đó nối `1.`/`...`), hay dùng `###Chương N` (kèm số kép) | Đoạn ngắn cắt nhanh, đối thoại khá dày; phía nam hay dùng ngôi thứ nhất thế tình / phản sát ngoại tình / truy phu |
| Fanqie truyện ngắn | Tiêu đề câu móc hoặc khái niệm tương phản; lời dẫn trước phần đầu hoặc nhúng đầu chương đầu, khoảng 30% hết đọc thử khóa mạnh | `###Chương N` / `1.`, mục tiêu thẳng thắn, điểm đã biểu lộ ra ngoài, kẻ xấu chịu phạt thật |

> 4 kiểu tên sách/giới thiệu: kiểu phản sát sảng khoái, kiểu khóa bài hồi hộp, kiểu ngược đã hỏa táng trường, kiểu não động khái niệm cao; bắt buộc đối chiếu xem lời hứa tên sách, lời dẫn có khớp thân bài không (thiếu tư liệu ghi "Bản gốc không cung cấp").

### 3. Phát hiện nhịp bất thường và tra nhanh điểm yếu (dùng gom "Điểm yếu bản gốc", mỗi mục kèm vị trí và nguyên câu)

| Mục bất thường / điểm yếu | Tín hiệu phán đoán và điểm kiểm lại |
|---|---|
| Lừa đảo lời dẫn / hồi đáp thiếu | Lời dẫn hứa "tự tay phản sát / nợ máu trả máu", nhưng thân bài không phản chế tại chỗ, chỉ qua loa "nghe nói hắn phá sản rồi" |
| Lặp diễn lại sau lời dẫn | Sau `...`/`1.` không nối thẳng vào hành động tại hiện trường, mà quay ngược kể lại bối cảnh nhân vật và tóm tắt lời dẫn |
| Mở đầu chậm / 3 phần đầu thuần hồi ức | Mở bài dông dài cảnh vật lý lịch, hoặc Phần 1–3 tràn lan hồi ức kể lể kéo chậm nhịp nhập cuộc |
| Quay vòng lặp lại / sập nhịp | Nhiều phần liền lặp tại chỗ "thiên vị -> nhẫn nhịn -> nổi giận", không có nâng cấp tiền cược, thông tin, quan hệ hay nhận thức |
| Dùng lời kể gián tiếp thay đối thoại | Màn giao tranh cốt lõi toàn "hắn nói... cô ta bảo..." tóm tắt, không diễn thoại tại chỗ (truyện ngắn thường < 20% thoại, trừ độc thoại cà khịa/trinh thám) |
| Bức tường chữ / giọng văn hành chính | Nhiều đoạn dài quá 65 từ đặc chữ, giọng công văn/tản văn, hoặc lời dẫn chuyện lạm dụng gạch ngang (truyện ngắn ít dùng gạch ngang trong trần thuật) |
| Điểm đã trễ / khóa bài yếu lực | Bài vả mặt 70%–80% đầu không có bài ngầm phản chế, điểm khóa 32%–44% nhạt nhòa (trừ văn học người chết / truy phu dồn nén đến 50%–55%) |
| Tung bài từ trên trời / tha thứ làm yếu màn thanh toán | Nửa sau không dọn đường đã nhảy ra thân phận khổng lồ, hoặc ác cực độ lại mềm lòng tha thứ, gượng nhồi triết lý nâng tầm, cuối bài bẻ sang đề tài khác |
| Lệch 3 tầng / chỉ xả giận không bù đắp | Mục tiêu xung đột, đồng cảm bị chạm và hồi đáp cho nhân vật chính tách rời nhau, hoặc chỉ vả mặt xả tức mà không cho điểm rơi tốt hơn trên cùng chiều bị ấm ức (trừ văn học người chết / trinh thám) |
| Đuôi nước kiểu đọc bản tin / hô ứng giả | Kết bài dùng giọng điểm tin / phán quyết tòa án cho xong chuyện thanh toán, hoặc thả một vật chưa từng gieo ở đầu bài để gượng hô ứng |
| Trôi tên người / họ / quy tắc xuyên phần | Trước sau viết nhầm họ nhân vật, lỗi số tiền/xưng hô, hoặc tự ý đổi quy tắc thiết lập, quên thu móc câu |

---

## Mẫu đầu ra

## Phân tích cú lật và thủ pháp viết

<!-- output to: bao-cao-phan-tich.md (mục phân tích cú lật) + thu-phap-viet.md (file độc lập: bảng khám định lượng độ bắt mắt + 3 đoạn trích nguyên văn + thủ pháp viết) -->

### A. Phân tích cú lật

#### Chuỗi cú lật / Phân tích cú lật chính (áp dụng khi có cú lật, đặt lên đầu)

**Loại cú lật**: {Góc nhìn / Thân phận / Động cơ / Dòng thời gian / Thông tin / Nhận thức} (nhiều cú lật thì xếp theo chuỗi nhân quả)
- Manh mối dọn đường: {manh mối bản gốc và vị trí} | Hướng đánh lạc: {dẫn đi đâu} | Hé lộ sự thật: {hiện trường cụ thể} | Thời điểm và hiệu quả: {vị trí X%, đánh giá gọn độ bất ngờ, hợp lý và sức va đập}

#### Thiết kế báo ứng (áp dụng khi không có cú lật hoặc dạng báo ứng; không phải báo ứng thì ghi cách đẩy tiến)

| Giai đoạn | Việc ác phản diện | Kết quả báo ứng | Nguồn cảm giác đã |
|---|---|---|---|
| {Giai đoạn} | {việc ác cụ thể} | {cái giá thực chất} | {gậy ông đập lưng ông / kẻ xấu nội chiến...} |

#### Kiểm tra cú lật tiền đề

Nếu có cú lật tiền đề thì lập bảng (Cú lật tiền đề | Ai bị che mắt | Lật lúc nào | Cách lật | Tác dụng với cú lật chính); không có thì ghi một dòng: `Cú lật tiền đề: Không`.

### B. Thủ pháp viết

<!-- Toàn bộ phần dưới ghi vào thu-phap-viet.md; 2 mục đầu là [BLOCK] bắt buộc đọc ở benchmark-recall phía sau -->

#### Bảng khám sức khỏe định lượng độ bắt mắt

(Chạy `node scripts/measure-short-metrics.js --markdown` lấy giá trị thực đo trước, sau đó điền thêm vị trí xung đột đầu, tỷ lệ điểm khóa cuối phần và loại kết bài)

| Chỉ số | Thực đo | Ghi chú ngắn |
|---|---|---|
| Tổng số từ | {X} từ | {vị trí và số từ lời dẫn} |
| Số phần và dung lượng | Tổng {N} phần (Phần 1 {X1} từ / các phần sau TB {X2} từ) | {dung lượng phần đầu / có đánh số kép không} |
| Trung vị độ dài đoạn | {X} từ (đoạn ≤ 25 từ chiếm {Y}%, > 65 từ chiếm {Z}%, dài nhất {M} từ) | Mức đoạn ngắn màn hình dọc |
| Tỷ lệ câu đơn thành đoạn | {X}% | Tổng {P} đoạn |
| Tỷ trọng đối thoại | {X}% (thoại ngắn ≤ 12 từ chiếm {S}%, ngoặc kép: {kiểu}) | {có tiếng lòng/bình luận bay hay thuần ngoặc kép} |
| Ngôi kể | {Ngôi thứ nhất "tôi" / Ngôi thứ ba} | {giọng điệu / đặc trưng cà khịa} |
| Vị trí xung đột đầu | {định vị ngữ nghĩa như câu đầu lời dẫn / đoạn đầu Phần 1} (thoại đầu ở từ thứ {Y}) | Dấu câu: `!+?` {E}/1.000 từ, trần thuật `—` {D} chỗ |
| Tỷ lệ điểm khóa cuối phần (trừ phần cuối) | {X}% ({M}/{N-1} phần có móc cứng) | {vị trí điểm ngắt trả phí} |
| Loại kết bài | {Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở} | {cái giá thực chất hoặc hô ứng đầu cuối} |

#### Trích đoạn cảm giác ngôn từ gốc (3 đoạn × 120–220 từ, chép nguyên văn)

> Dùng để căn chỉnh ngắt đoạn, độ dài câu, cảm giác khẩu ngữ và nhịp đối thoại ở khâu sau; tuyệt đối cấm dùng lại tên người, vật phẩm cụ thể hay tình tiết cốt truyện.

**Trích đoạn 1 | Lời dẫn vào thẳng** (Vị trí: {lời dẫn / đầu Phần 1}, khoảng {X} từ)
> {Chép nguyên văn không sửa một chữ 120–220 từ}
- Chú nhịp: {1 câu chỉ rõ tiền cược mở màn, độ dài đoạn và thủ pháp nhập cuộc}

**Trích đoạn 2 | Giao tranh đối thoại hoặc phản diện áp bức (ngọt sủng lấy tương tác giằng co)** (Vị trí: {Phần N}, khoảng {X} từ)
> {Chép nguyên văn không sửa một chữ 120–220 từ}
- Chú nhịp: {1 câu chỉ rõ mật độ thoại, lối nói hoặc phản sát bằng câu ngắn}

**Trích đoạn 3 | Cao trào vả mặt hoặc thanh toán rõ ràng (ngọt sủng lấy hồi đáp đường cao)** (Vị trí: {Phần N}, khoảng {X} từ)
> {Chép nguyên văn không sửa một chữ 120–220 từ}
- Chú nhịp: {1 câu chỉ rõ màn tung bài, phản ứng đám đông hoặc khép bài thanh toán / hô ứng đầu cuối}

#### Phân tích thủ pháp cốt lõi

| Chiều | Vị trí | Cách làm thực chiến và thủ pháp mượn dùng (gồm cảnh áp dụng và hiệu quả) |
|---|---|---|
| Góc nhìn và giọng điệu kể | {Phần N} | {cảnh: cà khịa khẩu ngữ / phán xét chủ quan / móc spoil -> cách viết và hiệu quả} |
| Giao tranh đối thoại và lật quyền lực | {Phần N} | {cảnh: ép thẳng mặt / trói buộc đạo đức / một câu khóa họng -> cách viết và hiệu quả} |
| Nhịp câu đoạn màn hình dọc và dấu câu | {Phần N} | {cảnh: câu đơn thành đoạn / tả ngũ quan / căng thẳng dấu câu -> cách viết và hiệu quả} |
| Chênh lệch thông tin và nâng cấp áp bức | {Phần N} | {cảnh: bài ngầm / chà đạp từng lớp / đếm ngược -> cách viết và hiệu quả} |
| Đám đông và khuếch đại cảm xúc | {Phần N} | {cảnh: chứng kiến công khai / kẻ xấu nội chiến -> cách viết và hiệu quả} |
| {Cắt nhanh thời gian / hệ thống bình luận bay / bỏ ngỏ trinh thám (tùy chọn)} | {Phần N} | {cách viết cụ thể, cảnh áp dụng và hiệu quả} |

**Tổng số thủ pháp**: {N} mục | Top 3 thủ pháp cốt lõi: {1/2/3}

#### Câu hay và lời thoại đắt giá

(Chọn 3–6 câu gốc giàu sức va đập cảm xúc hoặc gợi chia sẻ nhất, cảnh giới hạn trong `Móc câu mở đầu` / `Cãi phản đòn` / `Cao trào vả mặt` / `Câu vàng chạm tim`, cấm chép nguyên câu)

| Dùng ở cảnh nào | Câu hay bản gốc (vị trí) | Vì sao hút người | Cách hóa dụng (cấm chép nguyên câu) |
|---|---|---|---|
| {Móc câu mở đầu / Cãi phản đòn / Cao trào vả mặt / Câu vàng chạm tim} | "{câu gốc}" (Phần N) | {tương phản buồn cười / một câu khóa họng / nhục nhã công khai...} | {cách hóa dụng sau khi bỏ tên sách gốc} |

#### Khai triển thông tin cảnh cốt lõi

(Chỉ chọn 1–3 cảnh nặng nhất toàn bài, cấm liệt kê từng phần; các phần chuyển tiếp thường/nhẹ nhàng không đưa vào bảng)

| Cảnh (chương/phần) | Mầm mống / Bất thường | Phán đoán sai hoặc phản ứng đầu | Dồn áp / Cản trở | Lật bài và phản ứng cấp hai |
|---|---|---|---|---|
| {Phần N · Tên cảnh} | {dấu hiệu lạ / cơ hội lộ ra đầu cảnh} | {coi thường hoặc phán đoán sai / thăm dò} | {cắn ngược, cản trở hoặc nâng tiền cược} | {tung bài + đảo thái độ và điểm rơi lợi ích/cảm xúc} |

#### Lưu ý tránh bẫy (không nên bắt chước)

- {Stage 4 ghi trước các điểm trượt về văn phong và nhịp độ; Stage 6 đối chiếu "Điểm yếu bản gốc" bổ sung đủ 1–3 cái bẫy đừng giẫm, không có ghi "Không"}

---

## Nhân vật và đầu cuối

<!-- output to: bao-cao-phan-tich.md (phân tích nhân vật + phân tích mở đầu + phân tích kết bài + kiểm tra thu hồi móc câu) -->

### A. Phân tích nhân vật

**Tổng quan nhân vật**: {N} nhân vật có tên

| Nhân vật | Vai trò và chức năng | Nhãn thiết lập và điểm kéo thù hận / đồng cảm | Đường cong / thân phận ẩn và giới hạn đỏ | Câu thoại biểu tượng |
|---|---|---|---|---|
| {tên} | {chính/phụ · chủ động/bị động/chuyển biến + nhãn chức năng} | {tương phản và điểm kích hoạt} | {thân phận ngoài sáng/ẩn giấu, động cơ cốt lõi và đổi giới hạn đỏ} | "{lời gốc}" |

**Quan hệ nhân vật**:

| Cặp quan hệ | Quan hệ sáng-tối và tình trạng hay biết | Quỹ đạo diễn biến | Đóng góp cho tuyến đã/ngược/tình cảm |
|---|---|---|---|
| A ↔ B | {quan hệ bề ngoài vs thực tế + phe phái + ai biết / ai bị giấu} | {Phần N: trạng thái A -> Phần M: trạng thái B} | {tác dụng} |

### B. Phân tích mở đầu

**Nguyên văn lời dẫn / 3 câu đầu**: {trích dẫn bản gốc}

| Chiều | Phân tích |
|---|---|
| Dạng lời dẫn và mô thức mở bài | {độc lập / nhúng đầu phần 1 / đặt ngoài phần giới thiệu / siêu ngắn phần 1 + kết quả đảo ngược / quả bom đối thoại / chi tiết bất thường / trọng sinh ngược đời / cà khịa khái niệm cao} |
| Xung đột đầu và thoại đầu | Vào xung đột cốt lõi ở {câu đầu lời dẫn / đoạn đầu Phần 1}; câu thoại đầu xuất hiện ở từ thứ {Y}; có đoạn đệm tả cảnh thuần không (Có / Không) |
| Tiền cược mở màn và nối tiếp | {lượng hóa khó khăn và gợi ý nước đi sau; nối thuận hay lùi bổ cảnh với Phần 1, có lặp diễn lại hoặc lừa lời dẫn không} |
| Giọng điệu kể và lực kéo cảm xúc | {đặc trưng giọng điệu và câu gốc hút nhất mở đầu} |

### C. Phân tích kết bài

**Đoạn cuối**: {trích dẫn bản gốc hoặc khái quát}

| Chiều | Phân tích |
|---|---|
| Loại kết bài | {Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở} |
| Hồi đáp cái giá và điểm rơi | {đã viết thấm kết cục thực chất của phản diện hay sụp đổ muộn màng chưa; sự bù đắp tầng cao cùng chiều (bạn đời tốt hơn / chỗ dựa / thân phận mới) hoặc ranh giới vị thế cao đã đứng vững chưa} |
| Hô ứng đồ vật / lời thoại đầu cuối | {có thu hồi đồ vật, con số hay câu hăm dọa đầu bài tạo cú khóa ngược đầu cuối không; không có ghi Không} |
| Ham muốn chia sẻ và khép gọn | {câu vàng / khung hình tương phản dễ chụp; móc câu đã thu hết chưa} |

### D. Kiểm tra thu hồi móc câu

| Móc câu | Vị trí gieo | Loại | Vị trí thu | Cách thu |
|---|---|---|---|---|
| {mô tả} | {Phần N} | {loại} | {Phần M / Bỏ ngỏ / Bỏ sót} | {cách hồi đáp} |

---

## Đánh giá tổng hợp

<!-- output to: bao-cao-phan-tich.md (mục tổng hợp) + _meta.json (structure_counts và voice_metrics) -->

**Nhận xét một câu**: {cơ chế ăn khách cụ thể, không khen chung chung}

### Đánh giá 5 chiều

| Chiều | Thực tế và ưu/nhược điểm |
|---|---|
| Móc câu lời dẫn và nhập cuộc mở đầu | {lời dẫn có hút không, vị trí xung đột đầu và độ hồi đáp lời hứa} |
| Độ căng điểm khóa trả phí | {điểm khóa 32%–44% có câu kéo được không và phần nối ngay sau trả phí} |
| Cảm xúc đã/ngược và đẩy tiến | {cảm xúc có thẳng thắn không, số lần lật đường cong và đẩy tiến theo thể loại (40% vả mặt / 50%–55% bùng tập trung / hài cà khịa)} |
| Áp bức phản diện và thanh toán khép bài | {dồn áp từng lớp, cái giá phản sát hoặc hô ứng đầu cuối; ngọt sủng / cà khịa đổi thành đánh giá "giằng co quan hệ và hồi đáp điểm đường / điểm cười"} |
| Độ bắt mắt màn hình dọc và nhịp đối thoại | {trung vị độ dài đoạn, câu đơn thành đoạn, tỷ trọng thoại (tương thích khác biệt nền tảng) và cảm giác khẩu ngữ} |

### Cấu trúc chính

```markdown
Đoạn chức năng thực tế: {ghi thực tế theo 5 đoạn truyện ngắn mạng}
Mô thức gần nhất: {đối chiếu "Các mô thức cấu trúc truyện ngắn thường gặp" ở trên}
Bằng chứng tiền cược mở màn và điểm khóa: {vị trí và thủ pháp}
Bằng chứng phản công nửa sau và kết bài: {vị trí và cái giá thực chất / dư vị / hô ứng đầu cuối}
Độ lệch của bản gốc và hiệu quả: {thêm bớt hay sắp xếp lại thứ gì, làm mạnh hay yếu trải nghiệm, kèm bằng chứng}
```

### Tầng gửi bài

```markdown
Lời dẫn: {độc lập/nhúng, 4 yếu tố, dừng ở đâu, có dùng lại làm giới thiệu không và kiểm tra hồi đáp trong thân bài}
Điểm ngắt trả phí: {dẫn chiếu kết luận tuyến cảm xúc và móc câu phía trước}
Tên sách và giới thiệu: {quy cách độ dài, phân loại 4 kiểu, có khớp điểm bán thân bài không; thiếu ghi Bản gốc không cung cấp}
Cách viết nền tảng: {nền tảng nguồn và thực tế trình bày/thoại/kết bài; chưa rõ ghi Chưa rõ}
```

### Điểm yếu bản gốc

{Đối chiếu mục "Phát hiện nhịp bất thường và tra nhanh điểm yếu" ở trên, liệt kê từng điểm yếu có bằng chứng và vị trí; không có ghi "Không phát hiện điểm yếu rõ rệt"}

### Cấu trúc tái sử dụng

1. **{Tên thủ pháp}**: {cách dùng (gồm cách khớp trục Mục tiêu — Đồng cảm — Bù đắp)} — Thể loại áp dụng: {...} — Điều kiện thất bại: {nhân quả dễ hỏng khi cấy sang bài khác} — Cấm chép nguyên: {thân phận nhân vật, đồ vật, câu thoại hoặc thứ tự tình tiết; đổi vỏ ưu tiên dịch chuyển miền đồng cảm và đồng bộ phối lại mục tiêu với bù đắp}

> Viết xong Stage 6 phải đồng bộ ghi `structure_counts` và `voice_metrics` thực đo vào `_meta.json`; vượt qua 3 cổng nghiệm thu của [output-contract.md](output-contract.md) rồi mới nối `6` vào `stages_completed[]`.

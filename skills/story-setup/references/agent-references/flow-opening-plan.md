# Mở truyện, lập thiết lập và lên dàn ý tập (`flow-opening-plan`)

> Ai đọc: phiên chính đọc khi định hướng, lập thiết lập, lên dàn ý tập, kèm 1 gói `genre-styles/{gói-thể-loại}.md`; `story-architect` đọc các tiểu mục trong gói nhiệm vụ.

Sau khi dàn ý tập được xác nhận thì chuyển sang `flow-outline.md` để lên dàn ý chi tiết 10 chương đầu. Mỗi bước bàn giao bằng file.

---

## Phiên chính: mở truyện và điều phối

- **Định hướng (Phase 1)**: tác giả đã cho hướng thì dùng thẳng; chưa có thì quét lên/xuống 3 cấp thư mục tìm `quet-bxh/*/quyet-dinh-de-tai.md` hoặc `quet-bxh/quyet-dinh-de-tai.md` mới nhất, lấy dòng đầu mục "Đề tài gợi ý" kèm `ngày quét bảng`, lý do dễ nổ và điểm khác biệt mời tác giả xác nhận; vẫn không có thì hỏi: "Bạn muốn cho độc giả xem điểm đã/cảm xúc gì? Đăng nền tảng nào? Có truyện mẫu tham chiếu nào không?". Đọc lời dẫn của các gói ứng viên, đối chiếu tuyến chính và cái kết để chọn gói chính; thật sự không có gói hợp mới chọn `truyen-dai-tong-hop`. Khi có `kho-phan-tich/` hoặc `tham-chieu/` thì đọc `benchmark-recall.md`, tham khảo mục "Thể loại" trong phần "Thông tin cơ bản" của `bao-cao-phan-tich.md`, đối chiếu xung đột và giọng văn thực tế để chọn 1 truyện mẫu chính (không dùng thì ghi "Truyện mẫu chính: Không"). Đặt tên tạm đập thẳng điểm bán (Fanqie ≤15 ký tự không khoảng trắng, Qimao 8–16 chữ; tiếng Việt ngắn gọn dễ nhớ), tạo thư mục truyện, `.active-book` và `thiet-lap/dinh-vi-the-loai.md` ("Thông tin cơ bản", "Đăng ký tham chiếu", "Tác giả đã chốt").
- **Lập thiết lập và lên dàn ý tập (Phase 2)**: nếu đã triển khai `story-architect` thì lần lượt chạy `build_architect_brief.js --project {thư mục truyện} --task world` và `--task volume --volume {N}` để giao việc (xem `agent-calls.md`); nếu không có subagent mà có truyện mẫu thì chạy `recall_long_benchmark.js --stage world|volume --project {thư mục truyện}` lấy tham khảo trước, phiên chính đề xuất rồi tác giả xác nhận mới ghi file. Các thang đo toàn truyện như vật giá, thu nhập, trần sức mạnh thuộc nhóm "Hỏi tác giả trước", chỉ đưa 1–2 phương án ứng viên. Khi nhận dàn ý tập về, chạy `outline_view.js --check --strict {đường dẫn dàn ý tập}` (nếu là đoạn bổ sung thêm vào cuối tập thì bỏ `--strict`), và kiểm tra mục "Khung thể loại" trong `dinh-vi-the-loai.md` đã bổ sung đủ chưa. Báo cáo chỉ kể chuyện, không nhắc script hay từ nội bộ.

---

## Phương pháp lập thiết lập cốt lõi

- **Sản phẩm bàn giao**: điền đủ `thiet-lap/dinh-vi-the-loai.md` ("Thiết lập cốt lõi", "Kỳ vọng độc giả", "Những thứ để dành mở sau"; mục "Khung thể loại" bổ sung khi lên dàn ý tập, không xóa mục "Tác giả đã chốt"); tạo mới `thiet-lap/tom-tat-truyen.md`, `thiet-lap/quan-he.md`, các nhân vật chính trong `thiet-lap/nhan-vat/{tên}.md`, và thiết lập trọng yếu trong `thiet-lap/the-gioi/{chủ đề}.md`.
- **Ba tầng cốt lõi và bàn tay vàng**: điểm bán bề mặt (khớp tên truyện) → điểm đã tầng sâu (bám chặt chuỗi cảm xúc lõi, tiết chế và tập trung điểm bán) → móc câu dài hạn (mục tiêu chung cuộc cụ thể); **điểm mới tạo khác biệt**: cấm xào nấu chắp ghép mô-típ cũ, phải có nét tương phản sắc hoặc chi tiết đời sống ngược thường thức. Bàn tay vàng phải khớp nghề nghiệp, tính cách và mức áp bức của thế giới; ghi rõ điều kiện kích hoạt, dạng phản hồi và lộ trình lớn dần theo giai đoạn, đánh dấu trần sức mạnh cùng tập sớm nhất được động tới cái giá phải trả, **tuyệt đối không cướp quyền phán đoán và lựa chọn của nhân vật chính**.
- **Nguyên tắc nhân vật và phản diện**: nhân vật chính có điểm yếu và toan tính thật, dựng tính cách bằng lựa chọn cụ thể ở mở đầu; **cấm toàn tri làm màu, thánh mẫu, tụt IQ và nhân vật công cụ**, kỵ hình tượng giấy hoàn hảo (để lại tật xấu nhỏ, sự bênh vực thiên vị hoặc thói quen tương phản; cần thì ghép thêm bạn đồng hành lém lỉnh để tránh cả dàn mặt lạnh). **Giọng nói các nhân vật chính phải tách biệt**: theo xuất thân và tính cách mà dựng khẩu khí riêng, tuyệt đối không nghìn người một giọng. **Lằn ranh chủ thể nữ tần và lọc sến**: nữ chính cắt lỗ dứt khoát, pha lật bàn cốt lõi phải tự ra tay (cấm toàn bộ trông chờ nam chính/anh trai đánh hộ, cấm van xin tình yêu từ gã tồi và kỵ đấu đá kiểu dìm nhau rẻ tiền); nam chính **lọc sến không phải mài phẳng góc cạnh và sự rung động** (giữ bình đẳng và nâng đỡ, giữ đủ áp lực, cá tính sắc bén và mất bình tĩnh tiết chế, cấm gia trưởng kiểm soát và cấm ngoại tình thật rồi tẩy trắng). **Phản diện cản đường hoặc phản đòn theo tư lợi thật, để lại dấu vết hợp lý; cấm xếp hàng đưa mặt cho đánh, tự lộ sơ hở và trời ban trùng hợp/viện binh bón tận miệng** (phản diện nhỏ tính lợi hại, phản diện vừa có quân bài, trùm cuối có chấp niệm; trước khi chia phe đừng viết kiểu đáng thương). Đặt tên né các tên sáo mòn hay gặp do AI sinh (trừ khi tác giả chỉ định).

---

## Phương pháp xếp dàn ý tập

- **Bàn giao và khóa vùng**: `dan-y/dan-y.md` (bảng chia tập: tập hiện tại viết đủ, các tập sau viết vai trò và khoảng độ dài), `dan-y/dan-y-tap-X.md`, bổ sung các nút ngoặt then chốt vào mục "`## Khung thể loại`" của `thiet-lap/dinh-vi-the-loai.md`; **giai đoạn lập kế hoạch không tạo `theo-doi/`**. Một khi tập nào đã có chính văn, các phân đoạn thuộc vùng đã viết sẽ bị khóa không sửa, chỉ được phép bổ sung phân đoạn mới vào cuối tập (phục bút mới phát sinh trong chính văn đánh số nối tiếp vào bảng phục bút không tính là sửa dàn ý tập).
- **Bốn câu hỏi kiểm dàn ý**: ① Nhân vật chính có tự mình giành được kết quả không? (điểm sáng và thành quả về tay nhân vật chính, không nhờ viện binh đánh hộ); ② Tài sản cốt lõi có bị mất oan không? (buông ra thì phải đổi lại quyền kiểm soát lớn hơn); ③ Có đốt sạch hậu thủ quá sớm không? (tử địch / sự thật / trần bàn tay vàng mỗi tập chỉ lật 1 thứ, tính rõ "số bậc × độ dài mỗi bậc ≥ mục tiêu toàn truyện"); ④ Kỳ vọng cũ có được trả và dựng lên kỳ vọng dài hơn không? Trượt bất kỳ câu nào phải sửa dàn ý trước.
- **Bàn giao kỳ vọng xuyên phân đoạn**: khi một phân đoạn nối sang phân đoạn kế tiếp, bắt buộc rơi rõ vào 1 trong 2 kiểu: "Mang móc cũ vào tuyến mới" (dùng nợ cũ chưa dứt / quả bom chưa tháo / bí mật hé nửa của đoạn trước mở thẳng tuyến mới) hoặc "Dư chấn điểm đã kéo rắc rối mới" (dùng chuyện gây thù / lộ giàu / lập công từ điểm đã vừa trả để kéo ván cờ lớn hơn); **cấm việc vừa khép cao trào xong lại dựa vào người qua đường tình cờ hay nhiệm vụ từ trên trời rơi xuống để bẻ sang tuyến mới**.
- **Thang xếp dàn ý và nhịp căng giãn (tách nam/nữ tần)**: mặc định mỗi chương kiểu Fanqie/Qimao khoảng **2.200 từ**, Qidian/Jinjiang khoảng **3.000 từ**. Cứ vài chương gói thành một hiệp, định kỳ trả điểm đã nhỏ; trước mốc lên kệ/trả phí hãy chốt đại cao trào về thân phận/cục diện trước rồi lần ngược lại, **mỗi đoạn đại cao trào phải đổi sân khấu, kiểu xung đột và cách phá cục**, kỵ lặp bối cảnh liên tiếp. **Nam tần / trinh thám** xen kẽ phó bản căng với đoạn nghỉ dưỡng/bồi đắp, cấm xếp liền các màn vả mặt hay phá án cùng khuôn; **nữ tần ngôn tình** cho giằng co tình cảm chạy song song với sự nghiệp/trạch đấu, trong 3 chương đầu nam nữ chính đồng khung hoặc kết nối trực tiếp, kẻ thù cũ/người yêu cũ giữ lại hậu thủ, không dồn nổ sạch ngay mở đầu. Tên chương ưu tiên móc câu khẩu ngữ ngắn sắc hoặc lời thoại tương phản, đừng đặt toàn kiểu tóm tắt sự kiện ngay ngắn.
- **Mượn truyện mẫu để xếp tập và đổi bản đồ**: khi có truyện mẫu chính (gói nhiệm vụ tự nạp), giữ 8 phần điểm đã kinh điển của cùng thể loại và đổi 2 phần điểm mới hoặc cách chơi; tham khảo vòng lặp trong `cot-truyen/nhip-do.md`, thẻ ở `mo-dun-cam-xuc.md` và chuỗi cốt truyện liên hoàn không thể tách rời trong `cot-truyen/README.md`, rà kỹ không xung đột về kết cục/nhân vật/bối cảnh rồi thay toàn bộ chất liệu; không có truyện mẫu thì tự xếp theo khối sự kiện kèm 2–4 đại cao trào. Khi đổi bản đồ phải giải quyết xong mâu thuẫn cũ trước, mang theo thù cũ, người quen hoặc tuyến cấp trên, tuyệt đối không xóa sạch kỳ vọng cũ về 0.

---

## Mẫu thiết lập và dàn ý tập dễ đọc

Tác giả sẽ mở trực tiếp các file này để xem, **chỉ viết người và chuyện trong truyện**, không viết nhật ký quy trình hay thuật ngữ kỹ thuật.

<!-- Không đổi tên các nhãn được máy đọc: trong dinh-vi-the-loai.md gồm "Thông tin cơ bản", "Thể loại", "Nền tảng mục tiêu", "Tác giả đã chốt", "Đăng ký tham chiếu", "Khung thể loại"; trong dàn ý tập gồm chú thích mã L1-01 cuối tiêu đề phân đoạn, "Phạm vi chương", "Đoạn này cho độc giả mong gì", "Cách xếp đoạn này" và tiểu mục "Đường cong cảm xúc". -->

### thiet-lap/dinh-vi-the-loai.md

```markdown template=dinh-vi-the-loai
# Định vị thể loại

## Thông tin cơ bản
- Tên truyện: {ngắn gọn, đập thẳng điểm bán}
- Thể loại: {mô tả thể loại của tác giả}
- Gói tham khảo thể loại: {tên file gói chính không kèm .md}
- Căn cứ chọn gói: {một câu nói rõ độc giả đang theo điều gì và cách trả kỳ vọng}
- Gói thể loại phụ: {tuyến phụ độc lập tùy chọn, không có thì xóa dòng}
- Nhịp đoạn: {chọn thông thường hoặc thư thả theo chính văn và yêu cầu tác giả}
- Nền tảng mục tiêu: {Fanqie / Qimao / Qidian / Jinjiang / nền tảng Việt Nam}
- Ý tưởng lõi: {điểm bán trong một câu}
- Điểm khác biệt nổi bật: {1–2 điểm mới}
- Độ dài dự kiến: {X} vạn từ
- Độc giả mục tiêu: {Nam tần / Nữ tần} ({chân dung độc giả})

## Tác giả đã chốt
- {định hướng đã chốt, sở thích, lằn ranh đỏ và phương án đã loại; nữ tần ghi rõ điều cần né (như song khiết 1v1, nam phụ thượng vị, không CP, cưới giấu mang bầu, tỷ lệ ngọt ngược, tổn thương gia đình gốc...); song nam chủ ghi rõ thuộc tính công thụ/song cường không suy yếu; khoảng độ dài chương mặc định (ví dụ 2.000–2.500 từ)}

## Thiết lập cốt lõi
- Tóm tắt một câu: {nhân vật chính + muốn gì + ai cản đường; viết kỹ ở `thiet-lap/tom-tat-truyen.md`}
- Nhân vật chính: {họ tên, nhãn, bàn tay vàng, giới hạn đỏ và động cơ; hồ sơ chi tiết ở `thiet-lap/nhan-vat/{tên}.md`}
- Bộ khung thế giới: {thời đại, quy tắc lõi, hệ thống; hồ sơ chi tiết ở `thiet-lap/the-gioi/`}
- Xung đột lõi: mâu thuẫn trục chính là {}, trở ngại lớn nhất là {}

## Kỳ vọng độc giả
- Độc giả vào đọc để tìm gì: {điểm đã / cảm xúc / quan hệ / sự nghiệp}
- Điểm sáng không ai thay thế được của nhân vật chính: {nơi nhân vật chính tự quyết, tự gặt kết quả}
- Thứ không được phép bị lấy mất: {bàn tay vàng, tài sản cốt lõi, ranh giới điểm bán}
- Kỳ vọng chưa trả: {lời hứa cốt lõi của mở đầu / tập này}

## Những thứ để dành mở sau
- Tử địch số một: {ai}, sớm nhất Tập {X}
- Sự thật cuối cùng hoặc thân thế: {một câu}, sớm nhất Tập {X}
- Trần sức mạnh bàn tay vàng: {một câu}, sớm nhất Tập {X}
- Thực lực / địa vị / quan hệ đi lên từng bước thế nào: {dòng nâng cấp ghi tổng N cảnh giới và mỗi bậc khoảng W vạn từ; nữ tần/đô thị/trinh thám ghi các chặng tiến triển địa vị, sự nghiệp hoặc quan hệ}

## Đăng ký tham chiếu
- Truyện mẫu chính: {tên truyện; không dùng thì ghi "Không" và xóa bảng dưới}
- Danh sách truyện mẫu tham chiếu:

| Tên truyện | Thể loại | Mức độ dẫn chiếu | Mục đích | Mượn văn phong |
|---|---|---|---|---|
| {tên truyện} | {thể loại} | {Chính / Phụ / Tham khảo} | {lý do chọn/bỏ} | {Cùng thể loại / Chỉ mượn cấu trúc} |

## Khung thể loại
- Nút ngoặt then chốt: {khi lên dàn ý tập thì bổ sung vị trí chương và sự kiện của điểm đã lớn đầu tiên, bước ngoặt cục diện giữa tập và đại cao trào cuối tập}
```

### thiet-lap/tom-tat-truyen.md

```markdown template=tom-tat-truyen
# Tóm tắt toàn truyện

## Điều nhân vật chính muốn nhất sau cùng
{1–2 câu đời thường}

## Trở ngại lớn nhất
{ai hoặc thứ gì luôn chắn phía trước}

## Những bước ngoặt lớn đầu tiên
1. {Bước ngoặt lớn lần 1}
2. {Bước ngoặt lớn lần 2}
3. {Bước ngoặt lớn lần 3}

## Cái kết (dự tính hiện tại, có thể để trống)
{hướng kết tạm định; chưa nghĩ ra có thể để trống}
```

### thiet-lap/quan-he.md

```markdown template=quan-he
# Sơ đồ quan hệ nhân vật

## Tổng quan quan hệ
| Nhân vật A | Nhân vật B | Loại quan hệ | Trạng thái hiện tại | Mốc biến đổi |
|---|---|---|---|---|
| {tên} | {tên} | {thân thích / tình yêu / tình bạn / đối địch / thầy trò / lợi ích} | {hiện trạng} | Chương {N}: {sự kiện} |

## Quan hệ xung đột cốt lõi
{2–3 cặp đối lập hoặc đồng minh cốt lõi}
```

### thiet-lap/nhan-vat/{tên}.md (Thẻ nhân vật chính / Thẻ nhân vật phụ)

```markdown template=the-nhan-vat-chinh
Họ tên:
Giới tính:
Vị trí vai trò: {chức năng trong một câu}
Nhãn thân phận: {nhãn dễ nhận diện cao}
Tính cách và tương phản: {2–3 từ khóa kèm nét đối lập}
Mục tiêu lõi và động cơ: {muốn gì + động lực cảm xúc}
Phong cách nói chuyện: {đặc trưng khẩu ngữ và thái độ}
```

```markdown template=the-nhan-vat-phu
Họ tên:
Giới tính:
Vai trò chức năng: {đối thủ / đồng minh / thầy dẫn / tuyến đối chiếu}
Quan hệ với nhân vật chính:
Nhãn nổi bật và giọng điệu: {1–2 câu khiến người đọc nhớ mặt}
Cách rút khỏi sân khấu: {khi nào / rút ra sao; tuyến thường trực có thể để trống}
```

### dan-y/dan-y.md

```markdown template=dan-y
# Dàn ý

## Khái quát toàn truyện
- Độ dài mục tiêu: khoảng {X} vạn từ, dự kiến {N} tập; tuyến chính toàn truyện: {1–2 câu}

## Bảng chia tập
| Tập | Tên tập | Khoảng độ dài | Sự kiện lõi và điểm trả kỳ vọng | Trạng thái đầu → Trạng thái cuối |
|---|---|---|---|---|
| 1 | {tên tập} | {A}–{B} vạn từ | {sự kiện lõi và điểm trả của tập này} | {đầu} → {cuối} |
```

### dan-y/dan-y-tap-X.md

```markdown template=dan-y-tap
# Dàn ý Tập {X}: {tên tập}

## Thông tin cốt lõi
- Phạm vi chương: Chương {X}–{Y} ｜ Mục tiêu độ dài: {W} vạn từ ｜ Định vị tập: {Mở đầu / Phát triển / Cao trào / Khép lại}

## Tập này độc giả đang chờ xem gì
- Kỳ vọng độc giả: {điểm đã / cảm xúc cốt lõi của tập}
- Tập này đánh chủ lực tuyến nào: {1 tuyến cao trào cốt lõi}; thu hoạch đi kèm: {các lợi ích khác}
- Tập này lật mở hoặc dùng đến thứ gì: {mỗi lần chỉ lật một thứ lớn; không có ghi "Không"}
- Tập này tuyệt đối chưa được mở, chưa được dùng: {tử địch, sự thật hoặc trần sức mạnh đang nén lại}

## Các tuyến truyện của tập
| Tuyến | Loại | Lý do thúc đẩy | Điểm nhập về tuyến chính | Phạm vi trong tập |
|---|---|---|---|---|
| {tên ngắn} | {trục chính / tài nguyên / thân phận / quan hệ / tuyến ngầm} | {ai mưu đồ gì} | Chương {N}: {sự kiện} | Chương {A}–{B} |

## Quy định chung toàn tập
{các ràng buộc chung cho cả tập, đánh số liệt kê}

## Mâu thuẫn lõi
{một câu}

## Cốt truyện trong tập

### Phân đoạn 1: {một câu} <!-- L1-01 -->
- Phạm vi chương: Chương {A}–{B}
- Đoạn này cho độc giả mong gì: {thiếu hụt → ngòi nổ → nhân vật chính ra tay → điểm đã nhìn thấy được}
- Cách xếp đoạn này: {thế bí/cản trở → đối thủ phản chế → phá cục ngược kỳ vọng kèm cái giá → trả kỳ vọng và móc câu đoạn sau, ghi số chương}
- Nối sang đoạn sau thế nào: {ghi rõ "Mang móc cũ vào tuyến mới" hoặc "Dư chấn điểm đã kéo rắc rối mới" cùng cách nối cụ thể; cấm khép cao trào xong lại nhờ người lạ tình cờ/nhiệm vụ rỗng để bẻ tuyến}
- Nhân vật chính muốn gì & trở ngại cốt lõi: {mục tiêu + người cản đường}
- Trả kỳ vọng ra sao, lợi ích về tay ai: {lợi ích cụ thể thuộc về nhân vật chính}
- Đoạn này chưa được lật mở, chưa được dùng: {lá bài tẩy nén lại hoặc "xem Quy định chung toàn tập điều N"}

## Đường cong cảm xúc
> Chỉ liệt kê các chương ngoặt trọng tâm và chương cao trào, không cần nhồi kín cả mấy chục chương trong tập.
| Chương | Cảm xúc | Sự kiện kích hoạt |
|---|---|---|
| Chương {N} | {Đã / Căng / Ngược / Ngọt / Cháy} | {sự kiện và nhịp căng giãn} |

## Phục bút trong tập
| Mã số | Phục bút | Gài ở chương | Dự kiến thu ở chương |
|---|---|---|---|
| F001 | {một câu} | Chương {N} | Chương {N} |
```

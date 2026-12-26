# Lập dàn ý chi tiết chương và nhịp móc câu (`flow-outline`)

> Ai đọc: phiên chính đọc trọn khi lên/bổ sung dàn ý chi tiết chương, kèm **mục 1–3 (tuyến truyện / cốt truyện thường gặp / thiết kế nhân vật)** của gói thể loại; gói nhiệm vụ của `story-architect` nạp từ phần "Phương pháp lên dàn ý chi tiết" trở xuống cùng mục 1–3 của gói thể loại.

---

## Phiên chính: các bước lên dàn ý chi tiết và báo cáo

1. **Chỉ lấy đúng đoạn dàn ý tập cần dùng**: chạy `outline_view.js --unit {mã phân đoạn} {đường dẫn dàn ý tập}` trong thư mục script của `{gốc skill}` (chạy `--toc` trước), không đọc trọn dàn ý tập; đọc đúng điểm cần thiết trong `thiet-lap/` và `theo-doi/ngu-canh.md`.
2. **Giao subagent hoặc tự xếp**: khi đã triển khai `story-architect`, chạy `build_architect_brief.js --project {thư mục truyện} --task outline --chapters {A-B}` (mỗi lô ≤10 chương; có truyện mẫu sẽ tự nạp tham chiếu mở đầu cùng phân đoạn và rà xem có hợp nhịp không); không có subagent mà có truyện mẫu thì chạy `recall_long_benchmark.js --stage outline --project {thư mục truyện} --chapters {A-B}`, đề xuất trước để tác giả gật đầu rồi mới ghi file.
3. **Nhận về và nghiệm thu**: sau khi ghi xong từng chương, chạy `check-outline-contract.js --json --project {thư mục truyện} --chapter {N}`. exit 1 (thiếu mục cứng) thì bổ sung và kiểm lại tối đa 2 vòng; `soft_warnings` thì sửa theo thực tế.
4. **Bổ sung/mở rộng dàn ý giữa chừng**: chỉ bổ sung đúng phạm vi được gọi tên, **dàn ý chi tiết của chương đã viết chính văn thì khóa không sửa**. Phân đoạn mới thêm vào cuối dàn ý tập theo đúng mẫu `flow-opening-plan.md`; sự kiện mới ở mức lập kế hoạch không được đưa vào `theo-doi/`.
5. **Báo cáo với tác giả** (dùng chung cho mở truyện / dàn ý / dàn ý tập / dàn ý chi tiết; chỉ kể chuyện trong truyện):

<!-- author-report -->
```md
{Đã làm gì, ví dụ "Đã bổ sung xong dàn ý chi tiết Chương 1–10"}:
- {Điểm chính cốt truyện, mỗi dòng một ý: chuyện gì xảy ra, nhân vật chính lấy được gì, dừng ở móc câu nào}
{Nếu điểm sáng nhân vật chính bị cướp hoặc kỳ vọng treo quá lâu thì nêu ngắn gọn cách sửa; không có thì xóa}
{Việc cần bạn chốt: câu hỏi đời thường + lựa chọn + gợi ý; không có thì xóa}
Bước tiếp theo: {ví dụ "Có muốn viết tiếp chính văn Chương 1 không?"}
```

---

## Phương pháp lên dàn ý chi tiết

### Quy hoạch ba chương vàng (bắt buộc đọc khi làm Chương 1–3)

**Fanqie/Qimao cấm chậm nhiệt** (chỉ nới lỏng khi chỉ định Qidian/Jinjiang). Lằn ranh đáy: đoạn đầu Chương 1 ném thẳng vào thế bí, hai đoạn đầu cấm thuần tả cảnh, sớm thấy lời thoại lao vào xung đột lõi (độc thoại/kỳ quan có thể chậm hơn chút), tinh giản nhân vật (người qua đường không chất đầy họ tên); **cuối cả 3 chương đầu đều gài móc mạnh**; trước khi chia phe đừng viết đối thủ kiểu đáng thương. **Ba quy tắc tránh viết đơ ba chương vàng**: ① **một chương không nhồi hai đại cảnh** (tránh vỡ độ dài hoặc nổ hết tuyến dài ngay mở đầu); ② **chạm vào nỗi đau thật và tương phản đời sống**, kỵ nhân vật công cụ máy móc; ③ **nữ tần trong 3 chương đầu nam nữ chính đồng khung hoặc kết nối trực tiếp**, phản diện người yêu cũ giữ lại đất để tính sổ. Chọn 1 trong 4 khuôn mở đầu và chạy tới nơi tới chốn:

| Khuôn mở đầu | Chương 1 | Đẩy tiến Chương 2–3 | Thể loại hợp |
|---|---|---|---|
| **Vả mặt lật kèo** | Ném thẳng nhục nhã/đường cùng và lộ lá bài tẩy, trả phản hồi nhỏ + điểm treo căng | Đụng mặt trực diện + tiền cược sát sườn → Ch3 vả mặt vòng đầu, lợi thực vào túi + móc câu sân khấu lớn | Huyền huyễn truyền thống, cao võ, trạch đấu, lịch sử sảng văn |
| **3 chương nén lực + bệ đỡ tăng cấp** | Thông báo/kỳ quan dựng áp lực + chọn lá bài ngược thường thức nhưng nén lại chưa bung | Người thường → thiên tài lần lượt làm nền tôn áp lực → Cuối Ch3 ngắt đúng lúc ra chiêu, Ch4 nổ đầu tiên | Cao võ chuỗi năng lực, huyền huyễn não động, mạt thế nâng cấp |
| **Nỗi đau thật + tăng chỉ số nhỏ + bạn thân đối chiếu** | Cảnh khốn đốn đời thực/lo toan tình thân + hệ thống phản hồi chỉ số dương nho nhỏ (không có phản diện cũng được) | Tăng chỉ số nhỏ tần suất cao + bạn cùng bàn/thanh mai/bạn thân đối chiếu giữ chân + mục tiêu nhỏ theo chặng | Đô thị đời thường, hệ thống nghe khuyên/bồi dưỡng, vườn trường/điền văn |
| **Ý niệm mạnh + góc nhìn kép tự suy diễn / bình luận bay** | Ném thẳng kỳ quan dễ nhận diện / hiện trường nghề nghiệp / tương phản xuyên sách, nhập cuộc ngay | Chuyển cấp cảnh sang góc nhìn đối thủ/người yêu/nhân vật lớn tự suy diễn kinh ngạc, hoặc dùng bình luận bay spoil + cà khịa đổi nhịp | Ngọt sủng não động, song nam chủ, điệp chiến, trinh thám, hiểu nhầm thần thánh hóa |

### Ranh giới lô và rà chỗ thiếu trước khi lên dàn ý

- Khi không chỉ định phạm vi, một lô ≈ một phân đoạn cốt truyện (≤10 chương; mở truyện mặc định 10 chương đầu); khi có phạm vi chỉ định thì không tự ý mở rộng lô.
- Trước mỗi lô rà 6 mục rồi ghi vào `.story/ghi-chu-dan-y/{ma-phan-doan}.md`: ① đối thủ lô này (đoạn đối kháng không được đứt áp lực); ② thẻ nhân vật mới trong 3 chương tới; ③ quy tắc năng lực/bàn tay vàng nhất quán; ④ thang giá cả/cấp bậc có căn cứ (thiếu thì bổ hồ sơ hoặc hỏi tác giả theo "Ba cấp xử lý chi tiết phát sinh"); ⑤ cấm xếp liền hai đoạn cùng bối cảnh/cùng đối thủ/cùng chiêu phá cục; ⑥ chương đầu của phân đoạn mới hoặc tập mới có đón được móc cũ chưa khép hay dư chấn điểm đã đoạn trước không (tránh khoảng trống tụt theo đọc sau màn đã).
- **Bổ sung hồ sơ sau dàn ý chi tiết**: nhân vật/thế lực/quy định xuyên chương mới xuất hiện mà sẽ tái sử dụng thì lập ngay vào `thiet-lap/nhan-vat/`, `thiet-lap/the-luc/` hoặc `thiet-lap/the-gioi/` (người qua đường dùng một lần thì không lập).

### Lần ngược từ điểm đã và dựng cao trào (viết đủ lực cản, cấm tụt IQ đưa mặt)

- **Dựng xung đột thật, cấm đi cho có lệ**: bám quanh 6 kiểu điểm đã (phá cục nghiền nát / đạt thành tựu / biến thành lợi thực / người tính lợi hại đổi giọng / lộ áo choàng / phá lệ bênh vực), **chốt trước tư lợi và lá bài thật của từng phe rồi mới đẩy va chạm và phản đòn — cấm xếp hàng đưa mặt, cấm phản diện vô cớ tự lộ sơ hở hoặc đi ngược lợi ích bản thân để tự nộp cán dao, cấm trùng hợp trời ban và viện binh đánh hộ ván lõi**.
- **Dung lượng chương đi kèm lực cản**: **chương 2.200 từ tập trung 1 cảnh chính + tối đa 1 chuyển cảnh ngắn (chương 3.000 từ: 2 cảnh chính), tiết chế việc chuyển góc nhìn ngoài**, kỵ nhồi 2 đại cảnh vỡ chữ; mỗi chương đều có phản đòn thật, cản trở hoặc cái giá phải trả, **lá bài lật kèo phải do nhân vật chính bày mưu lấy được ở chương trước (cấm viện binh hoặc trùng hợp phút chót)**; chỉ các cảnh nặng ở mở đầu/cao trào/đại chuyển mới điền ý định động tác ngắn theo nhịp "mầm mống/bất thường → phán đoán sai hoặc phản ứng đầu → tăng áp/cản trở → lật bài và phản ứng tầng hai" trong bảng 3 cột (cấm viết câu thành phẩm để tránh chép nguyên), chương nhẹ nhàng được miễn.
- **Bốn mức đậm nhạt và cắt chương theo biến đổi** (tách rõ "chuyện đã xảy ra" và "chuyện diễn cho độc giả xem", cắt chương theo nút đổi trạng thái và giá trị đọc, cấm chia đều theo thời gian/quy trình): ① **Diễn trọn thấm thía**: lần đầu dựng nhận thức (bàn tay vàng thử lần đầu / nhân vật trọng yếu mới ra mắt / luật mới trình làng), biến đổi then chốt, trả kỳ vọng, hoặc cảnh đời thường/tình cảm có tương phản thú vị và giằng co quan hệ (tương phản diễn nhàm thì phải nâng cấp); ② **Chỉ diễn kỹ một lần tiêu biểu**: việc lặp cùng kiểu (tu luyện/nhận thưởng/giao dịch/đi phó bản...) lần đầu diễn đủ để lập cơ chế, các lần sau chỉ trả kết quả mới và công dụng mới; ③ **Dựng giới hạn trước rồi nhảy thời gian khái quát**: trước khi nhảy ghi rõ rào cản hoặc nhân quả, sau khi nhảy giữ lại tiêu hao, rủi ro, thay đổi và động tĩnh nhân vật phụ cùng thời, cấm nhảy rỗng; ④ **Lược bỏ**: đi đường thuần túy, sinh hoạt quen thuộc và thiết lập không liên quan.
- **Lần ngược độ dài cao trào và tiếp sức đa tuyến**: cao trào viết nửa chương hay nhiều chương phụ thuộc vào **số kỳ vọng khác nhau đã gài** (chiêu mới / thắng thua / phần thưởng hiếm / phản ứng kẻ mạnh / đánh giá lại thân phận — trả từng lớp một), **cấm đám người qua đường cùng cấp lặp đi lặp lại màn kinh ngạc để câu chữ hoặc dạo dài rồi chốt cụt**; trước khi kỳ vọng cũ trả xong phải cho tuyến tiếp theo nhô lên nửa bước để không đứt mạch chờ.

### Móc cứng đầu / cuối chương tần suất cao (đa số chương cuối có móc, 3 chương vàng chương nào cũng có)

| Vị trí | Loại móc thực chiến | Dừng ở nhịp nào (ghi điểm rơi cảnh & ý định, không ghi tên loại) |
|---|---|---|
| **Đầu chương** | Đón điểm nổ / thoại xung đột / động tác ngược thường / đếm ngược | Nối thẳng kết quả cuối chương trước hoặc một câu cắt thẳng vào rắc rối mới, cấm mở chương bằng cảnh trời mây trống rỗng |
| **Cuối chương · Nguy cơ cắt ngang** | Nguy cơ đột ngột / cắt ngang động tác / người hoặc cuộc gọi tới | Đao sắp hạ, cửa vừa bật mở, hệ thống báo động gấp, kẻ thù lớn/nhân vật quyền thế ập xuống |
| **Cuối chương · Lật bài đảo chiều** | Lộ thân phận / thưởng vượt kỳ vọng / hạ quân chênh lệch thông tin | Bia đo lực nứt toác, thưởng ẩn hiện lên, đối thủ đắc ý mà không biết lá bài tẩy đã khóa cửa (có thể cắt góc nhìn lộ hậu trường) |
| **Cuối chương · Ép lựa chọn** | Thế tiến thoái lưỡng nan / đếm ngược thời hạn / tuyên chiến cược kèo | Bắt buộc chọn một trong hai, hạn chót ba ngày, công khai lập cược hoặc thề từ hôn |
| **Cuối chương · Vực cảm xúc nữ tần** | Chứng vật cắt đứt / phá lệ thiên vị / thử đường lui | ① Chứng cứ cứng đập một phát cắt đứt (đơn từ hôn/quyển sổ ép xuống); ② Người vị thế cao âm thầm phá lệ; ③ Hiểu nhầm do chênh lệch thông tin hoặc điểm treo lúc đưa đường lui |

- Móc câu trong dàn ý chi tiết ưu tiên viết ý định chức năng và điểm rơi, hạn chế điền nguyên đoạn thoại dài để chính văn còn đất bung tự nhiên (câu gốc thật sự cần giữ nguyên từng chữ trong chính văn thì tách xuống dòng "Câu thoại giữ nguyên văn").

### Năm giai đoạn tuyến tình cảm và 4 nhịp kéo đẩy CP nữ tần (đối chiếu khi có tuyến tình cảm)

| Giai đoạn | Tương tác cho phép | Nhịp độ và 4 nhịp CP (Thử dò → Kiềm chế → Vỡ trận → Người ở trên cúi đầu) |
|---|---|---|
| Quen biết | Tương phản ấn tượng đầu, va chạm lợi ích, nhìn thấu vỏ bọc | Xuất hiện ở đoạn đầu; dựng trước quân bài ngang cơ và thế đứng không khom lưng của hai bên |
| Thử dò | Hành động bênh vực, miệng cứng lòng mềm, kéo đẩy xuyên chương | Nam tần nương hiểm cảnh đồng hành tăng nhiệt; nữ tần đi **Thử dò → Kiềm chế** (trước mặt người kiềm chế, sau lưng phá lệ) |
| Xác nhận | Vỡ trận nhận sai, đưa đường lui chống lưng, ghen tuông bênh vực | Giẫm đúng nút sự nghiệp/cao trào để trả **Vỡ trận → Người ở trên cúi đầu** (trả đủ quyền lựa chọn) |
| Thử thách | Liên thủ chống cản trở ngoài, hy sinh lợi ích nâng đỡ | Đoạn ngược không kéo quá dài, bắt buộc có phản chế hoặc đường ngọt đậm; cấm ngoại tình thật/bạo lực rồi ép tẩy trắng HE |
| Chốt cục diện | Ăn ý đối ngoại, phát đường đời thường | Chốt rồi không nhồi tình địch sáo rỗng để câu chữ |

- Tiêu đề chương: **4–9 từ khẩu ngữ sắc gọn hoặc từ mạnh**, kỵ tiêu đề tóm tắt dài lê thê có dấu phẩy, cấm các từ rỗng như "Bắt đầu / Thức tỉnh", không spoil.

### Đổi tập giữa/cuối và lằn ranh chạy đường dài (≥50 chương hoặc sang tập mới bắt buộc rà)

- **Bộ tứ qua mốc trăm chương**: ① đổi bản đồ phải ngoái lại xử thù cũ nợ cũ, kéo người quen cũ cùng nâng cấp (cấm xóa sạch làm lại từ đầu), **dàn ý chi tiết chương đầu tập mới bắt buộc kiểm tra xem có đón được móc cũ chưa khép hay dư chấn điểm đã của tập trước không**; ② nhân vật phụ đặc sắc gánh điểm sáng hài hước/ẩn mình để phá nhàm; ③ chương nhẹ nhàng dùng cà khịa kèm lợi ích thực, cuối chương vẫn treo nguy cơ cũ hoặc móc mới; ④ khi sang cục diện lớn thì mượn tương tác cụ thể hoặc hơi ấm đời thường để giảm áp, không nói đạo lý lơ lửng.
- **Đậm nhạt dịch chuyển theo giai đoạn**: đầu truyện nặng lần thử đầu dựng nhận thức; giữa truyện đẩy quy trình cũ thành nền khái quát, chỉ diễn kỹ thay đổi mới làm đổi quy tắc/ranh giới; cuối truyện dồn lực trả cảm xúc và tích lũy dài hạn.
- **Bốn chốt kiểm sức mạnh và tài sản**: chốt trần cứng hệ thống, dùng kỹ năng cũ sáng tạo kiểu hai để phá cục, bổ sung cái giá chi tiêu, giữ thang vật giá để không mất cảm giác thực (cấm hàng trăm tỷ vô nghĩa); sau vài chương xung đột căng liền kề phải xen chương chuyển tiếp nhẹ nhàng.
  - ❌ Phi thăng thượng giới bạn cũ xóa sạch, lại bị chửi từ chân tạp dịch. → ✅ Dẫn bộ cũ nợ cũ xông lên thượng giới, vừa đặt chân đã bị tử địch tập trước truy nã chặn cửa, lập tức xoay sang săn ngược phản sát.

---

## Mẫu dàn ý chi tiết chương và ghi chú lập dàn ý dễ đọc

<!-- Không đổi tên các nhãn được script đọc: "Mục tiêu độ dài", "Khoảng độ dài", "Cảm xúc mục tiêu", "Mục tiêu chính / Lựa chọn then chốt", "Câu thoại giữ nguyên văn", "### Chương N: Tên chương"; cùng các nhãn kiểm bởi check-outline-contract.js gồm "Sự kiện lõi", "Thuộc phân đoạn", "Móc đầu chương", "Điểm đã", 4 tiểu mục (Diễn biến chương / Bố cục tình tiết / Quan hệ nhân vật và thứ tự xuất hiện / Chi tiết hóa tình tiết), 5 dòng (Mở đầu / Diễn biến / Bước ngoặt / Cao trào / Kết thúc) và tiêu đề bảng 3 cột. -->

Tác giả mở trực tiếp file dàn ý chi tiết để xem, **chỉ viết người và chuyện trong truyện**; dàn ý chi tiết mỗi chương gói gọn trong vài trăm từ, các khối chia việc rõ ràng không chép lặp lại một đoạn tóm tắt.

### dan-y/dan-y-chuong-XXX.md

```markdown template=dan-y-chuong
## Dàn ý chi tiết (Chương N)

### Chương N: {Tên chương}
- Sự kiện lõi: {một câu nói rõ sự kiện chương này}
- Mục tiêu độ dài: {2200 hoặc 3000} từ
- Thuộc phân đoạn: {ví dụ "Phân đoạn 1: Sóng gió từ hôn"}
- Cảm xúc mục tiêu: {hướng cảm xúc độc giả và kết quả nhìn thấy được}
- Mục tiêu chính / Lựa chọn then chốt: {chương này muốn lấy gì + quyết định then chốt}
- Móc đầu chương: {ý định điểm rơi nối chương trước hoặc cắt thẳng vào xung đột}
- Điểm đã: {chỗ sảng khoái và biến đổi bên ngoài; chương thư giãn ghi vai trò}

#### Diễn biến chương (mỗi dòng một câu ngắn, chỉ vạch khung bước ngoặt)
- Mở đầu: {một câu}
- Diễn biến: {một câu}
- Bước ngoặt: {một câu}
- Cao trào: {một câu; chương thư giãn ghi vai trò}
- Kết thúc: {dừng ở hành động/điều treo lơ lửng nào, cấm câu phán xét tổng kết}

#### Chia cảnh
- Cảnh 1: {địa điểm, nhân vật, trọng tâm cảnh diễn và chi tiết đời sống}
- Cảnh 2: {địa điểm, nhân vật, điểm bẻ cảm xúc}

#### Bố cục tình tiết
- Đẩy tuyến chính: {kết quả đẩy tiến}
- Tuyến phụ / quan hệ: {tiến triển hoặc "Không"}

#### Quan hệ nhân vật và thứ tự xuất hiện
- Thứ tự xuất hiện: {nhân vật và đạo cụ then chốt làm đổi cục diện, không ghi nét thừa}
- Quan hệ và chênh lệch thông tin: {ai biết/phán đoán sai điều gì, tư lợi riêng và biến đổi}

#### Chi tiết hóa tình tiết (viết ý định hành động ngắn theo bước đấu trí, cấm viết câu thành phẩm; cảnh nặng mở đầu/cao trào/đại chuyển ghi rõ từng nhịp lật bài, chương nhẹ nhàng miễn)
| # | Nút tình tiết (ai làm gì) | Tác dụng |
|---|---|---|
| 1 | {ý định hành động ngắn: mầm mống / phán đoán sai / tăng áp phản đòn / điểm rơi lật bài, kỵ liệt kê cho có lệ} | {móc / cản trở / phản đòn / phá cục / cái giá / điểm treo} |

#### Nối kết cuối / Móc câu
- Nối kết cuối: {dừng ở khung cảnh/động tác/điều treo cụ thể nào, và lực đẩy sang chương kế}

#### Tùy chọn: viết khi cần
- Khoảng độ dài: {ghi khi tác giả đưa cận trên/dưới}
- Chương này không được tiết lộ: {bí mật đang nén lại}
- Câu thoại giữ nguyên văn: {câu cần xuất hiện nguyên từng chữ trong chính văn}
- Đối chiếu sổ sách và thường thức: {ghi căn cứ khi có số tiền/số lượng, khoảng thời gian, luân chuyển đồ vật hoặc thường thức ngành nghề; không có thì bỏ}
```

### .story/ghi-chu-dan-y/{ma-phan-doan}.md

```markdown template=ghi-chu-dan-y
# Ghi chú lập dàn ý: {Tên phân đoạn}

## Định vị lô
{số chương lô này, mục tiêu đẩy tiến, thứ được mở/nén lại, ranh giới móc câu}

## Rà chỗ thiếu trước khi lên dàn ý
{6 mục: đối thủ / thẻ nhân vật / quy tắc năng lực / thang đo / chống lặp / bàn giao xuyên phân đoạn; đủ hết ghi "Không thiếu"}

## Bổ sung khi viết dàn ý
{chỗ thiếu mới phát sinh và đường dẫn đã lưu hồ sơ, mỗi dòng một mục; không có ghi "Không"}
```

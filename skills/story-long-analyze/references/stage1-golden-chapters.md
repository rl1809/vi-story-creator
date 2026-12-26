# Stage 0–1: Bản nháp khái quát và 3 chương vàng

Giai đoạn mở đầu (từ Phase 1 đến điểm dừng hỏi sau Stage 1) đọc file này; mẫu `xem-nhanh.md` và lời thoại xem [author-facing.md](author-facing.md).

## Stage 0 Chỉ mục cơ học và bản nháp khái quát

Dựng chỉ mục khi phân tích mới hoặc hoàn thành một phần mà cần đọc bản gốc (kết quả cũ hoàn chỉnh hoặc nâng cấp thuần không dựng; bản gốc đổi hay lệch số chương xem [pipeline-ops.md](pipeline-ops.md#bản-gốc-thay-đổi-và-lệch-số-chương)):

```text
node "{story-long-analyze skill root}/scripts/build_chapter_index.js" --source "{thu-muc-phan-tich}/nguyen-tac/nguyen-tac.txt" --output "{thu-muc-phan-tich}/chapter_index.csv" --locator-path "nguyen-tac/nguyen-tac.txt"
```

Bản nháp khái quát chỉ viết khoảng 150–200 từ dựa trên tiêu đề chương, chia tập/đoạn và lấy mẫu đầu-cuối (bản đầy đủ ở Stage 5 sẽ thay mục "Khái quát bản đầu", xem [stage5-report.md](stage5-report.md)). Dòng `Tổng số chương: N` bắt buộc đứng riêng một dòng để trình kiểm tra đọc:

```markdown
# Khái quát: {ten-sach}

Tổng số chương: {N}
Tổng số từ: {X} từ
Thể loại: {the-loai}

| Tập/Đoạn | Phạm vi chương | Số từ |
|---|---|---|
| {ten-tap} | Chương 1–X | {W} |

## Khái quát bản đầu

{khoảng 150–200 từ: động lực cốt lõi, tên nhân vật chính và thiết lập đại khái, không cố gượng ghép bước ngoặt}
```

## Stage 1 Ba chương vàng

Tách thành 3 file đơn: `chuong/chuong-1-phan-tich-sau.md`, `chuong/chuong-2-phan-tich-sau.md`, `chuong/chuong-3-phan-tich-sau.md` (chưa đủ 3 chương thì chỉ phân tích các chương đang có).

### Bảng khám sức khỏe định lượng độ bắt mắt 3 chương vàng

Chạy script tính chỉ số định lượng xác định trước (**tuyệt đối cấm ước lượng bằng mắt**, script tự bóc `[Lời tác giả]` và thông báo):

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" prose-stats --root "{thu-muc-phan-tich}" --chapters 1-3
```

Điền bảng sau vào đầu file `chuong-1-phan-tich-sau.md`, đối chiếu với khoảng thực đo của truyện dài nhịp nhanh để kiểm tra khách quan:

| Chỉ số khám | Thực đo sách này (Ch1 / Ch2 / Ch3) | Tham chiếu thực đo truyện dài (khoảng thường gặp) | Nhận định độ lệch |
|---|---|---|---|
| Số từ mỗi chương | {X1} / {X2} / {X3} | Nền tảng miễn phí 1.500–2.200 từ; nền tảng trả phí khoảng 2.200–3.000 từ | |
| Trung vị độ dài đoạn | {N} từ | 15–30 từ (cổ phong/trạch đấu hơi rộng hơn) | |
| Tỷ lệ đoạn ≤ 25 từ / > 65 từ \| Tỷ lệ câu đơn thành đoạn | {A}% / {B}% \| {S}% | 35%–70% / thấp \| tránh "bức tường chữ" đặc kín | |
| Tỷ trọng đối thoại | {D}% | 18%–38% (chương giao tranh mạnh cao hơn) | |
| Chuyển góc nhìn / `!+?` (/1.000 từ) | {ngôi kể + đổi góc nhìn/bình luận bay} / {E} | Chủ yếu ngôi thứ ba (trinh thám hay dùng ngôi thứ nhất) | |
| Ch1 Đoạn đầu / Thoại đầu / Xung đột đầu | {F} từ / từ thứ {G1} / {vị trí ngữ nghĩa} | Đoạn đầu ngắn gọn vào việc, sớm có thoại và xung đột cốt lõi | |
| Vị trí chương tung bàn tay vàng / điểm bán | Chương {H} | Đa số ngay Chương 1, muộn nhất trước Chương 3 | |
| Tỷ lệ móc câu cắt chương cuối & loại | {3/3...} \| {hồi hộp/lật kèo/tung bài/khủng hoảng} | Thường khoảng 80% (3 chương đầu nên đạt 3/3) | |

### Mẫu phân tích sâu từng chương

Độ dài khoảng {X} từ | Sự kiện cốt lõi: {một câu}
**Đường đi cảm xúc mở đầu** (chỉ điền ở Ch1, khái quát đường đi 3 chương đầu và 15.000–25.000 từ mở đầu mà không gắn tên người cụ thể, ví dụ "bị bắt nạt ép đổi hôn -> tung lá bài tẩy phản công -> bước vào sân khấu lớn hơn"): {đường đi cảm xúc và tình tiết}
**Kế thừa kinh điển (80%)** (chỉ điền ở Ch1): {mô-típ quen thuộc kế thừa} | **Điểm làm mới (20%)**: {nét mới về thiết lập nhân vật, thể loại hoặc góc cắt, và hướng thay thế khi viết truyện mới}

**Móc câu mở đầu** (Ch1 tập trung xem cách nhập cuộc): Loại {xung đột/hồi hộp/tương phản/tung hệ thống/chênh lệch thông tin/dị tượng phát sóng toàn cầu} | Thủ pháp {mô tả} | Hiệu quả: {vì sao hút người hoặc hơi phẳng}
**Nhân vật xuất hiện và thế giới quan**: Xuất hiện {danh sách} | Xây dựng nhân vật chính {hành động/đối thoại/tương phản/phản ứng người khác} | Cách cài thế giới quan {đối thoại/sự kiện/bảng hệ thống}
**Phân tích cấu trúc**: `| Phạm vi đoạn | Chức năng {dọn đường/xung đột/điểm đã/điểm khóa} | Ý chính |` (ở cảnh đinh đánh dấu luôn mầm mống -> phán đoán sai -> dồn áp lực -> lật bài và phản ứng cấp hai để Stage 3 tiếp nối)
**Phân tích điểm đã**: Loại {giả ngầu vả mặt/nghịch tập lật kèo/vượt cấp hạ gục/cộng điểm nâng chỉ số/địch hóa tự tưởng tượng/cà khịa bình luận bay/nghiền ép nhờ chênh thông tin/thỏa mãn tình cảm/phá vây kinh doanh/lật kèo trinh thám} | Tỷ lệ dọn đường-xả | Biến đổi cảm xúc
**Phân tích tầng phản ứng** (nếu có): `| Tầng (nghi ngờ/sốc/cao thủ đánh giá lại/tự suy diễn/lan tỏa) | Nhân vật | Phản ứng | Độ dài |` (không có người xem ghi "Không")
**Truy chứng sau khi xả / Leo thang xung đột / Hé lộ bối cảnh** (nếu có): thái độ thật của đối thủ; cấp độ leo thang; thông tin hé lộ và ảnh hưởng.
**Móc câu cuối chương**: Loại {hồi hộp/lật kèo/thông tin mới/nhân vật mới/khóa bài} | Nội dung {mô tả} | Điểm kéo đọc tiếp: {câu hỏi cụ thể khiến độc giả nóng lòng bấm chương sau}
**Yếu tố tham khảo được**: {thủ pháp cụ thể tái sử dụng ngay}
**Nhịp then chốt chương này (cho Stage 2 `REUSE-1-3` chạy tiếp không mất mát, miễn đọc lại bản gốc)**: Liên quan {nhân vật cách nhau bằng dấu phẩy} | Nhân quả {mục tiêu -> trở ngại -> hành động -> kết quả -> được mất} | Biến đổi thông tin {mới hé lộ | điều độc giả và nhân vật biết} | Biến đổi trạng thái {thay đổi ròng} | Nhịp 3 chiều {sự kiện | cảm xúc | độ dài} | Bằng chứng {`source_locator` + từ khóa định vị ngắn} | Nút tình tiết ghi đủ 6 đoạn (6–12 điểm): `P1 **Tiêu đề**: Loại X | Một câu diễn biến | Liên quan... | Địa điểm... | Vật phẩm... | Thời gian...`, dòng sau `Nhãn chủ đề X | Tông giọng: Y`.

> Ch2–3 xem thêm: mật độ thông tin / leo thang xung đột (so với chương trước) / khoảng cách số từ giữa hai điểm đã. Với dạng đối kháng trừu tượng (mạt thế/quốc vận...), phần điểm đã đổi sang viết: mặt đối kháng cốt lõi, nguồn áp lực khẩn cấp, cơ chế nâng cấp và điểm đã thay thế; với ngôn tình/tuyến tình cảm, đổi sang viết: nguồn căng thẳng cảm xúc, đẩy tiến quan hệ, bố trí ngược-ngọt và phản ứng người ngoài.

### Lưu ngay trích đoạn gốc (`_style-sample.txt`)

Ngay khi đọc Ch1–3, **trích ngay 2–3 đoạn gốc liên tục 150–250 từ** ghi vào `_style-sample.txt` (bao phủ: **(1) móc câu mở đầu, (2) giao tranh điểm đã đầu tiên, (3) điểm khóa cuối chương**, giữ nguyên xuống dòng, dấu câu và đối thoại gốc, không chồng lấp không viết lại), đảm bảo quy trình viết phía sau luôn có mẫu gốc để tham khảo; Stage 6 sẽ bổ sung lên 4–6 đoạn.

```text
<!-- STYLE_SAMPLE:v1 -->
## Đoạn A
source_locator: nguyen-tac/nguyen-tac.txt:L{dong-dau}-L{dong-cuoi}
Tông giọng: {móc câu mở đầu/căng thẳng/điểm đã vả mặt/điểm khóa hồi hộp}
Điểm mẫu: {mở đầu đoạn ngắn màn hình dọc / đối thoại đẩy kéo vả mặt / điểm cắt chương cuối}
{150–250 từ nguyên văn liên tục, giữ nguyên ngắt dòng gốc}
```

## Xem nhanh và hình thái điểm đã theo thể loại

Stage 1 bàn giao `xem-nhanh.md` (xem mục `xem-nhanh.md` trong [author-facing.md](author-facing.md)), chỉ dùng dữ liệu đã có từ Stage 0/1; "Thông tin cơ bản" và "Đánh giá 3 chương vàng" đồng tên đồng cấu trúc với `bao-cao-phan-tich.md` cuối cùng, không xóa sau khi tạo báo cáo tổng.

| Thể loại | Hình thái tầng xả | Nguồn tầng phản ứng | Thiếu hụt tầng dọn đường |
|---|---|---|---|
| Huyền huyễn / Cao võ | Nghiền ép thực lực / đột phá / cộng điểm bảng | Đồng môn / đối thủ / cao thủ sốc | Phế vật bị đè / từ hôn / thiếu tài nguyên |
| Đô thị / Hệ thống | Tung lá bài tẩy / hệ thống thưởng / thần hào vả mặt | Người yêu cũ / quyền quý / người qua đường | Phá sản / bị sa thải / bị dẫm đạp |
| Lịch sử / Điền văn | Tiên tri phá vây / công nghệ hiện đại nghiền ép | Mưu sĩ / đế vương / tướng địch sốc | Chênh thông tin / thấp cổ bé họng / tuyệt cảnh |
| Trinh thám / Quy tắc | Lật trần sự thật / phản sát bằng quy tắc | Phản diện sụp đổ / độc giả vỡ lẽ | Manh mối đánh lạc hướng / quy tắc bóp nghẹt |
| Ngôn tình / Trạch đấu / Niên đại | Tuyên bố công khai / bênh vực / phản sát kẻ xấu | Tình địch / bề trên / họ hàng | Thiên vị hiểu lầm / chênh thân phận / kiếp trước chết thảm |

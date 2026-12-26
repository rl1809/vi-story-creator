# Stage 6: Tạo hồ sơ văn phong và dựng lại riêng

Đọc file này khi khép pipeline trọn bộ hoặc khi bổ sung riêng file `van-phong.md` còn thiếu (bổ sung riêng văn phong không kích hoạt lại Stage 1–5). `kho-phan-tich/{ten-sach}/van-phong.md` do skill này độc quyền ghi, khi được chọn làm truyện đối chiếu thì khâu sau sẽ sao chép ở lần đầu dẫn chiếu.

## Nguyên tắc và thứ tự ưu tiên nguồn

1. Phác họa chân thực cách viết truyện mạng màn hình dọc và đặc trưng định lượng của tác giả, không dùng lời bình văn học thay cho chỉ số thực đo; quyền chuẩn về cảm xúc và nhịp độ thuộc về `cot-truyen/mo-dun-cam-xuc.md` và `cot-truyen/nhip-do.md`, `van-phong.md` chỉ lo nhịp ngôn từ, giọng điệu đối thoại và trích đoạn gốc.
2. Nếu đã có `van-phong.md` hoàn chỉnh thì giữ nguyên (chỉ cập nhật khi người dùng yêu cầu nâng cấp); không quét lại toàn sách, tối đa đọc định điểm 4–6 đoạn bản gốc theo số dòng chỉ mục; khi thiếu bản gốc và mẫu hợp lệ thì báo lỗi dừng ngay, không tạo văn phong rỗng thiếu trích đoạn gốc.
3. Thứ tự ưu tiên nguồn: (1) `van-phong.md` có sẵn -> (2) `_style-sample.txt` khác rỗng (Stage 1 đã lưu sẵn 2–3 đoạn) -> (3) trích dẫn ngắn trong phân tích sâu 3 chương vàng -> (4) cache lô, tóm tắt và `bao-cao-phan-tich.md` -> (5) chưa đủ 4–6 đoạn thì dựa vào `chapter_index.csv` chọn các chương phủ tông giọng tần suất cao, lấy mỗi đoạn 150–250 từ nguyên văn liên tục (tối đa không quá 320 từ) để bổ sung đủ `_style-sample.txt`.

## Dựng lại riêng và điền ngược báo cáo

1. Chạy trình kiểm tra xác nhận `stage_repairs` chứa `stage6_style` hoặc `stage6`; nếu `_style-sample.txt` đã đủ 4–6 đoạn gốc hợp lệ thì dùng thẳng, thiếu và chưa có chỉ mục thì dựng riêng chỉ mục (không ghi `_progress.md`). Chỉ số định lượng ưu tiên chạy trên cửa sổ nguyên chương thực tế (tránh sai lệch khi chỉ đo đoạn cao trào), thiếu bản gốc mới lui về `--file "_style-sample.txt"` (**cấm ước lượng bằng mắt**):
   ```text
   node "{story-long-analyze skill root}/scripts/build_chapter_index.js" --source "{thu-muc-phan-tich}/nguyen-tac/nguyen-tac.txt" --output "{thu-muc-phan-tich}/chapter_index.csv" --locator-path "nguyen-tac/nguyen-tac.txt"
   node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" prose-stats --root "{thu-muc-phan-tich}" --chapters 1-10
   ```
2. Viết `van-phong.md` theo mẫu (tổng trần ~2.800 từ: định lượng và kỹ thuật ≤ 1.100 từ, 4–6 đoạn trích gốc 150–250 từ ≤ 1.600 từ, ghi chép và không nên học ≤ 100 từ), sau đó đánh dấu hoàn tất:
   ```text
   node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" mark-stage --root "{thu-muc-phan-tich}" --stage stage6 --output "van-phong.md"
   ```
3. **Điền ngược báo cáo**: trong pipeline trọn bộ hoặc chạy tiếp, trước khi đánh dấu `stage6`, nếu `stage5` đã xong và mục "Văn phong trong một câu" của báo cáo vẫn chờ bổ sung thì điền đủ bằng `van-phong.md`; chạy bù riêng văn phong cho dự án cũ không sửa báo cáo cũ.
4. **Quy chuẩn căn cứ**: mỗi kết luận gắn `Tài liệu sẵn có` (tóm tắt / thống kê phân tích), `Trích đoạn gốc` (4–6 đoạn phủ ≥ 3 tông giọng, chỉ số định lượng và giọng điệu đối thoại ghi tối đa ở mức này) hoặc `Thiếu mẫu`.

## Mẫu

```markdown
# Văn phong: {ten-sach}

## Nhật ký tạo
<!-- Trường máy đọc: Văn phong khả dụng (được trợ lý truy xuất khi viết đọc) -->
- Tài liệu tham khảo: bao-cao-phan-tich.md, phân tích sâu 3 chương vàng, tóm tắt chương, trích đoạn gốc
- Chương lấy mẫu: Chương {K1}/{K2}/{K3}/{K4}[/{K5}/{K6}] (mỗi đoạn 150–250 từ nguyên văn liên tục)
- Thời gian tạo: {date}
- Đường dẫn sách đối chiếu áp dụng: kho-phan-tich/{ten-sach}/
- Văn phong khả dụng: Có

## Chỉ số định lượng độ bắt mắt màn hình dọc
- Đoạn và ngắt dòng: trung vị / bách phân vị 90 độ dài đoạn {N}/{P90} từ | đoạn ≤ 40 từ {X}% | đoạn dài > 50 / > 65 từ {G50}% / {Z}% | tỷ lệ câu đơn thành đoạn {Y}% (thói quen ngắt dòng + 1–2 ví dụ ngắn)
  - Căn cứ: Trích đoạn gốc / Thiếu mẫu
- Đối thoại và góc nhìn: tỷ trọng đối thoại {X}% | độ dài trung bình một câu thoại {DM} từ (≥ 40 từ {D40}%) | chuỗi đối thoại liên tục không dẫn lời dài nhất {BR} lượt | ngôi kể {Ngôi thứ ba hạn tri / Ngôi thứ nhất}
  - Căn cứ: Trích đoạn gốc / Thiếu mẫu
- Dấu câu cảm xúc và khẩu ngữ: `!+?` {N}/1.000 từ (dấu hỏi {Q}/1.000 từ) | chấm phẩy {SC}/10.000 từ | gạch ngang {EM}/10.000 từ | dấu lửng {EL}/1.000 từ (đính kèm 1–2 ví dụ ngắn)
  - Căn cứ: Trích đoạn gốc / Thiếu mẫu
- Đường nền phong cách tên chương: trung vị tên chương {TL} từ | tỷ lệ tiêu đề dài có dấu phẩy {TC}% (đo thực tế theo `chapter_index.csv`, không có chỉ mục ghi Thiếu mẫu)

## Mô thức đẩy kéo đối thoại và phản ứng vả mặt
- Cách đẩy kéo đối thoại: {phản diện khiêu khích ép áp mở lời ra sao, nhân vật chính bật lại chốt nhịp đỡ chiêu thế nào, độ dài lượt và cách đẩy thông tin, kèm 1 ví dụ ngắn}
  - Căn cứ: Tài liệu sẵn có / Trích đoạn gốc / Thiếu mẫu
- Phản ứng vả mặt và đám đông chứng kiến: {cảnh công khai viết "nghi ngờ coi thường -> tung lá bài tẩy phản sát -> đám đông / cao thủ sốc tầng tầng" thế nào; tuyến tình cảm viết "lạnh nhạt hiểu lầm -> lên tiếng bênh vực -> phản ứng người ngoài"}
- Phân biệt giọng điệu nhân vật: {kiểu câu, xưng hô, câu cửa miệng (không có ghi Không) của nhân vật chính và 1–2 nhân vật phụ cốt lõi, cùng thói quen dùng hành động thay nhãn lời thoại}

## Mô thức luân chuyển cảm xúc
- Chuyển đổi trong chương: {tần suất đổi căng thẳng/ngột ngạt/đã/nhẹ nhàng và thủ pháp cua gắt, không có cua gắt ghi Không} (căn cứ: Tài liệu sẵn có / Trích đoạn gốc / Thiếu mẫu)
- Chu kỳ xuyên chương: {diễn biến tông giọng từng chương trong 20 chương đầu (chưa đủ lấy thực tế), nhận diện chu kỳ "nén N chương đã 1 chương"}

## Cách viết cảnh thường gặp

| Cảnh | Cách viết | Ví dụ ngắn / Xuất xứ | Thể loại áp dụng và lưu ý |
|---|---|---|---|
| {cảm giác hình ảnh và cắt góc máy / giao tranh đối thoại / tung bài phản sát / chi tiết hành động tải cảm xúc / nén chênh thông tin / điểm khóa cuối chương} | {cắt hình thế nào, nối câu ngắn ra sao, viết theo thứ tự nào} | {ví dụ ngắn Chương K (≤ 35 từ)} | {hợp thể loại nào, đừng chép nguyên thứ gì} |

## Câu hay và lời thoại đắt giá

> Chọn 3–6 câu thoại và câu ngắn có sức va đập hoặc chạm cảm xúc mạnh nhất (nếu có bình luận nhiều like của độc giả có thể ghi chú kèm); chỉ học cấu trúc câu và nhịp điệu, cấm chép nguyên câu.

| Dùng ở cảnh nào | Câu hay bản gốc (vị trí) | Vì sao hút người | Cách hóa dụng (cấm chép nguyên câu) |
|---|---|---|---|
| {móc câu mở đầu / cãi phản đòn / cao trào tung bài / giằng co tình cảm / điểm khóa cuối chương} | {câu gốc (Chương K)} | {chạm đúng cảm xúc hay tương phản gì} | {cách viết kiểu câu sau khi bỏ tên người/địa danh} |

## Gợi ý mô phỏng phân tầng
- Tầng cơ bản (bắt buộc học): {nhịp độ dài đoạn, dấu câu, cách bắt nhịp thoại, khẩu ngữ trực diện 3–5 mục}
- Tầng nâng cao (cấu trúc): {tỷ lệ dọn đường và phản ứng, cách tung chênh thông tin, điểm khóa cuối chương 3–5 mục}
- Tầng thích ứng (dự án hiện tại): {điểm hợp và không hợp với thể loại hiện tại; cấm chép tên riêng, câu thoại và thứ tự sự kiện}

## Trích đoạn gốc

> 4–6 đoạn nguyên văn liên tục (mỗi đoạn 150–250 từ), giữ nguyên xuống dòng, dấu câu và đối thoại gốc; tiêu đề ghi rõ "Tông giọng | Cảnh" để trước khi viết tiện chọn tham khảo theo cảnh, cấm chép câu chữ.

### Đoạn A — Tông giọng: {móc câu mở đầu / căng thẳng} | Cảnh: {mở đầu đoạn ngắn màn hình dọc / vào thẳng xung đột}
**Xuất xứ**: Chương {K} Đoạn {so-doan} (dòng {dong-dau}-{dong-cuoi})
**Điểm mẫu**: {mở đầu đoạn ngắn màn hình dọc / vào thẳng xung đột / dựng nhân vật qua đối thoại}
```
{150–250 từ nguyên văn liên tục, giữ nguyên ngắt dòng gốc}
```

### Đoạn B — Tông giọng: {điểm đã / vả mặt} | Cảnh: {đẩy kéo đối thoại / tung bài phản sát}
**Xuất xứ**: Chương {K} Đoạn {so-doan} (dòng {dong-dau}-{dong-cuoi})
**Điểm mẫu**: {đẩy kéo đối thoại / tung bài phản sát / người xung quanh sốc tầng tầng}
```
{150–250 từ nguyên văn liên tục, giữ nguyên ngắt dòng gốc}
```

### Đoạn C — Tông giọng: {hồi hộp / điểm khóa} | Cảnh: {móc câu cắt chương cuối / cua gắt cảm xúc}
**Xuất xứ**: Chương {K} Đoạn {so-doan} (dòng {dong-dau}-{dong-cuoi})
**Điểm mẫu**: {móc câu cắt chương cuối / cua gắt cảm xúc / nhịp dấu câu}
```
{150–250 từ nguyên văn liên tục, giữ nguyên ngắt dòng gốc}
```

### Đoạn D — Tông giọng: {ngột ngạt / giằng co / nhẹ nhàng / ngọt, chọn theo tông tần suất cao của sách} | Cảnh: {ngữ khí nhân vật / giằng co cảm xúc}
**Xuất xứ**: Chương {K} Đoạn {so-doan} (dòng {dong-dau}-{dong-cuoi})
**Điểm mẫu**: {ngữ khí nói chuyện nhân vật / giằng co cảm xúc / đệm nhịp}
```
{150–250 từ nguyên văn liên tục, giữ nguyên ngắt dòng gốc}
```

> Chọn 4–6 đoạn phủ các tông giọng tần suất cao theo phân bố thực tế của sách; thiếu mẫu thì không bịa.

## Không nên bắt chước
- {nhược điểm rõ rệt hoặc thói quen không hợp với truyện mới; có thể để trống}
```

# Stage 2: Phiên chính tự viết lô phân tích

Khi subagent khả dụng, việc trích xuất do `chapter-extractor` làm; phiên chính chỉ giao việc và nộp bài theo [pipeline-ops.md](pipeline-ops.md), không cần đọc file này. Chỉ đọc file này khi subagent không khả dụng và phiên chính phải tự viết từng lô.

## Ranh giới, chế độ đầu vào và bàn giao

- **Ranh giới tư liệu**: chỉ phân tích tiểu thuyết hư cấu dựa trên tài liệu đọc được, không viết thêm tình tiết, không vì thể loại mà làm nhạt hay né tránh nhân quả xung đột; mảnh nào không xử lý được thì bỏ qua và viết phần còn lại, cuối chương ghi "{N} đoạn đã bỏ qua".
- **Hai chế độ đầu vào loại trừ nhau** (mỗi lần chỉ làm 1 lô do kế hoạch giao, tối đa 3 chương, chương siêu dài đứng riêng một lô):
  - `raw-original`: đọc một mạch theo số dòng `source_locator`, xuất đồng thời dữ kiện từng chương và điểm cốt truyện xuyên chương.
  - `existing-results`: chỉ đọc `source_files` được kế hoạch liệt kê (không mở bản gốc); tài liệu cũ thiếu mục nào ghi "Tài liệu cũ không cung cấp". Có lỗ hổng tóm tắt thì viết khối chương (nút tình tiết ≥ 1), không có lỗ hổng thì chỉ viết `<!-- REUSED_CHAPTERS:{dau}-{cuoi} -->` và quan sát xuyên chương.
- **Chuyển giao và bàn giao**: có `handoff_cache` thì chỉ đọc mục `### Trạng thái chuyển lô`; giữa chừng cách chương chưa tách thì tạo ID điểm cốt truyện mới giao Stage 3 hợp nhất. Đầu ra hoàn chỉnh ghi vào `{thu-muc-phan-tich}/_analysis_cache/dau-vao-{batch_id}.md` rồi chạy `commit` theo `pipeline-ops.md`, thành công thì xóa file đầu vào; bị từ chối thì vá đúng điểm theo mã lỗi.
- **Chuẩn sự kiện**: `A Rõ ràng` (bản gốc nêu thẳng), `B Suy đoán mạnh` (nhiều chi tiết nâng đỡ), `C Tạm định` (chờ kiểm chứng); không lấy kết quả suy ngược thành mưu tính sẵn; đám đông / người qua đường vô danh / danh xưng chung không lập mục nhân vật riêng; từng chương ghi theo thứ tự văn bản hé lộ, thứ tự khách quan đưa vào ứng viên hé lộ; bằng chứng bản gốc ghi `source_locator` + cụm định vị ngắn, kết quả cũ ghi đường dẫn và từ khóa ngắn; không chép đoạn nguyên văn dài.

## Định dạng nộp lô

Thiếu marker hoặc sai thứ tự sẽ bị từ chối cả lô; mỗi chương một khối liên tục không trùng lặp, khối quan sát xuyên chương đặt ở cuối; không tự gõ tay `MODEL_OUTPUT_START/END` hay `story-long-analyze:cache` (script tự chèn):

```markdown
<!-- CHAPTER_START:{N} -->
## Chương {N} {Tiêu đề}

**Khái quát**: {50–130 từ, viết hành động chính, nguyên nhân và kết quả theo thứ tự văn bản hé lộ}

**Nhân quả**: Mục tiêu: {ai muốn làm gì} | Trở ngại: {trở ngại cụ thể; không có ghi Không} | Hành động: {lựa chọn/sự kiện then chốt, bổ sung cho bên dưới không lặp lại} | Kết quả: {biến đổi cục diện} | Được mất: {người gánh và được/mất gì; không có ghi Không}

**Hành động then chốt**: {một câu chỉ rõ động tác hoặc quyết định làm đổi cục diện nhất}

**Kết cục cục diện**: {biến đổi cụ thể về mục tiêu / rủi ro / tài nguyên / quan hệ}

**Nhân vật liên quan**: {nhân vật then chốt, cách nhau bằng dấu phẩy; không có ghi Không}

**Biến đổi thông tin**: {nội dung mới hé lộ | điều độc giả biết | điều nhân vật then chốt biết hoặc chưa biết; không có ghi Không}

**Biến đổi trạng thái**: {biến đổi ròng về nhân vật / quan hệ / tài nguyên / rủi ro; không có ghi Không}

**Nhịp 3 chiều**: Sự kiện {Đẩy mạnh / Đẩy vừa / Dọn đường chuyển tiếp} | Cảm xúc {loại + Mạnh/Vừa/Nhẹ} | Độ dài {Khai triển / Thường / Nén} | {3 trục có tách rời không và lý do}

**Móc câu cuối chương**: {loại và điều chờ đợi cụ thể; không có ghi Không}

**Bằng chứng**: {source_locator + cụm định vị ngắn}

**Nút tình tiết**:

P1 **{Tiêu đề}**: Loại {giá trị danh mục} | {một câu tả thực} | Liên quan {tên đầy đủ, phẩy; không có ghi Không} | Địa điểm {hoặc Không} | Vật phẩm {hoặc Không} | Thời gian {hoặc Không}
{dòng trích dẫn tùy chọn: ≤ 300 từ trích liên tục bản gốc, hoặc `Định vị bản gốc: {mảnh câu gốc có thể grep}`}

Nhãn chủ đề {giá trị danh mục} | Tông giọng: {giá trị danh mục}

---

P2 ...
<!-- CHAPTER_END:{N} -->

<!-- BATCH_OBSERVATIONS_START -->
## Quan sát xuyên chương

### Điểm cốt truyện

| ID điểm cốt truyện | Phạm vi chương | Mục tiêu ban đầu | Trở ngại | Lựa chọn/Hành động/Sự kiện ngoài then chốt | Biến đổi cục diện | Được mất và người gánh | Ảnh hưởng sau đó | Trạng thái | Bằng chứng |
|---|---|---|---|---|---|---|---|---|---|

### Ứng viên sự kiện then chốt và hé lộ

Chỉ nhận ứng viên tuyến chính hoặc bước ngoặt then chốt: ID ứng viên | Chương | Sự kiện khách quan và thứ tự đại khái | Đường hé lộ (bất thường / manh mối / giải thích / xác nhận) | Chênh lệch thông tin độc giả vs nhân vật | Biến đổi phán đoán | Tác dụng tự sự | Bằng chứng (chưa rõ thời gian ghi Chờ kiểm chứng).

### Biến đổi quan hệ

Vừa ghi giao tranh ngoài sáng, vừa ghi **phe phái ngầm, tử địch, ràng buộc lợi ích, động cơ thật, và ai biết chuyện / ai bị giấu** (thiếu bằng chứng rõ thì gắn `B`/`C`):

| ID quan hệ | Chủ thể -> Khách thể | Hành động quan hệ | Trạng thái bề ngoài / thực tế | Ngòi nổ | Được mất hai bên | Trạng thái sau biến đổi | Mức bằng chứng | Bằng chứng |
|---|---|---|---|---|---|---|---|---|

### Nhịp 3 chiều

Chỉ ghi đỉnh, đáy và chỗ tách rời 3 trục: Chương/Điểm cốt truyện | Đẩy tiến sự kiện và lý do | Loại/Cường độ cảm xúc và ngòi nổ | Mức độ khai triển độ dài | Tác dụng khai triển/nén/lược bỏ/lặp lại | Bằng chứng.

### Trạng thái chuyển lô

- Bí danh đã xác nhận: {bí danh -> tên thật; không có ghi Không}
- Điểm cốt truyện chưa khép: {ID, chủ thể, mục tiêu, trở ngại, bằng chứng cuối; không có ghi Không}
- Bí ẩn chưa giải: {điều độc giả đã biết và đang chờ xác nhận; không có ghi Không}
- Trạng thái quan hệ: {trạng thái có hướng cần kế thừa; không có ghi Không}
- Mục chờ kiểm chứng: {xung đột, C tạm định hoặc thiếu sót; không có ghi Không}
<!-- BATCH_OBSERVATIONS_END -->
```

Sau khi `commit` kiểm tra đạt, script sẽ tự sinh `chuong/chuong-{N}-tom-tat.md` còn thiếu (không ghi đè tóm tắt đã có) và lưu `_analysis_cache/lo-{batch_id}.md`.

## Nút tình tiết, điểm cốt truyện và kiểm tra trước khi nộp

- **Số lượng nút tình tiết**: chương 1.500–2.500 từ thường có 6–15 nút; giới hạn dưới `min_plot_points` (làm tròn số từ ÷ 300, trong khoảng 1–6), giới hạn trên `max(30, số từ ÷ 100)`, vượt ngưỡng bị từ chối; bổ sung tóm tắt từ kết quả cũ tối thiểu 1 nút.
- **Độ mịn và lối tả thực**: một sự kiện kịch tính trọn vẹn tính một nút, tả thực hành động và kết quả theo thứ tự văn bản hé lộ, không chèn bình phẩm hay từ khung (viết "nhân vật chính hạ đối thủ trong 3 chiêu", không viết "thể hiện thực lực"). Trích dẫn chỉ dùng ở bước ngoặt/câu thoại then chốt, tối đa 8 dòng mỗi chương.
- **Định dạng và danh mục giá trị** (mỗi mục chọn đúng 1 giá trị trong bảng): dòng P có 6 đoạn `Loại X | Tả thực | Liên quan... | Địa điểm... | Vật phẩm... | Thời gian...`, dòng sau `Nhãn chủ đề X | Tông giọng: Y`.
  - Loại: Bước ngoặt / Hé lộ thông tin / Xung đột / Giải quyết / Dọn đường / Hành động / Đối thoại / Biến đổi trạng thái
  - Nhãn chủ đề: Tình yêu / Tình thân / Tình bạn / Quyền lực / Tiền bạc / Trưởng thành / Báo thù / Trinh thám / Hài hước / Nhiệt huyết / Đời thường / Khác
  - Tông giọng: Căng thẳng / Nhẹ nhàng / Bi thương / Nhiệt huyết / Đã / Ngọt / Ấm áp / Kinh dị / Ngột ngạt / Khác (Đã = vả mặt hả dạ, Nhiệt huyết = cháy hết mình phấn đấu, Ngọt = yêu đương, Ấm áp = tình thân/bạn, Kinh dị = ma quái, Căng thẳng = treo chưa ngã ngũ, Ngột ngạt = bất lực bị nghiền ép)
- **Điểm cốt truyện**: tiếp nối mục tiêu sẵn có thì giữ ID lô trước, chưa thanh toán đánh dấu `open`; đoạn chuyển tiếp không làm đổi cục diện thì không gượng tạo điểm cốt truyện.
- **Đối chiếu trước khi nộp**: một chế độ đầu vào duy nhất và phạm vi khớp kế hoạch; mỗi chương đúng một cặp marker, nút tình tiết liên tục hợp lệ, không còn chỗ trống; khi có khối chương kiểm tra số dòng `P`, dòng `Nhãn chủ đề` phải bằng nhau, và 10 trường cấp chương phải bằng `10 × số chương lô này` (hoặc giao thẳng cho `commit` kiểm tra).

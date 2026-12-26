# Quy tắc và mẫu suy ngược dàn ý chi tiết (nhập truyện dài)

File này là nội dung chính của gói nhiệm vụ suy ngược dàn ý chi tiết theo lô, được `build_outline_brief.js` đưa nguyên văn vào gói nhiệm vụ, không nạp riêng lẻ.

## Nguyên tắc suy ngược

- Với mỗi chương trong lô này, suy ngược `dan-y/dan-y-chuong-XXX.md` từ ý chính tóm tắt của chương đó trong gói nhiệm vụ; nếu ý chính ghi "tóm tắt chưa viết" mà bắt buộc phải ghi nội dung thực tế thì xem lại đoạn tương ứng trong bản thảo chương đó để bổ sung bằng chứng, tuyệt đối không sửa bản thảo.
- Mục tiêu độ dài ghi theo độ dài lịch sử đã đo sẵn trong gói nhiệm vụ (độ dài thực tế dưới `visible_chars_v1`), không đặt lại mục tiêu sáng tác mới và không tự ước lượng.
- "Thuộc phân đoạn cốt truyện nào" lấy từ thẻ có phạm vi chương bao phủ chương này trong mục "Phân đoạn cốt truyện dàn ý tập" của gói: ghi tên phân đoạn và chương này làm gì trong đoạn đó, không ghi mã số; nếu không phán đoán được đang ở bước thứ mấy trong đoạn thì ghi `[Cần bổ sung]`.
- Móc câu, chia cảnh, quan hệ nhân vật và chênh lệch thông tin, tuyến phụ/tuyến tình cảm... nếu không thể xác định chắc chắn từ tóm tắt bản gốc thì thống nhất đánh dấu `[Cần bổ sung]`; chỉ suy ngược phần khung có bằng chứng, không bịa đặt quan hệ hay tuyến phụ để lấp trường. Các chương lịch sử đã viết xong không ghi "chương này không được nói lộ"; **`Cảm xúc mục tiêu` và `Mục tiêu chính / Lựa chọn then chốt` tuyệt đối không được để `[Cần bổ sung]` (nếu không chạy `check-outline-contract.js` sẽ báo lỗi chặn ngay cả khi không thêm `--strict`)**.

## Bảng ánh xạ trường

| Trường tóm tắt | Trường dàn ý chi tiết | Cách chuyển đổi |
|---|---|---|
| Sự kiện then chốt + Kết cục cục diện | Sự kiện cốt lõi | Gộp thành "ai thực hiện hành động gì -> cục diện biến đổi thế nào"; tóm tắt cũ không có `Kết cục cục diện` thì chỉ dùng `Sự kiện then chốt` |
| Độ dài chương | Mục tiêu độ dài | Ghi giá trị `actual` đã đo trong gói nhiệm vụ (không cần ghi phương thức đếm) |
| `Tông giọng:` + Biến đổi trạng thái | Cảm xúc mục tiêu | Kết hợp tông giọng từng nút tình tiết (căng thẳng/nhẹ nhàng/bi thương/nhiệt huyết/đã/ngọt/ấm áp/kinh dị/ngột ngạt/khác) với biến đổi trạng thái, khái quát thành "trạng thái trước -> trạng thái sau"; bắt buộc có nội dung thực chất |
| Sự kiện then chốt + Hành động nhân vật chính | Mục tiêu chính / Lựa chọn then chốt | Trong bản gốc nhân vật chính muốn gì ở chương này, đã đưa ra phán đoán hay lựa chọn gì; bắt buộc có nội dung thực chất |
| Phân đoạn cốt truyện trực thuộc | Thuộc phân đoạn nào | Lấy thẻ có phạm vi chương chứa chương này, ghi tên đoạn và vai trò của chương (đối chiếu mục "Đoạn này xếp nhịp thế nào" trong thẻ); không xác định được ghi `[Cần bổ sung]` |
| Móc câu cuối chương trước | Móc câu đầu chương | Điều còn chờ đợi ở cuối chương trước và được mở đầu chương này đón lấy; chương đầu lô dùng móc câu cuối chương trước do gói cung cấp, Chương 1 hoặc thiếu bằng chứng ghi `[Cần bổ sung]` |
| Nút tình tiết loại điểm đã | Điểm đã | Suy ra từ loại nút tình tiết; chương này không có nút điểm đã thì ghi "Không có điểm đã lộ rõ" |
| Khởi-thừa-chuyển-hợp + Nhân quả của nút tình tiết | Diễn biến chương (Mở đầu / Diễn biến / Bước ngoặt / Cao trào / Kết thúc) | Khái quát theo thứ tự nút tình tiết, dùng chuỗi nhân quả hiệu chỉnh mở đầu và bước ngoặt; thiếu bằng chứng ghi `[Cần bổ sung]` |
| Chuyển đổi địa điểm/nhân vật | Chia cảnh (tùy chọn) | Tóm tắt có ranh giới cảnh rõ thì liệt kê từng cảnh gồm địa điểm, người có mặt và thay đổi; không rõ ghi `[Cần bổ sung]` |
| Manh mối tuyến chính/phụ/quan hệ | Sắp xếp tình tiết (Đẩy tiến tuyến chính / Tuyến phụ và quan hệ) | Suy ngược từ chỉ mục phân đoạn cốt truyện và tóm tắt; không có bằng chứng ghi "Không" hoặc `[Cần bổ sung]`, cấm bịa thêm |
| Liên quan + Biến đổi trạng thái + Biến đổi thông tin | Quan hệ nhân vật và thứ tự xuất hiện | `Liên quan` đưa danh sách nhân vật ứng viên và vật phẩm then chốt; `Biến đổi trạng thái`/`Biến đổi thông tin` chỉ ghi thay đổi trước-sau và chênh lệch thông tin có bằng chứng, thiếu ghi `[Cần bổ sung]` |
| Toàn bộ nút tình tiết | Chi tiết tình tiết | Điền từng điểm theo "Tiêu đề | Loại | Tông giọng" trong gói nhiệm vụ (bảng # / Nút tình tiết / Tác dụng); giữ nguyên thứ tự gốc, không rõ ghi `[Cần bổ sung]` |
| Móc câu cuối chương + Kết cục cục diện | Thiết lập kết chương và móc câu | Thiết lập kết chương ghi hành động hoặc khung hình cụ thể cuối bản gốc; móc câu cuối chương ghi điều còn bỏ ngỏ, chỉ ghi `[Cần bổ sung]` khi tóm tắt không đề cập |

## Mẫu dàn ý chi tiết

Bản suy ngược: tên trường tương ứng 1-1 với mẫu dàn ý chi tiết dùng khi viết truyện dài (giải thích trường và trường nào bị script đọc theo tên lấy theo bản viết truyện dài làm chuẩn), chỉ đổi cách điền thành "suy ngược từ tóm tắt, thiếu bằng chứng ghi `[Cần bổ sung]`"; khi đổi tên trường phải đổi đồng bộ cả hai bên vì script kiểm tra dàn ý dùng chung.

```markdown
## Dàn ý chi tiết (Chương N)

### Chương N: {Tên chương}
- Sự kiện cốt lõi: {trích từ tóm tắt}
- Mục tiêu độ dài: {số từ thực đo của chương} từ
- Thuộc phân đoạn nào: {tên phân đoạn chứa chương này; vai trò chương trong đoạn, không rõ ghi [Cần bổ sung]}
- Cảm xúc mục tiêu: {trạng thái trước -> trạng thái sau, khái quát từ tông giọng và biến đổi trạng thái, không chỉ ghi một tính từ cảm xúc; bắt buộc có nội dung thực chất}
- Mục tiêu chính / Lựa chọn then chốt: {trong bản gốc nhân vật chính muốn gì ở chương này, đã phán đoán hay chọn gì; bắt buộc có nội dung thực chất}
- Móc câu đầu chương: {điều chờ đợi từ cuối chương trước mà đầu chương này đón lấy; Chương 1 hoặc thiếu bằng chứng ghi [Cần bổ sung]}
- Điểm đã: {suy từ nút tình tiết; không có nút điểm đã ghi "Không có điểm đã lộ rõ"}

#### Diễn biến chương
- Mở đầu: {khái quát từ nút tình tiết; chưa rõ ghi [Cần bổ sung]}
- Diễn biến: {khái quát từ nút tình tiết; chưa rõ ghi [Cần bổ sung]}
- Bước ngoặt: {khái quát từ nút tình tiết; chưa rõ ghi [Cần bổ sung]}
- Cao trào: {khái quát từ nút tình tiết; chưa rõ ghi [Cần bổ sung]}
- Kết thúc: {hành động/khung hình/lời thoại cuối cùng của bản gốc; chưa rõ ghi [Cần bổ sung]}

#### Chia cảnh
- Cảnh 1: {địa điểm, người có mặt, điều thay đổi; không rõ ranh giới cảnh ghi [Cần bổ sung]}
- Cảnh 2: {tương tự, thêm/bớt theo số cảnh thực tế}

#### Sắp xếp tình tiết
- Đẩy tiến tuyến chính: {suy ngược từ chỉ mục phân đoạn/tóm tắt}
- Tuyến phụ/quan hệ: {có bằng chứng mới ghi; không có ghi "Không" hoặc [Cần bổ sung]}

#### Quan hệ nhân vật và thứ tự xuất hiện
- Thứ tự xuất hiện: {thứ tự xuất hiện nhân vật/thế lực/vật phẩm then chốt trong tóm tắt}
- Quan hệ và chênh lệch thông tin: {ai biết gì, ai phán đoán sai điều gì, quan hệ thay đổi trước-sau thế nào; chưa rõ ghi [Cần bổ sung]}

#### Chi tiết tình tiết
| # | Nút tình tiết (ai làm gì) | Tác dụng |
|---|---|---|
| 1 | {} | {không rõ tác dụng ghi [Cần bổ sung]} |

#### Thiết lập kết chương và móc câu
- Thiết lập kết chương: {hành động hoặc khung hình cụ thể cuối bản gốc; lực đẩy cho chương sau; chưa rõ ghi [Cần bổ sung]}
- Móc câu cuối chương: {điều bỏ ngỏ cuối chương; tóm tắt không ghi thì điền [Cần bổ sung]}
```

Mỗi chương một file, tên file `dan-y/dan-y-chuong-XXX.md` (3 chữ số đệm số 0, trùng số với `chuong/chuong-XXX-*.md`).

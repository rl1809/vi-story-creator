# Nền tảng chưa có script thu thập: Tác giả cung cấp bảng xếp hạng

Zhihu YanYan, Fanqie truyện ngắn, Qimao truyện ngắn... hiện chưa có script thu thập, cần tác giả cung cấp bảng xếp hạng. Chỉ đọc file này khi tác giả chọn các nền tảng đó.

## Xin tác giả thông tin gì

"Vui lòng gửi ảnh chụp, văn bản hoặc liên kết bảng xếp hạng; cố gắng có đủ tên sách, tác giả, thể loại, số từ và độ nóng, đồng thời ghi rõ đó là lượt thích, lượt lưu hay lượt đang đọc. Nếu có phần giới thiệu thì gửi kèm luôn. Trong tay có yêu cầu tuyển bài hoặc đặt bài của biên tập viên cũng gửi cùng nhé."

- Liên kết -> mở được thì đọc; không mở được thì nhờ tác giả đổi sang ảnh chụp hoặc văn bản
- Chỉ có danh sách tên truyện -> vẫn phân tích trực tiếp được, nhưng độ tin cậy trong báo cáo phải hạ một bậc

## Chuẩn hóa thành file rồi mới tổng hợp

Sắp xếp bảng do tác giả đưa theo định dạng dưới đây, lưu vào thư mục đầu ra đợt này (tên file `{nen-tang}-{bang}-{YYYYMMDD}.md`), sau đó gộp tổng hợp cùng các bảng lấy bằng script:

```markdown
# Zhihu YanYan · Bảng hot

- Ngày chụp: {ngày của ảnh chụp hoặc trang, YYYY-MM-DD}
- Chất lượng dữ liệu: tác giả cung cấp

### #1 {Tên sách}
*{Tác giả} · {Thể loại} · {Trạng thái} · {Số từ} từ · {Số độ nóng}{đơn vị}*
**Nhãn:** {Nhãn 1}, {Nhãn 2}

> {Giới thiệu}
```

- Script tổng hợp nhận diện trường theo vị trí: ô thứ nhất là tác giả, ô thứ hai là thể loại. Ảnh chụp không có tác giả thì dùng `Khuyết danh` giữ chỗ, không được đổi thứ tự tác giả và thể loại; không được ghi "Chưa rõ" vì script sẽ bỏ qua giá trị rỗng khiến thể loại bị nhận nhầm thành tác giả.
- Độ nóng phải viết dạng "con số + đơn vị" (ví dụ `23000 lượt lưu`, `8000 lượt thích`) để script nhận diện được. Một file chỉ dùng đúng một đơn vị độ nóng; bảng khác đơn vị thì lưu tách file.
- Trạng thái, số từ, nhãn, giới thiệu thiếu mục nào thì bỏ thẳng, không tự bịa.

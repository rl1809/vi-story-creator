# Dianzhong truyện ngắn: Thu thập và phân tích

Đọc khi tác giả chọn Dianzhong. Khởi động Chrome bằng `$browser-cdp` trước, không cần đăng nhập.

## Trang và câu lệnh

| Trang | URL |
|---|---|
| Truyện ngắn kênh nam | `ishugui.com/browse` |
| Truyện ngắn kênh nữ | `ishugui.com/browse/on3` |

`node scripts/dz-browse-scraper.js --channel male|female|all --outdir {thu-muc-dau-ra}`, tên file `dianzhong-{nam/nu}-truyen-ngan-{YYYYMMDD}.md`.

## Trường dữ liệu

Tên sách, tác giả, nhãn, trạng thái, số từ, điểm đánh giá, chương mới nhất, trang tác phẩm và giới thiệu (khi kho lẫn truyện dài kỳ > 50k chữ Hán, script tự lọc và ghi chú ở đầu file). Khi tổng hợp nhãn được quy thành thể loại. Điểm đánh giá phản ánh độ khen ngợi chứ không phải mức độ quan tâm; chỉ so sánh nội bộ trong Dianzhong, không quy đổi sang lượt lưu hay lượt đang đọc.

## Khi thu thập gặp lỗi

- Báo `CDP không phản hồi`: khởi động Chrome bằng `$browser-cdp` rồi chạy lại.
- Báo trang không phải Dianzhong: trang bị chuyển hướng, mở tay URL ở bảng trên trong Chrome xác nhận thấy danh sách sách rồi chạy lại.
- Đầu file báo bất thường giải mã tên sách, hoặc bản tổng hợp mục "Tình trạng thu thập" nói đa phần chưa giải được tên sách: mở trang tương ứng xác nhận đã tải xong và cấu trúc bình thường rồi quét lại; vẫn không được thì ghi rõ trong báo cáo rằng đợt này không dùng được Dianzhong.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Phân bố nhãn | Các nhãn thể loại nào tập trung nhiều nhất |
| Điểm đánh giá | Các tác phẩm tạo khoảng cách đánh giá rõ trong cùng thể loại |
| Số từ | Trung vị và phân bố số từ, lấy mẫu đợt này làm chuẩn |

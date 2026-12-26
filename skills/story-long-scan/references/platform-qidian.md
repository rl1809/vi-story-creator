# Qidian (Khởi Điểm): Thu thập và phân tích

Bảng xếp hạng mặc định đọc bản di động, không cần Chrome; chỉ khi không đọc được mới mở bản máy tính bằng Chrome. Sách mới trong kho sách chỉ lấy được bằng Chrome, phải nói trước và khởi động bằng `$browser-cdp`. Script chỉ thu trang chính Qidian (chủ yếu kênh nam); nếu muốn xem kênh nữ Qidian thì báo rõ script không lấy được và nhờ tác giả dán bảng kênh nữ (xem mục "Tác giả cung cấp" trong SKILL).

## Lệnh mặc định

```bash
node scripts/qidian-rank-scraper.js --type newsign --outdir {outdir}    # Bảng sách mới tân binh ký hợp đồng
node scripts/qidian-rank-scraper.js --type yuepiao --outdir {outdir}    # Bảng nguyệt phiếu
node scripts/qidian-rank-scraper.js --type hotsales --outdir {outdir}   # Bảng bán chạy
```

Nếu tác giả muốn xem sách mới đang nổi lên, chạy thêm sách mới trong kho sách:

```bash
node scripts/qidian-rank-scraper.js --type library --pages 3 --outdir {outdir}   # mặc định 3 trang, tối đa 10
```

Sách mới trong kho là nhóm "Nam, đang ra, dưới 30 vạn chữ Hán, có cập nhật trong 3 ngày" xếp theo độ nổi tiếng; thứ hạng chính là hạng nổi tiếng và sẽ kéo thấp trung vị số từ. Nói với tác giả: "Sách mới Qidian dưới 30 vạn chữ Hán vẫn đang cập nhật 3 ngày gần đây, lấy 3 trang đầu theo độ nổi tiếng, cần mở trình duyệt."

## Bảng xếp hạng tùy chọn

Thay `--type` bằng giá trị trong bảng dưới; `all` thu toàn bộ bảng xếp hạng (không gồm kho sách mới). `--mode mobile|cdp` ép đọc bản di động hoặc bản máy tính.

| Bảng | `--type` | Xem gì |
|---|---|---|
| Bảng sách mới tân binh ký hợp đồng | `newsign` | Tác phẩm ký mới của tác giả mới, hướng gió mới |
| Bảng sách mới tác giả đã ký | `signnewbook` | Tác phẩm mới của tác giả đã ký |
| Bảng sách mới tác giả đại chúng | `pubnewbook` | Tác giả tiềm năng |
| Bảng sách mới tác giả mới | `newauthor` | Đường đua tân binh |
| Đề cử Tam Giang | `sanjiang` | Biên tập viên tuyển chọn, hướng nền tảng đẩy mạnh |
| Bảng nguyệt phiếu | `yuepiao` | Mức độ được công nhận trả phí |
| Bảng bán chạy | `hotsales` | Thành tích đặt mua |
| Bảng chỉ số đọc | `readindex` | Tổng hợp lượt đọc |
| Bảng lượt lưu | `collect` | Bản di động không có, lấy bảng bạn đọc thay thế |
| Bảng đề cử gốc | `recom` | Thành tích phiếu đề cử |

Hai bảng ký hợp đồng trên bản di động là cùng một trang, chỉ thu một trong hai (`newsign` hoặc `signnewbook`); nếu thu cả hai thì bản tổng hợp vẫn tính như một. Lấy mục "Bảng thực tế bản di động" đầu file làm chuẩn.

## Trường dữ liệu và quy chuẩn độ nóng

Thứ hạng, tên sách, tác giả, thể loại (loại chính · loại phụ), trạng thái, ký hợp đồng, chế độ thu phí, số từ, tổng đề cử, nhãn, giới thiệu, liên kết trang tác phẩm; mục thiếu ghi `[Cần bổ sung]`. Bản tổng hợp gom thể loại theo loại chính, đẩy loại phụ vào nhãn, đơn vị độ nóng là tổng đề cử. Tổng đề cử của sách mới trong kho tách riêng thành "Tổng đề cử sách mới", không trộn với sách cũ.

## Khi không thu thập được

- Bản di động đọc lỗi chuyển sang Chrome, nếu gặp mã xác minh: script dừng chờ bạn xác minh tay trên cửa sổ Chrome tối đa 120 giây. Nhắc tác giả sang Chrome hoàn tất xác minh.
- Mục "Chất lượng dữ liệu" đầu file báo vấn đề: xem "Tóm tắt vấn đề". Thiếu hàng loạt thể loại hoặc số từ thường do bản di động đổi giao diện; khởi động Chrome bằng `$browser-cdp` rồi thêm `--mode cdp` quét lại. Nếu chỉ thiếu tổng đề cử do bảng di động không có trường đó: vẫn dùng thể loại/số từ, độ nóng chỉ xem các bảng có số liệu; cần tổng đề cử thì quét lại bằng `--mode cdp`.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Bảng nguyệt phiếu / bán chạy | Thành tích bảng trả phí, không đồng nghĩa số liệu đặt mua hay theo dõi thực tế; nhóm đầu đa phần là sách cũ của đại thần ra nhiều năm |
| Bảng sách mới, kho sách mới | Tín hiệu sớm của tác giả mới và đề tài mới; đối chiếu tỷ trọng thể loại với bảng nguyệt phiếu và bán chạy |
| Đề cử Tam Giang | Hướng nền tảng đang bơm lực |

## Độc giả nền tảng này

Đặt mua trả phí, chủ yếu kênh nam; độc giả muốn thăng cấp, trưởng thành và theo dõi dài hạn. Điểm đã thiên về nghiền ép thực lực, thắng bằng mưu trí, hồi đáp cơ duyên; điểm cấm kỵ là ức chế kéo dài, nhân vật chính thụ động mãi không phản công.

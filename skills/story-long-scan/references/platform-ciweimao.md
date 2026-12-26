# Ciweimao: Thu thập và phân tích

Khởi động Chrome bằng `$browser-cdp` trước. Ciweimao là nền tảng nhỏ, mỗi bảng chỉ có top 10 cuốn; nếu cùng hướng chưa đủ 10 cuốn thì bản tổng hợp sẽ đánh dấu ít mẫu.

## Lệnh mặc định

```bash
node scripts/ciweimao-rank-scraper.js --type monthly --outdir {outdir}    # Bảng nguyệt phiếu
node scripts/ciweimao-rank-scraper.js --type subscribe --outdir {outdir}  # Bảng đặt mua
```

Nếu tác giả muốn xem sách mới đang nổi lên, thêm bảng sách mới: `--type newbook`.

## Tham số tùy chọn

`--type`: `click` bảng nhấp / `favor` bảng lưu / `recommend` bảng đề cử / `subscribe` bảng đặt mua / `monthly` bảng nguyệt phiếu / `tsukkomi` bảng cà khịa / `newbook` bảng sách mới / `blade` bảng dao lam / `update` bảng cập nhật / `all` tất cả (mặc định nếu không ghi).

## Trường dữ liệu và quy chuẩn độ nóng

Thứ hạng, tên sách, tác giả (trên trang thường chỉ hiện ở top 1), thể loại (thường hiện ở các vị trí sau top 1), giá trị bảng, liên kết trang tác phẩm; nếu trang đổi giao diện thì lấy mục "Chất lượng dữ liệu" đầu file làm chuẩn. Mỗi bảng có đơn vị giá trị khác nhau (lượt nhấp, lượt lưu, nguyệt phiếu...), khi gộp đa bảng bản tổng hợp lấy giá trị lớn nhất của cùng một cuốn nên không dùng để so độ nóng trực tiếp; muốn so độ nóng phải tra lại từng bảng lẻ. Khi thông tin tác giả không đồng bộ, cùng một cuốn có thể chưa được gộp xuyên bảng nên phải kiểm lại số lượng mẫu.

## Khi không thu thập được

Terminal báo chưa phân giải được bảng hoặc mục "Chất lượng dữ liệu" đầu file đánh dấu vấn đề: mở `https://www.ciweimao.com/rank-index` trong Chrome, xác nhận trang bình thường không bị chuyển về trang đăng nhập hay xác minh, sau đó quét lại.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Bảng nguyệt phiếu, bảng đặt mua | Mức độ được công nhận trả phí |
| Bảng sách mới | Trend mới và thiết lập mới nhóm anime/2D |
| Bảng cà khịa, bảng dao lam | Cường độ tương tác; nhận định tranh cãi bắt buộc có bằng chứng nội dung |

## Độc giả nền tảng này

Đối tượng thích anime/2D, light novel, đồng nhân game/anime và kỳ ảo kiểu Lovecraft. Đề cao sức hút nhân vật, cảm giác bình luận bay cà khịa và tương phản thiết lập (thế giới quan nghiêm túc đi cùng thiết lập nhân vật sống động cũng rất ăn khách); điểm cấm kỵ là rao giảng khô khan tách rời sức hút nhân vật, cố tình "cho ăn dao" gượng ép hoặc phá hỏng hình tượng nhân vật gốc (OOC) nặng ở truyện đồng nhân.

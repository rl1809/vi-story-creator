# Qimao (Thất Miêu): Thu thập và phân tích

Bảng xếp hạng khởi động Chrome bằng `$browser-cdp` trước; sách mới trong kho sách gửi request trực tiếp không cần Chrome.

## Lệnh mặc định

`--channel` lấy theo kênh Phase 1: `male` = kênh nam, `female` = kênh nữ, `all` = lấy cả hai.

```bash
node scripts/qimao-rank-scraper.js --channel all --type hot --period day --outdir {outdir}   # Bảng đại nhiệt ngày nam & nữ
```

Nếu tác giả muốn xem sách mới đang nổi lên, chạy thêm bảng sách mới và sách mới trong kho:

```bash
node scripts/qimao-rank-scraper.js --channel all --type new --outdir {outdir}    # Bảng sách mới nam & nữ
node scripts/qimao-rank-scraper.js --source library --pages 3 --outdir {outdir}  # Sách mới trong kho, 3 trang đầu (tối đa 10)
```

Sách mới trong kho là toàn bộ kênh "dưới 30 vạn chữ Hán, cập nhật trong 3 ngày, đang ra" xếp theo lượt nhấp, mỗi trang 15 cuốn; script chỉ loại kênh xuất bản theo ID kênh nền tảng. Các mục còn lại giữ nguyên để phiên chính đọc giới thiệu đánh giá có làm mẫu truyện mạng được không; thứ hạng chính là hạng lượt nhấp, không có số độ nóng và sẽ kéo thấp trung vị số từ nên chỉ xem thể loại, số từ và nhãn. Nói với tác giả: "Sách mới Qimao dưới 30 vạn chữ Hán còn cập nhật trong 3 ngày qua, lấy 3 trang đầu theo lượt nhấp, đã loại kênh xuất bản."

## Tham số tùy chọn

- `--type`: `hot` đại nhiệt / `new` sách mới / `finish` hoàn thành / `collect` lượt lưu / `update` cập nhật / `all` tất cả.
- Bảng đại nhiệt dùng `--period day|month|all` chọn bảng ngày, tháng hoặc cả hai (mặc định bảng ngày); các bảng khác không chia chu kỳ.

## Trường dữ liệu và quy chuẩn độ nóng

Thứ hạng, tên sách, tác giả, thể loại, nhãn phân loại (khi tổng hợp đẩy vào nhãn), trạng thái, số từ, độ nóng (chỉ số cốt lõi, đơn vị độ nóng khi tổng hợp; sách mới trong kho không có), cập nhật mới nhất, liên kết tác phẩm, giới thiệu. Kho sách lấy loại chính từ trang phân loại, không bổ sung được thì dùng loại phụ; nếu bản tổng hợp hiện tên thể loại quá nhỏ thì kiểm lại nguồn trước.

## Khi không thu thập được

- Terminal báo bảng thực tế trên trang khác với yêu cầu nên đã bỏ qua: trang chưa chuyển đúng kênh hoặc bảng mong muốn. Bấm tay chọn lại bảng Nam/Nữ và tab tương ứng trên Chrome rồi quét lại riêng bảng đó.
- Mục "Chất lượng dữ liệu" đầu file báo vấn đề: xem "Tóm tắt vấn đề"; nếu thiếu nhiều độ nóng hoặc liên kết thì kết luận chỉ dùng các cuốn có độ nóng.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Bảng đại nhiệt | Thứ hạng độ nóng, mức độ tập trung lưu lượng |
| Bảng sách mới, sách mới trong kho | Ứng viên đón đầu xu hướng, đối chiếu với bảng đại nhiệt và kỳ trước so sánh được |
| Bảng hoàn thành | Tác phẩm có giá trị đuôi dài |
| Độ nóng | Chỉ số công khai của nền tảng, chỉ so trong cùng chu kỳ, không quy đổi thành số lượng độc giả |

## Độc giả nền tảng này

Đọc miễn phí, tệp độc giả rộng, cần nhịp nhanh, cốt truyện mạnh, không lê thê; điểm cấm kỵ là giọng văn nghệ thuật cầu kỳ, nhịp chậm, thiếu cảm giác đã. Kênh nam thiên về nghịch tập, vả mặt; kênh nữ thiên về cảm xúc mạnh, ngọt ngược đẩy kéo. Sở thích nhận bài của biên tập viên (dữ liệu cũ, lấy bảng xếp hạng đợt này làm chuẩn): truy thê hỏa táng trường, niên đại ngọt sủng, tu la trường nhiều nam chính.

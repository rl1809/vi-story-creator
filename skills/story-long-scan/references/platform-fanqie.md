# Fanqie: Thu thập và phân tích

Khởi động Chrome bằng `$browser-cdp` trước.

## Lệnh mặc định

`--channel` lấy theo kênh ở Phase 1: `1` = kênh nam, `0` = kênh nữ, `all` = lấy cả hai.

```bash
node scripts/fanqie-rank-scraper.js --channel all --type 2 --outdir {outdir}   # Bảng đọc nhiều nam & nữ
```

Nếu tác giả muốn xem sách mới đang nổi lên, chạy thêm bảng sách mới và mục "Hot nhất" trong kho sách:

```bash
node scripts/fanqie-rank-scraper.js --channel all --type 1 --outdir {outdir}             # Bảng sách mới nam & nữ
node scripts/fanqie-rank-scraper.js --source library --channel all --outdir {outdir}     # Kho sách: đang ra, dưới 300k chữ Hán, mỗi kênh 3 trang đầu
```

## Tham số tùy chọn

- Bảng xếp hạng: `--type 2` bảng đọc nhiều, `--type 1` bảng sách mới, `--type all` lấy cả hai. Script thu theo từng thể loại, mỗi loại lấy top 20 (`--top N` đổi được), mỗi kênh xuất một file `fanqie-{kenh}-{bang}-{ngay}.md`.
- Kho sách "Hot nhất": mỗi trang 18 cuốn, xếp theo độ nóng. `--channel mix` không chia nam/nữ, `--pages N` đổi số trang, `--stat 1|0|any` (đang ra / đã hoàn thành / không giới hạn), `--count 0-4|any` (dưới 30 vạn, 30–50 vạn, 50–100 vạn, 100–200 vạn, trên 200 vạn chữ Hán / không giới hạn) đổi bộ lọc. Chỉ bộ lọc mặc định (đang ra, dưới 30 vạn) mới gắn nhãn "Sách mới" trong tên danh sách và tính vào mẫu sách mới.

## Trường dữ liệu và quy chuẩn độ nóng

Thứ hạng, tên sách, tác giả, thể loại, trạng thái, lượt đang đọc (chỉ số cốt lõi, đơn vị độ nóng khi tổng hợp), số từ, nhãn (cụm `[điền văn + nhịp chậm + tây huyễn]` đầu phần giới thiệu — tín hiệu thật của phân nhánh thể loại), cập nhật mới nhất, liên kết tác phẩm, giới thiệu. Trang web không hiện điểm đánh giá App; khi chọn sách đối chiếu để phân tích nên kiểm điểm trên App trước (những bộ đánh giá tốt thường ≥ 8,8) để tránh lấy nhầm sách chạy quảng cáo đẩy bảng điểm thấp làm mẫu viết.

**Lấy mẫu đều theo từng thể loại**: bảng xếp hạng lấy đúng 20 cuốn mỗi thể loại, nên số cuốn và tỷ trọng chịu ảnh hưởng từ trần lấy mẫu, không phản ánh quy mô thật của thể loại; bản tổng hợp sẽ ghi chú. Độ nóng/lạnh của thể loại nhìn trung vị độ nóng và ngưỡng cao toàn nền tảng (top 25%); hướng gió mới nhìn bảng sách mới và sách mới trong kho.

## Khi không thu thập được

Mục "Chất lượng dữ liệu" đầu file báo bất thường giải mã tiêu đề: đa phần do bị chặn bởi trang đăng nhập/xác minh hoặc trang đổi giao diện. Mở tay bất kỳ liên kết `https://fanqienovel.com/page/{bookId}` nào trong Chrome đã đăng nhập để xác nhận trang bình thường; báo `CDP không phản hồi` thì khởi động lại Chrome theo `browser-cdp`. Bình thường rồi quét lại.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Bảng đọc nhiều vs mẫu sách mới | Bảng đọc nhiều xem quy mô độc giả tồn kho (lượt đang đọc); bảng sách mới và kho sách xem mẫu đề tài mới, phải so trước-sau cùng đơn vị mới tính là đang lên |
| Chênh lệch lượt đang đọc và nhãn hot | Khoảng cách lưu lượng giữa nhóm đầu và nhóm giữa cùng thể loại; tổ hợp nhãn tiết lộ điểm bán ngách |

## Độc giả nền tảng này

Đọc miễn phí, tệp độc giả rộng. Cần nhịp nhanh, cảm giác đã mạnh, mục tiêu và nhân quả rõ ràng; điểm đã thiên về vả mặt, giả ngầu và nhận cơ duyên; điểm cấm kỵ là mục tiêu mãi không rõ, ngược nhân vật chính kéo dài và giải thích lấn át cốt truyện. Nhiều đề tài não động và cảm xúc mạnh nhưng cũng đồng chất hóa nặng, khi chọn đề tài phải ghi rõ điểm khác biệt hóa.

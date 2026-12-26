# JJWXC (Tấn Giang): Thu thập và phân tích

Khởi động Chrome bằng `$browser-cdp` trước. Script chỉ thu bảng toàn trang; bảng chia theo nhóm kênh (ngôn tình, đam mỹ/thuần ái, đồng nhân...), khi tổng hợp mỗi kênh xem như một thể loại.

## Lệnh mặc định

```bash
node scripts/jjwxc-rank-scraper.js --type 12 --outdir {outdir}   # Kim bảng doanh thu
node scripts/jjwxc-rank-scraper.js --type 7 --outdir {outdir}    # Bảng tháng
```

Nếu tác giả muốn xem sách mới đang nổi lên, thêm Kim bảng tân binh: `--type 15`.

## Tham số tùy chọn

- `--type`: Kim bảng doanh thu `12` / Bảng tháng `7` / Bảng quý `8` / Kim bảng hoàn thành `14` / Kim bảng tân binh `15` / Kim bảng nghìn chữ `17` / tất cả `all`.
- Giữ toàn bộ danh sách, bổ sung chi tiết cho top 10 mỗi kênh, tổng tối đa 100 cuốn: `--top N` đổi số cuốn bổ sung chi tiết mỗi kênh, `--detail-limit N` đổi tổng trần.
- `--list-only` chỉ thu danh sách tên sách, nhanh nhưng thiếu lượt lưu và chỉ số cốt lõi nên không phân tích định lượng được.

## Trường dữ liệu và quy chuẩn độ nóng

Kênh, thứ hạng, tên sách, tác giả, lượt lưu (chỉ số cốt lõi, đơn vị độ nóng khi tổng hợp), dịch dinh dưỡng, điểm tích lũy, số từ, trạng thái, liên kết tác phẩm. Số cuốn tính toàn danh sách, độ nóng chỉ tính các cuốn đã lấy chi tiết; mức bao phủ xem mục "Thu thập chi tiết" ở đầu file.

## Khi không thu thập được

- Bản tổng hợp báo đa số chi tiết không lấy được, có thể chưa đăng nhập: đăng nhập JJWXC trong Chrome rồi quét lại.
- Báo một phần chi tiết không lấy được: kết luận chỉ dùng các cuốn có số lượt lưu và ghi rõ trong báo cáo đã bao phủ bao nhiêu cuốn.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Kim bảng doanh thu, bảng tháng | Cơ cấu tác phẩm lên bảng, không quy đổi thứ hạng thành doanh thu thật |
| Bảng quý / Kim bảng tân binh | Xu hướng trung hạn và tín hiệu leo bảng sách mới (Tân tấn -> Phân kênh / Kẹp bảng -> Kim bảng) |
| Lượt lưu, dịch dinh dưỡng, lượt theo dõi tác giả | Lượt lưu xem độ hút của thể loại; tỷ lệ chuyển đổi dịch dinh dưỡng và theo dõi tác giả xem độ gắn bó nhân vật và ham muốn hối chương |

## Độc giả, phân khu và quy tắc giới thiệu trên nền tảng này

- **5 phân khu cốt lõi**: **Cổ ngôn** (quyền mưu thế gia / nữ đế / cưới trước yêu sau trọng lễ pháp và người bề trên cúi đầu), **Hiện ngôn** (nghề nghiệp trí tuệ cao / thầm thích vườn trường / gương vỡ lại lành / độ cuốn tự nhiên không dầu mỡ), **Thuần ái / Đam mỹ** (song cường thù địch / xuyên sách cứu rỗi / lệch pha thầm thích), **Không CP** (nghe tiếng thú phá án / xây dựng cơ sở / trưởng thành quần tượng, trọng điểm sáng nhân vật chính), **Đồng nhân** (giữ chuẩn thiết lập nhân vật gốc và viết lại điều day dứt).
- **Sở thích cốt lõi và vùng cấm**: sức hút nhân vật và logic tình cảm ưu tiên hơn vả mặt dày đặc, nữ chính có tính chủ thể cao, phản đối tranh đấu nữ giới cấp thấp; điểm cấm kỵ là nam chính gia trưởng áp đặt, ngoại tình thật / bạo lực rồi gượng tẩy trắng, đường công nghiệp và nội dung khác xa giới thiệu.
- **Công thức 3 dòng đầu giới thiệu**: (1) Một câu điểm cốt lõi dễ nhận diện và độ căng CP; (2) Nhãn tương phản nam-nữ chính hoặc 2–3 câu thoại cảnh đinh; (3) Cảnh báo rõ (song khiết 1v1 / nam phụ thượng vị / không CP / tỷ lệ ngọt-ngược / lưu ý thận trọng).

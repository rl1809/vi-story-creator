# Hợp đồng Profile tài liệu tham chiếu cho Agent

> Tệp này là danh sách tài liệu duy nhất của `story-architect`, mẫu agent không liệt kê lặp lại. Với vấn đề gói nhiệm vụ chưa bao phủ, sau khi chọn `long` hoặc `short` thì chỉ nạp `Common + profile hiện tại`; không tự đọc thêm tệp ngoài bảng, gói thể loại mỗi truyện chỉ đọc đúng 1 gói do phiên chính chọn. Các agent khác đọc theo mẫu riêng của mình, tuân theo quy tắc chọn long / short và phần ghi đè chất lượng tại đây.

## Quy tắc chọn

1. Khi tham số ghi rõ "truyện dài / dài kỳ / dàn ý chương / cập nhật hằng ngày" thì chọn `long`.
2. Khi ghi rõ "truyện ngắn / đơn thiên / dàn ý phần / truyện ngắn trả phí / truyện ngắn mini" thì chọn `short`.
3. Khi tham số chưa ghi rõ, phán định theo sản phẩm dự án: `dan-y/dan-y-chuong-XXX.md`, `theo-doi/` thuộc `long`; `dan-y-phan.md`, tệp đơn `ban-thao.md` thuộc `short`.
4. Với dự án mới tạo chưa có sản phẩm thì phán định theo bên gọi: nhiệm vụ định vị thể loại, thiết lập cốt lõi, dàn ý của `story-long-write` là `long`; nhiệm vụ ý tưởng của `story-short-write` là `short`.
5. Nếu vẫn không phán định được thì trả về `Reference Profile: unresolved`, không được nạp đồng thời cả hai bộ tài liệu để chữa cháy.
6. Đầu kết quả gắn nhãn `Reference Profile: long|short`; nhiệm vụ duyệt bản thảo chọn theo tác phẩm được duyệt.

## Common

| Tệp | Điều kiện đọc |
|---|---|
| [agent-quality.md](agent-quality.md) | Duyệt, chấm điểm hoặc kiểm tra trước bàn giao; chỉ cung cấp lõi chất lượng xuyên thể loại, bắt buộc nạp kèm phần ghi đè chất lượng của profile hiện tại |

## Long profile

| Tệp | Điều kiện đọc |
|---|---|
| [long-architect-rules.md](long-architect-rules.md) | Lập dự án truyện dài, đăng ký đối chiếu, phân đoạn cốt truyện trong dàn ý tập, bản thiết kế chi tiết chương, quy tắc đường cong cảm xúc tập và mục lục 38 gói thể loại truyện dài |
| [genre-readers.md](genre-readers.md) | Truyện dài xác định độc giả mục tiêu, nền tảng, ranh giới phân khúc và tên truyện tạm thời |
| [flow-opening-plan.md](flow-opening-plan.md) | Lập dự án truyện dài, chốt thiết lập, quan hệ nhân vật và ra dàn ý tập (nếu gói nhiệm vụ đã cắt lát sẵn thì ưu tiên lấy gói nhiệm vụ làm chuẩn) |
| [flow-outline.md](flow-outline.md) | Lập hoặc duyệt dàn ý chi tiết chương truyện dài, ba chương vàng mở đầu, nhịp móc câu và hồi hộp đảo ngược |
| [flow-drafting.md](flow-drafting.md) | Đối chiếu bút pháp bản thảo truyện dài, cảm giác đọc màn hình dọc, hội thoại và tầng phản ứng điểm đã |
| [benchmark-recall.md](benchmark-recall.md) | Đọc khi có đối chiếu bên ngoài hoặc gói nhiệm vụ chỉ định truy xuất; không có đối chiếu thì không đọc |
| [long-quality.md](long-quality.md) | Duyệt ba chương vàng mở đầu, nhịp dài kỳ, kỳ vọng độc giả và dự trữ quân bài về sau |

Long profile cấm đọc tệp `short-*`, không được áp lối viết truyện ngắn như số phần cố định, điểm thu phí theo phần trăm toàn bài hay thanh toán một lần trong khoảng 10 nghìn từ.

## Short profile

| Tệp | Điều kiện đọc |
|---|---|
| [short-quality.md](short-quality.md) | Thiết kế hoặc duyệt lời dẫn đi thẳng vào vấn đề, điểm khóa thu phí, nhịp phản công/đảo ngược liên hoàn và kết toán rõ ràng ở cuối truyện ngắn |
| [short-deslop.md](short-deslop.md) | Bảo vệ điểm bán và ghi đè quy tắc mặc định truyện dài khi viết, khử mùi AI hoặc duyệt truyện ngắn |

Short profile cấm đọc `long-*`, `flow-*`, `genre-readers.md`, `benchmark-recall.md` hoặc `genre-styles/*` (gói thể loại truyện dài); không được lấy các chỉ số cấp tập, cập nhật hằng ngày hay kéo dài hơn chục chương làm rào chắn cứng.

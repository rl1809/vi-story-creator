# Stage 5: Báo cáo chính, khái quát đầy đủ và điền ngược đề tài

Giai đoạn Stage 5 đọc file này cùng [synthesis-inputs.md](synthesis-inputs.md). Mẫu và cách viết `bao-cao-phan-tich.md` xem mục `bao-cao-phan-tich.md` trong [author-facing.md](author-facing.md).

## Sao lưu và đánh dấu

Trước khi sinh `bao-cao-phan-tich.md` mới, chạy:

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" mark-stage --root "{thu-muc-phan-tich}" --stage stage5 --prepare
```

Nếu có báo cáo cũ, lệnh sẽ sao lưu nguyên vẹn vào `_analysis_cache/legacy/bao-cao-phan-tich.md` (không ghi đè bản sao lưu đầu tiên; nếu nội dung thay đổi sẽ lưu thêm bản lịch sử kèm hash), không được ghi đè các sản phẩm cũ khác và tóm tắt sẵn có. Sau khi lưu báo cáo mới và khái quát đầy đủ mới chạy `mark-stage` không kèm `--prepare` để đánh dấu hoàn tất.

## Khái quát đầy đủ

Dựa trên `cot-truyen/tuyen-truyen.md` (kèm khung câu chuyện) và các phân đoạn cốt truyện đã lưu, viết bản khái quát toàn truyện 400–800 từ bao phủ các giai đoạn đẩy tiến tuyến chính, vai trò nhân vật cốt lõi, bước ngoặt then chốt và nhân quả; thay mục "Khái quát bản đầu" trong `khai-quat.md` thành "Khái quát toàn truyện", giữ nguyên thông tin cơ bản và bảng tập/đoạn.

## Báo cáo

Viết kết luận dễ hiểu trực tiếp theo mục `bao-cao-phan-tich.md` của `author-facing.md`: chỉ tổng hợp kết quả tầng dưới đã lưu, không đọc lại toàn văn để viết báo cáo, không chép lại tóm tắt từng chương; mỗi kết luận nói rõ điểm hay và cách dùng, rồi trỏ về file và chương tương ứng. `source_locator`, mức bằng chứng và toàn bộ mã `RH/TR/EM` để lại trong các file tầng dưới; trong báo cáo, mã số chỉ xuất hiện kèm tên dễ hiểu.

Khi chưa sinh văn phong, mục "Văn phong trong một câu" ghi rõ chờ bổ sung; sau khi lưu báo cáo và đánh dấu `stage5`, Stage 6 sẽ điền đủ theo mục "Điền ngược báo cáo" trong [style-profile-generator.md](style-profile-generator.md).

## Điền ngược chọn đề tài

Bước quét bảng truyện dài sẽ đánh dấu mục "Lý do có thể nổ" trong `quyet-dinh-de-tai.md` là `Chờ phân tích xác minh`. Sau khi lưu báo cáo, lần lượt tìm file mới nhất trong thư mục gốc workspace chứa `kho-phan-tich/`, `quet-bang/quyet-dinh-de-tai.md` và `quet-bang/*/quyet-dinh-de-tai.md`; không có thì bỏ qua, không ảnh hưởng việc phân tích.

1. Không có mục "Đề tài đề xuất" (mới chỉ quét bảng) thì bỏ qua; có đề tài đề xuất nhưng thiếu các trường bắt buộc như "Lý do có thể nổ" thì bỏ qua điền ngược (không ảnh hưởng hoàn tất phân tích), báo tác giả theo mục "Quyết định đề tài thiếu cột" trong `author-facing.md`.
2. Chỉ xét các đề tài có mục "Lý do có thể nổ" vẫn ghi `Chờ phân tích xác minh`. Phiên chính kết hợp "Tổ hợp thể loại", đối chiếu từng mục mâu thuẫn chính dự định viết, kỳ vọng độc giả và màn hồi đáp cao trào với tuyến truyện và kết cục cuốn sách này; xác nhận có cơ chế so sánh được mới làm tiếp. Nhãn bảng xếp hạng, thể loại cùng tên hay yếu tố tình cờ xuất hiện trong truyện chỉ dùng để tìm ứng viên; không có cơ chế tương đồng hoặc thiếu tư liệu thì bỏ qua.
3. Khi phân tích ủng hộ giả thuyết đó, đổi nhãn thành `Đã xác minh qua phân tích` và bổ sung cùng dòng: `Căn cứ: "{ten-sach}" báo cáo phân tích · Phát hiện cốt lõi mục {N} (Chương {x}–{y})`; không khớp thì đổi thành `Phân tích chưa chứng thực` và ghi rõ điểm không khớp theo cùng định dạng. Chỉ sửa đúng dòng này, không đụng các cột khác.
4. Khi báo cáo với tác giả, nói một câu gọn về đề tài nào đã được điền ngược và kết luận ra sao.

---
platform: Fanqie (Cà Chua)
verified_on: "2026-10-29"
truyen_ngan: {"synopsis": false, "basics": ["Tác giả/Bút danh", "Có sử dụng AI hay không", "Tỷ lệ đọc thử", "Thỏa thuận xuất bản"], "choices": {"Có sử dụng AI hay không": ["Có", "Không"]}, "max_length": {}, "title": {"max": 25, "half_width": 0.5, "warn_chars": "《》", "warn_emoji": true}, "tag_sections": {"Phân loại tác phẩm": {"files": {"*": "fanqie-short.md"}, "total": 8}}}
---

# Phân loại và thiết lập xuất bản truyện ngắn

Đối chiếu trang quản lý truyện ngắn trên Web ngày 2026-10-28. Chỉ dùng cho truyện ngắn, không dùng các trường thẻ / ký hợp đồng / độc giả / nhân vật chính của truyện dài. (Các nhãn dưới đây là bản dịch tiếng Việt tự nhiên của danh mục thẻ truyện ngắn Fanqie; khi điền trực tiếp vào hậu đài tiếng Trung hãy đối chiếu từ tương ứng.)

Phân loại gồm 5 nhóm tổng cộng 102 mục: Phân loại chính bắt buộc chọn, **cả 5 nhóm cộng lại tối đa 8 thẻ** (không phải mỗi nhóm 8 thẻ). Mỗi nhóm chỉ dùng giá trị đề xuất thuộc nhóm đó.

## Phân loại chính

Quy tắc: bắt buộc chọn, tính vào tổng 8 thẻ; có được chọn nhiều hơn một hay không chưa xác minh.

Giá trị đề xuất: Hôn nhân gia đình, Đời sống nữ sinh, Đời sống nam sinh, Hiện ngôn ngọt sủng, Hôn nhân ngược tâm, Thanh xuân ngược luyến, Tình cảm nam sinh, Trưởng thành nữ tính, Trinh thám kinh dị, Huyền huyễn tiên hiệp, Cung đấu trạch đấu, Đồng nhân nam, Đồng nhân nữ, Niên đại, Đam mỹ thuần ái, Khác, Cổ ngôn ngọt sủng, Cổ phong thế tình, Đô thị đời thường, Não động nam, Não động nữ, Dân Quốc hoài niệm, Cổ ngôn ngược luyến, Lịch sử cổ đại.

## Tình tiết

Quy tắc: tính vào tổng 8 thẻ.

Giá trị đề xuất: Truy thê hỏa táng trường, Truy phu hỏa táng trường, Thiên kim thật giả, Cưới trước yêu sau, Vả mặt nghịch tập, Gương vỡ lại lành, Hệ thống, Bàn tay vàng, Đại nữ chủ, Phụ nữ giúp đỡ lẫn nhau, Xuyên không, Trọng sinh, Yêu thầm, Hôn nhân tình cảm, Quyền mưu, Giá không, Nuôi con, Đoàn sủng, Vô hạn lưu, Sinh tồn tận thế, Game anime, Quy tắc quái đàm, Chuyện lạ dân gian, Phim ảnh, Khoa huyễn, Suy luận, Livestream, Thăng cấp lưu, Shipper đồ ăn, Giám bảo, Xã hội đen, Đô thị giang hồ, Đô thị dị năng, Quan trường.

## Nhân vật

Quy tắc: tính vào tổng 8 thẻ.

Giá trị đề xuất: Bạch nguyệt quang, Bá đạo tổng tài, Mẹ chồng nàng dâu, Thanh mai trúc mã, Chị em, Gã phượng hoàng nam, Hoa khôi nam thần trường học, Nữ phụ, Bác sĩ, Thế thân, Bệnh kiều, Chàng rể ở rể, Đầu gấu học đường, Ảnh đế ảnh hậu, Bé cưng, Chàng trai cục súc, Vạn nhân mê, Nữ tổng tài, Ông bố bỉm sữa, Thần y, Lính đặc chủng, Tỷ phú đứng đầu, Ma pháp, Ma cà rồng, Băng đảng Âu Mỹ, Người sói.

## Cảm xúc

Quy tắc: tính vào tổng 8 thẻ.

Giá trị đề xuất: Trước ngược sau ngọt, Ngọt sủng, Ngược văn, Sảng văn, Cứu rỗi, Kinh dị, Truyền cảm hứng, Hài hước lầy lội.

## Bối cảnh

Quy tắc: tính vào tổng 8 thẻ.

Giá trị đề xuất: Gia đình, Công sở, Sân trường, Giới giải trí, Hiện đại, Cổ đại, Hào môn thế gia, Ma pháp phương Tây, Cổ điển phương Tây, Hiện đại phương Tây.

## Tên sách

Giới hạn tối đa xem khóa frontmatter `truyen_ngan.title` (25 ký tự trên biểu mẫu gốc, ký tự nửa chiều rộng tính 0,5; trung vị bảng xếp hạng khoảng 15 chữ, 90% nằm trong 20 chữ, thường dùng dấu câu tách vế), không dấu cách. Nếu chứa dấu `《》` hoặc emoji thì hậu đài cảnh báo không thể ký hợp đồng (đọc từ mã giao diện ngày 2026-10-29, chưa thử nghiệm thực tế).

## Thiết lập xuất bản

Ngoài phân loại còn có ảnh bìa, có sử dụng AI hay không (Có/Không), tỷ lệ đọc thử và thỏa thuận xuất bản. Ba mục sau chỉ ghi quyết định của chính tác giả, không tự khai báo AI thay, không tự tích đồng ý thỏa thuận thay, không lấy tỷ lệ đọc thử mặc định làm bản chốt. Việc chặn bỏ trống và giới hạn số từ tối thiểu/tối đa của bản thảo chưa được xác minh.

## Khi lưu file

Các trường cơ bản và phân loại liệt kê đúng theo khóa frontmatter `truyen_ngan`, không viết trường của truyện dài. Thứ tự lưu: 4 dòng meta `> Trường: giá trị` (Phiên bản định dạng / Nền tảng mục tiêu / Loại tác phẩm: Truyện ngắn / Xác minh) → `# Tên sách:` + các trường cơ bản → `## Ảnh bìa` → `## Phân loại tác phẩm` (theo thứ tự 5 nhóm, nhóm không có thẻ hợp thì ghi `(không điền)`) → `## Chờ tác giả xác nhận` / `## Chờ nền tảng xác minh` / `## Ghi chú nguồn`; chưa chọn phân loại chính vẫn được lưu trước và đánh dấu chờ xác nhận.

Truyện ngắn không cần giới thiệu, không xuất mục "Giới thiệu tác phẩm", không liệt kê vào mục thiếu hay điều kiện tiên quyết của ảnh bìa. Khi đã có bản thảo và điểm chốt trả phí, đưa tỷ lệ vị trí điểm chốt trả phí thực đo từ script bàn giao vào mục tỷ lệ đọc thử trong "Chờ tác giả xác nhận" để tham khảo; nếu đăng chéo từ Zhihu YanYan / Heiyan / Qimao / Dianzhong sang Fanqie thì phải chọn lại phân loại và lưu ý khác biệt về dấu ngoặc kép cùng vị trí cắt đọc thử.

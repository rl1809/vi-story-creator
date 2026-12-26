---
platform: Fanqie (Cà Chua)
verified_on: "2026-10-29"
timezone: Asia/Shanghai
truyen_dai: {"basics": ["Tác giả/Bút danh", "Chế độ ký hợp đồng", "Độc giả mục tiêu", "Nhân vật chính 1", "Nhân vật chính 2"], "choices": {"Chế độ ký hợp đồng": ["Đăng kỳ liên tục", "Hoàn bản"], "Độc giả mục tiêu": ["Kênh nam", "Kênh nữ"]}, "min_length": {"Giới thiệu tác phẩm": 50}, "max_length": {"Nhân vật chính 1": 5, "Nhân vật chính 2": 5, "Giới thiệu tác phẩm": 500}, "title": {"max": 15, "symbols": "！，？：【】"}, "tag_sections": {"Thẻ đọc": {"by": "Độc giả mục tiêu", "files": {"Kênh nam": "fanqie-reading-male.md", "Kênh nữ": "fanqie-reading-female.md"}}, "Thẻ nội dung": {"files": {"*": "fanqie-content-tags.md"}}}}
---

# Hồ sơ xuất bản tiểu thuyết Fanqie (Cà Chua)

Khóa frontmatter `truyen_dai` định nghĩa danh sách trường, tùy chọn và giới hạn độ dài để script kiểm tra định dạng đọc; quy tắc truyện ngắn xem `fanqie-short.md`. Khi lưu file phải giữ 4 dòng meta `>` và tiêu đề `# Tên sách:` theo quy ước trong `SKILL.md`.

## Phạm vi xác minh

- Thẻ đọc/nội dung truyện dài: đối chiếu cửa sổ bật lên "Tạo tác phẩm" kênh nam/nữ trên Web ngày 2026-10-25; truyện ngắn: trang quản lý Web ngày 2026-10-28 (bản nháp Lv.2); tên sách/ảnh bìa/giới thiệu: trung tâm trợ giúp Fanqie mục "Yêu cầu thông tin tác phẩm" ngày 2026-10-29.
- Chỉ phản ánh tình trạng tại ngày xác minh; các mục chưa kiểm chứng lấy giao diện thực tế làm chuẩn và ghi vào "Chờ nền tảng xác minh".

## Phân loại tác phẩm trước

Trường dữ liệu truyện dài và truyện ngắn không được dùng lẫn: truyện dài xác định độc giả mục tiêu trước, sau đó đọc `fanqie-reading-male.md` hoặc `fanqie-reading-female.md` cùng `fanqie-content-tags.md` (chưa chốt kênh thì không chọn thẻ đọc); truyện ngắn chỉ đọc `fanqie-short.md`.

## Các trường truyện dài

| Trường | Quy tắc |
| --- | --- |
| Tên sách | Bắt buộc. Trên nền tảng gốc chỉ nhận chữ, số và dấu `！，？：【】` dạng toàn chiều rộng, không dấu cách, mỗi ký tự tính 1 chữ; không được trùng tên; sau khi nộp ký hợp đồng không thể đổi. Tham khảo 13–15 chữ (thường tách 2 vế bằng dấu phẩy hoặc hai chấm) hoặc tên ngắn cô đọng; có thể đặt thêm tên rút gọn 4–7 chữ để lan truyền (không phải trường hậu đài). |
| Chế độ ký hợp đồng | Bắt buộc. Từ 2026-10-12, Lv.0/1 chỉ được chọn Hoàn bản, Lv.2+ mới được chọn cả hai; tạo xong không sửa được. Khi tác giả đã nêu cấp độ và chỉ còn 1 lựa chọn thì điền thẳng kèm căn cứ, không suy đoán từ nhịp đăng chương. |
| Độc giả mục tiêu | Kênh nam / Kênh nữ, có thể tạm để trống; không suy đoán từ giới tính nhân vật chính hay văn phong, ô này chỉ điền kênh phát hành. |
| Nhân vật chính 1, Nhân vật chính 2 | Có thể tạm không điền (mỗi ô ≤ 5 ký tự trên biểu mẫu gốc). |
| Giới thiệu tác phẩm | Tối thiểu 50, tối đa 500 ký tự trên nền tảng gốc; cấm điều hướng kéo khách ra ngoài. Kênh nam 3 đoạn (khoảng 200–350 ký tự: nghịch cảnh tương phản mạnh → bàn tay vàng phá cục → móc câu cảnh đắt giá); kênh nữ 4 đoạn (khoảng 300–450 ký tự: dòng đầu `[Thẻ cốt lõi/công thức CP/cảnh báo tránh mìn]` → thiết lập tương phản → xung đột kéo đẩy → 1 đoạn thoại ngắn cảnh đắt giá), **ghi rõ cảnh báo tránh mìn khi cần** (ví dụ: song khiết 1v1, nam phụ lên ngôi, không CP, cưới giấu mang thai, tỷ lệ ngọt ngược, tổn thương gia đình gốc...), tránh đánh lừa kỳ vọng. Chỉ dùng làm đề xuất, không tự ý sửa bản chốt của tác giả.<br>❌ "Thiếu niên Giang Dữ Bạch trải qua nhiều gian khổ cuối cùng trở thành cường giả." → ✅ "[Không CP + Hơi kinh dị + Quy tắc quái đàm] Chuyến tàu điện cuối cùng dừng ở ga không tồn tại trên bản đồ; loa phát thanh đọc đúng số căn cước của tôi: 'Trong ba phút, chứng minh cô vẫn còn là người sống.'" |
| Thẻ đọc | Khi điền bắt buộc chọn 1 Phân loại chính; số lượng tối đa các nhóm còn lại xem file ứng viên; sau khi ký hợp đồng không sửa được. **Các nhãn cha thường thấy ở trang hiển thị như `Hiện đại` / `Cổ sắc cổ hương` / `Tiên hiệp` / `Light novel` / `Kỳ ảo` là hệ thống tự suy ra, không điền trực tiếp vào hậu đài**, phải chọn đúng phân loại chính có thật trong file ứng viên; phiên chính chọn dựa trên xung đột chính và kỳ vọng độc giả, giữ nguyên giá trị tác giả đã xác nhận. |
| Thẻ nội dung | Số lượng tối đa xem file ứng viên, không có mức tối thiểu, không ép chọn cho đầy. |
| Ảnh bìa | Có thể tạm không điền. Kích thước `600×800` pixel, ≤ 5MB, có đúng tên sách và bút danh; đổi tên sách phải tự tay thay ảnh. |

Tác giả/Bút danh không phải trường tạo sách trên Fanqie, giữ lại để làm ảnh bìa và tham khảo điền biểu mẫu. Có hai cửa tạo sách: biểu mẫu độc lập bắt buộc tên sách và chế độ ký hợp đồng; chế độ "viết chương trước" sẽ tự đặt tên "Sách mới của [ID tác giả]" và mặc định Đăng kỳ liên tục (không dùng làm bản chốt). Ngưỡng đăng bài/nộp ký hợp đồng lấy giao diện hậu đài làm chuẩn.

## Ví dụ khung hồ sơ xuất bản truyện dài

```markdown
> Phiên bản định dạng: 1
> Nền tảng mục tiêu: Fanqie (Cà Chua)
> Loại tác phẩm: Truyện dài
> Xác minh: 2026-10-29; thẻ đối chiếu cửa sổ Tạo tác phẩm trên Web, App và kết quả nộp chưa xác minh

# Tên sách: <tên sách>

- Tác giả/Bút danh:
- Chế độ ký hợp đồng: <Đăng kỳ liên tục/Hoàn bản; để trống nếu chưa chốt>
- Độc giả mục tiêu:
- Nhân vật chính 1:
- Nhân vật chính 2:

## Ảnh bìa

- Chế độ: <Tạo trực tiếp/Chỉ tạo prompt/Tạm hoãn; để trống nếu chưa chọn>
- Trạng thái: <ghi tách bạch, ví dụ "Đã tạo prompt, chưa sinh ảnh", không ghi "tạm chưa có">
- Prompt: <nguyên văn prompt đầy đủ>
- Ảnh: <đường dẫn ảnh đã lưu>

## Thẻ đọc

- Phân loại chính:
- Chủ đề:
- Nhân vật:
- Tình tiết:

## Thẻ nội dung

- Tình tiết:
- Tình cảm:
- Thiết lập nhân vật:
- Thế giới quan:

## Giới thiệu tác phẩm

## Chờ tác giả xác nhận

## Chờ nền tảng xác minh

## Ghi chú nguồn
```

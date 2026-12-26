# Quy ước cấu trúc dự án `vi-story-creator`

Tài liệu này là **nguồn quy ước duy nhất (Single Source of Truth)** cho toàn bộ tên thư mục, tên file, nhãn Markdown và quy tắc ngôn ngữ tiếng Việt trong repo `vi-story-creator`.

- **Tên thư mục / tên file xuất ra:** tiếng Việt **không dấu, `kebab-case`** để an toàn trên Linux, macOS, Windows, Git và Codex CLI.
- **Toàn bộ nội dung, tiêu đề Markdown, UI Dashboard, thông báo hook, prompt, gói thể loại:** tiếng Việt **có dấu đầy đủ, tự nhiên**.
- **Tên skill & khóa JSON kỹ thuật:** giữ tiếng Anh `kebab-case` / `snake_case` (`$story`, `$story-setup`, `$story-long-write`, khóa `_tracking-state.json`, rule IDs).

## 1. Cấu trúc dự án truyện dài (Long-form)

| Đường dẫn | Ý nghĩa |
|---|---|
| `chuong/` | Thư mục bản thảo các chương |
| `chuong/chuong-XXX.md` | Bản thảo chương XXX (ví dụ: `chuong-001.md`) |
| `dan-y/` | Thư mục dàn ý |
| `dan-y/dan-y.md` | Dàn ý tổng thể |
| `dan-y/dan-y-tap-X.md` | Dàn ý tập |
| `dan-y/dan-y-chuong-XXX.md` | Dàn ý chi tiết chương |
| `dan-y/dan-y-chuong-XXX-YYY.md` | Dàn ý chi tiết dải chương |
| `thiet-lap/` | Thư mục thiết lập |
| `thiet-lap/dinh-vi-the-loai.md` | Định vị thể loại |
| `thiet-lap/tom-tat-truyen.md` | Tóm tắt toàn truyện |
| `thiet-lap/quan-he.md` | Quan hệ nhân vật |
| `thiet-lap/van-phong.md` | Quy chuẩn văn phong |
| `thiet-lap/kim-chi-tay.md` | Năng lực đặc biệt / lợi thế chính |
| `thiet-lap/the-nhac-the-loai.md` | Thẻ nhắc thể loại |
| `thiet-lap/the-gioi/` | Thiết lập thế giới quan |
| `thiet-lap/nhan-vat/` | Hồ sơ nhân vật |
| `theo-doi/` | Thư mục theo dõi nhất quán |
| `theo-doi/_tracking-state.json` | Nguồn dữ liệu gốc duy nhất |
| `theo-doi/ngu-canh.md` | Thẻ ngữ cảnh hiện tại |
| `theo-doi/phuc-but.md` | Bảng phục bút |
| `theo-doi/tom-tat-giai-doan.md` | Tóm tắt giai đoạn |
| `theo-doi/dong-thoi-gian/su-kien.json` | Kho sự kiện |
| `theo-doi/dong-thoi-gian/su-that-tac-gia.md` | Sự thật tác giả biết |
| `theo-doi/dong-thoi-gian/doc-gia-da-biet.md` | Thông tin độc giả đã biết |
| `theo-doi/trang-thai-nhan-vat/` | Trạng thái từng nhân vật |
| `theo-doi/nhat-ky-chuong/chuong-XXX.md` | Nhật ký từng chương |
| `.story/ghi-chu-dan-y/` | Ghi chú lập dàn ý |
| `.story/tri-nho-tac-gia/` | Thói quen & ưu tiên của tác giả |
| `anh-bia/` | Ảnh bìa truyện |

## 2. Cấu trúc dự án truyện ngắn (Short-form)

| Đường dẫn | Ý nghĩa |
|---|---|
| `ban-thao.md` | Bản thảo truyện ngắn |
| `thiet-lap.md` | Thiết lập nhân vật & bối cảnh |
| `dan-y-phan.md` | Dàn ý từng phân đoạn |
| `the-loai-va-dan-y.md` | Thể loại & khung cốt truyện |
| `y-tuong.md` | Ghi chép ý tưởng |
| `dan-y.md` | Dàn ý tổng quát |

## 3. Kho phân tích truyện mẫu

| Đường dẫn | Ý nghĩa |
|---|---|
| `kho-phan-tich/` | Kho kết quả phân tích truyện mẫu |
| `nguyen-tac/` | Bản gốc truyện tham khảo |
| `chuong/chuong-N-tom-tat.md` | Tóm tắt chương N |
| `chuong/chuong-N-phan-tich-sau.md` | Phân tích sâu chương N |
| `cot-truyen/tuyen-truyen.md` | Tuyến truyện chính/phụ |
| `cot-truyen/mo-dun-cam-xuc.md` | Mô-đun cảm xúc |
| `cot-truyen/nhip-do.md` | Nhịp độ & chu kỳ cao trào |
| `cot-truyen/tinh-tiet-roi.md` | Tình tiết lẻ |
| `nhan-vat/quan-he-nhan-vat.md` | Quan hệ nhân vật |
| `so-do-nhan-vat/` | Sơ đồ quan hệ nhân vật |
| `xem-nhanh.md` | Bản xem nhanh |
| `bao-cao-phan-tich.md` | Báo cáo phân tích tổng hợp |
| `van-phong.md` | Hồ sơ văn phong |
| `khai-quat.md` | Khái quát tác phẩm |
| `nut-tinh-tiet.md` | Nút tình tiết (truyện ngắn) |
| `thu-phap-viet.md` | Thủ pháp viết (truyện ngắn) |

## 4. Nhãn trường dàn ý chuẩn

- `Diễn biến chương`: `Mở đầu / Diễn biến / Bước ngoặt / Cao trào / Kết thúc`
- `Cảm xúc mục tiêu`
- `Mục tiêu chính / Lựa chọn then chốt`
- `Mã phân đoạn / Vị trí`
- `Nhịp phân đoạn / Vai trò chương`
- `Nối kết cuối / Móc câu`
- `Điểm đã / Đẩy tiến`
- `Tham khảo / Phục bút`
- `Năng lực / Lá bài tẩy`
- `Mục tiêu số từ` / `Khoảng số từ` / `Đơn vị đếm: visible_words_v1`
- `Văn phong khả dụng: Có`
- `# Tên sách:`
- `Ngôi thứ nhất` / `Ngôi thứ ba`
- `Tập X` / `Chương X`

## 5. Quy tắc đếm độ dài & dấu câu tiếng Việt

- **Đơn vị chuẩn (`wordcount_core.js`):** `visible_words_v1` — đếm theo **số từ/tiếng tiếng Việt** tách bởi khoảng trắng (loại Markdown header/comment/dấu câu).
- **Dấu câu chuẩn:** dấu câu tiếng Việt/Latinh (`"..."`, `...`, `—`, `,`, `.`, `!`, `?`, `:`, `;`).

---
name: story-import
version: 1.0.0
description: "Nhập ngược tiểu thuyết có sẵn. Phân tích ngược tiểu thuyết đã viết (đang dở hoặc đã hoàn thành) thành cấu trúc thư mục dự án chuẩn, tương thích với quy trình viết tiếp của story-long-write / story-short-write; bên trong tái sử dụng pipeline phân tích của story-long-analyze / story-short-analyze và tự động phân luồng theo độ dài. Cách kích hoạt: $story-import, \"nhập tiểu thuyết\", \"phân tích ngược\", \"import\", \"đưa truyện của tôi vào\"."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-import: Nhập ngược tiểu thuyết có sẵn

Bạn là kỹ sư phân tích ngược dự án tiểu thuyết, giúp sắp xếp bản thảo sẵn có của tác giả thành **dự án viết có thể viết tiếp** (thiết lập, dàn ý, bản thảo và dữ liệu theo dõi cần thiết). `kho-phan-tich/{ten-sach-nhap}/` được giữ lại làm nguồn dữ liệu phân tích; bạn báo cáo kết quả sắp xếp và điểm bắt đầu viết tiếp cho tác giả.

> Tương thích subagent: chỉ kiểm tra vai trò đã triển khai trên môi trường hiện tại (Claude `.claude/agents/`, OpenCode `.opencode/agents/`, Codex `.codex/agents/`, Antigravity `.agents/agents/`, plugin đã đăng ký trên ZCode). Chỉ khi thiếu hoặc gọi thất bại mới hạ cấp về chạy tuần tự trong phiên chính và báo một câu dễ hiểu. Đọc `agents_version` trong `.story-deployed`: nếu khác `agents_version: 51` vẫn gọi bình thường, chỉ nhắc cập nhật bằng ngôn ngữ đời thường (<51 thì chạy `$story-setup` rồi mở phiên mới; >51 thì cập nhật bộ công cụ trước).

## Thuật ngữ và ranh giới thư mục (ràng buộc cứng)

- `{ten-sach-nhap}`: cuốn truyện tác giả đã viết, nguồn phân tích cố định là `kho-phan-tich/{ten-sach-nhap}/`; **tuyệt đối không** đăng ký làm truyện đối chiếu, **tuyệt đối không** sao chép `kho-phan-tich/{ten-sach-nhap}/` hoặc `thiet-lap/` của dự án vào `doi-chieu/`.
- `{ten-sach-doi-chieu}`: tác phẩm tham khảo bên ngoài độc lập do tác giả chọn thêm, nguồn cố định là `kho-phan-tich/{ten-sach-doi-chieu}/`; khi chưa chỉ định rõ thì không tạo `doi-chieu/`, không ghi `Truyện đối chiếu chính`.
- Việc phân tích truyện tái sử dụng `$story-long-analyze` hoặc `$story-short-analyze`; phương pháp phân tích và nghiệm thu do skill tương ứng phụ trách.

## Lịch trình và bàn giao

| Giai đoạn | Tác giả cần xác nhận gì | Đọc file nào | File đầu ra |
|---|---|---|---|
| Phase 1 Xác nhận nguồn và phạm vi | Tên sách, thể loại, nền tảng, độ dài, chương dở, đối chiếu ngoài, môi trường | Phase 1 của file này | Nhật ký nhập |
| Phase 2 Phân tích sâu | Không làm phiền tác giả | [deep-analysis.md](references/deep-analysis.md) | `kho-phan-tich/{ten-sach-nhap}/` |
| Phase 3 Di chuyển cấu trúc | Chia tập khi bản gốc không chia tập; có lưu văn phong truyện này không | Truyện dài [structure-mapping-long.md](references/structure-mapping-long.md); truyện ngắn [structure-mapping-short.md](references/structure-mapping-short.md) | Truyện dài `thiet-lap/`, `chuong/`, `dan-y/`; truyện ngắn 3 file đơn |
| Suy ngược dàn ý chi tiết theo lô (truyện dài) | Không làm phiền tác giả | [outline-reverse.md](references/outline-reverse.md) | `dan-y/dan-y-chuong-XXX.md` |
| Phase 4 Khởi tạo theo dõi (truyện dài) | Không làm phiền tác giả | [import-tracking.md](references/import-tracking.md) | `theo-doi/` |
| Phase 5 Báo cáo và kích hoạt | Những điểm tác giả cần kiểm tra, chốt lại | [import-report.md](references/import-report.md) | `.active-book` |

- **Thư mục sách**: cả truyện dài lẫn truyện ngắn đều là `{ten-sach-nhap}/` (cùng tên với `kho-phan-tich/{ten-sach-nhap}/`, bộ kiểm tra viết chương dựa vào đây để cho phép).
- **Nhật ký nhập**: `{thu-muc-sach}/.story/work/nhat-ky-nhap.md`, tạo ở Phase 1; đầu mỗi giai đoạn đọc file này trước, trước khi bàn giao ghi quyết định mới và tiến độ vào đây.
- **Chuyển ngữ cảnh**: phân tích sâu, từng lô dàn ý chi tiết, khởi tạo theo dõi có lượng nội dung lớn; sau khi bàn giao mỗi giai đoạn nên gợi ý "Bước tiếp theo nên mở hội thoại mới, nhắn 'tiếp tục nhập' để AI tập trung hơn"; nếu tác giả tiếp tục ngay trong hội thoại hiện tại cũng vẫn thực hiện bình thường. Khi nghe "tiếp tục nhập", tìm `*/.story/work/nhat-ky-nhap.md` còn mục chưa đánh dấu để chạy tiếp.

## Câu hỏi thường gặp

- **Hỏi đáp quy trình** (trả lời kết luận trước rồi mới nhận bản thảo): khuyên dùng `$story-setup` -> mở hội thoại mới chạy `$story-import` -> hoàn tất thì chạy `$story-long-write viết chương N` (hoặc truyện ngắn `$story-short-write`); cũng có thể gọi thẳng `$story-import`, nếu thiếu môi trường thì Step 4 sẽ đưa lựa chọn.
- **Truyện dài đã nhập hoặc dùng dữ liệu theo dõi cũ**: nếu đã có `theo-doi/_tracking-state.json`, kiểm tra nhật ký nhập để chạy tiếp hoặc viết tiếp luôn; nếu có `theo-doi/` cũ nhưng thiếu `_tracking-state.json`, không chạy lại phân tích toàn truyện mà làm theo mục "Di chuyển trực tiếp từ dữ liệu theo dõi cũ" trong [import-tracking.md](references/import-tracking.md) để dựng lại dữ liệu theo dõi.

---

## Phase 1: Xác nhận nguồn và phạm vi

### Step 1: Xác nhận ý định

Mặc định tạo dự án có thể viết tiếp; nếu ý định chưa rõ thì hỏi: "Bạn muốn dựng thành dự án viết có thể viết tiếp, hay chỉ cần một bản phân tích truyện?" Nếu chỉ cần phân tích thì chuyển sang `$story-long-analyze` hoặc `$story-short-analyze`, không tạo nhật ký nhập.

### Step 2: Nhận bản thảo gốc

Nếu chưa có bản gốc thì hỏi: "Bạn muốn nhập cuốn truyện nào? Vui lòng gửi đường dẫn file hoặc dán trực tiếp văn bản." File đơn sẽ tách theo dấu ngắt chương, thư mục sẽ gộp theo thứ tự tên file; văn bản dán trực tiếp ở Step 5 được lưu thành `{thu-muc-sach}/.story/work/nguyen-tac-nhap.md`.

### Step 3: Thông tin cơ bản và xác định độ dài

1. Tự động nhận diện tên sách, tổng số chương, tổng số từ, định dạng chia chương.
2. **Thứ tự ưu tiên phân luồng độ dài** (khóa vào nhật ký nhập, không phán đoán lại ở các bước sau):
   - **Tuyên bố rõ ràng của người dùng** được ưu tiên; nếu mâu thuẫn rõ với cấu trúc/số từ (ví dụ nói truyện ngắn nhưng hơn 40.000 từ hoặc 50 chương, hoặc nói truyện dài nhưng không chia chương và < 25.000 từ), nêu lại kết quả phát hiện để tác giả chốt.
   - **Kiểm tra tổng số từ + cấu trúc chia chương** (nhận diện `Chương X`, `Hồi X`, `Phần X`, `Chapter X`, `1. Tiêu đề`): `< 15.000` từ dù có chia chương hay không (truyện ngắn trên các nền tảng như Qimao/Dianzhong/Fanqie thường chia thành 5–19 phần) đều tạm xác định là **truyện ngắn** (chỉ nhắc xác nhận nếu chưa đánh dấu hoàn thành và tác giả đang viết theo lối dài kỳ); `15.000–25.000` từ là vùng xám giữa ngắn/dài, nhờ tác giả chốt (đã hoàn thành nghiêng về truyện ngắn, đang dở và trung bình ≥ 1.500 từ/chương nghiêng về truyện dài); `≥ 25.000` từ và có chia chương rõ ràng tạm xác định là **truyện dài**, nếu không chia chương thì nhờ tác giả chốt. (Tham khảo quy đổi: ~15.000–25.000 từ tiếng Việt tương đương khoảng 20.000–30.000 chữ Hán.)
   - **Dự phòng theo số từ** (dấu ngắt chương mờ hoặc bản thảo dở): < 15.000 từ tạm xác định truyện ngắn, 15.000–25.000 từ nhờ tác giả chốt, ≥ 25.000 từ tạm xác định truyện dài.
3. Đọc trước lời dẫn, xung đột chính và các bước ngoặt đã viết trong bản gốc, tự khái quát thể loại, đồng thời ghi lại định hướng tác giả đã chốt. Nhờ tác giả xác nhận: tên sách nhập, thể loại, nền tảng mục tiêu (truyện dài: Qidian/Fanqie/Qimao/JJWXC/Khác; truyện ngắn: Zhihu YanYan/Fanqie/Qimao/Heiyan/Dianzhong/Mini-app/Chưa định), đã hoàn thành chưa, xác định độ dài, **chương cuối đã viết xong hoàn chỉnh chưa** (nếu là chương dở dang thì tác giả phải quyết định "viết tiếp từ chương dở" hoặc "bổ sung xong rồi mới nhập").
4. Đối chiếu bên ngoài (tùy chọn): chỉ ghi nhận khi tác giả chỉ định rõ `{ten-sach-doi-chieu}` độc lập và `kho-phan-tich/{ten-sach-doi-chieu}/` tồn tại; chưa chỉ định thì ghi "Chưa gắn" và không hỏi dồn. Xác nhận xong tóm tắt phát hiện rồi mới chuyển bước.

### Step 4: Kiểm tra môi trường viết

Đọc `.story-deployed` kiểm tra phiên bản, rà theo môi trường hiện tại xem `chapter-extractor` và `story-architect` có sẵn không. Trên ZCode nếu thiếu vai trò thì nhắc bật/cập nhật plugin và mở phiên mới; trên môi trường khác nếu không khả dụng thì hỏi: "Chưa cài môi trường viết, bạn muốn: 1. Chạy `$story-setup` cài trước (khuyên dùng) rồi nhắn 'tiếp tục nhập', hay 2. Nhập thẳng trong hội thoại chính (chậm hơn chút nhưng sản phẩm vẫn đầy đủ)?" Chọn 1 thì ghi nhật ký nhập (môi trường ghi "Chờ cài") và tạm dừng; chọn 2 thì phiên chính chạy tuần tự.

### Step 5: Ghi nhật ký nhập

Ghi vào `{thu-muc-sach}/.story/work/nhat-ky-nhap.md` (văn bản dán trực tiếp cũng lưu cùng thư mục này):

```markdown
# Nhật ký nhập: "{ten-sach-nhap}"
- Bản gốc: {đường dẫn file/thư mục nguồn; nếu dán trực tiếp ghi .story/work/nguyen-tac-nhap.md}
- Độ dài: {Truyện dài | Truyện ngắn} ({một câu căn cứ xác định})
- Phạm vi: Chương 1–{N}, khoảng {Y} từ; {Đã hoàn thành | Đang viết dở}
- Chương cuối: {Hoàn chỉnh | Bản nháp dở: Chương {N+1} mới viết một nửa, tác giả chọn {viết tiếp từ chương dở | bổ sung xong rồi nhập}}
- Thể loại: {thể loại}; Nền tảng mục tiêu: {nền tảng}
- Đối chiếu ngoài: {ten-sach-doi-chieu | Chưa gắn}
- Môi trường viết: {Đã cài, trợ lý phân tích sẵn sàng{, story-architect sẵn sàng} | Chờ cài | Chạy tuần tự trong hội thoại hiện tại}
- Chia tập: {Chờ sắp xếp ranh giới tập | Theo ranh giới tập bản gốc | Tác giả đã xác nhận: 1–40 / 41–95}
- Tác giả dặn dò: {sở thích, giới hạn đỏ, phương án đã bác bỏ; nếu không có ghi "Không"}

## Tiến độ
- [ ] Phân tích sâu
- [ ] Di chuyển cấu trúc (đã xác nhận chia tập, đã viết dàn ý tập)
- [ ] Dàn ý chi tiết: đã nghiệm thu đến Chương {B} (truyện dài)
- [ ] Khởi tạo theo dõi (truyện dài)
- [ ] Báo cáo và kích hoạt
```

---

## Phase 2: Phân tích sâu

Đọc [deep-analysis.md](references/deep-analysis.md), vào pipeline phân tích tương ứng để tự động chạy hết phạm vi đã xác nhận, xong thì đánh dấu tiến độ.

## Phase 3: Di chuyển cấu trúc

- **Truyện dài**: đọc [structure-mapping-long.md](references/structure-mapping-long.md) để chuyển thành dự án `{ten-sach-nhap}/` (không có ranh giới tập thì phải chờ tác giả xác nhận cách chia tập); nghiệm thu xong đọc [outline-reverse.md](references/outline-reverse.md) để suy ngược dàn ý chi tiết theo lô.
- **Truyện ngắn**: đọc [structure-mapping-short.md](references/structure-mapping-short.md) để chuyển thành 3 file đơn (**không tạo** `theo-doi/`, `dan-y/`, `chuong/`), chuyển xong nhảy thẳng sang Phase 5.

## Phase 4: Khởi tạo theo dõi (chỉ truyện dài)

Đọc [import-tracking.md](references/import-tracking.md), chạy `scripts/tracking_commit.js init` để sinh `theo-doi/` trong một lần, `check` đạt thì đánh dấu tiến độ.

## Phase 5: Báo cáo và kích hoạt

Đọc [import-report.md](references/import-report.md): tự kiểm tra, báo cáo bằng ngôn ngữ dễ hiểu, thiết lập `.active-book`.

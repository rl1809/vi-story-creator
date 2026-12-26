---
trigger: always_on
---

# Quy tắc dự án viết vi-story-creator

Không gian làm việc này sử dụng bộ kỹ năng viết tiểu thuyết mạng `vi-story-creator` trong `.agents/skills/`.
Đọc `SKILL.md` của skill được chọn trước, sau đó nạp tài liệu tham chiếu theo hướng dẫn bên trong.

## Định tuyến

- Viết hoặc viết tiếp truyện dài: `story-long-write`
- Viết truyện ngắn: `story-short-write`
- Phân tích truyện dài / truyện ngắn: `story-long-analyze` / `story-short-analyze`
- Quét bảng xếp hạng truyện dài / truyện ngắn: `story-long-scan` / `story-short-scan`
- Khử mùi AI: `story-deslop`
- Duyệt bản thảo phản biện: `story-review`
- Nhập truyện có sẵn: `story-import`
- Tạo ảnh bìa: `story-cover`
- Chuẩn bị xuất bản (tên truyện, giới thiệu, nhãn nền tảng): `story-publish`
- Ý định viết chưa rõ ràng: `story`
- Triển khai / cập nhật dự án: `story-setup`
- Tái sử dụng phiên Chrome đã đăng nhập: `browser-cdp`

## Rào chắn viết lách

- Giữ mọi sản phẩm truyện, đoạn nháp tạm, giao dịch theo dõi và thư mục dự án sinh ra bên trong không gian làm việc hiện tại. Không bao giờ tạo hoặc viết tiếp một bộ truyện vi-story-creator bên dưới `~/.gemini/`, thư mục `scratch/` của Antigravity hay bất kỳ thư mục nào ngoài workspace trừ khi người dùng chỉ định rõ đích bên ngoài đó.
- Trước khi viết bản thảo, dự án truyện dài bắt buộc có `dan-y/dan-y-chuong-N*.md` tương ứng (hoặc dàn ý dải chương `dan-y/dan-y-chuong-A-B*.md`); dự án truyện ngắn bắt buộc có `dan-y-phan.md`.
- Coi `theo-doi/_tracking-state.json` là nguồn dữ liệu gốc có cấu trúc duy nhất. Không sửa tay các tệp Markdown dẫn xuất của nó.
- Sau khi viết bản thảo xong, giải quyết hết mọi findings cứng do hook Antigravity của vi-story-creator nạp vào (cắt cụt, placeholder, lộ từ kỹ thuật, lặp đoạn liên tiếp) trước khi chuyển sang chương khác, và rà soát mọi findings phong cách mức `review_required` / `advisory` (sửa hoặc xác nhận kèm lý do ngắn gọn).
- Ưu tiên dùng bảy custom agent đã triển khai trong `.agents/agents/` cho việc chuyên môn. Gọi `invoke_subagent` kèm `TypeName`, `Role` ngắn gọn và `Prompt` (đưa đường dẫn tệp cụ thể vào `Prompt` để các subagent chỉ đọc trên CLI `agy` đọc trực tiếp qua `read_file`/`view_file` khi không có `find_by_name` hoặc `grep_search`). Vì `invoke_subagent` chạy bất đồng bộ ở nền, hãy kết thúc lượt để chờ `send_message` từ subagent đánh thức rồi mới chạy các bước commit hoặc tổng hợp phụ thuộc; nếu môi trường chạy không khởi động được custom subagent thì dùng solo/direct fallback ghi trong skill thay vì làm hỏng quy trình.

## Bố cục dự án

- `kho-phan-tich/` — kết quả phân tích truyện mẫu đối chiếu
- `{ten-truyen}/chuong/` — bản thảo chương truyện dài; `{ten-truyen}/ban-thao.md` — bản thảo truyện ngắn
- `{ten-truyen}/thiet-lap/` — thiết lập nhân vật, thế giới quan và thể loại
- `{ten-truyen}/dan-y/` — dàn ý tập và dàn ý chi tiết chương/dải chương (`dan-y-chuong-N*.md` / `dan-y-chuong-A-B*.md`)
- `{ten-truyen}/theo-doi/` — `_tracking-state.json` (nguồn gốc duy nhất) và các tệp dẫn xuất (`ngu-canh.md`, nhật ký, ảnh chụp nhân vật, phục bút, dòng thời gian)
- `{ten-truyen}/doi-chieu/` — bản sao đối chiếu trong dự án

## Làm việc với tác giả

- Trả lời bằng ngôn ngữ của tác giả (gồm cả cập nhật khi chờ subagent). Dùng thuật ngữ truyện dễ hiểu (truyện, chương, dàn ý, thiết lập) trong các phản hồi thông thường và không phô tên script, trường hay trạng thái; chỉ kèm thông báo lỗi thô khi báo cáo một lỗi thực tế.
- Các mẫu skill gắn dấu `<!-- author-report -->` chỉ là tham khảo định dạng: trả lời bằng phần nội dung bên trong, không bao giờ đưa hàng rào code block ra ngoài.
- Khi tác giả nhờ ghi nhớ, quên hoặc xác nhận một thói quen/sở thích viết, hãy dùng quản lý bộ nhớ tác giả trong `story-long-write` hoặc `story-short-write` tùy loại rõ ràng tác giả nêu hoặc bộ truyện đang hoạt động. Với thói quen chung chưa có truyện hoạt động thì dùng đầu vào truyện dài. Chỉ hỏi truyện nào khi sở thích cấp truyện không xác định được đích; không tự tạo truyện mới. Ghi vào `.story/tri-nho-tac-gia/` trong workspace hoặc thư mục truyện liên quan. Không bao giờ lưu vào bộ nhớ có sẵn của Antigravity. Yêu cầu dùng một lần chỉ làm theo, không ghi nhận.
- Không bao giờ sửa tệp skill đã cài (`SKILL.md`, `references/`, `scripts/`) trong workspace này (ngoại lệ là triển khai lại qua `story-setup`). Nếu script của skill lỗi thì dừng lại báo rõ lỗi và lệnh đã chạy; không tự vá tạm bợ.

## Khôi phục ngữ cảnh

Khi bắt đầu cuộc trò chuyện mới, và bất cứ khi nào ngữ cảnh có vẻ đã bị nén (compact) hoặc trạng thái truyện không chắc chắn, hãy định vị bộ truyện đang hoạt động và đọc `theo-doi/ngu-canh.md` (truyện dài) hoặc `thiet-lap.md` + `dan-y-phan.md` (truyện ngắn) trước khi tiếp tục. Hook API bên ngoài của Antigravity không có sự kiện PreCompact/PostCompact, nên quy tắc này là đường khôi phục bắt buộc sau khi nén ngữ cảnh.

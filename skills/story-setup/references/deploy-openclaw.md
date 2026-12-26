# Triển khai OpenClaw

Khi `target_cli` có chứa `openclaw`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/openclaw/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains OpenClaw story skill routing sections |
| repository `skills/{browser-cdp,story*}/` | `skills/{browser-cdp,story*}/` | story-setup managed for known skill names | replace known skill dirs only | 14 `SKILL.md` files exist; OpenClaw-compatible frontmatter |
| repository `skills/story-setup/references/agent-references/` | theo dòng trên sao chép trọn bộ skill, dòng này no-op | story-setup managed | không chép riêng | every reference resolves |

## Ranh giới Agent

**Bản đầu OpenClaw không triển khai agents**: OpenClaw chỉ triển khai skills, các skill liên quan đến phối hợp agent bắt buộc hạ cấp solo/direct theo quy tắc fallback hiện có, đừng sao chép nguyên xi frontmatter của agent Claude/OpenCode thành agent OpenClaw.

## Thuật toán triển khai skills-only cho OpenClaw

Triển khai skills dự án theo các bước sau:

1. Đọc toàn bộ thư mục story skill có chứa `SKILL.md` trong `skills/` hiện tại của kho (14 thư mục: `browser-cdp` và `story*`).
2. Ghi vào `skills/{skill-name}/` của dự án đích, chỉ thay thế các thư mục skill đã biết do `story-setup` quản lý này (khi `status: safe` thì dọn trước các tệp cũ nguồn đã xóa trong từng thư mục đã biết theo `SKILL.md`); giữ nguyên các thư mục khác của người dùng trong `skills/`. Bản sao dự án là bản chép trọn bộ skill, `agent references` chỉ dùng tiền tố chuẩn hiện tại là `skills/`.
3. Mỗi `SKILL.md` bắt buộc đáp ứng ràng buộc frontmatter của OpenClaw: `name` / `description` là cặp khóa-giá trị một dòng, `metadata` là đối tượng JSON một dòng và có chứa `metadata.openclaw`.
4. Dùng `skills/story-setup/references/openclaw/AGENTS.md.tmpl` ghi vào `AGENTS.md` của dự án theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host openclaw`).
5. Ghi `target_cli` trong `.story-deployed` là `openclaw` hoặc tổ hợp đa nền tảng; với OpenClaw, `references_dir` ghi `skills/story-setup/references/agent-references`.
6. Các mục cần nhắc trong báo cáo cài đặt xem mục "Báo cáo cài đặt bắt buộc nhắc" bên dưới.

## Xác minh

- Kiểm tra `AGENTS.md` có các mục định tuyến story skill của OpenClaw
- Kiểm tra 14 thư mục story skill trong `skills/` tồn tại, và mỗi `SKILL.md` có chứa `name` một dòng, `description` một dòng, JSON `metadata.openclaw` một dòng
- Đối chiếu `skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con

## Báo cáo cài đặt bắt buộc nhắc

Bản đầu OpenClaw là skills-only; chưa triển khai OpenClaw agents/hooks, chặn cứng lúc chạy không khả dụng, rào chắn dàn ý trước khi viết bản thảo, nhắc commit và tự động nạp session/compact chỉ đóng vai trò ràng buộc mềm trong skill; OpenClaw chụp ảnh (snapshot) các eligible skills lúc khởi động session, sau khi triển khai nếu chưa thấy lệnh/skills thì cần mở OpenClaw session mới hoặc chờ skills watcher làm mới.

# Triển khai Reasonix

Khi `target_cli` có chứa `reasonix`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/reasonix/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains Reasonix story skill routing sections and solo/direct fallback |
| repository `skills/{browser-cdp,story*}/` | `skills/{browser-cdp,story*}/` | story-setup managed for known skill names | replace known skill dirs only | 14 `SKILL.md` files exist; OpenClaw-compatible frontmatter |
| repository `skills/story-setup/references/agent-references/` | theo dòng trên sao chép trọn bộ skill, dòng này no-op | story-setup managed | không chép riêng | every reference resolves |

## Thuật toán triển khai skills-only cho Reasonix

Triển khai dự án Reasonix (DeepSeek-Reasonix CLI) chỉ gồm skills và `AGENTS.md`, không triển khai hooks/custom agents (plugin gốc dùng `reasonix-plugin.json` Manifest v2 ở gốc: `apiVersion: "reasonix.io/plugin/v2"`; hooks và subagent để giai đoạn sau).

1. Sao chép toàn bộ thư mục story skill chứa `SKILL.md` trong `skills/` hiện tại của kho (14 thư mục: `browser-cdp` và `story*`) tới `skills/{skill-name}/` của dự án đích; chỉ thay thế các thư mục skill đã biết do `story-setup` quản lý này (khi `status: safe` thì dọn trước các tệp cũ nguồn đã xóa trong từng thư mục đã biết theo `SKILL.md`), giữ nguyên các thư mục khác của người dùng. Bản sao dự án là bản chép trọn bộ skill, `agent references` chỉ dùng tiền tố chuẩn hiện tại là `skills/`.
2. Kết nối `.agents/skills`: nếu `target_cli` đồng thời có `antigravity` (hoặc `.agents/skills` đã là thư mục thật do Antigravity bảo trì), **bỏ qua việc tạo symlink** — thư mục thật do Antigravity hiện thực hóa sẽ được Reasonix quét gốc nhận diện bình thường, cấm đổi ngược thành symlink làm hỏng Antigravity. Các trường hợp POSIX còn lại tạo symlink tương đối `.agents/skills → ../skills` ở gốc dự án; nếu đã là symlink trỏ tới `skills/` thì giữ nguyên, nếu bị thư mục thường khác chiếm dụng thì không ghi đè và nhắc trong báo cáo cài đặt. Trên Windows chưa bật symlink thì bỏ qua, chuyển sang dùng `reasonix-plugin.json` ở gốc kho nguồn cài đặt để chạy `reasonix plugin install`.
3. Dùng `skills/story-setup/references/reasonix/AGENTS.md.tmpl` ghi vào `AGENTS.md` của dự án theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host reasonix`).
4. Ghi `target_cli` trong `.story-deployed` là `reasonix` hoặc tổ hợp đa nền tảng; với Reasonix, `references_dir` ghi `skills/story-setup/references/agent-references`.
5. Các mục cần nhắc trong báo cáo cài đặt xem mục "Báo cáo cài đặt bắt buộc nhắc" bên dưới.

## Xác minh

- Kiểm tra `AGENTS.md` có các mục định tuyến story skill của Reasonix và giải thích solo/direct fallback
- Kiểm tra 14 thư mục story skill trong `skills/` tồn tại, và mỗi `SKILL.md` đều đọc được
- Kiểm tra `.agents/skills` của dự án là symlink trỏ tới `skills/`, hoặc (khi cùng tồn tại với Antigravity) là thư mục thật chứa 14 skill hợp lệ; trên Windows không tạo symlink thì xác nhận chạy được `reasonix plugin install` từ kho nguồn cài đặt bằng `reasonix-plugin.json` ở gốc của nó
- Đối chiếu `skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con

## Báo cáo cài đặt bắt buộc nhắc

Reasonix hiện là skills-only; chưa triển khai Reasonix hooks/custom agents, rào chắn dàn ý trước khi viết bản thảo, nhắc commit và tự động nạp session/compact chỉ đóng vai trò ràng buộc mềm trong skill, các Skill liên quan đến Agent chuyên môn đi theo solo/direct fallback; có thể dùng `reasonix doctor capabilities` để kiểm tra việc phát hiện skill, sau khi triển khai nếu chưa hiện skills mới thì mở Reasonix session mới hoặc cài plugin gốc từ `reasonix-plugin.json` ở gốc kho nguồn cài đặt.

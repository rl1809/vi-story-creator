# Triển khai Web AI đa năng / Agent khác

Khi `target_cli` có chứa `generic`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/generic/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains generic story skill routing sections |
| repository `skills/{browser-cdp,story*}/` | `skills/{browser-cdp,story*}/` | story-setup managed for known skill names | replace known skill dirs only | 14 `SKILL.md` files exist; OpenClaw-compatible frontmatter |
| repository `skills/story-setup/references/agent-references/` | theo dòng trên sao chép trọn bộ skill, dòng này no-op | story-setup managed | không chép riêng | every reference resolves |

## Thuật toán triển khai Web AI đa năng / Agent khác

Đường dẫn đa năng hướng tới NarraFork, Web AI, Agent tự tùy chỉnh đọc được tệp dự án, chỉ triển khai `AGENTS.md` và `skills/` cục bộ trong dự án. Không triển khai hooks/agents gốc; việc kiểm tra thực hiện theo ràng buộc mềm trong skill, việc phân công đi theo solo/direct fallback.

1. Sao chép toàn bộ thư mục story skill chứa `SKILL.md` trong `skills/` hiện tại của kho (14 thư mục: `browser-cdp` và `story*`) tới `skills/{skill-name}/` của dự án đích; chỉ thay thế các thư mục skill đã biết do `story-setup` quản lý này (khi `status: safe` thì dọn trước các tệp cũ nguồn đã xóa trong từng thư mục đã biết theo `SKILL.md`), giữ nguyên các thư mục khác của người dùng. Bản sao dự án là bản chép trọn bộ skill, `agent references` chỉ dùng tiền tố chuẩn hiện tại là `skills/`.
2. Dùng `skills/story-setup/references/generic/AGENTS.md.tmpl` ghi vào `AGENTS.md` của dự án theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host generic`).
3. Ghi `target_cli` trong `.story-deployed` là `generic` hoặc tổ hợp đa nền tảng; với generic, `references_dir` ghi `skills/story-setup/references/agent-references`.
4. Các mục cần nhắc trong báo cáo cài đặt xem mục "Báo cáo cài đặt bắt buộc nhắc" bên dưới.

## Xác minh

- Kiểm tra `AGENTS.md` có các mục định tuyến story skill đa năng
- Kiểm tra 14 thư mục story skill trong `skills/` tồn tại, và mỗi `SKILL.md` đều đọc được
- Đối chiếu `skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con

## Báo cáo cài đặt bắt buộc nhắc

`generic` không triển khai hooks/custom agents riêng của nền tảng; các chặn cứng như rào chắn dàn ý, nhắc commit, nạp session/compact và phối hợp đa agent đều thực hiện theo ràng buộc mềm trong skill hoặc solo/direct fallback.

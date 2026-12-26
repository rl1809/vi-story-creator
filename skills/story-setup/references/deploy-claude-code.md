# Triển khai Claude Code

Khi `target_cli` có chứa `claude-code`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/templates/CLAUDE.md.tmpl` | `CLAUDE.md` | user+managed | managed block merge | contains story skill routing sections |
| `skills/story-setup/references/templates/hooks/` | `.claude/hooks/` | story-setup managed | recursive replace | `run-story-hook.sh`, `story_hook_cli.js`, `story_hook_core.js` exist; `node --check` cú pháp hợp lệ; `story_hook_core.js` là nguồn chuẩn dùng chung 5 nền tảng |
| `skills/story-setup/references/templates/rules/*.md` | `.claude/rules/*.md` | story-setup managed | replace | every rule contains `paths` frontmatter |
| `skills/story-setup/references/templates/agents/*.md` | `.claude/agents/*.md` | story-setup managed | replace | 7 agent files exist |
| `skills/story-setup/references/agent-references/` | `.claude/skills/story-setup/references/agent-references/` | story-setup managed | recursive replace (`--prune-orphans`) | all `agent-references/` refs resolve |
| `skills/story-setup/references/templates/settings-hooks.json` | `.claude/settings.local.json` | user+managed | replace managed registrations by stable hook identity | hook JSON valid; đăng ký matcher cũ đã di chuyển, mỗi lệnh mẫu hiện tại có đúng một bản, hook người dùng được giữ lại |
| `skills/story-setup/scripts/merge-hooks.js` | thực thi khi triển khai, không chép vào dự án | story-setup helper | execute (`--host claude`) | thay đăng ký story hook đã biết, giữ hooks/trường cấp cao nhất của người dùng, di chuyển v24→v25 và chạy lặp lại lũy đẳng |
| `skills/story-setup/scripts/copy-path-safety.js` | chạy trước mỗi bước sao chép đệ quy, không chép vào thư mục chuyên dụng của dự án | story-setup helper | execute | JSON chỉ cho phép sao chép khi `copy_allowed: true`; symlink cùng đối tượng no-op; dừng khi target nằm trong source |
| generated sentinel | `.story-deployed` | story-setup managed | replace | contains `agents_version`, `setup_skill_version`, `target_cli`, `resolver_strategy`, `references_dir` |

Nội dung `references/templates/hooks/`: `run-story-hook.sh` (trình khởi chạy thống nhất, dò Node.js 18+ và định tuyến 6 sự kiện hook Claude / 8 điểm gắn) + `story_hook_core.js` (bản cài đặt dùng chung cho lưới bản thảo / rào chắn dàn ý / phát hiện lỗ hổng / tính liên tục / dò commit, cùng một tệp với Codex/OpenCode/ZCode/Antigravity) + `story_hook_cli.js` (bộ chuyển đổi Node thống nhất của Claude Code và `analysis-input-guard`). Lưới an toàn bản thảo giới hạn ở PostToolUse Write/Edit; thao tác ghi bản thảo qua Bash như `cat>`/`tee` trên Claude chỉ chạy rào chắn trước khi viết.

## Triển khai CLAUDE.md

Ghi `CLAUDE.md` ở gốc dự án theo mục "Gộp chỉ dẫn dự án" của `SKILL.md`: `--host claude-code`, mẫu `references/templates/CLAUDE.md.tmpl`.

## Triển khai Hooks

- **Sao chép đệ quy toàn bộ cây thư mục**: trước tiên dùng `copy-path-safety.js --prune-orphans` để dọn các script cũ đã ngưng dùng (8 tệp `.sh` cũ và `lib/`), sau đó sao chép `skills/story-setup/references/templates/hooks/` vào `.claude/hooks/` trong dự án người dùng
- Cần cấp quyền thực thi cho `.claude/hooks/run-story-hook.sh` (`chmod +x`)
- Hook khi chạy phụ thuộc vào Node.js 18+ trong PATH (nếu thiếu Node, `session-start` sẽ nhắc cài đặt và fail-open)

## Triển khai Rules

- Đọc toàn bộ tệp `.md` trong `skills/story-setup/references/templates/rules/`
- Sao chép vào thư mục `.claude/rules/` của dự án người dùng

## Triển khai Agents

- Đọc toàn bộ tệp `.md` trong `skills/story-setup/references/templates/agents/`
- Sao chép vào thư mục `.claude/agents/` của dự án người dùng
- Tệp agent thuộc diện quản lý của `story-setup`, có thể ghi đè an toàn; chỉ ghi đè 7 agent của vi-story-creator này, agent riêng của tác giả trong thư mục được giữ nguyên
- Nội dung agent lấy Markdown Claude Code tại đây làm nguồn chuẩn, agent của các host khác đều chuyển đổi từ đây
- **Sau khi triển khai bắt buộc mở phiên mới**: agent chỉ được đăng ký lúc khởi động phiên; nội dung nhắc xem mục "Báo cáo cài đặt bắt buộc nhắc" bên dưới.

### Triển khai Agent References

- Chạy `copy-path-safety.js --prune-orphans` để dọn tệp đã ngưng dùng và thư mục con rỗng trước, sau đó sao chép đệ quy `skills/story-setup/references/agent-references/` (gồm cả thư mục con) tới `.claude/skills/story-setup/references/agent-references/`
- Kiểm tra: mọi tham chiếu `story-setup/references/agent-references/<file>.md` trong agent/reference đều tồn tại ở cả nguồn lẫn đích
- Sau khi triển khai, agent chỉ đọc `.claude/skills/story-setup/references/agent-references/` của skill này, cấm tham chiếu chéo sang skill khác hoặc duyệt đường dẫn lịch sử.

## Gộp đăng ký Hooks vào settings.local.json

Xem `.claude/settings.local.json` có tồn tại không: nếu có thì đọc cấu hình hiện có để gộp tiếp; nếu chưa có thì helper sẽ tạo tệp mới.

1. Xác nhận trên PATH có `node` (Node.js 18+); không khả dụng thì dừng, không tự viết tay hay rút gọn bước gộp.
2. Gọi `node "{thư-mục-skill-story-setup}/scripts/merge-hooks.js" --host claude --existing "{dự-án}/.claude/settings.local.json" --template "{thư-mục-skill-story-setup}/references/templates/settings-hooks.json" --output "{dự-án}/.claude/settings.local.json"`.
3. Helper sẽ gỡ bỏ toàn bộ đăng ký lịch sử của các hook `story-setup` đã biết, rồi nối thêm mẫu hiện tại; nhờ vậy matcher/timeout/if nâng cấp được theo phiên bản, đồng thời hook của người dùng nằm lẫn trong block cũ và các trường cấp cao nhất không xác định vẫn được giữ nguyên vẹn. Sau khi ghi hãy phân tích JSON, xác minh mỗi lệnh mẫu có đúng một bản, cấu hình người dùng vẫn còn, rồi chạy lại helper so sánh byte tệp để xác nhận tính lũy đẳng.

## Bổ sung dấu hiệu triển khai

- Ghi `references_dir` là `.claude/skills/story-setup/references/agent-references` (khi đa nền tảng thì ghép với các nền tảng khác bằng dấu phẩy).
- Đồng thời tạo tệp đánh dấu dùng một lần `.claude/.agents-pending-restart` (tệp rỗng là đủ). Hook `session-start` ở lần mở phiên kế tiếp sẽ dựa vào đó để xác nhận các agents đã được đăng ký cùng phiên mới và tự động xóa tệp này — dùng để xác nhận với người dùng rằng "việc khởi động lại đã có hiệu lực".

## Xác minh

1. Xác minh đăng ký hooks:
   - Kiểm tra trường hooks trong `.claude/settings.local.json` có đúng không (tất cả định tuyến qua `run-story-hook.sh`, đăng ký `.sh` độc lập bản cũ đã được dọn)
   - Kiểm tra `.claude/hooks/run-story-hook.sh` tồn tại và có quyền thực thi
   - Kiểm tra `.claude/hooks/story_hook_cli.js` và `.claude/hooks/story_hook_core.js` tồn tại và `node --check` đúng cú pháp
2. Xác minh đường dẫn rules:
   - Kiểm tra tệp quy tắc trong `.claude/rules/` tồn tại và có frontmatter `paths`
3. Xác minh agents:
   - Kiểm tra 7 tệp định nghĩa agent trong `.claude/agents/` tồn tại
4. Xác minh gói agent reference:
   - Đối chiếu `.claude/skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con, và đã dọn tệp đã ngưng dùng bị xóa ở nguồn theo `SKILL.md`
   - Kiểm tra mọi `story-setup/references/agent-references/<file>.md` đều phân giải được tới gói đã triển khai

## Báo cáo cài đặt bắt buộc nhắc

- **Nhắc khởi động lại (bắt buộc nổi bật, đặt ở mục đầu tiên của "Việc bạn cần làm thêm")**: lần triển khai này đã ghi `.claude/agents/`, nhưng các custom agent này chỉ được Claude Code đăng ký thành `subagent_type` khi "khởi động phiên". **Hãy mở một phiên Claude Code mới rồi mới bắt đầu viết**, nếu không trong phiên hiện tại khi `story-review` / `story-long-write` muốn gọi `story-architect`, `narrative-writer` v.v. sẽ gặp lỗi `subagent_type` không khả dụng và hạ cấp xuống solo (một góc nhìn duy nhất, mất phối hợp đa agent). Cách kiểm tra đã có hiệu lực chưa: trong phiên mới chạy `/story-review`, nếu mở đầu báo cáo mục "Lần này đã duyệt thế nào" ghi vài góc nhìn (duyệt đầy đủ hoặc duyệt rút gọn) tức là đã đăng ký thành công; nếu ghi "tôi tự duyệt một mình" nghĩa là vẫn ở phiên cũ hoặc chưa đăng ký.
- Sau khi khởi động lại có thể dùng `/story-long-write` hoặc `/story-short-write`

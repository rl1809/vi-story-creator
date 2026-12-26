# Triển khai Codex

Khi `target_cli` có chứa `codex`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/codex/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains Codex story skill routing sections |
| `skills/story-setup/scripts/generate-codex-agents.mjs` + `references/templates/agents/` | `.codex/agents/` | story-setup managed | generate then replace | 7 TOML agent files parse and contain `name`/`description`/`developer_instructions` |
| `skills/story-setup/references/codex/hooks/hooks.json` | `.codex/hooks.json` | user+managed | replace managed registrations by stable hook identity | hook JSON valid; all stale direct/launcher registrations removed, current 6 registrations present exactly once |
| `skills/story-setup/references/codex/hooks/{story_codex_hook.js,run-story-hook.sh,run-story-hook.cmd}` + `references/templates/hooks/story_hook_core.js` | `.codex/hooks/` tệp cùng tên | story-setup managed | replace (khi nâng cấp xóa `story_codex_hook.py` đã ngưng dùng) | bộ chuyển đổi, lõi dùng chung và launcher đầy đủ, không còn `story_codex_hook.py` đã ngưng dùng; lõi dùng chung lấy từ `templates/hooks/story_hook_core.js` |
| `skills/story-setup/scripts/merge-hooks.js` | thực thi khi triển khai, không chép vào dự án | story-setup helper | execute (`--host codex`) | thay các đăng ký được quản lý đã biết, giữ hooks của người dùng và các trường cấp cao nhất không xác định, kết quả lũy đẳng |
| `skills/story-setup/references/agent-references/` | `.codex/skills/story-setup/references/agent-references/` | story-setup managed | recursive replace (`--prune-orphans`) | all refs resolve |

## Triển khai Codex Agents

- Markdown Claude Code là nguồn chuẩn nội dung. Chạy `node "{thư-mục-skill-story-setup}/scripts/generate-codex-agents.mjs" --source "{thư-mục-skill-story-setup}/references/templates/agents" --dest "{dự-án}/.codex/agents"` để sinh tất định 7 tệp `.toml` khi triển khai (kiểm tra toàn bộ trước rồi phát hành nguyên tử, giữ các tệp không phải `.toml` của người dùng)
- Xác thực mọi TOML đều phân tích được và chứa đủ các trường bắt buộc của Codex: `name`, `description`, `developer_instructions`
- Các agent có nhiệm vụ chỉ đọc (`consistency-checker`, `story-explorer`) bắt buộc giữ `sandbox_mode = "read-only"`; `chapter-extractor` phải ghi tệp đầu vào lô nên không đặt sandbox chỉ đọc
- **Sau khi triển khai bắt buộc trust + mở phiên Codex mới** (nội dung báo cáo và quy tắc fallback xem mục "Báo cáo cài đặt bắt buộc nhắc" bên dưới); trước khi hooks được tin cậy trong `/hooks`, Codex sẽ bỏ qua trực tiếp (không báo lỗi cũng không nhắc nhở), bao gồm cả rào chắn dàn ý trước khi viết bản thảo; nếu lúc chạy trả về `unknown agent_type`, bên gọi bắt buộc hạ cấp solo/direct và báo cáo fallback.
- Chạy `copy-path-safety.js --prune-orphans` để dọn tệp đã ngưng dùng và thư mục con rỗng trước, sau đó sao chép đệ quy `skills/story-setup/references/agent-references/` (gồm cả thư mục con) tới `.codex/skills/story-setup/references/agent-references/`; chỉ dùng `.codex/skills/`, không duyệt đường dẫn lịch sử.

## Thuật toán gộp Codex hooks.json

Hook dự án Codex triển khai tới `.codex/hooks.json`; script chạy triển khai từ `references/codex/hooks/` (`story_codex_hook.js`, `run-story-hook.sh`, `run-story-hook.cmd`) và `references/templates/hooks/story_hook_core.js` vào `.codex/hooks/` (khi nâng cấp nếu còn sót `.codex/hooks/story_codex_hook.py` đã ngưng dùng thì xóa và ghi vào báo cáo). JSON chỉ phụ trách định vị gốc dự án và truyền event; việc dò môi trường chạy Node.js do launcher nền tảng xử lý thống nhất.

1. Định vị thư mục skill `story-setup` hiện tại, đọc `references/codex/hooks/hooks.json` làm mẫu hiện hành duy nhất, đọc `.codex/hooks.json` của dự án (chưa có thì coi như đối tượng rỗng).
2. Xác nhận trên PATH có `node` (Node.js 18+); không khả dụng thì dừng, không tự viết tay hay rút gọn bước gộp JSON.
3. Gọi `node "{thư-mục-skill-story-setup}/scripts/merge-hooks.js" --host codex --existing "{dự-án}/.codex/hooks.json" --template "{thư-mục-skill-story-setup}/references/codex/hooks/hooks.json" --output "{dự-án}/.codex/hooks.json"`. Helper này nhận diện ba loại danh tính quản lý là lệnh gọi thẳng cũ `story_codex_hook.py`, `run-story-hook.sh` và `run-story-hook.cmd` hiện tại, gỡ bỏ toàn bộ đăng ký quản lý đã biết rồi nối thêm mẫu hiện tại.
4. Giữ lại các hooks ngoài `story-setup`, khối matcher và các trường cấp cao nhất không xác định đã có của người dùng. Chạy lặp lại bắt buộc lũy đẳng; cấm chống trùng bằng cách nối thêm theo chuỗi `command` thô, nếu không lệnh gọi thẳng v17 sẽ đăng ký kép cùng launcher v18.
5. Sau khi ghi, phân tích JSON xác minh: số lệnh gọi thẳng cũ `story_codex_hook.py` là 0, 6 đăng ký của mẫu hiện tại mỗi cái xuất hiện đúng một lần, hook của người dùng và các trường cấp cao nhất không xác định vẫn còn. Sau đó nhắc người dùng: tầng `.codex/` của dự án cần được Codex tin cậy (trust), các command hook không phải managed còn cần review/trust trong `/hooks` thì mới chạy; trên Windows sẽ đi theo `commandWindows`, launcher tìm ngược từ thư mục hiện tại lên gốc dự án để định vị `.codex/hooks/`, thống nhất với hành vi thư mục lồng nhau của đường dẫn POSIX.

## AGENTS.md và dấu hiệu triển khai

- Ghi `references/codex/AGENTS.md.tmpl` vào `AGENTS.md` ở gốc theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host codex`).
- Ghi `target_cli` trong `.story-deployed` là `codex` hoặc tổ hợp đa nền tảng, `references_dir` ghi `.codex/skills/story-setup/references/agent-references`.

## Xác minh

- Kiểm tra `AGENTS.md` có các mục định tuyến story skill của Codex
- Kiểm tra 7 tệp định nghĩa agent `.toml` trong `.codex/agents/` tồn tại và phân tích được
- Kiểm tra `.codex/hooks.json` tồn tại và JSON hợp lệ, `command` trên Unix chỉ khởi chạy qua `run-story-hook.sh`, `commandWindows` trên Windows chỉ khởi chạy qua `run-story-hook.cmd`; không còn đăng ký gọi thẳng `story_codex_hook.py`
- Kiểm tra `.codex/hooks/story_codex_hook.js`, `story_hook_core.js`, `run-story-hook.sh`, `run-story-hook.cmd` tồn tại và `node --check` đúng cú pháp, trên đĩa không còn `.codex/hooks/story_codex_hook.py` đã ngưng dùng, launcher POSIX/Windows tìm được gốc dự án từ cwd lồng nhau
- Đối chiếu `.codex/skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con, và đã dọn tệp đã ngưng dùng bị xóa ở nguồn theo `SKILL.md`

## Báo cáo cài đặt bắt buộc nhắc

Codex cần tin cậy (trust) tầng cấu hình `.codex/` của dự án, và vào `/hooks` để review/trust các hook không phải managed — **trước khi tin cậy, Codex sẽ bỏ qua trực tiếp các hook này, rào chắn dàn ý trước khi viết bản thảo cũng không có hiệu lực và không báo lỗi**; khi tự động hóa bằng `codex exec` có thể thêm `--dangerously-bypass-hook-trust`; sau khi triển khai hãy mở phiên Codex mới để custom agents có hiệu lực; nếu môi trường chạy hiện tại vẫn trả về `unknown agent_type`, hãy hạ cấp solo/direct theo quy tắc fallback của từng skill.

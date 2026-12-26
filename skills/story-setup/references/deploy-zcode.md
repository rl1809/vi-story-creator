# Triển khai ZCode

Khi `target_cli` có chứa `zcode`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`. `references/zcode/` cung cấp AGENTS, 14 Commands, vai trò plugin, workspace config patch và Hook runner JSON nghiêm ngặt.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/zcode/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains ZCode `$story-*` routing and capability-based fallback |
| `skills/story-setup/references/zcode/agents/*.md` | đăng ký `agents` trong plugin manifest (không chép vào workspace) | plugin managed | plugin update | 7 vai trò chuyên môn cùng tên đã được đăng ký; chỉ có tệp không đồng nghĩa gọi được |
| repository `skills/{browser-cdp,story*}/` | `.zcode/skills/{browser-cdp,story*}/` | story-setup managed for known skill names | replace known skill dirs only | 14 `SKILL.md` files exist and satisfy ZCode frontmatter limits |
| `skills/story-setup/references/zcode/commands/` | `.zcode/commands/` | story-setup managed for known command names | replace known command files only | 14 commands have valid names/frontmatter |
| `skills/story-setup/references/zcode/hooks/story_zcode_hook.js` | `.zcode/hooks/story_zcode_hook.js` | story-setup managed | replace | Node syntax valid; hook contract tests pass |
| `skills/story-setup/references/templates/hooks/story_hook_core.js` | `.zcode/hooks/story_hook_core.js` | story-setup managed | replace | Node syntax valid; hook contract tests pass |
| `skills/story-setup/references/zcode/config.json.patch` | merge into `.zcode/config.json` | user+managed | merge by event+matcher+process args | JSON valid; xác minh theo nhánh loại trừ lẫn nhau của hooks ở bước 4 "Thuật toán triển khai ZCode" bên dưới — khi chưa cài plugin `vi-story-creator` thì `hooks.enabled=true`, chỉ gồm các sự kiện được hỗ trợ; khi đã cài plugin thì xác minh `.zcode/config.json` không chứa (hoặc đã gỡ) lô đăng ký hooks `vi-story-creator` này |

## Ranh giới Agent

**ZCode hỗ trợ subagent và vai trò plugin**: plugin `vi-story-creator` đăng ký bảy vai trò chuyên môn thông qua mục `agents` của manifest; sử dụng công cụ `Agent` của môi trường chạy hiện tại, tham số lấy schema của nó làm chuẩn. Đừng tạo `.zcode/agents/` hoặc sửa thư mục home người dùng: định nghĩa cấp người dùng chính thức và đăng ký plugin không phải cơ chế quét thư mục workspace. Cài độc lập Skills sẽ không tự động đăng ký vai trò plugin; khi thiếu vai trò hãy nhắc bật/cập nhật plugin `vi-story-creator`, vẫn không dùng được mới đi solo/direct. Căn cứ: [plugin](https://zcode.z.ai/en/docs/plugin), [subagents](https://zcode.z.ai/en/docs/subagents).

## Thuật toán triển khai ZCode

Dự án triển khai Skills, Commands, `AGENTS.md` và Hooks; không triển khai `.zcode/agents` hoặc `.zcode/rules`, vai trò plugin được đăng ký cùng việc cài đặt/cập nhật plugin.

1. Sao chép 14 thư mục chứa `SKILL.md` trong `skills/` hiện tại của kho tới `.zcode/skills/{skill-name}/`; chỉ thay thế các thư mục đã biết này (trước khi thay thế hãy dọn trước các tệp cũ nguồn đã xóa trong từng thư mục skill đã biết theo `SKILL.md`), giữ nguyên các Skills khác của người dùng. ZCode chỉ dùng tiền tố chuẩn hiện tại `.zcode/skills/` để tìm `agent references`, không duyệt các đường dẫn dự phòng lịch sử lúc chạy.
2. Sao chép `references/zcode/commands/*.md` tới `.zcode/commands/`; chỉ thay thế 14 lệnh trùng tên, giữ nguyên các Commands khác của người dùng.
3. Sao chép `references/zcode/hooks/story_zcode_hook.js` và `references/templates/hooks/story_hook_core.js` tới `.zcode/hooks/`.
4. Đọc `references/zcode/config.json.patch` và `.zcode/config.json` hiện có (nếu chỉ có `zcode.json` ở gốc, vẫn tạo `.zcode/config.json` để chứa Hooks dự án `vi-story-creator`, không sửa tệp gốc):
   - Giữ lại toàn bộ trường không xác định, MCP, plugins, skills/commands disable overrides của người dùng;
   - **Loại trừ lẫn nhau của hooks (tránh kích hoạt kép)**: nếu dự án này chạy qua plugin `vi-story-creator` đã cài (`hooks.json` của `.zcode-plugin/plugin.json` đã đăng ký toàn cục SessionStart/PreToolUse/PostToolUse), thì gỡ bỏ lô đăng ký hooks `vi-story-creator` đã biết này khỏi `.zcode/config.json` trước, giữ nguyên hooks của người dùng, rồi **bỏ qua** bước gộp hooks `config.json.patch` bên dưới để tránh cùng một sự kiện kích hoạt hai lần. Chỉ khi chưa cài plugin (clone trực tiếp / nhập thủ công references) mới gộp hooks. Nếu không chắc thì lấy tiêu chí "ZCode đã đăng ký bộ hooks này qua plugin này chưa"; skills/commands/tệp hook/AGENTS và các trường không phải hook của config đều triển khai bình thường ở cả hai nhánh.
   - Gộp hooks (chỉ khi chưa cài plugin): đặt `hooks.enabled: true`; nếu người dùng đã có `timeoutMs` lớn hơn thì giữ lại, không thì lấy giá trị mẫu; với SessionStart, PreToolUse, PostToolUse trong `hooks.events`, chống trùng rồi nối thêm theo `event + matcher + process command + args`; không sao chép PreCompact, PostCompact, SessionEnd, SubagentStop, Notification mà ZCode không hỗ trợ. Lưu ý: ZCode 3.7+ bỏ qua `hooks` trong `.zcode/config.json` cấp dự án (`config_project_hooks_ignored`), cần cài plugin hoặc gộp vào `~/.zcode/cli/config.json` cấp người dùng thì mới chạy lúc thực thi.
5. Ghi `references/zcode/AGENTS.md.tmpl` vào `AGENTS.md` ở gốc theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host zcode`).
6. Ghi `target_cli` trong `.story-deployed` là `zcode` hoặc tổ hợp đa nền tảng, `references_dir` ghi `.zcode/skills/story-setup/references/agent-references`. Không tạo `.claude/.agents-pending-restart` của Claude.
7. Kiểm tra các vai trò đăng ký thực tế của plugin hiện tại và báo cáo trung thực: khả dụng thì điều phối theo đúng tên vai trò; thiếu vai trò thì nhắc bật/cập nhật plugin rồi mở phiên mới, không dùng việc triển khai lại workspace để thay thế. Hook cần `node` khả dụng trong PATH.

Việc cài đặt plugin không đi qua thuật toán này: `.zcode-plugin/plugin.json` mở ra Skills/Commands/Hooks và bảy vai trò. Plugin Skills có độ ưu tiên thấp hơn `.zcode/skills` của workspace; sau khi nâng cấp bắt buộc chạy `story-setup` từ **bản sao plugin đã cập nhật** để ghi đè ảnh chụp cũ của dự án và khối quản lý AGENTS; khi bản setup cũ che khuất plugin hãy sao lưu và dời đi rồi triển khai lại theo [Hướng dẫn nâng cấp](../UPGRADING.md). **Hooks chỉ được đăng ký một bản**: khi có mặt plugin, lấy manifest làm nguồn đăng ký; lô đăng ký cùng loại của workspace được dọn theo bước 4.

## Xác minh

- Kiểm tra `AGENTS.md` ở gốc có định tuyến `$story-*`, rào chắn dàn ý và hạ cấp theo năng lực của ZCode, không chứa chỉ dẫn solo cố định
- Khi có mặt plugin, kiểm tra đăng ký thực tế của bảy vai trò chuyên môn; khi chỉ có Skills độc lập thì cho phép thiếu vai trò và báo cáo rõ ràng. Tài liệu vai trò đọc từ `.zcode/skills/story-setup/references/agent-references/` của workspace; không tạo thư mục agent dự án hay định nghĩa cấp người dùng
- Kiểm tra 14 Skills trong `.zcode/skills/` và 14 Commands trong `.zcode/commands/`, xác minh frontmatter và đặt tên
- Kiểm tra `.zcode/hooks/story_zcode_hook.js`, `.zcode/hooks/story_hook_core.js` tồn tại và `node --check` đạt
- Kiểm tra JSON `.zcode/config.json` và nhánh loại trừ lẫn nhau ở bước 4: khi chưa cài plugin thì enabled, sự kiện và đường dẫn process khớp mẫu; khi có mặt plugin thì không có lô đăng ký workspace này, giữ nguyên hooks người dùng. Không được gộp ngược hooks mẫu vào chỉ để qua bước kiểm tra
- Kiểm tra `.zcode/skills/story-setup/references/agent-references/` đầy đủ và mọi đường dẫn reference đều phân giải được
- Gọi SessionStart, PreToolUse deny/allow, PostToolUse bằng fixture, xác nhận khi không có phát hiện thì stdout rỗng, khi có đầu ra thì tuân thủ JSON nghiêm ngặt của ZCode

## Báo cáo cài đặt bắt buộc nhắc

Nêu rõ tình hình đăng ký vai trò thực tế: khi khả dụng thì full/lean điều phối theo vai trò cần thiết, chỉ khi thiếu vai trò hoặc công cụ mới hạ cấp; khi chưa cài plugin thì nhắc bật plugin (hoặc gộp `hooks` vào `~/.zcode/cli/config.json`) mới kích hoạt được hooks lúc chạy và 7 vai trò; Hook phụ thuộc vào `node` trong PATH. Sau khi triển khai mở phiên mới để làm mới tài liệu dự án; mô hình vai trò plugin kế thừa phiên chính và đặt `injectAgentsMd: false`, không chuyển inline hooks đơn vai trò của Claude sang, phạm vi ghi một tệp duy nhất của trợ lý phân tích truyện mẫu do nội dung vai trò ràng buộc, không cam kết cô lập cứng đường dẫn.

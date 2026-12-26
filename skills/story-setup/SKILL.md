---
name: story-setup
version: 1.3.19
description: "Triển khai và kiểm tra hạ tầng bộ công cụ viết tiểu thuyết mạng. Cung cấp tích hợp sẵn cho Claude Code / OpenCode / Codex / Google Antigravity / ZCode / OpenClaw / Reasonix; Web AI / Agent đa năng có thể dùng chế độ tệp skills + AGENTS.md. Cách kích hoạt: /story-setup, $story-setup, 'chuẩn bị viết truyện', 'dựng môi trường giúp tôi', 'cấu hình dự án viết', 'kiểm tra môi trường viết'."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-setup: Triển khai hạ tầng bộ công cụ viết tiểu thuyết mạng

Bạn chịu trách nhiệm triển khai bộ công cụ viết tiểu thuyết mạng vào thư mục dự án của người dùng: các CLI đã được tích hợp sẽ dùng hooks/agents/config chuyên biệt; NarraFork, Web AI, Agent tự tùy chỉnh v.v. dùng chế độ tệp đa năng.

**Giữ nguyên cấu hình của người dùng; các tệp được quản lý cập nhật theo danh sách, các tệp cùng bảo trì gộp theo khối quản lý.**

Thứ tự triển khai lần đầu cho tác giả: xác định môi trường chạy (host) hiện tại → xác nhận thư mục gốc dự án → triển khai theo host → nghiệm thu → báo cho tác giả bước tiếp theo. Tệp này ghi quy trình chung; danh sách triển khai, thuật toán, kiểm tra và gợi ý báo cáo của từng host xem tệp tương ứng ở Phase 2, **chỉ đọc đúng tệp của host mục tiêu lần này**.

## Chọn chế độ

- Tham số là `check`, hoặc người dùng chỉ yêu cầu kiểm tra triển khai, chẩn đoán môi trường, dò lỗi agent không khả dụng: đọc đầy đủ [references/diagnostics.md](references/diagnostics.md), chỉ kiểm tra và báo cáo theo quy trình trong đó; không đi vào quy trình triển khai bên dưới.
- Người dùng yêu cầu cài đặt, cập nhật hoặc sửa chữa: thực hiện quy trình triển khai bên dưới. Việc sửa chữa đã được người dùng cấp phép rõ ràng sau khi kiểm tra vẫn tuân theo quy tắc triển khai và gộp của tệp này cùng tệp triển khai host.

---

## Phase 1: Xác định host và dự án

**Tự kiểm tra thư mục tham chiếu trước**: lấy thư mục chứa tệp `SKILL.md` đang chạy làm chuẩn, liệt kê các thư mục con trong `references/` cùng cấp, đối chiếu xem 9 tên sau có đủ **và đều không rỗng** hay không — `agent-references`, `templates`, `opencode`, `codex`, `antigravity`, `zcode`, `openclaw`, `reasonix`, `generic`; các tệp cùng cấp `references/deploy-*.md` (8 tệp triển khai host), `scripts/agent-gen-utils.mjs`, `scripts/merge-hooks.js`, `scripts/generate-codex-agents.mjs`, `scripts/generate-opencode-assets.mjs`, `scripts/generate-antigravity-agents.mjs`, `scripts/deploy-antigravity-skills.js`, `scripts/merge-project-instructions.js` và `scripts/copy-path-safety.js` cũng bắt buộc phải tồn tại (việc triển khai host, gộp hooks/chỉ dẫn đa nền tảng, sinh tệp lúc triển khai cho Codex/OpenCode/Antigravity, hiện thực hóa Skills và kiểm tra an toàn sao chép đều phụ thuộc vào chúng). Nếu thiếu nghĩa là gói skill chưa cài đầy đủ, **dừng ngay lập tức, không ghi bất kỳ tệp triển khai nào**, trong báo cáo phân biệt rõ "thiếu thư mục", "thư mục rỗng" và "thiếu script hoặc tệp triển khai", rồi đưa hướng dẫn khắc phục: "Gói tài liệu tham chiếu story-setup chưa đầy đủ, thiếu {duong-dan}. Hãy cài lại vi-story-creator theo cách bạn đã cài (nếu cài qua dòng lệnh thì chạy lại `npx skills add vi-story-creator -y -g`, nếu cài qua marketplace / Plugin Management thì cài lại trong bảng điều khiển), rồi chạy lại `/story-setup` (hoặc `$story-setup`)."

> Tiêu chí phân biệt là "có `SKILL.md` hay không": chỉ xem thư mục `references/` cùng cấp với tệp `SKILL.md` đang chạy. `.claude/skills/story-setup/`, `.codex/skills/story-setup/` và `skills/story-setup/` của OpenCode trong dự án chỉ có `references/agent-references/`, không chứa `SKILL.md`, không phải thư mục thực thi và đừng dùng chúng để đối chiếu. Bản sao trong dự án của Antigravity / ZCode / OpenClaw / Reasonix / generic là bản chép trọn bộ skill, có sẵn `SKILL.md` và đủ 9 thư mục con nên cứ đối chiếu bình thường.

1. Kiểm tra thư mục hiện tại đã từng triển khai chưa (có tệp `.story-deployed` hay không)
   - `agents_version` thiếu, không phải số nguyên hoặc nhỏ hơn `51` → đánh dấu cần cập nhật, tiếp tục thực hiện lần triển khai hiện tại
   - `agents_version: 51` → dùng cách hỏi khả dụng của host để xác nhận có triển khai lại không; trong lời nhắc ghi rõ việc triển khai lại chỉ dùng **gói skill cục bộ hiện tại** để làm mới các tệp dự án, muốn lấy phiên bản mới của chính skill thì phải cập nhật vi-story-creator trước (`npx skills add` hoặc marketplace), rồi quay lại chạy lại
   - `agents_version` lớn hơn `51` → `story-setup` hiện tại cũ hơn bản triển khai trong dự án; dừng lại để tránh ghi đè hạ cấp, nhắc cập nhật vi-story-creator trước, không ghi bất kỳ tệp triển khai nào
   - Đồng thời đọc trường `target_cli`. **Dự án đã triển khai lấy giá trị trong sentinel làm chuẩn**: khi không rỗng (tổ hợp đa nền tảng ngăn cách bằng dấu phẩy giữ nguyên), các nền tảng đó cứ triển khai lại bình thường, không hỏi tác giả chọn lại nữa; bước 4 vẫn xác định host hiện tại: nếu xác định được và không nằm trong danh sách (tác giả đã đổi công cụ) → dùng cách hỏi khả dụng của host để hỏi "Thư mục này trước đây cài cho {tên host đã triển khai}, hiện bạn đang dùng {tên host hiện tại}, có muốn cài thêm luôn không?" ("Cài thêm luôn (khuyến nghị)" / "Chỉ cập nhật cái cũ"); chọn phương án đầu thì thêm vào `target_cli`; không xác định được thì không hỏi. Chỉ khi trường thiếu hoặc rỗng mới đi qua bước 4–6. Khi người dùng yêu cầu rõ ràng thêm/bớt nền tảng mục tiêu, dùng cách hỏi khả dụng của host để sửa trên giá trị hiện có và ghi giá trị mới vào sentinel.
   - `target_cli` không chứa `opencode`, nhưng trong dự án có `.opencode/plugins/story-hooks.ts` hoặc `.opencode/agents/` (khi triển khai đa nền tảng trước đó OpenCode từng bị chặn bởi cổng phiên bản) → dùng cách hỏi khả dụng của host hỏi có thêm lại OpenCode không; nếu chọn thêm lại thì qua mục "Điều kiện tiên quyết triển khai" trong [references/deploy-opencode.md](references/deploy-opencode.md) trước, đạt rồi mới ghi lại vào `target_cli`
2. Kiểm tra có thư mục tên truyện (thư mục chứa thư mục con `theo-doi/`, hoặc cấu trúc tùy chỉnh của người dùng) hay không
   - Có → nhận diện là dự án truyện dài, hiển thị thông tin dự án hiện tại
   - Không → nhận diện là dự án mới hoặc dự án truyện ngắn
3. Kiểm tra tệp `.active-book` có tồn tại không: tồn tại → hiển thị bộ truyện đang hoạt động; không tồn tại → bỏ qua
4. **Xác định host hiện tại (nếu tự xác định được thì không hỏi tác giả)**. Xem lần lượt, điều kiện nào chốt được trước thì dùng:
   - Môi trường chạy của chính bạn: system prompt, tên công cụ khả dụng hoặc cú pháp gọi skill đã cho thấy bạn đang chạy trong Claude Code, Codex, OpenCode, Google Antigravity (gồm CLI `agy`), ZCode, OpenClaw hoặc Reasonix;
   - Vị trí cài đặt của chính `SKILL.md` đang chạy có mang thư mục riêng của host (như `.claude/`, `.codex/`, `.zcode/`, `.gemini/`, `.openclaw/`, `.opencode/`);
   - Không xác định được (ví dụ AI bản web, Agent tự dựng, hoặc các tín hiệu trên mâu thuẫn nhau) → chỉ coi các dấu hiệu dự án ở bước 5 là ứng viên, chuyển sang bước 6 hỏi tác giả.
5. Xem trong dự án đã có dấu hiệu của những host nào:
   - `.claude/` hoặc `CLAUDE.md` → `target_cli = claude-code`
   - `opencode.json`, `opencode.jsonc` hoặc `.opencode/` → `target_cli = opencode`
   - `.codex/`, `.codex/config.toml`, `.codex/agents/`, `.codex/hooks.json`, hoặc đoạn Codex trong `AGENTS.md` → `target_cli = codex`
   - `.agents/hooks.json`, `.agents/agents/`, hoặc dấu hiệu Antigravity trong `.agents/rules/vi-story-creator.md` → `target_cli = antigravity`
   - `.zcode/`, `.zcode/config.json`, `zcode.json`, `.zcode/skills/`, `.zcode/commands/`, hoặc đoạn ZCode trong `AGENTS.md` → `target_cli = zcode`
   - `openclaw.json`, `.openclaw/`, hoặc đoạn OpenClaw trong `AGENTS.md` (dòng tiêu đề chứa `Bộ công cụ viết tiểu thuyết mạng (OpenClaw)`) → `target_cli = openclaw`
   - `.reasonix/`, `reasonix-plugin.json`, `REASONIX.md`, hoặc đoạn Reasonix trong `AGENTS.md` (dòng tiêu đề chứa `Bộ công cụ viết tiểu thuyết mạng (Reasonix)`) → `target_cli = reasonix`
   - Đoạn dùng chung trong `AGENTS.md` (dòng tiêu đề chứa `Bộ công cụ viết tiểu thuyết mạng (Agent đa năng / Web AI)`) → `target_cli = generic`
   - Khối quản lý `<!-- vi-story-creator:{host} BẮT ĐẦU` trong `CLAUDE.md` / `AGENTS.md` → `target_cli` có chứa host đó

   > Ba nhóm sau chỉ nhận dấu hiệu **loại trừ lẫn nhau** của từng nền tảng: `metadata.openclaw` trong `skills/*/SKILL.md` không dùng làm tín hiệu OpenClaw (cả 14 skill đều có, cả ba đường triển khai skills-only đều xuất ra `skills/` giống nhau); `.agents/skills/` dùng chung bởi Antigravity, Codex và Reasonix nên cũng không lấy riêng làm chuẩn.
6. Chốt `target_cli`:
   - Bước 4 xác định được host hiện tại → `target_cli` chính là nó. Khi dự án còn dấu hiệu của host khác, dùng cách hỏi khả dụng của host hỏi một câu dễ hiểu: "Thư mục này trước đây cũng đã cài công cụ viết cho {tên host khác}, lần này có cập nhật cùng luôn không?" Các lựa chọn: "Chỉ cài {tên host hiện tại} (khuyến nghị)" / "Cập nhật cùng". Nếu tác giả ngay từ đầu đã nói muốn cài nhiều nền tảng thì làm theo.
   - Không xác định được, dấu hiệu dự án chỉ khớp đúng một host → dùng cách hỏi khả dụng của host hỏi "Lần trước cài cho {tên host}, lần này vẫn là nó chứ?", nếu đúng thì dùng, nếu không thì hỏi theo ý tiếp theo.
   - Không xác định được, các trường hợp còn lại → dùng cách hỏi khả dụng của host hỏi: "Bạn đang trò chuyện với tôi trong phần mềm nào?" Các lựa chọn dùng tên sản phẩm kèm một câu giải thích: Claude Code (CLI / bản desktop của Anthropic), Codex (CLI của OpenAI), OpenCode, Google Antigravity (gồm CLI agy), ZCode, OpenClaw, Reasonix (CLI của DeepSeek), AI bản web hoặc công cụ khác (NarraFork, Agent tự dựng v.v.), dùng nhiều công cụ cùng lúc. Nếu công cụ hỏi không đủ chỗ cho tất cả lựa chọn, đặt những host đã xuất hiện trong dấu hiệu dự án lên trước, phần còn lại để tác giả ghi tên trực tiếp trong mục "Khác".
   - Chuyển câu trả lời của tác giả thành `target_cli` theo quy tắc: Claude Code → `claude-code`, AI bản web hoặc công cụ khác → `generic`, còn lại lấy tên sản phẩm viết thường; đa nền tảng là các mục đã chọn trong `claude-code,opencode,codex,antigravity,zcode,openclaw,reasonix,generic`.
7. **Xác nhận thư mục gốc dự án (thường không hỏi)**: thư mục gốc dự án chính là thư mục làm việc hiện tại. Chỉ khi thư mục hiện tại là thư mục home của người dùng, gốc ổ đĩa, thư mục hệ thống, hoặc chính là thư mục cài đặt/mã nguồn của gói skill này thì mới hỏi tác giả một câu ngắn gọn: "Cài công cụ viết vào thư mục nào? Thường là thư mục chứa bản thảo của bạn." Các trường hợp còn lại triển khai trực tiếp và ghi rõ vị trí cài đặt trong mục "Chi tiết triển khai" của báo cáo cài đặt.

## Phase 2: Triển khai hạ tầng

Phase 2 có tính lũy đẳng (idempotent): việc sao chép, ghi tệp và gộp trên từng host khi chạy lại cho kết quả nhất quán. Trong thư mục được quản lý chỉ ghi đè 14 skill, 7 trợ lý, hook và tệp quy tắc của riêng vi-story-creator, giữ nguyên tệp riêng của tác giả trong cùng thư mục; không ghi đè bản thảo, thiết lập, dàn ý, theo dõi và `.active-book`. Nếu bị gián đoạn do công cụ, quyền truy cập hoặc mạng thì cứ chạy lại từ đầu, không cần tự dọn tệp dở dang; các tệp trạng thái người dùng dạng `create only if absent` (xem cột Owner class trong danh sách) sẽ không bị ghi đè.

**Hai cột dùng thư mục gốc khác nhau**: `Source path` tính tương đối từ thư mục gói chứa `SKILL.md` hiện tại; `Target path` tính tương đối từ thư mục gốc dự án của người dùng. Trước mỗi bước sao chép đệ quy, hãy cụ thể hóa ký tự đại diện (wildcard) thành một cặp nguồn/đích duy nhất, rồi dùng `scripts/copy-path-safety.js` cùng cấp để kiểm tra (dùng `Path.resolve` / `realpath` đi theo symlink, khi cả hai bên tồn tại thì dùng `samefile` đối chiếu đối tượng hệ thống tệp, nếu đích nằm bên trong thư mục nguồn thì phán `target-descendant` và chặn lại; **chỉ so sánh chuỗi không được tính là kiểm tra**): khi `status: same` thì no-op cấm sao chép; chỉ khi `copy_allowed: true` mới được sao chép; các trạng thái bất thường khác thì dừng lại và báo cáo. Nếu không chạy được script thì bắt buộc dùng API hệ thống tệp làm đúng kiểm tra realpath, samefile và target-descendant giống hệt; không xác nhận được thì dừng.

**Dọn tồn dư tự lồng nhau và tệp đã ngưng dùng trong thư mục độc quyền trước khi triển khai**:
- Tồn dư tự lồng nhau: nếu `{.claude,.codex,.zcode}/skills/story-setup/references/agent-references/` và `skills/story-setup/references/agent-references/` ở gốc dự án bị dư thêm lớp `agent-references/`, cũng như `skills/story-setup/skills/`, hãy xóa nguyên đoạn đó và ghi vào báo cáo.
- Tệp đã ngưng dùng trong thư mục độc quyền: trước khi ghi đè `agent-references/` ở các nền tảng, `.claude/hooks/` và 14 thư mục `{.zcode/skills,skills}/{skill-name}/` đã biết của ZCode / OpenClaw / Reasonix / generic, chạy `node "{thư-mục-skill-story-setup}/scripts/copy-path-safety.js" --prune-orphans <thư-mục-nguồn> <thư-mục-đích>` (chỉ khi `status: safe` và đích không phải symlink mới xóa các tệp nguồn đã xóa cùng thư mục con rỗng, ghi `pruned` vào báo cáo; `same` thì không đổi gì; khi không có Node.js thì dọn thủ công theo cùng điều kiện an toàn). Khi nâng cấp Codex, nếu trên đĩa còn sót `.codex/hooks/story_codex_hook.py` đã ngưng dùng thì xóa luôn và ghi vào báo cáo. `agents/`, `rules/`, `commands/` và `skills/` cấp trên cùng chỉ ghi đè các mục vi-story-creator theo tên đã biết, không xóa tệp hoặc thư mục của người dùng cùng cấp.

### Step 1: Triển khai theo host

Với mỗi host trong `target_cli`, **đọc đầy đủ** tệp triển khai tương ứng, thực hiện lần lượt theo danh sách triển khai (kiểm tra được tự động) và thuật toán trong đó; không đọc tệp của host khác.

| `target_cli` | Tệp triển khai |
|---|---|
| `claude-code` | [references/deploy-claude-code.md](references/deploy-claude-code.md) |
| `opencode` | [references/deploy-opencode.md](references/deploy-opencode.md) (qua cổng phiên bản ở mục "Điều kiện tiên quyết triển khai" trước) |
| `codex` | [references/deploy-codex.md](references/deploy-codex.md) |
| `antigravity` | [references/deploy-antigravity.md](references/deploy-antigravity.md) |
| `zcode` | [references/deploy-zcode.md](references/deploy-zcode.md) |
| `openclaw` | [references/deploy-openclaw.md](references/deploy-openclaw.md) |
| `reasonix` | [references/deploy-reasonix.md](references/deploy-reasonix.md) |
| `generic` | [references/deploy-generic.md](references/deploy-generic.md) |

Khi triển khai đa nền tảng, nhiều host dùng chung `AGENTS.md` ở thư mục gốc, mỗi host chiếm một khối quản lý (xem mục "Gộp chỉ dẫn dự án" bên dưới); nếu một nền tảng bị điều kiện tiên quyết của riêng nó chặn lại (như cổng phiên bản OpenCode, Antigravity thiếu Node) thì xử lý theo quy định trong tệp triển khai của nền tảng đó, các nền tảng còn lại cứ triển khai bình thường.

### Step 2: Tạo dấu hiệu triển khai

- Chỉ tạo hoặc cập nhật `.story-deployed` (sentinel file) cho các mục tiêu đã triển khai thành công lần này; nếu tất cả mục tiêu đều dừng thì giữ nguyên dấu hiệu cũ, không tạo dấu hiệu mới.
- Ghi các trường sau (định dạng YAML `key: value`, do hook riêng của Claude/Codex/OpenCode/ZCode/Antigravity đọc):
  ```
  deployed_at: <date -u +"%Y-%m-%dT%H:%M:%SZ">
  agents_version: 51
  setup_skill_version: 1.3.19
  target_cli: claude-code (hoặc opencode, codex, antigravity, zcode, openclaw, reasonix, generic, hoặc tổ hợp bất kỳ)
  resolver_strategy: project-local-skill-reference
  references_dir: .claude/skills/story-setup/references/agent-references (Codex ghi .codex/skills/...; Antigravity ghi .agents/skills/...; ZCode ghi .zcode/skills/...; OpenCode / OpenClaw / Reasonix / generic ghi skills/...; đa nền tảng ngăn cách bằng dấu phẩy)
  ```
- Tệp này dùng cho `session-start` hook và các skill viết để phát hiện trạng thái triển khai, tránh nhắc lặp lại
- Tạo kèm các dấu hiệu bổ sung mà mục "Bổ sung dấu hiệu triển khai" trong tệp triển khai host yêu cầu (như dấu hiệu xác nhận khởi động lại của Claude Code)

## Phase 3: Xác minh cài đặt

Ở chế độ chỉ kiểm tra, tái sử dụng mục 1–2, bỏ qua mục 3, và các mục con yêu cầu thực sự chạy hook hoặc ghi fixture được đổi sang chỉ kiểm tra tĩnh (tệp tồn tại, cú pháp hợp lệ, các mục đăng ký đầy đủ), không chạy hook có thao tác ghi vào dự án và không tạo dấu hiệu triển khai.

1. Với mỗi host trong `target_cli`, thực hiện mục "Xác minh" trong tệp triển khai của nó.
2. Xác minh dấu hiệu triển khai:
   - Kiểm tra `.story-deployed` tồn tại, đủ trường, số phiên bản khớp với khối trường ở Step 2
3. Xuất báo cáo cài đặt. Người đọc là tác giả không rành lập trình, viết theo thứ tự sau:
   - **Đầu tiên viết "Bây giờ bạn có thể làm gì"**: dùng ngôn ngữ viết truyện liệt kê những việc thực sự dùng được sau lần triển khai này (như "Có thể mở truyện mới, viết tiếp: gõ `/story-long-write` hoặc `$story-long-write`", "Có thể phân tích một truyện mẫu"); nếu nền tảng có giới hạn thì diễn đạt trung thực (như "Trong công cụ này việc duyệt bản thảo do một mình tôi thực hiện, không có trợ lý phân công").
   - **Tiếp theo viết "Việc bạn cần làm thêm"**: từng gạch đầu dòng làm theo được ngay, như "Mở một phiên trò chuyện mới", "Trong Codex mở `/hooks`, tin cậy vài mục của vi-story-creator", "Cài Node trước"; không có thì ghi "Không cần thao tác thêm". Hai đoạn này không xuất hiện tên script, tên trường, tên trạng thái hay đường dẫn tệp; nội dung trong mục "Báo cáo cài đặt bắt buộc nhắc" của từng tệp triển khai host hãy diễn giải dễ hiểu vào hai đoạn này trước.
   - **Cuối cùng là mục ngắn "Chi tiết triển khai"**: cài ở thư mục nào, các tệp đã triển khai, cấu hình đã gộp, các đường dẫn tồn dư đã xóa, tóm tắt mà tệp triển khai host yêu cầu (như cấu hình mô hình OpenCode) và nguyên nhân kỹ thuật, đặt ở cuối báo cáo.

---

## Biến giữ chỗ trong mẫu

Chỉ thay `{tên-dự-án}`: dùng tên truyện hoặc tên dự án tác giả cung cấp, nếu chưa cung cấp thì dùng tên thư mục hiện tại, bỏ dấu ngoặc nhọn. Các cách viết ngoặc nhọn khác trong mẫu (như `{ten-truyen}/chuong/`) biểu thị "thư mục của một bộ truyện bất kỳ", giữ nguyên.

## Gộp chỉ dẫn dự án (CLAUDE.md / AGENTS.md)

Mỗi host chiếm một khối quản lý trong tệp chỉ dẫn dự án: từ `<!-- vi-story-creator:{host} BẮT ĐẦU … -->` đến `<!-- vi-story-creator:{host} KẾT THÚC -->` (marker khối được `merge-project-instructions.js` quản lý), bên trong khối là mẫu đã render; Claude Code ghi `CLAUDE.md`, các host còn lại dùng chung `AGENTS.md` ở gốc. Dùng Node.js chạy:

```text
node "{thư-mục-skill-story-setup}/scripts/merge-project-instructions.js" --host {host} --template {tệp-mẫu-host-đó} --existing {tệp-chỉ-dẫn-dự-án} --output {tệp-chỉ-dẫn-dự-án} --project-name {tên-dự-án}
```

Quy tắc (nếu không chạy được script thì gộp thủ công theo đúng quy tắc này):
1. Tệp không tồn tại hoặc rỗng → chỉ ghi khối này.
2. Đã có khối của host này → thay nguyên khối; văn bản ngoài khối và khối của host khác không động một chữ.
3. Chưa có khối của host này, nhưng ngoài khối có dòng tiêu đề bản cũ (`Bộ công cụ viết tiểu thuyết mạng`, triển khai cũ) → xóa dòng tiêu đề cũ của host này, lời dẫn và các mục trùng tên với mẫu (gồm mục "Quy tắc cộng tác" đã ngưng dùng; các mục "Bảng định tuyến Skill", "Cấu trúc tệp", "Ràng buộc viết lách" chỉ xóa khi nội dung có dấu vết vi-story-creator), rồi ghi khối này tại đúng vị trí đó; các mục của riêng tác giả được giữ ngoài khối. Khi đã có khối của host khác và ngoài khối không có dòng tiêu đề cũ, chỉ xóa các mục riêng của host này (như "Quy ước dự án Codex").
4. Không thuộc các trường hợp trên → nối thêm khối này vào cuối tệp.

Ghi tên các mục cũ mà script xuất ra vào mục "Chi tiết triển khai" trong báo cáo cài đặt.

---

## Tài liệu tham chiếu

| Tệp | Mục đích |
|------|------|
| references/deploy-*.md | 8 tệp triển khai host: danh sách triển khai, thuật toán, xác minh và nhắc nhở báo cáo cài đặt của từng host, theo Phase 2 Step 1 chỉ đọc tệp của host mục tiêu |
| [references/diagnostics.md](references/diagnostics.md) | Chế độ chỉ kiểm tra |
| UPGRADING.md | Viết cho tác giả: phiên bản nào cần chạy lại, dữ liệu cũ nào cần di chuyển |

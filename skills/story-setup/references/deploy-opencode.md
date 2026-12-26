# Triển khai OpenCode

Khi `target_cli` có chứa `opencode`, Phase 2 của `SKILL.md` đọc đầy đủ và thực hiện lần lượt tệp này. Kiểm tra đường dẫn, chạy lại lũy đẳng, dọn tồn dư, dấu hiệu triển khai, biến giữ chỗ trong mẫu, gộp chỉ dẫn dự án và báo cáo tuân theo quy tắc chung của `SKILL.md`.

## Điều kiện tiên quyết triển khai (thực hiện trước mọi dòng OpenCode trong bảng dưới)

Chỉ tích hợp OpenCode 2.x: bộ nạp plugin của 1.x không đọc được `story-hooks.ts`, chỉ ghi một dòng log rồi vẫn chạy bình thường khiến rào chắn viết bản thảo vắng mặt suốt phiên; 1.x cũng không nhận quy tắc `permissions:` của agents khiến các agent chỉ đọc (`consistency-checker`, `story-explorer`) có được quyền ghi tệp và shell. Cổng phiên bản áp dụng fail-closed.

1. Chạy `opencode --version`, lấy số phiên bản `chính.phụ.bản-vá` đầu tiên:
   - Phiên bản chính ≥ 2 → tiếp tục
   - Phiên bản chính < 2 → dừng triển khai OpenCode (các target khác chạy bình thường), báo người dùng nâng cấp lên 2.x trước (chạy `npm rm -g opencode-ai` trước, sau đó `npm i -g @opencode/cli` hoặc `curl -fsSL https://opencode.ai/v2/install | bash`), cài xong chạy lại `story-setup`
   - Lệnh không khả dụng hoặc không phân tích được phiên bản → cũng dừng triển khai OpenCode, nhờ người dùng tự chạy `opencode --version` trong terminal của họ: chỉ khi người dùng xác nhận trong hội thoại là hiển thị 2.x mới tiếp tục; nếu là 1.x xử lý như mục trên
   - Khi dừng triển khai OpenCode: nếu target chỉ có `opencode` thì không ghi, không cập nhật `.story-deployed` (cái có sẵn giữ nguyên, không tăng `agents_version`), và không ghi bất kỳ tệp OpenCode nào; nếu đa target thì các nền tảng khác triển khai bình thường, `target_cli` ghi vào không chứa `opencode`; mục "Bây giờ bạn có thể làm gì" của báo cáo cài đặt chỉ ghi các nền tảng đã cài được, mục "Việc bạn cần làm thêm" diễn giải dễ hiểu rằng lần này OpenCode chưa cài được kèm lý do (như phiên bản quá cũ), sau khi nâng cấp chạy triển khai lại thì chọn thêm lại
2. Plugin do OpenCode tự phát hiện và nạp `.opencode/plugins/*.ts`, không ghi vào `opencode.json`. Nếu ở gốc dự án đã có `opencode.json` / `opencode.jsonc`, hãy xóa các mục trỏ tới `.opencode/plugins/story-hooks.ts` trong mảng `plugin`, `plugins` của nó (do bản triển khai cũ để lại; 2.x loại bỏ đường dẫn tệp đơn lẻ và cảnh báo), nếu mảng rỗng thì xóa luôn khóa đó, phần nội dung còn lại giữ nguyên.

## Danh sách triển khai (kiểm tra tự động được)

| Source path | Target path | Owner class | Merge mode | Validation check |
|-------------|-------------|-------------|------------|------------------|
| `skills/story-setup/references/opencode/AGENTS.md.tmpl` | `AGENTS.md` | user+managed | managed block merge | contains story skill routing sections |
| `skills/story-setup/scripts/generate-opencode-assets.mjs` + `references/templates/agents/` | `.opencode/agents/` & `.opencode/commands/` | story-setup managed | generate then replace | 7 agent files + 14 command files exist (trước khi replace hãy lưu tạm `model:` hiện có theo mục "Giữ cấu hình mô hình hiện có" bên dưới để tránh ghi đè mô hình người dùng đã cấu hình) |
| `skills/story-setup/references/opencode/plugin.ts` | `.opencode/plugins/story-hooks.ts` | story-setup managed | replace | TypeScript plugin file exists |
| `skills/story-setup/references/templates/hooks/story_hook_core.js` | `.opencode/plugins/lib/story_hook_core.js` | story-setup managed | replace | Node syntax valid; nguồn chuẩn dùng chung; được `story-hooks.ts` import |
| repository `skills/story-setup/references/agent-references/` | `skills/story-setup/references/agent-references/` | story-setup managed | replace | every reference resolves |
| `skills/story-setup/references/opencode/pre-commit.sh` | `.git/hooks/pre-commit` | user+managed | append or create | file exists and is executable; nếu có khối marker thì thay nội dung khối, không có thì dò vị trí `exit 0` để chèn thông minh |

## Các bước triển khai

1. **Lưu tạm cấu hình mô hình hiện có trước**: thực hiện mục "Giữ cấu hình mô hình hiện có" trong phần "Cấu hình mô hình Agent" bên dưới trước rồi mới làm bước 2 replace. Ghi đè trước sẽ làm mất mô hình người dùng đã cấu hình.
2. Chạy `node "{thư-mục-skill-story-setup}/scripts/generate-opencode-assets.mjs" --opencode-dir "{dự-án}/.opencode"` để sinh tất định 7 tệp `.opencode/agents/*.md` và 14 tệp `.opencode/commands/*.md` từ `references/templates/agents/`.
3. Sao chép `references/opencode/plugin.ts` tới `.opencode/plugins/story-hooks.ts`, `references/templates/hooks/story_hook_core.js` tới `.opencode/plugins/lib/story_hook_core.js`, gộp `references/opencode/pre-commit.sh` vào `.git/hooks/pre-commit` theo dòng trong danh sách.
4. Dọn trước các tệp cũ nguồn đã ngưng dùng trong `skills/story-setup/references/agent-references/` theo `SKILL.md` (khi `status: safe`), rồi sao chép bộ `agent references` hiện tại. OpenCode chỉ dùng tiền tố chuẩn hiện tại là `skills/`, không duyệt các đường dẫn dự phòng lịch sử lúc chạy.
5. Ghi `references/opencode/AGENTS.md.tmpl` vào `AGENTS.md` ở gốc theo mục "Gộp chỉ dẫn dự án" của `SKILL.md` (`--host opencode`).
6. Thực hiện các bước còn lại trong mục "Cấu hình mô hình Agent".
7. Ghi `references_dir` trong `.story-deployed` là `skills/story-setup/references/agent-references` (khi đa nền tảng thì ghép với các nền tảng khác bằng dấu phẩy).

## Cấu hình mô hình Agent

> Khi subagent không chỉ định `model:`, nó sẽ kế thừa mô hình chính, khiến các trợ lý chi phí thấp cũng tiêu tốn hạn mức mô hình chính; hãy giữ/cấu hình mô hình theo bậc qua 4 bước sau.

1. **Lưu tạm cấu hình mô hình hiện có trước (bắt buộc trước khi replace `.opencode/agents/`)**: quét các tệp `.opencode/agents/*.md` hiện có, ghi lại trường `model:` cấp cao nhất hiện tại của từng agent. Khi lấy danh sách thất bại, hết thời gian chờ hoặc người dùng chọn "Giữ mô hình hiện tại", dùng bộ nhớ tạm này điền lại; nếu replace đã xảy ra trước làm bộ nhớ tạm rỗng thì xử lý như triển khai mới hoàn toàn và ghi chú trong báo cáo "Không giữ lại được cấu hình mô hình lần trước".
2. **Lấy và phân bậc các mô hình khả dụng (timeout 60s, quá hạn thử lại 1 lần)**: ưu tiên chạy tại gốc dự án `opencode api model.list -H "x-opencode-directory:<đường-dẫn-tuyệt-đối-gốc-dự-án>"` (lấy `providerID/id`, `cost[]`, `limit.context` từ `data[]`), không khả dụng thì lùi về `opencode models` (mỗi dòng `provider/model`). Vẫn thất bại thì dùng bộ nhớ tạm ở bước 1 điền lại `model:`, bỏ qua tương tác và đưa hướng dẫn thủ công trong báo cáo.
   - **Ưu tiên phân bậc theo chi phí**: khi có `cost[]`, xếp từ đơn giá thấp tới cao thành 3 bậc thấp/trung/cao (mô hình miễn phí `cost=0` xếp bậc thấp, không nhìn từ tiếp thị trong tên như `ultra-free`), mục không có thông tin chi phí vẫn đưa vào danh sách ứng viên.
   - **Lùi về phân bậc theo từ khóa** (báo cáo ghi `Căn cứ phân bậc: từ khóa (heuristic)`): lấy phần sau dấu `/` cuối của ID rồi tách đoạn theo `-`, `.`, `_` để khớp chính xác (không phân biệt hoa thường, khớp nhiều thì lấy bậc cao nhất, cùng bậc ưu tiên anthropic/openai/google/deepseek, mục chưa khớp liệt kê làm gợi ý bổ sung):
     - Bậc thấp (`haiku`/`flash`/`mini`/`nano`/`lite`) → `chapter-extractor`, `story-explorer`
     - Bậc trung (`sonnet`/`plus`) → `consistency-checker`, `story-researcher`, `character-designer`
     - Bậc cao (`opus`/`pro`/`ultra`/`max`) → `story-architect`, `narrative-writer`
3. **Tương tác từng bậc (bậc thấp → bậc trung → bậc cao)**: mỗi bậc dù có 0 ứng viên hay không đều dùng cách hỏi khả dụng của host để xác nhận tương tác (tối đa liệt kê 5 ứng viên, quá giới hạn nhắc nhập tùy chỉnh; trong câu hỏi chỉ dùng tên vai trò dễ hiểu với tác giả, cấm xuất hiện tên agent nội bộ):
   - Bậc thấp: "Trợ lý phân tích truyện mẫu và nhân viên tra cứu tư liệu chỉ lật tìm và tóm tắt, chọn mô hình nào cho chúng? Loại rẻ là đủ dùng." (0 ứng viên thì nhắc sẽ dùng mô hình chính, chi phí hơi cao)
   - Bậc trung: "Người soát lỗi, thiết kế nhân vật và nghiên cứu tư liệu phụ trách đối chiếu logic xuyên chương, xây dựng thiết lập nhân vật và tổng hợp tư liệu, chọn mô hình nào cho chúng?" (0 ứng viên thì nhắc có thể dùng mô hình chính hoặc tự nhập/chọn từ mục chưa phân bậc)
   - Bậc cao: "Người viết bản thảo và tổng đạo diễn lập dàn ý, điều phối cả bộ truyện trực tiếp quyết định chất lượng bản thảo, chọn mô hình nào cho chúng?" (nếu mô hình tạm của người viết rơi vào bậc thấp/trung thì nhắc đổi sang bậc cao; 0 ứng viên thì nhắc sẽ dùng mô hình chính)
   - Lựa chọn cho mỗi bậc: ứng viên `provider/model-id`, "Nhập tùy chỉnh" (một dòng không chứa ký tự điều khiển, phải khớp `^[A-Za-z0-9._-]+/[A-Za-z0-9._:+-]+$`; bậc cao nhắc không dùng mô hình bậc thấp), "Giữ mô hình hiện tại" (chỉ hiện khi bộ nhớ tạm không rỗng, ghi lại giá trị cũ), "Bỏ qua, dùng mô hình chính" (xóa tường minh, không ghi `model:`).
4. **Ghi trường `model:`**: trước dấu đóng `---` của frontmatter trong tệp `.opencode/agents/*.md` tương ứng, chèn hoặc thay thế `model: provider/model-id` dưới dạng **trường cấp cao nhất không thụt lề** (cấm chèn vào bên trong khối thụt lề `permissions:`; nếu chứa ký tự đặc biệt YAML thì thêm dấu ngoặc kép). Các bậc thất bại chưa đi qua tương tác thì dùng bộ nhớ tạm điền lại; nếu mô hình điền lại cho người viết thuộc bậc thấp/trung, nhắc đổi sang mô hình bậc cao trong mục "Việc bạn cần làm thêm".

## Xác minh

- Kiểm tra 7 tệp định nghĩa agent trong `.opencode/agents/` tồn tại, và frontmatter có chứa `mode: subagent` cùng danh sách quy tắc `permissions`
- Kiểm tra `.opencode/plugins/story-hooks.ts` có tồn tại không
- Kiểm tra `.opencode/plugins/lib/story_hook_core.js` tồn tại và `node --check` đạt (`story-hooks.ts` import tệp này, lấy từ nguồn chuẩn dùng chung duy nhất `templates/hooks/story_hook_core.js`; đặt trong thư mục con `lib/` để tránh OpenCode tự phát hiện plugin với `.opencode/plugins/*.js`, trong `lib/` không được đặt `index.*` / `server.*`)
- Kiểm tra 14 tệp command trong `.opencode/commands/` có tồn tại không
- Đối chiếu `skills/story-setup/references/agent-references/` theo đường dẫn tương đối của thư mục nguồn, gồm cả thư mục con
- Kiểm tra mảng `plugin`, `plugins` trong `opencode.json` / `opencode.jsonc` (nếu có) không còn mục trỏ tới `story-hooks.ts`
- Khi `opencode` khả dụng, chạy tại gốc dự án `opencode api plugin.list -H "x-opencode-directory:<đường-dẫn-tuyệt-đối-gốc-dự-án>"`, xác nhận mục có `id` là `vi-story-creator.story-hooks` mang `state.status` là `active` (lần gọi đầu có thể trả về danh sách rỗng, chờ vài giây thử lại)
- Kiểm tra `.git/hooks/pre-commit` tồn tại và có quyền thực thi (trên Windows bỏ qua kiểm tra quyền thực thi)
- Kiểm tra frontmatter của tệp agent trong `.opencode/agents/` phân tích được bằng YAML, `model:` (nếu có cấu hình) là giá trị vô hướng (scalar) cấp cao nhất hợp lệ, chứ không chỉ grep thấy chuỗi con `model:`

## Báo cáo cài đặt bắt buộc nhắc

- Sau khi triển khai hãy mở phiên OpenCode mới để agents, commands và plugin có hiệu lực.
- Khi đã chạy "Cấu hình mô hình Agent", xuất tóm tắt cấu hình mô hình trong mục "Chi tiết triển khai" (tên vai trò đứng trước, tên nội bộ trong ngoặc):
  ```
  Cấu hình mô hình Agent:
    Tổng đạo diễn (story-architect)        → <mô hình bậc cao> (provider/model-id)
    Người viết (narrative-writer)          → <mô hình bậc cao> (provider/model-id)
    Thiết kế nhân vật (character-designer) → <mô hình bậc trung> (provider/model-id)
    Soát lỗi (consistency-checker)         → <mô hình bậc trung> (provider/model-id)
    Nghiên cứu tư liệu (story-researcher)  → <mô hình bậc trung> (provider/model-id)
    Trợ lý phân tích (chapter-extractor)   → <mô hình bậc thấp> (provider/model-id)
    Tra cứu tư liệu (story-explorer)       → <mô hình bậc thấp> (provider/model-id)
  ```
- Khi tự động dò thất bại (không đọc được danh sách mô hình), trong mục "Việc bạn cần làm thêm" viết dễ hiểu:
  <!-- author-report -->
  ```md
  Lần này chưa đọc được danh sách mô hình khả dụng. Trợ lý đã cấu hình sẽ giữ nguyên mô hình cũ, trợ lý chưa cấu hình tạm dùng mô hình chính, chi phí có thể hơi cao. Muốn tiết kiệm thì nhắn tôi tên một mô hình rẻ hơn, tôi đổi giúp; người viết và tổng đạo diễn nên dùng mô hình tốt nhất của bạn.
  ```
  Mục "Chi tiết triển khai" chỉ để một dòng: mô hình ghi tại trường `model:` trong frontmatter của `.opencode/agents/{tên-agent}.md`, mô hình khả dụng xem bằng `opencode models`, bảng giá xem tại https://models.dev/.

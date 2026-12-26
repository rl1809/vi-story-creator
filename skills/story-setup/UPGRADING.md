# Hướng dẫn nâng cấp

## Phiên bản hiện tại

Phiên bản trợ lý 51 (v0.14.0). Với dự án đã có, sau khi cập nhật gói skill hãy chạy lại `/story-setup` tại thư mục gốc dự án (Codex dùng `$story-setup`, Antigravity dùng `/skills` hoặc gọi trực tiếp), rồi mở phiên trò chuyện mới.

- `setup_skill_version: 1.3.19`
- `agents_version: 51`

Nếu `.story-deployed` thiếu trường, hoặc `agents_version` không phải số nguyên hay thấp hơn 51, đều tính là cần cập nhật, chỉ cần chạy lại `story-setup`. Nếu `agents_version` trong dự án lớn hơn 51, nghĩa là gói skill trên máy cũ hơn dự án: hãy cập nhật vi-story-creator trước, đừng dùng gói cũ ghi đè. Chi tiết thay đổi từng phiên bản xem `CHANGELOG.md` ở thư mục gốc kho mã nguồn.

## Các bước nâng cấp

1. Cập nhật gói skill: nếu cài qua dòng lệnh thì chạy lại `npx skills add vi-story-creator -y -g`; nếu cài qua chợ plugin hoặc Plugin Management thì cập nhật trong bảng điều khiển.
2. Tại thư mục gốc dự án viết, chạy lại `/story-setup` (Codex dùng `$story-setup`).
3. Mở phiên trò chuyện mới để trợ lý và hook mới có hiệu lực; nếu Codex nhắc tin cậy hook thì vào `/hooks` bấm tin cậy.
4. Với truyện dài đang viết: xác nhận mỗi bộ truyện đều có `theo-doi/_tracking-state.json`. Nếu chưa có thì dựng lại theo mục "Di chuyển mô hình theo dõi" bên dưới, nếu không khi viết chương tiếp theo sẽ bị chặn.
5. Nếu kết quả phân tích truyện mẫu hoặc dàn ý chi tiết chương chưa đáp ứng định dạng hiện tại, hãy bổ sung đúng điểm thiếu theo nhắc nhở kiểm tra, không phân tích lại cả bộ truyện chỉ vì một mục thiếu.

## Thay đổi ở v0.14.0 (phiên bản trợ lý 51)

Kho mã nguồn đã đổi tên từ `vi-story-creator-claudecode` thành `vi-story-creator`. Hãy cập nhật theo các bước trên. Người dùng chỉ cài trong dự án hiện tại thì bỏ cờ `-g` ở cuối lệnh. Tên plugin và skill không đổi, bản thảo, thiết lập, dàn ý và bản ghi theo dõi đều không cần di chuyển.

## Thay đổi ở v0.13.5 (phiên bản trợ lý 50)

- Phiên bản này cập nhật trước cách kiểm tra phiên bản mới để chuẩn bị đổi tên kho.
- **Để dự án cũ tiếp tục nhận nhắc nhở cập nhật**: hãy cập nhật gói skill trước khi đổi tên, rồi chạy lại `/story-setup` (hoặc `$story-setup`) theo các bước trên và mở phiên mới. Như vậy khi Claude Code kiểm tra cập nhật sẽ theo được chuyển hướng của GitHub. Bản thảo, thiết lập, dàn ý và bản ghi theo dõi đều giữ nguyên chỗ cũ.

## Thay đổi ở v0.13.4 (phiên bản trợ lý 49, bắt buộc chạy lại story-setup sau khi cập nhật)

- **Tách vật lý truyện dài / truyện ngắn và tinh gọn đường dẫn nóng (hot path)**: tách vật lý quy tắc khử mùi AI, chiến lược Hook dùng chung 5 nền tảng và quy tắc đường dẫn lạnh (cold path) của trợ lý theo truyện dài và truyện ngắn; bổ sung các tệp tham chiếu được quản lý như `long-writer-rules.md`, `long-architect-rules.md`, `long-consistency-rules.md`, `signal-index.md`; cập nhật đồng bộ mẫu trợ lý viết, kiến trúc sư, thiết kế nhân vật và kiểm tra nhất quán, giúp giảm mạnh ngữ cảnh trên đường dẫn nóng.
- **Thông suốt 62 gói thể loại trên toàn chuỗi và nâng cấp hệ thống phân tích – lập dàn ý**: bước lập dự án hỗ trợ tùy chọn "gói thể loại phụ"; khâu dựng nhân vật, viết nháp, duyệt bản thảo và quét bảng xếp hạng kết nối toàn diện các lát cắt của 62 gói thể loại; khâu phân tích truyện dài/ngắn bổ sung chẩn đoán đồng trục 3 tầng "Mục tiêu × Đồng cảm × Bù đắp vị thế"; khâu lập dàn ý, đại tu và duyệt truyện dài áp dụng hệ thống 4 mức chi tiết và cắt chương theo nút biến đổi; Dashboard cục bộ nâng cấp giao diện Vi Story Creator và thêm làm mới thời gian thực SSE cùng nhấp đúp sửa trực tiếp tại chỗ.
- **Không cần di chuyển dữ liệu**: chạy lại `/story-setup` (ZCode cập nhật plugin trước) sẽ làm mới 7 trợ lý, thêm mới quy tắc cold path và Hook 5 nền tảng; bản thảo, thiết lập, dàn ý và theo dõi không cần di chuyển.

## Thay đổi ở v0.13.3 (phiên bản trợ lý 48, bắt buộc chạy lại story-setup sau khi cập nhật)

- **Gói thể loại mở rộng lên 62 gói và đổi sang đọc truyện để chọn gói**: 38 gói truyện dài, 24 gói truyện ngắn. Các gói thể loại cũ đã được chuẩn hóa sang bộ tên file tiếng Việt kebab-case.
- **Tách vai trò giữa duyệt bản thảo và khử mùi AI**: `/story-review` chỉ xem cốt truyện, nhân vật, khả năng giữ chân thương mại và tính nhất quán trước sau, không còn xếp loại câu chữ bề mặt; câu chữ bề mặt giao cho `/story-deslop`. Trợ lý kiểm tra nhất quán đổi sang dùng Sonnet.
- **Không cần di chuyển dữ liệu**: chạy lại `/story-setup` (ZCode cập nhật plugin trước) sẽ làm mới 7 trợ lý, 38 gói thể loại truyện dài và Hook của các nền tảng; bản thảo, thiết lập, dàn ý và theo dõi không cần di chuyển.

## Thay đổi ở v0.13.0 (phiên bản trợ lý 47, bắt buộc chạy lại story-setup sau khi cập nhật)

- **Mở rộng toàn bộ gói thể loại và hiệu chỉnh thực nghiệm**: gói thể loại truyện dài mở rộng lên 22 gói (thêm `dong-nhan-anime-nam.md`, `ngon-tinh-huyen-huyen-tien-hiep.md`, `quan-truong-thuong-chien-cong-so.md`, `nam-nien-dai-nong-thon.md`, `nu-nien-dai-quan-hon.md`, `nu-mat-the-thien-tai-tich-tru.md`), gói truyện ngắn mở rộng lên 14 gói (thêm `vuon-truong-thanh-xuan-tham-thich.md`, `tien-hiep-ky-ao.md`), toàn bộ 36 gói thống nhất định tuyến bí danh và lát cắt gốc; định tuyến truyện dài thống nhất bỏ qua gói dự phòng và ưu tiên dùng lát cắt `thiet-lap/van-phong.md` của chính bộ truyện.
- **Nâng cấp đồng bộ 7 mẫu trợ lý, 4 tệp quy tắc và chỉ dẫn 7 nền tảng**: trợ lý viết phần truyện ngắn tách khỏi sổ tay bút pháp truyện dài, dọn 7 trường cũ đã ngưng dùng, đồng bộ cắt cảnh cấp phân cảnh và bộ 3 chương mở đầu bốn động cơ; kiểm tra nhất quán và chỉ dẫn 7 nền tảng bổ sung hỗ trợ dàn ý chi tiết dải chương `dan-y/dan-y-chuong-A-B*.md`; Hook dùng chung 5 nền tảng `story_hook_core.js` và `check-degeneration.js` / `check-ai-patterns.js` đồng bộ giảm báo nhầm.
- **Không cần di chuyển dữ liệu**: chạy lại `/story-setup` (ZCode cập nhật plugin trước) để làm mới 7 trợ lý, 22 gói thể loại truyện dài, Hook 5 nền tảng và chỉ dẫn từng nền tảng, bản thảo và theo dõi hiện có không cần di chuyển.

## Thay đổi ở v0.12.0 (phiên bản trợ lý 46, bắt buộc chạy lại story-setup sau khi cập nhật)

- **Khép kín quy trình viết truyện dài/ngắn và tái cấu trúc gói thể loại**: viết truyện ngắn khép kín vào `SKILL.md` tự chứa và 12 gói thể loại (thêm `nien-dai-trong-sinh-va-mat.md`, `nam-do-thi-phan-kich.md`, `nao-dong-thiet-lap.md`, `truyen-ngan-tong-hop.md`); viết truyện dài khép kín vào 4 sổ tay quy trình nạp theo thời điểm (`flow-opening-plan.md`, `flow-outline.md`, `flow-drafting.md`, `flow-revision.md`) và 16 gói thể loại (`agent-references/genre-styles/`), nâng cấp đồng bộ mẫu trợ lý viết, kiến trúc sư và thiết kế nhân vật.
- **Phân luồng truyện dài/ngắn ở bộ kiểm tra, quy ước dấu câu và nâng cấp Hook 5 nền tảng**: `check-ai-patterns.js` và `normalize-punctuation.js` hỗ trợ `--mode=auto|long|short`, cả truyện dài và ngắn thống nhất giữ lại dấu gạch ngang `—`; Hook dùng chung 5 nền tảng `story_hook_core.js` (gồm Codex Stop Hook) hỗ trợ chế độ nhắc mềm cho truyện ngắn; tài liệu tham chiếu khử mùi và duyệt truyện nâng cấp đồng bộ (`deslop-guide.md`, `short-deslop.md`, tách luồng truyện ngắn thương mại và truyện ngắn nền tảng trả phí, mở rộng phủ truyện dài).
- **Tự động dọn tồn dư cũ và không cần di chuyển dữ liệu**: chạy lại `/story-setup` (ZCode cập nhật plugin trước) sẽ tự động dọn các tệp đã ngưng dùng trong `agent-references/` bản cũ (như 33 thẻ thể loại cũ và các tài liệu đã gộp), đồng thời làm mới mẫu 7 nền tảng và Hook 5 nền tảng; bản thảo, thiết lập, dàn ý và dữ liệu theo dõi hiện có đều tương thích ngược, không cần di chuyển.

## Thay đổi ở v0.11.0 (phiên bản trợ lý 45, bắt buộc chạy lại story-setup sau khi cập nhật)

- **Môi trường chạy Node.js 18+ không phụ thuộc ngoài và Hook dùng chung 5 nền tảng**: toàn bộ script lõi của skill và 5 host hỗ trợ Hook (Claude Code, Codex, OpenCode, Antigravity, ZCode) đều quy về Node.js 18+; Hook 5 nền tảng dùng chung `story_hook_core.js` (`.claude/hooks/` của Claude Code gom gọn còn `run-story-hook.sh` + `story_hook_cli.js` + `story_hook_core.js`, chạy lại tự dọn tệp `.sh` cũ và làm mới `.claude/settings.local.json`; Codex chuyển sang dùng `story_codex_hook.js`; `pre-commit` của OpenCode tái sử dụng lõi dùng chung). Python 3 chuyển sang tùy chọn (chỉ khi xuất ảnh PNG sơ đồ quan hệ nhân vật tùy chọn `render_relation_chart.py` ở khâu phân tích truyện dài mới cần); thiếu Node.js 18+ sẽ phát nhắc nhở ngay lúc bắt đầu phiên.
- **Tái cấu trúc phân tầng cổng kiểm soát (rào chắn cứng tất định + cổng mềm)**: trước khi viết bản thảo chỉ chặn khi có lỗi cứng như thiếu dàn ý chi tiết chương / dàn ý rỗng, thiếu dàn ý phần, thiếu hoặc hỏng `_tracking-state.json`; việc chương trước chưa commit hay nhắc mẫu câu chương trước chuyển sang nhắc mềm trước khi viết; quy tắc câu chữ khử mùi AI hạ xuống `review_required` (có thể viết lại hoặc kèm lý do `--ack` để cho qua), chỉ chặn cứng khi suy thoái / cắt cụt / dấu câu máy móc; thẻ trạng thái theo dõi (12 KiB) và nhật ký theo chương (3072B) chuyển sang nhắc mềm, thống nhất trần cứng 64 KiB; sửa tay tệp theo dõi mặc định báo `drift_warnings` chứ không chặn (chỉ `--strict` mới từ chối), và hỗ trợ `--allow-gap` commit nhảy chương; kiểm tra dàn ý chi tiết, ý tưởng truyện ngắn và bàn giao đổi sang hai luồng `hard_failures`/`soft_warnings` (thêm `--strict` mới nâng cảnh báo mềm thành thất bại).
- **Dọn dẹp và sửa lỗi ổn định**: ngưng dùng kho cảm hứng ba tầng đã đứt liên kết; Hook 5 nền tảng bổ sung nhắc `agents_version` hết hạn và bỏ qua nhận nhầm thư mục truyện trong `kho-phan-tich/` và `doi-chieu/`; Dashboard cục bộ sửa lỗi thư mục ẩn và kiểm tra ranh giới không gian làm việc. Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.5 (phiên bản trợ lý 44)

- Trợ lý viết, lập dàn ý, phân tích truyện mẫu, duyệt bản thảo cùng hook sau khi viết trên các nền tảng đã hiệu chỉnh theo truyện mạng thực tế: ngưỡng chặn mẫu câu cho truyện ngắn ~10 nghìn từ, kiểm tra suy thoái và cắt cụt, dấu ngoặc kép chuẩn, quy tắc duyệt bản thảo chi tiết và các trường dàn ý 0.10; phải chạy lại `story-setup` rồi mở phiên mới mới có hiệu lực.
- Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.4 (phiên bản trợ lý 43)

- Trợ lý viết, lập dàn ý, duyệt bản thảo và tài liệu tham chiếu đã hiệu chỉnh theo truyện mạng thực tế về viết thẳng cảm xúc, tính toán lợi hại, chuẩn hóa dấu câu và ngưỡng chặn khử mùi AI; hook sau khi viết ở các nền tảng đồng bộ phân cấp theo số lần trong một chương; khi triển khai lại còn dọn sạch tệp cũ đã ngưng dùng trong thư mục được quản lý; chạy lại `story-setup` rồi mở phiên mới mới có hiệu lực.
- Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.3 (phiên bản trợ lý 42)

- 7 trợ lý chuyên môn cùng tài liệu tham chiếu của chúng đã bỏ các đoạn lặp và giọng văn giáo trình, giữ nguyên toàn bộ mẫu đầu ra, bảng tra nhanh và ví dụ đúng/sai; chạy lại `story-setup` rồi mở phiên mới mới có hiệu lực.
- Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.2 (phiên bản trợ lý 41)

- Trợ lý viết, lập dàn ý, phân tích truyện mẫu, khử mùi AI cùng tài liệu tham chiếu được tinh chỉnh một vòng; cấu hình dự án và plugin cho Antigravity 2.0, ZCode 3.7+, OpenCode 2.x và Reasonix 2.57 cũng được cập nhật đồng bộ; chạy lại `story-setup` rồi mở phiên mới mới có hiệu lực.
- Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.1 (phiên bản trợ lý 40)

- Trợ lý lập dàn ý có thêm một tài liệu truy xuất chéo sách. Với dự án đã đăng ký từ 2 bộ truyện mẫu đối chiếu trở lên, cần chạy lại `story-setup` rồi mở phiên mới thì bước xuất dàn ý tập, dàn ý chi tiết chương và chốt thiết lập mới không bị dừng.
- Bản thảo, thiết lập và theo dõi không cần di chuyển.

## Thay đổi ở v0.10.0 (phiên bản trợ lý 39)

- Trợ lý viết, trợ lý lập dàn ý và quy tắc dự án cho truyện dài đều thay đổi; chạy lại `story-setup` rồi mở phiên mới mới có hiệu lực.
- Bản thảo, thiết lập và theo dõi không cần di chuyển. Dàn ý tập và dàn ý chi tiết chương của truyện cũ vẫn đọc viết bình thường, không bắt buộc chuyển đổi (nếu cần script chuyển định dạng một lần `convert_outline_format.py` năm xưa, có thể lấy từ tag `v0.10.5` của kho).
- Bộ nhớ tác giả chỉ dùng các mục bạn đã xác nhận. Thói quen viết đã ghi trước đó nhưng chưa xác nhận sẽ không còn hiệu lực; muốn giữ lại mục nào thì nói lại một lần.
- Dấu ba chấm bên trong ngoặc kép trong bản thảo không còn bị thay thế; có hiệu lực với cả truyện dài và truyện ngắn.

## Hướng dẫn nâng cấp v0.9.2 (phiên bản trợ lý 38)

- Thêm mới skill xuất bản tài liệu `story-publish`. Sau khi chạy lại `story-setup`, trong dự án mới có skill này (OpenClaw, Reasonix, chế độ đa năng sao chép vào `skills/` của dự án), lối vào "Tài liệu xuất bản" trong chỉ dẫn dự án, và lệnh `/story-publish` của OpenCode, ZCode.
- Bản thảo, thiết lập, theo dõi và bộ nhớ tác giả không cần di chuyển.

## Hướng dẫn nâng cấp v0.9.1 (phiên bản trợ lý 37)

- Sau khi cập nhật gói skill hãy chạy lại `story-setup` và mở phiên mới để trợ lý và hook bản mới có hiệu lực.
- Người dùng ZCode bắt buộc cập nhật và bật plugin `vi-story-creator` trước, rồi chạy `story-setup` từ **bản sao plugin đã cập nhật** để ghi đè ảnh chụp `.zcode/skills` trong dự án; không dùng `story-setup` cũ trong dự án để triển khai lại. Skills cài độc lập sẽ không đăng ký vai trò của plugin.
- Nếu ZCode vẫn dính ảnh chụp cũ của dự án, hãy di chuyển thư mục được quản lý `.zcode/skills/story-setup` ra khỏi `.zcode/skills` để sao lưu trước, rồi chạy `story-setup` từ plugin bản mới; sau khi triển khai xong thư mục đó sẽ được bản mới tạo lại. Không cần xóa các Skills khác của dự án.
- Người dùng Windows sau khi chạy lại sẽ được làm mới hook dự án, tránh tiếp tục dùng đầu vào bản cũ.

## Hướng dẫn nâng cấp v0.9.0 (phiên bản trợ lý 36)

- Mẫu của các trợ lý viết, kiến trúc sư, thiết kế nhân vật, kiểm tra nhất quán, tra cứu dữ liệu và nghiên cứu tư liệu đều đã thay đổi. Phương pháp lập dàn ý, mở đầu, nhân vật, thể loại và cảm xúc trong gói tài liệu tham chiếu được sắp xếp lại theo từng khâu sử dụng, bỏ đi vài tệp trùng lặp và lỗi thời; thủ pháp của trợ lý viết được đồng bộ với phương pháp khử mùi AI. Nếu không chạy lại, trợ lý cũ trong dự án sẽ đi tìm những tài liệu đã bị xóa.
- Chỉ dẫn dự án (`CLAUDE.md`, `AGENTS.md`) đổi thành mỗi công cụ lập trình một khối quản lý, từ `<!-- vi-story-creator:{tool} BẮT ĐẦU` đến `<!-- vi-story-creator:{tool} KẾT THÚC -->`. Lần chạy lại đầu tiên sẽ đổi đoạn vi-story-creator bản cũ thành khối quản lý, đoạn do chính bạn viết giữ nguyên ngoài khối; những lần sau chỉ thay nội dung trong khối. Khi nhiều công cụ dùng chung `AGENTS.md`, mỗi công cụ chiếm một khối, không ghi đè nhau.
- `.claude/rules/` của Claude Code đã bỏ các mục viết cứng gây xung đột với quy trình viết (bắt buộc móc câu đầu/cuối chương chọn từ loại cố định, mỗi chương bắt buộc đổi cảm xúc, ngưỡng cảnh báo số đoạn và số từ cố định); trường của dàn ý tập và dàn ý chi tiết chương lấy mẫu quy trình viết làm chuẩn, dàn ý cũ thiếu trường vẫn không bị chặn.
- Trợ lý kiểm tra nhất quán và tra cứu dữ liệu cũng xử lý được dự án truyện ngắn (`thiet-lap.md`, `dan-y-phan.md`, `ban-thao.md`). Khi trợ lý nghiên cứu tư liệu thấy cổng debug trình duyệt chưa mở, nó giao lại cho phiên chính để phiên chính hỏi bạn có muốn khởi động trình duyệt hay không.
- Định dạng dữ liệu của bản thảo, thiết lập, dàn ý, theo dõi và bộ nhớ tác giả không đổi, không cần di chuyển.
- Truyện dài đã import trước đây có phân đoạn cốt truyện trong dàn ý tập dạng bảng nên khi viết bản thảo không đọc theo từng phân đoạn cũ đó được. Viết tiếp chương mới không bị ảnh hưởng: viết chương N sẽ bổ sung phân đoạn mới theo kiểu thẻ phân đoạn trước. Nếu muốn viết lại các chương cũ từ bản import, hãy để `/story-long-write` đổi các phân đoạn cũ của tập đó sang thẻ phân đoạn trước.

## Nâng cấp từ v0.8.5 trở về trước

Chỉ cần chạy lại `story-setup` một lần là cài lên phiên bản hiện tại, không cần bù từng bản trung gian. Dưới đây là những thay đổi bạn sẽ gặp khi viết:

- Kiểm tra sau khi viết truyện dài cần Node.js 18+: khi thiếu Node chương đó không thể commit, cài xong chạy lại kiểm tra. Phân tích truyện dài chỉ cần Python 3 nếu dùng tính năng tùy chọn xuất ảnh PNG sơ đồ quan hệ nhân vật (`render_relation_chart.py`).
- Khi sửa chương đã commit, quy trình viết sẽ tạo bản nháp chỉnh sửa của chương đó trước rồi mới commit, không sửa trực tiếp tệp theo dõi.
- Dàn ý chi tiết chương có thể thêm một dòng "Khoảng số từ: 1800-2400", điền khoảng bạn muốn; không ghi thì dao động mặc định trên dưới. Dàn ý chi tiết và dàn ý tập cũ vẫn dùng bình thường, chỉ khi lập dàn ý mới mới bổ sung theo định dạng mới.
- Trước khi viết bản thảo, dàn ý chi tiết không được là vỏ rỗng (bỏ dấu `#` và khoảng trắng mà dưới 30 từ/ký tự sẽ bị chặn); chương đánh dấu `<!-- khử-mùi:bỏ-qua -->` sẽ không bị coi là có vấn đề vì dòng đánh dấu này.
- Quét bảng xếp hạng mỗi lần ghi vào thư mục mới `quet-bang/{ngay}/`, thư mục cũ không cần đụng tới.
- Sau khi đổi công cụ lập trình rồi chạy lại `story-setup`, hệ thống sẽ hỏi bạn có muốn cài luôn cho công cụ hiện tại không.
- Thư mục cũ `.claude/agent-memory/` trong dự án không còn dùng nữa, có thể xóa đi.

## OpenCode chỉ hỗ trợ 2.x (v0.7.11)

Từ OpenCode 2.0, công cụ phát hành trên gói npm `@opencode/cli` (`opencode-ai` dừng ở 1.x). Bản tích hợp này chỉ hỗ trợ 2.x: bộ nạp plugin của 1.x không đọc được `story-hooks.ts` bản mới, trên 1.x sẽ mất rào chắn bảo vệ khi viết bản thảo và lưới an toàn sau khi viết; 1.x cũng không nhận quy tắc `permissions:` của agents, agent chỉ đọc sẽ mất giới hạn quyền. `story-setup` sẽ dừng triển khai khi phiên bản là 1.x hoặc không xác định được.

1. Nâng cấp OpenCode: gỡ gói cũ trước `npm rm -g opencode-ai`, rồi `npm i -g @opencode/cli` (hoặc `curl -fsSL https://opencode.ai/v2/install | bash`), xác nhận `opencode --version` là 2.x. Cả hai gói đều cung cấp lệnh `opencode`, nếu không gỡ gói cũ trước thì trên PATH có thể vẫn là 1.x.
2. Sau khi cập nhật gói skill, chạy lại `story-setup` ở thư mục gốc dự án viết: thay thế `.opencode/plugins/story-hooks.ts` và `.opencode/agents/` (đổi sang danh sách quy tắc `permissions:` gốc của 2.x, trường `model:` đã cấu hình sẽ được giữ lại), và xóa đăng ký plugin `story-hooks` cũ khỏi `opencode.json` / `opencode.jsonc`.

## Di chuyển danh tính đóng gói plugin (bản sửa cùng phiên bản v0.7.9)

Thị trường Claude Code / ZCode đổi thành một plugin `vi-story-creator` duy nhất, khi đó gồm toàn bộ 13 Skills (từ v0.9.2 là 14). Việc di chuyển này bắt đầu từ bản sửa cùng phiên bản v0.7.9, người dùng còn dùng danh tính plugin cũ cần di chuyển thủ công; cài qua `npx skills` không cần di chuyển. Sao lưu dữ liệu plugin muốn giữ trước khi gỡ cài đặt; các thao tác dưới đây chỉ nhắm vào bản ghi plugin cũ, giữ nguyên dự án viết và tệp triển khai `story-setup`.

### Claude Code

1. Trước tiên liệt kê các plugin đã cài trong thư mục dự án viết bị ảnh hưởng, đối chiếu danh tính cũ thực tế theo `id` và `scope` trong bản ghi; bản ghi `project` / `local` thuộc về từng dự án riêng lẻ, nhiều dự án phải đối chiếu riêng từng nơi:

   ```bash
   claude plugin list --json
   ```

   Chỉ xử lý các ID cũ sau nếu thực sự có trong danh sách và có marketplace là `vi-story-creator-skills`:

   ```text
   browser-cdp@vi-story-creator-skills
   story@vi-story-creator-skills
   story-cover@vi-story-creator-skills
   story-deslop@vi-story-creator-skills
   story-import@vi-story-creator-skills
   story-long-analyze@vi-story-creator-skills
   story-long-scan@vi-story-creator-skills
   story-long-write@vi-story-creator-skills
   story-review@vi-story-creator-skills
   story-setup@vi-story-creator-skills
   story-short-analyze@vi-story-creator-skills
   story-short-scan@vi-story-creator-skills
   story-short-write@vi-story-creator-skills
   ```

2. **Trước khi làm mới catalog**, gỡ từng ID cũ thực tế tồn tại bằng đúng scope `user`, `project` hoặc `local` ban đầu trong danh sách. Ví dụ sau với plugin `story` ở user-scope:

   ```bash
   claude plugin uninstall story@vi-story-creator-skills --scope user --keep-data
   ```

   `--keep-data` giữ dữ liệu của danh tính plugin cũ đó, nhưng không di chuyển nó sang danh tính `vi-story-creator` mới. Nếu cùng một ID cũ xuất hiện ở nhiều scope thì chạy riêng cho từng scope.

3. Sau khi gỡ hết các danh tính cũ thực tế, làm mới catalog đã có; nếu máy chưa thêm catalog này thì thêm kho mã nguồn:

   ```bash
   claude plugin marketplace update vi-story-creator-skills
   # Chỉ khi catalog chưa tồn tại:
   claude plugin marketplace add https://github.com/rl1809/vi-story-creator
   ```

4. Cài bundle thống nhất ở scope ban đầu; nhiều scope thì cài riêng từng nơi:

   ```bash
   claude plugin install vi-story-creator@vi-story-creator-skills --scope user
   ```

5. Mở phiên Claude Code mới, dùng `/vi-story-creator:story-setup` hoặc `/vi-story-creator:story dashboard`. Tham khảo định dạng lệnh và manifest tại [tài liệu tham chiếu plugin Claude Code](https://code.claude.com/docs/en/plugins-reference).

### ZCode

Trong Plugin Management hãy gỡ các mục cũ bị ảnh hưởng, làm mới chợ plugin; khi cần hãy thêm lại kho này rồi cài một `vi-story-creator` duy nhất. Giữ nguyên tên chợ trong giao diện (`vi-story-creator-skills` hoặc `vi-story-creator-zcode`) để tránh cài trùng. Nếu không gỡ được, giữ bản sao lưu dữ liệu, kèm phiên bản ZCode và hiện tượng giao diện liên hệ hỗ trợ chính thức, không xóa sạch toàn bộ bộ nhớ đệm hoặc sửa tay JSON bộ nhớ đệm. Xem hướng dẫn sử dụng tại [tài liệu plugin ZCode](https://zcode.z.ai/en/docs/plugin).

## Thư mục lồng nhau dư ra trong dự án

Bản triển khai cũ có thể để lại thư mục lồng nhau trong dự án: `agent-references/agent-references/` (có thể nhiều tầng) hoặc `skills/story-setup/skills/`, nặng có thể làm đầy ổ đĩa. Bản triển khai mới sẽ từ chối sao chép kiểu này và tự động xóa phần tồn dư.

OpenClaw, Reasonix và chế độ đa năng đặt skill trong `skills/` của dự án, khi chạy lại sẽ thực thi bản skill cũ nằm trong dự án nên không tự dọn được: trước tiên xóa thủ công hai loại thư mục trên, rồi dùng gói skill đã cập nhật ghi đè lên 14 thư mục trong `skills/` của dự án.

## Di chuyển mô hình theo dõi (dự án truyện dài từ v0.7.2 trở về trước bắt buộc đọc)

Truyện dài theo dõi lấy `theo-doi/_tracking-state.json` làm chuẩn, do công cụ commit của quy trình viết ghi thống nhất; thẻ ngữ cảnh tiếp nối, nhật ký theo chương, ảnh chụp nhân vật, bảng phục bút và hai dòng thời gian đều do công cụ sinh lại toàn bộ, không sửa tay.

Cách nhận định và hệ quả:

| Tình huống | Biểu hiện |
|------|------|
| `theo-doi/_tracking-state.json` tồn tại và `check` đạt | Bình thường, không cần xử lý |
| Thiếu `_tracking-state.json` nhưng đã có bản thảo | Viết hằng ngày dừng lại; trên Claude Code, Codex, OpenCode, ZCode, Antigravity khi viết bản thảo sẽ bị hook chặn thẳng, các công cụ khác do quy trình viết tự dừng |
| Tồn tại nhưng tệp theo dõi tự sinh bị sửa tay | Mặc định `check` trả về exit 0 và xuất `drift_warnings`, nhắc hấp thụ thay đổi về lại JSON hoặc dựng lại (chỉ `--strict` mới báo lỗi từ chối) |

Việc di chuyển **không cần chạy lại phân tích cả bộ truyện**: bản thảo, `thiet-lap/`, `dan-y/`, `kho-phan-tich/` đều không bị ảnh hưởng, chỉ dựng lại `theo-doi/`. Chạy mục "Di chuyển dự án theo dõi cũ" của `/story-import`: đếm số chương trọn vẹn cuối cùng `N`, từ tệp theo dõi cũ và vài chương bản thảo gần nhất tổng hợp ra trạng thái hiện tại, dựng giao dịch khởi tạo `last_chapter=N` rồi chạy `tracking_commit.js init`. Tệp theo dõi cũ sẽ được chuyển nguyên vẹn vào `theo-doi/_luu-tru-theo-doi-cu/` để lưu trữ, không xóa và cũng không đọc nữa.

Cấu trúc đã ngưng dùng: `_tracking-meta.json`, `dong-thoi-gian/su-kien.json` và các tệp theo dõi cũ hơn không còn được sử dụng, `commit` và `check` gặp phải sẽ từ chối thẳng.

Sau đó khi viết, vẫn khuyến nghị commit theo dõi thông qua quy trình viết; nếu lỡ sửa tay tệp dẫn xuất thì theo nhắc nhở `drift_warnings` của `check` hấp thụ thay đổi về JSON, hoặc dùng commit chỉnh sửa của chương đó để dựng lại toàn bộ (khi cần chặn cứng sai lệch thì thêm `--strict`).

## Bộ nhớ tác giả hai cấp (dự án trước v0.7.11)

Bộ nhớ tác giả đổi từ "một không gian làm việc một bộ" sang hai cấp: `.story/tri-nho-tac-gia/` của không gian làm việc chỉ lưu mục toàn cục, thể loại, quy trình (mã `AP`), còn `.story/tri-nho-tac-gia/` trong thư mục mỗi bộ truyện lưu mục của bộ truyện đó (mã `BP`), bộ nhớ đi theo truyện khi lưu trữ và di chuyển. Đồng thời không còn suy diễn sở thích từ việc sửa đi sửa lại hay bản thảo hoàn thiện: `record` từ chối nguồn `repeated_correction` / `inferred_pattern`, các mục tồn kho vẫn đọc được, xác nhận được và cho nghỉ hưu được bình thường.

Trong lệnh bên dưới, `{thư-mục-skill-viết-đang-dùng}` chỉ thư mục cài đặt của `story-long-write` hoặc `story-short-write`.

Khi di chuyển thì xử lý theo 3 điểm sau:

1. Sở thích mới của từng bộ truyện bắt buộc truyền `--book-root {thu-muc-truyen}` mới ghi được; bản sao skill cũ không có tham số này sẽ báo lỗi, chạy lại `/story-setup` để script và tài liệu cùng phiên bản.
2. Các mục của từng bộ truyện viết trước khi nâng cấp **không còn được `query` trả về** (mục toàn cục, thể loại, quy trình không bị ảnh hưởng), cho đến khi chuyển vào thư mục truyện; chúng vẫn hiển thị trong `chan-dung-tac-gia.md` ở không gian làm việc.
3. Với mỗi bộ truyện, chạy một lần là chuyển hết cả lô, có tính lũy đẳng, nếu giữa chừng lỗi cứ chạy lại thẳng:

   ```text
   node "{thư-mục-skill-viết-đang-dùng}/scripts/author_memory_commit.js" migrate --workspace {thu-muc-lam-viec} --book-root {thu-muc-lam-viec}/truyen-dai/{ten-truyen}
   ```

   Lời khẳng định, bằng chứng nguyên văn, số lần xác nhận và mức độ quan trọng giữ nguyên; các ứng viên xung đột với mục toàn cục sau khi di chuyển sẽ quay lại trạng thái chờ xác nhận. Cũng có thể bảo agent "tổ chức bộ nhớ tác giả", việc di chuyển sẽ được liệt kê làm mục đề xuất mặc định.

**Bố cục đơn truyện** (`chuong/`, `theo-doi/` nằm trực tiếp ở gốc không gian làm việc): dữ liệu cấp truyện lưu ở `{thu-muc-lam-viec}/.story/tri-nho-tac-gia/cap-truyen/`, khi di chuyển thì truyền `--book-root` chính là không gian làm việc:

   ```text
   node "{thư-mục-skill-viết-đang-dùng}/scripts/author_memory_commit.js" migrate --workspace {thu-muc-lam-viec} --book-root {thu-muc-lam-viec}
   ```

Tên truyện mặc định lấy từ các mục cấp truyện tồn kho; nếu trong tồn kho có nhiều bộ truyện thì truyền `--book {ten-truyen}` để chỉ định. Nếu có không gian làm việc từng dùng bản pre-release trên main bị báo `project-level state must not carry state.book` khi query, hãy chạy bất kỳ lệnh nào kèm `--book-root {thu-muc-lam-viec}` để tự động sửa, không mất mục nào.

## Phân tích truyện dài cũ (truyện dài bóc tách trước v0.7.10)

- v0.7.10 trở về trước, nếu truyện dài bóc tách nguyên tác mở đầu bằng phần mở đầu / lời tựa, khi phân tích tiếp sẽ dừng lại hỏi (bản cũ không nhận phần mở đầu, nếu chạy tiếp thẳng sẽ lệch chương). Với bộ truyện chỉ phân tích đến ba chương vàng mở đầu, chọn "mở đầu tách thành chương riêng để phân tích lại" là ít tốn công nhất; với bộ đã có tóm tắt từng chương, khuyến nghị "gộp mở đầu vào chương 1, tiếp tục theo số chương cũ".
- Cấu trúc mục của `bao-cao-phan-tich.md` đã thay đổi (bỏ "Đánh giá chất lượng", "Ranh giới bằng chứng và mục cần kiểm chứng" đổi thành "Những chỗ chưa chắc chắn"). Báo cáo cũ không tự viết lại, chạy lại Stage 5 mới có hiệu lực.
- Sơ đồ quan hệ nhân vật đổi sang `so-do-nhan-vat/so-do-nhan-vat.md` (danh sách chữ giữ tiếng Việt, trình xem hỗ trợ Mermaid có thể hiển thị sơ đồ quan hệ), khi có font phù hợp sẽ xuất thêm PNG; ảnh PNG bản cũ không tự xóa, có thể xóa thủ công.
- Tệp tiến độ phân tích `_progress.md` chỉ nhận `schema_version: 2`; tệp tiến độ định dạng cũ không thể phân tích tiếp, hãy làm theo nhắc nhở để chạy lại từ đầu.

## Dọn đối chiếu nhầm chính mình khi nhập truyện

Phiên bản cũ `story-import` có thể nhận nhầm chính bộ truyện đang nhập thành `doi-chieu/{ten-truyen-hien-tai}/`, thậm chí đăng ký bộ truyện hiện tại thành "truyện đối chiếu chính". Bản nâng cấp không tự xóa tệp người dùng, hãy kiểm tra thủ công theo ranh giới sau:

1. Giữ nguyên `kho-phan-tich/{ten-truyen-hien-tai}/`: đây là bản thảo nền dùng để sắp xếp cấu trúc khi nhập truyện, cứ giữ lại.
2. Lấy `thiet-lap/` ở gốc dự án làm thiết lập chính thức của bộ truyện này. Nếu nội dung trong `doi-chieu/{ten-truyen-hien-tai}/` xác nhận chỉ sao chép từ `thiet-lap/` hoặc `kho-phan-tich/{ten-truyen-hien-tai}/` của chính bộ truyện này, và không có bổ sung thủ công thì xóa thư mục tạo nhầm đó.
3. Xóa các trường đăng ký chính bộ truyện hiện tại làm đối chiếu chính/phụ trong `thiet-lap/dinh-vi-the-loai.md`; các đối chiếu bên ngoài thật thì giữ nguyên.
4. Nếu một thư mục `doi-chieu/{ten-truyen-ngoai}/` nào đó có tên giống tác phẩm bên ngoài, nhưng nội dung thực tế lại đến từ bộ truyện hiện tại, hãy xóa bản xem sai này rồi đồng bộ lại từ `kho-phan-tich/{ten-truyen-doi-chieu}/` thật; đừng đổi tên giả làm sửa lỗi.
5. Chạy lại `/story-setup` (Codex dùng `$story-setup`) và mở phiên trò chuyện mới để mẫu trợ lý hiện tại có hiệu lực.

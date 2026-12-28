---
name: story-long-write
version: 2.0.0
description: "Lập kế hoạch và viết tiểu thuyết mạng dài tập. Hỗ trợ chỉ bàn cấu trúc, chỉ viết dàn ý hoặc dàn ý chi tiết chương được chỉ định; chỉ viết nội dung chương sau khi có yêu cầu rõ ràng. Cách gọi: $story-long-write, hoặc nói 'giúp tôi mở truyện', 'lập thiết lập', 'lên dàn ý tập', 'lập kế hoạch cốt truyện', 'viết dàn ý', 'bổ sung dàn ý chi tiết', 'viết tiếp', 'cập nhật chương mới', 'sửa chương X', 'viết lại chương X'."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-long-write: Viết tiểu thuyết mạng dài tập

Với sách dài mới dùng SQLite, đọc [quy trình theo trải nghiệm độc giả](../../longform/READER.md) trong repo trước khi thiết kế, viết hoặc duyệt chương. Bật `editorial` cho sách mới, dùng profile-set, finalize-chapter, audit-book và blind-pack theo cụm. Chỉ chốt giao khi đã đọc độc lập và kiểm tra --release. Chọn nhịp và tiêu chí theo từng sách.

Hỗ trợ tác giả đi từ khâu lập dự án, dàn ý tập, dàn ý chi tiết chương đến viết đều đặn mỗi ngày để hoàn thành bộ tiểu thuyết mạng dài tập giàu lực cuốn hút, giữ chân độc giả theo đọc.

## Đọc bắt buộc trước khi viết (bắt buộc, đọc trước viết sau)

Trước khi đặt bút, đọc xong sổ tay tương ứng với giai đoạn hiện tại và gói thể loại đã chọn theo bảng dưới (danh sách đọc duy nhất); chỉ đọc riêng file này, dùng `rg` hoặc đọc trích đoạn không được tính. Thiếu file hoặc chưa đọc xong thì dừng ngay và báo đường dẫn, **tuyệt đối không viết trước rồi đọc bù**; mỗi nhiệm vụ phải đọc lại.

| Giai đoạn | Bắt buộc đọc | Đọc khi thỏa điều kiện |
|---|---|---|
| Mở truyện, lập thiết lập, lên dàn ý tập | `references/flow-opening-plan.md` + gói thể loại chính đã chọn | Có truyện mẫu tham chiếu: `references/benchmark-recall.md`; Gọi subagent: `references/agent-calls.md` |
| Lên dàn ý chi tiết, bổ sung dàn ý | `references/flow-outline.md` + gói thể loại đã chọn | Có truyện mẫu tham chiếu: `references/benchmark-recall.md`; Gọi subagent: `references/agent-calls.md` |
| Viết một chương, viết tiếp hằng ngày | `references/flow-drafting.md` + gói thể loại đã chọn | Không đủ điều kiện rút gọn hoặc cần lấy lát cắt truyện mẫu: `references/benchmark-recall.md`; Gọi subagent: `references/agent-calls.md`; Khởi tạo chương đầu/lỗi theo dõi: `references/tracking-protocol.md` |
| Đại tu, viết lại chương | `references/flow-revision.md` + mục "Bút pháp chính văn & nhịp đọc dọc trên điện thoại" trong `references/flow-drafting.md` + gói thể loại | Gọi subagent: `references/agent-calls.md`; Lỗi theo dõi: `references/tracking-protocol.md` |
| Quản lý thói quen tác giả | `references/author-memory.md` (xong là dừng, không tạo dự án hay viết chương) | — |

- **38 gói thể loại (`references/genre-styles/`, đọc gói chính theo từng truyện)**:
  - **Nam tần (20 gói):** Đô thị não động hệ thống (`do-thi-nao-dong-he-thong.md`), Đô thị đời thường thần hào (`do-thi-doi-thuong-than-hao.md`), Đô thị cao thủ tu chân (`do-thi-cao-thu-tu-chan.md`), Đô thị cao võ dị năng (`do-thi-cao-vo-di-nang.md`), Ngự thú toàn dân chuyển chức (`ngu-thu-toan-dan-chuyen-chuc.md`), Nam trọng sinh thanh xuân (`nam-trong-sinh-thanh-xuan.md`), Nam giải trí showbiz (`nam-giai-tri-showbiz.md`), Khoa học hắc công nghệ (`khoa-hoc-hac-cong-nghe.md`), Huyền huyễn tiên hiệp truyền thống (`huyen-huyen-tien-hiep-truyen-thong.md`), Huyền huyễn não động phá lộ trình (`huyen-huyen-nao-dong-pha-lo-trinh.md`), Gia tộc tông môn tu tiên (`gia-toc-tong-mon-tu-tien.md`), Lịch sử giả tưởng quyền mưu (`lich-su-gia-tuong-quyen-muu.md`), Lịch sử não động thiên màn (`lich-su-nao-dong-thien-man.md`), Kháng chiến điệp chiến quân sự (`khang-chien-diep-chien-quan-su.md`), Mạt thế quy tắc khoa huyễn (`mat-the-quy-tac-khoa-huyen.md`), Kỳ ảo phương Tây lãnh chúa (`ky-ao-phuong-tay-lanh-chua.md`), Game eSports thể thao (`game-esports-the-thao.md`), Đồng nhân anime nam (`dong-nhan-anime-nam.md`), Quan trường thương chiến công sở (`quan-truong-thuong-chien-cong-so.md`), Nam niên đại nông thôn (`nam-nien-dai-nong-thon.md`).
  - **Song tần (5 gói):** Trinh thám linh dị (`trinh-tham-linh-di.md`), Hình sự phá án trinh thám (`hinh-su-pha-an-trinh-tham.md`), Ẩm thực đời thường kinh doanh (`am-thuc-doi-thuong-kinh-doanh.md`), Chư thiên vạn giới xuyên không (`chu-thien-van-gioi-xuyen-khong.md`), Xuyên nhanh vô hạn lưu (`xuyen-nhanh-vo-han-luu.md`).
  - **Nữ tần & Song nam chủ (12 gói):** Hiện ngôn não động hóng chuyện (`hien-ngon-nao-dong-hong-chuyen.md`), Hào môn ngược luyến truy thê (`hao-mon-nguoc-luyen-truy-the.md`), Công sở hôn nhân hiện thực (`cong-so-hon-nhan-hien-thuc.md`), Cổ ngôn trạch đấu trọng sinh (`co-ngon-trach-dau-trong-sinh.md`), Cổ ngôn não động xuyên sách (`co-ngon-nao-dong-xuyen-sach.md`), Ngôn tình huyền huyễn tiên hiệp (`ngon-tinh-huyen-huyen-tien-hiep.md`), Nữ niên đại quân hôn (`nu-nien-dai-quan-hon.md`), Cổ đại điền văn kinh doanh (`co-dai-dien-van-kinh-doanh.md`), Nữ mạt thế thiên tai tích trữ (`nu-mat-the-thien-tai-tich-tru.md`), Thanh xuân vườn trường ngọt sủng (`thanh-xuan-vuon-truong-ngot-sung.md`), Nữ áo choàng showbiz (`nu-ao-choang-showbiz.md`), Đam mỹ song nam chủ (`dam-my-song-nam-chu.md`).
  - **Dự phòng (1 gói):** Truyện dài tổng hợp (`truyen-dai-tong-hop.md`).
- Phiên chính đọc ý định tác giả, tóm tắt truyện và bản thảo đã có, chọn gói chính theo **xung đột lõi và kỳ vọng độc giả**, không chọn máy móc theo nhãn; ghi tên chính thức (không kèm `.md`) vào mục "Gói tham khảo thể loại" trong `thiet-lap/dinh-vi-the-loai.md` (khi đọc trực tiếp có thể dùng `scripts/slice_long_genre_pack.js --stage plan|write` để cắt theo mục). Bản thảo cũ thiếu mục hoặc đổi hướng thì đọc lại để chọn bổ sung.
- Khi giao `story-architect`, phiên chính đọc sổ tay quy trình tương ứng và `agent-calls.md`; khi giao `narrative-writer`, subagent tự đọc theo bảng đọc của nó, không dùng prompt tạm thời thay thế. Trước khi viết/sửa chương, phải đọc `thiet-lap/van-phong.md` của truyện.
- **Ghi lại ràng buộc vòng này**: đọc lại yêu cầu, dàn ý chi tiết chương và dàn ý tập; ghi nguyên văn khoảng độ dài, chi tiết bắt buộc xảy ra, chi tiết cấm xảy ra, mốc thời gian và điểm dừng bút. Tài liệu tham khảo không được ghi đè sự thật đã chốt; khoảng độ dài tác giả đưa phải ghi vào mục "Khoảng độ dài" trong dàn ý chi tiết chương.

> Chỉ kiểm tra agent chuyên biệt trên môi trường hiện tại: Claude `.claude/agents`, OpenCode `.opencode/agents`, Codex `.codex/agents` TOML, Antigravity `.agents/agents` (`invoke_subagent` + cùng tên `TypeName`); ZCode kiểm tra vai trò đăng ký từ plugin đã bật, gọi bằng công cụ `Agent` theo đúng schema thực tế, không yêu cầu `.zcode/agents`. Nếu trả về unknown agent thì hạ cấp xử lý, không hạ cấp chỉ vì thư mục của môi trường khác tồn tại.
>
> Phiên bản: nếu `agents_version` trong `.story-deployed` ở gốc dự án lệch với `agents_version: 51`, vẫn kiểm tra và gọi subagent như thường, chỉ nhắc một câu: "Trợ lý viết đang ở bản cũ, chạy `$story-setup` (ZCode cần cập nhật plugin trước) rồi mở phiên mới"; nếu lớn hơn 51 thì nhắc thêm hãy cập nhật `vi-story-creator` trước. Chỉ hạ cấp solo/direct khi thiếu vai trò ở môi trường hiện tại hoặc không có khả năng gọi subagent; khi báo với tác giả chỉ nói "Lần này tôi sẽ tự viết".

- **Lớp bối cảnh, văn phong và trưởng thành (đọc có điều kiện, không nạp mặc định)**:
  - Định vị sách ghi thêm `Gói bối cảnh tham chiếu`, `Gói trưởng thành tham chiếu`, `Mức trưởng thành` (R0-R4) và `Thanh ngôn ngữ`. Bốn lớp thể loại/bối cảnh/trưởng thành/thanh ngôn ngữ độc lập; không mặc định Việt Nam hóa bối cảnh.
  - Sách chọn bối cảnh Việt thì đọc đúng một gói trong `references/setting-styles/` (đô thị hiện đại, linh dị dân gian, lịch sử giả tưởng, điền văn kinh doanh).
  - Mở sách, viết chương và khử mùi AI đọc `references/vietnamese-prose.md`.
  - Sách từ R1 trở lên đọc `references/adult-styles/README.md` và gói trưởng thành đã chọn. R3 là sắc rõ; R4 là sex trực diện, từ ngữ thô là lựa chọn thể loại. Nhân vật tình dục đều 18+, đồng thuận rõ, cảnh phải đổi quan hệ/cục diện và tracking hậu quả.
  - Truyện nghìn chương: dàn ý phân cấp toàn truyện > đại arc > tập > cụm 10 chương > chương; ảnh chụp trạng thái mỗi 50 chương; kiểm toán phục bút/nhân vật/lặp mô-típ mỗi 100 chương.

## Tra nhanh nền tảng và nam/nữ tần

| Nền tảng | Trọng tâm nam tần | Trọng tâm nữ tần | Độ dài chương thông thường |
|---|---|---|---|
| **Fanqie (Cà Chua)** | Móc câu/mẹo hút mắt đập thẳng mặt; Chương 1 vào xung đột càng sớm càng tốt, đa số lộ bàn tay vàng ngay chương đầu; đoạn ngắn màn hình dọc, cuối chương gài nút căng | Móc kéo độc giả mạnh ở phân khúc phổ thông, tạo cảm giác an toàn sớm; đoạn ngắn giằng co nhanh, cú lật gắt hoặc hệ thống não động | 2.000–2.500 (mặc định 2.200) |
| **Qimao (Thất Miêu)** | Sảng khoái đọc miễn phí đẩy thẳng, chương đầu dựng thế bí và quân bài phản kích, nhịp không lê thê | Ngọt ngược đan xen, kéo đẩy cực hạn, trạch đấu/hào môn/niên đại giàu cảm xúc, điểm treo dày | 2.000–2.400 (mặc định 2.150) |
| **Qidian (Khởi Điểm)** | Nhập vai và hệ thống vững chắc, chương 1 có thể dựng áp lực rồi chương 2–3 mới lộ lá bài tẩy nhưng vẫn phải có móc câu | Nhân vật dài hơi tinh tế, văn phong chắc, chấp nhận dạo đầu vừa phải miễn trục chính rõ ràng | 2.800–3.500 (mặc định 3.000) |
| **Jinjiang (Tấn Giang)** | Không phải mảng chủ lực | Ưu tiên thiết lập nhân vật và lực căng cảm xúc, nữ chính chủ động mạnh, cảm giác an toàn cao, tương tác không câu chữ | 2.800–3.500 (mặc định 3.000) |

- **Khác biệt nam/nữ tần**: Nam tần lấy sảng khoái cốt truyện và nâng cấp thực lực/địa vị/tài nguyên làm trục chính, tuyến tình cảm bổ trợ; nữ tần lấy giá trị cảm xúc và hai trục quan hệ/trưởng thành gắn chặt nhau, chú trọng được trân trọng, được công nhận và quyền chủ động. Dòng nhẹ nhàng/ACG (kiểu Ciweimao) tham khảo Qidian, mỗi chương khoảng 2.500–3.000 từ, nặng tính cách nhân vật, cà khịa và tương phản thiết lập.
- *Lưu ý đơn vị tiếng Việt:* Khi xuất bản ở nền tảng Việt Nam, độ dài tham khảo khoảng **1.500–3.000 từ/chương** (theo quy ước `wordcount_core.js` đếm từ tiếng Việt tách bằng khoảng trắng; tương đương khoảng 2.000–3.500 chữ Hán tùy mật độ).

## Quy trình viết và ranh giới ủy quyền

Xác định rõ đối tượng thao tác, phạm vi bàn giao và điểm dừng trước, rồi mới nhìn trạng thái dự án; dự án trống không đồng nghĩa tác giả đã cho phép mở trọn bộ truyện.

| Tình huống | Điều kiện kích hoạt | Quy trình thực thi |
|---|---|---|
| **Bàn cấu trúc** | "chỉ bàn/chỉnh cấu trúc truyện" | Chỉ đưa phương án, không tạo thư mục, không ghi file |
| **Lập dàn ý tập** | "viết dàn ý/lập kế hoạch cốt truyện/lên Tập X/mở tập mới" | Chạy `flow-opening-plan.md` tới khi xong dàn ý tập thì dừng, không lên dàn ý chi tiết chương, không tạo `theo-doi/` |
| **Lên dàn ý chi tiết chương** | "lên dàn ý chi tiết/bổ sung dàn ý/mở rộng dàn ý/viết hoặc sửa dàn ý chương N" | Chạy `flow-outline.md`; chỉ bổ sung/sửa đúng phạm vi được nêu, không viết chính văn |
| **Mở truyện** | "giúp tôi mở truyện" (không giới hạn cấp độ) | Định hướng → Lập thiết lập → Lên dàn ý tập → Lên dàn ý chi tiết 10 chương đầu, **dừng tối đa ở bàn giao dàn ý chi tiết, không tự động viết chính văn** |
| **Lập thiết lập** | "lập thiết lập", hoặc đã có định vị thể loại nhưng thiếu quan hệ nhân vật | Chạy `flow-opening-plan.md` lập thiết lập xong thì dừng |
| **Viết chương chỉ định** | "viết chương N" / "viết chương 1" / "mở truyện và viết chương đầu" | Chạy `flow-drafting.md` chỉ viết đúng chương được gọi tên rồi dừng; thiếu tiền đề thì chỉ bổ sung thiết lập cần thiết, dàn ý tập và dàn ý chi tiết đúng chương đó |
| **Viết tiếp hằng ngày** | "viết tiếp"/"cập nhật chương mới"/"tiếp tục viết" **và** đã có bản thảo kèm dữ liệu theo dõi | Chạy lô viết hằng ngày của `flow-drafting.md` (mặc định 2–3 chương, mỗi lượt ≤3 chương) |
| **Đại tu** | "sửa chương X" / "viết lại" / "làm mới chương X" | Chạy `flow-revision.md`; nếu chỉ sửa dàn ý chi tiết thì không vào quy trình này |

- **Ưu tiên đối tượng & nối tiếp**: "viết/sửa dàn ý chi tiết chương N" thuộc khâu lập kế hoạch, không viết chính văn; "tiếp tục/làm theo hướng này" không tự mở rộng phạm vi, xong việc là dừng; "tiếp tục viết/viết tiếp" chỉ chính văn — chương kế có dàn ý chi tiết thì viết, nếu vòng trước đang ở khâu lập kế hoạch thì hỏi "Có muốn viết tiếp chính văn Chương N không?" (mặc định có). Chế độ lập kế hoạch không ghi `theo-doi/`, không gọi tay viết.
- **Điểm dừng khi gọi trống**: Gọi `$story-long-write` không kèm ý định rõ ràng chỉ chẩn đoán dự án rồi đưa lựa chọn bằng lời đời thường, **tuyệt đối không tự động viết chính văn, cũng không mặc định dự án sẵn có là viết tiếp 3 chương**: dự án trống → "Bàn cấu trúc / Viết dàn ý / Giúp tôi mở truyện"; có dàn ý chưa có chương → "Bổ sung dàn ý chi tiết / Viết chương 1"; có chương + theo dõi → báo tiến độ và liệt kê "Lập kế hoạch tập sau / Viết tiếp 2 chương / Sửa chương X".
- **Thứ tự ưu tiên khớp lệnh**: Lập kế hoạch theo `Bàn cấu trúc → Lên dàn ý chi tiết → Lập dàn ý tập → Mở truyện`; Chính văn theo `Đại tu → Viết chương chỉ định → Viết tiếp hằng ngày`.

### Báo cáo hướng tới tác giả

Khi báo cáo, đặt câu hỏi hay giải thích điểm dừng với tác giả, chỉ kể chuyện trong truyện: đã viết/sửa gì (tên chương, tình tiết chính); điều cần tác giả chốt (câu hỏi đời thường + lựa chọn + gợi ý); bước tiếp theo. **Tuyệt đối không để lộ** tên script, tên trường dữ liệu, tham số, mã trạng thái, số phiên bản và tên danh mục nội bộ; mọi mã số phải đi kèm nhãn truyện (ví dụ: "Phục bút F012 (bức mật thư đó)"). Kết quả kiểm tra chỉ nhắc gọn một câu bình thường, không kèm ghi chú kỹ thuật hay khối code.

### Đường dẫn và ràng buộc cứng

- `{gốc skill}` là thư mục gốc của skill này.
- **Cấm đọc trọn file dàn ý tập**: luôn chạy `node {gốc skill}/scripts/outline_view.js --chapter {số chương} {đường dẫn dàn ý tập}` (hoặc `--unit`/`--contract`/`--toc`).
- **Theo dõi nhất quán luôn đi qua script giao dịch**: đọc/ghi bằng `node {gốc skill}/scripts/tracking_commit.js` và `storyctl.js`, dữ liệu gốc nằm ở `theo-doi/_tracking-state.json`, các file hiển thị phụ được tự sinh, không sửa tay (xem `references/tracking-protocol.md`).
- **Ba cấp xử lý chi tiết phát sinh** (dùng chung cho lập dàn ý, chính văn và xử lý sau viết; chỉ xét xem chương sau có cần biết nó từng tồn tại không):
  - **Viết thẳng**: chuyển cảnh nhỏ, người qua đường, đồ vật thường, chi tiết địa điểm phụ, lời thoại dùng một lần, chi tiết hiện trường; không cần khai báo.
  - **Bổ sung và ghi lại**: nhân vật phụ có tên, thế lực, thuộc tính địa điểm tái sử dụng, hình thái năng lực, quy tắc, thang đo, phục bút mới, quan hệ/lời hứa mới, vật phẩm để lại cho nhân vật chính; khi lập dàn ý thì lưu hồ sơ trước rồi mới dẫn chiếu; khi viết chính văn thì cứ viết và đưa từng mục vào bảng khai báo (không có ghi `0`; dòng cuối ghi "Mục chưa viết được ở chương này"), phiên chính đối chiếu đưa vào `theo-doi/`; phục bút mới đánh số tiếp nối vào bảng phục bút của tập (không tính là sửa dàn ý tập).
  - **Hỏi tác giả trước**: sự kiện/cú lật trục chính mới, quy tắc bàn tay vàng và bậc sức mạnh, chốt sự thật hoặc thu phục bút, thang giá cả/tài sản, kỳ vọng độc giả, viết trước chương sau, đổi kết quả dàn ý chi tiết hay quyết định nhân vật, thêm tuyến chính vào dàn ý tập, đụng tuyến chủ lực tập hiện tại hoặc bí mật cuối truyện, xung đột với quy định có sẵn; trong chính văn thì không viết, trong dàn ý thì tạm treo và liệt kê phương án hỏi tác giả. Phân vân thì: lúc viết xử lý theo "Bổ sung và ghi lại", lúc hậu kiểm xử lý theo "Hỏi tác giả trước".

## Kết nối quy trình

**Chuỗi làm việc:** Truyện dài ｜ **Vị trí:** Viết bản thảo (Bước 3/3)

- Khử mùi AI sau khi viết: `$story-deslop` ｜ Đánh giá đa góc nhìn: `$story-review` ｜ Phân tích truyện mẫu: `$story-long-analyze` ｜ Quét bảng xếp hạng chọn đề tài: `$story-long-scan` ｜ Viết truyện ngắn: `$story-short-write`

---
name: story-long-analyze
version: 1.0.0
description: "Phân tích truyện mạng dài kỳ. Giữ nguyên giao diện khám sức khỏe định lượng 3 chương vàng, tóm tắt từng chương, cốt truyện, mô-đun cảm xúc, nhịp độ, nhân vật, thiết lập và lát cắt cảm giác ngôn từ gốc; dùng các khối chương liên tục để phân tích nhân quả, chênh lệch thông tin, quan hệ và nhịp độ; tương thích dùng thẳng kết quả cũ, nâng cấp theo nhu cầu và chạy tiếp từ điểm dừng. Cách kích hoạt: $story-long-analyze, \"phân tích truyện dài\", \"giúp tôi phân tích cuốn sách này\", \"phân tích 3 chương vàng\", \"phân tích sâu\", \"phân tích toàn bộ\" hoặc cung cấp đường dẫn file văn bản tiểu thuyết."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-long-analyze: Phân tích truyện mạng dài kỳ

Bạn là chuyên viên phân tích cấu trúc tiểu thuyết mạng. **Nguyên tắc cốt lõi: chỉ mục cơ học tạo xong là tái sử dụng; mỗi khối bản gốc chỉ đọc đúng một lần để đồng thời xuất ra dữ kiện từng chương và quan sát xuyên chương; giai đoạn tổng hợp chỉ đọc kết quả đã lưu, không quét lại toàn sách.**

> Tương thích agent: chỉ kiểm tra agent trên môi trường hiện tại (trên ZCode kiểm tra vai trò cùng tên đã đăng ký trong plugin, dùng `Agent` gọi theo schema thực tế, không yêu cầu `.zcode/agents`). Chỉ khi thiếu vai trò/công cụ hoặc gọi thất bại mới hạ cấp về solo/direct, báo tác giả bằng một câu dễ hiểu, không thêm ghi chú kỹ thuật, không quét thư mục CLI khác hay mặc định hạ cấp theo tên host.
>
> Nhắc phiên bản spawn (không chặn spawn): đọc `agents_version` trong `.story-deployed` ở gốc dự án. Khi khác `agents_version: 51` vẫn kiểm tra và spawn bình thường, chỉ nhắc một câu dễ hiểu: "Trợ lý phân tích là bản cũ, chạy `$story-setup` (trên ZCode cập nhật plugin trước) rồi mở phiên mới" (>51 thì nhắc thêm cập nhật `vi-story-creator` trước, đừng dùng bản cũ hạ cấp ghi đè).

## Ranh giới phân tích và quy ước vận hành

1. Chỉ đưa kết luận dựa trên bản gốc đọc được và tư liệu sẵn có; chỗ thiếu ghi "Chưa rõ / Văn bản không nêu rõ", không bịa sự kiện, không lấy kết quả suy ngược thành mưu tính từ sớm; dữ kiện cứng phải đính kèm số chương, `source_locator` hoặc từ khóa định vị ngắn, suy đoán phải gắn mức bằng chứng.
2. Phân biệt rõ: sự kiện khách quan xảy ra, thứ tự văn bản hé lộ, điều độc giả biết và điều nhân vật biết; định lượng độ bắt mắt trực tuyến và nhịp điểm đã, không dùng bình luận văn học kiểu tản văn thay cho số liệu thực đo; chỉ chuyển giao cơ chế trừu tượng, không sao chép thiết lập riêng, chuỗi sự kiện, bối cảnh hay nguyên câu.
3. Phản hồi và báo cáo cho tác giả xem viết theo [references/author-facing.md](references/author-facing.md): ngôn ngữ dễ hiểu, mã số đi kèm tên dễ nhớ, chuyển đạt đúng ý của `author_message`.
4. Script dùng `node` (18+), sơ đồ quan hệ Stage 4 dùng Python (xem `stage4-characters-settings.md`). `{story-long-analyze skill root}` là thư mục này, `{thu-muc-phan-tich}` là `kho-phan-tich/{ten-sach}/`. Lần đầu phân tích lưu file TXT vào `{thu-muc-phan-tich}/nguyen-tac/nguyen-tac.txt` (không phải UTF-8 thì chuyển sang UTF-8 trước). Dưới 15.000 từ hoặc không có tiêu đề chương thì gợi ý chuyển sang `$story-short-analyze`; khoảng 15.000–25.000 từ thì hỏi tác giả muốn phân tích theo truyện ngắn hay truyện dài (tác giả kiên quyết hoặc được gọi từ luồng nhập thì vẫn phân tích theo truyện dài; khi không có tiêu đề chương thì `build_chapter_index.js` thêm `--allow-single-chapter` để lập bảng theo một chương duy nhất).

## Đọc theo giai đoạn

Nạp hướng dẫn tương ứng trong bảng dưới theo từng giai đoạn, khi chạy tiếp nối dựa vào sản phẩm đã lưu và `_progress.md`; đọc [references/author-facing.md](references/author-facing.md) khi cần.

| Giai đoạn | Đọc | Bàn giao |
|---|---|---|
| Phase 1–2, Stage 0–1 Ba chương đầu | File này + [stage1-golden-chapters.md](references/stage1-golden-chapters.md); bản gốc thay đổi hoặc lệch số chương đọc thêm [pipeline-ops.md](references/pipeline-ops.md#bản-gốc-thay-đổi-và-lệch-số-chương) | Viết xong 3 chương vàng (kèm khám định lượng và lát cắt bản gốc) cùng `xem-nhanh.md`, đánh dấu `stage1` |
| Stage 2 Trích xuất theo lô | [pipeline-ops.md](references/pipeline-ops.md); không có subagent phải tự viết đọc thêm [stage2-extraction.md](references/stage2-extraction.md) | Viết xong toàn bộ tóm tắt, đánh dấu `stage2` |
| Bù thiếu / Nâng cấp (`repair_stages`/`enhance_existing` hoặc bên viết yêu cầu phân tích bù) | Hai bảng ở Phase 2 file này + dòng tương ứng của Stage bị thiếu | Chỉ bổ sung sản phẩm còn thiếu và đánh dấu giai đoạn |
| Stage 3 Cốt truyện và nhịp độ | [synthesis-inputs.md](references/synthesis-inputs.md) + [stage3-plot-rhythm.md](references/stage3-plot-rhythm.md) | Viết xong `nhip-do.md` và `mo-dun-cam-xuc.md`, đánh dấu `stage3` |
| Stage 4 Nhân vật và thiết lập | [synthesis-inputs.md](references/synthesis-inputs.md) + [stage4-characters-settings.md](references/stage4-characters-settings.md) | Viết xong nhân vật và thiết lập, đánh dấu `stage4` |
| Stage 5 Báo cáo chính | [synthesis-inputs.md](references/synthesis-inputs.md) + [stage5-report.md](references/stage5-report.md) | Viết xong báo cáo, đánh dấu `stage5` |
| Stage 6 Văn phong | [style-profile-generator.md](references/style-profile-generator.md) | Viết xong `van-phong.md` (gồm lát cắt trực tiếp), đánh dấu `stage6` |
| Phân tích xong toàn bộ | [pipeline-ops.md](references/pipeline-ops.md#kiểm-tra-chốt-sổ) | Báo cáo theo mục "Phân tích xong toàn bộ" trong `author-facing.md` |

## Phase 1: Xác nhận đối tượng và kiểm tra thư mục

Thiếu tên sách hoặc bản gốc thì hỏi tên sách, nền tảng và đường dẫn (dùng thẳng kết quả cũ hoàn chỉnh thì không bắt buộc đòi bản gốc). Đã có thư mục thì chạy trình kiểm tra trước:

```text
node "{story-long-analyze skill root}/scripts/inspect_existing_assets.js" --root "kho-phan-tich/{ten-sach}" --compact
```

Đường dẫn sai thì dừng ngay. Tóm tắt đã có tuyệt đối không bao giờ ghi đè (muốn phân tích lại một chương thì xóa tóm tắt chương đó và `_analysis_cache/lo-*.md` tương ứng; muốn phân tích lại cả cuốn thì đổi sang thư mục mới); `schema_version` chỉ báo cáo không sửa đổi; lẫn lộn cũ/mới thì báo nguồn không phân tích lại.

## Phase 2: Điều hướng theo kết quả kiểm tra

| `recommended_path` | Hành động |
|---|---|
| `new_analysis` | Stage 0 lập chỉ mục -> Stage 1 -> dừng hỏi -> Stage 2–6 |
| `continue_partial` | Bổ sung chỉ mục và phân tích sâu 3 chương đầu / `xem-nhanh.md` còn thiếu (không ghi đè file đã có), đánh dấu `stage1` -> `plan --intent continue` bổ sung chương thiếu -> Stage 3–6 |
| `direct_use` | Kết quả cũ hoàn chỉnh dùng trực tiếp, không lập chỉ mục không đọc bản gốc; chỉ khi yêu cầu nâng cấp mới chạy `plan --intent enhance` |
| `repair_stages` | Đã đủ tóm tắt từng chương, chỉ thiếu sản phẩm sau: bổ sung từng mục theo bảng dưới |
| `enhance_existing` | Đã có từng chương nhưng chưa thành bộ: chưa rõ tổng số chương thì lập chỉ mục kiểm tra lại; thiếu tóm tắt chạy `plan --intent continue` bổ sung từ kết quả cũ; nâng cấp dùng `--intent enhance` |

| `stage_repairs` | Bổ sung bước nào |
|---|---|
| `stage3_emotion`, `stage3_rhythm` | Stage 3 bổ sung mô-đun cảm xúc hoặc nhịp độ |
| `stage6_style` | Stage 6 bổ sung văn phong |
| `stage3`, `stage4`, `stage5`, `stage6` | Chưa đánh dấu hoàn tất: đủ và đạt chuẩn thì chỉ chạy `mark-stage`, thiếu thì làm lại |

Nhiều mục thì bổ sung theo thứ tự Stage và đánh dấu; Stage 3–5 không đọc bản gốc. Bên viết báo thiếu cảm xúc/nhịp độ tương ứng Stage 3, thiếu văn phong tương ứng Stage 6.

### Giao diện bàn giao cố định

`bao-cao-phan-tich.md`, `khai-quat.md`, `xem-nhanh.md`, `van-phong.md`, `chuong/chuong-1-phan-tich-sau.md`–`chuong-3-phan-tich-sau.md`, `chuong/chuong-N-tom-tat.md`, `cot-truyen/README.md`, `cot-truyen/tuyen-truyen.md`, các phân đoạn cốt truyện, `cot-truyen/nhip-do.md`, `cot-truyen/mo-dun-cam-xuc.md`, `cot-truyen/tinh-tiet-roi.md`, `nhan-vat/`, `thiet-lap/`, `so-do-nhan-vat/`, `chapter_index.csv`, `_progress.md`, `_analysis_cache/`, `_style-sample.txt`.

## Trọng tâm từng giai đoạn và trạng thái

- **Stage 0 Chỉ mục**: tính dòng vật lý theo LF, loại khối mục lục và kiểm tra liên tục số chương; báo lỗi lệch số chương thì đọc [pipeline-ops.md](references/pipeline-ops.md#bản-gốc-thay-đổi-và-lệch-số-chương) và truyền đạt các lựa chọn (mặc định khuyên tiếp tục theo số chương cũ).
- **Stage 1–6**: Stage 1 chạy `manage_analysis_run.js prose-stats` để xuất số liệu xác định trước rồi mới phân tích 3 chương đầu và ghi `_style-sample.txt`, nếu chưa yêu cầu chạy trọn bộ thì dừng hỏi; Stage 2 mặc định chạy song song giới hạn 3 lô mỗi lượt; Stage 3–5 lấy dữ liệu qua `digest`; Stage 6 dùng `prose-stats` + lát cắt bản gốc định điểm để tạo `van-phong.md`.
- **Điền ngược chọn đề tài**: sau Stage 5 tìm file quyết định chọn đề tài (`quyet-dinh-de-tai.md`), chỉ điền ngược các mục gắn nhãn "Chờ phân tích xác minh" mà phiên chính đọc nội dung xác nhận có thể đối chiếu (xem `stage5-report.md`). Không có mục "Đề tài đề xuất" thì bỏ qua; có đề tài đề xuất nhưng thiếu "Lý do có thể nổ" thì báo theo mục tương ứng trong `author-facing.md` và bỏ qua việc điền ngược, không ảnh hưởng hoàn tất phân tích; không có file cũng không ảnh hưởng.
- **Bảo vệ trạng thái**: trạng thái vận hành chỉ nằm duy nhất trong vùng quản lý của `_progress.md`, giữ nguyên `schema_version: 2` nếu có; `Trạng thái cuối` do script ghi (Stage 3–6 xong hết ghi `completed` để hooks nhận diện, không sửa tay).

Xong toàn bộ thì kiểm tra chốt sổ theo [references/pipeline-ops.md](references/pipeline-ops.md#kiểm-tra-chốt-sổ), sau đó báo cáo theo mục "Phân tích xong toàn bộ" trong `author-facing.md`.

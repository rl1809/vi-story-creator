# Vận hành phân tích truyện dài, nộp bài, dựng lại chỉ mục và kiểm tra chốt sổ

## Trạng thái và script

Các script vận hành: `build_chapter_index.js` (ranh giới chương cơ học và hash), `inspect_existing_assets.js` (kiểm tra chỉ đọc kết quả và lỗ hổng), `manage_analysis_run.js` (lập kế hoạch, nộp bài, tách lô, khôi phục, đánh dấu giai đoạn, `digest` và khám định lượng `prose-stats`), `validate_long_output.js` (kiểm tra sản phẩm Stage 3–6 có đủ và script viết đọc bình thường không); Stage 4 dùng thêm `render_relation_chart.py` để vẽ sơ đồ quan hệ. Có `author_message` thì diễn đạt lại theo [author-facing.md](author-facing.md), không dán JSON hay mã lỗi.

`chapter_index.csv` là căn cứ duy nhất cho ranh giới chương; trạng thái vận hành chỉ nằm duy nhất trong vùng quản lý `story-long-analyze:runtime-state` của `_progress.md`; `_analysis_cache/` lưu bằng chứng khôi phục; giữ nguyên `schema_version: 2` nếu đã có. Kế hoạch chỉ in ra stdout.

## 1. Kiểm tra thư mục

Chạy `inspect_existing_assets.js --compact` theo "Phase 1–2" trong SKILL.md và điều hướng theo `recommended_path` / `stage_repairs`.

## 2. Chỉ mục và khám định lượng

Khi cần đọc bản gốc thì dựng/kiểm tra chỉ mục; khám định lượng ở Stage 1/6 bắt buộc chạy `prose-stats` (cấm ước lượng bằng mắt):

```text
node "{story-long-analyze skill root}/scripts/build_chapter_index.js" --source "{thu-muc-phan-tich}/nguyen-tac/nguyen-tac.txt" --output "{thu-muc-phan-tich}/chapter_index.csv" --locator-path "nguyen-tac/nguyen-tac.txt"
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" prose-stats --root "{thu-muc-phan-tich}" --chapters 1-3
```

## 3. Tạo kế hoạch chỉ đọc

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" plan --root "{thu-muc-phan-tich}" --intent continue
```

- `continue`: bổ sung chương thiếu và lô bị hết hạn cache; có dữ liệu ngữ nghĩa nhưng thiếu tóm tắt thì chiếu xuất ra; `enhance`: tạo lô `REUSE` cho các chương đã phân tích nhưng thiếu cache hoàn chỉnh để trích xuất quan sát xuyên chương (có chương thiếu thì liệt kê kèm `RAW`, hoặc thêm `--chapters` để chỉ nâng cấp đoạn đã tách).
- Tham số: `--next 1` lấy lô kế tiếp, `--next 0` xem phần còn lại, `--chapters dau-cuoi` chỉ phân tích đoạn chỉ định (xong là dừng không đánh dấu `stage2`). Nếu số lần đọc bản gốc là 0 thì không được giao tác vụ đọc bản gốc; phân tích sâu 3 chương vàng vốn là kết quả ngữ nghĩa nên không đọc lại.

## 4. Thực thi và nộp một lô

`chapter-extractor` mỗi lần chỉ làm 1 lô; **phiên chính không chuyển tiếp nội dung**, chép nguyên các trường kế hoạch (thêm `{thu-muc-phan-tich}/` vào đường dẫn: `batch_id`, `input_kind`, `source_files`, `chapter_chars`, `min_plot_points`, `input_file`=`_analysis_cache/dau-vao-{batch_id}.md`, với `handoff_cache` chỉ đọc `### Trạng thái chuyển lô`). Subagent viết xong chỉ trả về `BATCH_WRITTEN`, phiên chính không đọc file mà gọi `commit` lần lượt từng lô (không gọi đồng thời); bị từ chối thì giao lại nguyên trạng kèm mã lỗi để vá đúng điểm, thành công thì xóa file đầu vào.

Mặc định giao theo mức 2 song song giới hạn (tác giả hỏi thì đổi theo `author-facing.md`): (1) tuần tự `plan --next 1`; (2) song song giới hạn (mặc định) `plan --next 3` cùng lượt giao 3 lô dùng chung `handoff_cache` đầu lượt; (3) không giới hạn thứ tự tối đa 12 luồng đồng thời (bị giới hạn tần suất / timeout thì giảm nửa trần, dùng chung nhiều sách). Khi subagent không khả dụng thì đọc [stage2-extraction.md](stage2-extraction.md) để tự viết trước rồi nộp (`REUSE` không truyền `--range-sha256`):

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" commit \
  --root "{thu-muc-phan-tich}" --input "{thu-muc-phan-tich}/_analysis_cache/dau-vao-RAW-4-6.md" \
  --batch-id "RAW-4-6" --range-sha256 "{gia-tri-tu-plan}" --source-file "{nguon-tu-plan}"
```

## 5. Lỗi, tách lô, khôi phục và đánh dấu giai đoạn

Đầu ra không hoàn chỉnh thì không nộp; lô quá lớn hoặc lỗi liên tiếp thì `split` (có thể thêm `--at`) rồi chạy lại `plan`; cache đã đủ nhưng tóm tắt/tiến độ chưa lưu thì chạy `repair-progress`. Viết và lưu xong mỗi giai đoạn thì chạy `mark-stage` (Stage 1 gồm 3 chương vàng, xem nhanh và `_style-sample.txt`; Stage 3–5 xem [synthesis-inputs.md](synthesis-inputs.md); Stage 6 xem [style-profile-generator.md](style-profile-generator.md)):

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" split --root "{thu-muc-phan-tich}" --batch-id "RAW-4-6"
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" repair-progress --root "{thu-muc-phan-tich}"
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" mark-stage --root "{thu-muc-phan-tich}" --stage stage2
```

## Bản gốc thay đổi và lệch số chương

Khi `build_chapter_index.js` thoát khác 0 hoặc báo `chapter_mapping_ambiguous` / `index_would_shrink`, đọc mục này và diễn đạt `author_message` theo [author-facing.md](author-facing.md).

- **Bản gốc thay đổi**: xác nhận xong thêm `--rebuild` (giữ quy ước cũ gồm `--fold-prologue`; lệch đoạn đầu hoặc bị thu ngắn thì không ghi chỉ mục). Chương mới thêm vào đánh dấu `pending_chapters`; sửa chương đã phân tích chỉ làm hết hạn cache lô đó chứ không ghi đè tóm tắt cũ.
- **Lệch số chương ở kết quả cũ**: trước khi ghi chỉ mục sẽ kiểm tra ranh giới chương cũ, không khớp là dừng ngay (`plan` cũng từ chối). Có đề từ/mở đầu thì đưa 3 lựa chọn, không có thì đưa 2 lựa chọn sau:
  1. **Tiếp tục theo số chương cũ (khuyên dùng)**: thêm `--fold-prologue` để gộp đề từ / lời tựa / dẫn nhập / Chương 0 vào Chương 1 (xuất `folded_into_first_chapter`), giữ kết quả cũ và ghi chú rõ trong báo cáo.
  2. **Phân tích lại theo số chương mới**: chuyển toàn bộ sản phẩm số chương cũ ngoài `nguyen-tac/` vào `_analysis_cache/legacy/so-chuong-cu/` rồi phân tích lại từ Stage 0.
  3. **Đổi sang thư mục mới phân tích lại cả cuốn**.
- Nếu lập chỉ mục sai quy ước thì xóa `chapter_index.csv` dựng lại trước. Nhảy số / trùng số sẽ đánh `chapter` tuần tự, giữ số gốc ở `source_chapter` và báo `numbering_anomalies`; câu ngắn bị nhận nhầm làm tiêu đề thì sửa bản gốc rồi `--rebuild`.

## Kiểm tra chốt sổ

Phân tích xong kiểm tra từng mục, đạt rồi mới báo cáo theo mục "Phân tích xong toàn bộ" trong [author-facing.md](author-facing.md) (không ghi quá trình kiểm tra vào báo cáo):

- Chạy lại trình kiểm tra, lập kế hoạch và kiểm tra định dạng sản phẩm (`node "{story-long-analyze skill root}/scripts/validate_long_output.js" "{thu-muc-phan-tich}"`): dự án hoàn chỉnh phải là `direct_use`, `contract_warnings` rỗng, lần `continue` này không còn lô chờ xử lý;
- Pipeline trọn bộ và chạy tiếp xác nhận mục "Văn phong trong một câu" của `bao-cao-phan-tich.md` đã được bổ sung theo `van-phong.md` (chạy bù lẻ văn phong không sửa báo cáo cũ);
- Sản phẩm cũ được bảo vệ chưa bị ghi đè, `schema_version` sẵn có không thay đổi; các trường chiếu mới đọc được bình thường ở khâu nhập và viết;
- Khi điền ngược `quyet-dinh-de-tai.md` chỉ sửa đúng dòng đề tài mà phiên chính đã đối chiếu tuyến truyện và xác nhận so sánh được.

# Truy xuất văn phong đối chiếu (`story-explorer` · `benchmark_style_load`)

Chỉ đọc tệp này khi `query_type` là `benchmark_style_load`; các loại truy vấn khác không đọc. Đầu ra cũng tuân thủ quy tắc "JSON thuần, escape chuỗi" trong định nghĩa agent, đặc biệt phải escape các đoạn neo nguyên văn.

## Quy trình

Nạp mô-đun cảm xúc, mục lục nhịp độ và văn phong của truyện đối chiếu, chọn chương tham khảo và đoạn neo nguyên văn theo cảm xúc/tông của chương này.

1. **Phân tích đầu vào**: thư mục dự án + cảm xúc/tông chương này + (tùy chọn) loại điểm đã chương này + (tùy chọn) số từ mục tiêu chương này
2. **Chọn truyện đối chiếu chính**:
   - Trước tiên nhận diện tác phẩm hiện tại theo tên thư mục dự án, `.active-book` và thiết lập của bộ truyện; `kho-phan-tich/{ten-truyen-hien-tai}/` là bản phân tích chính bộ truyện này của `story-import`, không phải ứng viên đối chiếu. Nếu có `doi-chieu/{ten-truyen-hien-tai}/` tạo nhầm từ lịch sử cũng bắt buộc loại trừ và trả về `gaps.self_benchmark_ignored: true`
   - `Read thiet-lap/dinh-vi-the-loai.md`, trích xuất trường "Truyện đối chiếu chính"
   - Nếu có và không phải tác phẩm hiện tại → dùng truyện đó; nếu trường trỏ về chính tác phẩm hiện tại → bỏ qua trường đó và đặt `gaps.self_benchmark_ignored: true`
   - **Đường dẫn luôn ghép nguyên văn giá trị trường**: không thêm dấu `«»` hay bất kỳ trang trí nào, không sửa một chữ — nếu sai chính tả thì Glob chỉ âm thầm trả kết quả rỗng, không phân biệt được với "truyện không tồn tại"
   - **Truyện đối chiếu chính đã đăng ký nhưng bước 3 không dò thấy thư mục truyện** (không dò thấy bất kỳ tệp nào trong thư mục) → trả về `gaps.benchmark_book_missing: true` và `expected_path` (ghi nguyên văn đường dẫn đầy đủ thực tế đã dò để kiểm tra chính tả), đặt `results` rỗng và **dừng**; không được đổi sang truyện khác, cũng không được đi vào fallback khi thiếu ở bên dưới. **Trường hợp thư mục truyện tồn tại nhưng thiếu `van-phong.md` không thuộc tình huống này** — cứ đi vào bước 4–6, để bước 6 phân loại thành `profile_missing`
   - Khi chưa chỉ định hoặc đã bị bỏ qua thì không tự chọn truyện. Chỉ khi bảng "Đăng ký đối chiếu" có duy nhất một dòng chính mới dùng lại truyện đó, loại trừ chính bộ truyện này. Không có dòng chính duy nhất thì trả `gaps.main_benchmark_unspecified: true`, nếu ghi rõ không đối chiếu thì trả `gaps.no_benchmark: true`, đều đặt `results` rỗng và dừng.
   - Đối chiếu dòng chính duy nhất trong "Đăng ký đối chiếu" và tên truyện thực tế. Chỉ khi phiên chính đã đọc đối chiếu cả hai truyện và điền rõ "Mượn văn phong" là "Cùng thể loại" mới được đọc văn phong. Thiếu mục, mâu thuẫn, đăng ký trùng, đánh dấu "Chỉ mượn cấu trúc" hoặc đổi truyện chưa đánh giá lại thì đều chỉ lấy cấu trúc, không được suy đoán từ kênh, tên thể loại hay ghi chú.
3. **Tìm đường dẫn truyện đối chiếu (chỉ xét thư mục truyện có hợp lệ không, không xét văn phong)**: ưu tiên dò `{du-an}/doi-chieu/{ten-truyen}/**/*`, dự phòng dò `kho-phan-tich/{ten-truyen}/**/*` (tìm ngược lên gốc không gian làm việc rồi khoan xuống kho phân tích); đầu dò là tệp bất kỳ trong thư mục — Glob không nhận mẫu thư mục thuần, `{ten-truyen}/` luôn trả về rỗng. Một trong hai nơi khớp tệp thì coi thư mục truyện hợp lệ và vào bước 4; cả hai đều không khớp mới là `benchmark_book_missing`. **Không được dùng `van-phong.md` kiêm đầu dò tồn tại thư mục**, thiếu văn phong do bước 6 trả về `profile_missing`, rồi bên gọi xử lý theo `custom_style`
4. **Đầu dò sản phẩm chính và thế hệ tài liệu**:
   - Dò `{duong-dan-truyen-doi-chieu}/cot-truyen/mo-dun-cam-xuc.md` và `{duong-dan-truyen-doi-chieu}/cot-truyen/nhip-do.md` trước; cả hai đều tồn tại mới đi vào truy xuất thẩm quyền hiện tại.
   - Bất kỳ tệp nào không khớp thì trả về ngay theo hai mục sau rồi dừng chuẩn bị; `schema_version` không tham gia xét mới/cũ. Khi cả hai sản phẩm chính đều tồn tại thì truy xuất bình thường, thiếu các trường lồng mới thêm như nhân quả, hai dòng thời gian hay nhịp ba chiều không gây chặn.
   - Thiếu `cot-truyen/mo-dun-cam-xuc.md` → `gaps.missing_primary_contract: true`, `gaps.module_missing: true`, `repair_action` ghi "Chạy lại `/story-long-analyze` Stage 3 để bổ sung mô-đun cảm xúc".
   - Thiếu `cot-truyen/nhip-do.md` → `gaps.missing_primary_contract: true`, `gaps.rhythm_missing: true`, `repair_action` ghi "Chạy lại `/story-long-analyze` Stage 3 để bổ sung mục lục nhịp độ".
5. **Truy xuất thẩm quyền hiện tại**:
   - Với `{duong-dan-truyen-doi-chieu}/cot-truyen/mo-dun-cam-xuc.md` tồn tại, chọn 1 mục `selected_emotion_module` từ nhu cầu độc giả, động cơ cảm xúc hoặc mô-đun tái sử dụng được, ghi vào `module_source_path`.
   - Với `{duong-dan-truyen-doi-chieu}/cot-truyen/nhip-do.md` tồn tại, chọn 1 mục `rhythm_reference` từ đẩy tiến thông tin then chốt, điểm chạm cảm xúc, bùng nổ/hạ nhiệt, ghi vào `rhythm_source_path`.
   - Nếu cả hai tệp thẩm quyền đều tồn tại nhưng mô tả cảm xúc độc giả hoặc điểm bùng nổ cho cùng một chương/mô-đun lại mâu thuẫn nhau, giữ cả hai tóm tắt nguyên văn và trả về `gaps.module_rhythm_conflict: true` cùng `gaps.conflict: "..."`; bên gọi xử lý theo quy tắc hai tệp thẩm quyền ưu tiên hơn `bao-cao-phan-tich.md` / `tuyen-truyen.md`, cấm tự ý viết lại
   - **Khi chỉ mượn cấu trúc thì dừng tại đây**, chỉ trả về hai tóm tắt cấu trúc và nguồn, `style_profile_path`, `style_profile_summary`, `matched_chapter_K`, `matched_chapter_techniques` đều là `null`, `anchor_excerpts: []`. Không đọc văn phong, nguyên tác hay chương, không báo thiếu văn phong.
6. **Đọc văn phong**:
   - `Read {duong-dan-truyen-doi-chieu}/van-phong.md`
   - Không tồn tại → trả về `gaps.profile_missing: true, expected_path: "..."`, **không tiếp tục các bước sau**; bản thân thư mục truyện hợp lệ, không được đổi thành `benchmark_book_missing` — bên gọi quyết định tiếp tục hay dừng theo `custom_style`
   - Kiểm tra "Văn phong khả dụng: Không" trong "Nhật ký tạo" → trả về `gaps.profile_degenerate: true`, về sau không dùng văn phong làm ràng buộc mạnh
7. **Kiểm tra khả dụng (chỉ đọc thực thi được)**:
   - Agent này chỉ có `Read/Glob/Grep`, không thể gọi `Bash/stat`.
   - Chỉ đọc "Nhật ký tạo" của tệp văn phong: nếu ghi rõ "Văn phong khả dụng: Không" hoặc "Cần tạo lại" hay dấu hiệu không khả dụng tương tự → `gaps.profile_stale: true` hoặc `gaps.profile_degenerate: true`, và ghi rõ lý do trong `stale_reason`.
   - Không phán là không khả dụng chỉ vì thiếu tệp nguyên tác nhưng đã có neo hợp lệ. Không so sánh thời gian tệp; khi không có giải thích hết hạn rõ ràng thì `profile_stale: false`.
8. **Đọc ứng viên**: kết hợp `cot-truyen/nhip-do.md` và dàn ý chi tiết chương này để chốt phạm vi ứng viên, đọc `chuong/*-tom-tat.md` của ứng viên, so sánh hoàn cảnh nhân vật, cách xung đột tăng nhiệt, bước ngoặt cảm xúc và điểm rơi. Trường tông chỉ là manh mối đọc.
9. **Đánh giá độ phù hợp**: khi không có chương phù hợp thì gắn `gaps.tone_match_failed: true`, bỏ qua đọc chương, vẫn trả về tóm tắt văn phong và cấu trúc đã được phép dùng.
10. **Chọn chương**: khi có nhiều chương hợp nhau, chọn một chương theo kỳ vọng độc giả và chức năng phân cảnh mà chương này cần trả thưởng, nêu rõ sự đánh đổi. Cấm chọn chương theo số lần từ khóa hay thứ tự tệp.
11. **Đọc tài liệu chương khớp**:
    - Trước tiên `Read {duong-dan-truyen-doi-chieu}/chuong/chuong-K-tom-tat.md`, trích xuất chuỗi tông chương này, sự kiện then chốt, nút điểm đã/cảm xúc
    - Tóm tắt nhẹ bản mới đọc trực tiếp các trường "Thay đổi thông tin", "Thay đổi trạng thái", "Móc câu cuối chương", "Nhịp ba chiều"; nếu tóm tắt cũ thiếu các trường này thì đọc thêm bảng "Thông tin then chốt và thủ pháp mở rộng" làm bằng chứng/bổ sung cho `matched_chapter_techniques`; cả hai đều không ghi đè `cot-truyen/nhip-do.md`
    - Nếu `{duong-dan-truyen-doi-chieu}/chuong/chuong-K-phan-tich-sau.md` tồn tại, đọc thêm và trích xuất "Yếu tố tham khảo" + tầng phản ứng + loại móc câu cuối chương
    - Nếu không có bản phân tích sâu cùng chương (thường gặp: chỉ ba chương vàng mở đầu có phân tích sâu), đừng thất bại; lùi về đọc chương có tông gần nhất trong `chuong-1-phan-tich-sau.md`, `chuong-2-phan-tich-sau.md`, `chuong-3-phan-tich-sau.md`, hoặc chỉ dùng "Kỹ thuật tham khảo" trong văn phong
    - Đánh dấu fallback này trong `gaps.matched_deep_dive_missing: true`
12. **Trích xuất đoạn neo nguyên văn** (từ trong tệp văn phong):
    - Đọc tất cả các đoạn gắn nhãn theo tông từ mục `## Đoạn neo nguyên văn` của tệp văn phong
    - Đọc từng đoạn về giọng điệu thực tế, ngắt dòng và đẩy tiến hội thoại, chọn 1–2 đoạn hợp với chương này, không có đoạn nào hợp thì để trống
    - Truyền nguyên vẹn nội dung neo gốc (thường 150–250 từ, không cắt cụt hay tóm tắt)
13. **Trả về JSON có cấu trúc**: `source_files` chỉ liệt kê các tệp thực tế đã đọc lần này, đường dẫn ví dụ thay bằng nguồn lần này

## Thiếu là dừng và hạ cấp

- Khi thiếu một trong hai sản phẩm chính (`cot-truyen/mo-dun-cam-xuc.md`, `cot-truyen/nhip-do.md`), trả về `missing_primary_contract` cùng `repair_action` và dừng chuẩn bị.
- Khi không dò thấy thư mục truyện đối chiếu chính đã đăng ký, trả về `benchmark_book_missing` cùng `expected_path`, không đổi truyện.
- Thư mục truyện có nhưng thiếu `van-phong.md` xếp vào `profile_missing`, để bên gọi quyết định tiếp tục hay dừng theo `custom_style`.

## Cấu trúc đầu ra

```json
{
  "query_type": "benchmark_style_load",
  "results": {
    "style_profile_path": "doi-chieu/{ten-truyen}/van-phong.md",
    "style_profile_summary": "<≤150 từ, trích xuất cốt lõi: thói quen dấu câu + thủ pháp hội thoại + mô thức luân chuyển cảm xúc>",
    "selected_emotion_module": "<từ cot-truyen/mo-dun-cam-xuc.md chọn ra độc giả muốn xem gì / chuỗi cảm xúc / đơn vị kịch tính / mục thay thế được / điều không được chép nguyên; thiếu thì null>",
    "rhythm_reference": "<từ cot-truyen/nhip-do.md chọn ra đẩy tiến thông tin then chốt / điểm chạm cảm xúc / nhịp bùng nổ / tham khảo hạ nhiệt; thiếu thì null>",
    "module_source_path": "doi-chieu/{ten-truyen}/cot-truyen/mo-dun-cam-xuc.md",
    "rhythm_source_path": "doi-chieu/{ten-truyen}/cot-truyen/nhip-do.md",
    "matched_chapter_K": 14,
    "matched_chapter_techniques": "<tóm tắt chương khớp + yếu tố tham khảo từ phân tích sâu / fallback ba chương vàng, ≤250 từ>",
    "anchor_excerpts": [
      {"tone": "bi thương", "source": "Chương 14 đoạn 7 (dòng 823-901)", "demo_point": "thủ pháp ẩn ý hội thoại", "text": "<đoạn neo nguyên văn>"},
      {"tone": "nhiệt huyết", "source": "Chương 8 đoạn 3 (dòng 401-465)", "demo_point": "nhịp đệm và giải phóng điểm đã", "text": "<150-350 từ nguyên văn>"}
    ]
  },
  "source_files": ["thiet-lap/dinh-vi-the-loai.md", "doi-chieu/{ten-truyen}/cot-truyen/mo-dun-cam-xuc.md", "doi-chieu/{ten-truyen}/cot-truyen/nhip-do.md", "doi-chieu/{ten-truyen}/van-phong.md", "doi-chieu/{ten-truyen}/chuong/chuong-14-phan-tich-sau.md"],
  "gaps": {
    "no_benchmark": false,
    "module_missing": false,
    "rhythm_missing": false,
    "module_rhythm_conflict": false,
    "conflict": null,
    "missing_primary_contract": false,
    "repair_action": null,
    "profile_missing": false,
    "profile_stale": false,
    "profile_degenerate": false,
    "stale_reason": null,
    "main_benchmark_unspecified": false,
    "benchmark_book_missing": false,
    "self_benchmark_ignored": false,
    "tone_match_failed": false,
    "matched_deep_dive_missing": false
  }
}
```

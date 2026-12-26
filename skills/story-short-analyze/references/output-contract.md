# Quy ước đầu ra, danh sách nghiệm thu và chuẩn diễn đạt báo cáo

> Tiêu chuẩn duy nhất cho đầu ra và nghiệm thu của `story-short-analyze`. Cả hai chặng đều đọc file này; quy trình `story-short-write` phía sau đọc theo tên file cố định `bao-cao-phan-tich.md`, `nut-tinh-tiet.md`, `thu-phap-viet.md`, `_meta.json` và `nguyen-tac/`, không được đổi tên.

## Thư mục đầu ra và ánh xạ Stage -> File

```text
kho-phan-tich/{ten-sach}/
├── nguyen-tac/             # Bản sao lưu file nguồn (giữ lại khi phân tích lại)
├── bao-cao-phan-tich.md    # Báo cáo tổng hợp Stage 2–6
├── nut-tinh-tiet.md        # Nút mịn + phân đoạn cốt truyện và chuỗi cốt truyện liên hoàn
├── thu-phap-viet.md        # Bảng khám + 3 đoạn trích + thủ pháp cốt lõi + câu hay/thoại đắt + cảnh cốt lõi + tránh bẫy
└── _meta.json              # Siêu dữ liệu và tóm tắt đếm số (v2.1)
```

| Stage | Tên | File đích | Sản phẩm cốt lõi |
|---|---|---|---|
| 2 | Cấu trúc, nút và phân đoạn cốt truyện | `bao-cao-phan-tich.md` + `nut-tinh-tiet.md` | Thể loại, hạt nhân câu chuyện (đường cảm xúc cốt lõi + 80/20), tóm tắt, cấu trúc 5 đoạn, dòng thời gian; nút và phân đoạn / chuỗi cốt truyện |
| 3 | Tuyến cảm xúc và điểm nổ | `bao-cao-phan-tich.md` | Đường cong cảm xúc, điểm nổ (40% đầu vs 60% sau), kỳ vọng 5 đoạn, móc câu và điểm ngắt trả phí |
| 4 | Cú lật và thủ pháp viết | `bao-cao-phan-tich.md` + `thu-phap-viet.md` | Cú lật chính / báo ứng và cú lật tiền đề; bảng khám + 3 đoạn trích + thủ pháp cốt lõi + câu hay và thoại đắt + cảnh cốt lõi |
| 5 | Nhân vật và đầu cuối | `bao-cao-phan-tich.md` | Nhân vật và quan hệ sáng-tối, lời dẫn và mở đầu, kết bài và hô ứng, thu hồi móc câu |
| 6 | Đánh giá tổng hợp và ghi số đếm | `bao-cao-phan-tich.md` + `thu-phap-viet.md` + `_meta.json` | Đánh giá 5 chiều, cấu trúc chính, tầng gửi bài, điểm yếu bản gốc (đồng bộ 1–3 lỗi nặng nhất vào mục tránh bẫy), cấu trúc tái sử dụng và đếm số |

## Schema `_meta.json`

```jsonc
{
  "version": "2.1",
  "word_count": 8240,                   // total_chars thực đo từ measure-short-metrics.js
  "genre_detected": "Truy thê hỏa táng trường", // 1 trong các giá trị của analysis-short-genres.md hoặc "Truyện ngắn tổng hợp"
  "created_at": "{ISO8601 UTC}",
  "stages_completed": [2, 3, 4, 5],
  "last_stage_in_progress": null,
  "structure_counts": {                 // Stage 6 ghi một lần; điền trung thực, có thể bằng 0
    "beats": 5,                         // số đoạn thực tế của cấu trúc 5 đoạn (≥ 1)
    "hooks": 6,                         // số móc câu đứng vững (Stage 3)
    "setup_clues": 3,                   // số manh mối dọn cho cú lật (Stage 4; không có cú lật điền 0)
    "character_archetypes": 2,          // số nhân vật có tương phản (Stage 5)
    "reusable_structures": 2,           // số mục cấu trúc tái sử dụng (Stage 6)
    "reversal_type": "Lật góc nhìn",    // Lật góc nhìn / Lật thân phận / Lật động cơ / Lật dòng thời gian / Lật thông tin / Lật nhận thức / Không có cú lật
    "plot_units": 4,                    // tùy chọn: số phân đoạn cốt truyện (nut-tinh-tiet.md)
    "plot_chains": 1,                   // tùy chọn: số chuỗi cốt truyện liên hoàn (nut-tinh-tiet.md)
    "golden_quotes": 4                  // tùy chọn: số câu hay và thoại đắt (thu-phap-viet.md)
  },
  "voice_metrics": {                    // Stage 6 ghi, khớp với bảng khám thực đo trong thu-phap-viet.md
    "median_para_chars": 20,            // trung vị độ dài đoạn do script đo
    "single_sentence_para_rate": 0.85,  // tỷ lệ câu đơn thành đoạn do script đo (0~1)
    "dialogue_ratio": 0.32,             // tỷ trọng đối thoại do script đo (0~1)
    "first_dialogue_char": 110,         // vị trí xuất hiện câu thoại đầu do script đo (không có điền null)
    "hook_rate": 0.75,                  // tỷ lệ điểm khóa cuối phần (trừ phần cuối) (0~1)
    "paywall_ratio": 0.38,              // tùy chọn: tỷ lệ số từ tích lũy điểm ngắt trả phí thực đo (0~1 hoặc null)
    "ending_type": "Thanh toán rõ ràng" // Thanh toán rõ ràng / Truy hối hỏa táng trường / HE phát đường / Bỏ ngỏ rợn người / Dư vị kiềm chế / Mở
  }
}
```

> Quy ước `version: "2.1"`: trường `voice_metrics` mới là mục bắt buộc chặn lỗi ở bản 2.1, khi phía sau đọc đầu ra 2.0 cũ thì xem như tùy chọn tương thích; chỉ tăng số major khi đổi tên trường hoặc thay đổi phá vỡ tương thích.

## Thứ tự ghi và giao thức Resume

1. **Trước khi bắt đầu**: ghi `last_stage_in_progress = N`.
2. **Sau khi viết xong**: xác nhận file khác rỗng và nội dung thêm mới hợp lý (ví dụ `bao-cao-phan-tich.md` giai đoạn này ≥ 150 từ; Stage 4 xác nhận `thu-phap-viet.md` đủ bảng khám và 3 đoạn trích).
3. **Nộp tiến độ**: Stage 2–5 xóa rỗng `last_stage_in_progress` và nối `N` vào `stages_completed[]`; Stage 6 bắt buộc ghi trước `structure_counts` cùng `voice_metrics` và vượt qua 3 cổng nghiệm thu bên dưới rồi mới xóa rỗng `last_stage_in_progress` và nối `6`. Thất bại thì giữ nguyên `last_stage_in_progress = N`.
4. **Chạy tiếp và ghi đè**:
   - Trước khi chạy tiếp nếu `genre_detected` cũ đã ngưng dùng, dựa vào bản gốc và Stage 2 xác định lại thể loại hiện hành theo xung đột chính và kết cục, cấm đổi tên thẳng từ nhãn cũ. Chỉ cập nhật trường thể loại và phân loại trong báo cáo, giữ nguyên bản gốc và các giai đoạn đã xong rồi chạy lại kiểm tra.
   - `last_stage_in_progress` khác rỗng -> sản phẩm dở dang của giai đoạn đó không đáng tin, cắt bỏ phần dở đã nối thêm rồi **chạy lại từ đầu giai đoạn đó** (riêng Stage 6 chưa đạt nghiệm thu thì chỉ bổ sung chỗ thiếu và kiểm lại).
   - `last_stage_in_progress` rỗng và chưa chứa `6` -> chạy tiếp từ `max(stages_completed) + 1` (mảng rỗng bắt đầu từ Stage 2).
   - Đã chứa `6` -> chỉ đưa 2 lựa chọn ghi đè hoặc hủy; khi ghi đè thì lưu trữ đầu ra cũ vào `kho-phan-tich/{ten-sach}/_archive_{moc-thoi-gian}/` (giữ nguyên `nguyen-tac/` không đụng vào).

## Điểm kết nối 3 cổng nghiệm thu Stage 6

1. **Tự kiểm tra cách diễn đạt báo cáo**: chỉ quét lời viết của chính chuyên viên phân tích trong `bao-cao-phan-tich.md`, bỏ qua phần trích dẫn bản gốc (dòng `>`, trích ngoặc kép trong bảng, đoạn trích cảm giác ngôn từ); không sửa bản gốc và không chấm xem bản gốc có phải AI viết không.
   - **3 yếu tố**: mỗi nhận định cốt lõi ghi rõ "Kết luận + Bằng chứng/vị trí bản gốc + Hiệu quả với độc giả"; thiếu bằng chứng ghi "Thiếu bằng chứng / Chờ kiểm tra lại".
   - **Cách diễn đạt rủi ro cao (gặp là phải sửa)**: mẫu câu phủ định rồi lật ngược ("không phải A, mà là B"), câu đệm sáo rỗng ("không khó để nhận ra / rõ ràng là / đáng chú ý là"), lời báo trước kiểu văn mẫu ("bánh răng vận mệnh / chỉ mới bắt đầu"), từ khen vạn năng không bằng chứng ("sâu sắc tận cùng / dồn dập lớp lang / nhịp điệu chặt chẽ"), chẻ vụn máy móc ("trước tiên / tiếp theo / nữa là / cuối cùng"), đoán tâm lý tác giả ("tác giả muốn nói với chúng ta").
2. **Kiểm tra `_meta.json` và định dạng bằng script**: chạy `node scripts/validate-short-output.js kho-phan-tich/{ten-sach}` để tự động kiểm các file bắt buộc, `_meta.json` (`beats ≥ 1`, số đếm không âm, giá trị danh mục hợp lệ, 6 mục `voice_metrics`) cùng bảng khám và 3 đoạn trích trong `thu-phap-viet.md`, đồng thời đối chiếu số đếm khớp với thân báo cáo.
3. **Quét các mục `[BLOCK]`**: rà soát toàn bộ mục `[BLOCK]` ở bảng dưới. Mục nào bản gốc thật sự không có thì ghi rõ "Bản gốc không có" kèm căn cứ là đạt; mục thiếu thật thì chặn lại bắt quay về bổ sung. Mục thiếu `[WARN]` không chặn mà ghi vào danh sách "Cần bổ sung" cuối `bao-cao-phan-tich.md`.

## Danh sách kiểm tra chất lượng

- **Stage 2**: `[BLOCK]` Thể loại hợp lệ; hạt nhân câu chuyện (đường cảm xúc cốt lõi + 80/20); cấu trúc 5 đoạn kèm số từ / tỷ trọng / chức năng (bản dở ghi thực tế các đoạn đã có); nút tình tiết phủ biến đổi thực chất, kèm lời gốc và số phần / vị trí từ / cảm xúc. `[WARN]` Phân đoạn cốt truyện và chuỗi liên hoàn, loại kết cục, ngôi kể và dòng thời gian.
- **Stage 3**: `[BLOCK]` Đường cong cảm xúc (đầu cuối, bước ngoặt + đặc trưng đường cong); điểm nổ 6 chiều và phân bố 40% đầu / 60% sau; móc câu và điểm ngắt trả phí (kèm tỷ lệ điểm khóa). `[WARN]` Nhãn móc câu từng nút, bảng cảm giác kỳ vọng.
- **Stage 4**: `[BLOCK]` Loại cú lật và manh mối (không có cú lật ghi rõ); `thu-phap-viet.md` gồm **bảng khám thực đo 9 mục** (điền từ script, cấm đoán) + **3 đoạn trích nguyên văn 120–220 từ** (lời dẫn / giao tranh / cao trào, ngọt sủng lấy giằng co và đường cao) + ≥ 5 thủ pháp cốt lõi. `[WARN]` Cú lật tiền đề, hướng đánh lạc, mô thức đối thoại, câu hay và thoại đắt (3–6 mục) cùng khai triển thông tin cảnh cốt lõi (1–3 cảnh).
- **Stage 5**: `[BLOCK]` Toàn bộ nhân vật có tên (phân loại, nhãn tương phản và điểm kéo thù hận / đồng cảm); trích gốc lời dẫn / 3 câu đầu, xung đột đầu và kiểm tra mở bài. `[WARN]` Đối chiếu tương phản, diễn biến quan hệ, hô ứng đầu cuối và thu hồi móc câu.
- **Stage 6**: `[BLOCK]` Đánh giá 5 chiều kèm dẫn chứng bản gốc; bảng cấu trúc chính; cấu trúc tái sử dụng gồm thể loại áp dụng / điều kiện thất bại / cấm chép nguyên; `_meta.json` ghi hợp lệ. `[WARN]` Nhận xét một câu, tầng gửi bài, điểm yếu bản gốc (đồng bộ 1–3 cái bẫy chí mạng nhất vào mục tránh bẫy của `thu-phap-viet.md`).

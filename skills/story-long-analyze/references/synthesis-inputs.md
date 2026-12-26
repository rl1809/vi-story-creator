# Stage 3–5: Lấy dữ liệu và bảo toàn sự thật

Các giai đoạn Stage 3, 4, 5 đều đọc file này.

## Lấy dữ liệu

Dùng lệnh chỉ đọc `digest` để trích xuất theo nhu cầu các quan sát xuyên chương và trường từng chương (xuất Markdown), không đọc lại toàn bộ cache hay bản gốc:

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" digest --root "{thu-muc-phan-tich}" --part observations [--chapters 1-60]
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" digest --root "{thu-muc-phan-tich}" --part chapters --chapters 1-60 --fields Nhịp 3 chiều,Liên quan,Biến đổi trạng thái --points brief
```

- `observations`: tổng hợp quan sát xuyên chương theo từng chương (điểm cốt truyện, ứng viên hé lộ, biến đổi quan hệ, đỉnh đáy, trạng thái chuyển lô) — nguồn dữ liệu chính cho Stage 3–4.
- `chapters`: trích xuất các trường cấp chương (khái quát, sự kiện then chốt, nhân quả, kết cục cục diện, liên quan, biến đổi thông tin, biến đổi trạng thái, nhịp 3 chiều, móc câu cuối chương, bằng chứng); `--points brief` trả tiêu đề / loại / tông giọng, `full` kèm tả thực.
- Khi ngữ cảnh không chứa hết thì chia cửa sổ bằng `--chapters` rồi gộp lại; chỉ khi xung đột bằng chứng then chốt mới đọc định điểm tóm tắt một chương; dự án cũ không có cache thì tái sử dụng trực tiếp tư liệu hiện có, thiếu bằng chứng gắn Chưa rõ / Chờ kiểm chứng; Stage 3–5 tuyệt đối không đọc lại bản gốc, Stage 6 chỉ lấy 4–6 đoạn neo định điểm theo chỉ mục.

## Mức bằng chứng và đánh dấu giai đoạn

Suy luận trong file tầng dưới gắn 3 mức: `A Rõ ràng` (tư liệu nêu thẳng), `B Suy đoán mạnh` (nhiều chi tiết cùng củng cố), `C Tạm định` (thiếu bằng chứng chờ kiểm chứng); báo cáo gửi tác giả không ghi chữ cái mà nói bằng ngôn ngữ đời thường theo `author-facing.md`.

Viết xong sản phẩm Stage 3–5 rồi mới đánh dấu hoàn tất (Stage 3 cần đủ `nhip-do.md` và `mo-dun-cam-xuc.md`; Stage 4 cần tối thiểu 1 hồ sơ nhân vật và 1 thiết lập; Stage 5 cần báo cáo chính; có thể truyền nhiều lần `--output` để đăng ký sản phẩm chính, script sẽ kiểm tra đồng thời định dạng và báo `contract_warnings`):

```text
node "{story-long-analyze skill root}/scripts/manage_analysis_run.js" mark-stage --root "{thu-muc-phan-tich}" --stage stage3 --output "cot-truyen/nhip-do.md" --output "cot-truyen/mo-dun-cam-xuc.md"
```

## Bảo toàn sự thật

Không dựa vào lẽ thường để tự điền thông tin tư liệu chưa cung cấp: cấp độ sức mạnh, chỉ số, khoảng cách, số thế lực, chủ sở hữu lời thoại, chương xuất hiện đều phải trỏ ngược được về bằng chứng lô hoặc kết quả cũ; không tra thấy thì đổi thành "Bản gốc không nêu rõ / Tài liệu cũ không cung cấp" hoặc xóa bỏ; không dùng lẫn thuộc tính, cấp độ, lời thoại, số liệu thống kê của các thực thể liền kề; viết xong phải kiểm tra chọn mẫu lại.

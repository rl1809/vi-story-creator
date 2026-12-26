# story-review: Duy trì file theo dõi khi chốt sổ thẩm định

Việc duy trì dữ liệu theo dõi nhất loạt giao dịch qua `scripts/tracking_commit.js` (Node.js 18+) của skill này dưới dạng JSON có cấu trúc. **Chỉ chế độ full / lean mới được duy trì `theo-doi/`; chế độ solo không sửa bất kỳ file theo dõi nào.** Cấm chỉnh tay hoặc ghi nối trực tiếp vào `phuc-but.md`, ảnh chụp nhân vật, dòng thời gian, nhật ký theo chương hoặc `ngu-canh.md`.

## Các bước thực thi

1. **Kiểm tra trạng thái trước**: chạy `node scripts/tracking_commit.js check --project {goc-du-an}` (cần chặn nghiêm ngặt độ trôi view phái sinh thì thêm `--strict`). Trả về `drift_warnings` (exit 0) nghĩa là file Markdown phái sinh đã bị sửa tay, cần xác nhận hút ngược về bản hiệu đính hay dựng lại từ `_tracking-state.json`; exit 2 thì xử lý theo mục lỗi bên dưới.
2. **Xác định có hiệu đính không**: chỉ khi bằng chứng bản thảo cho thấy dữ kiện theo dõi hiện tại có sai sót (phục bút quá hạn, sót móc câu mở, trạng thái nhân vật, dòng thời gian khách quan, nhận thức độc giả) mới bảo trì, gom vào giao dịch `mode=revision` của chương chứa bằng chứng. Ý kiến thẩm định và gợi ý viết không đưa vào theo dõi.
3. **Soạn thảo và điền đủ giao dịch cùng chương**: chạy `node scripts/tracking_commit.js draft --project {goc-du-an} --chapter {N}`, bản nháp điền sẵn ở `.story/work/chuong-NNN/tracking.json` (đồng thời xuất toàn bộ ảnh chụp nhân vật sang `snapshots/`). Giữ nguyên các mục còn đúng trong bản ghi cũ, chỉ sửa các biến đổi có bằng chứng bản thảo; nhân vật / phục bút / dòng thời gian / ngữ cảnh đều nộp giá trị hiện tại đầy đủ tính đến chương đã viết mới nhất.
4. **Nộp và kiểm tra lại**: chạy `node scripts/tracking_commit.js commit --project {goc-du-an} --input {file-giao-dich}`, sau đó chạy lại `check --project {goc-du-an}` xác nhận không có `drift_warnings` và toàn bộ view sinh tự động khớp với state.
5. **Lối thoát khi bản thảo đã bị đổi**: nếu khi nộp báo "số từ vượt phạm vi tác giả", không thử lại và không sửa bản ghi số từ; đưa sự thật cần sửa vào mục "Cần bạn quyết định" trong báo cáo, nhờ tác giả sang `$story-long-write` nhắn "sửa Chương N" và nộp lại đồng bộ dữ liệu theo dõi.

## Trường và ràng buộc của giao dịch `mode=revision`

- Bắt buộc ở tầng đỉnh: `schema_version` (1), `mode` (`"revision"`), `chapter`, `chapter_title`, `expected_state_revision` (lấy `state_revision` hiện tại, `draft` tự điền sẵn), `delta`, `context`, `character_snapshots`. Không ghi `wordcount`.
- `delta`: `result`, `character_changes`, `foreshadow_changes` (`upsert` trạng thái hiện tại theo ID, không thêm dòng trùng), `timeline_events` (`action` là `upsert/delete`, `reveal_chapter` của mục `Chưa hé lộ` bắt buộc là `null`), `constraints`, `next_chapter_commitments`. **Giao dịch `revision` không được nộp `retired_characters` (chỉ dùng cho `append`); khi xóa hoặc viết lại `long_term_constraints` / `continuity_risks` sẵn có bắt buộc khai báo trong `delta.retired_context_items`.**
- `context`: chỉ nộp 4 mục — `position`, `long_term_constraints` (khuyên ≤ 6 mục), `active_character_names` (khuyên ≤ 20 người, bắt buộc đã có ảnh chụp), `continuity_risks` (khuyên ≤ 5 mục); không tự điền `recent_chapters` hay `next_chapter_commitments` (công cụ tự tính, điền tay sẽ báo exit 2).
- `character_snapshots`: nhân vật tái sử dụng cốt lõi bắt buộc đồng thời xuất hiện trong `character_changes`, và nộp ảnh chụp mới đầy đủ trên nền ảnh chụp cũ; nhân vật tạm thời chỉ ghi trong `character_changes`.

## Trần dung lượng và xử lý lỗi

- Nhật ký theo chương hướng tới ≤ 2048 byte (khoảng 500–650 từ, trần mềm 3584 byte / khoảng 1.000 từ), `ngu-canh.md` khuyên ≤ 12288 byte (vượt chỉ ra `warnings`), trần cứng an toàn một view là 65536 byte. `ngu-canh.md` được state tự sinh cố định 7 mục: `Vị trí hiện tại`, `Ràng buộc dài hạn`, `Trạng thái nhân vật cốt lõi`, `Phục bút hoạt động`, `Tóm tắt nhanh 3 chương gần nhất`, `Cam kết chương sau`, `Rủi ro liên tục`.
- Gặp `chapter delta N already exists with different content`: thường do xung đột với file nhật ký viết tay, xóa file viết tay rồi chạy lại giao dịch.
- Khi view và state không khớp, dùng giao dịch `mode=revision` mới của cùng chương để dựng lại, không chạy lại đầu vào cũ đã dọn và không sửa tay file Markdown sinh tự động.

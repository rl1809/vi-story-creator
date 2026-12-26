# Khởi tạo theo dõi và suy ngược ảnh chụp nhân vật cốt lõi (chỉ truyện dài)

Phase 4 đọc đầy đủ file này. Chương chốt, quyết định xử lý bản nháp dở và cách chia tập lấy từ nhật ký nhập; bằng chứng lấy từ `kho-phan-tich/{ten-sach-nhap}/` (`nhan-vat/*.md`, `nhan-vat/quan-he-nhan-vat.md`, `chuong/chuong-N-tom-tat.md`, `cot-truyen/*.md`) và `dan-y/` của dự án, không đọc lại bản gốc.

**Quy tắc bắt buộc**: phải chạy `scripts/tracking_commit.js init` để sinh `theo-doi/` trong một lần, cấm mô hình tự viết tay các file theo dõi; nếu đã có `_tracking-state.json` thì cấm chạy `init` lại (khi dữ liệu theo dõi cũ không có JSON này, `init` sẽ tự động lưu trữ nguyên trạng vào `theo-doi/_luu-tru-theo-doi-cu/`).

## Di chuyển trực tiếp từ dữ liệu theo dõi cũ (đã có `theo-doi/` và bản thảo, thiếu `_tracking-state.json`)

Không chạy lại phân tích toàn truyện, không đụng vào bản thảo và thiết lập, dựng lại theo dõi trực tiếp: (1) Tìm số chương hoàn chỉnh lớn nhất `N`; (2) Từ `theo-doi/` cũ và 3–5 chương gần nhất suy ngược ảnh chụp nhân vật, phục bút chưa thu, dòng thời gian, ràng buộc dài hạn và cam kết chương sau; (3) Chạy `tracking_commit.js init` với `last_chapter=N` (file cũ tự động lưu vào `theo-doi/_luu-tru-theo-doi-cu/`) và vượt qua `check`, rồi quay về `$story-long-write` viết tiếp Chương `N+1`.

## Một, Các bước suy ngược và khởi tạo

1. **Chương chốt `last_chapter`**: điền chương hoàn chỉnh cuối cùng `N` (ghi vào `imported_through_chapter=N`), Chương 1..N không tạo giả nhật ký theo chương, việc viết tiếp bắt đầu từ N+1; khi chương cuối là bản nháp dở, ảnh chụp/phục bút/dòng thời gian đều chốt ở chương hoàn chỉnh ngay trước đó, quyết định về bản nháp dở đưa vào `continuity_risks`.
2. **Ảnh chụp nhân vật cốt lõi `character_snapshots`**: chỉ lập ảnh chụp riêng cho nhân vật chính, phản diện và nhân vật phụ cốt lõi (không lập cho người qua đường), gộp về giá trị hiện tại tính đến Chương N: `identity`, `location`, `goal`, `state`, `abilities_resources`, `relationships`, `knowledge` (chỉ những gì bản thân nhân vật biết, cấm trộn sự thật của tác giả), `open_threads` (việc chưa kết có bằng chứng trong bản thảo).
3. **Phục bút `foreshadow`**: chỉ trích xuất phục bút có bằng chứng trong bản thảo, mỗi ID một dòng: `id` (`F001`), `status` (`Đã gieo / Đã thu hồi / Hết hạn / Từ bỏ`), `importance` (`Cao / Trung bình / Thấp`), `planted_chapter ≤ N`.
4. **Dòng thời gian `timeline_events`**: ngày rõ ràng ghi trực tiếp, suy đoán gắn `[Suy đoán]`, không có mốc đối chiếu ghi "Chưa rõ thời gian"; ghi đồng thời `objective_fact` và `reader_knowledge`, `reveal_status` chọn `Chưa hé lộ` (`reveal_chapter: null`) / `Hé lộ một phần` / `Đã hé lộ` (cấm viết sự kiện sẽ hé lộ trong tương lai như chuyện đã xảy ra).
5. **Thẻ trạng thái viết tiếp `context`**: điền `position`, `long_term_constraints`, `active_character_names`, `continuity_risks`, `recent_chapters` (≤ 3 chương tăng dần), `next_chapter_commitments`, để script sinh cố định 7 mục trong `theo-doi/ngu-canh.md`.
6. **Thực thi**: ghi file giao dịch `{thu-muc-sach}/.story/work/init.json` (không ghi vào `/tmp` hoặc thư mục gốc sách), chạy bằng Node 18+:

```text
node {story-import skill root}/scripts/tracking_commit.js init --project {thu-muc-sach} --input {thu-muc-sach}/.story/work/init.json
node {story-import skill root}/scripts/tracking_commit.js check --project {thu-muc-sach} [--strict]
```

## Hai, Định dạng giao dịch khởi tạo và quy tắc dung lượng

Cấu trúc `init.json` (điền theo bản thảo đã đọc, cấm chép nguyên chỗ trống):

```json
{
  "schema_version": 1, "book_title": "{tên sách}", "last_chapter": 10,
  "context": {
    "position": {"volume": "Tập 1", "volume_start_chapter": 1, "story_time": "{thời gian}", "scene": "{bối cảnh}"},
    "long_term_constraints": ["{ràng buộc dài hạn}"], "active_character_names": ["{nhân vật chính}"], "continuity_risks": [],
    "recent_chapters": [{"chapter": 10, "summary": "{tóm tắt chương gần đây}"}], "next_chapter_commitments": ["{cam kết chương sau}"]
  },
  "character_snapshots": {"{nhân vật chính}": {"identity": "", "location": "", "goal": "", "state": "", "abilities_resources": [], "relationships": [], "knowledge": [], "open_threads": []}},
  "foreshadow": [{"id": "F001", "summary": "", "planted_chapter": 10, "planned_resolution_chapter": null, "status": "Đã gieo", "importance": "Trung bình"}],
  "timeline_events": [{"id": "E001", "story_time": "", "objective_fact": "", "reader_knowledge": "", "reveal_status": "Đã hé lộ", "reveal_chapter": 10, "characters": ["{nhân vật chính}"]}]
}
```

**Dung lượng**: cảnh báo mềm (`warnings`, không chặn) — `recent_chapters[].summary` ≤ 360B (khoảng 90–120 từ), mỗi mục trong danh sách nhân vật ≤ 600B, mỗi ảnh chụp nhân vật ≤ 16384B, `active_character_names` (chỉ gồm người xuất hiện chương sau và đã có ảnh chụp) ≤ 20 người, `long_term_constraints` ≤ 6 mục, `ngu-canh.md` ≤ 12288B (cố định 7 mục, phục bút hoạt động ≤ 8 mục); giới hạn cứng cho một file view là **65536B** (vượt ngưỡng sẽ từ chối ghi). Có thể chạy `tracking_commit.js init-draft` trước để tạo khung mẫu, báo lỗi thì sửa `init.json` rồi chạy lại.

## Ba, Nghiệm thu

Chạy thành công sẽ sinh `theo-doi/` (`_tracking-state.json`, `ngu-canh.md`, thư mục rỗng `nhat-ky-chuong/`, `trang-thai-nhan-vat/{ten}.md`, `phuc-but.md`, `dong-thoi-gian/{su-that-tac-gia,doc-gia-da-biet}.md`):

- [ ] `tracking_commit.js check` đạt và không có `drift_warnings` (kiểm tra nghiêm ngặt thêm `--strict`)
- [ ] `imported_through_chapter` = chương hoàn chỉnh cuối cùng, bản nháp dở chưa có hiệu lực sớm; `nhat-ky-chuong/` đang rỗng
- [ ] Đủ ảnh chụp nhân vật cốt lõi và `knowledge` không chứa sự thật tác giả; `phuc-but.md` mỗi ID tối đa một dòng; `doc-gia-da-biet.md` không lộ sự thật sớm; `ngu-canh.md` cố định 7 mục

Đạt thì đánh dấu "Khởi tạo theo dõi", có thể xóa `init.json`; nhắc mở hội thoại mới theo [quy tắc chuyển ngữ cảnh của SKILL.md](../SKILL.md#lịch-trình-và-bàn-giao).

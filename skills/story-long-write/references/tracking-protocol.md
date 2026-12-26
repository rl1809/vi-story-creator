# Thư mục dự án, khởi tạo theo dõi và giao thức giao dịch (`tracking-protocol`)

> Ai đọc: đọc khi khởi tạo theo dõi cho Chương 1 truyện mới, kiểm tra thiếu thư mục, hoặc khi `tracking_commit.js` / `storyctl.js` báo lỗi; viết chương bình thường không cần đọc trước.

## 1. Cây thư mục dự án truyện dài

Chỉ bàn cấu trúc thì không tạo thư mục; giai đoạn lập kế hoạch chỉ tạo `thiet-lap/` và `dan-y/`, **chỉ trước khi viết chính văn lần đầu mới tạo `theo-doi/`**.

```text
{tên-truyện}/
├── thiet-lap/          # dinh-vi-the-loai.md, tom-tat-truyen.md, quan-he.md, van-phong.md (tùy chọn), nhan-vat/, the-luc/, the-gioi/
├── dan-y/              # dan-y.md, dan-y-tap-X.md (dùng outline_view.js trích đoạn), dan-y-chuong-XXX.md
├── chuong/             # chuong-XXX.md (viết xong lưu thẳng)
├── tham-chieu/{truyen}/ # bản sao từ kho-phan-tich/: chuong/, nhan-vat/, cot-truyen/, thiet-lap/, van-phong.md, bao-cao-phan-tich.md
├── theo-doi/           # _tracking-state.json (dữ liệu gốc), ngu-canh.md (7 mục), nhat-ky-chuong/, trang-thai-nhan-vat/, phuc-but.md, dong-thoi-gian/
└── .story/             # ghi-chu-dan-y/{ma-phan-doan}.md, work/chuong-NNN/ (file tạm, tự xóa sau khi commit)
```

## 2. Khởi tạo theo dõi ở chương đầu (chỉ khi chưa có `_tracking-state.json`)

Truyện mới khởi tạo từ `last_chapter: 0`: ghi JSON dưới đây vào `{thư mục truyện}/.story/work/init.json`, chạy `node {gốc skill}/scripts/tracking_commit.js init --project {thư mục truyện} --input {thư mục truyện}/.story/work/init.json`, thành công thì xóa file tạm (nếu là truyện nhập sẵn thì điền `last_chapter: N` cùng trạng thái thực tế, `recent_chapters` chỉ nhận `{"chapter": N, "summary": "tóm tắt một câu"}`).

```json
{
  "schema_version": 1, "book_title": "Tên truyện mẫu", "last_chapter": 0,
  "context": {
    "position": { "volume": "Tập 1", "volume_start_chapter": 1, "story_time": "Thời điểm mở đầu", "scene": "Bối cảnh mở đầu" },
    "long_term_constraints": ["Ràng buộc cốt lõi toàn truyện"], "active_character_names": [],
    "continuity_risks": [], "recent_chapters": [], "next_chapter_commitments": ["Hành động lõi và móc câu Chương 1"]
  },
  "character_snapshots": {}, "foreshadow": [], "timeline_events": []
}
```

## 3. Lệnh script thường dùng và mã trạng thái (Node.js 18+)

```text
node {gốc skill}/scripts/tracking_commit.js init   --project {thư mục truyện} --input {thư mục truyện}/.story/work/init.json
node {gốc skill}/scripts/tracking_commit.js check  --project {thư mục truyện} [--strict]
node {gốc skill}/scripts/tracking_commit.js draft  --project {thư mục truyện} --chapter {N} [--allow-gap]
node {gốc skill}/scripts/storyctl.js chapter check  --project {thư mục truyện} --chapter {N} [--fix-punctuation] [--plain] [--min-chars MIN --max-chars MAX]
node {gốc skill}/scripts/storyctl.js chapter commit --project {thư mục truyện} --chapter {N} --input {thư mục truyện}/.story/work/chuong-{NNN}/tracking.json [--ack <id>:<lý-do> | --ack-all <lý-do>] [--allow-gap]
node {gốc skill}/scripts/storyctl.js chapter accept-current-length --project {thư mục truyện} --chapter {N} --input {thư mục truyện}/.story/work/chuong-{NNN}/tracking.json [--ack <id>:<lý-do>] [--force]
```

- **`chapter check`**: `ready` (exit 0) / `review_required` (exit 0, có mục cần rà văn phong) / `needs_decision` (exit 0, độ dài ngoài biên, nếu vượt sẽ kèm khoảng cắt gọn) / `blocked` (exit 1, thoái hóa hoặc lỗi cứng) / `invalid` (exit 1) / `tool_unavailable` (exit 3).
- **`chapter commit`**: còn `review_required` chưa xác nhận thì báo `REVIEW_ACK_REQUIRED`, sửa sạch hoặc gắn `--ack <id>:<lý-do>` / `--ack-all <lý-do>`; độ dài ngoài biên có thể gắn `--ack length:<lý-do>` hoặc đi đường `accept-current-length` (dưới một nửa mục tiêu sẽ báo `BELOW_ACCEPT_FLOOR`, chỉ khi tác giả khăng khăng giữ mới thêm `--force`).
- **Lệch `check`**: sửa tay file hiển thị phụ mặc định trả exit 0 kèm `drift_warnings` (sửa nhẹ chương đã commit xong chạy `draft` sẽ tự tạo `mode=revision`, chỉ khi ghi đè nháp sẵn mới thêm `--force`, rồi commit để xóa lệch `body_sha256`), có `--strict` sẽ trả exit 2. Gặp `chapter delta N already exists` thì xóa bản ghi viết tay rồi chạy lại.

## 4. JSON giao dịch từng chương và ràng buộc

```json
{
  "schema_version": 1, "mode": "append", "chapter": 1, "chapter_title": "Tên chương", "expected_state_revision": 0,
  "delta": {
    "result": "Một câu kết quả chương này",
    "character_changes": [{"name": "Tên nhân vật chính", "change": "Thay đổi ròng ở chương này"}],
    "foreshadow_changes": [{"action": "upsert", "id": "F001", "summary": "Nội dung", "planted_chapter": 1, "planned_resolution_chapter": null, "status": "Đã gài", "importance": "Trung"}],
    "timeline_events": [{"action": "upsert", "id": "E001", "story_time": "Thời điểm", "objective_fact": "Sự thật", "reader_knowledge": "Điều độc giả biết", "reveal_status": "Đã tiết lộ", "reveal_chapter": 1, "characters": ["Tên nhân vật chính"]}],
    "constraints": ["Ràng buộc mới"], "next_chapter_commitments": ["Cam kết cho chương sau"]
  },
  "context": {
    "position": {"volume": "Tập 1", "volume_start_chapter": 1, "story_time": "Thời điểm cuối chương", "scene": "Địa điểm cuối chương"},
    "long_term_constraints": ["Toàn bộ ràng buộc dài hạn"], "active_character_names": ["Nhân vật cốt lõi đang hoạt động"], "continuity_risks": ["Rủi ro mất liền mạch"]
  },
  "character_snapshots": {
    "Tên nhân vật chính": {
      "identity": "Thân phận", "location": "Vị trí", "goal": "Mục tiêu", "state": "Trạng thái",
      "abilities_resources": ["Năng lực/Tài sản"], "relationships": ["Quan hệ"], "knowledge": ["Điều đã biết"], "open_threads": ["Đầu mối chưa khép"]
    }
  }
}
```

- `draft` tự điền sẵn `expected_state_revision` và xuất snapshot vào `work/chuong-NNN/snapshots/`; chế độ `append` điền `delta` cùng snapshot có thay đổi, chế độ `revision` sửa trực tiếp trên bản ghi điền sẵn (cấm gửi `retired_characters`).
- `context`: `init` nhận 6 mục; `commit` nhận 4 mục đầu (`recent_chapters`/`next_chapter_commitments` do script tự tính, điền tay trả exit 2).
- Nhân vật trong `character_snapshots` phải đồng thời có mặt ở `character_changes` (nhân vật phụ thoáng qua một câu được miễn; `delta` 1 chương ở khoảng 2048–3584B là lời nhắc không chặn); `active_character_names` chỉ liệt kê người đã có snapshot (≤20). Xóa/sửa ràng buộc thì ghi `delta.retired_context_items`, cho nhân vật rút lui khỏi mạch truyện thì ghi `delta.retired_characters` (chỉ áp dụng ở `append`, cấm sửa snapshot cùng lượt).
- `timeline_events`: `reveal_status` nhận một trong 3 giá trị `Chưa tiết lộ|Tiết lộ một phần|Đã tiết lộ` (tương ứng mã trạng thái hiện hành nếu script chưa Việt hóa); khi chưa tiết lộ thì `reveal_chapter` bắt buộc là `null`. Giới hạn 1 view là 65536B (7 mục của `ngu-canh.md`: `Vị trí hiện tại / Ràng buộc dài hạn / Trạng thái nhân vật cốt lõi / Phục bút đang mở / Tóm tắt ba chương gần nhất / Cam kết chương kế / Rủi ro liền mạch`).
- **Chống trôi khi viết đường dài**: ① Neo tuổi/chức vụ của nhân vật cốt lõi vào `identity`, tên/cách gọi dễ nhầm ghi vào `continuity_risks`; ② Khi đổi tập cần rà soát định kỳ `long_term_constraints` (giữ lại nhân vật phụ cũ đi cùng, nợ cũ chưa thanh toán và trần giới hạn hiện tại); nhân vật cốt lõi lâu chưa xuất hiện thì ghi vào `continuity_risks` hoặc cho rút lui.

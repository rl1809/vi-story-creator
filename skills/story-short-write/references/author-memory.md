# Giao thức bộ nhớ tác giả (`author-memory`)

> Ai đọc: phiên chính truyện dài/ngắn đọc khi quản lý thói quen tác giả, hoặc khi tra bộ nhớ lúc lập kế hoạch/sửa bản thảo; khi viết chính văn thì script đóng gói tự tra thay, không cần đọc.

Lưu những thói quen sáng tác mà tác giả đã nói rõ và có thể tái sử dụng xuyên phiên làm việc. Chỉ ghi mục đã xác nhận, không ghi ứng viên đang chờ xác nhận hoặc đang xung đột; sự thật trong truyện vẫn ghi vào `thiet-lap/` và `theo-doi/`.

## Ranh giới và thứ tự ưu tiên

Từ cao xuống thấp: 1. An toàn, ủy quyền, quy cách bàn giao nền tảng, độ dài và giao thức file (sở thích độ dài câu/góc nhìn/tu từ/dấu câu không tính là ràng buộc cứng) → 2. Yêu cầu rõ ràng ở lượt hiện tại → 3. `thiet-lap/van-phong.md`, định vị thể loại, dàn ý chi tiết và thiết lập của truyện → 4. Bộ nhớ tác giả cấp truyện → 5. Bộ nhớ tác giả cấp thể loại/quy trình/toàn cục → 6. Truyện mẫu tham chiếu và phương pháp chung. Mức thấp chỉ bù vào chỗ thiếu, không đổi sự thật tiểu thuyết, chuẩn thẩm định hay ý đồ cốt truyện.

## Nơi lưu và định tuyến

Hai cấp: `{không-gian-làm-việc}/.story/tri-nho-tac-gia/` lưu global / genre / workflow (mã `AP`); `{thư-mục-truyện}/.story/tri-nho-tac-gia/` lưu book (mã `BP`). `ho-so-tac-gia.md` và `nhat-ky-thay-doi.md` được tự động sinh từ state, không sửa tay (sửa tay thì `check` báo `drift_warnings`).

- `--workspace` bắt buộc truyền (thư mục chứa gốc nhiều truyện / `.active-book` / `truyen-dai/` / `truyen-ngan/` / `kho-phan-tich/`, cấm truyền thư mục home của người dùng; truyện ngắn độc lập không nằm trong workspace thì truyền chính thư mục truyện ngắn); khi liên quan tới một truyện cụ thể bắt buộc truyền `--book-root`.
- `forget` định tuyến theo `item_id`, `remember`/`replace` định tuyến theo `scope.level`. `replace` không vượt cấp: ngoại lệ riêng cho truyện hiện tại thì `remember` thẳng thành book; muốn sửa từ global sang riêng truyện thì tách thành `forget` + `remember`.

## Truy vấn

Chỉ tra mục đang active. Khi viết chính văn truyện dài, script đóng gói tự tra thay; các việc khác tra theo nhu cầu một lần, chỉ giao phần `lines` trong đầu ra (giới hạn 2048B, nạp theo thứ tự: mức quan trọng → ngoại lệ cấp truyện → cập nhật gần nhất) cho người thực thi; nếu `omitted_ids` khác rỗng thì nói nguyên văn với tác giả theo `omitted_summaries` và gợi ý "dọn gọn bộ nhớ tác giả":

| Nhiệm vụ | `--kind` | Giao cho ai |
|---|---|---|
| Bản thảo đầu / viết tiếp | `prose_style` + `story_design` | Phiên chính và agent viết chính văn |
| Khử mùi AI / viết lại | `prose_style` | Phiên chính và agent sửa bản thảo |
| Thiết lập / dàn ý | `story_design` + `workflow` + `interaction` | Phiên chính |
| Chuẩn bị rà soát | `delivery` + `interaction` + `prose_style` cần thiết | Phiên chính |

## Ghi gì, không ghi gì, ghi thành dạng nào

Chỉ ghi thói quen tác giả nói rõ, không tự suy diễn:

| Tác giả nói gì | Cách xử lý |
|---|---|
| "Từ giờ cứ thế nhé", "Tôi vẫn quen..." và các câu nói ổn định, rõ phạm vi | Ghi, `source=explicit_user` |
| Chấp nhận rõ ràng cách làm lâu dài do trợ lý đề xuất | Ghi, `source=accepted_suggestion` |
| Nghe giống thói quen lâu dài nhưng phạm vi mơ hồ | Hỏi trước: "Từ giờ đều làm thế ạ? Chỉ áp dụng cho truyện này hay mọi truyện?", xác nhận rồi mới ghi |
| Ngược với thói quen đã lưu | Hỏi thay cái cũ (`replace`) hay chỉ là ngoại lệ lần này (làm theo lần này thôi) |
| Yêu cầu một lần, mẫu suy đoán từ bản thảo, thiết lập/cốt truyện tiểu thuyết | Không ghi |

`quote` ghi nguyên văn câu nói, `assertion` gói trong một câu (≤120B, dài quá chỉ cảnh báo `warnings`), ngoại lệ gộp chung vào cùng một mục, bối cảnh ghi vào `reason`. `scope.level`: `book | genre | workflow | global`; `kind`: `prose_style | story_design | workflow | delivery | interaction`; `confidence`/`importance`: `low | medium | high`; `source`: `explicit_user | accepted_suggestion | manual`.

## Sửa, quên và dọn gọn

- Đổi bản trong cùng phạm vi dùng `replace`, rút lại dùng `forget`.
- **Dọn gọn**: khi tác giả yêu cầu, có thói quen bị bỏ sót, hoặc `ho-so-tac-gia.md` >12288B / `nhat-ky-thay-doi.md` >24576B (đều là cảnh báo mềm `warnings`; giới hạn cứng 1 view là 65536B, state JSON là 2MB), hãy đọc `ho-so-tac-gia.md` ở cả hai cấp, đề xuất gộp mục đồng nghĩa (`replace`), tắt mục lỗi thời (`forget`), hạ mức quan trọng hoặc rút ngắn khẳng định; tác giả đồng ý rồi mới `record` từng mục. Mục cấp dự án bản cũ ghi "Truyện này:" thì chạy `migrate --book-root` để chuyển về cấp truyện.

## Cách báo xác nhận cho tác giả

Chỉ khi trả về `Author Memory Receipt` mới tính là đã nhớ (không đọc mã số, không nhắc byte/prompt/kind/scope), chỉ đáp một câu tự nhiên kiểu: "Ghi nhớ rồi: lời thoại của «{Tên truyện}» thống nhất dùng ngoặc kép “...”, từ giờ viết truyện này tôi cứ theo vậy; muốn đổi cứ nói bất cứ lúc nào." Nếu có `warnings`/`omitted_ids`, nhắc bình thường về các mục chưa nạp hết và gợi ý "dọn gọn bộ nhớ tác giả".

## Công cụ chạy lệnh

Chạy bản sao cục bộ từ gốc skill viết hiện tại:

```text
node {gốc skill hiện tại}/scripts/author_memory_commit.js record  --workspace {workspace} [--book-root {thư mục truyện}] --input {workspace}/.story/work/tri-nho-tac-gia-su-kien.json
node {gốc skill hiện tại}/scripts/author_memory_commit.js query   --workspace {workspace} [--book-root {thư mục truyện}] --kind {loại} (bắt buộc, có thể lặp) [--genre {thể loại}] [--workflow {quy trình}]
node {gốc skill hiện tại}/scripts/author_memory_commit.js migrate --workspace {workspace} --book-root {thư mục truyện}
node {gốc skill hiện tại}/scripts/author_memory_commit.js check   --workspace {workspace} [--book-root {thư mục truyện}] [--strict]
```

- Mỗi lần ghi/sửa/xóa là một sự kiện `record` đơn lẻ (tự đọc revision, lần đầu tự khởi tạo); file sự kiện JSON đặt ở `{workspace}/.story/work/`, thành công rồi xóa. Cùng `event_id` và cùng nội dung thì chạy lại an toàn (idempotent), khác nội dung sẽ báo lỗi; `warnings` không chặn việc ghi, đã có receipt thì đừng đổi `event_id` để thử lại.
- `migrate` di chuyển mục cấp truyện bản cũ (chạy lại được); `check` kiểm tra view dẫn xuất, nếu lệch mặc định exit 0 và báo `drift_warnings` (muốn chặn nghiêm ngặt thì thêm `--strict`).

## Định dạng sự kiện

```json
{
  "schema_version": 1,
  "event_id": "conversation-2026-08-25-message-42",
  "operation": {
    "action": "remember",
    "preference": {
      "kind": "prose_style",
      "scope": {"level": "global", "value": null},
      "assertion": "Lời thoại càng ngắn càng gọn, dùng hành động đỡ cảm xúc, không giải thích dài dòng",
      "quote": "Từ giờ lời thoại viết ngắn lại, cảm xúc đưa vào hành động, đừng để nhân vật đứng giải thích tràng giang đại hải.",
      "source_ref": "conversation:2026-08-25",
      "source": "explicit_user",
      "confidence": "high",
      "importance": "high",
      "reason": "Tác giả dùng cụm 'từ giờ' để nêu rõ sở thích lâu dài"
    }
  }
}
```

Với mục cấp `book`, trường `scope.value` điền tên truyện (lần đầu lấy tên thư mục). Khi sửa hoặc quên thì thay khối `operation` (mã `BP` cần truyền `--book-root`):

```json
{"action":"replace","old_ids":["AP001"],"preference":{"kind":"prose_style","scope":{"level":"global","value":null},"assertion":"Từ giờ cho phép lời thoại thăm dò dài hơn, nhưng tránh giải thích thiết lập","quote":"...","source_ref":"conversation:2026-08-25","source":"explicit_user","confidence":"high","importance":"high","reason":"Tác giả chủ động thay thế quy tắc toàn cục cũ"}}
{"action":"forget","item_id":"AP003","quote":"Quên sở thích này đi.","reason":"Tác giả chủ động rút lại"}
```

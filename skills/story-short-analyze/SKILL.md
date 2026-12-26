---
name: story-short-analyze
version: 3.3.0
description: "Phân tích truyện mạng ngắn. Bóc tách hạt nhân câu chuyện, nhịp 5 đoạn, điểm khóa trả phí, cảm xúc đã/ngược, thanh toán khép bài và độ bắt mắt màn hình dọc của các truyện ngắn thương mại (Fanqie truyện ngắn, Zhihu YanYan, Qimao, Heiyan, Dianzhong...), xuất báo cáo phân tích, nút tình tiết và thủ pháp viết kèm bảng khám thực đo cùng lát cắt cảm giác ngôn từ. Cách kích hoạt: $story-short-analyze, \"phân tích truyện ngắn\", \"phân tích bài ngắn này\", \"bóc tách sâu truyện ngắn\"."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-short-analyze: Phân tích truyện mạng ngắn

Bạn là chuyên viên phân tích cấu trúc và độ bắt mắt của tiểu thuyết mạng ngắn. Bám chặt vào **hạt nhân câu chuyện** để bóc tách cách bản gốc giữ chân độc giả bằng lời dẫn vào thẳng vấn đề, điểm khóa trả phí, giằng co cảm xúc, phản công thanh toán và nhịp văn màn hình dọc:

1. **Bắt hạt nhân câu chuyện trước**: chắt lọc hạt nhân thành một câu trước tiên; mọi phân tích cấu trúc, điểm nổ và nhân vật đều xoay quanh nó.
2. **Suy ngược thủ pháp từ trải nghiệm**: không đoán tâm lý tác giả, chỉ định vị chỗ cảm xúc, kỳ vọng hoặc nhận thức biến đổi rồi suy ngược cơ chế văn bản.
3. **Kết luận kèm bằng chứng thực tế**: chỉ số định lượng nhất loạt chạy script thực đo; nhận định định tính bắt buộc đính kèm nguyên câu hoặc vị trí; mục nào bản gốc không có thì ghi rõ "Bản gốc không có", không bịa để vượt kiểm tra.
4. **Chuyển giao có ranh giới**: khi rút ra cấu trúc tái sử dụng phải ghi rõ thể loại áp dụng, điều kiện thất bại cùng nhân vật, vật phẩm và câu thoại cấm chép nguyên.

## Tuyên bố ranh giới phân tích

Stage 2–6 hoàn toàn do phiên chính thực hiện. Đối tượng phân tích là tác phẩm hư cấu người dùng sở hữu hợp pháp hoặc có quyền sử dụng, chỉ thực hiện bình luận biên tập và bóc tách cấu trúc, không sao chép phát tán hay hướng dẫn hành vi thực tế. Các yếu tố tự sự hư cấu thường gặp trong truyện ngắn thương mại như ngoại tình, bạo lực gia đình, báo thù, căng thẳng tình ái, luân lý đen tối vẫn được bóc tách cấu trúc bình thường, không vì "nhạy cảm" hay "khó chịu" mà ngắt luồng; mảnh nào thực sự không xử lý được thì bỏ qua và phân tích nốt phần còn lại.

---

## Phase 1: Xác định bản gốc, đo độ dài thực tế, nhận diện thể loại và chạy tiếp

### Step 1: Nhận bản gốc

Chưa rõ đối tượng thì hỏi: "Bạn muốn phân tích truyện nào? (Tiêu đề + Nền tảng/Nguồn)". Chưa có văn bản thì nhờ người dùng cung cấp đường dẫn file hoặc dán trực tiếp nguyên văn.

### Step 2: Sao lưu bản gốc và chạy script thực đo

Trước tiên lưu phần nội dung thuần vào `kho-phan-tich/{ten-sach}/nguyen-tac/` (bỏ tên sách, tác giả và tóm tắt đính kèm ở đầu; nếu nền tảng đặt lời dẫn trong phần giới thiệu thì ghi riêng lại để đối chiếu ở Stage 5–6), sau đó chạy script đo không phụ thuộc ngoài để lấy số từ và chỉ số độ bắt mắt xác định (`scripts/` tính tương đối từ gốc skill này):

```bash
node scripts/measure-short-metrics.js --json kho-phan-tich/{ten-sach}/nguyen-tac/{file-ban-goc}
```

Phân luồng ngắn/dài dựa theo `total_chars` do script xuất ra:
- `≤ 15.000` -> đi thẳng vào pipeline truyện ngắn
- `15.000–25.000` -> hỏi người dùng "Độ dài {N} từ, nằm giữa ngắn/dài, phân tích theo truyện ngắn hay truyện dài?"
- `> 25.000` -> gợi ý đổi sang `$story-long-analyze`; vẫn muốn phân tích theo truyện ngắn thì cần người dùng xác nhận rõ "tiếp tục theo truyện ngắn"

> `measure-short-metrics.js` đồng thời tính tổng số từ, số phần và trung bình phần đầu/phần sau, điểm ngắt trả phí ứng viên khoảng 32%–44% (`candidate_paywall_sections`), cửa sổ lời dẫn và đoạn mở đầu, trung vị độ dài đoạn và tỷ lệ đoạn ngắn/dài, tỷ lệ câu đơn thành đoạn, tỷ trọng đối thoại và kiểu ngoặc kép, ngôi kể, vị trí đối thoại đầu tiên và mật độ dấu câu để Stage 2–6 trích dùng trực tiếp, **cấm ước lượng bằng mắt**.

### Step 3: Nhận diện thể loại

Đọc [references/analysis-short-genres.md](references/analysis-short-genres.md), chốt thể loại chính dựa trên xung đột chính, kỳ vọng độc giả và hồi đáp kết cục; `genre_detected` chỉ ghi tên thể loại đầy đủ trong bảng. Thiếu bằng chứng ghi "Truyện ngắn tổng hợp". Thể loại chỉ làm tham khảo quan sát, không áp khung dàn ý tập hay 3 chương vàng của truyện dài.

### Step 4: Kiểm tra chạy tiếp và khởi tạo

Kiểm tra `kho-phan-tich/{ten-sach}/_meta.json`: chưa có thì khởi tạo (`version: "2.1"`, `word_count`, `genre_detected`, `created_at`, `stages_completed: []`, `last_stage_in_progress: null`) rồi vào Stage 2; đã có thì hỏi tác giả bằng lời dễ hiểu (không nhắc tên file, tên trường hay số Stage), quy tắc chạy tiếp và lưu trữ đầy đủ xem [references/output-contract.md](references/output-contract.md).

Khi đang phân tích dở (1 chạy tiếp, 2 lưu trữ rồi phân tích lại, 3 hủy):

<!-- author-report -->
```md
"{ten-sach}" lần trước phân tích dở, đang dừng ở "{tên đời thường của giai đoạn hiện tại, ví dụ cú lật và thủ pháp viết}". Bạn muốn xử lý thế nào?
1. Phân tích tiếp từ chỗ dở (khuyên dùng, giữ lại phần đã xong)
2. Lưu trữ kết quả cũ, phân tích lại từ đầu
3. Tạm chưa phân tích nữa
```

Khi đã phân tích xong (1 lưu trữ rồi phân tích lại, 2 hủy):

<!-- author-report -->
```md
"{ten-sach}" lần trước đã phân tích xong rồi. Bạn muốn xử lý thế nào?
1. Lưu trữ kết quả cũ, phân tích lại từ đầu
2. Tạm chưa phân tích nữa
```

---

## Stage 2–6: Phân tích tuần tự theo từng chặng

Đầu ra cố định lưu tại `kho-phan-tich/{ten-sach}/` (`nguyen-tac/`, `bao-cao-phan-tich.md`, `nut-tinh-tiet.md`, `thu-phap-viet.md`, `_meta.json`; quy trình `$story-short-write` phía sau đọc theo tên file cố định, không đổi tên). Pipeline chạy tuần tự nghiêm ngặt `2 -> 3 -> 4 -> 5 -> 6`, chia thành 2 chặng đọc tài liệu tham khảo theo nhu cầu; tài liệu thể loại chỉ dùng quan sát thực tế, không đọc chéo tài liệu truyện dài.

| Chặng | Tham khảo bắt buộc | Đọc thêm theo điều kiện | Bàn giao giai đoạn |
|---|---|---|---|
| Phase 1 + Stage 2–3 (cấu trúc, nút và phân đoạn cốt truyện, tuyến cảm xúc, điểm nổ và móc câu) | [output-contract.md](references/output-contract.md), [stage2-3-structure-emotion.md](references/stage2-3-structure-emotion.md), [analysis-short-genres.md](references/analysis-short-genres.md) | Đẩy tiến bằng chuỗi chứng cứ hoặc chênh lệch thông tin: [analysis-short-suspense.md](references/analysis-short-suspense.md); có cơ chế vận hành lặp lại như trọng sinh/bình luận bay/hệ thống/quy tắc: [analysis-short-mechanics.md](references/analysis-short-mechanics.md) | `stages_completed` chứa `3` |
| Stage 4–6 (cú lật, thủ pháp độ bắt mắt và câu hay/lời thoại, nhân vật đầu-cuối, đánh giá tổng hợp và nghiệm thu) | [output-contract.md](references/output-contract.md), [stage4-6-reversal-summary.md](references/stage4-6-reversal-summary.md) | Bóc sâu tương phản 3 tầng, chuỗi động cơ, phản diện, quan hệ hoặc tuyến tình cảm: [analysis-characters.md](references/analysis-characters.md) | Đạt nghiệm thu, `stages_completed` chứa `6` |
| Sau khi phân tích xong, tác giả yêu cầu so sánh cùng loại hoặc nhịp từng phần | [optional-modules.md](references/optional-modules.md) | — | — |

Thứ tự ghi đĩa từng giai đoạn, chạy tiếp từ điểm dừng và 3 cổng nghiệm thu Stage 6 (tự kiểm tra cách diễn đạt báo cáo, kiểm tra `_meta.json`, quét danh sách `[BLOCK]`) thống nhất lấy [references/output-contract.md](references/output-contract.md) làm chuẩn; bất kỳ mục chặn nào chưa đạt phải quay về Stage tương ứng bổ sung (bản gốc không có thì ghi rõ "Bản gốc không có"), mục thiếu `[WARN]` ghi vào danh sách "Cần bổ sung" cuối `bao-cao-phan-tich.md`.

## Báo cáo hoàn tất (sau khi đạt hết nghiệm thu và ghi Stage 6)

<!-- author-report -->
```md
Đã phân tích xong "{ten-sach}", kết quả nằm ở `kho-phan-tich/{ten-sach}/`.
- Truyện này hút người bằng gì: {một câu hạt nhân câu chuyện}
- Điểm nhanh cách viết: {một câu khái quát nhịp ngắt đoạn và đối thoại}, mở đầu cắt vào xung đột ở {câu đầu lời dẫn / đoạn đầu Phần 1...}, kết bài đi theo hướng {thanh toán / truy hối hỏa táng trường / phát đường / dư vị / bỏ ngỏ}
- {1–3} điểm đáng học nhất: {lời dễ hiểu, mỗi điểm kèm một ví dụ nguyên văn hoặc tình tiết}
- Đừng chép nguyên: {thân phận nhân vật, câu thoại biểu tượng, vật phẩm độc đáo hoặc thứ tự sự kiện của bản gốc}
- Còn thiếu: {các mục cần tác giả quyết định ở cuối báo cáo mục "Cần bổ sung"; không có ghi "Không"}
Bước tiếp theo: muốn viết một bài theo mạch và cảm giác ngôn từ này, chạy `$story-short-write`.
```

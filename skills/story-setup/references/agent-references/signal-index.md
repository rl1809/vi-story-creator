# Chỉ mục phán đoán ngữ nghĩa cho tín hiệu script khử mùi AI

> Ai đọc: tài liệu tra cứu theo nhu cầu. Mỗi cảnh báo của `check-ai-patterns.js` đều đã kèm gợi ý sửa dễ hiểu; chỉ đọc file này khi script bắt trúng nhóm tín hiệu chưa rõ nghĩa hoặc cần kiểm tra ranh giới quy tắc `review_required`, không nạp sẵn ở mọi lượt khử mùi thông thường.

## Cách đưa tín hiệu script vào phán đoán ngữ nghĩa

Script chỉ là manh mối, `advisory` không phải rào cứng; `review_required` ưu tiên viết lại, nếu thực sự có chức năng thì giữ lại hoặc ghi vào `.deslop-whitelist` (các mục in đậm là nhóm hay gặp `review_required`; truyện ngắn theo `short-deslop.md`):

| Nhóm tín hiệu script | Trọng tâm phán đoán ngữ nghĩa |
|---|---|
| **`not-is-comparison`**, **`reverse-not-is`**, **`negation-parade`**, `negation-pair-tic` | Mào đầu phủ định không có đích nhắm (`không phải X, mà là Y` / `là A, không phải B` / `không X, không Y, không Z`); giữ được khi đang sửa sai hoặc biện bạch rõ ràng |
| **`voice-contrast`** | Mẫu "giọng không lớn, nhưng…"; bỏ câu đệm và để chính câu thoại mang sức nặng |
| **`calm-simile`** | Ví von gượng kiểu "bình tĩnh / thản nhiên như thể…"; bỏ ví von, viết thẳng câu thoại hoặc phán đoán ngay lúc đó |
| **`em-dash`**, `ellipsis-density-tic`, `exclamation-density-tic` | `—` quá dày thì đổi về dấu câu thường; cấm lạm dụng dấu `...` dày đặc; `!` chỉ dành cho cao trào cảm xúc |
| **`trailer-ending`**, **`trailer-summary`** | Xóa câu kiểu "định mệnh / không ai biết rằng / chỉ mới bắt đầu" hay rút bài học sến; giữ lời hé lộ chênh lệch thông tin ở truyện ngắn |
| `formulaic-parallelism`, `quote-emphasis-tic` | Kiểm tra xem cấu trúc song song quá máy móc và việc lạm dụng ngoặc kép có gượng gạo không |
| `cliche-density-tic`, `metaphor-density-tic`, `dramatic-cliche-tic`, `romance-cliche-tic` | Từ sáo (`dường như / khẽ / một tia / ánh mắt lóe lên`), ví von, từ kịch tính hoặc từ sáo ngôn tình (miễn trừ `khẽ cười / cười thấp`) tụ lại quá dày |
| `stock-reaction-tic`, `micro-action-tic`, `action-list-tic`, `short-plastic-reaction-tic`, `idle-prop-decoration-tic` | Tiểu động tác, phản ứng mẫu qua loa và phần tả chất liệu/trang phục/ánh sáng chỉ trang trí không đổi cục diện thì xóa |
| `period-stutter`, `overcompressed-prose-tic`, `low-connective-density-tic`, `staccato-paragraph-tic` | Chỉ sửa khi thiếu từ nối khẩu ngữ hoặc rút sạch nội tâm biến thành chuỗi câu hành động vụn; đoạn ngắn bình thường không gộp |
| `long-paragraph` | Đoạn quá dài thì ngắt lại theo khung hình/lượt hội thoại |
| `abstract-summary-tic`, `reasoning-chain-tic`, `dialectic-hedging-tic` | Xóa câu đóng dấu suy luận và giọng biện chứng ("thay vì nói / một mặt… mặt khác / nói cách khác"), giữ suy nghĩ khẩu ngữ thẳng thắn |
| `system-notice-formality-tic` | Kiểm tra giọng thông báo hệ thống có khớp với thiết lập hay không |

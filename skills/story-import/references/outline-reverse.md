# Suy ngược dàn ý chi tiết theo lô (nhập truyện dài)

Sau khi viết xong dàn ý tập, suy ngược dàn ý chi tiết từng chương từ bản tóm tắt chương, mỗi lô là một gói nhiệm vụ. Tiến độ ghi ở mục "Dàn ý chi tiết: đã nghiệm thu đến Chương B" trong nhật ký nhập (`{thu-muc-sach}/.story/work/nhat-ky-nhap.md`); khi chạy tiếp sẽ làm lại nguyên lô từ Chương B+1, các file dàn ý chi tiết đã có trong lô này nhưng chưa nghiệm thu sẽ được ghi đè theo gói nhiệm vụ mới.

## Step 1: Tạo gói nhiệm vụ cho lô này

Dùng Node.js 18+ yêu cầu 20 chương kể từ Chương B+1 (nếu còn ít hơn 20 chương thì lấy đến chương cuối; nếu sửa cục bộ các chương đã có dàn ý chi tiết thì truyền thẳng dải chương tương ứng):

```text
node {story-import skill root}/scripts/build_outline_brief.js --project {thu-muc-sach} --chapters {A-B} [--analysis {thu-muc-phan-tich}]
```
> Khi tên thư mục sách khác tên với `kho-phan-tich/{ten-sach-nhap}/`, bắt buộc truyền rõ `--analysis` để tránh không tìm thấy tóm tắt rồi quay về đọc bản gốc.

Script sẽ ghép quy tắc và mẫu suy ngược (toàn văn [outline-reverse-rules.md](outline-reverse-rules.md)), độ dài lịch sử đã đo, ý chính tóm tắt và thẻ phân đoạn cốt truyện trong dàn ý tập phủ lên lô này thành file `{thu-muc-sach}/.story/work/dan-y/dan-y-nhap-chuong-AAA-BBB.md`. Độ dài lịch sử tính theo `visible_chars_v1`; khi tổng lượng dữ liệu người thực thi cần đọc vượt ngưỡng tham khảo (khoảng 25K ký tự), script tự động giảm số chương mỗi lô (có thể ít hơn 10 chương). Lấy `chapters` trong stdout JSON làm phạm vi thực tế, `next` làm điểm bắt đầu lô sau, `null` nghĩa là đã tới chương cuối. Chương nào thiếu tóm tắt sẽ đọc thay bằng bản thảo, dung lượng bản thảo cần đọc cũng được cộng vào tổng lượng.

Độ dài bắt buộc phải do script đo, không được để mô hình ước lượng, cũng không được bỏ qua không báo cáo. Khi không tìm thấy Node.js hoặc script báo lỗi thì dừng lại, nói ngắn gọn một câu cho tác giả biết đang vướng ở đâu (ví dụ "Không đọc được bản thảo Chương 12, hãy hoàn tất di chuyển bản thảo trước"), không dán traceback thô và không chèn thêm dòng ghi chú kỹ thuật; khi thiếu dàn ý tập hoặc không tìm thấy thẻ phân đoạn bao phủ lô này thì quay lại bước di chuyển cấu trúc để bổ sung dàn ý tập.

## Step 2: Viết dàn ý chi tiết cho lô này

- **Có `story-architect`** (nhật ký nhập ghi khả dụng, kiểm tra theo nguồn vai trò của môi trường hiện tại nêu ở đầu SKILL.md, trên ZCode kiểm tra vai trò đăng ký plugin): phiên chính chỉ lấy đường dẫn gói nhiệm vụ, không đọc nội dung gói. Prompt: `Thư mục dự án: {dir}\nGói nhiệm vụ: {duong-dan-goi}\nĐọc đầy đủ gói nhiệm vụ trước, hoàn thành theo quy tắc và mẫu trong gói; những gì tác giả đã chốt nằm trong .story/work/nhat-ky-nhap.md, nội dung hội thoại sẽ không truyền sang cho bạn\nBàn giao xong chỉ trả lại đúng vài mục yêu cầu ở đầu gói nhiệm vụ`. Trên Antigravity dùng `invoke_subagent` + `TypeName: "story-architect"`.
- **Không có**: phiên chính đọc đầy đủ gói nhiệm vụ, viết lô này theo quy tắc trong gói; không đọc thêm kỹ thuật viết ngoài gói, cũng không đọc toàn bộ tóm tắt trong kho phân tích.

## Step 3: Nghiệm thu và bàn giao

Mỗi lô viết xong, phiên chính chạy `node {story-import skill root}/scripts/check-outline-contract.js --json <đường dẫn dàn ý chi tiết lô này...>` (cần chặn nghiêm ngặt cảnh báo mềm thì thêm `--strict`): exit 1 (`hard_failures`: file đọc được, mục tiêu độ dài, nội dung thực chất của hai trường ý đồ) thì bổ sung theo báo cáo rồi kiểm tra lại (có `story-architect` thì gửi nguyên văn lỗi cho cùng agent đó sửa một lần); exit 0 nhưng có `soft_warnings` (các trường còn lại, 4 tiểu mục, 5 dòng diễn biến, bảng nút tình tiết, tham chiếu thiết lập) thì rà lại kỹ, xác nhận thiếu thật thì bổ sung, quả thật bản gốc như vậy thì có thể giữ nguyên. Đạt thì cập nhật tiến độ dàn ý chi tiết trong nhật ký nhập thành "đã nghiệm thu đến Chương B". Nếu còn lô sau, báo một câu cho tác giả biết đã làm tới chương nào, cuối cùng gợi ý mở hội thoại mới và nhắn "tiếp tục nhập" theo [quy tắc chuyển ngữ cảnh của SKILL.md](../SKILL.md#lịch-trình-và-bàn-giao); khi không có subagent thì lô nào cũng gợi ý như vậy. Viết xong toàn bộ dàn ý chi tiết các chương rồi mới sang Phase 4.

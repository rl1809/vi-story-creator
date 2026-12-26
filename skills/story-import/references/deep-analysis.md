# Giai đoạn phân tích sâu: Cách kịch bản nhập truyện điều phối pipeline phân tích

Phase 2 đọc file này trước, sau đó đi vào analyze skill tương ứng; skill đó phụ trách phân tích truyện, cấu trúc đầu ra, chia lô, khôi phục và kiểm tra chất lượng. Độ dài, vị trí bản gốc, thể loại và môi trường viết đều lấy từ nhật ký nhập (`{thu-muc-sach}/.story/work/nhat-ky-nhap.md`).

| Độ dài | Đi vào | Thư mục đầu ra |
|---|---|---|
| Truyện dài | Pipeline thống nhất của `$story-long-analyze` (dùng thẳng kết quả cũ / nâng cấp theo nhu cầu / chạy mới hoặc chạy tiếp một phần) | `kho-phan-tich/{ten-sach-nhap}/` |
| Truyện ngắn | Pipeline phân tích của `$story-short-analyze` (Stage 2–6) | `kho-phan-tich/{ten-sach-nhap}/` |

## Truyện dài: Nhận diện tương thích trước, sau đó quyết định có chạy tiếp không

Chạy trình kiểm tra chỉ đọc của Phase 1 trong `story-long-analyze` (`inspect_existing_assets.js`), ghi nhận file thực tế và phạm vi bao phủ; đề xuất của công cụ không được ghi đè các quy tắc ngữ nghĩa dưới đây:

Tiến độ truyện dài mới tạo hoặc chạy tiếp theo quy ước hiện tại phải giữ `schema_version: 2`; với kết quả cũ dùng trực tiếp thì việc thiếu trường này không bị tính là lỗi.

- **Kết quả cũ đã hoàn tất và đủ để dựng lại dự án viết**: đi thẳng vào Phase 3. Phiên bản `_progress.md` cũ, thiếu `chapter_index.csv` hay thiếu các trường mới đều không thể là lý do duy nhất để phân tích lại.
- **Kết quả cũ có thể nhập nhưng thiếu tài liệu mà tính năng viết/đối chiếu hiện tại cần như `cot-truyen/nhip-do.md`, `cot-truyen/mo-dun-cam-xuc.md`**: dùng trước dữ liệu từng chương, cốt truyện, quan hệ, báo cáo và văn phong hiện có để nâng cấp theo nhu cầu từ Stage 3+, không đọc lại bản gốc. Không được chạy lại các chương đã xong, cũng không được tạo file rỗng chỉ để vượt cổng kiểm tra.
- **Mới hoàn thành một phần hoặc lẫn lộn sản phẩm cũ/mới**: xác minh và giữ lại phần đã xong, chạy tiếp từ khối chương liên tục bị thiếu đầu tiên, cuối cùng tổng hợp thống nhất. Khi ghi chép tiến độ mâu thuẫn với file thực tế, lấy file có thể xác minh làm chuẩn và ghi lại mâu thuẫn.
- **Nhập hoàn toàn mới**: chạy trọn bộ pipeline Stage 0–6.

Tự động hoàn thành phạm vi phân tích đã xác nhận lần này (không dừng ở điểm dừng Stage 1): nhập mới đi theo chế độ "phân tích trọn bộ, chạy một lượt" để đảm bảo Stage 2–6 xuất đủ toàn bộ; nâng cấp kết quả cũ hoặc chạy tiếp một phần chỉ bổ sung đúng Stage/khối chương còn thiếu đã ghi nhận, không ghi đè thành quả gốc của người dùng và không mở rộng thành phân tích lại toàn bộ sách. Khi nhật ký nhập ghi trợ lý phân tích sẵn sàng, giao `chapter-extractor` theo mức "song song giới hạn" của `story-long-analyze` (mỗi lượt 3 lô; chỉ đổi sang tuần tự hoặc không giới hạn thứ tự lô khi tác giả yêu cầu rõ); khi trợ lý không sẵn sàng và tác giả chọn chạy tuần tự trong phiên chính, Stage 2 xử lý ngay trong phiên chính theo đúng quy ước khối chương liên tục.

## Truyện ngắn: Một pipeline toàn lượng duy nhất

Pipeline phân tích của `story-short-analyze` (Stage 2–6) vốn **không có điểm dừng Stage 1**, chạy một lượt là xong. Bốn Step của Phase 1 đều phải chạy, lấy giá trị theo tình huống nhập ở bảng dưới, không được bỏ cả đoạn:

| Bước Phase 1 | Xử lý trong tình huống nhập |
|---|---|
| Step 1: Nhận bản gốc | Dùng file nguồn trong nhật ký nhập, không hỏi lại |
| Step 2: Kiểm tra số từ (phân luồng ngắn/dài) | Độ dài đã được xác định và tác giả xác nhận ở Phase 1 nhập, trả lời thẳng "tiếp tục theo truyện ngắn", không phân luồng lại |
| Step 3: Nhận diện thể loại | **Vẫn chạy bình thường**, bắt buộc nạp tài liệu tham khảo thể loại; thể loại đã xác nhận trong nhật ký nhập không hỏi lại, phiên chính xem xung đột chính, kỳ vọng độc giả và kết cục hoặc bước ngoặt đã viết, rồi chọn `genre_detected` từ danh sách thể loại cho phép; thiếu bằng chứng ghi "truyen-ngan-tong-hop", nguyên văn tác giả đưa vào thể loại phụ hoặc nhãn yếu tố |
| Step 4: Kiểm tra chạy tiếp (khi đã có `kho-phan-tich/{ten-sach-nhap}/_meta.json`) | Kiểm tra xem đầu ra cũ có tái sử dụng trực tiếp được không: `stages_completed` đã chứa 6 và `bao-cao-phan-tich.md` / `nut-tinh-tiet.md` / `thu-phap-viet.md` / `nguyen-tac/` đều khác rỗng, nguồn khớp với bản nhập lần này -> vào thẳng Phase 3, không chạy lại cũng không lưu trữ. Ngược lại nếu đây là lần đầu vào Phase 2 trong lượt nhập này -> xử lý theo "lưu trữ rồi phân tích lại": cất đầu ra cũ vào `kho-phan-tich/{ten-sach-nhap}/_archive_{moc-thoi-gian}/`, rồi chạy lại từ Stage 2; nếu đang thử lại cùng một cuốn trong cùng một lượt nhập -> chạy theo "chạy tiếp". Không đẩy lựa chọn cho tác giả, cũng không bỏ qua bước lưu trữ |

Step 3 ghi vào `_meta.json.genre_detected` — đây là trường bắt buộc để nghiệm thu phân tích, khi chọn gói thể loại ở khâu sau chỉ dùng làm manh mối quan sát, không được bỏ qua. Nếu môi trường chạy vẫn phát sinh câu hỏi phân luồng vì vượt ngưỡng số từ hoặc nằm vùng xám, nhất loạt trả lời "tiếp tục theo truyện ngắn" theo quyết định đã khóa trong nhật ký nhập, không đẩy câu hỏi phân luồng về cho tác giả.

## Bàn giao

Sau khi kiểm tra chất lượng của pipeline tương ứng đạt và đầu ra nằm trong `kho-phan-tich/{ten-sach-nhap}/`, đánh dấu "Phân tích sâu". Dùng báo cáo tiến độ nhập thay cho mẫu báo cáo hoàn tất phân tích: nói gọn trong 1–2 câu về các chương đã phân tích, nhân vật chính và tuyến chính; cuối cùng nhắc mở hội thoại mới theo [quy tắc chuyển ngữ cảnh của SKILL.md](../SKILL.md#lịch-trình-và-bàn-giao). Khi bị gián đoạn, vào lại cùng pipeline phân tích và chạy tiếp theo file tiến độ của nó.

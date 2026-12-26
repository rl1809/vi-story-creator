# `agent-calls.md`: Gọi trợ lý viết cho truyện ngắn

> Ai đọc: chỉ đọc khi tác giả yêu cầu rõ ràng giao việc viết chính văn hoặc tinh chỉnh khử mùi AI cho `narrative-writer`; tự viết và tự khử mùi trực tiếp thì không đọc.

Dưới đây chỉ liệt kê ranh giới nội dung truyền cho `narrative-writer`; các trường điều phối cụ thể bám theo ánh xạ môi trường hiện tại ở đầu `SKILL.md`.

## 1. Giao viết chính văn

Tay viết không đọc được thư mục `references/` của skill này, nên trước khi gọi phải trích các thông tin sau vào prompt:

- **Tư liệu cơ bản**: thư mục dự án, file đầu ra `ban-thao.md`, số phần cần viết ở lô này, cảm xúc mục tiêu, `thiet-lap.md` (gồm nháp lời dẫn và tông nền tảng) cùng các dòng tương ứng trong `dan-y-phan.md`.
- **Gói thể loại và văn mẫu căn giọng**: chạy `node {gốc skill}/scripts/slice-genre-pack.js --stage write --project {thư mục truyện ngắn}` (nếu truyện mẫu chính duy nhất cùng thể loại và đã lấy lát cắt nguyên tác thì thêm `--no-examples`), dán thẳng phần kỹ thuật chính văn, đối chiếu tránh hố và đoạn mẫu trả về, không tóm tắt miệng bằng tay.
- **Định dạng cứng và bút pháp truyện ngắn**: mặc định Ngôi thứ nhất, đoạn ngắn màn hình dọc (xuống dòng đơn, không dòng trống), thoại tách dòng riêng và cân tỷ trọng theo nền tảng (Dianzhong / Heiyan / Qimao đẩy truyện nhiều bằng đối chất trực diện; kiểu Zhihu cà khịa và trinh thám có thể viết nhiều suy nghĩ cà khịa hoặc suy luận nội tâm hơn), lời kể mặc định dấu chấm ít spam chấm than và gạch ngang dài, cấm từ hậu trường.
- **Sở thích và phân công**: yêu cầu lượt này của tác giả, các dòng `lines` xuất ra từ truy vấn sở thích tác giả (điền một dòng `\nSở thích tác giả: {lines, không có ghi Không}` vào prompt); yêu cầu rõ tay viết ưu tiên giữ độ cuốn truyện mạng, tình tiết và định dạng, phần quét kiểm tra toàn diện do bên gọi chốt cuối. Nhận kết quả xong sắp lại đúng định dạng `SKILL.md` rồi ghi vào `ban-thao.md`.

## 2. Giao tinh chỉnh khử mùi AI

Chỉ khi tác giả yêu cầu rõ ràng sửa hộ mới giao `narrative-writer`, trong prompt khai báo `Mô tả nhiệm vụ: Rà soát + khử mùi AI` kèm theo:

- **Chế độ độ dài**: `Truyện ngắn (--mode=short)`, bắt buộc đọc phần bảo vệ điểm bán truyện ngắn trong tư liệu tay viết (quy tắc ghi đè khử mùi AI truyện ngắn).
- **Sửa gì**: chỉ sửa các mục `review_required` bị kiểm tra bắt và 5 nhóm mùi AI thật (giọng công văn/lên lớp dài dòng, đuôi súp gà và lời dẫn trữ tình kiểu phim điện ảnh, tả cảnh chất liệu trang phục vô ích và từ không khí sến, câu vụn hành động thuần và kể lặp, từ hậu trường).
- **Giữ gì**: nghiêm cấm hàn gộp đoạn ngắn một câu thành đoạn dài; nghiêm cấm xóa cảm xúc viết thẳng ngôi thứ nhất / cà khịa / spoil nhẹ / đám đông kinh ngạc / thoại xéo xắt của phản diện và dấu câu tự nhiên; không tự ý đổi sự kiện trục chính và màn thanh toán cuối truyện.
- **Chuẩn bàn giao**: đọc lại đoạn đã sửa và mối nối phần trước phần sau, ghi rõ đã sửa gì và vì sao giữ lại; nếu độ dài không đạt chuẩn thì báo trung thực.

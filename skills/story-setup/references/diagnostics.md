# Chỉ kiểm tra môi trường viết

Dùng cho `story-setup check` hoặc các yêu cầu chẩn đoán như "kiểm tra môi trường viết", "vì sao agent không dùng được". Chỉ kiểm tra và báo cáo, không sao chép tệp, sửa cấu hình, tạo dấu hiệu triển khai hay chạy lệnh triển khai, di chuyển, commit. Khi người dùng đã yêu cầu sửa, hãy liệt kê phát hiện trước rồi xử lý theo quy trình triển khai gốc của `story-setup/SKILL.md` và `references/deploy-*.md` của host tương ứng.

## 1. Xác định đối tượng kiểm tra

Ưu tiên dùng thư mục gốc dự án người dùng chỉ định; nếu chưa chỉ định thì tìm ngược từ thư mục hiện tại lên `.story-deployed` gần nhất. Nếu không tìm thấy thì báo "Không tìm thấy dấu hiệu triển khai, không xác nhận được trạng thái triển khai", kiểm tra các tệp hiện có và môi trường chạy, không tự động khởi tạo dựa vào đó. Không quét các dự án không liên quan.

Đọc nền tảng mục tiêu, phiên bản và đường dẫn reference trong `.story-deployed`. Nhiều nền tảng mục tiêu thì kiểm tra riêng từng nền tảng; nếu thiếu trường, nội dung không phân tích được hoặc nền tảng mục tiêu không xác định thì ghi lại vấn đề cụ thể, không đoán bừa một nền tảng để ghi ngược lại. So sánh `agents_version` với `story-setup/SKILL.md` hiện tại; nếu gói cục bộ cũ hơn thì cập nhật trước, không được triển khai hạ cấp.

## 2. Tái sử dụng bước xác minh triển khai

Lấy mục "Danh sách triển khai" và "Xác minh" trong `references/deploy-{target_cli}.md` tương ứng với từng nền tảng mục tiêu làm chuẩn (chỉ đọc đúng mấy tệp của nền tảng mục tiêu), cộng thêm kiểm tra dấu hiệu triển khai ở Phase 3 của `story-setup/SKILL.md`, đọc từng tệp đích và chạy kiểm tra chỉ đọc. Danh sách skill, agent và hooks đều dùng lại từ tệp triển khai.

- Phân biệt giữa gói skill đã cài và bản sao triển khai dự án: đường dẫn dự án của Claude Code, Codex, OpenCode chủ yếu lưu agent, hooks và tài liệu tham chiếu, không yêu cầu ở đó có trọn bộ `SKILL.md`. Các nền tảng khác kiểm tra theo danh sách triển khai của riêng chúng; nền tảng skills-only không có agents/hooks gốc là hành vi đúng dự kiến.
- Tài liệu tham chiếu đối chiếu từng tệp theo danh sách tệp tương đối của thư mục nguồn, gồm cả thư mục con; chỉ xem thư mục không rỗng hoặc số lượng tệp bằng nhau là không đủ để chứng minh đầy đủ. Khi gói nguồn không khả dụng hoặc nguồn và đích là cùng một bản, hãy ghi rõ không thể xác minh độc lập tính đầy đủ, không phán là đạt.
- Kiểm tra việc đăng ký cấu hình và phụ thuộc script của hooks, không chỉ kiểm tra tệp có tồn tại hay không; dùng bước kiểm tra cú pháp, phân tích và đăng ký trong mục "Xác minh" của từng tệp triển khai, không chủ động chạy hook có thể ghi vào dự án.
- Tệp tồn tại chỉ chứng minh tệp triển khai đã sẵn sàng. Phiên hiện tại đã nạp custom agents chưa, hooks đã được tin cậy chưa, phải kết hợp năng lực thực tế host mở ra và trạng thái nhìn thấy để đánh giá; khi không xác nhận được thì ghi là "chưa xác minh", không tuyên bố gọi được chỉ vì tệp tồn tại, và cũng không mở tác vụ viết truyện chỉ để kiểm tra môi trường.

## 3. Môi trường chạy và theo dõi

Chạy `node --version` để xác nhận Node.js 18+ (bắt buộc cho các skill lõi); Python 3 là tùy chọn (chỉ cần khi xuất ảnh PNG sơ đồ quan hệ nhân vật ở khâu phân tích truyện dài, dò theo thứ tự `python3`→`python`→`py`). Không thực thi được thì không tính là đạt; nếu thiếu hãy nêu rõ ảnh hưởng, không tự động cài phụ thuộc, không gọi mô hình hay xác thực mạng.

Nếu lần kiểm tra này liên quan đến dự án truyện dài, xác định gốc truyện theo tên truyện người dùng chỉ định, `.active-book` hoặc thư mục `theo-doi/` hiện có; hỗ trợ cả bố cục thư mục hiện tại là gốc truyện lẫn `truyen-dai/{ten-truyen}/`. Nếu không có dự án truyện dài thì bỏ qua kiểm tra theo dõi, không cảnh báo vì điều đó.

Kiểm tra đầy đủ việc theo dõi truyện dài do đầu vào kiểm tra riêng của skill viết truyện dài đã cài phụ trách (bước kiểm tra này không gọi chéo script của skill khác, không tự viết bộ kiểm tra rút gọn và không chạy khởi tạo/sửa commit). Ở chế độ chỉ kiểm tra, chỉ xác nhận chỉ đọc rằng `theo-doi/_tracking-state.json` và `theo-doi/ngu-canh.md` tồn tại và không rỗng; nếu thấy thiếu, cấu trúc bất thường hoặc cần đối chiếu nhất quán sâu, ghi trong báo cáo là mục chờ đối chiếu và nhắc tác giả chạy kiểm tra theo dõi truyện dài trong đúng dự án tương ứng (phần di chuyển giữ nguyên hướng dẫn trong `UPGRADING.md`).

## 4. Báo cáo và bước tiếp theo

Người đọc là tác giả không rành lập trình. Báo cáo mở đầu bằng hai đoạn dùng ngôn ngữ viết truyện: "Hiện tại dùng được gì" (năng lực viết hoạt động bình thường, tóm gọn một câu) và "Việc bạn cần làm" (từng gạch đầu dòng làm theo được ngay, như "Mở một phiên mới", "Trong Codex mở `/hooks` bấm tin cậy"; không có thì ghi "Không cần thao tác"); hai đoạn này không xuất hiện tên script, tên trường, tên trạng thái hay đường dẫn tệp. Sau đó mới tổng hợp chi tiết kỹ thuật theo "Vấn đề phát hiện" và "Mục chưa xác minh", mỗi mục nêu rõ nền tảng mục tiêu hoặc tên truyện, đường dẫn tệp / kết quả lệnh, ảnh hưởng cụ thể và bước tiếp theo; kết quả bình thường gộp tóm tắt, các giới hạn dự kiến của skills-only không trình bày thành lỗi cài đặt. Kết luận ghi rõ những năng lực thực tế đã được xác minh lần này.

Khi cần bổ sung tệp triển khai thì đề xuất chạy lại `story-setup`; khi bản thân gói nguồn bị thiếu hoặc cũ hơn dự án thì cập nhật gói nguồn trước rồi mới triển khai; khi phiên hiện tại chưa nạp năng lực thì nhắc mở phiên mới hoặc hoàn tất bước tin cậy của CLI đó. Yêu cầu chỉ kiểm tra kết thúc tại đây, không tự ý sửa chữa chỉ để tắt cảnh báo.

# Phân xử xung đột giữa văn phong và tài liệu tham khảo

Trước khi viết bản thảo, viết lại, khử mùi AI và thẩm định, phải xác định rõ yêu cầu văn phong có hiệu lực cho lần làm việc này để phiên chính và subagent dùng chung.

## Thứ tự ưu tiên và ranh giới

- **Ưu tiên diễn đạt**: **Yêu cầu hiện tại > Văn phong/thiết lập của sách > Sở thích do quy trình viết truyền sang > Văn phong truyện đối chiếu chính > Gói thể loại và giá trị mặc định chung**. Độ dài câu, góc nhìn, dấu câu, cách đặt hội thoại, việc viết thẳng cảm xúc, tu từ và cách kết chương đều chọn theo thứ tự này; quy tắc mặc định không được đè lên lựa chọn rõ ràng của tác giả.
- **Tách biệt sự thật và diễn đạt**: văn phong không thay đổi sự kiện đã chốt, sự thật đã biết, ranh giới tiết lộ thông tin, phạm vi số từ, cấu trúc file hay giao thức theo dõi. Khi chuyển sang góc nhìn hạn tri cũng không được tự bịa thêm trải nghiệm quan sát mới.

## Nạp file và whitelist

1. Định vị thư mục sách (truyện dài là thư mục cha của `chuong/`, truyện ngắn là thư mục chứa `ban-thao.md`), đọc `thiet-lap/van-phong.md` (truyện ngắn đọc mục "Quy ước văn phong" trong `thiet-lap.md`); không có file thì tiếp tục bình thường; nếu bản tóm tắt xung đột với toàn văn thì lấy toàn văn làm chuẩn.
2. Tái sử dụng sở thích và `style_resolution` do bên gọi truyền sang (yêu cầu có hiệu lực, điều khoản bị ghi đè, ranh giới sự thật), truyền nguyên vẹn cho người viết và reviewer câu chữ, kèm theo đường dẫn đầy đủ file văn phong.
3. **Whitelist cấp sách `.deslop-whitelist`**: mã hóa UTF-8, mỗi dòng một trích đoạn nguyên văn theo mặt chữ (dòng bắt đầu bằng `#` là ghi chú, không hỗ trợ regex, không kế thừa từ thư mục cha); phía trên mỗi mục ghi chú `# Nguồn: ...; Mục đích: ...`. Chỉ đăng ký những câu gốc/cách viết mà tác giả chủ động chọn dùng (dấu `...` trong thoại/bảng hệ thống, dấu `—` chuẩn trong thoại và lời dẫn truyện dài/ngắn mặc định được giữ lại, không đăng ký từ quá chung chung để tắt cả nhóm kiểm tra); whitelist chỉ miễn trừ cảnh báo phong cách cho đúng trích đoạn đó, còn sự thật, số từ, từ ngữ kỹ thuật và lỗi đứt cụt vẫn kiểm tra như bình thường.

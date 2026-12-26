# Heiyan truyện ngắn: Thu thập và phân tích

Đọc khi tác giả chọn Heiyan. Dữ liệu thu được là danh sách kho sách trong trang quản trị Heiyan, phản ánh phân bố thể loại tác phẩm mới lên kệ gần đây chứ không phải bảng độ nóng: không có số lượt đọc hay lượt lưu nên không thể dựa vào đây để nói bộ nào đang nổ.

Tác giả cần có tài khoản quản trị Heiyan đăng nhập được vào `manage.zhangwenpindu.cn`. Khởi động Chrome bằng `$browser-cdp` trước và nhờ tác giả tự đăng nhập bên trong. Không có tài khoản hoặc thu thập thất bại thì tiếp tục các nền tảng khác và ghi rõ trong báo cáo chưa bao gồm Heiyan.

## Trang và câu lệnh

Danh sách kho sách: `manage.zhangwenpindu.cn/books/booklist`

`node scripts/heiyan-booklist-scraper.js --channel male|female|all --pages 3 --detail --outdir {thu-muc-dau-ra}`, tên file `heiyan-kho-sach-{male/female/all}-{YYYYMMDD}.md`. Mỗi trang 20 cuốn; `--detail` lấy nhãn và giới thiệu từng cuốn (mỗi cuốn khoảng nửa giây); phán đoán cảm xúc cần thông tin này nên mặc định bật kèm.

## Trường dữ liệu

Tên sách, tác giả, kênh/loại, số từ, giá, thời gian tạo và cập nhật; thêm `--detail` sẽ lấy được nhãn và giới thiệu. Khi tổng hợp loại được quy thành thể loại; tác phẩm tiêu biểu chọn theo độ khớp nhãn với định hướng, thứ tự danh sách không đại diện cho độ nóng.

## Khi thu thập gặp lỗi

- Báo `CDP không phản hồi`: khởi động Chrome bằng `$browser-cdp` rồi chạy lại.
- Báo chưa phát hiện đăng nhập / lỗi xác thực: nhờ tác giả đăng nhập lại trong Chrome rồi chạy lại.
- Báo API không phản hồi / nghi ngờ đổi trường: thường do hết hạn đăng nhập hoặc trang quản trị đổi giao diện; đăng nhập lại vẫn lỗi thì bỏ qua Heiyan.
- Bản tổng hợp báo đa phần không lấy được chi tiết: phiên đăng nhập đã hết hạn, đăng nhập lại rồi chạy lại.

## Chiều phân tích

| Chiều | Xem gì |
|---|---|
| Phân bố loại | Tác phẩm mới lên kệ gần đây tập trung vào những loại nào |
| Thời gian tạo / cập nhật | Sách mới mở tập trung vào những loại nào |
| Tổ hợp nhãn | Cách đóng gói cảm xúc cụ thể trong cùng một loại |

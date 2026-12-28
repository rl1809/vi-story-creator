# Thử nghiệm tiểu thuyết theo thể loại

Chạy từ gốc repo sạch. SHA là đủ 40 ký tự do bên giao việc cung cấp. Dùng thư mục mới cho mỗi bộ. Mỗi bước chạy python3 -m longform.studio BƯỚC THƯ_MỤC SHA.

1. Tạo dan-y.json như ví dụ, đủ một dòng dữ liệu mỗi chương. Mỗi nhóm must chứa từ khóa hành động và đối tượng, có thể thêm chủ thể. Chia sự kiện độc lập thành các nhóm khác nhau. Dùng chữ thường không dấu câu, có dấu tiếng Việt. Chạy start trước khi viết. Đọc rubric trong phien-ban.json.
2. Vai tác giả chỉ đọc dàn ý, giọng kể và chương trước. Viết trọn nhap/chuong-001.md trở đi, không chèn dữ liệu kiểm định vào văn. Chạy freeze khi có đủ bản nháp. Không thay nhap nữa.
3. Vai biên tập đọc lại từng chương theo thể loại, chép sang chuong/ cùng tên, sửa có chọn lọc. Viết bien-tap.json như ví dụ. Mỗi claim là một mệnh đề ngắn trích nguyên văn liền nhau trong quote từ 4–65 từ, chứa đủ các neo của nhóm tương ứng. Không biến dự định, lời kể, giả định hay phủ định thành sự thật. quote của reading là dẫn chứng văn bản cho tác dụng thể loại. decision keep nếu giữ, revise nếu còn vấn đề cần sửa. Ghi nghi ngờ cụ thể. Chạy audit và lưu stdout thành kiem-tra.json. Lỗi phải sửa đúng nội dung hoặc phiếu, không hạ tiêu chuẩn. Không tự phê duyệt xuất bản.
4. Người đọc riêng đọc chuong/ trước khi xem phiếu. Chấm 10 trục như blind.py, trục genre theo rubric của từng bộ, ghi điểm yếu và dẫn chứng mỗi chương. So sánh cả nháp khi cần. Với sách SQLite đặt studio trong profile bằng nội dung dan-y.json, studio trong packet bằng phần tử bien-tap tương ứng, dùng summary do audit sinh và liệt kê mọi fact_assert trong facts. Tiếp tục quy trình READER.md cho bản dài. Chế độ thử riêng không thay thế duyệt phát hành SQLite.

dan-y.json

```json
{"lens":"romance","chapters":[{"beat":"An trao lại chìa","must":[["trả","chìa"]]}]}
```

bien-tap.json

```json
[{"chapter":1,"lens":"romance","facts":[{"claim":"An trả chìa khóa","quote":"An trả chìa khóa cho tôi."}],"quote":"An trả chìa khóa cho tôi.","reading":"An để tôi tự chọn khi nào mở cửa.","doubt":"Hành động của người kể còn mờ.","decision":"revise"}]
```

Bộ kiểm tra đối chiếu từ có thứ tự và một số dấu hiệu phủ định. Người đọc vẫn phải kiểm tra quan hệ nhân quả, đại từ, lời nói dối và ý nghĩa trong ngữ cảnh.

---
name: story-publish
description: "Chuẩn bị hồ sơ xuất bản tiểu thuyết: gọi là tạo và lưu ngay file hồ sơ xuất bản, để trống các trường còn thiếu; tổng hợp tên sách, bút danh, phân loại, thẻ và phần giới thiệu theo quy định nền tảng. Cách kích hoạt: $story-publish, /story-publish, 'điền thông tin tạo sách', 'biểu mẫu xuất bản', 'đặt tên sách/viết giới thiệu/chọn thẻ để đăng truyện'; cũng phù hợp khi bản thảo đạt khoảng 15.000–20.000 từ và chuẩn bị lên sàn. Hiện đã thích ứng với truyện dài và truyện ngắn trên nền tảng Fanqie (truyện ngắn không cần giới thiệu), không thay mặt tác giả đăng nhập trang quản trị hoặc bấm xuất bản."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---

# story-publish: Chuẩn bị hồ sơ xuất bản

Tổng hợp các thiết lập, dàn ý và quyết định sẵn có của tác giả thành hồ sơ điền biểu mẫu tạo sách trên nền tảng đăng truyện, đối chiếu theo quy tắc nền tảng rồi lưu thành `thong-tin-xuat-ban-<nen-tang>.md`. Việc lên cốt truyện và viết bản thảo thuộc về `story-long-write` và các skill viết khác; khi tác giả chỉ nói "mở sách" thì cũng chuyển sang bên đó. Skill này không thay mặt tác giả đăng nhập hậu đài, điền biểu mẫu hay bấm xuất bản.

## Nguyên tắc

- **Mỗi lần gọi đều phải bàn giao file hồ sơ.** Không được chỉ hỏi câu hỏi, liệt kê kế hoạch hoặc kết thúc lượt vì thiếu mục; hãy lưu bản nháp có thể hoàn thiện dần rồi mới hỏi bổ sung, các giá trị chưa xác nhận để trống. Dù nền tảng chưa được thích ứng, chưa rõ thư mục sách hay chưa có ảnh bìa cũng không miễn trừ việc tạo file; trước khi trả lời phải xác nhận file đọc được và gửi đường dẫn; nếu không thể ghi file thì xuất đầy đủ trong câu trả lời và nêu rõ lý do.
- **Chỉ giá trị do tác giả xác nhận mới là bản chốt.** Trạng thái trường gồm: `Đã xác nhận`, `Đề xuất`, `Chờ xác nhận`, `Chờ nền tảng xác minh`. Im lặng không phải là xác nhận; tác giả chấp nhận trọn bộ phương án đề xuất thì tính là xác nhận từng mục bên trong; tóm tắt cốt truyện/dàn ý chỉ là tư liệu, không tự động dùng làm "Giới thiệu tác phẩm" của nền tảng.
- **Không tự ý sửa giá trị tác giả đã chốt.** Nếu tên sách, giới thiệu hay bút danh có vấn đề thì chỉ rõ và đưa gợi ý, giữ nguyên giá trị gốc.
- **Giá trị đề xuất của nền tảng chỉ lấy từ tài liệu tham khảo của skill này.** Không dựa vào trí nhớ, không vay mượn chéo giữa các nền tảng, không sao chép từ tài liệu quét bảng/phân tích truyện/chọn đề tài; thiếu dữ kiện câu chuyện thì để trống và hỏi bổ sung, không tự bịa nhân vật hay điểm bán.
- **Chuẩn bị xong không đồng nghĩa đã xuất bản.** Khi hồ sơ đầy đủ chỉ nói "Hồ sơ xuất bản đã chuẩn bị xong", không nói "đã nộp", "đang xét duyệt" hay "đã xuất bản".

## Đọc tư liệu tác phẩm

Thư mục sách: ưu tiên thư mục tác giả chỉ định, tiếp theo là `.active-book`; nếu đường dẫn không rõ hoặc chưa phân biệt được giữa nhiều cuốn thì lưu bản nháp ngay tại thư mục làm việc hiện tại và liệt kê các thư mục sách cần xác nhận, không đoán mò, không đọc tác phẩm không rõ ràng. Chỉ đọc, không sửa thiết lập, không khởi chạy giai đoạn viết.

- Truyện dài: phần thông tin cơ bản và "Tác giả đã chốt" trong `thiet-lap/dinh-vi-the-loai.md`; cần đối chiếu nhân vật chính thì đọc thẻ nhân vật trong `thiet-lap/nhan-vat/`; phần giới thiệu cần cốt truyện hỗ trợ thì đọc `dan-y/dan-y.md` cùng dàn ý tập và dàn ý chi tiết chương liên quan.
- Truyện ngắn: `thiet-lap.md` và `dan-y-phan.md`. Đoạn mở đầu gửi biên tập là phần mở đầu bản thảo, không dùng làm giới thiệu nền tảng.
- `quyet-dinh-de-tai.md`, tài liệu phân tích truyện và quét bảng chỉ dùng để củng cố gợi ý; tên sách tạm thời, tên nhân vật trên thẻ và tên thư mục không tự động trở thành bản chốt. Khi chưa có tên sách đã xác nhận thì để trống.

## Nền tảng

Hiện hỗ trợ nền tảng Fanqie (Cà Chua), đọc `references/fanqie.md` và mở các file danh sách thẻ theo chỉ dẫn bên trong theo nhu cầu.

Các nền tảng khác (như Zhihu YanYan, Qimao, Heiyan, hay nền tảng truyện Việt): nêu rõ "Hiện chưa thích ứng", lưu trước bản nháp trung lập không gắn quy tắc nền tảng và để trống các trường chưa rõ (không chạy script kiểm tra định dạng với tên nền tảng chưa thích ứng; nếu đăng chéo sang truyện ngắn Fanqie thì có thể lưu riêng `thong-tin-xuat-ban-fanqie.md` và ghi rõ nền tảng phát hành đầu tiên), đề nghị tác giả cung cấp ảnh chụp biểu mẫu có ngày tháng, không áp dụng quy tắc Fanqie. Khi thêm nền tảng mới, viết tài liệu tham khảo theo cấu trúc `fanqie.md` và ghi rõ ngày cùng phạm vi xác minh.

## Quy trình làm việc

1. Vừa được gọi là tạo và lưu khung hồ sơ ngay, sau đó mới bổ sung dần (đọc file trùng tên sẵn có trước để bảo vệ phần tác giả sửa tay theo hướng dẫn bên dưới).
2. Đọc tư liệu tác phẩm, ghi nhận các giá trị tác giả đã chốt, chỉ tạo phương án đề xuất cho những trường tác giả yêu cầu. Phân loại và thẻ phải đọc tóm tắt, xung đột chính và màn trả thưởng; thiếu căn cứ thì đọc thêm dàn ý hoặc bản thảo. Tên sách tự rà theo quy tắc nền tảng và ghi rõ độ dài.
3. Đối chiếu từng trường với tài liệu nền tảng về giá trị hợp lệ, số lượng tối đa và giới hạn độ dài; giới hạn nào tài liệu chưa ghi thì đánh dấu "Tài liệu chưa nêu".
4. Khi đã có tên sách, bút danh và căn cứ thể loại thì xử lý theo mục "Ảnh bìa", không bắt buộc phải chốt xong phần giới thiệu trước. Truyện ngắn Fanqie không cần giới thiệu nền tảng; dùng tóm tắt, công thức/mô-típ và cảm xúc mục tiêu trong thiết lập để phục vụ làm ảnh bìa.
5. Ghi thông tin đã biết ở lượt này vào hồ sơ, các trường chưa có hoặc chưa xác nhận để trống và liệt kê trong mục "Chờ tác giả xác nhận"; khi trả lời nêu rõ đường dẫn file, các mục đã điền và mục còn thiếu; chỉ khi mọi yêu cầu đều đã có kết luận mới nói "Hồ sơ xuất bản đã chuẩn bị xong".
6. Hồ sơ xuất bản là căn cứ điền lên nền tảng. Nếu tên sách đã xác nhận khác với `thiet-lap/dinh-vi-the-loai.md` (truyện ngắn là `thiet-lap.md`), lưu xong phải báo cho tác giả; việc đổi thiết lập và tên thư mục giao cho skill viết, skill này không sửa.

## Ảnh bìa

Xem công cụ sinh ảnh khả dụng trong phiên hiện tại trước (không đoán theo tên model), mời tác giả chọn "Tạo trực tiếp", "Chỉ tạo prompt" hoặc "Tạm hoãn"; nếu đã chọn và thực hiện được thì không hỏi lại. Không tự ý chuyển sang API tính phí vì thiếu công cụ tích hợp.

Truyền tên sách, bút danh đã xác nhận, nền tảng, **độc giả mục tiêu (nam/nữ) và phân loại chính của nền tảng** kèm căn cứ thể loại cho `story-cover`: truyện dài dùng thể loại và cốt lõi ý tưởng; truyện ngắn dùng tóm tắt, công thức/mô-típ và cảm xúc mục tiêu. Giới thiệu chỉ dùng bổ sung, không ép phải có giới thiệu mới làm bìa. Thiếu tên sách/bút danh thì để trống và đưa vào việc chờ làm; thiếu căn cứ thể loại cũng đưa vào danh sách chờ xác nhận. "Tạo trực tiếp" đi hết quy trình đầy đủ; "Chỉ tạo prompt" chạy Step 1–3; ghi nguyên văn prompt đầy đủ vào mục "Ảnh bìa", thành công thì ghi thêm đường dẫn ảnh. Công cụ lỗi hoặc tạm hoãn thì ghi rõ lý do và không chặn việc lưu hồ sơ; muốn hạ từ tạo ảnh sang chỉ tạo prompt phải có sự đồng ý của tác giả; chỉ có prompt thì không gọi là "ảnh bìa đã sẵn sàng", gợi ý phong cách không thay thế được quy cách kích thước của nền tảng.

## File hồ sơ xuất bản

Tên file là `thong-tin-xuat-ban-<nen-tang>.md` (ví dụ `thong-tin-xuat-ban-fanqie.md`; khi chưa rõ nền tảng thì tạm dùng `thong-tin-xuat-ban-cho-xac-nhan.md`, không áp trường nền tảng, không tuyên bố đạt kiểm tra nền tảng, sau khi chốt mới chuyển và bổ sung). Đặt trong thư mục sách (truyện dài là thư mục cha của `chuong/`, truyện ngắn là thư mục chứa `ban-thao.md`, chưa có bản thảo thì đặt thẳng trong thư mục sách; chưa rõ thư mục sách thì lưu tại thư mục làm việc hiện tại và đưa vị trí vào mục chờ xác nhận). Nếu đã có file trùng tên thì đọc trước: nếu có xung đột với phần tác giả sửa tay thì giữ nguyên file cũ, lưu bản nháp lượt này sang file không trùng tên và nhờ tác giả xác nhận; nếu không xung đột thì bổ sung hoặc giữ nguyên dữ liệu cũ, không tạo file mới lặp đi lặp lại mỗi lần gọi.

File này về sau có thể được chương trình đọc để điền biểu mẫu hậu đài, nên phải tuân theo định dạng cố định:

- Phần đầu mỗi dòng một thông tin meta, theo thứ tự: `> Phiên bản định dạng: 1`, `> Nền tảng mục tiêu: <platform>`, `> Loại tác phẩm: Truyện dài` hoặc `Truyện ngắn`, `> Xác minh: <ngày và phạm vi xác minh>`.
- Ngay sau meta là `# Tên sách: <tên sách>`, tiếp theo là các trường cơ bản, `## Ảnh bìa`, thẻ hoặc phân loại nền tảng, giới thiệu (nếu nền tảng yêu cầu), `## Chờ tác giả xác nhận`, `## Chờ nền tảng xác minh`, `## Ghi chú nguồn`. Khi quy tắc nền tảng đặt `synopsis: false` thì không xuất mục "Giới thiệu tác phẩm" (truyện ngắn Fanqie); các mục còn lại giữ nguyên. Trường cơ bản và thẻ bám theo `basics` và `tag_sections`, mỗi trường một dòng riêng `- Trường: giá trị`, nhiều giá trị cách nhau bằng dấu phẩy.
- Giá trị trường chỉ có 3 loại: giá trị đã xác nhận; `(không điền)`, biểu thị tác giả quyết định bỏ trống (riêng `Chế độ` trong `## Ảnh bìa` thì để trống khi chưa chọn); để trống hoàn toàn, biểu thị chưa chốt và liệt kê trong "Chờ tác giả xác nhận". Khi chưa chốt tên sách thì tiêu đề ghi `# Tên sách:`, chưa chốt giới thiệu thì để trống phần nội dung. Đề xuất, giải thích, từ giữ chỗ đều không được viết vào giá trị trường.
- Các ứng viên tên sách, giới thiệu, thẻ đề xuất cũng như những điểm tác giả cần tự xem trên giao diện hậu đài đều đặt trong "Chờ tác giả xác nhận"; quy tắc bị thiếu hoặc chưa rõ phạm vi áp dụng đặt trong "Chờ nền tảng xác minh"; mục nào không có thì ghi "Không". Nguồn gốc và căn cứ xác minh đặt ở mục "Ghi chú nguồn" cuối cùng.

Xem khung ví dụ cụ thể của từng nền tảng và loại tác phẩm tại file tham khảo tương ứng (truyện dài Fanqie xem [references/fanqie.md](references/fanqie.md), truyện ngắn Fanqie xem [references/fanqie-short.md](references/fanqie-short.md)). Prompt dài có thể đặt trong code block (ngay dưới dòng `- Prompt:`). Không liệt kê toàn bộ danh sách ứng viên trừ khi tác giả yêu cầu.

## Kiểm tra định dạng

Sau khi lưu, dùng Node.js chạy `node scripts/check-publish-format.js <file hồ sơ xuất bản>` từ thư mục gốc của skill này. Script chỉ đọc: `FAIL` là file sai định dạng hoặc điền tùy chọn/thẻ nền tảng không có, phải sửa rồi chạy lại; `WARN` là giá trị đã xác nhận có thể bị nền tảng từ chối (như tên sách, độ dài), chuyển lời cho tác giả chứ không tự ý sửa thay. Nếu môi trường không chạy được script thì đọc lại file đối chiếu từng mục và báo rõ với tác giả là chưa chạy kiểm tra tự động.

> Lưu ý kỹ thuật: `scripts/check-publish-format.js` hiện vẫn đối chiếu theo nhãn gốc tiếng Trung của nền tảng Fanqie; khi đồng bộ toàn bộ sang định dạng tiếng Việt, cần cập nhật các hằng số `HEADER_KEYS`, `TAIL`, `COVER_FIELDS`, `COVER_MODES`, `BLANK` và regex đọc `Giá trị đề xuất:` / `Quy tắc:` trong script cho khớp với tài liệu tham khảo này.

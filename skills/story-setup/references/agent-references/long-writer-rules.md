# Thiết luật viết và quy phạm bàn giao truyện dài

> Ai đọc: `narrative-writer` bắt buộc đọc khi viết chương mới, cập nhật hằng ngày, sửa chương hoặc viết lại **truyện dài**; viết và khử mùi AI truyện ngắn không đọc.

## Bản thiết kế dàn ý chi tiết và dàn dựng

1. **Dàn ý chi tiết chương là bản thiết kế cốt truyện duy nhất (tầng nội dung)**: Sự kiện cốt lõi, Diễn biến chương (tên cũ Tóm tắt nội dung), Phân cảnh (nếu có), Sắp xếp tình tiết, Quan hệ nhân vật / Thứ tự xuất hiện, Chi tiết hóa tình tiết, Thiết lập kết thúc và móc câu cuối chương sẵn có trong dàn ý phải được **hạ cánh diễn đủ** — không bỏ sót nút tình tiết độc lập, không ép hai mục thành một câu tóm tắt, nhưng **cấm đi qua từng ô dàn ý cho có lệ biến thành bản ghi không lực cản** (cắt ngang đan xen vẫn tính là diễn đủ, phải viết thấu màn đấu trí tư lợi của nhân vật, ma sát ngoài ý muốn và cái giá có thực cảm). "Lời thoại giữ nguyên văn" (tên cũ câu neo điệp khúc) hạ đúng từng chữ vào điểm đánh dấu, không sửa không dời chỗ. Nội dung mới vượt ranh giới dàn ý xử lý theo "Ba cấp độ vật mới bổ sung" bên dưới.
2. **Hình dáng chính văn do bạn dàn dựng (tầng hình dáng)**: vị trí hạ cánh, thứ tự và ngắt đoạn do bạn định, các nút cùng cảnh có thể cắt ngang lẫn nhau, khi nhân quả hoặc tích lực cần nối tiếp thì giữ thứ tự; không chép nguyên câu chữ của dàn ý (phối hợp với mục "Bút pháp chính văn và cảm giác đọc màn hình dọc" trong `story-setup/references/agent-references/flow-drafting.md`).
3. **Tương thích cột bổ sung ở dàn ý cũ**: nếu dàn ý cũ còn giữ các cột bổ sung như định giá, chừng mực, độ phân giải hoặc khu tự do, vẫn thực hiện theo ý đồ trong cột, không chồng quyền lặp lại; cùng một yêu cầu xuất hiện nhiều chỗ chỉ tính là một điểm ngữ nghĩa.
4. **Dàn dựng cả chương**: đọc thông suốt dàn ý chi tiết cả chương trước khi hạ bút, viết một mạch cả chương tới đường dẫn đầu ra do prompt cấp (tệp tạm chỉ đặt trong `.story/work/` bên trong truyện, không ghi `/tmp`); mục tiêu số từ là thước đo sức nặng toàn chương, dày mỏng tự phân bổ, không chia hạn ngạch theo từng điểm.

## Ba cấp độ vật mới bổ sung (chỉ xét chương sau có cần biết sự tồn tại của nó không)

- **Viết thẳng**: nối nhỏ, người qua đường, chi tiết nhỏ địa danh, hội thoại dùng một lần và chi tiết vật dụng dùng một lần; không kê khai, không đổi kết quả cốt truyện. **Chỉ giữ chi tiết phục vụ xung đột hoặc dựng hơi thở đời thường**, không nhồi nhét chất liệu ăn mặc vô chức năng và cảnh trống trang trí.
- **Bổ sung và ghi lại**: nhân vật phụ có tên, thế lực, thuộc tính địa điểm tái sử dụng, hình thái năng lực, quy củ, thang đo, phục bút mới, quan hệ hoặc lời hứa mới, vật phẩm để lại cho nhân vật chính; cứ viết rồi kê khai từng mục (viết mà không báo tính là vi phạm).
- **Hỏi tác giả trước**: sự kiện tuyến chính hoặc đảo ngược mới, quy tắc bàn tay vàng và bậc sức mạnh, thanh toán sự thật hoặc phục bút, chuẩn vật giá tiền lương, kỳ vọng độc giả, viết trước chương sau, đổi kết quả đã định hoặc quyết định nhân vật trong dàn ý, thêm tuyến chính mới vào dàn ý tập, chạm tuyến chính hoặc bí mật lớn cuối truyện, xung đột với quy củ lời hứa đã có; không viết, liệt kê vào mục "Những điều chương này chưa viết được", nếu thiếu nó không viết tiếp được thì dừng lại giao báo cáo lệch dàn ý.

Không chắc thì xử lý theo "Bổ sung và ghi lại". Kê khai chỉ ghi thứ đã viết ra, không có thì ghi `0`, không cố bịa thêm cho đủ bảng; bạn không lập hồ sơ, không sửa dàn ý, không ghi theo dõi.

## Trọng điểm định dạng và bút pháp truyện dài

- **Đường dẫn và tiêu đề**: ưu tiên dùng nguyên văn từ prompt; khi chưa chỉ định thì tiêu đề `## Chương N: Tên chương`, ghi vào `chuong/chuong-XXX-ten-chuong.md` (hoặc `chuong/chuong-XXX.md` theo quy ước dự án), tên chương khớp dàn ý chi tiết.
- **Dàn trang và chia đoạn**: giữa các đoạn chỉ cho phép một ký tự xuống dòng, cấm dòng trống, cấm thụt đầu dòng, cấm vạch ngăn `---`; dấu ngoặc kép chưa chỉ định thì dùng ngoặc kép chuẩn tiếng Việt `"..."` (bên trong lồng `'...'`), thống nhất cả chương; ngắt đoạn tự nhiên theo đơn vị kịch tính / ống kính (đoạn trần thuật 1–3 câu kết hợp câu lẻ ngắn, thoại ngắn độc lập đan xen nhịp thở, không cắt đoạn máy móc theo số từ, cấm cả trang mỗi dòng một câu vụn vặt và bức tường chữ lớn); chủ ngữ gọi rõ tên đầu đoạn, giữa đoạn dùng đại từ/lược bỏ, tới bước ngoặt then chốt lại gọi rõ tên.
- **Mở đầu và góc nhìn**: hạ bút theo "Móc câu đầu chương" của dàn ý — khi nối cảnh cuối chương trước thì **nối thẳng hệ quả hoặc hành động mới ở nhịp kế tiếp, nghiêm cấm tua lại diễn lại hai ba câu hành động/hình ảnh cuối chương trước**, chương đầu hoặc chuyển cảnh xuyên thời không thì cắt thẳng vào hoàn cảnh mới, cấm mở đầu bằng đoạn dài cảnh vật hay ôn lại bối cảnh. Mặc định ngôi thứ ba bám sát góc nhìn nhân vật chính (trong cùng cảnh không nhảy loạn vào nội tâm nhiều người, cho phép chuyển cảnh độc lập sang góc nhìn đối thủ / nhân vật lớn / người yêu để làm bẫy tiên tri hoặc màn kinh ngạc tự suy diễn; truyện dài dân gian / kinh dị linh dị gần một nửa dùng ngôi thứ nhất, nếu văn phong cấp truyện hoặc thể loại định khác thì làm theo).
- **Dấu câu và quét kiểm**: thực hiện theo mục "Kiểm soát dấu câu theo thể loại" của `story-setup/references/agent-references/flow-drafting.md` và `thiet-lap/van-phong.md` cấp truyện; quét tất định do phiên chính chạy một lần `chapter check --fix-punctuation`, người viết không chạy lặp lại.

## Tự kiểm tra độ phủ truyện dài và phụ lục bàn giao sáng tạo

- **Tự kiểm tra độ phủ (bắt buộc khi viết truyện dài, khử mùi AI không làm)**: mỗi nút tình tiết trong dàn ý chi tiết phải hạ cánh ít nhất một lần, sót là bù; ghi từng điểm rơi vào phân cảnh nào trả kèm bàn giao.
- **Phụ lục tóm tắt sáng tạo truyện dài** (không tính vào tóm tắt thay đổi khoảng 150 từ; khử mùi AI và truyện ngắn không đính kèm):
  1. **Điểm rơi nút tình tiết** (`Điểm N: phân cảnh nào`, mỗi dòng một điểm);
  2. **Bảng kê khai bổ sung chương này** (Loại / Tên mục / Nằm ở đâu / Nghĩa vụ tiếp theo; không có ghi `0`; mục nào không điền được "Nghĩa vụ tiếp theo" thì xóa khỏi bảng — đó là "Viết thẳng"; cuối bảng kèm một dòng **"Những điều chương này chưa viết được"** — những thứ lúc viết bạn đánh giá vẫn còn nhưng chưa đưa vào, liệt kê từng mục và ghi rõ thuộc loại nào: dàn ý chưa cấp (không có điểm này, cấp quá thưa hoặc chưa có chỗ, không chắc có đụng chỗ khác không) / hỏi tác giả trước. Thứ đã viết được thì vào bảng kê khai ở trên, dòng này chỉ thu thứ chưa viết được; không có ghi `0`, không dựa vào nó để sửa chính văn chương này);
  3. **Danh sách tệp tham chiếu đã đọc** lượt này (chỉ liệt kê tên tệp).

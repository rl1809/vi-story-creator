# Vòng feedback generic: từ rà chương thành quy tắc tổng quát

Mục tiêu: pipeline tốt lên tổng quát qua từng chương thật, không overfit vào một truyện, một nhân vật hay một tình tiết.

## Phân loại mỗi góp ý trước khi áp dụng

1. **Lỗi của chương này** (sai số liệu, sai tên, sai mốc ngày của riêng truyện): chỉ vá chương và tracking/thiết lập của sách. Không đưa vào skill.
2. **Lỗi lớp tình tiết lặp lại được** (phản diện tự yếu đi, bằng chứng tự dâng, thang giá lệch, POV nhảy, đếm ngược sai): trích thành quy tắc generic trong sổ tay văn phong, viết không nhắc tên nhân vật/truyện cụ thể.
3. **Lỗi bắt được bằng mẫu chữ** (xưng hô sai bối cảnh, bỏ quên bằng chứng, từ thô khớp chuỗi con): đưa vào checker postflight kèm test, cảnh báo chứ không chặn cứng nếu có thể bắt nhầm.
4. **Gu thẩm mỹ của tác giả** (nhịp kết chương, độ tiết chế, kiểu từ hôn văn minh): ghi vào văn phong của sách; chỉ nâng thành quy tắc generic khi lặp lại ở nhiều truyện hoặc tác giả chốt rõ.
5. **Điểm mạnh cần giữ** (cách giấu bài, cảnh cảm xúc đắt): ghi thành nguyên tắc dương trong sổ tay, không chỉ ghi lỗi.

## Kỷ luật tổng quát hóa

- Quy tắc generic viết ở dạng điều kiện áp dụng + hành vi đúng + lý do, không chứa tên riêng của truyện đang viết.
- Một góp ý chỉ thành quy tắc khi nó áp dụng được cho ít nhất một thể loại/bối cảnh khác; nếu không, giữ ở cấp sách.
- Quy tắc mới không được mâu thuẫn quy tắc cũ; nếu mâu thuẫn, sửa quy tắc cũ thay vì nối đuôi.
- Sổ tay giữ gọn: gộp quy tắc cùng lớp, xóa quy tắc đã được checker tự động bắt hoàn toàn.
- Mỗi đợt quy tắc phải chạy regression: postflight lại các chương mẫu đã duyệt, test wrapper, kiểm tra đồng bộ repo; chương mẫu không được từ đạt thành lỗi vì quy tắc mới bắt nhầm.

## Nhịp vận hành

- 5-10 chương đầu của mỗi truyện: feedback dày từng chương để neo giọng và bắt lỗi lớp sớm.
- Sau đó: feedback thưa dần, rà theo cụm 5-10 chương, audit mỗi 100 chương với truyện nghìn chương.
- Mỗi feedback xử lý đủ ba việc: vá chương, trích quy tắc generic nếu đủ điều kiện, chạy regression. Thiếu một việc là vòng feedback chưa khép.

## Luật dừng feedback (ngân sách sửa)

Feedback không tự có điểm dừng: mỗi chương luôn soi ra hạt sạn mới. Điểm dừng là quyết định vận hành, không phải cảm giác hết lỗi.

1. Phân tầng mức độ: chặn cứng (mâu thuẫn canon, nhân quả đảo ngược, người chết sống lại) sửa ngay; đáng kể (lặp khuôn mẫu, thoại lệch bối cảnh, đạo cụ quên) sửa trong cùng lượt nếu rẻ; hạt sạn nhỏ (màu áo, món ăn lặp, câu chữ) ghi vào sổ nợ biên tập, sửa theo cụm mỗi 10 chương, không chặn chương mới.
2. Ngân sách mỗi chương: tối đa một vòng tự review và một vòng vá. Vòng hai chỉ mở khi còn lỗi chặn cứng.
3. Đóng băng quy tắc: sổ tay quy tắc generic chỉ thêm khi lỗi lặp lại từ hai chương trở lên hoặc anh chốt rõ. Một hạt sạn đơn lẻ không thành quy tắc mới.
4. Nhịp thưa dần: 10 chương đầu feedback dày để dựng nền; sau đó rà theo cụm 5 chương, audit canon mỗi 10 chương, tổng rà mỗi 50 chương. Anh chỉ cần đọc bản đã vá kèm điểm yếu còn lại, không cần rà từng chương nữa.
5. Tiêu chí dừng một cụm: không còn lỗi chặn cứng, canon DB khớp, regression đạt. Hạt sạn nhỏ còn lại ghi sổ nợ, không giữ chương lại.

## Ngưỡng đạt và audit theo cụm
Chương đạt khi không còn lỗi chặn cứng và tối đa hai lỗi đáng kể; hạt sạn nhỏ ghi sổ nợ biên tập sửa theo cụm mười chương, không chặn chương mới. Review ngoài không dùng từng chương; audit theo cụm mười chương đo mật độ lỗi chặn cứng và đáng kể trên mỗi chương để biết pipeline có giảm lỗi thật không. Reviewer luôn tìm thấy hạt sạn khi soi kỹ, tiêu chí dừng là ngưỡng trên, không phải hết lỗi tuyệt đối.

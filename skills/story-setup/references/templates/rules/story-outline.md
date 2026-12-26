---
paths:
  - "**/dan-y/**"
---

# Quy tắc dàn ý truyện (Story Outline Rules)

Dùng cho dàn ý tập và dàn ý chi tiết chương truyện dài; dàn ý phần của truyện ngắn thực hiện theo skill viết tương ứng. Trường và cách viết lấy mẫu lúc `story-long-write` xuất dàn ý tập, dàn ý chi tiết chương làm chuẩn, nếu có ghi chú lập dàn ý thì lấy ghi chú lập dàn ý làm chuẩn; tại đây chỉ liệt kê những phần không thể thiếu khi ghi xuống đĩa.

## Quy tắc

1. **Dàn ý tập**: viết theo mẫu dàn ý tập của `story-long-write`, chỉ thêm chú thích mã số phân đoạn ở cuối tiêu đề phân đoạn cốt truyện như `<!-- L1-01 -->`, tiểu mục toàn tập không ghi (vẫn nhận `<!-- Toàn tập -->` và dòng `> Phạm vi: ...` dưới tiêu đề của dàn ý tập cũ); mã số chỉ xuất hiện trong chú thích tiêu đề và cột mã của bảng phục bút, trong nội dung dàn ý tập và dàn ý chi tiết khi nhắc phân đoạn thì ghi tên phân đoạn, khi nhắc phục bút thì ghi nội dung. Phần kiểm tra thiếu trước khi viết dàn ý và bổ sung trong lúc viết dàn ý ghi vào `.story/ghi-chu-dan-y/{ma-phan-doan}.md` dưới thư mục truyện (dùng riêng khi lập dàn ý, tác giả không cần đọc), không đưa vào dàn ý tập.

2. **Mục cốt lõi của dàn ý chi tiết chương**: mỗi dàn ý chi tiết (`dan-y-chuong-*.md`) nên bao gồm "Bản thiết kế chương" hiện tại (trong đó tệp đọc được, mục tiêu số từ và các trường ý đồ cốt lõi là rào chắn cứng, thiếu sẽ bị chặn; các tiểu mục bản thiết kế còn lại khi thiếu mặc định báo nhắc mềm, chỉ khi `--strict` mới chặn):
   - Các trường thực thi cơ bản: Sự kiện cốt lõi, Mục tiêu số từ, Thuộc phân đoạn nào (chỉ ghi tên phân đoạn, ví dụ "Phân đoạn 1: Sóng gió hủy hôn", không ghi mã số), Cảm xúc mục tiêu, Mục tiêu chính / Lựa chọn then chốt, Móc câu đầu chương, Điểm đã (bảy trường cốt lõi; không cần ghi cách tính số từ, chưa ghi thì theo cách tính mặc định)
   - Diễn biến chương: Mở đầu / Diễn biến / Bước ngoặt / Cao trào / Kết thúc — phần Kết thúc ghi chương này rốt cuộc rơi vào hành động hoặc khung hình nào, không ghi câu phán trạng thái
   - Phân cảnh: mỗi cảnh một địa điểm ghi ở đâu, có những ai và cảnh này thay đổi điều gì (chương ~1.800–2.000 từ thường 1–2 cảnh, chương ~2.500–3.000 từ chủ yếu 2 cảnh chính, cấm nhồi hai cảnh lớn đầy đủ; dàn ý cũ chưa tách mục này vẫn nhận)
   - Sắp xếp tình tiết: Đẩy tiến tuyến chính / Tuyến phụ / Tuyến quan hệ (ghi tên tuyến trong bảng tuyến truyện của dàn ý tập, không có thì ghi "Không"; vẫn nhận mục cũ "Sắp xếp tình tiết (đa tuyến)")
   - Quan hệ nhân vật và thứ tự xuất hiện: liệt kê nhân vật / thế lực / vật phẩm then chốt theo thứ tự xuất hiện thực tế, ghi thay đổi quan hệ nhân vật cùng góc nhìn / chênh lệch thông tin
   - Chi tiết hóa tình tiết: chuỗi nút tình tiết viết thành bảng `# | Nút tình tiết (ai làm gì) | Tác dụng` (chỉ khi một điểm thực sự cần giới hạn mức độ viết đến đâu mới thêm cột "Chừng mực" ở cuối bảng), không điền số từ từng điểm, không dự đoán dung lượng theo số nút tình tiết
   - Thiết lập kết thúc và móc câu: Thiết lập kết thúc (hành động hoặc khung hình cụ thể cuối cùng, vấn đề chưa giải quyết, lực đẩy sang chương tiếp theo), Móc câu cuối chương
   - Tùy chọn (viết khi cần, không viết không báo nhắc): Khoảng số từ (chỉ viết khi tác giả cho cận trên/dưới, ví dụ 1800-2400), Chương này chưa được nói toạc (khi chương này thực sự có một việc cụ thể cần nén lại thì viết một dòng, không có thì không viết), Lời thoại giữ nguyên văn (lời thề / bảng hệ thống / lời cũ bắt buộc vào chính văn không sai một chữ, ghi rõ điểm thứ mấy), Đối chiếu sổ sách và lẽ thường (khi liên quan bảo toàn số liệu, khoảng thời gian, luân chuyển vật phẩm hoặc thường thức ngành thì ghi vắn tắt căn cứ)

3. **Xử lý thiếu mục**: dàn ý chi tiết cũ thiếu trường bản thiết kế chương không chặn viết tiếp; vẫn nhận các tên trường cũ (`Mã phân đoạn / Vị trí`, "Chương này cấm hé lộ sớm", "Tóm tắt nội dung (5 đoạn)", "Sắp xếp tình tiết (đa tuyến)", "Định giá chương này", "Trạng thái khép kín", "Chỗ có thể viết phóng tay", "Khu tự do người viết", "Cảnh này ai nói nhiều", "Điểm kích hoạt chênh lệch thông tin", cột "Độ phân giải" của nút tình tiết, "Nhãn chức năng", "Ranh giới thực thi", "Căng chùng", "Chuẩn nhập ống kính", "Câu neo điệp khúc", "Chi phí hành động (có thể không) / Quyền sở hữu lợi ích", "Cách tính số từ") và lùi về đọc trường cũ (Sự kiện cốt lõi, Chuỗi nút tình tiết, Cảm xúc mục tiêu, Móc câu đầu/cuối chương, Mục tiêu số từ), chỉ khi bổ sung dàn ý hay sửa dàn ý rõ ràng mới bổ khuyết theo mẫu hiện tại. Dàn ý tập cũ cũng không gây chặn, lùi về đọc theo cấu trúc trường, dàn ý tập của khoảng chương đã viết không tự động viết lại. Tuyến phụ, thay đổi quan hệ hoặc chi phí lợi ích mà tài liệu chưa xác nhận được thì ghi `[Chờ bổ sung]`, không bịa đặt.

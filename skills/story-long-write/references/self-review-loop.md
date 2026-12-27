# Vòng tự review sau khi viết chương

Từ nay mỗi chương viết bằng pipeline phải qua vòng tự review trước khi bàn giao, không chờ tác giả rà mới sửa.

1. Viết chương theo preflight, sổ continuity và canon DB.
2. Tự review như biên tập độc lập: logic nhân quả, nối mạch chương trước, đếm ngày/tuổi/số liệu, thang giá, đường tin nhân vật, POV, xưng hô, lặp đoạn/lặp khuôn mẫu, bàn tay vàng ngủ yên, vật chứng bị quên, kết chương.
3. Vá chương ngay trong cùng lượt, sao lưu bản trước rà.
4. Trích quy tắc generic vào sổ tay nếu lỗi lặp lại được; lỗi riêng của truyện chỉ vào canon DB/sổ continuity của sách.
5. Chạy postflight, canon check, regression các chương mẫu, cập nhật canon DB và sổ continuity, commit tracking.
6. Báo cáo kèm điểm yếu còn lại thật, không tự chấm điểm thang tự đặt.

# Consistency: canon DB thay vì chỉ memory

Memory của Muse là trí nhớ hội thoại, không phải nguồn sự thật của truyện. Nguồn sự thật là canon DB của từng sách (SQLite) cộng sổ continuity đọc được:

- Bảng nhân vật: tuổi, trạng thái sống/chết, vị trí, điều biết/không biết, xưng hô, quan hệ.
- Bảng sự kiện/dòng thời gian: ngày trong truyện, chương, sự kiện, người tham gia.
- Bảng đạo cụ/chứng cứ: vật, chủ sở hữu, vị trí cất, trạng thái, chương xuất hiện cuối.
- Bảng tuyến truyện/phục bút: mở, hạn trả, chương chạm cuối.
- Bảng quy tắc thế giới/thang giá: giá vật phẩm, lương, luật bàn tay vàng, giới hạn tu luyện.
- Bảng sự thật đã khóa: fact không được mâu thuẫn, kèm chương nguồn.

Trước khi viết: nạp lát cắt canon liên quan chương sắp viết, không nạp toàn bộ. Sau khi viết: trích thay đổi canon, kiểm tra mâu thuẫn bằng script, cập nhật DB. Audit mỗi 10 chương: nhân vật vắng mặt, phục bút quá hạn, đạo cụ bị quên, tuyến đứng yên.

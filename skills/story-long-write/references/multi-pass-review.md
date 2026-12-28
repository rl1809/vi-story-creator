# Pipeline nhiều vòng review theo khía cạnh

Nguyên tắc: LLM viết không stable, mục tiêu không phải oneshot ngon luôn. Mục tiêu là bản nháp qua các vòng review độc lập theo từng khía cạnh, sửa lỗi, ra bản final. Skill/rules chỉ giảm lỗi nền, không thay vòng review.

## Luồng chuẩn mỗi chương

1. **Draft**: viết nháp theo dàn ý, canon DB lát cắt, sổ continuity, văn phong sách. Chấp nhận nháp có lỗi.
2. **Review song song theo khía cạnh** (mỗi reviewer chỉ nhìn một khía cạnh, không biết kết luận của reviewer khác, trích dẫn đoạn văn làm bằng chứng):
   - `canon-continuity`: mâu thuẫn canon DB, đếm ngày/tuổi/số liệu/thang giá, đạo cụ vị trí cất, người chết/kiến thức nhân vật, đường tin.
   - `logic-causality`: nhân quả, động cơ của phía đối lập hoặc giới hạn hoàn cảnh, bằng chứng, vật lý cảnh hành động, quy luật thế giới, POV.
   - `character-voice`: xưng hô theo cặp, thoại lệch bối cảnh/vị thế, tính cách nhất quán, quan hệ chênh giai cấp có nền.
   - `reader`: đọc riêng văn bản trước khi xem kế hoạch. Chỉ ra chỗ muốn ngừng đọc, điều người đọc đã có thể tự đoán, quyết định làm đổi cục diện và cái giá trên trang. Đánh giá chuyển biến theo lời hứa của thể loại, kể cả kết buồn hoặc lặng.
   - `structure-pacing`: lặp khuôn mẫu chương/cảnh kết, nhịp mỏng, cảnh bị kể lướt, móc đầu/kết chương, lời hứa độc giả bị bỏ quên, phục bút bị quên.
   - `prose-deslop`: mùi AI, lặp cụm/câu, đoạn vụn, khẩu hiệu lặp, chi tiết đời sống lặp (món ăn, màu áo), vỡ bức tường thứ tư.
3. **Gộp lỗi**: tổng biên dedupe lỗi trùng giữa các reviewer, phân tầng chặn cứng / đáng kể / hạt sạn nhỏ. Lỗi không có trích dẫn bằng chứng thì loại.
4. **Fix**: một lượt sửa duy nhất xử lý chặn cứng + đáng kể; hạt sạn nhỏ sửa nếu rẻ, còn lại ghi sổ nợ biên tập. Sao lưu bản nháp trước sửa.
5. **Verify**: chạy postflight + canon check + regression chương mẫu. Chỉ review lại khía cạnh còn lỗi chặn cứng, tối đa một vòng hai. Không review lại toàn bộ.
6. **Final**: cập nhật canon DB, sổ continuity, tracking commit. Báo cáo lỗi đã sửa theo khía cạnh và điểm yếu còn lại.

## Vì sao tách khía cạnh

Một reviewer nhìn tất cả sẽ bỏ sót theo điểm mù của chính model viết. Tách khía cạnh ép mỗi lượt rà vào một lớp lỗi, bằng chứng trích dẫn buộc lỗi phải thật, dedupe tránh sửa trùng, ngân sách một vòng sửa + một vòng verify chặn cứng giữ điểm dừng.

## Vai trò model

Reviewer nên khác lượt viết: subagent độc lập hoặc LLM khác. Người viết không tự chấm bài của mình trong cùng context. Tổng biên là phiên chính, quyết định lỗi nào thật, lỗi nào bắt nhầm.

## Checklist bổ sung sau Chương 11

- `canon-continuity` phải kiểm tra lệnh cấm/quy củ vừa thiết lập trong chương có bị chính chương vi phạm ở đoạn sau không, và vị trí vật phẩm trong không gian cảnh có nhất quán khi nhân vật di chuyển giữa các phòng/sân không.
- `logic-causality` phải kiểm tra hành vi nhân vật có trái lệnh cấp trên vừa nhận mà không có lý do viết rõ không.

## Ba lớp bổ trợ sau đánh giá xuyên 11 chương

1. **World-State JSON (Hard Ledger)**: mỗi sách có `theo-doi/world-state.json` xuất từ canon DB gồm `current_day`, `inventory_locations` (đồ nào ở đâu, bị cấm gì), `economy_table` (giá/lương), `event_flags` (sổ nào đã cháy, ai đã chết, biên bản nào đang lưu), nhân vật và tuyến mở. Writer phải đọc file này trước khi viết, reviewer canon đối chiếu chương với file này, không dựa vào tóm tắt văn bản.
2. **Logic Critic chuyên trách**: lượt rà riêng chỉ soi trình tự thời gian trong cảnh, vị trí đồ vật/nhân vật trong không gian, lệnh cấm vừa thiết lập có bị vi phạm không, và dấu hiệu lặp cấu trúc với hai chương gần nhất.
3. **Mở khóa cấu trúc chương**: sự kiện lớn được kéo dài qua hai chương thay vì ép kết thúc gọn trong một chương; cấm đoạn tổng kết mục tiêu và dự đoán kẻ địch ở hai chương liên tiếp; độ dài chương linh hoạt theo cảnh, không nén cảnh cao trào thành kể tóm tắt.

## Cổng code trước reviewer (bắt buộc từ 2026-12-28)
1. Writer xuất kèm nháp một file `ledger-chuong-NNN.json` gồm periods thu chi, monthly_wages, debt, scenes (place/time/season/holding từng cảnh). Không có bảng số thì chương có số liệu tiền bạc không được đưa reviewer.
2. Chạy `scripts/ledger_validator.py` trên file JSON: BLOCK thì sửa nháp trước khi review, WARN phải xử lý hoặc ghi lý do giữ nguyên.
3. Scene-Transition Check đọc mảng scenes: mùa vụ, thời gian, đồ vật trên tay giữa hai cảnh liên tiếp phải khớp; chi tiết vật lý trong văn phải có mốc hành động trong scenes.
4. Code lo số liệu và trạng thái cứng, reviewer LLM lo động cơ, nhân quả mềm, văn phong. Không dùng Lean/formal proof trừ khi hệ thống luật truyện phức tạp tới mức cần chứng minh invariant.

## Final Polish Pass (bắt buộc sau lượt sửa, trước bàn giao)
Lượt sửa lỗi logic dễ sinh lỗi vá cục bộ. Sau khi sửa, chạy một lượt polish nhẹ chỉ làm ba việc, đọc lại toàn chương chứ không đọc riêng đoạn vừa vá:
1. Xóa lặp câu, lặp hành động, lặp ý liền kề do chèn vá; câu giải thích phòng thủ với critic phải cắt hoặc chuyển thành hành động/chi tiết tự nhiên.
2. Kiểm tra tư thế vật lý xuyên cảnh: đứng/ngồi, cầm/đặt vật, vị trí nhân vật; động tác sót lại từ bản cũ khi trạng thái đã đổi là lỗi chặn.
3. Lọc câu giải thích luật vượt góc nhìn hiện tại của nhân vật: giới hạn sức mạnh chưa được nhân vật trải nghiệm thì chưa được khẳng định trong lời kể, để dành cho cảnh nhân vật thật sự chạm vào giới hạn đó.
Đồng thời kiểm tra cliffhanger sau vá: giải pháp vừa duyệt trong chương không được tự giải luôn nguy cơ cuối chương; số tiền, hạn chót bị đòi ở kết chương phải vượt nguồn lực sẵn có hoặc kèm điều kiện mới.

## Định dạng output bắt buộc của critic
Mỗi lượt critic điền đủ bốn mục, thiếu mục là lượt rà không hợp lệ:
1. Scan từ khóa cấm: liệt kê cụm giải thích luật, meta-text, ngôn ngữ thiết kế lọt vào chính văn, hoặc ghi Sạch.
2. Bảng đối chiếu đơn vị và ngày: trích mọi cụm số kèm năm, vụ, quý, tháng, ngày theo thứ tự xuất hiện, kiểm tra quy đổi và nhất quán đơn vị trong cùng cảnh.
3. Kiểm toán đạo cụ và kích hoạt: mỗi đạo cụ ghi vị trí cũ trong ledger, vị trí mới trong chương, hợp lệ hay không; mỗi luật kích hoạt ghi hành động kích hoạt xảy ra ngay trong cảnh hay không.
4. Kết luận PASS chỉ khi mọi mục hợp lệ, hoặc REVISE kèm danh sách điểm vá cụ thể, cấm vá chèn câu gây lặp đoạn.

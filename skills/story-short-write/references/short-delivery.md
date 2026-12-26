# Truyện ngắn Phase 4: Kiểm nhanh, khử mùi AI truyện ngắn và bàn giao

> Chỉ đọc khi chính văn truyện ngắn đã viết xong và bước vào kiểm cuối, khử mùi AI và bàn giao; Phase 1–3 không nạp trước file này.

1. **Tự kiểm sau khi viết (bắt buộc rà 3 mục)**: có truyện mẫu thì chạy `recall_short_benchmark.js --stage revise --project {thư mục truyện ngắn}` để đối chiếu số liệu và điểm tránh hố; tự rà màn trả lời dẫn và kiểm 3 mục (có thể gọi `consistency-checker`):
   - ① Phục bút xuyên phần, số ngày dòng thời gian và sổ sách đạo cụ khép kín (**viện binh, chứng cứ cứng hoặc lá bài phản sát dùng lúc lật bàn cao trào phải có hành động chuẩn bị cụ thể được hạ đất từ giữa truyện, tuyệt đối không rơi từ trên trời xuống phút chót; trước khi trưng chứng cứ đừng để phản diện vô cớ hoảng loạn trước**);
   - ② Sự có mặt của nhân vật, góc nhìn và lời khai nhất quán (cấm giữa chừng cắt cứng sang góc nhìn phản diện, người vắng mặt không tự nhiên biết chuyện);
   - ③ Thường thức vùng miền, thời đại và ngành nghề không hớ (chuyên môn chưa rành thì viết thành đấu trí đời thường, cấm bịa bừa).
2. **Khử mùi AI cho truyện ngắn**: chỉ cắt ① giọng công văn / lên lớp dài dòng ② đuôi súp gà và lời dẫn trữ tình kiểu phim điện ảnh ③ tả cảnh chất liệu trang phục vô ích và từ không khí sến ④ câu vụn hành động thuần và kể lặp ⑤ từ hậu trường. **Cho phép đi qua** các câu tả cảm xúc trực tiếp (`sắc mặt biến đổi / lòng chùng xuống`), spoil nhẹ, đám đông vây xem, cà khịa và dấu `!`/`?` tự nhiên. `.deslop-whitelist` (mỗi dòng một câu, dòng trên ghi `# Nguồn: ...`) **chỉ ghi cách viết tác giả nêu rõ, cấm tự ý thả lỏng**.
3. **Nghiệm thu chế độ truyện ngắn** (script đặt tại `{gốc skill}/scripts/`): chạy lần lượt:
   - `node .../normalize-punctuation.js --mode=short {thư mục truyện ngắn}/ban-thao.md` (trộn kiểu Yanyan thêm `--quote-mode=yan`, còn lại thêm `--quote-mode=curly`)
   - `node .../check-ai-patterns.js --mode=short --check --fail-on=review_required {thư mục truyện ngắn}/ban-thao.md`
   - `node .../check-degeneration.js --check --fail-on=blocking {thư mục truyện ngắn}/ban-thao.md`
   - `node .../check-outline-copy.js --outline {thư mục truyện ngắn}/dan-y-phan.md {thư mục truyện ngắn}/ban-thao.md` (những câu bắt buộc hô ứng nguyên văn ghi cuối dàn ý dưới mục `Câu thoại giữ nguyên văn:`, mỗi dòng thụt lề)
   - `node .../check-delivery-contract.js --json --min-chars {MIN} --max-chars {MAX} --sections {N} {thư mục truyện ngắn}`
   Lỗi cứng (exit 1) sửa tối đa 2 vòng, vẫn không qua thì dừng báo tác giả; exit 2 hoặc chưa chạy thành công thì tuyệt đối không được tuyên bố đã đạt; trong chính văn cấm sót `<!-- Tự kiểm -->`.
4. **Bàn giao bằng lời đời thường**: chỉ báo số từ, số phần, điểm sáng và bước tiếp theo; cấm nhắc tên script và mã số.

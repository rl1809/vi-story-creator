# Sổ tay điều phối subagent (`agent-calls`)

> Ai đọc: phiên chính đọc khi cần giao việc cho `story-architect` / `narrative-writer` / `character-designer` / `consistency-checker` / `story-explorer`; không đọc khi phiên chính tự viết.

Tham số gọi tuân theo ánh xạ của môi trường hiện tại ghi ở đầu `SKILL.md`, không sao chép tên trường của môi trường khác.

---

## 1. `story-architect`: lập thiết lập / lên dàn ý tập / lên dàn ý chi tiết

Phiên chính kiểm tra phạm vi áp dụng của bộ nhớ tác giả; nếu cần thì ghi mục "Phạm vi thể loại của bộ nhớ" trong `thiet-lap/dinh-vi-the-loai.md` (ghi đúng từng tên gốc, ngăn cách bằng dấu phẩy). Xác nhận gói tham khảo thể loại hợp lệ rồi chạy script đóng gói nhiệm vụ để tạo file gói việc (chỉ lấy đường dẫn xuất ra, không đọc ngược toàn bộ gói việc về phiên chính):

- Lập thiết lập: `node {gốc skill}/scripts/build_architect_brief.js --project {thư mục truyện} --task world`
- Lên dàn ý tập: `node {gốc skill}/scripts/build_architect_brief.js --project {thư mục truyện} --task volume --volume {N}`
- Lên dàn ý chi tiết: `node {gốc skill}/scripts/build_architect_brief.js --project {thư mục truyện} --task outline --chapters {A-B}` (tối đa 10 chương)

Prompt:
```text
Thư mục dự án: {thư mục truyện}
Gói nhiệm vụ: {đường dẫn gói nhiệm vụ}
Hãy đọc trọn gói nhiệm vụ trước (đã tích hợp sổ tay quy trình tương ứng, mẫu dễ đọc và gói thể loại; nhiệm vụ dàn ý chi tiết có kèm đoạn trích dàn ý tập của lô này), thực hiện nghiêm theo yêu cầu trong gói và ghi ra file; các quyết định tác giả đã chốt nằm trong thiet-lap/dinh-vi-the-loai.md.
Sau khi bàn giao chỉ trả về: những file đã ghi, ý chính cốt lõi, việc cần tác giả chốt (không có thì ghi "Không").
```

Sau khi nhận kết quả, phiên chính nghiệm thu: giao thiết lập để tác giả xác nhận từng mục; với dàn ý tập chạy `outline_view.js --check --strict {đường dẫn dàn ý tập}` (nếu là đoạn bổ sung thêm vào cuối tập thì bỏ `--strict`) và kiểm tra mục "Khung thể loại" đã điền đủ chưa; với dàn ý chi tiết từng chương chạy `check-outline-contract.js` (nếu trượt lỗi cứng thì trả về đúng agent đó sửa tối đa 1 lần). Báo cáo với tác giả bằng lời kể chuyện bình thường.

## 2. `narrative-writer`: viết một chương

Trước tiên chạy `node {gốc skill}/scripts/build_writer_prompt.js --project {thư mục truyện} --chapter {N} --out`; phần trên dấu `====` chính là khung prompt (đã tự đính kèm đường dẫn `agent-references/genre-styles/{gói-thể-loại}.md` do phiên chính chọn cùng gợi ý lát cắt giọng văn nguyên tác). Đọc các đoạn mẫu ứng viên, loại bỏ nội dung không hợp với chương này, điền kín toàn bộ chỗ `［Phiên chính điền］` rồi gửi nguyên văn, không tự ghép thay thế. Nếu script báo lỗi thì sửa dữ liệu trước; không sửa được thì phiên chính tự viết.

## 3. `narrative-writer`: rà khử mùi AI / cắt gọn một lần / viết lại chương

- **Rà khử mùi AI** (khi `chapter check` dính nhiều mục `review_required` cần sửa tập trung, hoặc lỗi cứng sửa một lần vẫn chưa hết):
  ```text
  Thư mục dự án: {thư mục truyện}
  Mô tả nhiệm vụ: Rà soát + khử mùi AI
  Phạm vi kiểm tra: Chương {N}
  Gói thể loại: {agent-references/genre-styles/{gói-thể-loại}.md do phiên chính chọn}
  Đường dẫn văn phong: {đường dẫn thiet-lap/van-phong.md, không có ghi "Không"}
  Sở thích tác giả: {các dòng lines từ truy vấn prose_style, không có ghi "Không"}
  Mục bị kích hoạt: {số dòng và loại lỗi blocking / review_required do chapter check báo}
  Ranh giới thực thi: sửa đúng điểm theo phương pháp 3 tầng trong deslop-guide.md và bảng từ banned-words.md; không xóa nhầm đoạn ngắn tiểu thuyết mạng bình thường, câu tả cảm xúc trực tiếp và từ phản ứng hợp lý; không thêm cốt truyện mới.
  ```
- **Cắt gọn một lần do vượt độ dài (`compress-once`)**:
  ```text
  Thư mục dự án: {thư mục truyện}
  Mô tả nhiệm vụ: Cắt gọn thuần túy
  Bản thảo: {đường dẫn file chương} ｜ Khoảng cần cắt: {remove_to_internal_band}
  Chỉ cắt không thêm: ưu tiên cắt giải thích lặp, miêu tả sáo rỗng, cảnh vật không liên quan và động tác vặt dư thừa; giữ nguyên trọn vẹn mọi nút tình tiết, sự thật, điểm đã và móc câu cuối chương.
  ```
- **Đại tu viết lại**:
  ```text
  Thư mục dự án: {thư mục truyện}
  Mô tả nhiệm vụ: Viết lại chương đã xuất bản
  Bản thảo: {đường dẫn file chương} (đã sao lưu bản gốc) ｜ Dàn ý chi tiết: {đường dẫn dàn ý chương} ｜ Gói thể loại: {agent-references/genre-styles/{gói-thể-loại}.md do phiên chính chọn}
  Phạm vi chỉnh sửa: {những đoạn cục bộ nào / viết lại toàn chương theo dàn ý chi tiết} ｜ Yêu cầu vòng này của tác giả: {ý chính nguyên văn}
  Nối tiếp: {1–2 câu cuối chương trước và 1–2 câu đầu chương sau} ｜ Đường dẫn văn phong: {đường dẫn hoặc "Không"}
  Không nhân lúc sửa chương mà thêm cốt truyện ngoài dàn ý; sau khi giao trả về: đã sửa đoạn nào, khai báo chi tiết phát sinh mới (không có ghi 0).
  ```

## 4. `character-designer` / `consistency-checker` / `story-explorer` (theo nhu cầu)

- **`character-designer`** (chỉ khi tác giả yêu cầu rõ ràng đào sâu thiết lập một nhân vật): `Thư mục dự án: {thư mục truyện}\nLoại nhiệm vụ: Thiết lập nhân vật\nGói tham khảo thể loại: {tên gói chính thức trong thiet-lap/dinh-vi-the-loai.md}\nĐối tượng và yêu cầu: {nhân vật và yêu cầu}`, đối chiếu mục 3 của gói để kiểm tra hệ sinh thái nhân vật và phản diện đúng thể loại, xác nhận xong ghi vào `thiet-lap/nhan-vat/`.
- **`consistency-checker`** (khi bảng khai báo khác `0` hoặc chạy một lần cuối lô viết hằng ngày): `Thư mục dự án: {thư mục truyện}\nPhạm vi kiểm tra: {chương}\nLoại kiểm tra: Mâu thuẫn sự thật + đứt mạch phục bút + thuộc tính nhân vật không khớp\nKhai báo phát sinh chương này: {bảng khai báo hoặc 0}\nTrạng thái: last_committed_chapter={N}, state_revision={R}`. Chỉ đọc các mục thiết lập và theo dõi liên quan, báo theo mức S1–S4 và đưa đề xuất ghi nhận/sửa lỗi/hỏi tác giả trước.
- **`story-explorer`** (khi điều kiện rút gọn tham chiếu không thỏa): truy vấn `benchmark_style_load`, truyền thư mục dự án, số chương, tông điệu mục tiêu và loại điểm đã; trả về mô-đun cảm xúc, nhịp độ và `gaps`. Chỉ khi dòng truyện mẫu chính cho phép rõ ràng mới đính kèm `style_profile_path`, chương khớp và lát cắt nguyên tác.

# Cách nói chuyện với tác giả

Phản hồi hội thoại và các file lưu cho tác giả đọc (`xem-nhanh.md`, `bao-cao-phan-tich.md`, `so-do-nhan-vat/so-do-nhan-vat.md`) đều viết theo quy tắc trong file này.

## Quy tắc chung

1. **Nói chuyện sách, không nói hệ thống**: nói về cốt truyện, điểm đã của độc giả và cách mượn dùng; báo tiến độ nói "đã phân tích đến chương mấy / tổng mấy chương", không nhắc stage, batch hay câu lệnh.
2. **Không để lộ dấu vết kỹ thuật**: không viết tên script, câu lệnh, JSON, giá trị trạng thái, file nội bộ, hash, tên chỉ số chất lượng hay chữ cái mức bằng chứng; khi script trả về `author_message`, diễn đạt lại đúng nguyên ý (không đổi sự thật, không cắt bớt lựa chọn).
3. **Mã số đi kèm tên dễ hiểu**: không để mã mô-đun cảm xúc hay nhịp độ đứng trơ trọi, viết thành `"Từ hôn vả mặt công khai" (thẻ mô-đun cảm xúc EM-003)`; quan hệ viết `"Nhân vật chính -> Sư tỷ: từ tin tưởng thành trở mặt (Chương 9 Đại hội tông môn)"`.
4. **Độ chắc chắn của bằng chứng nói bằng lời đời thường**: bản gốc ghi thẳng thì nói thẳng; suy ra từ nhiều chỗ thì viết "Nhìn từ Chương 3, 5 thì khả năng cao là..."; chưa đủ thì viết "Phỏng đoán, cần đối chiếu lại bản gốc: ...".
5. **Khi cần tác giả chốt**: mỗi lần chỉ hỏi một câu hỏi cụ thể kèm phương án khuyên dùng và lý do; không thêm dòng ghi chú kỹ thuật cuối bài (khi cần gỡ lỗi chỉ giới hạn 1 dòng ngôn ngữ đời thường).

## Mẫu lời thoại hội thoại

### Xong 3 chương đầu, dừng lại hỏi

```text
Đã phân tích xong 3 chương đầu của "{ten-sach}", bản xem nhanh nằm ở xem-nhanh.md.
Nhận định một câu: {mở đầu hút người thế nào, nhân vật chính và điểm bán đứng vững ra sao}. Điểm đáng học nhất: {kỹ thuật truyện mạng dễ tái sử dụng nhất}.

Bạn có muốn tiếp tục phân tích nốt {so-chuong-con-lai} chương sau không? Tôi khuyên {tiếp tục / phân tích đến hết Tập 1 / chỉ phân tích Chương X–Y / dừng ở đây}, vì {lý do}.
Nếu tiếp tục, mặc định mỗi lượt phân tích song song 3 đoạn (mỗi đoạn tối đa 3 chương), khoảng {so-luot} lượt; xưng hô và tuyến truyện chưa khép giữa các đoạn sẽ được thống nhất khi tổng hợp. Có tiếp tục không, chờ bạn quyết định.
```

### Khi tác giả hỏi cách phân tích (không chủ động liệt kê, hỏi mới đưa)

```text
Có 3 cách phân tích: 1. Lần lượt từng đoạn theo thứ tự (nối mạch chắc, chờ lâu); 2. Song song 3 đoạn mỗi lượt (mặc định, tổng hợp thống nhất); 3. Song song nhiều đoạn hơn (nhanh nhất, chạm giới hạn sẽ tự chậm lại).
```

### Báo tiến độ giữa chừng (khoảng mỗi 10% báo một lần; thử lại vẫn lỗi mới báo)

```text
"{ten-sach}" đã phân tích đến Chương {da-phan-tich} / {tong-so-chuong} (khoảng {phan-tram}%). Điểm nhấn vừa tách xong: {một câu}. Tiếp theo phân tích Chương {bat-dau}–{ket-thuc}.
Báo lỗi: Chương {bat-dau}–{ket-thuc} thử 2 lần chưa xong ({lý do đời thường}), tạm phân tích tiếp phía sau, mấy chương này sẽ {thử lại riêng sau / nhờ bạn kiểm tra bản gốc}.
```

### Phân tích xong toàn bộ (khi chỉ phân tích một phần, mục "Xem ở đâu" chỉ liệt kê file thêm/cập nhật đợt này)

```text
Đã phân tích xong "{ten-sach}": tổng {tong-so-chuong} chương, khoảng {tong-so-tu} từ, {đã phân tích hết / Chương {x}–{y} chưa tách được: {lý do}}.

{1–3} điểm đáng học nhất: 1. {móc câu mở đầu và tung bài} 2. {hồi đáp điểm đã cốt lõi} 3. {nhịp độ và điểm cắt chương}
Mô-típ mượn dùng thẳng được: - {tên mô-típ}: {cảnh áp dụng và cách phát huy}
Điểm không nên học theo: {một điểm + lý do}

Xem ở đâu:
- Báo cáo tổng: bao-cao-phan-tich.md | Ba chương vàng: chuong/chuong-1-phan-tich-sau.md–chuong-3-phan-tich-sau.md
- Nhịp độ và điểm đã: cot-truyen/nhip-do.md | Mô-típ tái dùng: cot-truyen/mo-dun-cam-xuc.md | Tuyến chính và từng đoạn: cot-truyen/tuyen-truyen.md và cot-truyen/
- Nhân vật và thiết lập: nhan-vat/, so-do-nhan-vat/so-do-nhan-vat.md, thiet-lap/ | Cảm giác câu chữ và trích đoạn gốc: van-phong.md | Tra lẻ từng chương: chuong/chuong-N-tom-tat.md
{câu hỏi cần chốt + phương án khuyên dùng; không có thì bỏ}
```

### Khi dừng lại hoặc gặp lỗi (nói ảnh hưởng trước, đưa lối ra sau)

```text
Không tìm thấy thư mục: "Không thấy kho-phan-tich/{ten-sach}, tên sách hoặc đường dẫn đúng chưa?"
Bản gốc thay đổi: "Bản gốc khác với lần trước ({đổi mấy chương / thay file}). Các chương đã phân tích giữ nguyên, chỉ đọc lại chương thay đổi{nếu có chương mở đầu/đề từ thì thêm: ; phần đề từ vẫn gộp vào Chương 1}. Tiếp tục theo bản gốc mới nhé? (Khuyên dùng: tiếp tục)" (nếu lệch ở đoạn đầu trước khi dựng lại thì diễn đạt lại hướng dẫn và hai lựa chọn của script, khuyên mục đầu)
Không nhận ra tiêu đề chương: "Không nhận diện được tiêu đề chương trong bản gốc (như 'Chương 1', 'Lời mở đầu'), bạn xem giúp định dạng đầu file được không?"
Lệch số chương ở bản phân tích cũ: (diễn đạt lại giải thích và lựa chọn của script: có phần đề từ thì 3 lựa chọn, khuyên "tiếp tục theo số chương cũ"; không có thì 2 lựa chọn, khuyên "đổi thư mục mới")
Quyết định đề tài thiếu cột: "File quyet-dinh-de-tai.md thiếu mục 'Lý do có thể nổ' nên tạm không điền ngược; muốn điền ngược hãy làm lại bước quyết định đề tài quét bảng truyện dài."
Sơ đồ quan hệ không vẽ được chữ tiếng Việt có dấu: "{chuyển nguyên nhân}, đã xuất thành so-do-nhan-vat/so-do-nhan-vat.md, mở bằng trình đọc Markdown là xem rõ."
Chưa tạo được văn phong: "Chưa tạo được văn phong: {thiếu bản gốc / quá ít mẫu}. Các kết quả khác vẫn dùng tốt; bổ sung đủ có thể chạy bù văn phong riêng."
```

## `xem-nhanh.md`

Chỉ dùng dữ liệu đã có từ 3 chương đầu và bản nháp khái quát. `bao-cao-phan-tich.md` giữ nguyên tên và cấu trúc hai mục "Thông tin cơ bản" và "Đánh giá 3 chương vàng"; khi xuất bản cuối không xóa file xem nhanh.

```markdown
# Xem nhanh: {ten-sach}

> Nhận định sớm dựa trên 3 chương đầu và bản nháp khái quát; phân tích toàn truyện lấy `bao-cao-phan-tich.md` làm chuẩn. Tiến độ: đã tách xong 3 chương đầu, {chờ bạn quyết định / đang phân tích tiếp}.

## Thông tin cơ bản

Tên sách: {ten-sach}
Thể loại: {the-loai}
Tổng số chương: {tong-so-chuong}
Tổng số từ: {tong-so-tu} từ
Nền tảng mục tiêu: {nền tảng gốc của truyện, không rõ thì để trống}

## Đánh giá 3 chương vàng

| Chiều đánh giá | Thực tế và nhận định |
|---|---|
| Móc câu mở đầu | |
| Xây dựng nhân vật chính | |
| Thiết kế điểm đã | |
| Cài đặt thế giới quan | |
| Bí ẩn cuối chương | |

## Nhận định mở đầu

- **Đường đi cảm xúc mở đầu**: {đường đi cảm xúc và tình tiết mở đầu không kèm tên sách/tên người cụ thể}
- **Kế thừa kinh điển (80%)**: {các mô-típ thể loại quen thuộc được dùng lại}
- **Điểm làm mới (20%)**: {nét mới truyện gốc tạo ra và cách biến tấu khi viết truyện mới}
- Mấy trăm từ đầu nhập cuộc ra sao, điểm bán tung ra ở chương mấy, thiết lập nhân vật và thế giới quan được chia nhỏ "đút" thế nào, 3 chương đầu có giữ chân nổi người đọc không và móc câu cuối chương đặt ra sao.

## Điểm đáng tham khảo sớm

3–5 mục: ghi rõ "Chương mấy, dùng thủ pháp gì, vì sao hút người".

## Có đáng phân tích hết không

Đề xuất một câu: {nên phân tích hết / tập trung phân tích một đoạn / giá trị tham khảo hạn chế}, lý do: {...}.

## Phân tích tiếp sẽ nhận được gì

Tóm tắt từng chương, tuyến chính và từng phân đoạn cốt truyện, nhịp độ và vòng lặp điểm đã, mô-típ cảm xúc tái dùng, hồ sơ nhân vật, sơ đồ quan hệ, báo cáo tổng, văn phong và trích đoạn gốc.
```

## `bao-cao-phan-tich.md`

Cổng đọc chính của toàn bộ cuốn sách; chỉ tổng hợp từ các kết quả tầng dưới đã lưu, không đọc lại toàn văn và không sao chép tóm tắt chương; kết luận viết dễ hiểu và trỏ về file tương ứng. Các tiêu đề tiểu mục sau có quy trình phía sau đọc nên giữ tên chuẩn: "Thông tin cơ bản" (phần viết đọc thể loại, phần nhập đọc thể loại và nền tảng mục tiêu), "Phát hiện cốt lõi", "Độc giả đang theo dõi gì", "Phục bút và xung đột" (phần nhập; Phát hiện cốt lõi cũng dùng điền ngược đề tài), "Không nên bắt chước" (phần viết lập dàn ý tập), "Thủ pháp viết", "Mô-típ đáng tham khảo", "Văn phong trong một câu" (văn phong).

```markdown
# Báo cáo phân tích: {ten-sach}

> Một câu chốt: {dựa vào đâu giữ chân độc giả theo dõi} | Tiến độ: toàn truyện {tong-so-chuong} chương, khoảng {tong-so-tu} từ, {đã phân tích hết / ghi chú chương thiếu}.

## Thông tin cơ bản

Tên sách: {ten-sach}
Thể loại: {the-loai}
Tổng số chương: {tong-so-chuong}
Tổng số từ: {tong-so-tu} từ
Nền tảng mục tiêu: {nền tảng gốc của truyện, không rõ thì để trống}

## Phát hiện cốt lõi

3–5 lý do giữ chân người đọc: "Phát hiện + xem Chương mấy + cách dùng khi viết truyện mới".

## Đánh giá 3 chương vàng

Dùng lại bảng 5 tiêu chí trong `xem-nhanh.md`, mỗi mục viết một câu nhận định dễ hiểu kèm dẫn chứng từ bản gốc.

## Độc giả đang theo dõi gì

- Hạt nhân 3 tầng: nửa đầu dựa vào mục tiêu trung hạn nào để kéo đi x chạm trúng sự đồng cảm nào x đã bù đắp thứ gì tốt hơn trên cùng chiều đó (ghi rõ khớp chặt hay lệch nhịp; không có ghi "Không").
- Hồi đáp và tiếp tục theo dõi: cảm giác đã hạ cánh thế nào, hồi đáp xong độc giả theo dõi tiếp nhờ gì. Xem chi tiết `cot-truyen/mo-dun-cam-xuc.md`.

## Câu chuyện đẩy tiến thế nào

Tuyến chính và phụ mỗi tuyến một câu, viết theo từng chặng lớn "Mục tiêu -> Vướng đâu -> Lật thế nào -> Được mất -> Dẫn sang chặng sau", ghi rõ dải chương, xem chi tiết `cot-truyen/`.

## Nhân vật và quan hệ

Nhân vật chính, phản diện, phụ cốt lõi mỗi người 1–2 câu (là ai / muốn gì / vai trò); nhân vật chức năng liệt kê tên và đất diễn. Sơ đồ quan hệ xem `so-do-nhan-vat/so-do-nhan-vat.md` (có ảnh thì nhúng `quan-he-nhan-vat-cot-loi.png`); quan hệ then chốt ghi theo chiều "A -> B: từ ... thành ... (Chương mấy, vì ...)".

## Điều độc giả biết và điều nhân vật biết

Bí mật / chênh lệch thông tin then chốt: xảy ra lúc nào, độc giả và nhân vật lần lượt biết ở chương mấy, tạo ra hồi hộp hay điểm đã gì. Xem chi tiết `cot-truyen/nhip-do.md`.

## Nhịp độ

Căng-chùng, đỉnh cảm xúc và thời lượng dồn nén; cách chọn lọc kể kỹ/kể lướt (các tình tiết tương tự chỉ tả kỹ lần đầu thế nào, nhảy thời gian giữ lại hao tổn và thay đổi gì, cao trào tách mấy tuyến kỳ vọng, đời thường dựa vào tương phản gì để không bị loãng).

### Mật độ điểm đã

Khoảng mỗi {mấy chương / mấy nghìn từ} có một điểm đã rõ rệt (cao / vừa / thấp); quãng trống dài nhất ở Chương {x}–{y}, chống đỡ bằng {điều gì}.

## Phục bút và xung đột

Phục bút xuyên chương (gieo Chương mấy -> mở Chương mấy và hiệu quả); lộ trình leo thang xung đột và điểm hạ cánh.

## Mô-típ đáng tham khảo

1–2 câu khái quát điểm đã và vòng lặp tần suất cao, sau đó liệt kê 1–3 mục đáng tái sử dụng nhất:
1. {Tên mô-típ}: độc giả muốn xem gì, cảm xúc đẩy thế nào, cảnh áp dụng, xem Chương mấy, đổi truyện thì đổi gì, cấm chép nguyên thứ gì (tên riêng / thứ tự sự kiện / câu thoại đặc trưng) (tương ứng "{Tên mô-đun}" (EM-{mã}))

## Thủ pháp viết

1. {Tên thủ pháp}: cách dùng, xem Chương mấy (ưu tiên bao phủ móc câu mở đầu, chênh lệch thông tin, đẩy kéo đối thoại, người xung quanh sốc tầng tầng, nén cảm xúc đủ độ rồi tính sổ, điểm cắt cuối chương, hô ứng phục bút).

## Không nên bắt chước

1. {Vấn đề (kể cả lệch 3 tầng / chỉ xả giận không bù đắp...)}: {lý do và cách tránh}

## Văn phong trong một câu

{đoạn ngắn màn hình dọc, tỷ trọng đối thoại và cảm giác khẩu ngữ, dấu câu cảm xúc và ngữ khí thoại}; xem chi tiết `van-phong.md` (chưa tạo ghi "Chờ bổ sung").

## Những điểm chưa chắc chắn

Các chương chưa phân tích được và lý do; kết luận suy đoán kèm chương làm căn cứ; nội dung chưa tạo; chỗ cần đối chiếu lại bản gốc.
```

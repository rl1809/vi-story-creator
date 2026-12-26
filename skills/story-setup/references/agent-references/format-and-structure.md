# Định dạng bản thảo và cấu trúc phần cho truyện ngắn

> Tệp này quy định định dạng bàn giao bản thảo mặc định cho **truyện ngắn** (tệp đơn `ban-thao.md`); yêu cầu rõ ràng của người dùng hoặc nền tảng mục tiêu được ưu tiên. Định dạng bản thảo truyện dài xem tài liệu tham chiếu viết truyện dài, không áp tệp này.

---

## Ký hiệu phân phần

Chọn theo nền tảng mục tiêu, khi chưa chỉ định thì dùng định dạng mặc định của truyện ngắn:

| Định dạng | Nền tảng phù hợp | Ví dụ |
|------|----------|------|
| `###1.` | Mặc định truyện ngắn, tương thích nền tảng đọc nhanh trên di động | `###1.` `###2.` `###3.` |
| `###Chương N` | Truyện ngắn nhiều chương / mini-series | `###Chương 1` `###Chương 2` |
| `1.` (số thuần) | Phong cách bài tự sự/trả phí ngôi thứ nhất | `1.` `2.` `3.` (không có tiền tố `###`) |

**Quy tắc**: toàn bài thống nhất một định dạng, không trộn lẫn.

---

## Định dạng đoạn văn

- **Đoạn ngắn màn hình dọc**: truyện ngắn hướng tới đọc nhanh trên màn hình dọc điện thoại; câu chỉ dẫn hành động và lời thoại xuống dòng tách nhau, câu đanh thép và câu giáng mạnh cảm xúc đứng riêng một dòng, trần thuật thông thường mỗi đoạn 1–3 câu là ngắt hơi (hành động nhân quả liên tục thì gộp đoạn tự nhiên, **không gộp cứng thành bức tường chữ dày đặc, cũng không chặt vụn thành các câu hành động trơ trụi rút cạn nội tâm**). Giữa các đoạn kề nhau **mặc định chỉ dùng một ký tự xuống dòng `\n`**, không thụt đầu dòng (cấm khoảng trắng đầu đoạn).
- **Nhịp chủ ngữ và xưng hô**: mặc định ngôi thứ nhất "tôi" có mặt trực tiếp kể chuyện (thiết lập định khác thì làm theo thiết lập); ở đầu đoạn, chuyển cảnh, nhiều người cùng có mặt hoặc dễ nhầm thì gọi rõ tên/vai để dựng góc nhìn, trong cùng một chuỗi hành động thì pha trộn tự nhiên đại từ và lược bỏ chủ ngữ, đến bước ngoặt then chốt hoặc điểm nổ cảm xúc lại gọi rõ tên.

---

## Định dạng hội thoại

| Định dạng | Nền tảng phù hợp |
|------|----------|
| `"Nội dung nói"` | Mặc định truyện ngắn Việt Nam, hầu hết các nền tảng đọc truyện mạng (ưu tiên) |
| `「Nội dung nói」` | Một số phong cách cổ ngôn, Nhật Bản hoặc khi người dùng chỉ định |

- Hội thoại **đứng riêng một dòng**, không nhúng vào trong đoạn trần thuật; mặc định dùng dấu ngoặc kép chuẩn tiếng Việt `"..."` (trích dẫn lồng bên trong dùng `'...'`), chỉ dùng `「」` khi phong cách bài hoặc dự án chỉ định (khi `quote-mode keep` thì không được đổi bỏ).
- Thay thế các nhãn thoại công thức tần suất cao ("anh ta nói", "cô ta đáp", "hắn cười nói") bằng ngữ cảnh hoặc hành động có hệ quả, nhưng không cố nhét tiểu tác như nâng ly trà, nhướn mày chỉ để tránh nhãn thoại; chữ "nói" bình thường dùng tần suất thấp vẫn giữ được, khi hai người đối thoại liên tiếp và rõ người nói thì có thể bỏ nhãn.

```
✅ Đúng (đứng riêng một dòng, từ "nói" thông thường dùng ít vẫn giữ được):
Cô đặt chiếc cốc xuống.
"Anh đi đi." Cô nói.
Anh không nhúc nhích.
"Tôi bảo, anh đi đi."

❌ Sai (hội thoại nhúng trong đoạn trần thuật):
Cô đặt chiếc cốc xuống, nói: "Anh đi đi." Anh không nhúc nhích, cô lại nói: "Tôi bảo, anh đi đi."
```

---

## Phổ dấu câu theo giọng điệu

Dấu câu phục vụ giọng điệu, phong cách nói của nhân vật và nhịp cảm xúc:

| Giọng điệu / Chức năng | Chiến lược dấu câu | Ranh giới phòng vệ |
|---|---|---|
| Áp bức / Bình tĩnh / Kiềm chế | Dấu chấm, phẩy, hai chấm; hành động và phán đoán nối bằng dấu phẩy thành một câu, dấu hai chấm hạ phán đoán | Không cố nhét dấu chấm than; kiềm chế không phải câu nào cũng trải bằng dấu chấm |
| Chất vấn / Thăm dò / Hỏi ngược | Dấu hỏi + mảnh truy vấn ngắn, phối hợp nhịp ngừng hành động | Tránh câu nào cũng kết thúc bằng `?` |
| Kinh ngạc / Bùng nổ / Vả mặt | Điểm nổ thật sự có thể dùng 1 dấu chấm than, kiềm chế cấm xả liên tiếp | Cấm `!!!`, cả đoạn gào thét bằng dấu chấm than |
| Do dự / Để trắng / Bảng hệ thống | Lời thoại ấp úng, thông báo bảng và khoảng lặng thỉnh thoảng dùng `...`; ngắt tay đổi giọng bình thường dùng dấu phẩy | Lời người dẫn cấm xả dấu ba chấm liên tiếp |
| Bị cắt ngang / Kéo dài âm / Nhịp chuyển | Trong ngoặc kép hội thoại chốt bằng `—` hoặc `...`; phần người dẫn truyện ngắn hạn chế dùng `—`, chỉ dùng tiết chế ở bước ngoặt then chốt hoặc thông báo hệ thống | Tránh lạm dụng `—` ở lời người dẫn, sửa các dấu gạch ngang biến dạng |
| Hé lộ thông tin / Điểm rơi phán đoán | Dấu hai chấm, chấm phẩy hoặc tách một câu thành đoạn tạo điểm rơi | Giữ thân thiện đọc di động, không viết chuỗi dấu chấm phẩy kiểu luận văn |

- Nhân vật mạnh thường chốt bằng câu ngắn, nhân vật thăm dò nhiều dấu hỏi và nửa câu, nhân vật sụp đổ mới dùng ít dấu chấm than/ba chấm; lời kể truyện ngắn bình thường dùng dấu chấm, ít xả chấm than, chỉ khi đối thoại giao phong và điểm nổ cảm xúc mới dùng tự nhiên `!`/`?`; dấu ba chấm (`...`) không xả liên tiếp ở lời người dẫn, giữ dấu gạch ngang chuẩn `—` trong đối thoại và cực ít nhịp đảo ngược. Khi tinh chỉnh trọng tâm rà soát **toàn bài đồng loạt dấu chấm** và **nhồi nhét dấu câu ngẫu nhiên**.

---

## Cấu trúc phần

- Dùng ký hiệu phân phần thống nhất (`###1.` / `1.` / `###Chương N`) để chia phần; lời dẫn 120–250 từ không ghi hai chữ "Lời dẫn", một hai đoạn đầu đi thẳng vào xung đột — có thể đặt trước phần `1.` hoặc nhúng ngay đầu phần mở đầu (theo sau bằng `...`/`1.` chuyển vào chính văn).
- **Dung lượng và điểm khóa**: đoạn miễn phí (phần 1–3) mỗi phần tập trung 1 phân cảnh cốt lõi, kiểm soát dung lượng để không phình vượt tuyến thu phí; khoảng 32%–44% toàn bài đặt điểm khóa thu phí mạnh ở cuối phần; nửa sau đẩy tiến theo nhịp của thể loại tương ứng (xem sổ tay viết truyện ngắn hoặc bảng kiểm định chất lượng), kết cục khéo dùng đạo cụ/câu thoại đầu cuối đối ứng để khép lại. Độ dài từng phần phục vụ nhịp điệu, không đặt số từ tối thiểu cứng.
- **Nối kết liên phần**: cuối các phần không phải phần kết dừng ở hành động chưa xong, lá bài tẩy sắp lật, điều kiện lời đe dọa hoặc bất thường đột ngột; câu đầu phần kế tiếp nối thẳng kết quả phần trước, không viết phong cảnh đệm.

### Cấu trúc bên trong một phần

1. **Đẩy tiến rõ ràng và bốn nhịp cảnh nặng**: mỗi phần chứa hành động xung đột rõ ràng, điểm đâm chọc trong đối thoại hoặc lật thế cục (làm đổi rủi ro, thông tin, quan hệ hoặc con bài; không độn sự kiện cho đủ số), cấm đầu phần thuần hồi ức hoặc xoay vòng lặp đi lặp lại; khi gặp các cảnh nặng cốt lõi như mở cục, khóa thu phí, cao trào vả mặt hay thanh toán thì triển khai theo "manh mối/bất thường → phán đoán sai hoặc phản ứng sơ bộ → tăng áp/cản trở → lật bài và phản ứng thứ cấp", đừng hai câu lao thẳng tới kết quả (các phần chuyển tiếp bình thường hoặc nhẹ nhàng được miễn, lướt gọn cho qua).
2. **Dẫn dắt bằng hội thoại và cảm xúc trực diện**: cảnh xung đột mạnh chủ yếu dùng hội thoại đẩy cốt truyện (truyện tấu hài/trinh thám ngôi thứ nhất có thể thêm độc thoại nội tâm), giao phong cốt lõi đưa thẳng vào ngoặc kép (cấm tóm tắt gián tiếp kiểu "hắn bảo..."), xen lời châm biếm khẩu ngữ hoặc tính toán trong đầu ở ngôi thứ nhất; cảnh chuyển tiếp lướt qua bằng một câu.
3. **Trình bày đoạn ngắn màn hình dọc**: hành động và lời thoại xuống dòng riêng, câu đanh thép đứng riêng một dòng, trần thuật thông thường 2–3 câu ngắt hơi, tránh cả mảng tường chữ.

---

## Ranh giới định dạng cứng

Các quy tắc sau thực hiện theo độ ưu tiên ở đầu tệp (sở thích dấu câu có thể bị ghi đè bởi quy ước văn phong rõ ràng trong `thiet-lap.md` của truyện):

1. **Ngắt dòng đơn giữa đoạn và không thụt đầu dòng**: giữa các đoạn văn liền kề trong bản thảo mặc định chỉ dùng một ký tự xuống dòng `\n` (không để dòng trống thừa `\n\n`, trừ chỗ sát ký hiệu phân phần hoặc chủ ý ngắt khoảng trắng chuyển cảnh); không dùng khoảng trắng thụt đầu dòng.
2. **Cấm cú pháp Markdown trong chính văn**: ngoài ký hiệu phân phần thống nhất (như `###1.`), các đoạn chính văn không dùng `**`, `*`, `#`, `---` và các cú pháp Markdown khác.
3. **Cấm lẫn từ kỹ thuật viết vào chính văn**: số phần chỉ được xuất hiện ở ký hiệu phân phần hoặc dàn ý. Trong lời dẫn, hội thoại, miêu tả tâm lý chính văn không được xuất hiện các từ kỹ thuật viết như `chương [số]|chương trước|chương này|đoạn trước|đoạn sau|phục bút|dàn ý chi tiết|độc giả`; hãy đổi sang sự kiện cụ thể hoặc thời gian tương đối mà nhân vật cảm nhận được trong câu chuyện (xưng hô đời thường như "ông chủ/bà chủ", ngữ cảnh xuyên sách/hệ thống bàn về "nhân vật chính/phản diện" hoặc nhân vật thực sự bàn về thân phận tác giả/độc giả thì xét theo ngữ cảnh cho qua).

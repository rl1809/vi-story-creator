# Viết chính văn, điều phối viết hằng ngày và nhịp đọc dọc (`flow-drafting`)

> Ai đọc: phiên chính đọc trọn khi viết chương/viết tiếp hằng ngày (dùng `slice_long_genre_pack.js --stage write` lấy mục 4–5 của gói thể loại); `narrative-writer` đọc mục "Bút pháp chính văn & nhịp đọc dọc trên điện thoại" cùng mục 4–5 của gói thể loại (nếu gói nhiệm vụ đã nạp sẵn thì không đọc lại).

---

## Điều phối phiên chính và viết hằng ngày

### Thiếu file thì sửa trước (sửa xong mới viết, lượt này không cố viết)

- `tracking_commit.js check` báo lỗi (exit 2) thì sửa trước; nếu chỉ có `drift_warnings` thì hỏi tác giả trước muốn hút phần sửa tay về lại hay dựng lại theo JSON.
- Đã có chính văn nhưng thiếu `_tracking-state.json`: chạy `$story-import` trước; trước Chương 1 truyện mới hãy đọc `tracking-protocol.md` để khởi tạo Chương 0.
- Thiếu dàn ý chi tiết chương: khi viết chương chỉ định thì lập bổ sung theo `flow-outline.md` và chạy `check-outline-contract.js`; khi đang trong lô viết hằng ngày thì dừng ngay trước chương đó để hỏi tác giả. Nếu thiếu "Cảm xúc mục tiêu" hoặc "Mục tiêu chính / Lựa chọn then chốt" thì bổ sung theo dàn ý tập rồi mới viết; với truyện dở dang nhập vào, trước khi viết tiếp Chương N+1 hãy thêm một đoạn cốt truyện bao phủ chương đó vào cuối dàn ý tập.
- File tạm chỉ để ở `{thư mục truyện}/.story/work/chuong-{NNN}/`, không ghi vào `/tmp` hoặc gốc thư mục truyện.

### Kiểm soát lô viết hằng ngày (tuần tự từng chương, tối đa 3 chương/lượt)

- Phiên chính viết **tuần tự từng chương** (cấm chạy song song nhiều chương). Chạy `tracking_commit.js check` trước để lấy số chương tiếp theo; mỗi lô 2–3 chương, viết đủ là dừng và đối chiếu xuyên chương (lọc lặp, kỳ vọng điểm sáng, tính nhất quán của phục bút và mục chờ chốt), không tự động chạy lô mới.
- Thiếu thông tin cũ thì tra đúng điểm từ gần tới xa: `grep` trong `theo-doi/phuc-but.md` hoặc `theo-doi/trang-thai-nhan-vat/{tên}.md` → 5 mục gần nhất trong `theo-doi/nhat-ky-chuong/` → đọc lại tối đa 1 chương chính văn.

### Quy trình thực thi một chương

1. **Lấy dàn ý và ngữ cảnh**: đọc `dan-y/dan-y-chuong-{N}.md` + chạy `outline_view.js --chapter {N} {đường dẫn dàn ý tập}` (cùng đoạn thì tái sử dụng, không đọc trọn dàn ý tập) + `tracking_commit.js check` + đọc đủ 7 mục trong `theo-doi/ngu-canh.md` cùng các thiết lập được điểm tên trong dàn ý chi tiết.
2. **Đóng gói prompt và tư liệu chương trước**: chạy `build_writer_prompt.js --project {thư mục truyện} --chapter {N} --out` (lưu prompt thuần, báo cáo ra stdout; exit 2 thì sửa xong chạy lại; nếu tự viết có truyện mẫu tham chiếu thì chạy `recall_long_benchmark.js --project {thư mục truyện} --stage draft --chapter {N}`). Chính văn chỉ ăn giọng văn và tính liên tục (câu hay và tổng kết để lại cho `--stage revise`), có kèm tình hình gần đây, phục bút, đoạn mẫu và điểm tránh hố; **trước khi đặt bút bắt buộc đọc 1–2 đoạn mẫu nguyên tác** để căn lại giọng văn.
3. **Viết chính văn**: viết trọn một chương trong một lần, xong nội dung đã duyệt là dừng. Nếu đã triển khai `narrative-writer` thì điều phối theo sổ tay `agent-calls.md`; nếu phiên chính tự viết thì đồng thời lập bảng khai báo chi tiết phát sinh (không có ghi `0`).
4. **Kiểm tra sau khi viết**: chạy `storyctl.js chapter check --project {thư mục truyện} --chapter {N} --fix-punctuation --plain` (tích hợp `check-ai-patterns.js` và `check-degeneration.js`).
   - Các lỗi chặn cứng (thoái hóa/lặp câu/cắt cụt/từ kỹ thuật hậu trường) và xung đột S1/S2 bắt buộc xóa sạch về 0; các mục `review_required` thì rà từng chỗ trên bản thảo gốc: thật sự mang hơi AI thì sửa, thật sự là điểm hút/yêu cầu cốt truyện của tiểu thuyết mạng thì khi commit kèm `--ack <rule-id>:<lý-do>`. Nếu tác giả yêu cầu rõ ràng bỏ qua kiểm tra chương này, có thể thêm `<!-- bo-mui-ai:bo-qua -->` ngay dưới dòng tiêu đề.
   - **Độ dài ngoài biên**: thiếu từ thì không cố bôi chữ, đưa các lựa chọn độ dài bên dưới cho tác giả quyết định; vượt từ thì cắt gọn thuần túy một lần (chỉ cắt lời thừa, không thêm tình tiết), nếu vẫn vượt thì mời tác giả chọn (chưa tới một nửa mục tiêu cần tác giả khẳng định giữ mới thêm `--force`).
5. **Nhất quán và commit**: khi bảng khai báo khác `0`, gọi `consistency-checker` theo `agent-calls.md` (hoặc phiên chính tự rà), phân luồng ghi nhận / sửa lỗi / hỏi tác giả trước theo mục "Ba cấp xử lý chi tiết phát sinh" trong `SKILL.md` (các mục chưa có trong dàn ý chi tiết ở dòng "Mục chưa viết được ở chương này" thì ghi thêm vào mục "Bổ sung khi viết dàn ý" trong `.story/ghi-chu-dan-y/`; mục "Hỏi tác giả trước" thì tạm hoãn commit để hỏi tác giả). Sau khi xác nhận không còn vướng mắc chặn, chạy `tracking_commit.js draft --project {thư mục truyện} --chapter {N}` rồi điền `delta` và snapshot nhân vật có thay đổi, tiếp theo chạy `storyctl.js chapter commit --project {thư mục truyện} --chapter {N} --input {thư mục làm việc}/tracking.json` (gặp lỗi thì đọc `tracking-protocol.md`); trả về `tracking_committed: true` là hoàn tất.

### Báo cáo với tác giả (lời đời thường, không kèm khung code)

<!-- author-report -->
```md
Chương {N} «{Tên chương}» viết xong rồi, khoảng {số từ} từ.
Chương này: {2–3 câu kể rõ chuyện gì xảy ra, điểm đã nằm ở đâu, dừng ở móc câu nào}.
{Nếu có nhân vật/thiết lập mới đáng lưu ý hoặc thói quen tác giả chưa nạp hết thì nhắc gọn một câu nguyên văn; không có thì bỏ}
Đã tự rà thiết lập và các chương trước, {không thấy mâu thuẫn / đã sửa một chỗ lệch trước sau}.
Chương tiếp theo: Chương {N+1} «{Tên chương}», bạn muốn viết tiếp luôn không?
```

- **Cuối lô viết hằng ngày**: gộp báo cáo mỗi chương một câu + điểm lệch/mục chờ chốt + tiến độ lô kế tiếp.
- **Độ dài ngoài biên** (vẫn vượt sau 1 lần cắt gọn hoặc bị thiếu từ): nêu rõ mục tiêu, thực tế, chênh lệch và nguyên nhân, đưa 3 lựa chọn: `1. Nhận đúng độ dài hiện tại (khuyên dùng; nếu chưa tới một nửa mục tiêu thì không gắn khuyên dùng) / 2. Sửa dàn ý chi tiết hoặc mục tiêu rồi viết lại / 3. Bỏ chương này`.
- **Gặp mục "Hỏi tác giả trước"**: kể rõ bằng chuyện truyện xem nó kéo theo hệ lụy gì, đưa `1. Giữ/thêm vào và sửa dàn ý đồng bộ / 2. Bỏ đi/không thêm, viết đúng dàn ý gốc` + gợi ý; chương này tạm hoãn commit.

---

## Bút pháp chính văn & nhịp đọc dọc trên điện thoại

Thứ tự ưu tiên khi mâu thuẫn cách viết: **Yêu cầu lượt này của tác giả ＞ `thiet-lap/van-phong.md` của truyện ＞ Bộ nhớ tác giả ＞ Đoạn mẫu nguyên tác của truyện mẫu chính ＞ Gói thể loại của truyện ＞ Mặc định mục này**. Văn phong không được đổi sự thật trong dàn ý chi tiết hay khoảng độ dài.

### 1. Góc nhìn và tốc độ mở đầu (bám nhịp truyện dài đăng kỳ)

- **Ngôi thứ ba bám góc nhìn nhân vật chính** (truyện chỉ định hoặc dân gian linh dị có thể dùng Ngôi thứ nhất): **trong cùng một cảnh không nhảy lung tung vào nội tâm nhiều người**; toan tính, cà khịa, cân nhắc thiệt hơn tuôn thẳng theo giọng nhân vật, không đứng ngoài lên lớp; các phản ứng nhìn thấy được trong cảnh thì cứ tả; **có thể qua dòng độc lập `……` hoặc `***` để chuyển cảnh sang góc nhìn đối thủ / người có quyền / người yêu**, phơi bày mưu tính phía địch hoặc màn tự suy diễn kinh ngạc (trừ thể loại khóa chặt đơn góc nhìn và Ngôi thứ nhất).
- **Quy luật sắt ba chương vàng** (chỉ nới lỏng cho hướng chậm nhiệt kiểu Qidian/Jinjiang):
  - Đoạn đầu dùng 1–2 câu ngắn gọn ném thẳng thế bí, nhục nhã, kỳ quan/thông báo hoặc dị biến của bàn tay vàng; **1–2 đoạn mở đầu cấm thuần tả cảnh, lý lịch thân thế và lời tựa/tường thiết lập làm loãng mạch**;
  - Sớm xuất hiện câu thoại đầu tiên rơi thẳng vào cảnh cốt lõi (không chép lại tóm tắt truyện) để va chạm ngay (độc thoại/kỳ quan có thể chậm hơn chút); bối cảnh hé lộ dần theo xung đột; người qua đường gọi theo chức danh, không đặt đầy đủ họ tên;
  - Chọn đúng 1 khuôn mở đầu trong `flow-outline.md` và đi trọn mạch (vả mặt lật kèo / 3 chương nén lực + bệ đỡ tăng cấp / nỗi đau thật + tăng chỉ số nhỏ đều đặn + bạn thân đối chiếu / ý niệm mạnh + góc nhìn kép tự suy diễn hoặc bình luận bay), sớm lộ điểm bán/lá bài tẩy và cho phản hồi thấy rõ ngay;
  - Cuối cả 3 chương đầu đều bắt buộc gài móc căng, đọc xong Chương 1 phải biết ngay lúc này nhân vật chính định làm gì.

### 2. Dàn trang màn hình dọc trên điện thoại và nhịp độ

- **Đoạn ngắn màn hình dọc + hơi thở người thật đời thường**: **đa số thể loại dùng đoạn 1–2 câu, trung bình 25–33 từ/đoạn; tách riêng hành động, lời thoại và phản ứng thành đoạn riêng, tránh dãy đoạn dài ≥50 từ nối tiếp nhau (nếu truyện đăng ký "Nhịp đoạn: thư thả" thì trung bình có thể lên ~40 từ, đừng vọt quá 65+)**; ít dùng dấu chấm phẩy sách vở và câu kết đạo mạo, giữ nhiều khẩu ngữ sống động cùng phản ứng lợi hại ngay tại trận; dùng `?` / `…` tạo nhịp dừng như người thật, kỵ việc chỉ báo hành động mà cắt sạch suy nghĩ, kỵ spam "vì/cho nên" hoặc lặp câu cửa miệng qua nhiều chương; vượt từ thì chỉ cắt lời thừa.
- **Từ Chương 4 giữ vững nhịp**: đổi bản đồ hoặc chuyển sang quyền mưu vẫn giữ lời thoại đời thường dễ đọc và toan tính nhân tình; dùng dòng độc lập `…` / `***` bỏ qua chuyển cảnh vụn, không phình ra thành khối thuyết minh.
- **Thoại ngắn đẩy nhanh**: lời thoại xuống dòng riêng; **lúc giằng co có thể bắn liền 3–6 lượt thoại ngắn không cần dẫn truyện (mỗi câu sắc gọn, kỵ thoại diễn văn ≥50 từ)**; đừng câu nào cũng nhồi động tác đạo cụ, cũng đừng để nhân vật nào cũng dùng chung bộ động tác vô cảm ("không ngẩng đầu / giọng không lớn / nửa nhịp / khớp ngón tay"); cách nói phải khớp thời đại.
- **Không phải thương chiến thì đừng biến thành sổ ghi chép hóa đơn, giữ lấy hơi thở đời sống**: chỉ giữ món đồ thật sự làm đổi cục diện; **truyện không thuộc nhóm thương chiến/tài nguyên thì đừng nhét đầy màn hình danh sách tiền nong và con số dày đặc (mỗi cảnh chỉ bám 1–2 con số then chốt quyết định thắng thua)**; thuật ngữ chuyên ngành dịch ra lời đời thường, không viết sách hướng dẫn, cắt bỏ miêu tả chất liệu quần áo/đồ trang trí vô nghĩa; tên đồ vật và sổ sách khớp hậu trường (trong thoại gọi tắt tự nhiên, không điểm danh số dư từng chương); đừng lặp vật biểu trưng, từ chỉ động tác hay mẫu câu cố định qua nhiều chương; thời gian, đồ vật và thường thức phải nhất quán trước sau.
- **Diễn thấm cảnh chính, kiểm soát không vỡ độ dài**: mỗi chương tập trung **1–2 cảnh diễn** (chương 2.200 từ 1 cảnh chính nặng ký, chương 3.000 từ 2 cảnh), viết thấm từng nấc thang, chỗ đau và giằng co; kỵ nhồi hai đại cảnh khiến vỡ chữ và bị bóp nghẹt; chương thư giãn thì thả tay viết đối đáp dí dỏm.

### 3. Viết thẳng cảm xúc, độ cuốn nữ tần và nhịp dấu câu

- **Bốn kênh viết thẳng**: ① gọi thẳng cảm xúc ("hắn tức đến bật cười", "lòng chùng xuống"); ② suy nghĩ cân đo và lời cà khịa tức thời; ③ câu thoại phản kích và lựa chọn hành động; ④ hành động đổi cục diện / hệ quả lên đồ vật.
- **Phản ứng kiểu truyện mạng và lọc sến nữ tần**: **cấm lạm dụng phản ứng sinh lý công thức, nhãn không khí bóng bẩy sến súa, lời dẫn truyện báo tin tiến độ tình cảm và câu bình luận/tổng kết hộ độc giả** (nhường cho khoảng dừng và hành động tự diễn; bảng từ cấm xem tài liệu khử mùi AI). **Nữ tần lọc sến không phải là mài phẳng sự sắc bén và rung động** — giữ ranh giới bình đẳng và sự nâng đỡ đúng lúc, đồng thời giữ đủ áp lực, cá tính ngang tàng/cố chấp và khoảnh khắc mất bình tĩnh tiết chế, đừng biến thành công cụ không góc cạnh.
- **Điều tiết dấu câu theo thể loại**: **câu kể mặc định dùng `.`**, `!` chỉ để dành cho điểm nổ thật sự (ngọt sủng, song nam chủ và các thể loại tiết chế càng dùng ít; cao võ, hài hước, "lão lục" có thể nới chút, cấm người dẫn truyện gào thét và `!!!`); hạn chế dùng `—` trong lời kể; `…` dùng cho ngập ngừng, bảng hệ thống hoặc ngắt cứng trên một dòng riêng.

### 4. Đẩy bằng hội thoại và tầng phản ứng của điểm đã

- **Giao phong bằng hội thoại**: ưu tiên đối đáp ngắn đẩy nhanh, cấm thoại dài nguyên khối kiểu giảng bài bóc hết bài ngửa; **lật tẩy, đối chất hay bóc mẽ sổ sách hãy tách thành hỏi đáp ngắn "mỗi lượt ném 1 thông tin then chốt → phản ứng/phản bác → truy kích", cấm độc thoại một phát đổ cạn**; cảnh độc diễn một mình có thể ít thoại, chương quần thể và đời thường cứ mạnh dạn dùng đối thoại kéo cảnh.
- **Điểm đã đấu trí và tầng phản ứng**: tạo cảm giác đã nhờ **trở ngại thật, đối thủ phản đòn theo tư lợi riêng, nhân vật chính ra đòn thực tế ngược kỳ vọng**; cấm rập khuôn "khinh thường → nghiền nát → quần chúng há hốc", cấm nghe lén tình cờ để đối phương tự khai sạch kế hoạch hoặc cố tình giả ngốc ngược với thông tin nhân vật đã biết; sau khi thắng thì dùng người trong nghề phân tích, người có lợi ích đổi thái độ hoặc bậc quyền thế tự suy diễn để nâng sức nặng, lợi ích thực rơi vào túi và vẫn để lại áp lực hậu thủ.
- **Cảnh trọng tâm diễn đủ nấc**: cảnh nặng ký đi đúng trình tự "mầm mống/bất thường → phán đoán sai hoặc phản ứng đầu → tăng áp/cản trở → lật bài và phản ứng tầng hai", đừng hai câu lao thẳng đến kết quả; cảnh đời thường nhẹ nhàng hoặc chuyển tiếp được miễn, không cố nhồi kịch tính kéo dài.

### 5. Xem đoạn mẫu trước khi viết và tự kiểm tra mùi AI thật của truyện dài

- **Xem đoạn mẫu nguyên tác trước khi viết**: chỉ đọc `van-phong.md` của truyện mẫu chính được phép mượn văn phong hoặc đoạn mẫu trong gói thể loại để căn khẩu ngữ (cấm chép tên người và chuỗi tình tiết); giai đoạn giữa/cuối định kỳ xem lại vài chương đầu để giữ giọng, xen kẽ chuyển tiếp nhẹ nhàng giữa các cụm xung đột căng.
- **Lằn ranh định dạng cứng**: giữa các đoạn xuống 1 dòng `\n`, không chèn dòng trắng thừa, không thụt đầu dòng, chính văn không dùng `**`, dấu ngoặc kép thống nhất (tiếng Việt chuẩn `"..."`, lồng bên trong `'...'`), ngoài tiêu đề cấm sạch từ hậu trường (chương này / chương trước / đoạn trên / phục bút / dàn ý / độc giả).
- **Tự kiểm tra liên mạch xuyên chương và lỗi cứng sau khi viết (bắt buộc rà 3 mục)**: ① **phép tính ngày tháng dòng thời gian không đụng nhau** (hôm qua / hai ngày trước / đếm ngược khớp nhau); ② **đạo cụ, sổ sách và lời thoại chương trước nối liền** (không tự nhiên lòi ra nợ cũ hay đồ vật chưa từng gài, thứ chương trước mang đi thì chương sau không tự hiện lại); ③ **góc nhìn giới hạn, nhân vật có mặt và thường thức vùng miền/thời đại/ngành nghề nhất quán** (không nhảy bừa vào góc nhìn phản diện hoặc để người vắng mặt tự nhiên biết chuyện; chi tiết chuyên môn không chắc thì viết sang đấu trí đời thường, đừng bịa ẩu); tiện tay xóa các câu tổng kết sách vở đạo mạo.
- **Danh sách đen mùi AI thật**: ① giọng công văn và đuôi triết lý rỗng tuếch; ② câu vụn hành động rút cạn nội tâm; ③ cảnh trống tả chất liệu trang phục vô ích và nhãn sến (cụp mắt / khớp ngón tay trắng bệch); ④ chép nguyên dàn ý chi tiết hoặc đi qua cảnh không có lực cản; ⑤ từ hậu trường. Cách viết đặc biệt cần giữ thì ghi vào `.deslop-whitelist` (mỗi dòng một câu, dòng trên ghi `# Nguồn: ...`).

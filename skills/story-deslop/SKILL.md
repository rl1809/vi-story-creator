---
name: story-deslop
version: 1.0.0
description: "Khử mùi AI và trau chuốt câu chữ cho truyện mạng tiếng Việt (mặc định sửa thẳng bản thảo). Chuyên xử lý cách diễn đạt, cách dùng bút trong cảnh và các đứt gãy nhân quả cục bộ kiểu AI; lọc giọng AI và câu thừa nhưng giữ nguyên văn phong tác giả cùng cốt truyện đã chốt. Cách kích hoạt: $story-deslop, /story-deslop, 'khử mùi AI', 'bài này quá AI', 'lọc văn mẫu AI'."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-deslop: Khử mùi AI truyện mạng (Trau chuốt câu chữ · Mặc định sửa bản thảo)

**Định vị**: Sửa sao cho "đọc lên giống người thật viết, xuôi tai, không còn giọng AI và câu thừa" — lọc sạch mẫu câu AI, giọng báo cáo/biện chứng, diễn đạt lặp nghĩa 3 lớp; ép gọn đoạn câu giờ, bung các đoạn tóm tắt thành màn đối đầu trực diện tại hiện trường, chuẩn hóa dấu câu và xuống dòng, đồng thời **bảo vệ cốt truyện và cái kết đã chốt**. **Thứ tự vàng**: chạy `$story-review` trước để chốt cốt truyện và logic, rồi mới chạy `$story-deslop` để mài giũa câu chữ.

**Phân xử văn phong**: Đọc [references/style-resolution.md](references/style-resolution.md) trước, nạp văn phong của cuốn hiện tại, tái sử dụng `style_resolution` và sở thích tác giả do bên gọi truyền sang; khi gọi độc lập thì tự phân xử theo yêu cầu hiện tại cùng văn phong của sách rồi truyền cho người thực thi kế tiếp.

## Ranh giới thực thi

- Nếu không giới hạn phạm vi thì kiểm tra đủ 3 lớp: diễn đạt, dùng bút, nhân quả cục bộ kiểu AI; nếu chỉ định từ ngữ, đoạn văn hoặc hạng mục cụ thể thì chỉ kiểm tra trong phạm vi đó.
- **Không lấn sân thẩm định cốt truyện lớn**: điểm bán cốt lõi, điểm chốt trả phí, tỷ lệ giữ chân của nền tảng, tính nhất quán thiết lập xuyên chương, phục bút dài hạn và dàn ý thuộc về `$story-review`. Lớp thứ ba chỉ sửa **các đứt gãy cục bộ / giải thích máy móc trong cùng một cảnh do AI làm ẩu** (câu trước vừa cất đi câu sau vẫn còn ở đó, thái độ lật 180 độ không có chuyển tiếp trong cùng một câu, lời dẫn tự đóng dấu thay cho hành động trung gian, giải thích máy móc những quan hệ nhân quả hiển nhiên); nếu gặp lỗi cốt truyện thực sự buộc phải đổi sự kiện chính, quyết định nhân vật, thắng thua, hướng phát triển quan hệ hoặc bổ sung thiết lập lớn, **không tự vẽ thêm phương án viết lại**, chỉ đánh dấu một câu: "Chỗ này nghi thiếu căn cứ cốt truyện, nên chạy `$story-review` hoặc quay về skill viết trước".
- Có thể sửa thẳng cách diễn đạt, cắt lặp nghĩa 3 lớp và phần rườm rà, bung đoạn tóm tắt về hiện trường, vá nối tiếp trong một cảnh, nhưng phải bảo vệ phục bút, lựa chọn nhân vật và thứ tự tiết lộ; **nghiêm cấm tự ý đổi tên nhân vật đã có** (tên rập khuôn sẽ bị chặn ngay từ bước lập thẻ nhân vật). Không cố nhồi tiểu động tác, tả cảnh trống hay bịa xung đột để giả tạo "cảm giác người thật"; những câu viết thẳng cảm xúc chuẩn xác, tính toán của nhân vật và nhịp nghỉ có chủ ý đều giữ nguyên, không áp cứng độ dài câu hay tỷ lệ cắt chữ.
- Khi người dùng chỉ yêu cầu kiểm tra thì chỉ xuất chẩn đoán, không sửa bản thảo; khi nói "khử mùi AI", "đoạn này quá AI" thì xử lý theo hướng sửa bản thảo. Báo cáo gửi tác giả phải dùng ngôn ngữ đời thường, chỉ rõ vị trí nguyên văn và hậu quả đối với trải nghiệm đọc, không nhắc tên nhóm kiểm tra kỹ thuật hay tên trường trong script.
- Với truyện dài (có `chuong/` và `theo-doi/`), nếu liên quan tới sửa cốt truyện/kết thúc thì chuyển sang `$story-long-write` "Sửa chương X" để đồng bộ theo dõi; nếu chỉ sửa diễn đạt, dùng bút và nối tiếp trong một cảnh thì sửa trực tiếp, có biến động trường theo dõi thì bổ sung cập nhật. Khi nhận kết luận từ `$story-review`, chỉ lấy những điểm thuần túy câu chữ/dùng bút định vị rõ ràng; khi gọi độc lập thì không đọc, không ghi bộ nhớ tác giả.

## Quy trình khử mùi AI

### Phase 1: Đọc nguyên văn và quét 3 lớp

Phiên chính xác định độ dài theo quy ước của tác giả và dự án; nếu chưa chỉ định thì đọc tóm tắt, bản thảo và cấu trúc chương để phán đoán. Đường dẫn dùng để định vị thư mục sách, tên file không quyết định độ dài. Truyện ngắn bắt buộc đọc [references/short-deslop.md](references/short-deslop.md), bảng ghi đè quy tắc trong đó được ưu tiên hơn mặc định chung.

Đọc [references/deslop-guide.md](references/deslop-guide.md) (gồm phương pháp 3 lớp diễn đạt / dùng bút / nhân quả cục bộ và mục "Giới hạn phạm vi theo nhóm kiểm tra hoặc vấn đề"); khi script bắt được nhóm tín hiệu chưa rõ nghĩa thì tra thêm [references/signal-index.md](references/signal-index.md), cần đối chiếu từng từ khóa cụ thể thì tra [references/banned-words.md](references/banned-words.md). Đọc xuyên suốt bản thảo lần này và tra cứu đoạn trước/thiết kế đã chốt có liên quan, không đọc tràn lan toàn bộ cuốn sách không liên quan; thiếu tư liệu thì ghi rõ là chưa xác minh được. Khi xử lý nhiều chương, hoàn tất xong Phase 1–4 của từng chương rồi mới sang chương tiếp theo.

Quét sơ bộ file bản thảo cục bộ trước (chạy tại thư mục gốc của skill này, truyền đường dẫn tuyệt đối tới bản thảo). Thay `MODE` bằng `short` (gồm cả bản thảo độc lập và mọi tên file tùy ý) hoặc `long`; truyện dài và truyện ngắn chạy tách đợt:

```bash
node scripts/check-ai-patterns.js --check --fail-on=review_required --mode=MODE <file bản thảo...>
```

Kết quả script chỉ là manh mối, không có cảnh báo không thay thế được bước quét 3 lớp. `review_required` cần rà kỹ (ưu tiên viết lại; nếu thực sự phục vụ cốt truyện thì có thể nêu lý do giữ lại hoặc đăng ký whitelist), `advisory` thì xét theo ngữ cảnh. Nếu trong 6 dòng đầu file có `<!-- deslop:skip -->` hoặc `<!-- bo-mui-ai:bo-qua -->` (khi truyền `--respect-skip` script sẽ bỏ qua) thì vẫn khử mùi như thường lệ trong luồng này: khi `review_required` về 0 thì xóa dòng đó, chưa về 0 thì giữ lại và báo tác giả.

### Phase 2: Định vị vấn đề và chốt cách sửa

Ghi rõ từng vị trí nguyên văn, tổn hại trải nghiệm đọc, căn cứ còn thiếu và cách sửa tối thiểu; phân biệt rõ "sửa thẳng / cần thiết kế chờ cấp phép / thiếu tư liệu". Xác nhận điều kiện hợp lý của tình huống trước, sau đó điều chỉnh cách dùng bút trong cảnh, cuối cùng mới sửa từ ngữ câu chữ; khi còn lỗ hổng cốt truyện chưa được phép sửa thì xử lý trước các mục độc lập có thể sửa, không dùng câu tổng kết hay tiểu động tác để che lấp lỗ hổng nhân quả. Nếu chỉ yêu cầu kiểm tra thì dừng tại đây và bàn giao theo mẫu dưới; nếu sửa bản thảo thì dùng bảng này làm căn cứ cho Phase 3.

<!-- author-report -->
```md
## Kết quả kiểm tra
- Diễn đạt: {vấn đề thực tế / chưa thấy vấn đề rõ ràng / lần này không kiểm tra}
- Dùng bút: {vấn đề thực tế / chưa thấy vấn đề rõ ràng / lần này không kiểm tra}
- Nhân quả cục bộ: {đứt gãy cục bộ trong cảnh / chưa thấy vấn đề rõ ràng / nghi lỗi cốt truyện (chuyển `$story-review`) / lần này không kiểm tra}

| Vị trí và nguyên văn | Vấn đề khi đọc | Đề xuất xử lý |
|---|---|---|
| {đoạn nguyên văn định vị được} | {thiệt hại cụ thể hoặc điểm đứt} | {cách sửa thẳng, hoặc phương án tối thiểu kèm tác động nếu cần thiết kế} |

{Nếu thiếu tư liệu thì ghi rõ không xác minh được điều gì; không có thì bỏ qua.}
```

### Phase 3: Sửa bản thảo theo phạm vi được phép

> Host và phiên bản: chỉ kiểm tra `narrative-writer` của host hiện tại: Codex `.codex/agents/{agent}.toml` (`agent_type`), Claude `.claude/agents/{agent}.md` (`subagent_type`), OpenCode `.opencode/agents/{agent}.md` (`agent` của `subagent`), Antigravity `.agents/agents/agent-name/agent.md` (`invoke_subagent` + `TypeName`), ZCode vai trò đăng ký qua plugin (`Agent` theo schema hiện tại). Đọc `agents_version` trong `.story-deployed` ở thư mục gốc dự án trước: khi không khớp với `agents_version: 51` thì vẫn kiểm tra và spawn bình thường, nhắc tác giả một câu ngắn gọn (nhỏ hơn 51 thì nhắc chạy `$story-setup` rồi mở phiên mới; lớn hơn 51 thì nhắc cập nhật plugin/repo trước, không dùng bản cũ ghi đè hạ cấp). Chỉ khi vai trò trên host hiện tại bị thiếu hoặc không gọi được thì mới hạ cấp sửa trực tiếp và nói một câu tự nhiên với tác giả: "Lần này tôi sửa trực tiếp", không thêm dòng ghi chú kỹ thuật.

Trước khi sửa file, sao lưu nguyên văn vào `.story/work/ban-goc-khu-mui-ai/{YYYYMMDD}_{ten-file-goc}` bên trong thư mục sách để Phase 4 đối chiếu và tác giả có thể hoàn tác. Nếu đã đang ở trong `narrative-writer` hoặc host không có vai trò khả dụng thì sửa trực tiếp; nếu không, giao cho `narrative-writer` của host hiện tại thực hiện (người viết tự nạp phương pháp theo bảng đọc của mình, không chép nguyên văn quy tắc vào prompt):

```text
Thư mục dự án: {đường dẫn tuyệt đối}
Mô tả nhiệm vụ: Rà soát + Khử mùi AI
File bản thảo: {đường dẫn tuyệt đối chương/bài này}
Căn cứ đã đọc: {đường dẫn đoạn trước, thiết lập và thiết kế liên quan; ghi rõ nếu thiếu}
Phạm vi kiểm tra: {đủ 3 lớp / đoạn, vấn đề hoặc nhóm được chỉ định}
Chẩn đoán lần này: {vấn đề thực tế và vị trí nguyên văn ở lớp diễn đạt, dùng bút, câu chuyện}
Phạm vi được phép sửa: {phạm vi sửa thẳng; phần viết lại đã được duyệt và các sự thật, kết quả, thời điểm tiết lộ phải giữ nguyên}
Đường dẫn văn phong: {đường dẫn đầy đủ file văn phong của sách; không có thì ghi Không}
style_resolution: {yêu cầu có hiệu lực kèm nguồn, điều khoản mặc định bị ghi đè, ranh giới sự thật và thông tin}
Sở thích tác giả: {sở thích có sẵn từ bên gọi; không có thì ghi Không}
Độ dài và định dạng: {truyện dài/truyện ngắn, yêu cầu số từ và định dạng; truyện ngắn bắt buộc đọc short-deslop.md}
Chế độ kiểm tra: {short hoặc long, khớp với bước quét sơ bộ}
Phân công: chỉ sửa ngữ nghĩa bản thảo lần này, không tự bổ sung tình tiết theo dàn ý chi tiết; luồng cha phụ trách quét lại bằng script cuối cùng.
Kết quả trả về: sửa thẳng vào file theo quyền hạn; chỉ trả về đường dẫn, thay đổi thực tế, mục chưa giải quyết và phương án thiết kế cần thiết, không dán toàn văn.
```

### Phase 4: Đọc lại và hoàn tất file

Đối chiếu với bản sao lưu gốc, thiết kế đã chốt và phạm vi được phép để đọc xuyên suốt trọn vẹn cảnh đó, rà soát xem sự thật, lựa chọn, nhân quả, nhịp nối cảm xúc và độ đậm nhạt có được giữ vững không, có vô tình lọt thêm mẫu câu rập khuôn mới không. Sau khi lưu file, chạy quét lại với đúng `MODE` đã dùng ở bước sơ bộ:

```bash
node scripts/check-ai-patterns.js --check --fail-on=review_required --mode=MODE <file bản thảo...>
node scripts/check-degeneration.js --check --fail-on=review_required <file bản thảo...>
```

- Mã thoát 1 nghĩa là có cảnh báo `review_required` hoặc `blocking`, mã thoát 2 nghĩa là lỗi lệnh/file.
- Các mục `review_required` về mẫu câu và thoái hóa văn bản (gồm từ né tránh/meta của tác giả) ưu tiên viết lại tự nhiên; nếu thực sự cần giữ thì nêu lý do (khi commit truyện dài truyền `--ack <rule-id>:<lý do>`) hoặc đăng ký whitelist; các mục `blocking` (lặp đoạn / quay vòng / đứt cụt / placeholder / sót dấu in đậm `**` / từ ngữ kỹ thuật) bắt buộc phải viết lại đoạn hỏng rồi đối chiếu lại sự thật.
- Sau khi sửa xong ngữ nghĩa và không còn lỗi chặn cứng, hãy chuẩn hóa dấu câu (khử mùi toàn bộ thì chạy script; sửa cục bộ thì chỉ chỉnh tay trong phạm vi sửa):

```bash
node scripts/normalize-punctuation.js --mode=MODE <file bản thảo...>
```

Script dấu câu giữ nguyên ngoặc kép chuẩn, bảng hệ thống `[…]` / `【…】`, dấu ba chấm chuẩn `...` và dấu gạch ngang dài `—` (truyện dài và ngắn đều giữ gạch ngang chuẩn, chỉ sửa dấu gạch méo/hai gạch nối liền và xóa dòng kẻ ngang đứng riêng; mật độ `—` trong lời dẫn quá dày sẽ giao cho `check-ai-patterns.js` rà soát). Mặc định không đổi kiểu ngoặc kép (chỉ thêm `--quote-mode` khi tác giả yêu cầu rõ). Chỉ quét lại tối đa 3 vòng đối với vấn đề mới phát sinh, không còn vấn đề mới thì dừng; nếu không chạy được script thì nói thật, không tự tuyên bố đã đạt kiểm tra.

### Phase 5: Bàn giao kết quả thực tế

Trình bày xử lý thực tế theo 3 lớp (nhiều chương thì liệt kê từng chương); nếu còn lỗ hổng thiết kế chưa được phép sửa thì tuyệt đối không nói là vấn đề đã xử lý xong; chỉ báo đúng số từ thực tế đã kiểm đếm và thay đổi thật, chỉ lưu thành file báo cáo riêng khi người dùng yêu cầu.

<!-- author-report -->
```md
## Kết quả sửa bản thảo
- Diễn đạt: {đã sửa gì; đã giữ lại những cách viết hiệu quả nào; chưa kiểm tra thì ghi lần này không kiểm tra}
- Dùng bút: {chỗ nén gọn/bung ra và lý do; chưa kiểm tra thì ghi lần này không kiểm tra}
- Nhân quả cục bộ: {đã vá nối tiếp trong cảnh và lỗi nhầm chi tiết; nếu gặp lỗi cốt truyện thì đã đánh dấu chuyển `$story-review` hoặc skill viết; chưa kiểm tra thì ghi lần này không kiểm tra}

### Các chỗ sửa tiêu biểu
{Một vài đối chiếu trước/sau ngắn gọn và sự thay đổi cảm giác đọc; không sửa gì thì không liệt kê.}

### Vấn đề còn cần xử lý
{Vị trí nguyên văn, chỗ thiếu, phương án tối thiểu và ảnh hưởng tới phần sau; không có thì bỏ qua.}

{Chế độ file: đưa đường dẫn đã sửa và trích đoạn ≤ 150 từ, không dán toàn văn; chế độ đoạn dán rời: trả về toàn văn sau khi sửa.}
{Nếu có sao lưu: nguyên văn trước khi sửa được giữ tại {đường dẫn sao lưu}, muốn hoàn tác cứ báo tôi.}
```

## Liên kết quy trình

Thay đổi cấp độ cốt truyện ở truyện dài chuyển sang `$story-long-write`; cần thiết kế tiếp cốt truyện thì mang theo danh sách thiếu hụt vào `$story-long-write` hoặc `$story-short-write`; cần thẩm định toàn diện nhiều góc nhìn thì chuyển sang `$story-review`.

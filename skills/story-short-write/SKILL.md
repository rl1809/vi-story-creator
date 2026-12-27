---
name: story-short-write
version: 2.0.0
description: "Viết tiểu thuyết ngắn thương mại trên mạng. Hướng tới các nền tảng kiểu Zhihu Yanyan, Qimao, Fanqie truyện ngắn, Heiyan, Dianzhong..., làm trọn gói từ chọn đề tài, lời dẫn đến bản thảo thanh toán cuối; tập trung nhịp đọc dọc nhanh, kéo đẩy cảm xúc mạnh và điểm đã vả mặt mật độ cao. Cách gọi: $story-short-write, hoặc nói 'giúp tôi viết một truyện ngắn', 'viết một truyện kiểu Yanyan'."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-short-write: Viết truyện ngắn thương mại

## 1. Quy tắc đọc (đọc theo đúng giai đoạn và nhu cầu, đọc trước viết sau)

Chạy trọn Phase 1–4 trong cùng một phiên làm việc; mặc định đọc file này + lát cắt gói thể loại (`node {gốc skill}/scripts/slice-genre-pack.js --stage plan|write`, `plan` lấy **mục 1–3**, `write` lấy **mục 4–5**).

**25 gói thể loại (`references/genre-styles/`):** Truy thê hỏa táng trường (`truy-the-hoa-tang-truong.md`), Tổng tài hào môn (`tong-tai-hao-mon.md`), Thế tình vả mặt (`the-tinh-va-mat.md`), Công sở phản kích (`cong-so-phan-kich.md`), Trạch đấu cung đấu (`trach-dau-cung-dau.md`), Cổ ngôn tình duyên (`co-ngon-tinh-duyen.md`), Niên đại trọng sinh vả mặt (`nien-dai-trong-sinh-va-mat.md`), Não động thiết lập (`nao-dong-thiet-lap.md`), Báo thù vả mặt (`bao-thu-va-mat.md`), Ngọt sủng (`ngot-sung.md`), Tình thân ấm áp cứu rỗi (`tinh-than-am-ap-cuu-roi.md`), Showbiz ngôi sao (`showbiz-ngoi-sao.md`), Đam mỹ song nam chủ (`dam-my-song-nam-chu.md`), Nam đô thị phản kích (`nam-do-thi-phan-kich.md`), Nam lịch sử giả tưởng (`nam-lich-su-gia-tuong.md`), Nam trọng sinh vườn trường (`nam-trong-sinh-vuon-truong.md`), Nam huyền huyễn cao võ (`nam-huyen-huyen-cao-vo.md`), Vườn trường thanh xuân thầm thích (`vuon-truong-thanh-xuan-tham-thich.md`), Tiên hiệp kỳ ảo (`tien-hiep-ky-ao.md`), Mạt thế trọng sinh sinh tồn (`mat-the-trong-sinh-sinh-ton.md`), Đô thị huyền học kỳ ảo (`do-thi-huyen-hoc-ky-ao.md`), Trinh thám huyền bí (`trinh-tham-huyen-bi.md`), Quy tắc dân gian quái đàm (`quy-tac-dan-gian-quai-dam.md`), Sex truyện ngắn (`sex-truyen-ngan.md`), Truyện ngắn tổng hợp (`truyen-ngan-tong-hop.md`).

**Đọc theo giai đoạn và điều kiện** (chưa đến giai đoạn hoặc chưa khớp điều kiện thì không nạp trước):
- **Phase 1–2 (chọn đề tài, chọn gói, viết `thiet-lap.md` và `dan-y-phan.md`)** → [references/short-plan.md](references/short-plan.md)
- **Phase 4 (tự kiểm sau khi viết, khử mùi AI truyện ngắn, nghiệm thu script và bàn giao)** → [references/short-delivery.md](references/short-delivery.md)
- Có `tham-chieu/` / `kho-phan-tich/` / sách tham khảo → [references/benchmark-recall.md](references/benchmark-recall.md); Quản lý thói quen tác giả → [references/author-memory.md](references/author-memory.md) (xong là dừng); Điều phối trợ lý → [references/agent-calls.md](references/agent-calls.md).

> Điều phối trên môi trường hiện tại: Claude `.claude/agents` (`subagent_type`), OpenCode `.opencode/agents` (`subagent`), Codex `.codex/agents` TOML (`agent_type`), Antigravity `.agents/agents` (`invoke_subagent`), ZCode vai trò đăng ký từ plugin (`Agent`); OpenClaw/Reasonix hoặc khi thiếu vai trò thì tự viết thẳng và chỉ nói "Lần này tôi sẽ tự viết". Nếu `agents_version` trong `.story-deployed` ≠ `agents_version: 51`, vẫn gọi bình thường, chỉ nhắc nâng cấp `$story-setup` (>51 thì cập nhật kho trước). Nếu có bộ nhớ tác giả, trước khi viết chạy `node {gốc skill}/scripts/author_memory_commit.js query --workspace {workspace} --book-root {thư mục dự án} --kind prose_style --kind story_design [--genre {thể loại}] [--workflow truyen-ngan]` (khi khử mùi chỉ dùng `prose_style`); `lines` làm xu hướng, mục nào chưa nạp vừa thì báo nguyên văn khi giao bài.

Thứ tự ưu tiên: Yêu cầu lần này ＞ mục "Quy ước văn phong" & "Tác giả đã chốt" trong `thiet-lap.md` ＞ Bộ nhớ tác giả ＞ Lát cắt nguyên tác truyện mẫu ＞ Gói thể loại ＞ Mặc định của file này.

---

- **Lớp bối cảnh, văn phong và trưởng thành (đọc có điều kiện, không nạp mặc định)**:
  - Định vị sách ghi thêm `Gói bối cảnh tham chiếu`, `Gói trưởng thành tham chiếu`, `Mức trưởng thành` (R0-R4) và `Thanh ngôn ngữ`. Bốn lớp thể loại/bối cảnh/trưởng thành/thanh ngôn ngữ độc lập; không mặc định Việt Nam hóa bối cảnh.
  - Sách chọn bối cảnh Việt thì đọc đúng một gói trong `references/setting-styles/` (đô thị hiện đại, linh dị dân gian, lịch sử giả tưởng, điền văn kinh doanh).
  - Mở sách, viết chương và khử mùi AI đọc `references/vietnamese-prose.md`.
  - Sách từ R1 trở lên đọc `references/adult-styles/README.md` và gói trưởng thành đã chọn. R3 là sắc rõ; R4 là sex trực diện, từ ngữ thô là lựa chọn thể loại. Nhân vật tình dục đều 18+, đồng thuận rõ, cảnh phải đổi quan hệ/cục diện và tracking hậu quả.
  - Truyện nghìn chương: dàn ý phân cấp toàn truyện > đại arc > tập > cụm 10 chương > chương; ảnh chụp trạng thái mỗi 50 chương; kiểm toán phục bút/nhân vật/lặp mô-típ mỗi 100 chương.

## 2. Bút pháp truyện ngắn mạng và bảng nền tảng

**Quy luật sắt tổng thể: ưu tiên giữ lực đâm của nỗi đau/điểm đã mở đầu và khẩu ngữ gai góc của người thật, đừng vì muốn trông điềm đạm tiết chế mà viết xung đột nhạt và mềm. Một hai đoạn mở đầu đi thẳng vào xung đột/móc câu, chọn nhịp theo điểm bán và cái kết đã chốt**: ① **Truyện vả mặt đã đời** (dồn nén đến lúc đủ sức phản kích thì mở màn thanh toán); ② **Não động / ngọt sủng** (mật độ cao cà khịa / đường ngọt, không cố nặn phản diện); ③ **Ý nan bình / người chết / truy phu** (dựng trước sự hy sinh và tỉnh ngộ muộn màng, rồi trả bằng sụp đổ hoặc chứng cứ đảo chiều); ④ **Trinh thám để khoảng lặng** (trao đủ manh mối công bằng, lật bí ẩn xong có thể chừa dư vị). Cấm đoạn đầu thuần hồi ức, lặp đi lặp lại và tẩy trắng khiên cưỡng; **nữ tần chống sến và đấu đá rẻ tiền**: cấm xưng hô gia trưởng, giật tóc cào mặt, van xin tình yêu; ngoại tình thật/bạo lực không ép HE; song khiết / nam phụ thượng vị / không CP thì nói rõ ngay phần đầu.

1. **Ngôi kể**: mặc định Ngôi thứ nhất "tôi" (kỳ ảo/tiên hiệp hoặc khi chỉ định có thể đổi Ngôi thứ ba). Cảm xúc viết thẳng, cà khịa tự nhiên, cực ít dùng câu spoil trước. **Nghiêm cấm truyện Ngôi thứ nhất giữa chừng gắn nhãn cắt cứng sang góc nhìn phản diện** (cảnh phản diện sụp đổ phải do nhân vật chính có mặt chứng kiến hoặc truyền tới qua kênh tự nhiên trong truyện, không vắng mặt ở cao trào); ngoại truyện tính riêng.
2. **Đoạn ngắn dễ thở và ít kê hóa đơn**: hành động và thoại xuống dòng riêng, câu chốt gắt đứng một dòng riêng; **điểm nổ dùng câu ngắn cắt sắc, còn đoạn dựng bối cảnh, tính chi tiết hoặc đối chất thì giữ đoạn hoàn chỉnh 40–65 từ, đừng bẻ vụn cứng nhắc** (xuống dòng đơn `\n`, cấm Markdown trong chính văn); không phải thương chiến thì chỉ giữ chứng vật then chốt và 1–2 quân bài; 30% đầu viết đủ nỗi ấm ức thật cùng dấu `?`/`…` tự nhiên, kỵ mở đầu giống cỗ máy lấy bằng chứng lạnh băng.
3. **Hội thoại và dấu câu**: truyện vả mặt xung đột mạnh dùng đối chất trực diện đẩy cốt truyện, màn giao tranh lõi cho thẳng vào ngoặc kép cấm thuật lại gián tiếp; truyện não động/trinh thám kiểu Zhihu có thể thêm nhiều suy nghĩ cà khịa hoặc suy luận nội tâm. Thoại ngắn gọn xuống dòng, kỵ diễn văn bóc hết bài (tách thành hỏi đáp ngắn vặn lại nhau); lời kể bình thường dùng dấu chấm, ít dùng dấu chấm than và gạch ngang dài trong lời dẫn.
4. **Lời dẫn mở đầu đi thẳng vào vấn đề (150–300 từ) và 4 kiểu nối tiếp trực tiếp**: không ghi chữ "Lời dẫn", mở đầu lao ngay vào sự kiện, lời thoại hoặc tiền cược, không tả cảnh đệm; kiểu Zhihu đặt trước `1.`, nền tảng chia chương lồng vào đầu phần 1 rồi ngăn bằng `……` / `1.` / `······`. **Nghiêm cấm sau dấu phân cách lại kể lặp lời dẫn hoặc tua ngược diễn lại hành động lời dẫn đã diễn xong**; 4 kiểu nối thẳng: ① bám câu gốc cuối cùng diễn tiếp ngay; ② lạnh lùng cà khịa phá cục; ③ nhân đôi tiền cược; ④ thử ngay chi tiết bàn tay vàng tại trận. Phần 1 dùng chi tiết đời sống cụ thể và nỗi đau thật để viết thấm sự bất công.
5. **Điểm treo trả phí (32%–44%) và giữ lại bài mới**: đoạn miễn phí (phần 1–3) mỗi phần tập trung **1 cảnh**, kiểm soát độ dài tránh phình vỡ mốc trả phí; cuối phần 3–4 (**32%–44%**, kiểu Zhihu khoảng 40%) treo theo 5 khuôn: **đếm ngược đóng cửa / mỉm cười nghe lời rồi lộ sát chiêu / đẩy cửa thấy máu + cắt cảnh bằng chứng vật / lá bài tẩy nổ sân / lật bài ngắt ngang** — qua mốc trả phí là trả ngay. **Quy luật sắt: đoạn miễn phí để khoảng trắng không phơi sạch lá bài, chứng cứ cốt lõi không đọc lặp, đòn phản sát nặng ký để dành giữa/cuối bài; qua mốc thời gian phải đối chiếu mùa màng và thường thức thời đại**; các phần chưa phải phần cuối đều phải để móc.
6. **Cảnh trọng tâm lật bài từng nấc**: các cảnh nặng như dựng ván, điểm treo, cao trào hãy bung theo trình tự "**mầm mống/bất thường → phán đoán sai hoặc phản ứng đầu → tăng áp/cản trở → lật bài và phản ứng tầng hai**", đừng hai câu chạy thẳng tới kết quả; phần chuyển tiếp nhẹ nhàng thì lướt gọn.
7. **Khép bằng hành động cụ thể, hô ứng đầu cuối và ba điều cấm ở đoạn kết**: phản diện trả giá thực chất kèm hình ảnh thê thảm cụ thể tại hiện trường (đừng toàn kể gián tiếp kết cục), khéo dùng lại đồ vật/câu nói gốc đã gài ở mở đầu để **hô ứng đầu cuối**; dòng thế tình có thể lắng dịu dư vị, trinh thám có thể để khoảng lặng; **dùng hành động cụ thể hoặc khung hình lặng im khép thẳng**, **ba điều cấm**: ① "đúng ngày hôm đó..." trùng hợp diệt gọn cả ổ; ② dùng bản tin hoặc phán quyết tòa kể qua loa cái kết; ③ đuôi súp gà đạo lý rỗng tuếch.
   - ❌ "Về sau nghe nói anh ta vào tù, còn tôi sẽ tỏa sáng rực rỡ." → ✅ "Đêm mưa, anh ta ôm chiếc đèn ngủ cũ đã dán lại quỳ trước cửa. Tôi buông tay thả chiếc nhẫn kim cương rơi xuống song sắt cống rãnh, vòng qua anh ta bước lên xe: \"Đèn đã vỡ thì không soi nổi đường tôi đi.\""

| Nền tảng | Tông điệu | Dàn trang, ký hiệu và ngoặc kép | Độ dài | Chương đầu và điểm trả phí |
|---|---|---|---|---|
| Zhihu Yanyan | Não động cà khịa / ABO / đại nữ chủ phản sát | Đoạn cực ngắn, tiêu đề ngắn; `1.`; `「」` (tiếng Việt dùng `"..."` hoặc theo yêu cầu) | 10.000–13.000 | Lời dẫn đặt trước `1.`, đảo chiều lớn ở khoảng 40% |
| Qimao | Hào môn / thế tình / nam tần truy phu phản sát, thanh toán sảng khoái | Đoạn ngắn chặt; `###Chương N` / `###1.`; `"..."` | 9.500–12.000 | Chương đầu lồng sẵn lời dẫn, cuối phần 3–4 |
| Heiyan | Cảm xúc mạnh ngược đã / báo thù / thế tình / dân gian | Một câu một đoạn; `###Chương N` / `###1.`; `"..."` | 9.500–12.000 | Chương đầu lồng sẵn lời dẫn, cuối phần 3–4 |
| Dianzhong · Mini-program | Vòng nhanh nhục nhã → lộ bài → vây xem vả mặt | Đoạn cực ngắn nhiều thoại; `###1.`; `"..."` | 10.000–13.000 | Chương đầu lồng sẵn lời dẫn, ngắt chương điểm treo mạnh |
| Fanqie | Mượt mà không điểm độc, phản diện nhanh chóng làm đá lót đường | Đoạn ngắn đan thoại; `###Chương N`; `"..."` | 8.000–12.000 | Cuối phần đọc thử ~30% gài móc lật kèo mạnh |

Ký hiệu phần đứng riêng một dòng, không gắn tiêu đề phụ phía sau; chưa chốt nền tảng thì ghi `Chưa định`, mặc định `###1.`, `"..."`, 9.500–12.000 từ. *(Đơn vị tiếng Việt đếm theo từ tách bằng khoảng trắng; tương đương truyện ngắn ~7.000–11.000 từ tiếng Việt tùy mật độ.)*

---

## 3. Thực thi theo giai đoạn

- **Phase 1–2 (chốt điểm bán và lập kế hoạch gọn nhẹ)**: đọc [references/short-plan.md](references/short-plan.md), hoàn thành chọn gói thể loại, viết `thiet-lap.md`, `dan-y-phan.md` và nghiệm thu hợp đồng Phase 2; xác nhận xong **trong cùng phiên chuyển vào Phase 3**.
- **Phase 3 (dựa vào lát cắt căn giọng văn, viết liền mạch)**:
  - **Truyện nhập sẵn**: đọc mục "Cách viết của phần đã viết", viết nối tiếp từ Phần N+1 trở đi, không sửa các phần đã viết.
  1. **Khóa tham số**: ưu tiên khoảng độ dài tác giả đưa (một con số đơn lấy 95%–105%; chưa đưa thì lấy theo `thiet-lap.md` và số phần trong dàn ý). Trước khi viết chạy `check-delivery-contract.js --json --check-contract --min-chars {MIN} --max-chars {MAX} --sections {N} {thư mục truyện ngắn}` (exit 2 thì điều chỉnh tham số).
  2. **Căn giọng văn**: trước mỗi lô chạy `slice-genre-pack.js --stage write --project {thư mục truyện ngắn}` đọc **mục 4–5** để căn nhịp. Nếu đã đăng ký cùng thể loại và triệu hồi thành công nguyên tác thì khi cắt gói thêm `--no-examples` tránh lặp. Thiếu hoặc sai thể loại phải chọn lại rồi mới viết.
  3. **Viết `ban-thao.md` theo lô 2–3 phần/lượt** (viết tiếp thì đọc lại lời dẫn và 400 từ cuối; **sau 2 phần đầu, tại điểm trả phí và sau mỗi lô đều chạy `check-delivery-contract.js --counts --json` cùng `recall_short_benchmark.js --stage state-check`**, bám sát `avg_chars ≤26`, lũy kế điểm trả phí ≤`mục tiêu × 0.44` và kiểm tra tên người / số tiền / thời gian tự khớp): lời dẫn nối thẳng Phần 1 (cấm kể lặp) → Phần 2 tới điểm trả phí tăng áp bậc thang → qua điểm trả phí trả thưởng ngay → đoạn cuối thanh toán hoặc hô ứng đầu cuối.
  4. **Lằn ranh đỏ**: trong lời kể / thoại / nội tâm cấm các từ hậu trường `Chương X` / `chương trước` / `chương này` / `đoạn trên` / `đoạn sau` / `phục bút` / `dàn ý` / `độc giả` (chỉ được dùng ở tiêu đề và ký hiệu phần); thiếu từ thì mở rộng hội thoại tại hiện trường, vượt từ thì nén bớt lời giải thích lặp.
  5. **Thống kê độ dài**: độ dài toàn bài, từng phần và lời dẫn lấy theo `check-delivery-contract.js --counts [--json] {thư mục truyện ngắn}` làm chuẩn.
- **Phase 4 (kiểm nhanh, khử mùi AI truyện ngắn và bàn giao)**: viết xong chính văn thì đọc [references/short-delivery.md](references/short-delivery.md) để tự kiểm sau khi viết, khử mùi AI và nghiệm thu script.

## Kết nối quy trình

Phân tích truyện mẫu → `$story-short-analyze`; Khử mùi AI sâu → `$story-deslop`; Thẩm định bản thảo → `$story-review`; Quét bảng xếp hạng → `$story-short-scan`; Xuất bản lên kệ → `$story-publish`; Vượt quá 2 vạn từ chuyển sang truyện dài → `$story-long-write`.

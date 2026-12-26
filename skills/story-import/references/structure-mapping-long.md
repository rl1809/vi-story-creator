# Di chuyển cấu trúc (truyện dài)

Chuyển `kho-phan-tich/{ten-sach-nhap}/` thành `{ten-sach-nhap}/` (thư mục sách bắt buộc cùng tên với thư mục phân tích, bộ kiểm tra viết chương dựa vào đây để cho phép). Đối chiếu ngoài, nền tảng mục tiêu và dặn dò của tác giả lấy từ `{thu-muc-sach}/.story/work/nhat-ky-nhap.md`; `theo-doi/` để dành tới Phase 4 do script khởi tạo, dàn ý chi tiết sẽ được suy ngược theo lô sau đó.

## Các bước di chuyển

1. **Dựng khung thư mục**: dưới `{ten-sach-nhap}/` tạo `thiet-lap/{the-gioi,nhan-vat,the-luc}/`, `dan-y/`, `chuong/`, `tai-lieu-tham-khao/`; chỉ tạo `doi-chieu/` khi có gắn đối chiếu ngoài (đừng tạo trước thư mục con `theo-doi/` rỗng để tránh `tracking_commit.js init` lưu trữ nhầm).
2. **Chuẩn hóa bản thảo**: tách theo `Chương X`, `Hồi X`, `Phần X`, `Chapter X`, `1. Tiêu đề`, lưu chuẩn UTF-8 thành `chuong/chuong-{3-chu-so}-{ten-chuong}.md` (không có tên chương dùng `khong-ten`), không sửa câu chữ cốt truyện; **bóc tách các khối `[Lời tác giả]`, `Tác giả nói:`, `PS: cầu phiếu / lưu kệ sách` và quảng cáo tải app xác nhận được ở đầu/cuối chương**, chuẩn hóa `<br>` thành xuống dòng đơn `\n`; nếu bản gốc có lỗi chính tả đồng âm hoặc gần nét ở tên người thì giữ nguyên bản gốc nhưng ghi cách viết đúng vào mục `Tác giả đã chốt` và `long_term_constraints` để tránh viết tiếp sai theo. Bản nháp dở cuối cùng (Chương N+1 mà tác giả chọn viết tiếp) tạm lưu ở `.story/work/chuong-{3-chu-so}-nhap-do.md`, sau Phase 4 vào `$story-long-write` viết nốt.
3. **Di chuyển nhân vật**: chuyển `kho-phan-tich/.../nhan-vat/{ten}.md` theo mẫu dưới vào `thiet-lap/nhan-vat/{ten}.md`; nhân vật chức năng xuất hiện một lần chỉ cần điền các mục ghi "nhân vật chức năng cũng điền".
4. **Di chuyển quan hệ**: gộp các cặp nhân vật trùng nhau từ `nhan-vat/quan-he-nhan-vat.md` chuyển sang `thiet-lap/quan-he.md`, **quan hệ bề ngoài khác thực chất bắt buộc đưa vào mục "Bề ngoài và thực tế"** để tránh viết tiếp làm lộ bí mật sớm.
5. **Thế giới quan và thế lực**: đồng bộ `thiet-lap/the-gioi/*.md` (bắt buộc có `boi-canh.md`) và `thiet-lap/the-luc/*.md`; thiết lập cũ dạng phẳng thì chuyển theo nội dung đọc được và ghi rõ nguồn, không ghi ngược về kho phân tích.
6. **Định vị thể loại**: tạo `thiet-lap/dinh-vi-the-loai.md` từ báo cáo phân tích và `cot-truyen/{mo-dun-cam-xuc,nhip-do}.md` (ghi vào "Tác giả đã chốt", bắt buộc có `Tên sách` và `## Đăng ký đối chiếu`), **tuyệt đối không** điền `{ten-sach-nhap}` vào mục đối chiếu.
7. **Đối chiếu ngoài (chỉ khi gắn `{ten-sach-doi-chieu}` độc lập)**: thay thế mục đăng ký đối chiếu theo phần "Kết nối đối chiếu ngoài" cuối file và đồng bộ `doi-chieu/{ten-sach-doi-chieu}/`; chưa gắn thì giữ `- Truyện đối chiếu chính: Không`.
8. **Văn phong truyện này**: khi chưa có `thiet-lap/van-phong.md` mà có `kho-phan-tich/{ten-sach-nhap}/van-phong.md`, hỏi tác giả có muốn lưu làm văn phong của truyện không; đồng ý thì sao chép sang và thêm dòng đầu `> Nguồn: trích xuất khi nhập từ các chương đã viết của truyện này (kho-phan-tich/{ten-sach-nhap}/van-phong.md)`, không đưa vào `doi-chieu/`.
9. **Dàn ý và dàn ý tập (điểm tác giả xác nhận)**: bản gốc có ranh giới tập thì dùng thẳng; không có thì căn cứ đổi bản đồ mới / phe phái / nhảy thời gian / hoàn tất giai đoạn để lập phương án chia tập ứng viên, **chờ tác giả xác nhận** rồi mới chốt viết `dan-y/dan-y.md` và `dan-y/dan-y-tap-X.md` (gộp cả `tinh-tiet-roi.md`), ghi lại vào nhật ký nhập. Mỗi tập bắt buộc vượt qua `node {story-import skill root}/scripts/outline_view.js --check --strict {thu-muc-sach}/dan-y/dan-y-tap-X.md`.
10. **Bàn giao dàn ý chi tiết**: vượt qua danh sách kiểm tra cuối file thì đánh dấu "Di chuyển cấu trúc", làm theo [outline-reverse.md](outline-reverse.md) suy ngược dàn ý chi tiết theo lô.

> Nếu bản phân tích cũ thiếu `cot-truyen/nhip-do.md` hoặc `cot-truyen/mo-dun-cam-xuc.md`, các mục tương ứng ghi "Chưa rõ / Cần nâng cấp" và vẫn di chuyển bình thường.

---

## Mẫu nhân vật và quan hệ

### Thẻ nhân vật (`thiet-lap/nhan-vat/{ten-nhan-vat}.md`)

Đồng bộ với thẻ gọn nhẹ dùng cho viết truyện dài (lịch sử xuất hiện giữ lại trong `kho-phan-tich/`, không lập bảng lớn lặp lại); thiếu bằng chứng điền `[Cần bổ sung]`, câu cửa miệng chỉ trích nguyên văn khi xuất hiện lặp đi lặp lại trong bản gốc:

```markdown
Tên: {tên nhân vật} (Bí danh: {bí danh và căn cứ; không có ghi "Không"})
Giới tính:
Vai trò: {nhân vật chính / phản diện / phụ cốt lõi / chức năng; một câu tác dụng} (nhân vật chức năng cũng điền)
Nhãn thân phận: {thân phận và năng lực/tài nguyên cốt lõi tính đến Chương N} (nhân vật chức năng cũng điền)
Quan hệ với nhân vật chính: {nhân vật chính ghi "Bản thân"} (nhân vật chức năng cũng điền)
Tính cách và tương phản: {2–3 từ khóa kèm nét tương phản}
Mục tiêu cốt lõi và động cơ: {mục tiêu giai đoạn + động lực cảm xúc}
Phong cách nói chuyện: {đặc trưng khẩu ngữ / câu cửa miệng, không có ghi "Không có câu cửa miệng cố định"} (nhân vật chức năng cũng điền)
Cách rời truyện: {đã rời truyện thì ghi số chương và cách thức; chưa rời ghi [Cần bổ sung]}
Tóm tắt trải nghiệm: {2–4 câu tuyến trưởng thành cốt lõi tính đến Chương N}
```

### Chuyển đổi quan hệ (`thiet-lap/quan-he.md`)

Gộp cùng một cặp nhân vật làm một (hai chiều khác nhau thì ghi vào trạng thái hiện tại); loại quy về người thân / tình yêu / bạn bè / thù địch / thầy trò / chủ tớ / lợi ích; bằng chứng mức C ghi thêm sau trạng thái hiện tại "(chỉ có lời người ngoài kể)"; không có quan hệ hai mặt thì mục "Bề ngoài và thực tế" ghi "Không".

```markdown
# Sơ đồ quan hệ nhân vật

## Tổng quan quan hệ
| Nhân vật A | Nhân vật B | Loại quan hệ | Trạng thái hiện tại | Mốc thay đổi |
|---|---|---|---|---|
| {tên} | {tên} | {người thân/tình yêu/bạn bè/thù địch/thầy trò/chủ tớ/lợi ích} | {hiện trạng} | Chương {N}: {sự kiện -> bước ngoặt} |

## Bề ngoài và thực tế
| Nhân vật A | Nhân vật B | Quan hệ bề ngoài | Quan hệ thực tế | Tính đến Chương N độc giả biết chưa |
|---|---|---|---|---|
| {tên} | {tên} | {điều người ngoài thấy} | {thực chất là} | {Biết / Biết một phần / Chưa biết} |

## Quan hệ xung đột cốt lõi
{2–3 cặp quan hệ đối lập/liên minh cốt lõi đẩy tiến tuyến chính}
```

---

## Mẫu dàn ý và dàn ý tập

### Dàn ý toàn truyện (`dan-y/dan-y.md`)

Không có ranh giới tập thì cấm cắt máy móc mỗi 20–40 chương, ưu tiên tham khảo cách chia giai đoạn trong `cot-truyen/tuyen-truyen.md`, điểm chuyển bối cảnh/phe phái hoặc bước nhảy thời gian lớn; thiếu bằng chứng điền `[Cần bổ sung]`:

```markdown
# Dàn ý

## Khái quát toàn truyện
- Đã viết: Chương 1–{N}, khoảng {Y} từ; {Đã hoàn thành | Đang dài kỳ}; Tuyến chính toàn truyện: {suy ngược từ tuyến truyện; thiếu điền [Cần bổ sung]}

## Bảng chia tập
| Tập | Tên tập | Khoảng độ dài | Sự kiện cốt lõi và hồi đáp | Trạng thái đầu -> Trạng thái cuối |
|---|---|---|---|---|
| 1 | {tên tập} | khoảng {X} từ, {Y} chương | {một câu; có bằng chứng mới ghi, không thì [Cần bổ sung]} | {đầu} -> {cuối} |
```

#### Mẫu định dạng mục tiêu (`dan-y/dan-y-tap-X.md`)

Đồng bộ với dàn ý tập gọn nhẹ dùng cho viết truyện dài; chỉ cuối tiêu đề mỗi thẻ phân đoạn cốt truyện mới ghi comment mã đơn vị `<!-- L1-01 -->` (đánh theo `L{tập}-{số 2 chữ số}`), phạm vi chương các đoạn nối tiếp nhau bao phủ toàn bộ các chương đã viết của tập này (bản dở dừng ở Chương N); thiếu bằng chứng điền `[Cần bổ sung]`.

<!-- Các trường máy đọc: comment mã L1-01 cuối tiêu đề phân đoạn, phạm vi chương, đoạn này mang lại gì cho độc giả, đoạn này xếp nhịp thế nào (được công cụ xếp dàn ý và ghép prompt đọc) -->
```markdown
# Dàn ý {Tên tập}

## Thông tin cốt lõi
- Phạm vi chương: Chương {X}-{Y} | Mục tiêu độ dài: {W} từ | Vai trò tập: {Mở đầu / Phát triển / Cao trào / Kết thúc}

## Tập này độc giả chờ xem gì (suy ngược)
- Kỳ vọng độc giả: {khái quát từ cốt truyện tập này; thiếu điền [Cần bổ sung]}
- Tập này đẩy chính tuyến nào: {1 tuyến cao trào cốt lõi}; Thu hoạch kèm theo: {lợi ích khác; thiếu điền [Cần bổ sung]}
- Tập này hé lộ hoặc dùng tới: {sự thật then chốt/lá bài tẩy đã lộ; thiếu điền [Cần bổ sung]}
- Tập này tạm chưa được lộ, chưa được dùng: {bí ẩn hoặc trần giới hạn vẫn còn giữ lại; thiếu điền [Cần bổ sung]}

## Tuyến truyện trong tập
| Tuyến | Loại | Lý do đẩy tiến | Vị trí nhập về tuyến chính | Khoảng chương |
|---|---|---|---|---|
| {tên ngắn} | {tuyến chính/tài nguyên/thân phận/quan hệ/tuyến ngầm} | {ai nhắm tới gì} | Chương {N}: {sự kiện} | Chương {A}-{B} |

## Quy luật toàn tập
{các quy luật không được phá vỡ rút ra từ bản thảo đã viết, không có ghi "Không"}

## Mâu thuẫn cốt lõi
{một câu: vấn đề hoặc mục tiêu tập này phải giải quyết}

## Cốt truyện trong tập (suy ngược)

### Phân đoạn 1: {một câu} <!-- L1-01 -->
- Phạm vi chương: Chương {A}-{B}
- Đoạn này mang lại gì cho độc giả: {khái quát từ `cot-truyen/mo-dun-cam-xuc.md`: thiếu hụt -> ngòi nổ -> nhân vật chính ra tay -> điểm đã nhìn thấy được; thiếu điền [Cần bổ sung]}
- Đoạn này xếp nhịp thế nào: {dồn áp lực -> nâng cấp -> nhân vật chính ra tay -> hồi đáp và đám đông chứng kiến -> móc câu đoạn sau, ghi rõ số chương}
- Mục tiêu chính và trở ngại cốt lõi: {mục tiêu + người cản đường}
- Hồi đáp thế nào, lợi ích về tay ai: {lợi ích cụ thể thuộc về nhân vật chính}
- Đoạn này tạm chưa được lộ, chưa được dùng: {lá bài tẩy vẫn giữ hoặc [Cần bổ sung]}
- Dẫn sang đoạn sau thế nào: {đẩy vào đoạn tiếp theo; thẻ cuối ghi bí ẩn để lại}

## Đường cong cảm xúc
> Chỉ liệt kê các chương bước ngoặt và cao trào chính, không cần điền đủ hàng chục chương.
| Chương | Cảm xúc | Sự kiện kích hoạt |
|---|---|---|
| Chương {N} | {đã/căng/ngược/ngọt/cháy} | {sự kiện và nhịp giãn-nén} |

## Phục bút trong tập
| Mã | Phục bút | Gieo ở chương nào | Dự kiến thu ở chương nào |
|---|---|---|---|
| F001 | {một câu} | Chương {N} | Chương {N} |
```

---

## Mẫu định vị thể loại (`thiet-lap/dinh-vi-the-loai.md`)

Khi nhập phải đọc bản gốc hoặc báo cáo phân tích có dẫn chứng chương, chọn gói theo mâu thuẫn chính, kỳ vọng độc giả và các bước ngoặt đã viết. Tên gói chính thức tra danh sách gói thể loại trong skill viết truyện dài; thiếu bằng chứng để `[Cần bổ sung]`, khi viết tiếp đọc bản thảo rồi chọn bù. Thông tin cơ bản và điểm bán lấy từ "Thông tin cơ bản", "Phát hiện cốt lõi", "Độc giả đang theo dõi gì", "Phục bút và xung đột" trong `bao-cao-phan-tich.md`; cảm xúc và nhịp lấy từ `cot-truyen/{mo-dun-cam-xuc,nhip-do}.md`. **Dù có gắn đối chiếu ngoài hay không, bắt buộc giữ lại `## Đăng ký đối chiếu` (chưa gắn ghi `- Truyện đối chiếu chính: Không`) để tránh khi viết tiếp kéo nhầm sách khác trong `kho-phan-tich/`.**

<!-- Các trường máy đọc: thông tin cơ bản, nền tảng mục tiêu, đăng ký đối chiếu, khung thể loại (được bộ viết và truy xuất đối chiếu đọc) -->
```markdown
# Định vị thể loại

## Thông tin cơ bản
- Tên sách: {ten-sach-nhap}
- Loại thể loại: {mô tả tự nhiên thể loại cuốn sách}
- Gói tham khảo thể loại: {tên một gói thể loại truyện dài chọn sau khi đọc bản gốc; chưa định ghi [Cần bổ sung]}
- Gói thể loại phụ: {chỉ chọn thêm một gói chính thức khi tuyến phụ gánh kỳ vọng độc giả độc lập}
- Nền tảng mục tiêu: {nền tảng đã chốt; chưa có lấy ở mục "Thông tin cơ bản" -> "Nền tảng mục tiêu" của `bao-cao-phan-tich.md`, vẫn không có điền [Cần bổ sung]}
- Điểm cốt lõi (hook): {điểm bán trong một câu}
- Điểm khác biệt nổi bật: {1–2 góc tiếp cận mới}

## Tác giả đã chốt
- {sở thích, giới hạn đỏ, quyết định bản nháp dở trong mục "Tác giả dặn dò" của nhật ký nhập; không có ghi "Không"}

## Thiết lập cốt lõi
- Tóm tắt một câu: {nhân vật chính + mục tiêu + trở ngại; thiếu điền [Cần bổ sung]} | Nhân vật chính: {tên, nhãn, bàn tay vàng, giới hạn đỏ; xem `thiet-lap/nhan-vat/`}
- Thế giới quan và xung đột cốt lõi: {thời đại / quy tắc cốt lõi, xem `thiet-lap/the-gioi/`; mâu thuẫn tuyến chính và trở ngại lớn nhất}

## Kỳ vọng độc giả và khoảng trống giữ lại
- Độc giả tìm đến vì điều gì: {cảm giác đã / cảm xúc / quan hệ / sự nghiệp}; Điểm sáng và tài sản giới hạn đỏ của nhân vật chính: {thiếu điền [Cần bổ sung]}
- Kỳ vọng chưa được hồi đáp: {các lời hứa chưa thu tính đến Chương N; thiếu điền [Cần bổ sung]}
- Những thứ để dành sau mới lộ hoặc mới dùng: {kẻ thù truyền kiếp / sự thật / trần giới hạn bàn tay vàng / phân cấp thực lực; thiếu điền [Cần bổ sung]}

## Cuốn truyện này giữ chân người đọc bằng gì
- Điểm bán bề mặt / Điểm đã tầng sâu / Móc câu dài hạn: {điểm hút ánh nhìn đầu} | {động lực cảm xúc bền bỉ} | {bí ẩn tuyến chính toàn truyện}

## Tham khảo nhu cầu độc giả và nhịp độ
> Tổng hợp từ phân tích cảm xúc và nhịp độ của chính cuốn truyện này, chỉ để tham khảo nội bộ, không dùng làm đăng ký đối chiếu.

| Nhu cầu độc giả | Thiếu hụt cảm xúc -> Cách thỏa mãn | Mục phân tích tương ứng | Nhịp đẩy tiến và bùng nổ then chốt |
|---|---|---|---|
| {cảm giác an toàn / ưu việt / mong chờ / bù đắp tình cảm / lật nhận thức / đồng hành} | {thiếu gì -> thỏa mãn thế nào} | {EM-001...} / {mã RH/TR} | {đẩy thông tin; dọn đường -> bùng nổ -> hạ nhiệt} |

## Đăng ký đối chiếu
- Truyện đối chiếu chính: Không

## Khung thể loại
- Các mốc bước ngoặt then chốt: {liệt kê}
```

---

## Kết nối đối chiếu ngoài (tùy chọn, chỉ khi gắn `{ten-sach-doi-chieu}` độc lập)

Tuyệt đối cấm sao chép `kho-phan-tich/{ten-sach-nhap}/` vào `doi-chieu/` hoặc đăng ký `{ten-sach-nhap}` làm đối chiếu.

1. **Đăng ký đối chiếu**: phiên chính so sánh xung đột chính, kỳ vọng độc giả và giọng điệu của hai truyện. Chỉ khi xác nhận hợp nhịp mới điền "Cùng thể loại" ở dòng sách đó, còn lại điền "Chỉ mượn cấu trúc". Thay mục `## Đăng ký đối chiếu` trong `thiet-lap/dinh-vi-the-loai.md` bằng:

```markdown
## Đăng ký đối chiếu
- Truyện đối chiếu chính: {ten-sach-doi-chieu}
- Danh sách sách đối chiếu:

| Tên sách | Thể loại | Mức tham chiếu | Công dụng | Mượn văn phong |
|---|---|---|---|---|
| {ten-sach-doi-chieu} | {loại} | Chính | {phần mượn được} | {Cùng thể loại / Chỉ mượn cấu trúc, chọn một} |
```

2. **Đồng bộ tài liệu**: đồng bộ các file `cot-truyen/{nhip-do,mo-dun-cam-xuc,*}.md`, `chuong/*.md`, `nhan-vat/*.md`, `thiet-lap/`, `bao-cao-phan-tich.md`, `van-phong.md` của `kho-phan-tich/{ten-sach-doi-chieu}/` sang `{du-an}/doi-chieu/{ten-sach-doi-chieu}/`: `mo-dun-cam-xuc.md` và `nhip-do.md` là nguồn chuẩn, thiếu một trong hai thì không tạo thư mục khuyết thiếu (nhắc dùng `$story-long-analyze` bổ sung); thiếu `van-phong.md` thì nhắc chạy bù.

---

## Danh sách kiểm tra chất lượng

- [ ] Số chương bản thảo = số chương bản gốc (đã dọn lời tác giả / quảng cáo / `<br>`); đủ thẻ nhân vật cốt lõi, quan hệ hai mặt đã vào mục "Bề ngoài và thực tế"
- [ ] `dan-y.md` và mỗi `dan-y-tap-X.md` bao phủ hết các chương đã viết và `outline_view.js --check --strict` không báo lỗi
- [ ] `thiet-lap/dinh-vi-the-loai.md` có `Tên sách` và `## Đăng ký đối chiếu`; `kho-phan-tich/{ten-sach-nhap}/` chưa bị sao chép vào `doi-chieu/`

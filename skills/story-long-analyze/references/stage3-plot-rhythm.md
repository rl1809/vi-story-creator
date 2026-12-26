# Stage 3: Cốt truyện, nhịp độ và mô-đun cảm xúc

Giai đoạn Stage 3 đọc file này cùng [synthesis-inputs.md](synthesis-inputs.md) (lấy dữ liệu, mức bằng chứng, đánh dấu giai đoạn và bảo toàn sự thật).

## Quy tắc cốt lõi

- Gộp các điểm cốt truyện theo mạch "Mục tiêu-trở ngại -> Hành động then chốt -> Được mất cục diện -> Ảnh hưởng sau đó"; toàn giai đoạn chỉ duy trì hai bộ mã tái sử dụng là `RH-*`/`TR-*` (`nhip-do.md`) và `EM-*` (`mo-dun-cam-xuc.md`), thẻ mô-đun cảm xúc triển khai tối thiểu 3 cái mạnh nhất (không đủ thì lấy theo thực tế), phần còn lại đưa vào mục "Chỉ mục cơ chế khác".
- Thứ tự: khung câu chuyện và cách đẩy từng giai đoạn -> phân đoạn cốt truyện -> tuyến truyện -> `cot-truyen/README.md` -> `nhip-do.md` -> `mo-dun-cam-xuc.md` -> tình tiết rời và tự kiểm tra; viết xong đánh dấu `stage3`.

## 1. Nhận diện khung câu chuyện

Dùng `digest` lấy khái quát 3 chương đầu và 3 chương cuối, kết hợp `khai-quat.md` để xác định trục chính và ghi vào đầu `cot-truyen/tuyen-truyen.md` (ưu tiên chia theo tập/phần), làm rõ cách đẩy tiến. **Cấm chỉ gắn nhãn thể loại chung chung hoặc câu sáo "mục tiêu -> trở ngại -> xung đột"**: bắt buộc rút ra được **mục tiêu trung hạn** kéo nửa đầu-giữa truyện (trùm trung hạn / ước hẹn cốt lõi / thế tử cục, hạ xong nối tiếp hoặc đổi mục tiêu), **sự đồng cảm cụ thể** bị giẫm trúng (lòng tự trọng tuổi trẻ, tình thân bênh vực, vinh nhục gia tộc, tôn nghiêm giai cấp/chuyên môn...) và **sự bù đắp tầng cao hơn** trên cùng chiều đó (bị chê/bị tước chỗ nào thì bù thứ tốt hơn ở đúng chỗ đó; nếu bù yếu hoặc thuộc đời thường/trinh thám thì ghi thật "Không"), rồi đánh giá 3 tầng có ăn khớp đồng trục không.

```markdown
## Khung câu chuyện

| Mục | Nội dung |
|---|---|
| Loại khung | {thăng cấp / báo thù / đơn nguyên đời thường / đa tuyến đan xen / lột xác trưởng thành / tuyến tình cảm / hỗn hợp} |
| Động lực cốt lõi | {động lực căn bản đẩy toàn truyện đi tiếp} |
| Mâu thuẫn trục chính / Cơ chế nâng cấp | {mâu thuẫn xuyên suốt toàn truyện} \| {cách tăng tiến sức mạnh / địa vị / quan hệ, không có điền "—"} |
| Hạt nhân 3 tầng (Mục tiêu x Đồng cảm x Bù đắp) | Mục tiêu trung hạn: {đối thủ / thế tử cục cốt lõi nửa đầu-giữa, hạ xong nối tiếp hay đổi mục tiêu; không có ghi Không} \| Đồng cảm bị chạm: {vết thương đồng cảm cụ thể} \| Bù đắp tầng cao: {sự thay thế tốt hơn cùng chiều và thời điểm; không có ghi Không} \| Khớp trục: {quyện thành một khối / lệch nhịp} |
| Quy luật nhịp độ / Căn cứ nhận định | {chu kỳ điển hình dọn đường -> xung đột -> điểm đã -> bí ẩn mới} \| {chương / nút tình tiết chống đỡ} |
| Điểm bán cốt lõi và điểm làm mới | {một câu điểm đã cốt lõi} \| Kế thừa kinh điển (80%): {mô-típ cũ kế thừa} \| Điểm làm mới (20%): {góc cắt tươi mới của bản gốc và hướng thay thế khi viết truyện mới} |

## Cách đẩy tiến từng giai đoạn

| Giai đoạn | Phạm vi chương | Giai đoạn này cần đạt gì | Điểm đã chính | Cách chuyển sang giai đoạn sau |
|---|---|---|---|---|
| {làng tân thủ (15.000–25.000 từ mở đầu) / giai đoạn trưởng thành / đổi bản đồ} | Chương {X}-{Y} | {mục tiêu cần đạt ở chặng này} | {điểm đã hoặc cao trào chính} | {cách chuyển tự nhiên sang chặng kế} |
```

Tham chiếu số lượng phân đoạn: < 30 chương: 3–6 phân đoạn; 30–100 chương: 5–15 phân đoạn; 100–300 chương: 10–25 phân đoạn; > 300 chương: 15–40 phân đoạn.

## 2. Phân đoạn cốt truyện (gộp từ từng chương thành từng chặng lớn)

**Quy tắc gộp**: gộp nút tình tiết từng chương và tóm tắt mỗi lô thành phân đoạn cốt truyện độc lập (mỗi phân đoạn có mục tiêu rõ, lực cản, nhân vật cố định và đủ khởi-thừa-chuyển-hợp; vụn quá thì gộp, dài quá thì tách, đoạn chỉ dọn đường thì nhập vào phân đoạn kề bên). Dùng `digest --part chapters --points brief` xếp nút tình tiết vào 3 tầng: tuyến chính, tuyến phụ, bổ sung; cùng một mục tiêu có thể gộp xuyên lô, đổi giai đoạn / đổi bản đồ / đổi mục tiêu thì tách. Các phân đoạn liền kề móc nối chặt chẽ không thể tách rời thì đăng ký vào mục "Danh sách chuỗi cốt truyện" của `cot-truyen/README.md`, đánh dấu `Không thể tách rời` và ghi rõ cách bàn giao kỳ vọng.

Xuất file `cot-truyen/{tieu-de}.md`:

| Mục | Nội dung |
|---|---|
| Tiêu đề / Loại | {≤ 15 từ} \| {tuyến chính/tình yêu/trưởng thành/báo thù/tìm bảo vật/trinh thám/chiến đấu/quyền mưu/tu luyện/khủng hoảng/bí ẩn/đời thường/khác} |
| Khái quát | {120–220 từ, viết theo thời gian gồm khởi-thừa-chuyển-hợp, nhân vật cốt lõi, đạo cụ và ảnh hưởng} |
| Chuỗi nhân quả | {mục tiêu ban đầu -> trở ngại -> lựa chọn/hành động then chốt -> biến đổi cục diện và được mất -> ảnh hưởng sau đó (chưa xong đánh dấu open)} |
| Chuỗi cốt truyện trực thuộc | {ID chuỗi và phân đoạn trước/sau, gắn `Không thể tách rời` hoặc `Dùng lẻ được`; độc lập ghi "Độc lập"} |
| Nhấp nhô cảm xúc | {đáy / kỳ vọng -> dồn áp lực -> bùng nổ -> dư âm, ghi số chương} |
| Diễn xong cục diện đổi thế nào | {đạt mục tiêu gì, và thay đổi thực chất lên nhân vật, thế lực, tài nguyên hay tuyến chính (khi viết dàn ý dùng để kiểm tra có lỡ tung hết bài sớm không)} |
| Cần nhân vật nào | {thân phận, phe phái và quan hệ nhân vật bắt buộc xuất hiện (khi viết dàn ý dùng để kiểm tra có đụng hàng nhân vật không)} |
| Bối cảnh và điều kiện trước | {nơi công khai hay riêng tư, vật phẩm then chốt và điều kiện phải gieo trước (khi viết dàn ý dùng để kiểm tra có hợp cảnh không)} |
| Điểm đã và cảm xúc | {ví dụ vả mặt phản sát / vượt cấp lật bàn / đấu trí đảo chiều (tiện tra dùng khi cần)} |
| Nhu cầu độc giả và thông tin | {điểm thỏa mãn kỳ vọng độc giả + thông tin then chốt thu được / chờ đợi / phán đoán sai} |
| ID mô-đun cảm xúc / Nhãn tình tiết | {dẫn chiếu `mo-dun-cam-xuc.md` EM-001} \| {các nhãn tình tiết trúng, cách bằng dấu phẩy} |
| Chủ đề / Phạm vi chương | {≤ 3 chủ đề} \| Chương {X}-{Y} (tổng {N} chương, khoảng {M} từ) |

Cuối file đính kèm phân bố cấu trúc (dải chương dọn đường / phát triển / cao trào / kết) và chỉ mục nút tình tiết (`| STT | Chương | Mô tả | Ghi chú |`). Các tình tiết thường gặp: vả mặt, giả heo ăn thịt hổ, lộ thân phận, truy thê, phế vật nghịch tập, vượt cấp phản sát, tiên tri phá vây, lật kèo nhờ chênh thông tin, quy tắc quái đàm, bảng điểm danh, kiếp trước báo thù, phản sát kẻ xấu, livestream làm trò.

## 3. Tuyến truyện và mục lục cốt truyện

Gộp nhiều phân đoạn thành tuyến truyện nối ngay sau "Cách đẩy tiến từng giai đoạn": `| Tiêu đề/Loại | Mô tả (200–400 từ, 3–8 bước ngoặt) | Mô-típ cảm xúc (trỏ mã EM) | Chủ đề / Cốt truyện chứa / Dẫn chiếu EM |`, ghi rõ quan hệ giữa các tuyến (song song / đan xen / phụ thuộc).

Chỉ mục nhẹ `cot-truyen/README.md`:

```markdown
# Chỉ mục thư mục cốt truyện

| File | Phạm vi chuẩn | Tham khảo khi viết |
|---|---|---|
| `nhip-do.md` | Đẩy tiến thông tin then chốt, vòng lặp điểm đã, điểm chạm cảm xúc, nhịp bùng nổ | Tham khảo bố trí nhịp độ và điểm đã |
| `mo-dun-cam-xuc.md` | Nhu cầu độc giả, động cơ cảm xúc, khung mô-típ, thẻ mô-đun tái hiện được | Tái sử dụng mô-típ cảm xúc |
| `tuyen-truyen.md` / `bao-cao-phan-tich.md` | Khung câu chuyện và báo cáo đọc | Tóm tắt; có xung đột lấy nhịp độ / mô-đun cảm xúc làm chuẩn |

Hai file trỏ chéo nhau bằng mã RH/TR và EM.

## Danh sách chuỗi cốt truyện
| ID chuỗi | Tên chuỗi | Phân đoạn bao gồm (theo thứ tự) | Có tách được không | Leo thang xuyên phân đoạn thế nào | Cách bàn giao kỳ vọng |
|---|---|---|---|---|---|
| CH-01 | {tên chuỗi} | {Phân đoạn A -> Phân đoạn B -> Phân đoạn C} | {Không thể tách rời / Dùng lẻ được} | {tiền cược / đối thủ / cục diện tăng tiến từng chặng thế nào} | {mang móc câu cũ sang tuyến mới / dư âm điểm đã kéo rắc rối mới / kết hợp cả hai} |

## Danh sách phân đoạn cốt truyện
| Phân đoạn cốt truyện | Loại | Tình tiết và điểm đã thường gặp | Giai đoạn và số từ | Chuỗi trực thuộc | Nhấp nhô cảm xúc | Diễn xong cục diện đổi thế nào | Cần nhân vật và bối cảnh gì |
|---|---|---|---|---|---|---|---|
| `{tieu-de}.md` | {loại} | {tình tiết và điểm đã} | {giai đoạn} · Chương {X}-{Y} (khoảng {M} từ) | {CH-01 / Độc lập} | {mở -> nén -> nổ -> hạ} | {thay đổi thực chất đoạn này mang lại} | {nhân vật và bối cảnh cần có} |
```

## 4. `nhip-do.md`

Đầu vào: quan sát lô, dữ kiện từng chương và phân đoạn cốt truyện. Chỉ ghi các mốc ảnh hưởng tuyến chính / quan hệ / phán đoán; `RH/TR` trỏ ngược số chương, thiếu ghi "Văn bản không thể hiện". Vòng lặp điểm đã tách đủ 4 tầng: dọn đường (thiếu hụt / đồng cảm bị chạm), xả (vả mặt xả giận; nếu kèm bù đắp tầng cao ghi rõ đồng thời), phản ứng và nối kết.

```markdown
# Chỉ mục nhịp độ: {ten-sach}

> Phạm vi chuẩn: đẩy tiến thông tin then chốt, chênh lệch thông tin và phục bút, vòng lặp điểm đã, điểm chạm cảm xúc và nhịp bùng nổ. `bao-cao-phan-tich.md` chỉ trích tóm tắt.

## Tổng quan nhịp điệu cảm xúc toàn truyện

- Nhấp nhô cảm xúc: {ngột ngạt/kỳ vọng -> dồn áp lực -> đã/lật kèo -> dư âm/khủng hoảng mới; ghi dải chương}
- Tần suất điểm đã và phân bố cao trào: {mỗi N chương điểm đã nhỏ / mỗi M chương cao trào vừa / đại cao trào Chương X}
- Lộ trình leo thang xung đột: {cấp thấp -> cấp trung -> cấp cao -> mâu thuẫn chung cục; ghi chương kích hoạt}
- Bản đồ phục bút xuyên chương: {một câu tổng quan các phục bút tuyến chính kéo dài ≥ 2 chương, chi tiết đưa xuống bảng dưới}

## Bảng phục bút xuyên chương

| ID phục bút | Phục bút / Tuyến ngầm | Chương gieo | Chương thu | Gợi ra bí ẩn gì | Trạng thái |
|---|---|---|---|---|---|
| F-01 | {nội dung phục bút} | Chương {X} | {Chương Y / Chờ viết tiếp} | {khơi dậy bí ẩn hay cú lật nào về sau} | {open/closed} |

## Đơn vị vòng lặp

- Vòng nhỏ (2–4 chương): {thiếu hụt/phán đoán sai -> dồn áp lực thăm dò -> xả và móc câu mới}
- Vòng vừa (5–10 chương): {mục tiêu giai đoạn -> nhiều đợt trở ngại -> điểm đã lật kèo -> vấn đề lớn hơn}
- Vòng lớn (12–25 chương): {mục tiêu trong tập -> nâng cấp tài nguyên/đối thủ -> bùng nổ cốt lõi -> dư âm chuyển cảnh}
- Chặng dài xuyên tập (> 60 chương): {nhân vật phụ cũ và nợ cũ mang theo khi đổi bản đồ | kiểm soát lạm phát chiến lực/tài sản | tầm phủ phục bút dài | tỷ lệ chương chùng hạ nhiệt sau đại cao trào}

## Bảng đẩy tiến thông tin then chốt

| Chương/Phạm vi | Thông tin then chốt | Cách viết mở rộng | Chênh lệch thông tin độc giả vs nhân vật | Chức năng đẩy tiến | Hiệu quả nhịp độ | Cốt truyện / Mô-đun liên quan |
|---|---|---|---|---|---|---|
| Chương {N} | {thông tin độc giả nhận được / đoán sai / chờ đợi} | {đối thoại giằng co / kiểm chứng sự kiện / phản ứng đám đông / hé lộ chậm / hô ứng} | {độc giả đã biết vs nhân vật chưa biết; không có ghi Không} | {lập mục tiêu / dồn áp / xả / chuyển cảnh / gieo móc} | {tăng tốc / giảm tốc / tích lực / bùng nổ / hạ nhiệt} | {Tiêu đề cốt truyện / EM-001} |

## Chỉ mục vòng lặp điểm đã

| ID vòng lặp | Phạm vi chương | Tầng dọn đường | Tầng xả | Tầng phản ứng | Tầng nối kết / Móc mới | Độ tăng cường |
|---|---|---|---|---|---|---|
| RH-001 | Chương {X}-{Y} | {ngột ngạt/đoán sai/thiếu hụt} | {vả mặt/lộ thân phận/hồi đáp} | {ai sốc/hối hận/đánh giá lại} | {kỳ vọng mới sau điểm đã cũ} | {mạnh/yếu hơn vòng trước ở điểm nào} |

## Chỉ mục điểm chạm cảm xúc

| ID điểm chạm | Chương | Sự kiện kích hoạt | Cảm xúc mục tiêu của độc giả | Điểm bùng nổ | Dư âm / Hạ nhiệt | Gợi ý tái hiện |
|---|---|---|---|---|---|---|
| TR-001 | Chương {N} | {tình tiết kích hoạt} | {kỳ vọng/xót/phẫn nộ/đã/ngọt/cháy/sợ} | {câu/đoạn hoặc sự kiện đỉnh nhất} | {phản ứng/đổi quan hệ/bí ẩn mới} | {giữ chuỗi cảm xúc, không chép sự kiện} |

## Khai triển thông tin cảnh cốt lõi

Chỉ chọn 1–3 cảnh then chốt nhất toàn truyện, cấm liệt kê từng chương:

| Cảnh (chương/phần) | Mầm mống / Bất thường | Phán đoán sai hoặc phản ứng đầu | Dồn áp / Cản trở | Lật bài và phản ứng cấp hai |
|---|---|---|---|---|
| {Chương N · Tên cảnh} | {dấu hiệu lạ / cơ hội lộ ra đầu cảnh} | {coi thường hoặc phán đoán sai / thăm dò} | {cắn ngược, cản trở hoặc nâng tiền cược} | {tung bài + đảo thái độ và điểm rơi lợi ích/cảm xúc} |

## Tổng kết nhịp bùng nổ

- Mật độ và hình thái bùng nổ: {mỗi N chương / N từ một lần; tăng tiến / thỏa mãn trễ / hình chữ W / bậc thang / vòng lặp đơn nguyên}
- Kể kỹ/kể lướt và thời gian: {tả kỹ lần đầu và nén các lần tương tự, nhảy thời gian lập giới hạn giữ lại hao tổn/thay đổi người khác, số tuyến kỳ vọng trong cao trào, tương phản đời thường}
- Rủi ro quãng trống dài và lưu ý viết: {quãng thưa chống đỡ bằng gì; sách mới nên xếp điểm chạm và móc câu cắt chương ra sao mỗi chương/tập}
```

## 5. `mo-dun-cam-xuc.md`

Đầu vào: khung câu chuyện, phân đoạn cốt truyện, `nhip-do.md` và nhãn tình tiết. Trước tiên khái quát "độc giả đuổi theo chờ hồi đáp điều gì", sau đó tách thành quá trình đẩy tiến cảm xúc và phân vai nhân vật, liên kết `RH/TR` hoặc bằng chứng chương. Cấm viết tên riêng, thứ tự sự kiện hay câu thoại đặc trưng của sách gốc thành mẫu.

```markdown
# Mô-đun cảm xúc: {ten-sach}

> Phạm vi chuẩn: nhu cầu độc giả / động cơ cảm xúc / vận hành khung mô-típ / mô-đun tái hiện được. Cấm sao chép nguyên xi tình tiết cụ thể của sách gốc.

## Nhu cầu độc giả / Động cơ cảm xúc

| Nhu cầu độc giả | Cách thỏa mãn của sách này (kèm bù đắp tầng cao) | Bằng chứng chương / nút tình tiết | Cơ chế kéo đọc tiếp | Ranh giới chuyển giao |
|---|---|---|---|---|
| {chạm vào đồng cảm nào + điểm đã cốt lõi: tự trọng tuổi trẻ / tình thân bênh vực / vinh nhục gia tộc / bù đắp quan hệ / bất ngờ nhận thức} | {vả mặt xả giận + sự thay thế tốt hơn cùng chiều và cách trao; không có ghi Không} | {Chương N/Px} | {kỳ vọng tầng tiếp theo dựng thế nào} | {giữ khớp trục 3 tầng, đổi miền đồng cảm và chất liệu} |

## Sơ đồ vận hành khung câu chuyện và mô-típ

| Khung / Mô-típ | Vị trí | Cách vận hành | Lý do hiệu quả | Rủi ro hỏng nhịp |
|---|---|---|---|---|
| {vả mặt lật bàn / tích thế vượt cấp / đối chiếu nuôi dưỡng / địch hóa tự suy diễn / thăng cấp / truy hối / lộ thân phận / lấy nhỏ thắng lớn / tu la trường...} | {chương / phân đoạn} | {dọn đường -> dồn áp -> xả -> dư âm} | {tương ứng nhu cầu độc giả nào} | {chép rập khuôn / lệch thiết lập nhân vật / dọn đường thiếu} |

## Chỉ mục cơ chế khác

Giữ nguyên tiêu đề `## Chỉ mục cơ chế khác`. Ngoài các thẻ đầy đủ, chỉ liệt kê: ID cơ chế | Tên | Công dụng | Chương áp dụng | Dẫn chiếu bằng chứng.

## Thẻ mô-đun tái hiện được

### EM-001 {Tên mô-đun}

5 trường đầu bảng dưới là trường bắt buộc cho khâu sau, giữ đúng tên chuẩn; nhiều dòng có thể đổi thành danh sách. Mục `Thành phần thay thế được` ghi rõ "vị trí nhân vật hay yếu tố nào đổi thành gì", cấm ghi tên riêng sách gốc.

| Trường | Nội dung |
|---|---|
| Độc giả muốn xem gì | {một câu: chạm vào sự đồng cảm nào + muốn xem màn xả giận hay bù đắp tầng cao gì} |
| Chuỗi cảm xúc | {thiếu hụt/vết thương đồng cảm -> dồn áp -> kích hoạt -> bùng nổ/bù đắp -> dư âm} |
| Đơn vị kịch tính | {cấu trúc cốt lõi sau khi tách bỏ chất liệu, ví dụ "người bị coi thường dùng kết quả phản chứng ngay nơi công khai kích nổ đám đông đánh giá lại"} |
| Thành phần thay thế được | {miền đồng cảm, đối thủ/mục tiêu, sự thay thế tầng cao, bối cảnh, bằng chứng kích hoạt} |
| Không được chép nguyên | {tên riêng bản gốc, thứ tự sự kiện cụ thể, câu thoại biểu tượng, thiết lập độc đáo} |
| Nhịp độ liên quan | {`cot-truyen/nhip-do.md` RH-001 / TR-001} |
| Nguồn bằng chứng | {phân đoạn cốt truyện, chương và định vị bản gốc; tài liệu cũ ghi đường dẫn và mức bằng chứng} |

## Hướng dẫn tái tổ hợp và tái hiện

1. Chốt liên kết 3 tầng "Mục tiêu — Đồng cảm — Bù đắp" trước rồi mới lồng thiết lập nhân vật, không tách rời cũng không chép ngược tình tiết gốc.
2. Khi đổi vỏ ưu tiên **dịch chuyển nguyên khối miền đồng cảm**, đồng bộ phối lại mục tiêu, sự thay thế tầng cao, bằng chứng và hậu quả.
3. Khi thiết lập nhân vật xung đột với mô-đun thì lấy thiết lập nhân vật làm chuẩn, không bóp méo nhân vật để nhồi mô-típ.
```

## 6. Tình tiết rời và tự kiểm tra chốt sổ

Dùng `digest --part chapters --points brief` gom các nút tình tiết chưa quy về đâu: nếu cực ít thì ghi vào `cot-truyen/tinh-tiet-roi.md` nhãn "Ít tình tiết rời, không cần phân loại lại"; nhân quả rõ thì gộp về phân đoạn kèm `[Gộp tình tiết cô lập]`, liên quan yếu gắn `[Gộp độ tin cậy thấp]`, cùng chủ đề đủ 5 nút thì gom ứng viên gắn `[Tạo do gom cụm]`. Tự kiểm tra: các nút đã về đúng chỗ không để vụn thừa, mối nối tuyến chính ghi rõ bàn giao kỳ vọng, mã số chỉ gồm `RH/TR` và `EM` và đều trỏ ngược về số chương.

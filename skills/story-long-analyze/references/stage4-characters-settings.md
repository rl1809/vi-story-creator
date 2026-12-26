# Stage 4: Nhân vật, thiết lập và quan hệ

Giai đoạn Stage 4 đọc file này cùng [synthesis-inputs.md](synthesis-inputs.md) (lấy dữ liệu, mức bằng chứng, đánh dấu giai đoạn và bảo toàn sự thật).

## Quy tắc chuẩn hóa và lập hồ sơ

Chuẩn hóa nhân vật từ `digest --part chapters --fields Liên quan,Biến đổi trạng thái` và mục `Biến đổi quan hệ` của lô, kết hợp phân đoạn cốt truyện Stage 3 để lập hồ sơ (gộp nhân vật xuyên chương và bí danh đều thực hiện ở đây). Phân cấp theo vai trò (không chỉ nhìn số lần xuất hiện; không chắc chắn thì hạ một cấp):

| Vai trò | Tiêu chuẩn | Độ sâu hồ sơ |
|---|---|---|
| Nhân vật chính | Đẩy tuyến chính, xuyên suốt toàn truyện | Hồ sơ đầy đủ + đường cong trưởng thành + chuỗi động cơ |
| Phản diện | Đối lập nhân vật chính thúc đẩy xung đột cốt lõi (không có phản diện cố định thì bỏ trống) | Hồ sơ đầy đủ + chuỗi động cơ |
| Nhân vật phụ cốt lõi | Đẩy tuyến phụ quan trọng, hoặc tương tác trực tiếp lặp lại / người dẫn dắt then chốt | Hồ sơ đầy đủ + quan hệ |
| Nhân vật chức năng | Cung cấp thông tin, đạo cụ hoặc tương tác một lần | Hồ sơ rút gọn: chức năng + chương xuất hiện đầu |
| Không lập hồ sơ | Người qua đường không thoại xuất hiện một lần, danh xưng đám đông và đại từ chung không cố định | Bỏ qua |

- **Một người một thực thể và bí danh**: người khác nhau không gộp, không chắc chắn thì lập riêng; chỉ gộp tên thật với biệt danh/chức danh kèm tên có bằng chứng rõ ràng cùng chỉ một người (mục chính dùng tên chính thức xuất hiện đầu tiên, bí danh ghi chú căn cứ).
- **Bàn tay vàng**: năng lực liên quan với nhau gộp làm một, nguồn độc lập viết riêng; ghi rõ cách nhận được, cơ chế, lịch sử tiến hóa (không có thì ghi chú).
- **Quan hệ nhân vật**: chỉ tổng hợp từ nút tình tiết đã trích xuất và mục `Biến đổi quan hệ`, không đọc lại bản gốc; ghi rõ **phe phái ngầm, tử địch, ràng buộc lợi ích, và ai biết chuyện / ai bị giấu**; quan hệ có hướng ghi tách riêng (A bảo vệ B khác B dựa dẫm A), **cùng một cặp nhân vật đổi trạng thái thì ghi theo từng dòng giai đoạn thời gian** (để script sơ đồ quan hệ tự vẽ sơ đồ diễn biến, dòng cuối là trạng thái mới nhất). Không tương tác trực tiếp mà chỉ dựa vào lời người thứ ba đánh giá thì gắn `B`/`C`; số quan hệ của nhân vật chính / phụ cốt lõi < 3 thì rà sót, > 10 thì rà trùng, không nhồi số lượng.

## Mẫu đầu ra

Tách file theo chủ đề để đồng bộ với quy trình nhập/viết truyện dài; dữ kiện cứng đối chiếu bằng chứng lô, bản gốc không nêu thì ghi "Bản gốc không nêu rõ":

- `nhan-vat/{ten-nhan-vat}.md`: đầu file dùng bảng khóa-giá trị chuẩn `| Mục | Nội dung |` điền 5 mục (`Vai trò`, `Phe phái / Thế lực`, `Thân phận ngoài sáng / ẩn giấu`, `Tương phản nhân vật` ghi rõ tương phản bề ngoài-bên trong và vai trò trong truyện như đẩy cốt truyện / đỡ lời / giữ cảm xúc cho nhân vật chính / đối thủ giai đoạn, `Động cơ cốt lõi và giới hạn đỏ`) + hồ sơ 150–350 từ (viết theo thời gian: trải nghiệm -> tính cách -> năng lực -> quan hệ -> trưởng thành) + 3–5 bước ngoặt then chốt + đường cong trưởng thành (hoặc "Thiết lập ổn định, không có đường cong rõ rệt") + bí danh và căn cứ.
- `thiet-lap/the-gioi/boi-canh.md`: loại thế giới, quy tắc cốt lõi, thiết lập đặc biệt, cùng các hệ thống / địa lý / thế lực chưa đủ 150 từ để tách file riêng (đề tài hiện thực ghi "Không có thiết lập thế giới quan đặc biệt").
- `thiet-lap/the-gioi/he-thong-suc-manh.md` / `dia-ly.md` / `thiet-lap/the-luc/{ten-the-luc}.md`: mỗi mục ≥ 150 từ và thành hệ thống thì tách file riêng, không thì gộp vào `boi-canh.md` để không mất thông tin.
- `thiet-lap/the-gioi/kim-chi-tay.md`: đầu file dùng bảng khóa-giá trị chuẩn `| Mục | Nội dung |` điền 5 mục (`Loại`: hệ thống/không gian/trọng sinh/xuyên không/thể chất đặc biệt/thần khí/huyết mạch/khác, `Tên`, `Cách nhận được và cơ chế cốt lõi`, `Nhịp phản hồi và trần tăng trưởng`, `Cái giá và ràng buộc`) + lịch sử tiến hóa và năng lực hiện tại (không có ghi "Truyện này không có thiết lập bàn tay vàng rõ rệt").
- `nhan-vat/quan-he-nhan-vat.md`:
  `| ID quan hệ | Chủ thể -> Khách thể | Hành động / Loại quan hệ | Quan hệ bề ngoài | Quan hệ thực tế | Sự kiện kích hoạt | Được mất hai bên | Trạng thái sau biến đổi | Mức bằng chứng | Bằng chứng | Phe quan hệ | Trạng thái hay biết |`
  (Hành động ghi bảo vệ / kiểm soát / lừa gạt / cạnh tranh..., loại ghi người nhà / thầy trò / kẻ thù / người yêu / cấp trên-dưới...; `Phe quan hệ` ghi đồng minh / tử địch / ràng buộc lợi ích / quân cờ / huyết thống / cấp trên-dưới; `Trạng thái hay biết` ghi cả hai biết / chỉ một bên biết / cả hai chưa biết; diễn biến ghi từng dòng theo giai đoạn.)

## Sơ đồ quan hệ nhân vật

Chỉ sinh từ `nhan-vat/quan-he-nhan-vat.md`, không vẽ tay:

```bash
for PYBIN in python3 python py; do "$PYBIN" -c "" 2>/dev/null && break; done
"$PYBIN" "{story-long-analyze skill root}/scripts/render_relation_chart.py" --root "{thu-muc-phan-tich}" --png
```

Cố định xuất sản phẩm chính `so-do-nhan-vat/so-do-nhan-vat.md` (Mermaid + danh sách tiếng Việt); nếu có matplotlib và đủ font Unicode tiếng Việt thì xuất thêm `quan-he-nhan-vat-cot-loi.png` và `dien-bien-quan-he-then-chot.png` (không vẽ emoji, thiếu font không xuất bản không dấu, chuyển lời `author_message` cho tác giả).

---
name: story-cover
version: 1.0.0
description: "Thiết kế prompt và tạo ảnh bìa tiểu thuyết. Xây dựng prompt ảnh bìa dựa trên tên sách, bút danh và thể loại; khi người dùng chỉ cần prompt thì không sinh ảnh, khi yêu cầu ảnh bìa thì gọi GPT-Image-2.6 (Codex CLI ưu tiên dùng ImageGen tích hợp sẵn). Cách kích hoạt: $story-cover, /story-cover, 'làm hộ tôi cái ảnh bìa', 'tạo ảnh bìa', 'prompt ảnh bìa', 'thiết kế bìa sách'."
metadata: {"openclaw":{"requires":{"env":["GPT_IMAGE_API_KEY"],"bins":["curl","jq","base64"]},"primaryEnv":"GPT_IMAGE_API_KEY","source":"https://github.com/rl1809/vi-story-creator"}}
---
# story-cover: Tạo ảnh bìa tiểu thuyết

Tạo ảnh bìa hoàn chỉnh có tên sách và bút danh dựa trên nội dung và thể loại truyện, giúp độc giả nhận ra ngay thể loại và bầu không khí tác phẩm chỉ qua một ánh nhìn.

**Chế độ chỉ tạo prompt**: Khi người dùng chỉ muốn lấy prompt, hoặc `story-publish` chọn chế độ chỉ tạo prompt, chỉ thực hiện Step 1-3 và bàn giao prompt đầy đủ; không cần công cụ sinh ảnh, API Key hay thư mục xuất file. Chỉ tiếp tục Step 4-6 khi cần xuất ảnh bìa. Khi được `story-publish` gọi, không hỏi lại tên sách, giới thiệu, bút danh, nền tảng và thể loại đã được xác nhận; khi kết thúc hãy trả về nguyên văn prompt đầy đủ, nếu sinh ảnh thành công thì kèm đường dẫn ảnh và kết quả kiểm tra chất lượng, thất bại thì nêu rõ lý do.

---

## Kênh sinh ảnh

- **Sinh ảnh tích hợp sẵn (ưu tiên)**: Khi phiên hiện tại có thể gọi Codex `$imagegen` / `image_gen` hoặc Antigravity `generate_image` / `image-generator`, hãy gọi trực tiếp để sinh và lưu ảnh; không cần `OPENAI_API_KEY` hay `GPT_IMAGE_API_KEY`, không chạy `curl`.
- **Dự phòng qua API**: Chỉ dùng khi không có công cụ tích hợp sẵn hoặc người dùng yêu cầu dùng API, cần `GPT_IMAGE_API_KEY`; xem biến môi trường và lệnh tại [references/api-fallback.md](references/api-fallback.md), chỉ đọc file đó khi đi theo kênh này. Thiếu công cụ không đồng nghĩa gói thuê bao không hỗ trợ sinh ảnh; nếu công cụ tích hợp thất bại thì báo lỗi trước, tuyệt đối không tự ý chuyển sang API tính phí mà chưa thông báo.

## Quy trình tạo ảnh bìa

### Step 1: Thu thập thông tin

Tìm cuốn sách hiện tại trước: nếu `.active-book` ở thư mục gốc dự án trỏ tới thư mục hiện có trong dự án thì đó là cuốn hiện tại; nếu không thì tìm từ thư mục gốc xuống tối đa 4 cấp (bỏ qua thư mục bắt đầu bằng `.`, `node_modules`, `kho-phan-tich/`, `doi-chieu/`). Thư mục chứa thư mục con `theo-doi/`, `chuong/`, file `ban-thao.md`, file `thiet-lap/dinh-vi-the-loai.md`, hoặc chứa đồng thời cả `thiet-lap.md` lẫn `dan-y-phan.md` là thư mục sách; có nhiều bộ thì mời tác giả chọn. Có thư mục con `chuong/` hoặc `thiet-lap/` là truyện dài; có file `ban-thao.md` hoặc `thiet-lap.md` là truyện ngắn. Tìm thấy xong thì đọc:

- Truyện dài: tên sách, loại thể loại, nền tảng mục tiêu, cốt lõi ý tưởng (core hook) trong mục "Thông tin cơ bản" của `thiet-lap/dinh-vi-the-loai.md`;
- Truyện ngắn: tiêu đề, nền tảng mục tiêu, cảm xúc mục tiêu trong mục "Thông tin cơ bản" của `thiet-lap.md`, cùng mục "Tóm tắt một câu" và "Công thức/mô-típ dùng trong bài".

Các trường đã có hoặc được bên gọi truyền sang đã xác nhận thì không hỏi lại; chỉ hỏi bút danh khi chưa được cung cấp rõ ràng. Nếu chưa có thư mục sách hoặc thiếu mục nào, hãy dùng cách hỏi của host để hỏi gọn trong một lượt các thông tin còn thiếu gồm tên sách, bút danh, nền tảng mục tiêu.

> **Tên sách và bút danh là bắt buộc**: thiếu một trong hai thì phải hỏi tác giả trước, không tự bịa hoặc bỏ trống (bản nháp chỉ tạo prompt của `story-publish` có thể tạm đặt `{bút danh}` và đưa vào mục chờ xác nhận, nhưng trước khi sang Step 4 sinh ảnh thì phải bổ sung đủ).

Tùy chọn: ảnh tham khảo `REF_IMAGE` (đường dẫn cục bộ hoặc URL), sở thích phong cách; xem cách dùng ảnh tham khảo ở Step 4.

**Vị trí lưu**: có thư mục sách thì lưu vào `{thư mục sách}/anh-bia/`, không cần hỏi; chưa có thư mục sách thì dùng `./covers/{ten-sach}/anh-bia/`. Trong phần dưới, `BOOK_DIR` chỉ thư mục cha của `anh-bia/`.

**Xác định tỉ lệ và kích thước tải lên theo nền tảng mục tiêu**: Các nền tảng truyện mạng phổ biến (như Fanqie, Qidian, Qimao hay nền tảng truyện Việt) thường dùng `600×800` (**3:4**), Jinjiang thường dùng `200×280` (xấp xỉ **5:7**), các nền tảng chưa nêu quy cách thì bàn giao theo khổ dọc **3:4** hoặc **2:3**; nếu tác giả cung cấp kích thước pixel cụ thể thì xuất đúng kích thước đó để tránh bị cắt xén mất tên sách hoặc bút danh khi tải lên. Xem phong cách từng nền tảng tại mục "Phong cách nền tảng" trong [references/cover-styles.md](references/cover-styles.md).

### Step 2: Xác định thể loại và ý tưởng hình ảnh

Ưu tiên giữ nguyên phong cách bìa tác giả đã xác nhận. Nếu chưa chốt, phiên chính xem cốt lõi ý tưởng, quan hệ nhân vật chính, bối cảnh thời đại và xung đột trung tâm. Khi tư liệu chưa đủ thì đọc dàn ý hoặc bản thảo để tìm cảnh tượng hoặc biểu tượng mà độc giả mong chờ nhất, sau đó chọn cách vẽ phù hợp từ [references/cover-styles.md](references/cover-styles.md). Tên sách, danh mục đăng tải và kênh độc giả chỉ làm thông tin tham khảo nền.

Với tác phẩm lai nhiều thể loại, chọn màu sắc, bố cục và phông chữ xoay quanh hình ảnh thể hiện xung đột chính mạnh nhất; nếu trong thư viện chưa có mẫu khớp thì tự xây dựng theo nguyên tác. Nếu vẫn thiếu căn cứ cốt truyện hoặc thị giác, gộp vào danh sách cần xác nhận ở lượt này. Khi bàn giao prompt hoặc phương án ở Step 4, hãy nói rõ trong một câu căn cứ câu chuyện vì sao chọn hình ảnh đó.

### Step 3: Xây dựng prompt

Prompt = **Lớp chữ** + **Lớp phong cách** + **Lớp hình ảnh**. Chỉ lệnh thiết kế viết bằng tiếng Anh; tên sách và bút danh giữ nguyên văn tiếng Việt (hoặc ngôn ngữ gốc) do tác giả cung cấp. Phông chữ, thẻ phong cách, màu sắc, nhân vật, bối cảnh và ánh sáng của thể loại đã chọn đều tra cùng một mục trong "Thư viện phong cách".

**Lớp chữ**: GPT-Image-2.6 có thể hiển thị trực tiếp chữ có dấu. Tên sách căn giữa phía trên, bút danh căn giữa phía dưới; bút danh dùng `small`, `at bottom center`, chừa lề trống phía dưới, ăn nhập với tên sách nhưng không giành tiêu điểm, màu sắc tương phản với nền, có thể thêm đường kẻ mảnh tinh tế hoặc ánh sáng nhẹ (phong cách tối giản có thể bỏ qua).

**Lớp phong cách**: Nếu nền tảng mục tiêu có trong bảng "Phong cách nền tảng" thì lấy chuỗi từ khóa tương ứng; nếu không có thì lược bỏ.

**Lớp hình ảnh**: Thẻ phong cách thể loại, nhân vật, bối cảnh, màu sắc, ánh sáng, cộng thêm một biến thể bố cục (xem "Biến thể bố cục").

Mẫu prompt đầy đủ (bản chuẩn duy nhất, mọi ví dụ và bản chỉnh sửa đều ghép theo mẫu này):

```
Web novel cover design, [phong cách nền tảng].
Title text '{tên sách}' at top center in [phông chữ tên sách].
Author name '{bút danh}' at bottom center in [phông chữ bút danh].
[thẻ phong cách thể loại]. [từ khóa bố cục]. [mô tả nhân vật]. [mô tả bối cảnh].
[chỉ lệnh màu sắc]. [chỉ lệnh ánh sáng].
Professional book cover, high detail digital painting, portrait [tỉ lệ nền tảng: ví dụ 3:4 / 5:7 / 2:3] ratio, keep title and author name inside the central safe area away from edges (inner ~85%), no watermark, no plastic AI sheen, no cheap neon flare
```

Ở chế độ chỉ tạo prompt, bàn giao 1–3 phương án prompt đầy đủ tại đây rồi kết thúc; những chi tiết hình ảnh chưa được xác nhận ghi thành hướng tùy chọn, không khẳng định như tình tiết đã chốt trong truyện.

Lưu ý cách viết: nhân vật phải tả rõ trang phục, tư thế, kiểu tóc, biểu cảm, đạo cụ (không chỉ ghi `a man`); bối cảnh chia đủ 3 lớp tiền cảnh / trung cảnh / hậu cảnh; ánh sáng ghi rõ hướng chiếu và màu sắc; dùng `digital painting style`, không dùng `photo`.

### Step 4: Chọn phương án và sinh ảnh

Trước hết chọn 2–3 bố cục phù hợp từ mục "Biến thể bố cục", mỗi phương án mô tả trong một câu (bố cục, tông màu chủ đạo, phông chữ tên sách), gửi cùng thể loại đã xác định ở Step 2 cho tác giả chọn. Tác giả chọn phương án nào thì chỉ sinh đúng tấm đó; nếu tác giả nói "xuất hết" thì mỗi phương án sinh riêng một lần.

#### Sinh ảnh tích hợp sẵn (Codex / Antigravity, ưu tiên)

1. Gọi `image_gen` (Codex) hoặc `generate_image` / `image-generator` (Antigravity) bằng prompt đầy đủ từ Step 3. Tỉ lệ và vùng an toàn ghi thẳng vào prompt; không truyền các tham số API như `GPT_IMAGE_MODEL`, `GPT_IMAGE_SIZE`, `response_format`.
2. Khi có `REF_IMAGE`, với file cục bộ thì nạp vào phiên trước (hoặc truyền cho `image-generator`); với URL thì tải về rồi mới nạp. Nêu rõ đó là mục tiêu chỉnh sửa hay tham khảo phong cách, và liệt kê những yếu tố phải giữ nguyên.
3. Tạo thư mục `BOOK_DIR/anh-bia/` trước, chép ảnh đã sinh thành `anh-bia-vN.png` (`N` tự tăng, không ghi đè bản cũ); giữ nguyên file gốc ở `$CODEX_HOME/generated_images/` v.v., đồng thời lưu file `.prompt.txt` cùng tên (có ảnh tham khảo thì lưu thêm `.ref.txt`). Xác nhận đọc được file rồi chuyển đường dẫn tuyệt đối của ảnh gốc cho Step 5.

#### Dự phòng qua API

Đọc [references/api-fallback.md](references/api-fallback.md) và sinh ảnh theo biến môi trường cùng câu lệnh trong đó; không có ảnh tham khảo thì chạy văn bản sang ảnh (text-to-image), có ảnh tham khảo thì chạy ảnh sang ảnh (image-to-image). Sinh xong chuyển đường dẫn tuyệt đối của ảnh gốc cho Step 5.

### Step 5: Xuất kích thước tải lên cho nền tảng (khi nền tảng quy định pixel cố định)

Khi nền tảng có quy định pixel cố định (ví dụ `600×800`), hãy **cắt giữa + thu phóng** ảnh gốc về đúng kích thước đó để giữ tỉ lệ hình, giữ lại ảnh gốc và lưu thêm bản có hậu tố `-upload`. Điền `SRC` bằng đường dẫn tuyệt đối của ảnh gốc từ Step 4, điền `TARGET` bằng kích thước tải lên đã chốt ở Step 1, không phụ thuộc biến tạm của shell trước:

```bash
SRC='<đường dẫn tuyệt đối ảnh gốc từ Step 4>'
TARGET='<kích thước tải lên nền tảng đã chốt ở Step 1; để trống nếu không có>'
[ -f "$SRC" ] || { echo "Không tìm thấy ảnh bìa gốc: $SRC" >&2; exit 1; }
if [ -n "$TARGET" ] && [ -f "$SRC" ]; then
  TARGET_NORM=$(printf '%s' "$TARGET" | sed 's/[×X]/x/g')
  case "$TARGET_NORM" in [0-9]*x[0-9]*) ;; *) echo "Kích thước tải lên không hợp lệ: $TARGET (cần dạng như 600x800)" >&2; exit 1 ;; esac
  UP="${SRC%.png}-upload.png"; W="${TARGET_NORM%x*}"; H="${TARGET_NORM#*x}"
  case "$W$H" in *[!0-9]*) echo "Kích thước tải lên không hợp lệ: $TARGET (cần dạng như 600x800)" >&2; exit 1 ;; esac
  if command -v magick >/dev/null 2>&1; then M=magick
  elif command -v convert >/dev/null 2>&1; then M=convert; else M=""; fi
  if [ -n "$M" ]; then
    "$M" "$SRC" -resize "${W}x${H}^" -gravity center -extent "${W}x${H}" "$UP"  # thu phóng phủ kín rồi cắt giữa
  elif command -v sips >/dev/null 2>&1; then
    cp "$SRC" "$UP"
    sw=$(sips -g pixelWidth "$UP" | awk '/pixelWidth/{print $NF}')
    sh=$(sips -g pixelHeight "$UP" | awk '/pixelHeight/{print $NF}')
    if [ $((sw*H)) -ge $((sh*W)) ]; then sips --resampleHeight "$H" "$UP" >/dev/null
    else sips --resampleWidth "$W" "$UP" >/dev/null; fi
    sips -c "$H" "$W" "$UP" >/dev/null   # sips -c nhận Cao Rộng, cắt giữa
  else
    echo "Không có magick/convert/sips, bỏ qua bước cắt; hãy tự cắt giữa + thu phóng $SRC về $TARGET trước khi tải lên" >&2
  fi
  [ -f "$UP" ] && file "$UP"
fi
```

> Vùng an toàn ở giữa trong prompt giúp giảm rủi ro bị cắt chữ; sau khi xuất file vẫn cần kiểm tra lại theo Step 6 xem tên sách và bút danh có còn nguyên vẹn không.

### Step 6: Kiểm tra chất lượng + lặp chỉnh sửa

| Hạng mục kiểm tra | Tiêu chuẩn |
|:---|:---|
| Hiển thị chữ | Tên sách, bút danh rõ ràng dễ đọc, dấu tiếng Việt chính xác, phông chữ hợp thể loại |
| Khớp thể loại | Phong cách thị giác đồng nhất với thể loại của sách |
| Bố cục hợp lý | Chủ thể nổi bật, chữ không che mất chi tiết cốt lõi |
| Phù hợp nền tảng | Đúng phong cách ảnh bìa của nền tảng mục tiêu |
| Kích thước nền tảng | Tỉ lệ khớp nền tảng; sau khi thu phóng về kích thước tải lên, tên sách và bút danh hiển thị trọn vẹn, không bị xén |

Nếu chưa đạt hoặc tác giả muốn điều chỉnh, có thể đổi bố cục, tông màu, phông chữ hoặc phong cách nền tảng để xuất lại; nếu chữ có dấu phức tạp hoặc từ hiếm bị lỗi nét nhiều lần, có thể hỏi ý kiến tác giả xuất nền không chữ trước rồi tự chèn chữ sau.

Khi bàn giao cho tác giả hãy dùng mẫu dưới đây; không dán lệnh shell, biến môi trường hay log lỗi API cho tác giả; khi thất bại chỉ nêu một câu về nguyên nhân và cách khắc phục (ví dụ: "Giao diện sinh ảnh chưa được cấu hình, cần thiết lập API Key trước"):

<!-- author-report -->
```md
Ảnh bìa đã xong: `{đường dẫn ảnh bìa}`{; bản tải lên {nền tảng} ({kích thước tải lên}): `{đường dẫn bản tải lên}`}
Ý tưởng bản này: {bố cục + tông màu + phông chữ tên sách, một câu}
Nếu muốn chỉnh tiếp có thể nói: {2-3 hướng cụ thể, ví dụ "đổi sang cận cảnh nhân vật", "chuyển tên sách sang nét bút lông"}
```

---
paths:
  - "**/chuong/**"
---

# Quy tắc định dạng truyện (Story Format Rules)

Quy phạm định dạng chính văn. Góc nhìn, cách đặt hội thoại và độ dài đoạn văn tuân theo yêu cầu của tác giả cùng văn phong bộ truyện (`thiet-lap/van-phong.md`, không có thì theo yêu cầu hiện tại); tiêu đề, xuống dòng vẫn tuân theo định dạng bên dưới. Không lấy số đoạn hay số từ cố định làm tiêu chuẩn.

## Tuyệt đối cấm

1. **Cấm chia đoạn máy móc hoặc toàn bài đều là đoạn khổng lồ**: truyện dài ngắt đoạn tự nhiên theo đơn vị kịch tính, thường là 1–3 câu trần thuật liền mạch phối với lời thoại ngắn độc lập và câu lẻ cực ngắn, nhịp thở đan xen; đừng chặt vụn hành động liên tiếp thành từng dòng ngắn đều chằn chặn, cũng đừng nhồi nhét nhiều hành động, manh mối, đổi hướng ánh nhìn vào một bức tường chữ lớn. Chuỗi suy luận trọn vẹn, áp lực bầu không khí, chuỗi biến đổi cảm xúc có thể giữ đoạn hơi dài hơn.
2. **Mặc định không để dòng trống giữa các đoạn**: giữa các đoạn liền kề trong chính văn mặc định chỉ dùng một ký tự xuống dòng `\n`, không tự ý thêm dòng trống thừa `\n\n` (chỉ giữ khi có quy phạm nền tảng hoặc chủ ý chừa khoảng trắng chuyển cảnh).
3. **Tránh nhãn hội thoại máy móc**: thay các nhãn tần suất cao hoặc công thức ("anh ta nói", "cô ta đáp", "hắn cười nói") bằng ngữ cảnh hoặc hành động có hệ quả, đừng cố nhét tiểu tác như nâng ly trà, nhướn mày chỉ để tránh nhãn; từ "nói" bình thường dùng tần suất thấp có thể giữ.
4. **Cấm chồng chất đoạn miêu tả dài**: miêu tả phải xen kẽ hành động, hội thoại hoặc thông tin mới, không chồng liên tiếp các đoạn miêu tả thuần túy.
5. **Tuân thủ quy ước góc nhìn**: trong cùng một phân cảnh hãy neo chặt góc nhìn hiện tại, không nhảy loạn vào nội tâm nhiều người khi không có tác nhân; chuyển cảnh độc lập (như cắt cứng cảnh `...`) sang góc nhìn đối thủ / nhân vật lớn / người yêu thực hiện theo thiết lập và thể loại của bộ truyện.
6. **Cấm mật độ chủ ngữ quá dày**: trong cùng một chuỗi hành động, đừng lặp tên nhân vật chính không cần thiết ở các câu/đoạn liên tiếp; gọi rõ tên ở đầu đoạn hoặc khi đặt lại chủ ngữ, giữa đoạn dùng đại từ / nối hành động / lược bỏ hợp lý, đến bước ngoặt then chốt lại gọi rõ tên.

## Quy phạm định dạng

- Hội thoại đứng riêng một dòng, hành động tiếp nối đặt trước hoặc sau lời nói của cùng nhân vật; khi dấu ngoặc kép chưa quy định khác thì mặc định dùng ngoặc kép chuẩn tiếng Việt `"..."` (bên trong lồng `'...'`), thống nhất toàn truyện
- Chia đoạn theo đơn vị kịch tính, ống kính, cảm xúc hoặc hành động
- Tiêu đề chương tuân theo định dạng sẵn có của dự án, khi chưa chỉ định thì dùng `## Chương X: Tên chương`, sau tiêu đề giữ một dòng trống Markdown
- Trong chính văn không dùng `---`, đường kẻ ngang hoặc dòng trống thừa

## Ví dụ

### Đúng — Ngắt đoạn tự nhiên theo đơn vị kịch tính
```
Hứa Thanh Hòa giơ tay, linh lực từ đầu ngón tay trào ra, kết giới trước mặt liền nứt một đường mảnh, ánh sáng vỡ lan rộng như mạng nhện.
Cô cắn chặt răng dồn thêm sức, cả cánh tay bắt đầu run lên.
```
Hành động liên tiếp và biến đổi tức thời gộp đoạn tự nhiên, điểm rơi cảm xúc hoặc nhịp mới xuống dòng riêng, giữa hai đoạn chỉ có một `\n`.

### Sai — Nhồi nhiều nhịp vào một đoạn
```
Hứa Thanh Hòa giơ tay linh lực từ đầu ngón tay trào ra kết giới trước mặt xuất hiện một vết nứt đường vỡ lan rộng như mạng nhện cô cắn chặt răng dồn thêm sức cả cánh tay bắt đầu run lên cuối cùng kết giới ầm ầm vỡ nát mảnh vỡ bắn tung tóe khắp nơi.
```
Cùng một đoạn trộn lẫn nhiều hành động, manh mối và kết quả, độc giả không có chỗ ngừng lại ở biến đổi then chốt.

### Đúng — Dẫn hội thoại bằng hành động
```
Hứa Thanh Hòa đặt mạnh chén trà lên bàn.
"Anh rốt cuộc muốn nói gì?"
Chu Tự Bạch không đáp, chỉ nhìn ra ngoài cửa sổ.
```
Dẫn hội thoại thông qua hành động và ngữ cảnh, tránh nhãn công thức tần suất cao.

### Sai — Chồng chất nhãn hội thoại
```
Hứa Thanh Hòa đặt mạnh chén trà lên bàn.
Cô nói: "Anh rốt cuộc muốn nói gì?"
Chu Tự Bạch không đáp, anh khẽ thở dài nói chỉ nhìn ra ngoài cửa sổ.
```
Trong cùng đoạn dùng liên tiếp các nhãn công thức "nói", "thở dài nói", nên thay bằng hành động.

### Đúng — Không có dòng trống thừa sau tiêu đề chương
```
## Chương 2: Dòng chảy ngầm

Khi Chu Tự Bạch đẩy cửa bước vào, trong phòng đã ngồi sẵn ba người.
Hứa Thanh Hòa ngồi ở góc trong cùng, tay nắm một mảnh giấy.
```
Giữa tiêu đề chương `##` và chính văn chỉ có một dòng trống (do render Markdown cần), giữa các đoạn chính văn không có dòng trống.

### Sai — Dòng trống thừa giữa các đoạn
```
## Chương 2: Dòng chảy ngầm


Khi Chu Tự Bạch đẩy cửa bước vào, trong phòng đã ngồi sẵn ba người.


Hứa Thanh Hòa ngồi ở góc trong cùng, tay nắm một mảnh giấy.
```
Xuất hiện dòng trống thừa giữa các đoạn (xuống dòng liên tiếp `\n\n`), phá vỡ nhịp gọn gàng.

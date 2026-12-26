---
paths:
  - "**/thiet-lap/**"
  - "**/dan-y/**"
  - "**/theo-doi/**"
---

# Quy tắc nhất quán cốt truyện (Story Consistency Rules)

Khi sửa thiết lập, dàn ý và theo dõi, hãy tuân thủ các quy tắc sau.

## Quy tắc

1. **Thay đổi thiết lập bắt buộc kiểm tra `theo-doi/`**: khi sửa bất kỳ thiết lập nhân vật hay quy tắc thế giới nào, bắt buộc chạy `tracking_commit.js check`, xác nhận `_tracking-state.json` khớp với toàn bộ các tệp theo dõi tự sinh, rồi đối chiếu bảng phục bút hiện tại, ảnh chụp nhân vật liên quan cùng dòng thời gian tác giả/độc giả để đảm bảo thay đổi không tạo mâu thuẫn hay lộ trước bí mật.

2. **Thêm nhân vật chính mới bắt buộc lập hồ sơ độc lập**: mỗi nhân vật chính phải có tệp thiết lập riêng, và cập nhật `thiet-lap/quan-he.md` (nếu có).

3. **Thay đổi dòng thời gian bắt buộc đi qua giao dịch**: nếu chỉnh sửa đụng đến trình tự thời gian, sự thật khách quan hoặc nhận thức của độc giả, bắt buộc cập nhật sự kiện trong giao dịch `mode=revision` của chương tương ứng; công cụ sẽ sinh thống nhất `su-that-tac-gia.md` và `doc-gia-da-biet.md`.

4. **Thay đổi thiết lập chỉ commit một lần giao dịch ngữ nghĩa**: phán quyết có hiệu lực vĩnh viễn ghi vào `delta.constraints` của giao dịch cùng `context.long_term_constraints` đầy đủ hiện tại (ràng buộc dài hạn đã trả thưởng hoặc hết hiệu lực thì cho nghỉ hưu trong giao dịch `mode=revision` qua `delta.retired_context_items`); cam kết bắt buộc trả thưởng chương sau ghi vào `delta.next_chapter_commitments`. Công cụ phụ trách sinh phần tăng trưởng gọn nhẹ và thẻ ngữ cảnh viết tiếp (cố định 7 mục). Không được sửa trực tiếp `nhat-ky-chuong/`, `ngu-canh.md`, ảnh chụp nhân vật, bảng phục bút, chế độ xem dòng thời gian hay bản tóm tắt.

5. **Kiểm tra nhất quán bắt buộc dùng công cụ Grep tìm kiếm xuyên nền tảng** (không phụ thuộc lệnh shell Unix `grep`):
   - Thuộc tính nhân vật: tìm tên nhân vật và từ khóa thuộc tính trong `thiet-lap/`, `chuong/`
   - Dòng thời gian: tìm `ngày thứ.*|.*ngày sau|qua.*giờ` trong `chuong/`, rồi đối chiếu `theo-doi/dong-thoi-gian/su-that-tac-gia.md` và `doc-gia-da-biet.md`
   - Hệ thống sức mạnh: tìm từ khóa hệ thống trong `thiet-lap/`, `chuong/`
   - Trạng thái phục bút: tìm `F[0-9]` trong `theo-doi/phuc-but.md`

## Ví dụ

### Đúng
```
Sau khi chỉnh sửa chương N có liên quan tới phục bút đã gài và quyết định nhân vật:
1. Kiểm tra phục bút bị ảnh hưởng (như F012), ảnh chụp nhân vật liên quan và sự kiện dòng thời gian chương N
2. Dựng giao dịch `mode=revision` cho chương N, cập nhật đồng bộ sự thật chính văn và trạng thái nhân vật sau chỉnh sửa
3. Sự thật tác giả có thể giữ sắp xếp hậu trường chưa hé lộ; góc nhìn độc giả chỉ giữ kết luận đã công khai tính đến chương hiện tại
4. Sau khi commit chạy `tracking_commit.js check`, xác nhận phần tăng trưởng từng chương, ảnh chụp nhân vật, phục bút và hai dòng thời gian nhất quán với nhau
```

### Sai
```
Nối trực tiếp mục trùng lặp vào cuối `phuc-but.md`, đồng thời sửa tay `su-that-tac-gia.md`, `doc-gia-da-biet.md` và `ngu-canh.md`.
Hậu quả: cùng một phục bút xuất hiện nhiều "trạng thái hiện tại", góc nhìn độc giả lộ trước sự thật chưa công khai, và điểm kiểm tra không nhận diện được tệp theo dõi dẫn xuất đã bị lệch.
```

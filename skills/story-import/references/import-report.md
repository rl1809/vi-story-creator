# Giai đoạn báo cáo và kích hoạt

Phase 5 chỉ đọc file này và nhật ký nhập (`{thu-muc-sach}/.story/work/nhat-ky-nhap.md`), không đọc lại quy tắc di chuyển cấu trúc.

## Step 1: Tự kiểm tra chốt sổ

Chưa đạt thì quay lại giai đoạn tương ứng để sửa trước:
- Các mục tiến độ trước đó trong nhật ký nhập đều đã được đánh dấu (truyện ngắn bỏ qua dàn ý chi tiết và theo dõi).
- **Truyện dài**: số chương trong `chuong/` = số chương nhập; mỗi chương đều có `dan-y/dan-y-chuong-XXX.md` và chạy toàn lượng `node {story-import skill root}/scripts/check-outline-contract.js --json {thu-muc-sach}/dan-y/dan-y-chuong-*.md` không có `hard_failures`; chạy `node {story-import skill root}/scripts/tracking_commit.js check --project {thu-muc-sach}` không có `drift_warnings`; truyện không có ranh giới tập đã xác nhận cách chia tập; `kho-phan-tich/{ten-sach-nhap}/` chưa bị sao chép vào `doi-chieu/`.
- **Truyện ngắn**: đủ `ban-thao.md`, `thiet-lap.md`, `dan-y-phan.md`, chưa tạo `theo-doi/`, `dan-y/`, `chuong/`.

## Step 2: Báo cáo hoàn tất nhập truyện

Chỉ báo cáo bằng ngôn ngữ tự nhiên, dễ hiểu: kết quả đạt được, tối đa 5 mục cụ thể cần tác giả kiểm tra/chốt lại và câu lệnh bước tiếp theo; không ghi tên script, tên trường kỹ thuật hay kết quả kiểm tra máy; mã số chỉ xuất hiện kèm mô tả câu chuyện (ví dụ "lai lịch miếng ngọc bội (F003)"). Nếu từng có hạ cấp trợ lý hoặc nhắc phiên bản thì lướt qua bằng một câu dễ hiểu.

**Truyện dài**:

<!-- author-report -->
```md
=== Đã nhập xong "{ten-sach-nhap}" ===
Đã đưa vào: Chương 1–{N}, khoảng {Y} từ{; bản nháp dở Chương {N+1} theo lựa chọn của bạn sẽ {viết tiếp từ chỗ dở | bổ sung xong trước}}. Dự án nằm ở `{thu-muc-du-an}`.

Tôi đã sắp xếp lại:
- Nhân vật: {M} hồ sơ nhân vật, tình cảnh hiện tại tính đến Chương {N} của các tuyến nhân vật chính đã được ghi lại (ví dụ "{nhân vật}: {một câu hiện trạng}")
- Dàn ý và thiết lập: dàn ý toàn truyện, {V} dàn ý tập, dàn ý chi tiết từng chương, {số tài liệu} tài liệu thế giới quan
- Tuyến chưa thu và dòng thời gian: {K} phục bút chưa thu (ví dụ "{mô tả}"); sự thật tác giả biết và thông tin độc giả đã biết được tách riêng để tránh lộ bí mật sớm
- Văn phong và đối chiếu: văn phong {đã lưu thành thiết lập của truyện | chưa lưu}; truyện đối chiếu {chưa gắn | đã kết nối "{ten-sach-doi-chieu}" | bất thường và cách xử lý}

Nhờ bạn kiểm tra:
1. {Câu hỏi cụ thể, ví dụ "Áo đen ở Chương 5 và người đánh xe ở Chương 2 có phải cùng một người không?"}
2. {Có phục bút nào chưa thu bị sót không?}

Cần bạn quyết định: {chỉ liệt kê các mục chưa chốt}
Bước tiếp theo: {Chưa hoàn thành: chạy `$story-long-write` bổ sung phần dàn ý tập tiếp theo từ Chương {N+1}, rồi mới viết Chương {N+1} | Đã hoàn thành: nhắn "đánh giá giúp tôi"}.
```

**Truyện ngắn**:

<!-- author-report -->
```md
=== Đã nhập xong "{ten-sach-nhap}" ===
Đã đưa vào: toàn văn khoảng {Y} từ, gồm {N} phần. Dự án nằm ở `{thu-muc-du-an}`.

Tôi đã sắp xếp lại:
- Thiết lập: điểm bán cốt lõi, bản nháp lời dẫn, nhãn nhân vật, thói quen ngắt đoạn và đối thoại, hướng thanh toán mâu thuẫn
- Dàn ý từng phần: {N} phần, mỗi phần đã tách rõ nhịp đẩy tiến cụ thể
- Truyện đối chiếu: {chưa gắn | đã kết nối "{ten-sach-doi-chieu}" | bất thường và cách xử lý}

Nhờ bạn kiểm tra:
1. {Câu hỏi cốt truyện then chốt được gắn nhãn [Cần bổ sung]}
2. {Có manh mối nào đặt trước cú lật/vả mặt cốt lõi bị bỏ sót không?}

Bước tiếp theo: {Chưa hoàn thành: chạy `$story-short-write` nhắn "bổ sung ý tưởng", chốt trước các mục cần bổ sung (chọn mô-típ, bố cục các phần sau, điểm khóa trả phí) rồi viết tiếp từ Phần {N+1} | Đã hoàn thành: nhắn "đánh giá giúp tôi"}.
```

## Step 3: Kích hoạt dự án

- Trỏ `.active-book` về thư mục `{ten-sach-nhap}`, đánh dấu "Báo cáo và kích hoạt" trong nhật ký nhập.
- Xác nhận thư mục được skill viết nhận diện được (truyện dài: `chuong/` + `dan-y/`; truyện ngắn: `ban-thao.md` + `thiet-lap.md` + `dan-y-phan.md`).
- Kiểm tra tùy chọn: nếu môi trường hiện tại có `story-explorer`, có thể giao kiểm tra chéo (Prompt: `Thư mục dự án: {dir}\nLoại truy vấn: progress\nTham số truy vấn: xác minh nhập truyện`).

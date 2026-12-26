---
paths:
  - "**/thiet-lap/**"
---

# Quy tắc tự sự truyện (Story Narrative Rules)

Các quy tắc sau dùng khi thêm mới hoặc chỉnh sửa thiết lập.

## Quy tắc

1. **Ranh giới quy tắc thế giới quan rõ ràng**: những việc "có thể" và "không thể" của hệ thống sức mạnh, quy tắc xã hội v.v. bắt buộc ghi rõ trong tệp thiết lập, và tuân thủ nhất quán trong chính văn (grep chéo khi đổi thiết lập và commit giao dịch theo dõi thực hiện theo `story-consistency.md`).

2. **Hồi hộp bắt buộc có "đáp án thật" được ghi thành văn bản**: mỗi điểm hồi hộp / bí ẩn đã gài bắt buộc ghi lại đáp án thật trong tài liệu (truyện dài ghi vào `theo-doi/` hoặc `thiet-lap/`, truyện ngắn ghi vào `thiet-lap.md`).

3. **Động cơ và quan hệ nhân vật tự nhất quán bên trong**: hành vi nhân vật bắt buộc phù hợp động cơ đã thiết lập, sự thay đổi quan hệ nhân vật bắt buộc có sự kiện kích hoạt hợp lý.

## Ví dụ

### Đúng — Điểm hồi hộp có đáp án thật được ghi thành văn bản
```
Chính văn chương 15 viết: chiếc gương cổ trong mật thất phản chiếu khuôn mặt của một người xa lạ.
Đăng ký giao dịch chương này: `foreshadow_changes` gài F012 (người lạ trong gương cổ, gài chương 15, dự kiến thu hồi chương 38);
Sự thật phía tác giả "là hình chiếu tàn dư ký ức kiếp trước của nhân vật chính" ghi vào `timeline_events.objective_fact` (tự động ghi vào `dong-thoi-gian/su-that-tac-gia.md`),
hoặc thiết lập dài hạn ghi vào `thiet-lap/`. `phuc-but.md` là góc nhìn trạng thái hiện tại do công cụ render, không có cột "đáp án thật", không sửa tay.
```
Điểm hồi hộp sáng tác đều có đáp án thật và kế hoạch thu hồi lưu lại trong tài liệu phía tác giả.

### Sai — Điểm hồi hộp không có bản ghi tài liệu
```
Chính văn chương 15 viết: chiếc gương cổ trong mật thất phản chiếu khuôn mặt của một người xa lạ.
Trong `theo-doi/phuc-but.md` không có bất kỳ bản ghi nào.
Khi viết đến chương 40, chính văn về sau bỏ quên điểm hồi hộp này, hoặc đưa ra lời giải thích mâu thuẫn với bản ghi theo dõi sẵn có.
```
Điểm hồi hộp không ghi tài liệu rất dễ bị quên hoặc tự mâu thuẫn.

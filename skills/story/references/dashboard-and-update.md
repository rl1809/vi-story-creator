# Bàn làm việc Dashboard và cập nhật phiên bản

File này được đọc khi người dùng yêu cầu khởi động bàn làm việc Dashboard hoặc kiểm tra cập nhật phiên bản.

## Bàn làm việc Dashboard

Khi người dùng chạy `$story dashboard` (hoặc `/story dashboard`), hay yêu cầu rõ ràng mở bàn làm việc, duyệt file dự án, hãy khởi chạy Dashboard cục bộ:

1. Mặc định dùng **thư mục làm việc hiện tại**; nếu người dùng chỉ định rõ một thư mục khác thì dùng thư mục đó sau khi xác nhận thư mục tồn tại.
2. Định vị `scripts/dashboard-server.mjs` từ thư mục skill `story` đang được tải; không gán cứng đường dẫn repo, đường dẫn skill toàn cục hay thư mục home của người dùng.
3. Sau khi xác nhận `node` khả dụng, chạy dưới dạng tiến trình dài hạn:

   ```bash
   node "<story-skill-dir>/scripts/dashboard-server.mjs" --root "<workspace>" --open
   ```

4. Chờ đầu ra hiển thị địa chỉ cục bộ (local URL) rồi gửi đầy đủ URL cho người dùng. Khi công cụ hỗ trợ tiến trình nền/PTY thì giữ cho dịch vụ tiếp tục chạy; không tự mở được trình duyệt không tính là lỗi, vẫn trả về URL có thể bấm được.
5. Dashboard mặc định chỉ lắng nghe `127.0.0.1`. Không chủ động thêm `--allow-network`, không phơi vùng làm việc ra mạng LAN hoặc Internet công cộng.

Việc nhận diện dự án trong bàn làm việc do `dashboard-server.mjs` thực hiện (nhận diện `kho-phan-tich/{ten-sach}/` và bản cũ `kho-phan-tich-{ten-sach}/`; truyện dài chứa bất kỳ thư mục con thông thường nào trong `chuong/`, `dan-y/`, `thiet-lap/`, `theo-doi/`; truyện ngắn chứa `ban-thao.md` kèm `dan-y-phan.md`/`thiet-lap.md`, hoặc chứa đồng thời `thiet-lap.md` và `dan-y-phan.md`; bỏ qua symlink và thư mục chỉ có một file). Giao diện trình duyệt hỗ trợ chỉnh sửa `.md`/`.txt`/`.json`/`.yaml`/`.yml`/`.toml`, đồng thời kiểm tra phiên bản nội dung file trước khi lưu và xóa để tránh ghi đè thay đổi từ bên ngoài.

Khi dừng dịch vụ chỉ cần tắt tiến trình Node tương ứng. Nếu người dùng chỉ hỏi cách dùng, không khởi chạy thay mà hướng dẫn gọi `$story dashboard` (thay tiền tố theo host tương ứng).

## Kiểm tra cập nhật phiên bản

Thực hiện khi người dùng hỏi "có bản mới chưa", "kiểm tra cập nhật", "nâng cấp". **Luôn báo số phiên bản trước; có cài đặt hay không là do người dùng quyết định.**

1. **Phiên bản hiện tại**: đọc file `VERSION` cùng thư mục với skill này; nếu thiếu thì coi như chưa rõ. Nếu skill này nằm trong dự án viết (như `skills/`, `.agents/skills/`, `.zcode/skills/`), phiên bản đọc được là phiên bản bản sao trong dự án.
2. **Phiên bản mới nhất**: ưu tiên chạy `gh release view --json tagName,name,url -R rl1809/vi-story-creator` để lấy `tagName`; nếu không có `gh` thì dùng `curl -fsSL --max-time 5 https://api.github.com/repos/rl1809/vi-story-creator/releases/latest` để lấy `.tag_name` (`jq` hoặc `grep`). Không lấy được thì báo: "Tạm thời chưa kéo được phiên bản mới nhất, bạn có thể xem thủ công tại [Releases](https://github.com/rl1809/vi-story-creator/releases)", không báo lỗi.
3. **So sánh**: nếu biết phiên bản hiện tại, bỏ tiền tố `v` và so sánh theo semver (`major.minor.patch`); nếu không biết thì chỉ hiển thị bản ổn định mới nhất, không kết luận đã mới nhất hay chưa. `gh release` mặc định lấy bản ổn định mới nhất, không gồm pre-release.
4. **Thông báo**:
   - Đã mới nhất → "Đã là phiên bản mới nhất vX.Y.Z".
   - Có bản mới hoặc chưa rõ bản hiện tại → hiển thị phiên bản đã biết kèm [Releases](https://github.com/rl1809/vi-story-creator/releases) / [CHANGELOG](https://github.com/rl1809/vi-story-creator/blob/main/CHANGELOG.md), kèm điểm chính từ release notes nếu có, rồi dùng cách hỏi của host để hỏi "Cập nhật ngay bây giờ không?". Nếu người dùng chọn để sau thì không động vào gì và nhắc có thể quay lại bất cứ lúc nào.
5. **Cập nhật** (sau khi người dùng đồng ý): xác định cách cài theo vị trí thư mục của skill này:
   - Thư mục plugin (đường dẫn chứa `plugins/`): Claude Code chạy `claude plugin marketplace update vi-story-creator-skills` rồi chạy `claude plugin update vi-story-creator@vi-story-creator-skills`, khởi động lại để có hiệu lực; ZCode làm mới chợ plugin trong Plugin Management rồi cập nhật `vi-story-creator`.
   - Cài qua `npx skills` (toàn cục hoặc thư mục hiện tại): chạy lại `npx skills add vi-story-creator -y -g` (nếu cài ở thư mục hiện tại thì bỏ `-g`).
   - Cách cài khác (ví dụ ClawHub): cài lại bản mới nhất theo đúng phương thức ban đầu.
   - Bản sao bên trong dự án viết: cập nhật gói cài theo cách tương ứng ở trên trước, rồi dùng bản mới chạy `$story-setup` tại thư mục gốc dự án để đồng bộ bản sao; OpenClaw, Reasonix và chế độ file thông thường cần chép đè thủ công 14 thư mục skill dưới `skills/` của dự án từ gói mới.

   Sau khi cập nhật xong hãy nhắc: các dự án đã triển khai cần chạy lại `$story-setup` ở thư mục gốc dự án để đồng bộ hooks, agents và tài liệu tham khảo, sau đó **mở một phiên hội thoại mới** thì các trợ lý viết lách mới được tải lại.

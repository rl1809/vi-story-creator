---
name: browser-cdp
description: "Sử dụng skill này khi cần điều khiển trình duyệt Chrome thông qua CDP (Chrome DevTools Protocol) để tái sử dụng phiên đăng nhập sẵn có. Bao gồm: khởi chạy Chrome ở chế độ gỡ lỗi, mở URL, chờ tải trang, thực thi JavaScript, chụp snapshot và trích xuất auth token. Cụm từ kích hoạt: browser automation, CDP, agent-browser, thao tác trình duyệt, điều khiển trình duyệt, Chrome CDP, tái sử dụng phiên đăng nhập, extract token from browser."
metadata: {"openclaw":{"requires":{"bins":["agent-browser"]},"source":"https://github.com/rl1809/vi-story-creator"}}
---
# Công cụ thao tác Browser CDP

Kết nối tới Chrome thông qua CDP (Chrome DevTools Protocol) để tái sử dụng trạng thái đăng nhập và thực hiện các thao tác trên trình duyệt.

## Điều kiện tiên quyết

- macOS / Linux / Windows (thử nghiệm), đã cài đặt và từng sử dụng Google Chrome, hồ sơ nguồn (source profile) đã tồn tại
- Node.js 20+
- Đã cài đặt `agent-browser`: `npm install -g agent-browser`

> Khi khởi chạy hoặc tạo lại phiên, nếu cần kết thúc tiến trình Chrome đang chạy, phải xin phép người dùng theo quy trình bên dưới trước; các tab hoặc bản nháp chưa lưu có thể bị mất.

---

## Quy trình khởi chạy (luôn thực hiện theo đúng thứ tự này)

Trong phần dưới, `{SKILL_DIR}` là thư mục chứa skill này (`browser-cdp`).

**Bước 1: Kiểm tra trạng thái hiện tại (không gây tác dụng phụ)**

```bash
node {SKILL_DIR}/scripts/setup-cdp-chrome.js 9222 --detect-only
```

Đầu ra chứa `CDP_STATUS=ready` (kèm `CDP_URL`, `BROWSER`) hoặc `CDP_STATUS=needs-setup` (kèm `CHROME_INSTALLED=no` hoặc `CHROME_RUNNING=yes/no` và `CHROME_PID_COUNT`).

**Bước 2: Rẽ nhánh theo kết quả kiểm tra**

- `CDP_STATUS=needs-setup` và `CHROME_INSTALLED=no` → Không tìm thấy Chrome trên máy; hãy báo người dùng cài đặt và đăng nhập các trang cần thiết một lần trước, không chạy setup.
- `CDP_STATUS=ready` và lần này chỉ cần kết nối → Dùng trực tiếp `agent-browser --cdp 9222 ...`, **không chạy setup**.
- Có yêu cầu rõ ràng `--reset` / `--profile` → Dù đã ready vẫn chạy dựng lại hồ sơ, xử lý theo mục "Khi cần kết thúc Chrome" bên dưới.
- `CDP_STATUS=needs-setup` và `CHROME_RUNNING=no` → Khởi chạy an toàn:
  ```bash
  node {SKILL_DIR}/scripts/setup-cdp-chrome.js 9222 --yes
  ```
- `CDP_STATUS=needs-setup` và `CHROME_RUNNING=yes` → Xử lý theo mục "Khi cần kết thúc Chrome" bên dưới.

**Khi cần kết thúc Chrome (quy trình xin đồng ý)**: Mọi lệnh sẽ tắt Chrome đang chạy (khởi chạy khi Chrome đang mở, `--reset`, truyền tường minh `--profile`) đều phải đi qua 3 bước sau:

1. Chạy thử một lần với các tùy chọn dự kiến kèm `--dry-run` để xem có bao nhiêu tiến trình Chrome sẽ bị kết thúc;
2. Thông báo cho người dùng biết sẽ tắt N tiến trình Chrome, các tab hoặc bản nháp chưa lưu có thể bị mất, và hỏi có tiếp tục không;
3. Sau khi người dùng đồng ý, bỏ `--dry-run`, thêm `--yes` rồi chạy lại; nếu người dùng từ chối thì hủy thao tác tự động hóa lần này.

Trong môi trường không phải TTY, khi Chrome đang chạy mà không truyền `--yes`, script sẽ thoát với mã 3 và báo `NEEDS_CONSENT: ...` rồi dừng lại. Chỉ chạy lại sau khi đã nhận được sự đồng ý, không tự động thêm `--yes`.

**Đổi cổng (port)**: Khi cổng 9222 đang bị chương trình khác chiếm dụng, có thể chuyển sang cổng khác (ví dụ 9333), sau đó toàn bộ lệnh `agent-browser --cdp` đều dùng cùng cổng đó, script quét bảng xếp hạng thêm `--port 9333`, trợ lý tra cứu tài liệu truyền `cdp_port: 9333`.

---

## Các tùy chọn của script khởi chạy

| Tùy chọn | Giải thích |
|---|---|
| `--detect-only` | Chỉ dò trạng thái, không thay đổi gì |
| `--yes` | Đã xin phép người dùng, bỏ qua lời nhắc tương tác |
| `--reset` | Xóa sạch `~/chrome-debug-profile` trước khi khởi chạy (dùng khi phiên đăng nhập hết hạn) |
| `--profile <name>` | Chỉ định profile nguồn (mặc định `Default`, ví dụ `"Profile 1"`); truyền tường minh sẽ dựng lại |
| `--dry-run` | In các bước sẽ thực hiện nhưng không chạy thật |

Mã thoát: `0` thành công / `1` lỗi chung / `2` sai tham số hoặc người dùng từ chối (TTY) / `3` cần sự đồng ý nhưng thiếu `--yes`.

---

## Các thao tác thường dùng

```bash
# Mở trang và chờ tải
agent-browser --cdp 9222 open "<URL>"
agent-browser --cdp 9222 wait 3000

# Trích xuất văn bản trang hoặc Auth Token (xác nhận vị trí lưu thực tế theo từng trang)
agent-browser --cdp 9222 eval 'document.body.innerText.substring(0, 8000)'
agent-browser --cdp 9222 eval 'localStorage.getItem("token") || document.cookie'

# Tương tác trang (snapshot để lấy tham chiếu phần tử tương tác)
agent-browser --cdp 9222 snapshot -i
agent-browser --cdp 9222 click "<CSS or @e1>"
agent-browser --cdp 9222 type "<sel>" "<text>"

# JS phức tạp (có dấu ngoặc kép / $ / backtick, dùng base64 hoặc --stdin để tránh lỗi escape)
agent-browser --cdp 9222 eval -b "$(echo -n "document.querySelectorAll('a').length" | base64)"
cat <<'EOF' | agent-browser --cdp 9222 eval --stdin
const links = document.querySelectorAll('a');
links.length;
EOF
```

---

## Dừng / Dọn dẹp

- Đóng cửa sổ Chrome debug là được; khi bị treo phải kiểm tra PID của tiến trình debug theo `--user-data-dir` trước rồi mới tắt riêng lẻ, **nghiêm cấm tắt hàng loạt tiến trình theo tên file thực thi của Chrome**:
  - macOS / Linux: `pgrep -af chrome-debug-profile` → `kill -9 {PID}`
  - Windows (PowerShell): `Get-CimInstance Win32_Process | Where-Object CommandLine -like '*chrome-debug-profile*' | Select-Object ProcessId,CommandLine` → `taskkill /F /PID {PID}`
- Phiên đăng nhập hết hạn: chạy `setup-cdp-chrome.js 9222 --reset` theo quy trình xin đồng ý; nếu Chrome 127+ mã hóa không mang sang được Cookie, hãy đăng nhập trực tiếp một lần trong cửa sổ debug (không truyền `--reset` thì phiên sẽ được lưu giữ bền vững).

## Hết thời gian chờ (Timeout) và lỗi thường gặp

Các thao tác tải trang lâu hoặc thu thập hàng loạt cần đặt timeout 30s riêng cho từng trang (macOS mặc định không có GNU `timeout`, dùng Node bọc đa nền tảng sẵn có; trên Linux cũng có thể dùng `timeout 30`):

```bash
node -e 'const {spawnSync}=require("child_process");const r=spawnSync("agent-browser",["--cdp","9222","eval",process.argv[1]],{timeout:30000,stdio:"inherit"});if(r.error?.code==="ETIMEDOUT"){console.error("⏱ Thao tác CDP quá thời gian chờ (30s)");process.exit(124);}process.exit(r.status??1);' "window.location.replace('https://www.qidian.com/rank/')"
```

Nếu bị treo kéo dài, người dùng có thể nhấn `ESC` trong môi trường host để ngắt; khi lỗi thì tiếp tục từ điểm dừng.

| Vấn đề | Cách xử lý |
|---|---|
| `NEEDS_CONSENT` (mã thoát 3) / `--reset` / `--profile` | Đi theo quy trình xin đồng ý: chạy `--dry-run` trước, được đồng ý mới thêm `--yes` |
| `CHROME_INSTALLED=no` hoặc không có profile nguồn | Cài đặt và đăng nhập Chrome một lần; có nhiều profile thì truyền `--profile "Profile 1"` |
| Cổng không lắng nghe / khởi chạy quá 30s | Chạy `--detect-only` để xác nhận; trùng cổng thì đổi cổng và đồng bộ cho các bước sau; profile hỏng thì dùng `--reset` |
| Bị chuyển về trang đăng nhập / `eval` trả về `null` | Dùng `snapshot -i` để thao tác đăng nhập; kiểm tra lại khóa storage, JS phức tạp đổi sang `eval -b` hoặc `--stdin` |

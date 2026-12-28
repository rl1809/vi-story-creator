# vi-story-creator

Với sách dài mới dùng SQLite, đọc [quy trình theo trải nghiệm độc giả](longform/READER.md) trong repo trước khi thiết kế, viết hoặc duyệt chương. Dùng profile-set, finalize-chapter và audit-book. Chọn nhịp và tiêu chí theo từng sách.

**vi-story-creator** là bộ công cụ viết tiểu thuyết mạng hoàn toàn bằng **tiếng Việt**, tối ưu cho **Codex CLI**:
- **14 skills** bao trọn quy trình: khảo sát xu hướng → phân tích truyện mẫu → lập dàn ý & viết chương → khử "mùi AI" tiếng Việt → thẩm định đa góc độ → tạo ảnh bìa & chuẩn bị đăng.
- **62 gói thể loại** (38 truyện dài + 24 truyện ngắn) hoàn toàn bằng tiếng Việt.
- **[Nhịp sảng văn cho truyện dài](longform/README.md#sảng-văn)** tùy chọn trong CLI Python, dùng kèm thể loại nền.
- **Đếm độ dài theo số từ tiếng Việt** (`visible_words_v1`).
- **Bộ lọc khử "mùi AI" bản địa hóa cho tiếng Việt** với biên từ Unicode (`\p{L}\p{N}`).
- **Local Web Dashboard** chạy cục bộ tại `127.0.0.1` (`$story dashboard`), dữ liệu bản thảo không rời khỏi máy bạn.
- **Zero-dependency Node.js 18+** (Python 3 chỉ tùy chọn khi vẽ sơ đồ quan hệ nhân vật).

---

## Cài đặt & Sử dụng với Codex CLI

### 1. Cài 14 skill vào Codex CLI

```bash
# Cài toàn cục (dùng được ở mọi dự án viết)
mkdir -p ~/.codex/skills
ln -sfn /home/nhant/Documents/Personal/vi-story-creator/skills/* ~/.codex/skills/
```

### 2. Khởi tạo dự án truyện mới

Mở Codex CLI ngay trong thư mục dự án truyện rồi chạy:

```text
$story-setup
```

Lệnh này triển khai `AGENTS.md`, 7 custom agents (`.codex/agents/*.toml`), và hooks kiểm tra tự động (`.codex/hooks.json`, `.codex/hooks/`). Sau đó hãy **trust thư mục `.codex/`**, duyệt hooks trong `/hooks`, rồi **mở phiên Codex CLI mới**.

---

## Danh sách 14 skills

### Nhóm dùng hằng ngày (5 skill)
| Skill | Lệnh Codex | Chức năng |
|---|---|---|
| `story-setup` | `$story-setup` | Triển khai hooks, 7 custom agents và `AGENTS.md` |
| `story` | `$story`, `$story dashboard` | Router ngôn ngữ tự nhiên & mở Local Dashboard |
| `story-long-write` | `$story-long-write` | Viết truyện dài (38 gói thể loại, dàn ý, viết chương, tracking nhất quán) |
| `story-short-write` | `$story-short-write` | Viết truyện ngắn (24 gói thể loại, đường cong cảm xúc & twist) |
| `story-deslop` | `$story-deslop` | Quét mẫu câu "mùi AI" tiếng Việt, chuẩn hóa dấu câu & viết lại theo ngữ cảnh |

### Nhóm chuyên sâu (9 skill)
| Skill | Lệnh Codex | Chức năng |
|---|---|---|
| `story-long-analyze` | `$story-long-analyze` | Phân tích chuyên sâu truyện dài |
| `story-short-analyze` | `$story-short-analyze` | Phân tích cấu trúc & thủ pháp truyện ngắn |
| `story-long-scan` | `$story-long-scan` | Tổng hợp & phân tích xu hướng truyện dài |
| `story-short-scan` | `$story-short-scan` | Tổng hợp & phân tích xu hướng truyện ngắn |
| `story-import` | `$story-import` | Nhập bản thảo viết dở để tiếp tục sáng tác |
| `story-review` | `$story-review` | Rà soát phản biện đa góc độ |
| `story-publish` | `$story-publish` | Chuẩn bị hồ sơ đăng truyện |
| `story-cover` | `$story-cover` | Viết prompt / tạo ảnh bìa truyện |
| `browser-cdp` | `$browser-cdp` | Tự động hóa trình duyệt qua CDP |

---

## Cấu trúc quy ước

Xem đầy đủ tại [LOCALIZATION_MAP_VI.md](LOCALIZATION_MAP_VI.md).

## Thư mục `legacy/`

Các script thu thập dữ liệu trang nguồn tiếng Trung cũ được tách riêng trong `legacy/zh-scrapers/`, hoàn toàn nằm ngoài `skills/`.

## Kiểm tra nhanh từ terminal

```bash
node skills/story-deslop/scripts/check-ai-patterns.js --mode=long duong-dan/chuong-001.md
node skills/story-deslop/scripts/check-degeneration.js duong-dan/chuong-001.md
node skills/story-deslop/scripts/normalize-punctuation.js --check duong-dan/chuong-001.md
node skills/story/scripts/dashboard-server.mjs --root /duong-dan/du-an-truyen
```

## Đồng bộ tài nguyên dùng chung

```bash
npm run sync:assets
npm run sync:refs
npm run check:assets
npm run check:refs
```

## Giấy phép
MIT — xem [LICENSE](LICENSE).

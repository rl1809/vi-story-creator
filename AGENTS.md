# Hướng dẫn phát triển `vi-story-creator`

Repo này là bộ công cụ viết tiểu thuyết mạng hoàn toàn bằng tiếng Việt, ưu tiên **Codex CLI**, chạy trên Node.js 18+ zero-dependency.

## Quy ước bắt buộc
1. Mọi tên thư mục/file xuất ra, nhãn dàn ý và tên file 62 gói thể loại phải tuân thủ [`LOCALIZATION_MAP_VI.md`](LOCALIZATION_MAP_VI.md).
2. Giữ tên skill (`story`, `story-setup`, `story-long-write`, ...) và khóa JSON schema kỹ thuật bằng tiếng Anh `kebab-case`/`snake_case`.
3. Không đưa ký tự tiếng Trung vào `skills/`, `scripts/`, hoặc tài liệu chính.
4. Khi sửa bất kỳ nguồn dùng chung nào, chạy:
   - `python3 scripts/sync-shared-assets.py sync`
   - `python3 scripts/shared-references.py sync`
5. Kiểm tra cú pháp sau mỗi thay đổi:
   - `node --check <file>`
   - `python3 -m py_compile <file>`

# Sinh ảnh dự phòng qua API

Chỉ dùng khi không có công cụ sinh ảnh tích hợp sẵn hoặc khi tác giả yêu cầu gọi qua API. GPT-Image-2.6 trả về dữ liệu base64, không truyền `response_format`. Không có ảnh tham khảo thì chạy văn bản sang ảnh (text-to-image); có ảnh tham khảo thì chạy ảnh sang ảnh (image-to-image).

## Biến môi trường

| Biến | Bắt buộc | Mặc định | Giải thích |
|:---|:---:|:---|:---|
| `GPT_IMAGE_API_KEY` | Có | — | API Key của OpenAI hoặc proxy tương thích |
| `GPT_IMAGE_BASE_URL` | | `https://api.openai.com/v1` | Đổi biến này khi dùng proxy tương thích |
| `GPT_IMAGE_MODEL` | | `gpt-image-2.6-sunburst` | Mặc định ưu tiên chất lượng cao và hiển thị chữ chính xác; khi thử nhanh có thể đổi thành `gpt-image-2.6-flare` |
| `GPT_IMAGE_SIZE` | | `1024x1536` | Giao diện chính thức khổ dọc dùng `1024x1536` (tương thích `1024x1024`/`1024x1536`/`1536x1024`/`auto`); ảnh tải lên 3:4 sẽ được cắt xuất ở Step 5 |
| `BOOK_DIR` | Có | — | Thư mục cha của `anh-bia/`, theo vị trí lưu đã xác định ở mục "Thu thập thông tin" |
| `PROMPT` | Có | — | Prompt đầy đủ đã ghép theo mẫu ở Step 3 |
| `REF_IMAGE` | | — | Đường dẫn cục bộ hoặc URL ảnh tham khảo; khi thiết lập biến này sẽ chạy ảnh sang ảnh |

## Văn bản sang ảnh (không có ảnh tham khảo)

```bash
set -euo pipefail
: "${GPT_IMAGE_API_KEY:?Thiếu GPT_IMAGE_API_KEY}" "${PROMPT:?Thiếu PROMPT}" "${BOOK_DIR:?Thiếu BOOK_DIR}"
BASE_URL="${GPT_IMAGE_BASE_URL:-https://api.openai.com/v1}"
MODEL="${GPT_IMAGE_MODEL:-gpt-image-2.6-sunburst}"
SIZE="${GPT_IMAGE_SIZE:-1024x1536}"

mkdir -p "$BOOK_DIR/anh-bia"
i=1; while [ -f "$BOOK_DIR/anh-bia/anh-bia-v${i}.png" ]; do i=$((i+1)); done
OUT="$BOOK_DIR/anh-bia/anh-bia-v${i}.png"
RESP=$(mktemp)
trap 'rm -f "$RESP"' EXIT

# Dùng jq dựng JSON để tránh lỗi escape dấu ngoặc kép/xuống dòng/ký tự Unicode
BODY=$(jq -n --arg m "$MODEL" --arg p "$PROMPT" --arg s "$SIZE" '{model:$m, prompt:$p, size:$s}')

curl -fsS --max-time 180 --retry 2 --retry-delay 5 \
  "$BASE_URL/images/generations" \
  -H "Authorization: Bearer $GPT_IMAGE_API_KEY" \
  -H "Content-Type: application/json" \
  -d "$BODY" > "$RESP"

if jq -e '.error' "$RESP" >/dev/null 2>&1; then jq '.error' "$RESP" >&2; exit 1; fi
# // empty kết hợp -s để tránh trường rỗng ghi ra file PNG giả
jq -er '.data[0].b64_json // empty' "$RESP" | base64 --decode > "$OUT"
[ -s "$OUT" ] || { echo "empty or malformed output: $OUT" >&2; head -c 300 "$RESP" >&2; exit 1; }

printf '%s\n' "$PROMPT" > "${OUT%.png}.prompt.txt"
file "$OUT"; ls -lt "$BOOK_DIR/anh-bia/"
```

## Ảnh sang ảnh (có ảnh tham khảo)

`/v1/images/edits` dùng `multipart/form-data`, trường văn bản dùng `--form-string`, ảnh dùng `-F image=@path;type=MIME` (không thêm header JSON). Biến môi trường giống trên, cần thêm `REF_IMAGE`.

```bash
set -euo pipefail
: "${GPT_IMAGE_API_KEY:?Thiếu GPT_IMAGE_API_KEY}" "${PROMPT:?Thiếu PROMPT}" "${BOOK_DIR:?Thiếu BOOK_DIR}" "${REF_IMAGE:?Thiếu REF_IMAGE}"
BASE_URL="${GPT_IMAGE_BASE_URL:-https://api.openai.com/v1}"
MODEL="${GPT_IMAGE_MODEL:-gpt-image-2.6-sunburst}"
SIZE="${GPT_IMAGE_SIZE:-1024x1536}"

mkdir -p "$BOOK_DIR/anh-bia"
i=1; while [ -f "$BOOK_DIR/anh-bia/anh-bia-v${i}.png" ]; do i=$((i+1)); done
OUT="$BOOK_DIR/anh-bia/anh-bia-v${i}.png"
RESP=$(mktemp); REF_TMP=""
trap '[ -n "$REF_TMP" ] && rm -f "$REF_TMP"; rm -f "$RESP"' EXIT

case "$REF_IMAGE" in
  http://*|https://*)
    REF_TMP=$(mktemp); curl -fsSL --max-time 60 -o "$REF_TMP" "$REF_IMAGE"; REF_LOCAL="$REF_TMP" ;;
  *)
    [ -f "$REF_IMAGE" ] || { echo "Ảnh tham khảo không tồn tại: $REF_IMAGE" >&2; exit 1; }; REF_LOCAL="$REF_IMAGE" ;;
esac

# Dò MIME để tránh file tạm không đuôi bị từ chối vì gửi dạng octet-stream
REF_MIME=$(file --mime-type -b "$REF_LOCAL" 2>/dev/null || true)
case "$REF_MIME" in
  image/png|image/jpeg|image/webp) ;;
  *) case "${REF_IMAGE%%\?*}" in *.jpg|*.jpeg|*.JPG|*.JPEG) REF_MIME=image/jpeg;; *.webp|*.WEBP) REF_MIME=image/webp;; *) REF_MIME=image/png;; esac ;;
esac

curl -fsS --max-time 240 --retry 2 --retry-delay 5 \
  "$BASE_URL/images/edits" \
  -H "Authorization: Bearer $GPT_IMAGE_API_KEY" \
  --form-string "model=$MODEL" \
  --form-string "size=$SIZE" \
  --form-string "prompt=$PROMPT" \
  -F "image=@$REF_LOCAL;type=$REF_MIME" > "$RESP"

if jq -e '.error' "$RESP" >/dev/null 2>&1; then jq '.error' "$RESP" >&2; exit 1; fi
jq -er '.data[0].b64_json // empty' "$RESP" | base64 --decode > "$OUT"
[ -s "$OUT" ] || { echo "empty or malformed output: $OUT" >&2; head -c 300 "$RESP" >&2; exit 1; }

printf '%s\n' "$PROMPT" > "${OUT%.png}.prompt.txt"
printf '%s\n' "$REF_IMAGE" > "${OUT%.png}.ref.txt"
file "$OUT"; ls -lt "$BOOK_DIR/anh-bia/"
```

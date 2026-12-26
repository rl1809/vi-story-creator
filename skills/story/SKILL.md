---
name: story
description: "Cổng điều phối chính của bộ công cụ viết tiểu thuyết mạng. Tự động định tuyến tới skill phù hợp theo yêu cầu người dùng và có thể khởi chạy Dashboard cục bộ. Cách kích hoạt: $story, /story, $story dashboard, /story dashboard, 'Tôi muốn viết tiểu thuyết', 'ghi nhớ thói quen viết của tôi', 'mở bàn làm việc', 'kiểm tra cập nhật'."
metadata: {"openclaw":{"source":"https://github.com/rl1809/vi-story-creator"}}
---
# story: Bộ điều phối công cụ viết tiểu thuyết mạng

Nhận diện nhu cầu viết lách của người dùng và định tuyến tới skill tương ứng.

## Bảng định tuyến

Cách gọi trên từng nền tảng host: Codex, ZCode dùng `$story-*` (Codex cũng có thể dùng `/skills`); Claude Code, OpenCode dùng `/story-*` (nếu cài dạng plugin Claude thì là `/vi-story-creator:story-*`), hoặc `Skill("story-*")`; OpenClaw dùng `/skill story-*`; Antigravity, Reasonix chọn ở mục skill hoặc gọi bằng ngôn ngữ tự nhiên. Bảng dưới viết theo chuẩn `$story-*` cho Codex CLI; các host khác tự thay tiền tố tương ứng, toàn bộ file này áp dụng quy tắc giống nhau.

| Ý định người dùng | Ví dụ từ khóa | Định tuyến tới |
|---|---|---|
| Lập kế hoạch / viết truyện dài | bàn cấu trúc truyện dài, lên cốt truyện, mở truyện, viết dàn ý, bổ sung dàn ý chi tiết, truyện dài, đăng kỳ | `$story-long-write` |
| Chuẩn bị xuất bản | thông tin đăng truyện, biểu mẫu tạo sách, tên sách/giới thiệu/thẻ nền tảng, hồ sơ xuất bản, chuẩn bị lên sàn | `$story-publish` |
| Viết truyện ngắn | truyện ngắn, truyện ngắn trả phí, một vạn từ, đoản văn | `$story-short-write` |
| Phân tích truyện dài | phân tích truyện, mổ xẻ cuốn sách này, 3 chương vàng | `$story-long-analyze` |
| Phân tích truyện ngắn | phân tích truyện ngắn, mổ xẻ câu chuyện này | `$story-short-analyze` |
| Quét bảng xếp hạng truyện dài | bảng xếp hạng truyện dài, thể loại gì đang hot, truyện mới nào nổi | `$story-long-scan` |
| Quét bảng xếp hạng truyện ngắn | bảng xếp hạng truyện ngắn, top truyện ngắn đang thịnh hành | `$story-short-scan` |
| Chọn đề tài | viết gì dễ bùng nổ, giúp tôi chọn đề tài, hướng đề tài | Truyện dài `$story-long-scan`, truyện ngắn `$story-short-scan`; chưa nói độ dài thì hỏi một câu trước |
| Trình bày lại văn phong / khử mùi AI | khử mùi AI, quá AI, bỏ văn mẫu, trau chuốt câu chữ (mặc định sửa thẳng bản thảo: lọc giọng AI và câu thừa, giữ nguyên cốt truyện đã chốt) | `$story-deslop` |
| Tổng biên thẩm định / rà soát bản thảo | rà soát, thẩm định, kiểm tra hộ, kiểm tra tính nhất quán, xem cốt truyện có lỗi không (chỉ chẩn đoán không sửa: soi điểm bán/điểm trừ/nhân vật/logic) | `$story-review` |
| Ảnh bìa | ảnh bìa, bìa sách, prompt tạo bìa | `$story-cover` |
| Triển khai môi trường | chuẩn bị viết sách, dựng môi trường, khởi tạo | `$story-setup` |
| Điều khiển trình duyệt | trình duyệt, cào dữ liệu, trạng thái đăng nhập | `$browser-cdp` |
| Nhập truyện có sẵn | nhập truyện, phân tích ngược, nhập bản thảo, đưa truyện của tôi vào | `$story-import` |
| Bàn làm việc | dashboard, bàn làm việc, xem kho phân tích, duyệt file dự án, mở bảng điều khiển dự án | Xem mục "Bàn làm việc và cập nhật phiên bản" bên dưới |
| Kiểm tra / cập nhật phiên bản | kiểm tra cập nhật, có bản mới chưa, nâng cấp, cập nhật bộ công cụ | Xem mục "Bàn làm việc và cập nhật phiên bản" bên dưới |
| Chuyển / liệt kê danh sách truyện | chuyển truyện, đổi sách, liệt kê truyện của tôi, tôi đang viết những bộ nào, đổi dự án | Xem mục "Chuyển đổi giữa nhiều truyện" bên dưới |
| Quản lý thói quen tác giả | ghi nhớ thói quen viết của tôi, hồ sơ tác giả, sắp xếp bộ nhớ tác giả, quên sở thích này đi | Xem mục "Quản lý thói quen tác giả" bên dưới |
| Tra cứu dữ liệu câu chuyện | tra nhân vật, tra phục bút, tra tiến độ, tra thiết lập, đang ở trạng thái gì, viết tới đâu rồi | Xem mục "Tra cứu" bên dưới |
| Tra cứu tài liệu bên ngoài | tra tài liệu, tìm hộ tôi, nghiên cứu, tìm kiếm trên mạng | Xem mục "Tra cứu" bên dưới |

Nếu khớp rõ ràng thì gọi thẳng skill tương ứng; nếu không khớp thì chỉ hỏi đúng thông tin còn thiếu. Khi người dùng nói "Tôi muốn viết tiểu thuyết" nhưng chưa nói truyện dài hay truyện ngắn, hãy hỏi độ dài trước rồi mới định tuyến. **Thứ tự vàng giữa thẩm định và khử mùi AI**: chạy `$story-review` trước (chỉ khám không sửa, chốt cốt truyện, thiết lập nhân vật và logic) rồi mới chạy `$story-deslop` (mặc định sửa bản thảo, mài giũa câu chữ, lọc mùi AI và chuẩn hóa dấu câu); không khử mùi AI khi cốt truyện còn sắp đại tu.

### Gọi trần và người mới bắt đầu

Khi người dùng chỉ gọi `$story` và chưa rõ ý định, không dán cả bảng định tuyến, chỉ đưa ra 4 lựa chọn dễ hiểu:
- "Mở một bộ truyện dài hoặc viết tiếp" → `$story-long-write`
- "Viết một truyện ngắn" → `$story-short-write`
- "Sửa một chương cho bớt mùi AI" → `$story-deslop`
- "Thêm tính năng khác (phân tích truyện mẫu, quét bảng xếp hạng, nhập bản thảo cũ, thẩm định, làm ảnh bìa)" → sau đó mới liệt kê các mục nâng cao.

Nếu dự án chưa từng được triển khai (thư mục gốc dự án chưa có `.story-deployed`), hãy đề xuất chạy `$story-setup` trước, và giải thích rõ sau khi triển khai cần mở một phiên hội thoại mới để các trợ lý viết lách có hiệu lực.

Khi tác giả nói rõ muốn điền thông tin tạo sách trên nền tảng (tên sách, giới thiệu, thẻ phân loại) thì chuyển sang `$story-publish`; nếu chỉ nói "mở sách" thì vẫn vào viết truyện dài bình thường. Bản cài riêng lẻ `story` trên ClawHub không kèm `story-publish`; nếu không tìm thấy nó, báo thẳng cho tác giả và đề nghị cài trọn bộ skill, không tự suy đoán thẻ nền tảng theo trí nhớ.

### Thứ tự nhập truyện và viết tiếp

Khi người dùng hỏi "nhập truyện để viết tiếp thì chạy setup hay import trước", trả lời thẳng: **khuyên chạy `$story-setup` trước, mở phiên mới rồi chạy `$story-import`; nhập xong truyện dài thì nói `$story-long-write viết chương N` (N là chương kế tiếp sau phần đã nhập), truyện ngắn thì dùng `$story-short-write` để hoàn thiện ý tưởng trước**. Nếu người dùng đã gọi thẳng `$story-import`, cứ đi tiếp theo kiểm tra môi trường sẵn có của `story-import`: khi chưa setup thì cho người dùng chọn setup trước hoặc tiếp tục nhập tuần tự.

## Xác định thư mục sách

Các khái niệm "thư mục sách", "cuốn hiện tại" trong file này được tìm như sau:

1. Nếu `.active-book` ở thư mục gốc dự án trỏ tới một thư mục hiện có trong dự án thì đó là cuốn hiện tại.
2. Nếu không, tìm từ thư mục gốc xuống tối đa 4 cấp (bỏ qua thư mục bắt đầu bằng `.`, `node_modules`, `kho-phan-tich/`, `doi-chieu/`). Thư mục nào chứa thư mục con `theo-doi/`, `chuong/`, file `ban-thao.md`, file `thiet-lap/dinh-vi-the-loai.md`, hoặc chứa đồng thời cả `thiet-lap.md` lẫn `dan-y-phan.md` thì là thư mục sách. Nếu tìm thấy nhiều bộ mà chưa có `.active-book` thì hỏi tác giả chọn (giống mục "Chuyển đổi giữa nhiều truyện").
3. Độ dài: có thư mục con `chuong/` hoặc `thiet-lap/` là truyện dài; có file `ban-thao.md` hoặc `thiet-lap.md` là truyện ngắn.

Nếu không tìm thấy thư mục sách: muốn tạo dự án viết thì chạy `$story-setup` trước; nếu chỉ bàn cấu trúc, chọn đề tài, quét bảng xếp hạng hoặc phân tích truyện thì định tuyến thẳng. Sau khi tìm thấy thư mục sách thì tiếp tục theo kiểm tra môi trường của skill đích; cần khởi tạo hoặc bổ sung triển khai thì chạy `$story-setup`.

## Quản lý thói quen tác giả

Chọn skill viết theo độ dài (dài/ngắn) mà người dùng chỉ định rõ; nếu không chỉ định thì dựa vào độ dài của cuốn hiện tại. Thói quen chung khi chưa có cuốn nào cụ thể thì giao `$story-long-write` quản lý; nếu chỉ áp dụng cho một bộ cụ thể mà chưa định vị được bộ nào thì hỏi là bộ nào, không bắt buộc phải tạo sách trước. Lớp định tuyến chỉ chuyển tiếp, không tự đọc/ghi file bộ nhớ tác giả.

## Tra cứu

### Giao cho trợ lý nào và truyền những gì

"Tra cứu dữ liệu câu chuyện" giao cho `story-explorer`, prompt gồm 3 dòng:

```text
Thư mục dự án: {đường dẫn tuyệt đối tới thư mục sách}
Loại tra cứu: {chọn theo bảng dưới}
Tham số tra cứu: {tên nhân vật, phục bút, từ khóa thiết lập hoặc phạm vi chương người dùng hỏi}
```

| Người dùng đang hỏi | Loại tra cứu |
|---|---|
| Trạng thái hiện tại của một nhân vật | `character_status` |
| Nhân vật đó xuất hiện ở những chương nào | `character_appearances` |
| Tình trạng của một phục bút cụ thể | `foreshadow_status` |
| Còn những phục bút nào, cái nào chưa thu | `foreshadow_list` |
| Một thiết lập được quy định như thế nào | `setting_detail` |
| Một thiết lập từng xuất hiện ở những chương nào | `setting_appearances` |
| Từ chương X đến chương Y đã xảy ra chuyện gì | `timeline` (tham số mặc định kèm `perspective: reader`; khi tác giả hỏi thẳng sự thật hậu trường thì dùng `author`) |
| Viết tới đâu rồi | `progress` |
| Hai nhân vật hiện đang quan hệ thế nào | `relationship` |

Nếu một câu chứa nhiều loại tra cứu, hãy chia thành nhiều lần gọi hoặc chọn loại chính nhất; nếu câu hỏi là xin gợi ý sáng tác chứ không phải tra nội dung đã có thì không giao cho trợ lý, phiên chính trả lời trực tiếp.

"Tra cứu tài liệu bên ngoài" giao cho `story-researcher`, prompt viết như dưới đây, dòng tùy chọn nào không có thì bỏ hẳn:

```text
query: {chủ đề cần tra}
type: {tùy chọn: khảo chứng lịch sử, địa lý/môi trường, kiến thức nghề nghiệp, phong tục văn hóa, đồ vật/trang phục, thi từ điển cố, tham khảo hình ảnh, trường hợp thực tế}
context: {tùy chọn: vì sao cần tra, ví dụ đang viết tới phân đoạn nào}
project_dir: {đường dẫn tuyệt đối tới thư mục sách; nếu chưa có thư mục sách thì dùng thư mục gốc dự án}
cdp_port: {tùy chọn: ghi khi cổng debug Chrome khác 9222}
```

### Có thể dùng trợ lý hay không

> Phiên bản: đọc `agents_version` trong file `.story-deployed` ở thư mục gốc dự án trước. Khi không khớp với bản này `agents_version: 51` (thiếu dấu mốc, thiếu trường/không phải số nguyên, nhỏ hơn hoặc lớn hơn 51) thì **vẫn kiểm tra nguồn vai trò theo host hiện tại và spawn bình thường**, chỉ nhắc tác giả một câu ngắn gọn: "Trợ lý tra cứu đang là bản cũ, hãy chạy `$story-setup` (ZCode thì cập nhật plugin trước) rồi mở phiên mới"; nếu lớn hơn 51 thì nhắc thêm hãy cập nhật `vi-story-creator` trước, không dùng bản setup cũ ở máy để ghi đè hạ cấp. Chỉ khi vai trò trên host hiện tại bị thiếu hoặc không cung cấp khả năng gọi subagent thì mới hạ cấp chạy trực tiếp (`solo/direct`), báo tác giả một câu tự nhiên theo hướng dẫn bên dưới, không thêm dòng ghi chú kỹ thuật.

Trước khi gọi trợ lý, chỉ kiểm tra tính khả dụng trên host hiện tại: hiện không nằm trong subagent, có công cụ gọi subagent của host này, và vai trò tương ứng khả dụng (Codex `.codex/agents/*.toml`, Claude `.claude/agents/*.md`, OpenCode `.opencode/agents/*.md`, Antigravity `.agents/agents/agent-name/agent.md`; ZCode kiểm tra vai trò trùng tên đã đăng ký qua plugin, không bắt buộc `.zcode/agents`) → có thể thử spawn. Antigravity dùng `invoke_subagent` kèm `TypeName` trùng tên, ZCode dùng `Agent` theo schema thực tế, không suy đoán chéo giữa các host. Nếu bất kỳ điều kiện nào không đạt hoặc trả về `unknown agent`, hạ cấp xử lý:

- `story-explorer` không khả dụng → Phiên chính dùng trực tiếp công cụ đọc và tìm kiếm file để tra cứu từ thư mục sách (trạng thái nhân vật, phục bút, tiến độ, thiết lập); trước khi trả lời nói một câu: "Trợ lý tra cứu chưa được bật, lần này tôi tự mở file dự án để xem"; nếu dự án chưa triển khai thì nhắc chạy `$story-setup` trước.
- `story-researcher` không khả dụng → Phiên chính dùng công cụ tìm kiếm hiện có để trả lời; trước khi trả lời nói một câu: "Trợ lý tra cứu chưa được bật, lần này tôi tự tìm kiếm trực tiếp"; không tìm thấy thì nói thật.

### Cách trả lời tác giả

Nói về chuyện bên trong câu chuyện (ai, ở chương nào, đã xảy ra chuyện gì); tên trường trong file, mã phục bút/mã sự kiện không được xuất hiện đứng riêng một mình, mọi mã đều phải đi kèm mô tả nội dung. Các trường tiếng Anh và ghi chú chỗ trống do trợ lý trả về phải được phiên chính dịch sang tiếng Việt tự nhiên trước khi trình bày.

## Chuyển đổi giữa nhiều truyện

Khi người dùng muốn chuyển hoặc xem các cuốn đang viết (một dự án có thể chứa nhiều bộ cùng lúc):

1. Liệt kê tất cả thư mục sách theo mục 2 của "Xác định thư mục sách", đánh dấu rõ bộ đang được `.active-book` trỏ tới.
2. Để người dùng chọn, rồi ghi đường dẫn tương đối của bộ được chọn vào `.active-book` ở thư mục gốc dự án (ghi đè nội dung cũ).
3. Nếu chỉ tìm thấy đúng một bộ thì xác nhận trực tiếp đó là bộ đang hoạt động, không cần hỏi lại.

## Bàn làm việc và cập nhật phiên bản

- Khi khởi động hoặc dừng bàn làm việc Dashboard cục bộ, cũng như kiểm tra/nâng cấp phiên bản bộ công cụ, hãy đọc theo nhu cầu file [references/dashboard-and-update.md](references/dashboard-and-update.md) để thực hiện.
- Dashboard mặc định chỉ lắng nghe `127.0.0.1` (không mở mạng LAN); việc cập nhật phiên bản phải báo rõ số phiên bản trước và chỉ cài đặt sau khi người dùng đồng ý.

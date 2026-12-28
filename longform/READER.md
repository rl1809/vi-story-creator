# Viết truyện dài theo trải nghiệm độc giả

Áp dụng cho sách mới trên SQLite. Chọn gói thể loại chính trong 38 gói ở skills/story-long-write/references/genre-styles. Chọn thêm 1–3 góc đọc theo thứ tự ưu tiên. Không tự bật sảng văn. Chỉ đặt ancient nếu thế giới thật sự loại trừ vật dụng hiện đại. Chỉ bật golden_finger nếu đây là lời hứa của sách.

## Hồ sơ và dàn ý

Chạy `python3 -m longform.cli genre-guide hinh-su-pha-an-trinh-tham` để xem góc đọc và câu hỏi biên tập mẫu cho gói đã chọn. Bỏ tên gói để xem toàn bộ 38 gợi ý. Viết lại câu hỏi theo tình huống riêng của sách.

Ví dụ tệp thiet-lap/doc-gia.json

```json
{"lenses":["mystery","drama"],"promise":"Mỗi phát hiện về vụ mất tích thay đổi cách hai chị em nhìn nhau.","reader_test":"Độc giả có thể suy ra điều người chị đã làm trước khi cô thú nhận không?","pressure":"Hai chị em cần sự thật nhưng sẽ mất những thứ khác nhau nếu công bố.","ancient":false,"golden_finger":false,"payoff_window":4}
```

Chọn trong mystery, romance, drama, historical, adventure, fantasy, science_fiction, comedy, slice_of_life, horror, thriller, custom. Với custom, ghi tiêu chí riêng thật cụ thể. Đọc chỉ dẫn từng góc trong context-pack. Nhịp trả nút là ngưỡng nhắc, không ép thắng. Tình cảm có thể trả bằng thay đổi ranh giới, kinh dị bằng cái giá của sự tò mò, trinh thám bằng việc loại một giả thuyết, đời thường bằng một hành động nhỏ cho thấy quan hệ đã đổi.

Dàn ý có mục tiêu, đối lực, lời hứa độc giả, chuyển biến, không gian, cao trào. Lập đường cảm xúc từng cụm, thay đổi cường độ, dành chỗ cho hậu quả và khoảng lặng. Với mỗi nút lớn hãy xác định ai có thể ngăn cản, người đó biết gì, phương án B của họ, dấu hiệu độc giả được thấy trước và điều sẽ khác sau khi trả nút. Chỉ lập arc hiện tại.

## Chạy từ thư mục sách, PYTHONPATH trỏ tới repo

```bash
db=theo-doi/story.sqlite3
python3 -m longform.cli init "$db" --title "Tên sách" --genre "gói đã chọn"
python3 -m longform.cli profile-set "$db" thiet-lap/doc-gia.json
python3 -m longform.cli check-arc dan-y/dan-y-arc-1.md
# Ví dụ chương 2, chương 1 bỏ --previous-md
python3 -m longform.cli check-beat "$db" ke-hoach/beat-02.json
python3 -m longform.cli check-canon "$db" ke-hoach/canon-02.json
python3 -m longform.cli context-pack "$db" --chapter 2 --beat-json ke-hoach/beat-02.json --previous-md chuong/chuong-001.md
python3 -m longform.cli finalize-chapter "$db" ke-hoach/duyet-02.json chuong/chuong-002.md
python3 -m longform.cli audit-book "$db" chuong --count 10
```

Trước khi viết, dùng context-pack để xem các nút tới hạn, dư âm, lựa chọn và cách kết cũ. Truyền --chars và --items cho thực thể liên quan. Mã 2 là dừng sửa, 3 là đọc cảnh báo. Sau khi viết đọc bản thảo như độc giả mới, chưa xem điểm cũ. Nếu chán, thấy giải quyết quá dễ hoặc chỉ hiểu nhờ đọc dàn ý, trả lại bản thảo. Chấm lại phần đã sửa. Chỉ finalize một lần thành công, theo thứ tự. Lệnh này đã lưu critic, events, chapter_pacing và summary cùng một giao dịch. Không chạy thêm emit-events, critic-save hay summary-put chapter. Giữ cả tệp duyệt để có thể dựng lại DB mới nếu sửa chương đã chốt, duyệt lại từ chương thay đổi. Chạy audit-book trước khi giao. Kiểm tra cả warnings khi ok=true.

## Dữ liệu

Xem cấu trúc mẫu chạy được trong tests/test_reader.py hàm packet. Không sao chép nội dung mẫu. Tệp duyet-NN.json là một object gồm beat, canon (hai object đúng bằng kế hoạch cuối), critic, events (mảng), summary (chuỗi). Các mã chapter là số nguyên, không dùng chuỗi.

- beat có chapter, beat_summary, beat_audit như trước (npc_interests, setup_payoff, canon_compliance, epistemic_source, mỗi mục là object có ok boolean và note cụ thể). Thêm các chuỗi choice, alternative, consequence, emotion_in, emotion_out, pressure_goal, response, ending. Nêu quyết định có thể từ chối và hệ quả. Đối lực có thể là giới hạn tự nhiên, ký ức hay lợi ích xung khắc. Trường response chỉ ghi nước đi của phía tạo sức ép sau quyết định của nhân vật, hoặc giới hạn hoàn cảnh vừa thay đổi. Chẳng hạn nhân vật từ chối chuyển việc, phía công ty rút đề nghị trả học phí. Ghi việc rút đề nghị vào response. Cho biết phía kia dựa vào thông tin nào. Không ép có ác nhân. ending là kiểu kết ngắn để so sánh. Tránh bảng kiểm lộ vào lời văn.
- Mỗi chương có thể gieo một nút chính bằng seed (chuỗi mô tả duy nhất) và due (số chương tương lai), đồng thời trả một nút cũ bằng paid (chép đúng chuỗi seed đã mở). Bỏ key khi không có. Nút phụ dùng thread_open và thread_payoff. Chương 1 chưa trả nút dài hạn. Mục is_payoff của canon bằng true khi và chỉ khi có paid. Một thất bại có thể trả nút. Tránh trì hoãn chỉ để treo chương.
- canon có chapter, conflict_type, is_payoff và các trường check-canon liên quan (story_day, active_chars, used_items, referenced_secrets, planned_spend...). Các loại xung đột gồm cả relationship, internal, ethical, professional, family, political, discovery, environment. Khai đúng vật phẩm, người biết bí mật và khoản chi từ trạng thái trước chương.
- events theo append_event trong story_db.py, mỗi sự kiện có chapter, event_type, evidence_quote nguyên văn từ 4 từ, subject_id và payload phù hợp. Không tự thêm chapter_pacing. Ghi thay đổi nhân vật, quan hệ và tri thức khi có. Không biến gợi ý thành sự thật đã biết. Với fact_assert hoặc secret_register dùng payload.text. Với relation_change dùng subject_id và object_id của hai người, payload.rel_type, weight và note. Với commitment_add dùng subject_id riêng cho lời hứa, payload.text và due_ch hoặc due_day. Khi thực hiện, phát commitment_done với cùng subject_id. Trả nút truyện bằng paid hay thread_payoff không tự đóng một lời hứa với nhân vật.
- critic như strict-craft gồm chapter, pass boolean, model, scores (pacing, prose, continuity, voice, hook, payoff_balance), issues (quote nguyên văn, fix_hint), logic_audit với villain_iq (hiểu là logic đối lực), npc_handouts, scene_physics, system_rules, economy_sanity, knowledge_pacing, motif_freshness, mỗi mục có ok và note. Không áp dụng thì giải thích lý do.
- critic.reader có continue boolean, scores với sáu điểm nguyên 1–5 (promise, agency, emotion, opposition, payoff, engagement), các chuỗi promise_effect, consequence, emotional_turn, resistance, weak_spot, next_question. Ghi rõ nơi dễ bỏ đọc nhất và lý do cụ thể muốn đọc tiếp. Trích riêng choice_quote và turn_quote, khi trả nút thêm payoff_quote. Mỗi trích dẫn khác nhau, nguyên văn ít nhất 4 từ. Đọc riêng payoff_quote để xem nó thực sự trả lời seed hay chỉ gợi câu hỏi kế tiếp. Trích từ phần giải đáp, tránh lấy máy móc câu cuối chương. resistance phải chỉ ra phản ứng thực sự có trên trang. Đối chiếu với response dự kiến. Chấm 1 nếu thiếu, 2 nếu gượng, 3 nếu thuyết phục, 4 nếu bất ngờ có căn cứ, 5 nếu tạo dư âm mạnh. Khi chưa trả nút, chấm payoff theo tiến triển và cách gieo. Bất kỳ điểm dưới 3 hoặc continue=false đều buộc sửa. Máy chỉ xác minh dữ liệu và trích dẫn, việc đánh giá ý nghĩa thuộc về người đọc.

Khi kết thúc cụm, đọc lại liền mạch các đoạn mở và kết, kiểm tra chỗ đổi cảm xúc, quyền chủ động, đối lực học được gì, nút nào đã trả, hình ảnh lặp, lời thoại giống nhau. Ghi nhận cả nhược điểm còn lại.

## Kiểm tra hồi ức theo năm

Khi quá khứ quyết định lời giải, khai báo mốc đời nhân vật trước khi viết. Ví dụ thêm `"lifespans":{"nguoi-thay":{"born":1931,"died":1997,"aliases":["thầy Khôi","ông Khôi"]}}` vào doc-gia.json. Có thể bỏ một trong hai cận. Với sách cũ truyền riêng tệp chứa object bên trong lifespans qua `audit-book ... --lifespans thiet-lap/moc-nam.json`. Ưu tiên tên và cách gọi riêng, tránh đại từ chung.

CHECK_LIFESPAN nhắc đọc lại khi tên xuất hiện trong 180 ký tự sau năm ngoài tuổi đời, trên cùng dòng. Nhận năm bằng số 1000–2999 hoặc một số cách viết bằng chữ sau từ “năm”. Nhắc lại người đã mất, hồi tưởng, chuyện kể sai có chủ ý hay chuỗi giống số năm đều có thể báo nhầm. Xác minh ai thực hiện hành động, vào năm nào và ai chỉ được nhắc tới. Đối chiếu cả trước khi chốt chương vì đây là cảnh báo, không tự thay đổi văn bản.

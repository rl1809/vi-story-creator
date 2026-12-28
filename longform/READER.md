# Viết truyện dài theo trải nghiệm độc giả

Truyện dài mở đầu theo dàn ý STUDIO dùng [quy trình đầy đủ](PRODUCTION.md).
Để khóa phiên bản, tách nháp và kiểm chứng từng mệnh đề, xem [quy trình studio](STUDIO.md).
Áp dụng cho sách mới trên SQLite. Chọn gói thể loại chính trong 38 gói ở skills/story-long-write/references/genre-styles. Chọn thêm 1–3 góc đọc theo thứ tự ưu tiên. Không tự bật sảng văn. Chỉ đặt ancient nếu thế giới thật sự loại trừ vật dụng hiện đại. Chỉ bật golden_finger nếu đây là lời hứa của sách.

## Hồ sơ và dàn ý

Chạy `python3 -m longform.cli genre-guide hinh-su-pha-an-trinh-tham` để xem góc đọc và câu hỏi biên tập mẫu cho gói đã chọn. Bỏ tên gói để xem toàn bộ 38 gợi ý. Viết lại câu hỏi theo tình huống riêng của sách.

Ví dụ tệp thiet-lap/doc-gia.json

```json
{"editorial":true,"lenses":["mystery","drama"],"promise":"Mỗi phát hiện về vụ mất tích thay đổi cách hai chị em nhìn nhau.","reader_test":"Độc giả có thể suy ra điều người chị đã làm trước khi cô thú nhận không?","pressure":"Hai chị em cần sự thật nhưng sẽ mất những thứ khác nhau nếu công bố.","ancient":false,"golden_finger":false,"payoff_window":4}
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

## Duyệt biên tập cho sách mới

Thêm `"editorial":true` vào hồ sơ **trước** khi gọi profile-set. Dùng cho mọi gói thể loại. Giữ cấu hình cũ khi đọc lại sách đã chốt. Để thử quy tắc mới trên sách cũ, tạo DB khác và duyệt lại từ đầu. Khai năm sinh vào lifespans cho người cần tính tuổi. Trường seniority tùy chọn là mảng các cặp như `{"older":"an","younger":"binh"}` theo thứ tự sinh. Không suy tuổi từ vai xã hội, bối phận môn phái hoặc cách xưng hô lịch sự.

Đặt initial_state thành object gồm các khóa ổn định và giá trị chuỗi ngắn. Chẳng hạn `{"tin-an":"nghi ngờ","giay-phep":"bị giữ"}`. Chọn trạng thái có thể ảnh hưởng tới hành động tiếp theo như nơi cất giấy tờ, người chăm trẻ, chấn thương, lòng tin hay quyền dùng phép. Mỗi chương khai canon.story_day. Lời hứa có mã riêng và due_ch hoặc due_day. Cùng ngày có thể qua nhiều chương. Đến hết chương hẹn hoặc qua ngày hẹn, lời hứa còn mở chặn chốt chương. Khi hoãn hoặc thất hứa, ghi commitment_done cho hạn cũ với dẫn chứng về hậu quả, sau đó thêm hạn mới nếu có. Chớ đóng bằng suy đoán.

Thêm object editor cạnh beat trong gói duyệt. Ví dụ rút gọn dưới đây dùng một góc romance. Thay từng trích dẫn bằng câu có thật trong bản văn, ít nhất bốn từ. Chọn sự kiện quan trọng nhất, bổ sung các chuyển biến khác vào changes.

```json
{
  "goal":"Xin An đứng ra bảo lãnh",
  "tactic":"Đưa bản ghi âm chưa cắt",
  "outcome":"An trả chìa khóa nhưng chưa ký",
  "cause_type":"choice",
  "cause_quote":"Tôi mở cho An nghe cả đoạn cuối.",
  "effect_quote":"An đặt lại chìa khóa lên tay tôi.",
  "motive":"Giấu thêm sẽ mất quyền gặp em",
  "cost":"An nghe được câu nói dối của tôi",
  "cut_test":"Dừng ở chìa khóa, bỏ câu giải thích cô đã tha thứ",
  "lenses":{"romance":{"reading":"Cho vào nhà nhưng chưa chịu bảo lãnh","quote":"An đặt lại chìa khóa lên tay tôi."}},
  "checks":[],
  "changes":[{"key":"tin-an","before":"nghi ngờ","after":"cho vào nhà",
              "trigger_quote":"Tôi mở cho An nghe cả đoạn cuối.",
              "behavior_quote":"An đặt lại chìa khóa lên tay tôi."}]
}
```

- cause_type nhận choice, constraint, chance hoặc reaction. Kể cả trong truyện đời thường, phân biệt điều nhân vật làm được và điều tình cờ xảy đến. Nếu trả nút chính, thêm editor.setup_quote trích chương đã gieo. Đối chiếu với payoff_quote. Tự hỏi bỏ nghề, năng lực hay sở thích của nhân vật đi thì kết quả có đổi không.
- Mỗi góc đọc đã chọn có reading và quote. Trinh thám truy đường đi của manh mối, giả thuyết đối nghịch và căn cứ độc giả thấy trước. Tình cảm xét hành động thay đổi lòng tin. Kỳ ảo xét giới hạn và cái giá. Kinh dị cho phép câu hỏi chưa giải. Hài xét nhịp, đời thường xét thay đổi thói quen. Các góc khác theo context-pack. Với custom dùng reader_test. Sảng văn chỉ khi sách chọn, đánh giá sức ép, cách xoay chuyển và phản ứng của người bị vượt qua.
- Mỗi thay đổi có hai trích dẫn khác nhau cho tác nhân và hành vi. Trạng thái chưa từng khai bắt đầu bằng "?". Đối chiếu tâm lý với những gì nhân vật biết, lý do đổi ý lúc này, nhu cầu còn chưa thỏa. Hòa giải tình cảm không tự xóa nghĩa vụ vật chất. Nếu đổi ý mà không tìm thấy hành vi hợp lý, viết lại.
- Liệt kê trong checks mọi hành động có mốc và thứ tự sinh liên quan. Ví dụ `{"kind":"action","actor":"an","action":"trao vật","age_of":"binh","age":15,"status":"fact","quote":"An trao vật lúc Bình mười lăm tuổi."}`. Có thể dùng year, hoặc reference_year cùng years_before. Một người sinh năm Y tròn 15 tuổi trong năm Y+15 và có thể vẫn 15 vào năm Y+16. Tách người làm, cất, trao và nhận. Dùng `{"kind":"seniority","older":"an","younger":"binh","status":"fact","quote":"An là chị của Bình."}` để kiểm tra vai vế. Lời chứng chưa xác minh dùng claim, suy đoán dùng hypothesis, ghi source. Mâu thuẫn ở hai loại này được nhắc đọc lại. Chỉ fact mâu thuẫn mới bị chặn.
- audit-book so chiến thuật, mục tiêu, kết quả trong khoảng mười chương, nhắc trùng hợp liên tiếp, tuổi tương đối, điểm tối đa đồng loạt và lịch chưa chốt. Đọc cả warnings và reread. Các gợi ý bằng cụm từ có thể bỏ sót hoặc báo nhầm. Đọc lại từng cảnh trước khi cắt, đặc biệt khi truyện cố tình lặp một hình ảnh để thay nghĩa.

## Đọc độc lập sau mỗi cụm 5–10 chương

```bash
python3 -m longform.cli blind-pack kiem-tra/lan-1 chuong --count 10
# So hai bản cùng dàn ý, thứ tự đối số là cũ rồi mới
python3 -m longform.cli blind-pack kiem-tra/doi-chieu ../ban-cu/chuong chuong --count 10
python3 -m longform.cli blind-result kiem-tra/doi-chieu kiem-tra/doi-chieu/doc/phieu.json --writer Muse
python3 -m longform.cli audit-book theo-doi/story.sqlite3 chuong --count 10 --release kiem-tra/doi-chieu kiem-tra/doi-chieu/doc/phieu.json Muse
```

Để đọc cụm giữa, thêm --start và chọn --count. Để chốt bản giao dùng cả bản từ chương 1. Chỉ chuyển thư mục doc cho người đọc độc lập. Thư mục cha giữ khóa, đừng gửi kèm. Người đọc dùng phiên riêng, chưa xem kế hoạch hoặc điểm của người viết. Với mỗi chương, điền quote, effect và doubt trước khi mở chương tiếp. Sau các mốc 2, 5, 8 ghi dự đoán kèm phản chứng. Đọc nối hai đầu chương. Tìm cảnh đáng cắt nhất và cảnh mất ý nghĩa nếu cắt. Chấm mười trục theo thang 0–10, trọng số bằng nhau, giữ cùng tiêu chí ở cả hai bản. Ghi số chương yếu nhất vào weakest, lý do ở verdict, câu hỏi còn lại ở question, ngoại lệ ở counterexample và tiêu chí theo thể loại ở genre_test. Ghi tên người đọc trong reader. Lưu nguyên lượt chấm kể cả lượt bị trả.

Chỉ sau khi ghi điểm mới mở hồ sơ, so thế giới truyện với văn bản và xử lý cảnh báo. Ghi phân xử vào resolution, chọn decision là accept hoặc revise. blind-result vẫn so được bản cần sửa. audit-book --release đòi quyết định accept trên toàn văn đúng phiên bản, không còn lời hứa thiếu hạn hoặc quá hạn. CLI chỉ so nhãn người đọc và người viết, không chứng thực danh tính hay phiên làm việc. Nếu người đọc đã biết bản trước, công bố giới hạn này. Khi chỉ có người viết tự đọc, giữ kết quả sơ bộ, không gắn nhãn độc lập.

Để kiểm tra lộ bí mật ngay cả khi tác giả quên khai referenced_secrets, thêm `"reveal_cues":[{"fact":"tac-gia-thu","terms":["lá thư","ông An","ký tên"],"from_ch":8}]` vào hồ sơ. Nếu tất cả cụm xuất hiện trên một dòng trước chương 8, finalize và audit báo EARLY_MENTION. Tạo thêm dòng cấu hình cho cách diễn đạt khác. Đối chiếu với người thực sự biết, lời đoán hay lời nói dối. VERIFY_CUSTODY nhắc xem lại vật tự xuất hiện với lý do nhân vật không nhớ. Theo dõi vật gốc và bản sao bằng hai khóa changes khác nhau.

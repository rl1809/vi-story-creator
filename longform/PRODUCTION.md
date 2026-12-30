# Mở đầu dài kỳ với ba phiên riêng

Dùng thay thử nghiệm độc lập STUDIO cho sách có dan-y.json. Chạy từ repo sạch, python3 -m longform.production BƯỚC THƯ_MỤC SHA. Dùng SHA đủ 40 ký tự. Mỗi vai một phiên riêng.

1. Phiên lập kế hoạch chuẩn bị dan-y.json theo STUDIO và ke-hoach.json chứa title, promise, pressure, reader_test, arc (đủ sáu mục check-arc), rows. Mỗi hàng là mảng theo thứ tự ngày, conflict_type, choice, alternative, consequence, emotion_in, emotion_out, pressure_goal, response, ending, bốn ghi chú beat_audit theo thứ tự npc_interests, setup_payoff, canon_compliance, epistemic_source, seed và due (chuỗi rỗng và 0 nếu không gieo). Mỗi hạn trả một nút. Chương cuối trả một nút cũ và gieo nút mới cho chương sau. Chạy start. Không gửi trường must hoặc phiếu kỹ thuật cho người viết.
2. Phiên tác giả chỉ đọc viet.md và bản nháp của chính mình. Chạy context với --chapter N trước từng chương khi mới có đúng N-1 bản nháp. Viết nhap/chuong-001.md trở đi, không tua sang chương kế. Chạy freeze với --writer mã phiên. Không đổi nháp.
3. Phiên biên tập chỉ đọc toàn văn nhap/ trước, ghi doc-lan-dau.json dạng {"editor":"mã phiên riêng","verdict":"nhận xét cả cụm","notes":[["trích nguyên văn ít nhất bốn từ","vấn đề cần xem lại"], ...]} mỗi chương một cặp theo thứ tự. Bây giờ mới đọc dan-y.json và ke-hoach.json. Sửa truyện vào chuong/ cùng tên, giữ nguyên nháp. Đối chiếu từng ngày, vật và nguồn biết. Không thay lời văn tự nhiên bằng câu khai sự kiện.
4. Tạo bien-tap.json là mảng mỗi chương một object theo thứ tự. Có thể dùng script riêng để định dạng và trích dẫn chính xác, không sửa mã pipeline. Ví dụ rút gọn dưới đây cho một mốc. Tất cả nhận định phải dựa vào thực tế chương cuối.

```json
{"chapter":1,"decision":"keep","continue":true,"facts":[["tra-chia","Em để nó ở đây","Em để nó ở đây, dưới cái bào.","Cô trả chìa bằng cách để nó dưới cái bào."]],"quotes":["Em để nó ở đây","Anh kéo chốt cửa xưởng","Cô bước lùi xuống sân"],"moves":[["chia","?","xưởng"]],"reading":"Rút quyền vào xưởng","weak":"Giận hơi nhanh","next":"Ai sẽ xin lỗi trước?","cut":"Bỏ câu giải nghĩa sau tiếng chốt","logic":["đối lực","giúp đỡ","vật lý","quy tắc","tiền","nguồn biết","mô típ"],"reader":[4,4,4,3,4,4],"scores":[4,4,4,4,4,3]}
```

- facts có đúng một mảng cho từng nhóm must theo thứ tự. Mỗi mảng gồm ID sự kiện duy nhất xuyên sách (không đặt theo số chương), trích đoạn liền ít nhất 3 từ trong quote, quote nguyên văn 4–80 từ, lý giải why chứa đủ từ khóa must dưới dạng từ độc lập và nhắc ít nhất một từ trong quote. Chỉ why cần đủ từ khóa. Dùng ID cũ nếu cùng sự kiện nhằm phát hiện lặp. Không dùng chung một quote cho hai sự kiện. Phân biệt lời kể với sự thật.
- quotes là ba trích dẫn khác nhau, mỗi trích dẫn ít nhất bốn từ nguyên văn về lựa chọn, hệ quả, hiệu ứng thể loại (nếu trả nút thì trích phần trả). Khi chương N trả seed của chương I theo due, bắt buộc thêm setup là chuỗi trích ít nhất bốn từ từ văn bản cuối của chương I gieo nút ấy.
- moves mỗi chương ít nhất một bộ ba khóa, trước, sau. Mới theo dõi bắt đầu bằng "?", sau khác trước, nối chính xác qua chương. Ít nhất một khóa theo dõi qua nhiều chương. Dùng bằng chứng hành động thật. checks tuổi và vai vế nếu có theo READER.
- logic đủ bảy nhận xét cụ thể theo thứ tự villain_iq, npc_handouts, scene_physics, system_rules, economy_sanity, knowledge_pacing, motif_freshness. reader chấm 1–5 cho promise, agency, emotion, opposition, payoff, engagement. scores cùng thang cho pacing, prose, continuity, voice, hook, payoff_balance. Nếu còn điểm dưới 3 hoặc chưa muốn đọc tiếp thì sửa trước khi keep. Không mặc định điểm.
5. Chạy build. Trình dựng tạo mới SQLite, kiểm tra beat, canon, logic, văn phong, nối trạng thái, hạn trả, dẫn chứng và trùng sự kiện, lưu context-pack, duyet, the-gioi và kiem-tra trong theo-doi. Nếu lỗi thì sửa và chạy lại. Không ghi đè gói đã thành công. Đọc cảnh báo. Cần thêm độc giả riêng với blind-pack và audit-book --release trước khi phát hành. ID, từ khóa và chuỗi băm không chứng minh hai cách kể khác nhau có cùng nghĩa hay hai người đọc độc lập.

## Soát thay đổi V3

Trong mỗi dòng bien-tap.json thêm ba mục bắt buộc và hai mục theo tình huống. Dùng văn bản thực, không tự sinh lý do từ mẫu chung.

- revision là [trích nháp, trích sửa, kiểm vị trí và tầm với, kiểm nguồn biết và quyền dùng vật, nhận xét giọng riêng và tác dụng của phần cắt]. Hai trích ít nhất bốn từ, ít nhất một trích nằm riêng ở một bản nếu có sửa. Ba nhận xét mỗi cái ít nhất bốn từ. Nếu giữ nguyên, giải thích vì sao.
- links là mảng [số chương trước, trích bản cuối chương trước, trích chương này, giải thích quan hệ ít nhất bốn từ]. Mỗi trích ít nhất bốn từ. Chương đầu dùng []. Sau đó ít nhất một liên kết với chương liền trước, bổ sung liên kết xa khi quay lại vật hoặc lời hẹn. Đọc cả câu phủ định trái lời đã kể.
- effects là mảng chuỗi kết quả cụ thể, đúng thứ tự facts. Cùng người, hành động và kết quả dùng lại cùng tên dù đổi cách kể. Không gắn số chương để lách. Nếu một việc xảy ra lại phải làm thay đổi kết quả.
- transfers khi trao vật hoặc nắm tay, mảng các [vật, người đưa, vị trí tiếp xúc người đưa, người nhận, vị trí tiếp xúc người nhận, trích]. Hai vị trí lúc tiếp xúc phải trùng, mô tả bước di chuyển tới đó trong truyện.
- appointments khi hẹn trong cụm, mảng các [ngày tới hạn, số chương thực hiện, trích lời hẹn]. Đối chiếu ngày với lịch kế hoạch. Các trích từ bốn từ nguyên văn.

Duyệt lại các đoạn đổi trong theo-doi/doi-chieu.json và các cặp possible_denials (chỉ là gợi ý dò phủ định, dễ dương tính giả). Đối chiếu thủ công với ngữ cảnh hai chương trước khi chấp thuận. Định danh kết quả, không gian và lịch dựa vào khai báo của biên tập viên. Không tự chứng minh được ngữ nghĩa. Khi đánh giá, tạo blind-pack cho nhap và chuong, chỉ đưa doc cho người chưa tham gia viết hay sửa. Chấm riêng trước khi giải khóa. Ghi rõ cảnh được và mất ở mỗi bản. Dùng kết quả revision_compare để kiểm đúng nguồn, vai và mức tăng giảm. Chỉ phát hành khi có duyệt độc lập.

## Quy trình chuẩn pure-Muse (từ `16311ad` trở đi)

1. **Khóa đầu vào & mở đầu**: kiểm `nhap/chuong-001.md` qua `preflight_opening` (chặn cứng trước khi `freeze()` khóa byte). Dùng `dan-y-arc-1.md` (`check-arc` 6/6) theo rolling-window; chưa viết arc kế.
2. **Khóa logic deterministic trước khi viết** (bắt buộc với trinh thám/kinh dị/đô thị có mốc giờ hoặc bằng chứng): chạy `python3 -m longform.cli check-timeline evidence-timeline.json` đạt `exit 0` trước khi viết văn xuôi, và kiểm lại với `--chapter-md` sau khi viết.
3. **Phản biện gọn & bảo vệ chất thể loại**: trước khi biên tập, lập `critique.json` tối đa `5` mục / `<= 1.500` từ kèm `2–3` `protected_beats` nguyên văn. Chạy `python3 -m longform.cli check-critique critique.json --genre <g> --draft <nhap> --edited <sua>` — chặn `CRITIQUE_OVER_ITEM_CAP`, `CRITIQUE_OVER_WORD_CAP`, `GENRE_DRIFT_EDIT`, và `PROTECTED_BEAT_BROKEN`.
4. **Cổng giữ/lùi bản sửa AB/BA**: mọi bản sửa lớn hoặc `Best-of-2` ở cảnh bước ngoặt phải đi qua `ab-prepare` + 2 phiên giám khảo độc lập chấm mù đảo thứ tự + `ab-resolve`. Chỉ nhận `ACCEPT_B` khi bản B thắng cả hai vòng; hòa hoặc bias vị trí tự rollback về A (`KEEP_A_ROLLBACK` / `INCONSISTENT_ROLLBACK`).
5. **Chốt cụm**: chạy `style-check --strict` (đếm thoại cả ngoặc kép lẫn gạch ngang `— `), `check-boundaries`, `habit-report`, `cross-repeats`, `pacing-report`, `summary-put cluster10`, và `export-snapshot`.

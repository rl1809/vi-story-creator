"""Per-book reader contract and persistent decisions for serial fiction."""
import json

LENSES = {
    "mystery": "Gieo dấu vết công bằng trước suy luận. Lời giải phải đổi cách hiểu một chi tiết cũ.",
    "romance": "Hai người đều có quyền chọn. Đo thay đổi niềm tin qua hành vi, tránh hiểu lầm có thể giải ngay.",
    "fantasy": "Cho thấy cái kỳ diệu, giới hạn và hệ quả của quy tắc qua hành động.",
    "science_fiction": "Thử hệ quả bậc hai của giả định khoa học lên một người có lợi ích cụ thể.",
    "horror": "Thu hẹp đường lui. Biến đổi điều quen thuộc và để lại dư âm, tránh giải thích hết.",
    "slice_of_life": "Một việc thường ngày làm lệch thói quen hoặc cách nhìn nhau. Cho phép kết lặng.",
    "historical": "Đặt lựa chọn trong ràng buộc thân phận, nguồn lực, phong tục và thông tin đương thời.",
    "comedy": "Gieo kỳ vọng, đảo nhịp và để trò đùa gây ra hệ quả. Đừng giải thích câu đùa.",
    "thriller": "Để đối lực thích ứng sau mỗi nước đi. Làm rõ điều sẽ mất nếu chậm một bước.",
    "drama": "Hai nhu cầu chính đáng va nhau. Cái giá có thể là một quan hệ hoặc điều không nói ra.",
    "adventure": "Địa hình hoặc thế giới mới phải buộc nhân vật đổi cách hành động.",
    "custom": "Đọc theo lời hứa và tiêu chí riêng của sách.",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def fields(obj, keys):
    require(isinstance(obj, dict), "expected an object")
    for key in keys.split():
        require(isinstance(obj.get(key), str) and obj[key].strip(), f"missing text: {key}")


def profile(db):
    row = db.execute("SELECT value FROM meta WHERE key='reader_contract'").fetchone()
    return json.loads(row[0]) if row else None


def configure(db, spec):
    from .chronology import check_lifespans
    from . import editorial

    fields(spec, "promise reader_test pressure")
    check_lifespans("", spec.get("lifespans", {}))
    editorial.config(spec)
    lenses = spec.get("lenses")
    require(isinstance(lenses, list) and 1 <= len(lenses) <= 3 and
            all(isinstance(k, str) and k in LENSES for k in lenses), f"choose 1–3 of {list(LENSES)}")
    for key in ("ancient", "golden_finger"):
        require(type(spec.get(key, False)) is bool, f"{key} must be boolean")
    require(type(spec.get("payoff_window")) is int and spec["payoff_window"] > 0, "invalid payoff_window")
    require(profile(db) or not db.execute("SELECT 1 FROM events WHERE chapter>0 LIMIT 1").fetchone(),
            "profile-set requires a new book; replay existing chapters into a fresh database")
    require(not db.execute("SELECT 1 FROM chapter_reviews LIMIT 1").fetchone() or profile(db) == spec,
            "cannot silently replace a reviewed book's contract")
    db.execute("INSERT OR REPLACE INTO meta VALUES('reader_contract',?)", (json.dumps(spec, ensure_ascii=False),))


def history(db, chapter):
    return [json.loads(r[0]) for r in db.execute(
        "SELECT packet FROM chapter_reviews WHERE chapter < ? ORDER BY chapter DESC LIMIT 3", (chapter,))]


def outstanding(db, chapter):
    return db.execute("""SELECT seed, due, chapter FROM chapter_reviews s
        WHERE chapter < ? AND seed IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM chapter_reviews p WHERE p.paid=s.seed AND p.chapter < ?)
        ORDER BY due, chapter""", (chapter, chapter)).fetchall()


def guide(db, chapter):
    spec = profile(db)
    if not spec:
        return []
    lines = [f"Lời hứa: {spec['promise']} | Độc giả kiểm: {spec['reader_test']}",
             f"Đối lực: {spec['pressure']} | Nhịp trả nút: {spec['payoff_window']} chương"]
    from . import editorial
    lines.extend(LENSES[k] for k in spec["lenses"])
    for actor, rule in spec.get("lifespans", {}).items():
        lines.append(f"Mốc đời {actor}: {rule.get('born', '?')}–{rule.get('died', '?')}")
    for r in outstanding(db, chapter)[:5]:
        lines.append(f"Đã gieo ch.{r['chapter']}, hạn ch.{r['due']}: {r['seed']}")
    previous = history(db, chapter)
    if previous:
        last = previous[0]
        reader = last["critic"]["reader"]
        lines.append("Dư âm: " + last["beat"]["emotion_out"] + " | " + reader["next_question"])
        lines.append("Hệ quả đã xảy ra: " + reader["consequence"])
        lines.append("Đối lực đã làm gì: " + reader["resistance"] +
                     " → họ biết thêm gì và bước tiếp theo có cần đổi không?")
        lines.append("Điểm yếu chương trước cần lưu ý: " + reader["weak_spot"])
        lines.append("Đổi cách kết nếu đang lặp: " + ", ".join(p["beat"]["ending"] for p in previous))
    lines.extend(editorial.guide(db, spec, chapter))
    return lines


CRAFT_KEYS = "choice alternative consequence emotion_in emotion_out pressure_goal response ending seed due paid".split()


def check_design(db, beat):
    n = beat.get("chapter")
    require(type(n) is int and n > 0, "invalid beat chapter")
    fields(beat, "beat_summary choice alternative consequence emotion_in emotion_out pressure_goal response ending")
    for a, b in (("choice", "alternative"), ("emotion_in", "emotion_out"), ("pressure_goal", "response")):
        require(beat[a].strip().casefold() != beat[b].strip().casefold(), f"{a} duplicates {b}")
    if "seed" in beat or "due" in beat:
        fields(beat, "seed")
        require(type(beat.get("due")) is int and beat["due"] > n, "seed needs a future due chapter")
        require(not db.execute("SELECT 1 FROM chapter_reviews WHERE seed=? AND chapter<?",
                               (beat["seed"], n)).fetchone(), "seed already used")
    pending = outstanding(db, n)
    if "paid" in beat:
        fields(beat, "paid")
        require(any(r["seed"] == beat["paid"] for r in pending), "paid must refer to an open earlier seed")
    warnings = [f"Overdue: {r['seed']}" for r in pending if r["due"] <= n and r["seed"] != beat.get("paid")]
    prev = history(db, n)
    if len(prev) >= 2 and all(p["beat"]["ending"] == beat["ending"] for p in prev[:2]):
        warnings.append("Repeated ending three times")
    if prev and prev[0]["beat"]["choice"] == beat["choice"]:
        warnings.append("Repeated decision")
    return warnings


def check_reader(critic, text, payoff):
    reader = critic.get("reader")
    fields(reader, "promise_effect consequence emotional_turn resistance weak_spot next_question")
    require(reader.get("continue") is True, "reader would stop; revise before accepting")
    scores = reader.get("scores")
    require(isinstance(scores, dict), "missing reader scores")
    for key in ("promise", "agency", "emotion", "opposition", "payoff", "engagement"):
        require(type(scores.get(key)) is int and 3 <= scores[key] <= 5, f"revise reader score: {key}")
    body = " ".join(text.split())
    evidence = []
    for key in ["choice_quote", "turn_quote"] + (["payoff_quote"] if payoff else []):
        fields(reader, key)
        quote = " ".join(reader[key].split())
        require(len(quote.split()) >= 4 and quote in body and quote not in evidence, f"invalid reader evidence: {key}")
        evidence.append(quote)

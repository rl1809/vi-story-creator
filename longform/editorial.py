"""Evidence-backed scene checks. No inferred clue, motive or relationship is canon."""
import json
import re
from math import isfinite

from .craft import fields, require


def evidence(text, quote):
    require(isinstance(quote, str) and len(quote.split()) >= 4 and
            " ".join(quote.split()) in " ".join(text.split()), f"missing editorial evidence: {quote}")


def year_range(action, people):
    """Whole-year birth data leaves two possible calendar years for a given age."""
    options = []
    if 'year' in action:
        year = action['year']
        require(type(year) is int, 'invalid year')
        options.append((year, year))
    if 'age' in action or 'age_of' in action:
        birth = people[action['age_of']]['born']
        age = action['age']
        require(type(age) is int and age >= 0, 'invalid relative age')
        options.append((birth + age, birth + age + 1))
    if 'years_before' in action or 'reference_year' in action:
        ref, delta = action['reference_year'], action['years_before']
        require(type(ref) is int and type(delta) is int and delta >= 0, 'invalid offset')
        options.append((ref - delta, ref - delta))
    require(options, 'missing time anchor')
    low, high = max(a for a, _ in options), min(b for _, b in options)
    require(low <= high, 'age and calendar year disagree')
    return low, high


def age_order(older, younger, people):
    return people[older]['born'] <= people[younger]['born']


def config(spec):
    require(type(spec.get('editorial', False)) is bool, 'invalid editorial flag')
    people = spec.get('lifespans', {})
    require(isinstance(spec.get('seniority', []), list), 'expected seniority list')
    for pair in spec.get('seniority', []):
        fields(pair, 'older younger')
        require(pair['older'] != pair['younger'] and age_order(pair['older'], pair['younger'], people),
                'invalid birth order')
    require(isinstance(spec.get('reveal_cues', []), list), 'expected reveal_cues list')
    for cue in spec.get('reveal_cues', []):
        fields(cue, 'fact')
        terms = cue.get('terms')
        require(type(cue.get('from_ch')) is int and cue['from_ch'] > 0 and
                isinstance(terms, list) and terms and all(isinstance(t, str) and t.strip() for t in terms),
                'invalid reveal cue')
    states = spec.get('initial_state', {})
    require(isinstance(states, dict) and all(isinstance(k, str) and k.strip() and
            isinstance(v, str) and v.strip() for k, v in states.items()), 'invalid initial state')


def snapshot(db, spec, before=None):
    state = dict(spec.get('initial_state', {}))
    for row in db.execute("""SELECT json_extract(packet,'$.editor.changes') FROM chapter_reviews
                           WHERE chapter < ? ORDER BY chapter""", (before if before is not None else 2**63-1,)):
        for move in json.loads(row[0] or '[]'):
            state[move['key']] = move['after']
    return state


def check_scene(spec, text, scene, state):
    fields(scene, 'goal tactic outcome cause_quote effect_quote motive cost cut_test')
    require(scene.get('cause_type') in ('choice','constraint','chance','reaction'), 'missing cause type')
    require(scene['goal'].strip() != scene['outcome'].strip(), 'outcome restates goal')
    a, b = scene['cause_quote'], scene['effect_quote']
    evidence(text, a)
    evidence(text, b)
    require(' '.join(a.split()) != ' '.join(b.split()), 'cause duplicates effect')
    for lens in spec['lenses']:
        check = scene['lenses'][lens]
        fields(check, 'reading quote')
        evidence(text, check['quote'])
    people = spec.get('lifespans', {})
    warnings = []
    for event in scene['checks']:
        fields(event, 'kind quote status')
        evidence(text, event['quote'])
        require(event['status'] in ('fact', 'claim', 'hypothesis'), 'unknown truth status')
        if event['status'] != 'fact':
            fields(event, 'source')
        if event['kind'] == 'action':
            fields(event, 'actor action')
            low, high = year_range(event, people)
            person = people[event['actor']]
            valid = low <= person.get('died', high) and high >= person.get('born', low)
            detail = f"{event['actor']} {low}–{high}"
        elif event['kind'] == 'seniority':
            fields(event, 'older younger')
            valid = event['older'] != event['younger'] and age_order(event['older'], event['younger'], people)
            detail = f"{event['older']} > {event['younger']}"
        else:
            raise ValueError('unknown editorial check')
        if not valid:
            require(event['status'] != 'fact', f"contradictory fact: {detail}")
            warnings.append(dict(code='DISPUTED_CLAIM', detail=detail, quote=event['quote']))
    require(isinstance(scene['changes'], list) and scene['changes'], 'record a consequence or a belief change')
    for move in scene['changes']:
        fields(move, 'key before after trigger_quote behavior_quote')
        for key in ('trigger_quote', 'behavior_quote'):
            evidence(text, move[key])
        require(' '.join(move['trigger_quote'].split()) != ' '.join(move['behavior_quote'].split()), 'missing separate reaction')
        key = move['key']
        require(state.get(key, '?') == move['before'] and move['before'] != move['after'],
                f"state conflict {key}: expected {state.get(key, '?')}")
        state[key] = move['after']
    return warnings


def due_warnings(db, n, day, *, allow_today=False):
    warnings = []
    for cid, chapter, deadline in db.execute(
            "SELECT commitment_id,due_ch,due_day FROM pending_commitments WHERE status='open'"):
        if chapter is None and deadline is None:
            warnings.append(f"Undated commitment: {cid}")
        elif chapter is not None and chapter <= n:
            warnings.append(f"Check open commitment due ch.{chapter}: {cid}")
        elif deadline is not None and (day is None or deadline < day or (deadline == day and not allow_today)):
            warnings.append(f"Check open commitment due day {deadline}: {cid}")
    return warnings


def preflight(db, spec, packet, text, directory):
    if not spec.get('editorial') and 'editor' not in packet:
        return []
    day = packet['canon'].get('story_day')
    require(type(day) in (int, float) and isfinite(day), 'missing story_day')
    scene = packet['editor']
    require(isinstance(scene['checks'], list) and isinstance(scene['changes'], list), 'expected lists')
    pending = {r[0] for r in db.execute("SELECT commitment_id FROM pending_commitments WHERE status='open'")}
    for event in packet['events']:
        kind = event['event_type']
        if kind not in ('commitment_add', 'commitment_done'):
            continue
        fields(event, 'subject_id')
        key = event['subject_id']
        if kind == 'commitment_done':
            require(key in pending, f'unknown commitment {key}')
            pending.remove(key)
        else:
            data = event['payload']
            require(key not in pending, f'close previous deadline explicitly: {key}')
            pending.add(key)
            ch, d = data.get('due_ch'), data.get('due_day')
            require(ch is not None or d is not None, 'missing commitment deadline')
            if ch is not None:
                require(type(ch) is int and ch >= packet['canon']['chapter'], 'invalid due_ch')
            if d is not None:
                require(type(d) in (int, float) and isfinite(d) and d >= day, 'invalid due_day')
    if packet['canon'].get('is_payoff') and spec.get('editorial'):
        fields(scene, 'setup_quote')
        seed = db.execute('SELECT chapter,digest FROM chapter_reviews WHERE seed=?', (packet['beat']['paid'],)).fetchone()
        require(seed and seed[0] < packet['canon']['chapter'], 'missing earlier setup')
        from .review import read_chapter
        body, stamp = read_chapter(directory / f'chuong-{seed[0]:03d}.md')
        require(stamp == seed[1], 'changed setup chapter')
        evidence(body, scene['setup_quote'])
    return check_scene(spec, text, scene, snapshot(db, spec))


def guide(db, spec, chapter):
    if not spec.get('editorial'):
        return []
    lines = ["Đối chiếu nguồn, hành động, hệ quả và cái giá. Ghi thay đổi niềm tin bằng hành vi.",
             "Đổi chiến thuật khi gặp lại cùng trở lực. Thử cắt lời bình sau hành động."]
    for p in spec.get('seniority', []):
        lines.append(f"Thứ tự sinh: {p['older']} trước {p['younger']}")
    lines.extend(f"{k} = {v}" for k, v in list(snapshot(db, spec, chapter).items())[-24:])
    for row in db.execute("SELECT text,due_day,due_ch FROM pending_commitments WHERE status='open' AND introduced_ch < ? ORDER BY introduced_ch LIMIT 12", (chapter,)):
        lines.append(f"Hẹn ngày {row[1]} / chương {row[2]}: {row[0]}")
    for row in db.execute("SELECT packet FROM chapter_reviews WHERE chapter < ? ORDER BY chapter DESC LIMIT 5", (chapter,)):
        scene = json.loads(row[0]).get('editor')
        if scene:
            lines.append("Cảnh trước: " + " → ".join(scene[k] for k in ('goal','tactic','outcome')))
    return lines


def cluster(chapters, packets):
    """Suggest pairs for human inspection. Deliberate refrains are allowed."""
    warnings, descriptions = [], {}
    chances = []
    for n, body in chapters.items():
        packet = packets[n]
        scene = packet.get('editor', {})
        if scene.get('cause_type') == 'chance':
            chances.append(n)
            if len(chances) >= 2 and n - chances[-2] <= 3:
                warnings.append(dict(code='CHECK_CONVENIENCE', chapters=chances[-2:]))
        beat = packet['beat']
        descriptions[n] = [scene.get(k, beat[fallback]) for k, fallback in
                           zip(('goal','tactic','outcome'), ('pressure_goal','choice','response'))]
        if re.search(r'\b(?:\d+|mười|mươi)\s*(?:\w+\s+)?tuổi\b', body, re.I) and not any(
                'age' in item for item in scene.get('checks', [])):
            warnings.append(dict(code='READ_AGE_CONTEXT', chapter=n))
    def words(s):
        return set(re.findall(r'\w+', s.casefold())) - set('và là để của cho thì đã một với có khi'.split())
    def sim(a, b):
        x, y = words(a), words(b)
        return len(x & y) / max(len(x | y), 1)
    for n in chapters:
        for m in range(max(1,n-10),n):
            if m not in chapters:
                continue
            scores = [sim(a,b) for a,b in zip(descriptions[m], descriptions[n])]
            if sum(s >= .42 for s in scores) >= 2:
                warnings.append(dict(code='COMPARE_SCENES', chapters=[m,n], scenes=[descriptions[m],descriptions[n]]))
    return warnings


def prose_flags(chapter, text, people):
    """Prompt re-reading of unstated anchors and explanatory narration, never reject prose."""
    out = []
    for line_no, raw in enumerate(text.splitlines(), 1):
        line = raw.casefold().strip()
        if not line:
            continue
        def note(code, **info):
            out.append(dict(code=code, chapter=chapter, line=line_no, excerpt=raw[:240], **info))
        if re.search(r"\b(?:ngày mai|mai|ngày kia|tuần tới|sáng mai|chiều mai)\s+(?:sẽ |phải |là |có )?(?:họp|giao|nộp|thi|hẹn|ký|trả|đến hạn)\b", line):
            note("VERIFY_CALENDAR")
        if re.search(r"(?:[.”!?]\s+)(?:điều (?:ấy|đó) có nghĩa|hóa ra|lần đầu tiên|.{1,22} (?:hiểu ra|chợt hiểu|chợt nhận ra|bỗng hiểu))\b", line):
            note('TRY_CUT_COMMENT')
        if re.search(r'không nhớ.{0,45}(?:lúc nào|khi nào)|(?:mang|cầm|nhặt|lấy|bỏ).{0,30}lúc nào không nhớ', line):
            note('VERIFY_CUSTODY')
        if people and re.search(r'\b(?:anh|chị|em) (?:trai|gái)\b', line):
            note('VERIFY_KINSHIP')
        if re.search(r'\b(?:ông ấy|bà ấy|anh ấy|chị ấy)\b[^.?!]{1,120}\btuổi\b', line):
            note('VERIFY_RELATIVE_AGE')
        for actor, rule in people.items():
            if 'died' not in rule:
                continue
            for name in rule['aliases']:
                # A relative age attached to a different person needs manual attribution.
                if re.search(r'\b'+re.escape(name.casefold())+r'\b[^.?!]{1,110}\btuổi\b', line):
                    note('VERIFY_RELATIVE_AGE', actor=actor)
                    break
    return out


def release_cues(spec, chapter, text):
    """Check literal early mentions even if the writer omitted a knowledge event."""
    hits = []
    for cue in spec.get('reveal_cues', []):
        if chapter >= cue['from_ch']:
            continue
        for line_no, raw in enumerate(text.splitlines(), 1):
            line = ' '.join(raw.casefold().split())
            if all(' '.join(term.casefold().split()) in line for term in cue['terms']):
                hits.append(dict(code='EARLY_MENTION', chapter=chapter, line=line_no,
                                 fact=cue['fact'], from_ch=cue['from_ch'], excerpt=raw[:320]))
    return hits

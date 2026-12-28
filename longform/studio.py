"""Separate creative drafts, grounded editing and genre reading."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from .craft import LENSES, require, fields
from .editorial import evidence
from .style_metrics import analyze_chapter_prose, STRICT_BLOCK_FLAGS

RUBRICS = {
    "romance": ["Lựa chọn của hai phía", "Sức hút và sự thân mật", "Thay đổi ranh giới"],
    "comedy": ["Gieo kỳ vọng", "Đảo nhịp và bất ngờ", "Hệ quả hoặc trò đùa trở lại"],
    "horror": ["Bất an từ chi tiết quen", "Đường lui thu hẹp", "Dư âm sau cảnh"],
}


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def save(path, data):
    with path.open("x", encoding="utf8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def version():
    root = Path(__file__).resolve().parent.parent
    def git(*args):
        return subprocess.check_output(["git", "-C", str(root), *args], text=True).strip()
    require(not git("status", "--porcelain", "--", "longform"), "dirty longform")
    files = sorted((root/"longform").glob("*.py"))
    return dict(commit=git("rev-parse", "HEAD"), modules={p.name:digest(p) for p in files})


def words(s):
    return re.findall(r"\w+", s.casefold())


def ground(text, claim, quote):
    """Check ordered content within one clause. A reader still judges entailment."""
    evidence(text, quote)
    require(4 <= len(words(quote)) <= 65, "use short evidence")
    tokens = words(claim)
    require(len(tokens) >= 3, "short claim")
    for clause in re.split(r"[.!?;\n]", quote):
        parts = words(clause)
        for i, token in enumerate(parts):
            if token != tokens[0]:
                continue
            j = i
            for target in tokens[1:]:
                j = next((k for k in range(j+1, min(len(parts), j+5)) if parts[k] == target), -1)
                if j < 0:
                    break
            if j < 0:
                continue
            polarity = {"chưa","không","chẳng","đừng","sẽ","định","nếu","muốn","suýt","chớ"}
            if not (set(parts[max(0,i-2):j+1]) & polarity) - set(tokens):
                return
    raise ValueError(f"unsupported claim or modality: {claim}")


def check(text, plan, edit, lens):
    fields(edit, "reading quote doubt decision")
    evidence(text, edit["quote"])
    require(edit["decision"] in ("keep","revise"), "missing verdict")
    facts = edit["facts"]
    require(isinstance(facts,list) and facts, "missing facts")
    for fact in facts:
        fields(fact,"claim quote")
        ground(text,fact["claim"],fact["quote"])
    for anchors in plan["must"]:
        require(any(all(" "+term.casefold()+" " in " "+" ".join(words(f["claim"]))+" "
                        for term in anchors) for f in facts), f"missing outline claim {anchors}")
    require(edit["lens"] == lens, "wrong lens")
    return " ".join(f["claim"].rstrip(".")+"." for f in facts)


def run(root, stage, sha):
    ver = version()
    require(ver["commit"] == sha, "wrong checkout")
    outline = root/"dan-y.json"
    plan = read(outline)
    lens = plan["lens"]
    rows = plan["chapters"]
    require(lens in LENSES and isinstance(rows,list) and rows, "invalid plan")
    for row in rows:
        fields(row, "beat")
        require(isinstance(row["must"],list) and row["must"], "missing anchors")
        for group in row["must"]:
            require(isinstance(group,list) and len(group)>=2 and all(isinstance(t,str) and words(t) for t in group),
                    "need action and object anchors")
    manifest = dict(version=ver, outline=digest(outline), lens=lens,
                    rubric=RUBRICS.get(lens,[LENSES[lens]]))
    if stage == "start":
        save(root/"phien-ban.json", manifest)
        return manifest
    require(read(root/"phien-ban.json")==manifest, "changed outline or code")
    names = [f"chuong-{i+1:03d}.md" for i in range(len(rows))]
    def files(folder):
        paths = sorted((root/folder).glob("chuong-*.md"))
        require([p.name for p in paths]==names, f"wrong chapters in {folder}")
        require(all(len(words(p.read_text()))>0 for p in paths), "empty chapter")
        hashes = [digest(p) for p in paths]
        require(len(set(hashes))==len(paths), "duplicate chapter")
        return hashes
    drafts = files("nhap")
    if stage == "freeze":
        save(root/"ban-nhap.json",drafts)
        return drafts
    require(read(root/"ban-nhap.json")==drafts, "changed draft")
    final = files("chuong")
    reviews = read(root/"bien-tap.json")
    require(isinstance(reviews,list) and len(reviews)==len(rows),"missing reviews")
    results = []
    for i,(name,row,edit) in enumerate(zip(names,rows,reviews)):
        text = (root/"chuong"/name).read_text()
        require(edit["chapter"]==i+1,"wrong review order")
        summary = check(text,row,edit,lens)
        flags = analyze_chapter_prose(text, ancient=plan.get("ancient",False))["flags"]
        require(not set(flags).intersection(STRICT_BLOCK_FLAGS),flags)
        results.append(dict(chapter=i+1,summary=summary,changed=final[i]!=drafts[i],
                            words=len(text.split()),flags=flags,decision=edit["decision"],sha256=final[i]))
    return dict(**manifest,chapters=results,review=digest(root/"bien-tap.json"),status="awaiting_reader")


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("stage",choices=["start","freeze","audit"])
    parser.add_argument("book",type=Path)
    parser.add_argument("sha")
    args = parser.parse_args()
    print(json.dumps(run(args.book,args.stage,args.sha),ensure_ascii=False,indent=2))


def production_claims(text, plan, edit, lens):
    """Map outline slots to independent excerpts, keeping anchor words out of dialogue."""
    fields(edit,"reading quote doubt")
    require(edit['decision']=='keep' and edit['lens']==lens,'unresolved review')
    evidence(text,edit['quote'])
    facts=edit['facts']
    require(len(plan['must'])==len(facts)>0,'one finding per required event')
    for anchors,f in zip(plan['must'],facts):
        fields(f,'claim quote why id')
        evidence(text,f['quote'])
        require(4<=len(f['quote'].split())<=80 and f['claim'] in f['quote']
                and len(words(f['claim']))>=3, 'use a verbatim excerpt as fact')
        explanation=' '+' '.join(words(f['why']))+' '
        require(all(' '+term.casefold()+' ' in explanation for term in anchors), f'justify {anchors} in why')
        require(set(words(f['why'])) & set(words(f['quote'])), 'explain link to evidence')
    return ' '.join(f['claim'].rstrip('.')+'.' for f in facts)


def verify_packet(spec, packet, text):
    if "studio" not in spec:
        return
    plan = spec["studio"]
    n = packet["canon"]["chapter"]
    require(plan["lens"] in spec["lenses"] and 1 <= n <= len(plan["chapters"]), "wrong studio outline")
    edit = packet["studio"]
    require(edit["chapter"]==n, "wrong studio review")
    checker = production_claims if spec.get("production") else check
    summary = checker(text,plan["chapters"][n-1],edit,plan["lens"])
    require(packet["summary"]==summary, "unverified summary")
    for event in packet["events"]:
        if event["event_type"] == "fact_assert":
            data = event["payload"]
            claim = data.get("text") or data["fact"]
            if spec.get("production"):
                require(any((event["subject_id"],claim,event["evidence_quote"]) ==
                            (f["id"],f["claim"],f["quote"]) for f in edit["facts"]), "changed event")
            else:
                ground(text,claim,event["evidence_quote"])
            require(claim in [f["claim"] for f in edit["facts"]], "unlisted fact")

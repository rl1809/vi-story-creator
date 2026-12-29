"""Version-pinned opening arcs. Planner, author and editor own separate artifacts."""
import argparse
import json
from pathlib import Path
import re
import tempfile
from . import craft, editorial, studio, review, revision
from . import (init_db, open_story_db, validate_arc_outline, validate_beat_plan,
               validate_chapter_plan, assemble_context_pack, pacing_report, BEAT_AUDIT_KEYS,
               LOGIC_AUDIT_KEYS, REQUIRED_CRAFT_SCORES, export_world_state_snapshot,
               analyze_chapter_prose, STRICT_BLOCK_FLAGS)
from .craft import fields, require
from .studio import save, read, digest

GUIDE = {
    'romance': 'Hai người mỗi người phải từ bỏ điều gì? Dùng hành động thân mật và ranh giới mới. Để họ tự nói với nhau trước đám đông.',
    'comedy': 'Xây chuỗi sai lầm, chữa cháy sinh rắc rối mới, trò cũ trở lại với nghĩa khác. Cắt lời bình sau cú đảo. Không trông vào khán giả cười hộ.',
    'horror': 'Chọn luật cấm, để người phạm trả giá và mất một đường lui. Cái quen trở nên đáng ngờ. Giữ một dấu vết sau lúc tưởng an toàn.',
}
PHASES = {
    'romance': ('Cho thấy hai người chú ý lẫn nhau bằng hai cách khác nhau.', 'Để lợi ích riêng va nhau và có một ranh giới bị thử.', 'Một đổi chác hai chiều, còn hệ quả sau khi nhận lời.'),
    'comedy': ('Gieo một luật ngớ ngẩn nhưng hợp lý với người trong cuộc.', 'Cách chữa cháy phải làm rắc rối phình ra.', 'Gọi lại chi tiết cũ theo nghĩa mới và để lại một nghĩa vụ buồn cười.'),
    'horror': ('Đặt một điều bình thường sai đi chút ít và xác lập giới hạn.', 'Mỗi lần thử luật lấy mất một cách tự vệ.', 'Trả câu hỏi chính, giữ một dấu vết cụ thể không thể giải thích.'),
}
KEYS = "choice alternative consequence emotion_in emotion_out pressure_goal response ending".split()
AXES = "promise agency emotion opposition payoff engagement".split()


def notes(keys, values):
    require(all(isinstance(v,str) and v.strip() for v in values), "empty audit note")
    return {k:dict(ok=True,note=v) for k,v in zip(keys,values,strict=True)}


def design(root):
    outline, plan = read(root/'dan-y.json'), read(root/'ke-hoach.json')
    lens = outline['lens']
    fields(plan, "title promise pressure reader_test arc")
    arc = validate_arc_outline(plan['arc'])
    require(arc['ok'], arc['errors'])
    rows = plan['rows']
    require(len(rows)==len(outline['chapters'])>1, 'wrong chapter count')
    track, beats, last = {}, [], 0
    for n,(row,target) in enumerate(zip(rows,outline['chapters']),1):
        require(len(row)==16 and type(row[0]) in (int,float) and row[0]>=last, f'calendar {n}')
        last = row[0]
        beat = dict(chapter=n,beat_summary=target['beat'],beat_audit=notes(BEAT_AUDIT_KEYS,row[10:14]),
                    **dict(zip(KEYS,row[2:10])))
        if row[14]:
            require(type(row[15]) is int and row[15]>n and row[15] not in track and row[14] not in track.values(), 'bad seed')
            track[row[15]]=row[14]
            beat.update(seed=row[14],due=row[15])
        if n in track:
            beat['paid']=track[n]
        canon=dict(chapter=n,story_day=last,conflict_type=row[1],is_payoff=n in track)
        beats.append((beat,canon))
    require(len(rows) in track and beats[-1][0].get('due')==len(rows)+1,'pay off and open a concrete next question')
    spec=dict(editorial=True,production=True,studio=outline,lenses=[lens],payoff_window=4,
              **{k:plan[k] for k in ('promise','pressure','reader_test')})
    return plan,spec,beats


def start(root, sha):
    ver=studio.version()
    require(ver['commit']==sha,'wrong SHA')
    plan,spec,beats=design(root)
    lens=spec['lenses'][0]
    lines=[plan['title'],revision.STYLE,revision.VOICE.get(lens,craft.LENSES[lens]),plan['promise'],plan['pressure'],GUIDE.get(lens,craft.LENSES[lens]),
           'Mở đầu truyện dài. Mỗi việc diễn ra một lần. Kết cụm bằng hệ quả đang tiếp diễn, không kể hậu vận.']
    with tempfile.TemporaryDirectory() as tmp, open_story_db(Path(tmp)/'plan.db') as db:
        init_db(db,title=plan['title'],genre=lens)
        for beat,canon in beats:
            a,b=validate_beat_plan(db,beat),validate_chapter_plan(db,**canon)
            require(a['ok'] and b['ok'],[a['errors'],b['issues']])
            ctx=assemble_context_pack(db,chapter=beat['chapter'],beat=beat,beat_summary=beat['beat_summary'])
            require(ctx['markdown'].strip(),'missing context')
            lines += ['', f"Chương {beat['chapter']} · Ngày {canon['story_day']} · {beat['beat_summary']}",
                      ' / '.join(beat[k] for k in ('choice','alternative','consequence','response')),beat['beat_audit']['canon_compliance']['note'],
                      beat['beat_audit']['epistemic_source']['note'],beat['beat_audit']['setup_payoff']['note']]
            if lens in PHASES:
                fraction=beat['chapter']/len(beats)
                lines.append(PHASES[lens][0 if fraction<=.3 else 1 if fraction<=.8 else 2])
            if 'seed' in beat:
                lines.append('Gieo '+beat['seed'])
            if 'paid' in beat:
                lines.append('Trả '+beat['paid'])
    save(root/'phien-ban.json',dict(version=ver, outline=digest(root/'dan-y.json'),plan=digest(root/'ke-hoach.json')))
    (root/'nhap').mkdir(exist_ok=True)
    (root/'viet.md').write_text('\n'.join(lines))


def verify(root,sha):
    ver=studio.version()
    require(ver['commit']==sha and read(root/'phien-ban.json')==dict(version=ver,outline=digest(root/'dan-y.json'),
            plan=digest(root/'ke-hoach.json')), 'code or inputs changed')


def hashes(root,folder,count):
    paths=sorted((root/folder).glob('chuong-*.md'))
    require([p.name for p in paths]==[f'chuong-{n:03d}.md' for n in range(1,count+1)],'missing chapter')
    stamps=[digest(p) for p in paths]
    require(len(set(stamps))==count and all(p.read_text().strip() for p in paths),'duplicate or empty')
    return stamps


def context(root,sha,n):
    verify(root,sha)
    plan,spec,beats=design(root)
    require(1<=n<=len(beats),'invalid number')
    prev=hashes(root,'nhap',n-1)
    require(not (root/'ban-nhap.json').exists(),'draft frozen')
    beat,canon=beats[n-1]
    parts=(root/'viet.md').read_text().split('\n\n')
    tail=(root/f'nhap/chuong-{n-1:03d}.md').read_text()[-1600:] if n>1 else ''
    with tempfile.TemporaryDirectory() as tmp, open_story_db(Path(tmp)/'ctx.db') as db:
        init_db(db,title=plan['title'],genre=spec['lenses'][0])
        ctx=assemble_context_pack(db,chapter=n,prev_tail=tail,beat_summary=beat['beat_summary'])
        data=dict(previous=prev,chapter=n,day=canon['story_day'],tokens=ctx['estimated_tokens'])
        path=root/f'truoc-{n:02}.json'
        if path.exists():
            require(read(path)==data,'previous draft changed')
        else:
            save(path,data)
        print(parts[0],parts[n],tail,sep='\n')


def preflight_opening(path, *, ancient=False):
    """Run strict V3 style checks on a candidate opening BEFORE byte-locking Ch.1."""
    res = analyze_chapter_prose(Path(path).read_text(encoding='utf-8'), ancient=ancient)
    hard = [f for f in res['flags'] if f in STRICT_BLOCK_FLAGS]
    require(not hard, f"opening failed strict V3 gate: {hard}")
    return res


def freeze(root,sha,writer):
    verify(root,sha)
    require(writer.strip(),'writer session required')
    plan, spec, beats = design(root)
    stamps=hashes(root,'nhap',len(beats))
    ancient = spec['lenses'][0] in ('xianxia', 'wuxia', 'historical')
    preflight_opening(root/'nhap/chuong-001.md', ancient=ancient)
    for n in range(1,len(stamps)+1):
        require(read(root/f'truoc-{n:02}.json')['previous']==stamps[:n-1],'missing draft context')
    save(root/'ban-nhap.json',dict(writer=writer,chapters=stamps))


def packet(spec,beat,canon,entry,model):
    n=beat['chapter']
    lens=spec['lenses'][0]
    fields(entry,'reading weak next cut')
    require(entry['chapter']==n and entry['decision']=='keep',f'editor must resolve ch.{n}')
    a,b,c=entry['quotes']
    claims=[]; events=[]
    for key,claim,quote,why in entry['facts']:
        claims.append(dict(id=key,claim=claim,quote=quote,why=why))
        events.append(dict(chapter=n,story_day=canon['story_day'],event_type='fact_assert',subject_id=key,
                           payload=dict(text=claim),evidence_quote=quote))
    reader=dict(promise_effect=entry['reading'],consequence=beat['consequence'],emotional_turn=beat['emotion_out'],
                resistance=beat['response'],weak_spot=entry['weak'],next_question=entry['next'],
                choice_quote=a,turn_quote=b,payoff_quote=c,scores=dict(zip(AXES,entry['reader'],strict=True)))
    reader['continue']=entry['continue']
    critic=dict(chapter=n,model=model,scores=dict(zip(REQUIRED_CRAFT_SCORES,entry['scores'],strict=True)),
                logic_audit=notes(LOGIC_AUDIT_KEYS,entry['logic']),reader=reader,issues=[])
    critic['pass']=True
    moves=[dict(key=k,before=x,after=y,trigger_quote=a,behavior_quote=b) for k,x,y in entry['moves']]
    scene=dict(goal=beat['pressure_goal'],tactic=beat['choice'],outcome=beat['response'],cause_type='choice',
               cause_quote=a,effect_quote=b,motive=beat['beat_audit']['npc_interests']['note'],cost=beat['consequence'],
               cut_test=entry['cut'],lenses={lens:dict(reading=entry['reading'],quote=c)},checks=entry.get('checks',[]),
               changes=moves,setup_quote=entry.get('setup'))
    edit=dict(chapter=n,lens=lens,reading=entry['reading'],quote=c,doubt=entry['weak'],decision='keep',facts=claims)
    return dict(beat=beat,canon=canon,critic=critic,events=events,editor=scene,studio=edit,
                summary=' '.join(f['claim'].rstrip('.')+'.' for f in claims))


def opening_guard(chapters):
    seen={}
    for n,t in chapters.items():
        body=' '.join(studio.words(t))
        require(not re.search(r'\b(nhiều năm sau|mười năm sau|hết truyện|hết toàn truyện)\b',body[-2400:]),'epilogue in opening')
        for s in re.split(r'[.!?\n]+',t):
            key=' '.join(studio.words(s))
            if len(key.split())>=14:
                require(key not in seen, f"repeated sentence {seen.get(key)} and {n}: {s[:55]}")
                seen[key]=n


def build(root,sha,dest):
    verify(root,sha)
    plan,spec,beats=design(root)
    draft=read(root/'ban-nhap.json')
    require(draft['chapters']==hashes(root,'nhap',len(beats)), 'draft changed')
    hashes(root,'chuong',len(beats))
    first=read(root/'doc-lan-dau.json')
    fields(first,'editor verdict')
    require(first['editor'].strip().casefold()!=draft['writer'].strip().casefold(),'separate editor session required')
    require(len(first['notes'])==len(beats),'read whole draft first')
    for n,(q,doubt) in enumerate(first['notes'],1):
        editorial.evidence((root/f'nhap/chuong-{n:03d}.md').read_text(),q)
        require(doubt.strip(),'missing draft finding')
    edits=read(root/'bien-tap.json')
    require(len(edits)==len(beats),'missing edit')
    states = {}
    for n, entry in enumerate(edits,1):
        for key,_,_ in entry['moves']:
            states.setdefault(key,set()).add(n)
    require(any(len(chapters)>=2 for chapters in states.values()),'track at least one recurring state')
    for n in range(1,len(beats)+1):
        require(read(root/f'truoc-{n:02}.json')['previous']==draft['chapters'][:n-1], 'broken context chain')
    paths={i:root/f'chuong/chuong-{i:03d}.md' for i in range(1,len(beats)+1)}
    texts={i:p.read_text() for i,p in paths.items()}
    opening_guard(texts)
    drafts=[(root/f'nhap/chuong-{n:03d}.md').read_text() for n in paths]
    delta=revision.check(drafts,list(texts.values()),edits,beats)
    dest.mkdir(parents=True,exist_ok=True)
    save(dest/'doi-chieu.json',delta)
    dbfile=dest/'story.sqlite3'
    require(not dbfile.exists(),'use fresh output')
    with open_story_db(dbfile) as db:
        init_db(db,title=plan['title'],genre=spec['lenses'][0])
        craft.configure(db,spec)
        receipts=[]
        for n,((beat,canon),entry) in enumerate(zip(beats,edits),1):
            ctx=assemble_context_pack(db,chapter=n,beat=beat,beat_summary=beat['beat_summary'],
                                      prev_tail=paths[n-1].read_text()[-1500:] if n>1 else '')
            (dest/f'ngu-canh-{n:02}.md').write_text(ctx['markdown'])
            pkt=packet(spec,beat,canon,entry,first['editor'])
            save(dest/f'duyet-{n:02}.json',pkt)
            receipts.append(review.finalize(db,paths[n],pkt))
        result=review.audit(db,root/'chuong',len(beats))
        require(len(result['pending'])>=1,'closed arc')
        save(dest/'the-gioi.json',export_world_state_snapshot(db))
        require(db.execute('pragma integrity_check').fetchone()[0]=='ok','database corrupt')
        report=dict(version=sha,revision=digest(dest/"doi-chieu.json"),writer=draft['writer'],editor=first['editor'],first=digest(root/'doc-lan-dau.json'),
                    audit=result,receipts=receipts,pacing=pacing_report(db),status='awaiting_reader')
        save(dest/'kiem-tra.json',report)
        return report


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['start','context','freeze','build'])
    parser.add_argument('root',type=Path)
    parser.add_argument('sha')
    parser.add_argument('--writer',default='')
    parser.add_argument('--chapter',type=int)
    args=parser.parse_args()
    if args.action=='start':
        start(args.root,args.sha)
    elif args.action=='context':
        context(args.root,args.sha,args.chapter)
    elif args.action=='freeze':
        freeze(args.root,args.sha,args.writer)
    else:
        with tempfile.TemporaryDirectory(dir=args.root) as d:
            out=Path(d)/'theo-doi'
            data=build(args.root,args.sha,out)
            out.rename(args.root/'theo-doi')
            print(json.dumps(data['audit']['warnings'],ensure_ascii=False))

"""Check edits against both texts, not just a final state label."""
import difflib
import re
from .craft import require
from .editorial import evidence
from .studio import words

VOICE = {
    'romance': 'Để người kia hiểu sai một cử chỉ có hai nghĩa. Ai chủ động lần kế và họ liều mất gì?',
    'comedy': 'Đặt câu đắt ở cuối nhịp. Đọc bỏ mọi tiếng cười của đám đông. Trò trở lại phải đổi bên chịu trận.',
    'horror': 'Cho người đọc tự nhận ra một sai lệch từ thói quen trong nhà. Giấu lời giải tới sau lựa chọn nguy hiểm.',
}
STYLE = ('Mỗi người có cách né tránh và vốn từ của nghề mình. Đọc thoại bỏ tên xem có nhận ra người nói. '
         'Đặt cảnh ở nơi một người cần điều người kia ngại cho. Chọn chi tiết không thể đem sang truyện khác. '
         'Dừng ngay sau hình ảnh hoặc câu nói đủ sức tự đứng. Tránh bình giảng, điểm lại đạo cụ, báo trước cảm xúc và chép lời hướng dẫn.')

def key(text):
    value=' '.join(words(text))
    require(value, 'empty action')
    return value

def blocks(old,new):
    left,right=old.splitlines(),new.splitlines()
    return [dict(before=left[a:b], after=right[c:d]) for tag,a,b,c,d in
            difflib.SequenceMatcher(None,left,right,autojunk=False).get_opcodes() if tag!='equal']

def check(drafts,finals,edits,beats):
    done, report = {}, []
    for n,(old,new,entry,(beat,canon)) in enumerate(zip(drafts,finals,edits,beats,strict=True),1):
        before,after,space,access,voice=entry['revision']
        evidence(old,before)
        evidence(new,after)
        changes=blocks(old,new)
        if changes:
            require(any(' '.join(q.split()) not in ' '.join(other.split())
                        for q,other in [(before,new),(after,old)]),f'cite an actual edit {n}')
        require(all(isinstance(t,str) and len(t.split())>=4 for t in (space,access,voice)),f'read edit {n}')
        links=entry['links']
        require(isinstance(links,list) and (n==1 or any(link[0]==n-1 for link in links)), f'check previous chapter {n}')
        for i,q1,q2,reason in links:
            require(type(i) is int and 1<=i<n and len(reason.split())>=4,'bad continuity link')
            evidence(finals[i-1],q1)
            evidence(new,q2)
        # Track the actual effect independently of the event id or chosen wording.
        require(entry['effects'] and len(entry['effects'])==len(entry['facts']), 'one effect per fact')
        for action, fact in zip(entry['effects'],entry['facts']):
            ident=key(action)
            require(ident not in done,f'repeated outcome {ident} in {done.get(ident)} and {n}')
            done[ident]=n
            evidence(new,fact[2])
        for item in entry.get('transfers',[]):
            obj,who,place,receiver,destination,q=item
            require(key(place)==key(destination),f'out of reach {n}: {obj}')
            require(key(who)!=key(receiver),'same receiver')
            evidence(new,q)
        for day,when,q in entry.get('appointments',[]):
            require(type(when) is int and n<when<=len(beats),'invalid promised chapter')
            evidence(new,q)
            require(day==beats[when-1][1]['story_day'],f'calendar mismatch {n}')
            if re.search(r'\b(ngày mai|sáng mai|tối mai|mai con|mai em)\b',key(q)):
                require(day==canon['story_day']+1,'tomorrow mismatch')
        body=key(new)
        require(not re.search(r'\b(dư âm buồn nhẹ|điểm nhấn thị giác|một cách tự vệ nữa đã mất|đường lui đang hẹp dần)\b',body),
                f'directorial prose {n}')
        signals=[]
        for i,earlier in enumerate(finals[:n-1],1):
            for verb in ('đo','trao','nhận','gặp','mở','đưa','thấy','biết','hứa'):
                if re.search(r'\b(?:không|chưa|chẳng) (?:hề |từng )?'+verb+r'\b',body) and verb in words(earlier):
                    signals.append([i,verb])
        report.append(dict(chapter=n,changes=changes,possible_denials=signals,links=links,
                           revision=entry['revision'],effects=entry['effects']))
    return report

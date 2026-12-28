"""Text-only first reads with sealed order and evidence-bound comparison."""
import hashlib
import json
import secrets
from pathlib import Path

from .craft import fields, require
from .editorial import evidence

AXES = ('premise', 'opening', 'character', 'emotion', 'dialogue', 'prose',
        'pacing', 'continuity', 'genre', 'retention')


def dump(path, data):
    with path.open('x', encoding='utf-8') as out:
        json.dump(data, out, indent=2, ensure_ascii=False)


def signature(body):
    return hashlib.sha256(body.encode()).hexdigest()


def prepare(out, folders, start, count):
    require(1 <= len(folders) <= 2 and start > 0 and count > 0, 'expected one or two books and positive range')
    books = []
    for folder in folders:
        parts = [(folder / f'chuong-{i:03d}.md').read_text(encoding='utf-8')
                 for i in range(start, start+count)]
        require(all(p.strip() for p in parts), 'empty chapter')
        books.append(parts)
    if len(books) == 2:
        require(books[0] != books[1], 'identical books')
    order = list(range(len(books)))
    secrets.SystemRandom().shuffle(order)
    view = out / 'doc'
    out.mkdir(parents=True, exist_ok=False)
    view.mkdir()
    key, form = {}, {}
    for label, index in zip('AB', order):
        key[label] = {'source': str(folders[index].resolve()), 'index': index, 'hashes': {}}
        form[label] = {'scores': dict.fromkeys(AXES), 'notes': [], 'verdict': '', 'weakest': None,
                       'question': '', 'counterexample': '', 'genre_test': '', 'decision': '', 'resolution': ''}
        for n, body in enumerate(books[index], start):
            name = f'{label}-{n:03d}.md'
            key[label]['hashes'][str(n)] = signature(body)
            (view / name).write_text(body, encoding='utf-8')
            form[label]['notes'].append(dict(chapter=n, quote='', effect='', doubt=''))
    dump(out / 'khoa.json', key)
    dump(view / 'phieu.json', {'reader': '', 'books': form})


def evaluate(out, report, writer):
    key = json.loads((out / 'khoa.json').read_text(encoding='utf-8'))
    fields(report, 'reader')
    require(writer.strip() and report['reader'].strip().casefold() != writer.strip().casefold(), 'use a separate reader')
    require(set(report['books']) == set(key), 'incomplete comparison')
    ranked = []
    for label, book in report['books'].items():
        fields(book, 'verdict question counterexample genre_test')
        scores = book['scores']
        require(set(scores) == set(AXES) and all(type(s) in (int,float) and 0 <= s <= 10 for s in scores.values()),
                'all ten scores must be 0–10')
        meta = key[label]
        require([note['chapter'] for note in book['notes']] == list(map(int,meta['hashes'])), 'missing chapter read')
        require(str(book['weakest']) in meta['hashes'], 'missing weakest chapter')
        for note in book['notes']:
            fields(note, 'effect doubt quote')
            n = note['chapter']
            text = (out / 'doc' / f'{label}-{n:03d}.md').read_text(encoding='utf-8')
            source = (Path(meta['source']) / f'chuong-{n:03d}.md').read_text(encoding='utf-8')
            require(signature(text) == meta['hashes'][str(n)] == signature(source), 'text changed')
            evidence(text, note['quote'])
        ranked.append(dict(index=meta['index'], source=meta['source'], label=label,
                           mean=round(sum(scores.values()) / len(AXES), 3), scores=scores))
    ranked.sort(key=lambda r: r['index'])
    result = dict(reader=report['reader'], books=ranked)
    if len(ranked) == 2:
        result['delta'] = {k: round(ranked[1]['scores'][k]-ranked[0]['scores'][k], 3) for k in AXES}
        result['mean_delta'] = round(ranked[1]['mean']-ranked[0]['mean'], 3)
    return result


def release(out, report, writer, directory, count, audit):
    """Sign-off is explicit. A valid score sheet alone cannot release a manuscript."""
    result = evaluate(out, report, writer)
    matches = [r for r in result['books'] if r['source'] == str(directory.resolve())]
    require(len(matches) == 1, 'wrong manuscript')
    row = matches[0]
    book = report['books'][row['label']]
    require([note['chapter'] for note in book['notes']] == list(range(1,count+1)), 'review full manuscript')
    require(book.get('decision') == 'accept', 'independent revision requested or missing decision')
    fields(book, 'resolution')
    require(not any(isinstance(w,str) and w.startswith(('Overdue:', 'Undated commitment:', 'Check open commitment'))
                    for w in audit['warnings']), 'resolve overdue or undated promises')
    return dict(reader=result['reader'], mean=row['mean'], resolution=book['resolution'])


def revision_compare(root, out, report):
    """Unseal only after scoring. Match the exact frozen draft and production text."""
    from .studio import read, digest
    audit = read(root/'theo-doi/kiem-tra.json')
    require(audit['revision']==digest(root/'theo-doi/doi-chieu.json'),'changed revision log')
    require(report['reader'].strip().casefold()!=audit['editor'].strip().casefold(),'editor cannot review')
    result=evaluate(out,report,audit['writer'])
    draft=read(root/'ban-nhap.json')
    require(len(result['books'])==2,'need draft and edit')
    for row,folder in zip(result['books'],('nhap','chuong')):
        require(row['source']==str((root/folder).resolve()),'wrong source order')
        book=report['books'][row['label']]
        require([n['chapter'] for n in book['notes']]==list(range(1,len(draft['chapters'])+1)),'incomplete read')
        require(book['decision'] in ('accept','revise'),'missing decision')
        fields(book,'resolution')
    require([digest(root/f'nhap/chuong-{n:03d}.md') for n in range(1,len(draft['chapters'])+1)]==draft['chapters'],'changed draft')
    result['regressions']=[k for k,d in result['delta'].items() if d<0]
    return result

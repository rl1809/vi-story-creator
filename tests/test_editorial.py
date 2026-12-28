import json
import tempfile
import unittest
from pathlib import Path

from longform import blind, craft, editorial, genres, review
from longform.bca import assemble_context_pack
from longform.story_db import init_db, open_story_db
from test_reader import SPEC, packet

PEOPLE = dict(an=dict(born=1996, aliases=['An']), ba=dict(born=1998, aliases=['Ba']),
              cu=dict(died=2005, aliases=['ông Cử']))
STRICT = dict(SPEC, editorial=True, lifespans=PEOPLE, seniority=[dict(older='an', younger='ba')],
              initial_state={'trust': '0'})


def scene(n, text, spec=STRICT):
    a,b,c = text.splitlines()[::2]
    return dict(goal='Gặp mẹ', tactic='Về làng', outcome='Mất nhà', cause_type='choice',
                cause_quote=a, effect_quote=b, motive='Đòi lại nhà', cost='Lỡ thi', cut_test='Dừng ở chữ ký',
                lenses={k: dict(reading=craft.LENSES[k], quote=c) for k in spec['lenses']},
                checks=[], changes=[dict(key='trust', before=str(n-1), after=str(n),
                                         trigger_quote=a, behavior_quote=b)],
                setup_quote=packet(1)[1].splitlines()[0])


class Editing(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db = self.root/'book.db'
        with open_story_db(self.db) as db:
            init_db(db)
            craft.configure(db, STRICT)

    def submit(self, n, edit=lambda p: None):
        p, text = packet(n)
        p['canon']['story_day'] = n
        p['editor'] = scene(n, text)
        edit(p)
        f = self.root/f'chuong-{n:03d}.md'
        f.write_text(text)
        with open_story_db(self.db) as db:
            db.execute('BEGIN IMMEDIATE')
            return review.finalize(db, f, p)

    def test_relative_age_and_order(self):
        action = dict(kind='action', actor='cu', action='gửi', age=15, age_of='ba', status='fact',
                      quote='Ông Cử gửi đồ khi Ba mười lăm tuổi.')
        self.assertEqual(editorial.year_range(action, PEOPLE), (2013,2014))
        self.assertEqual(editorial.year_range(dict(reference_year=2026,years_before=21), PEOPLE),(2005,2005))
        with self.assertRaises(ValueError):
            editorial.year_range(dict(action,year=2004), PEOPLE)
        text = packet(1)[1]
        data = scene(1,text)
        for bad in (action, dict(kind='seniority', older='ba', younger='an', status='fact',
                                 quote='Ba là anh trai của An.')):
            data['checks'] = [bad]
            with self.assertRaisesRegex(ValueError, 'contradictory'):
                editorial.check_scene(STRICT,text+' '+bad['quote'], data, {'trust':'0'})
            data['checks'] = [dict(bad, status='claim', source='nhân chứng')]
            self.assertEqual(editorial.check_scene(STRICT,text+' '+bad['quote'],data,{'trust':'0'})[0]['code'],
                             'DISPUTED_CLAIM')
        data['checks'] = [dict(action, actor='an', quote='An trao đồ khi Ba mười lăm tuổi.')]
        editorial.check_scene(STRICT,text+' '+data['checks'][0]['quote'], data, {'trust':'0'})

    def test_state_and_payoff(self):
        self.submit(1)
        with self.assertRaisesRegex(ValueError,'state conflict'):
            self.submit(2, lambda p: p['editor']['changes'][0].update(before='bogus'))
        with self.assertRaisesRegex(ValueError,'evidence'):
            self.submit(2, lambda p: p['editor'].update(setup_quote='Sai nguồn của câu trước.'))
        with open_story_db(self.db) as db:
            self.assertIn('trust = 1',craft.guide(db,2))
            self.assertIn('trust = 0',craft.guide(db,1))
        self.submit(2)
        with open_story_db(self.db) as db:
            result = review.audit(db,self.root,2)
            self.assertEqual(result['state']['trust'],'2')
            self.assertIn('COMPARE_SCENES',str(result['warnings']))

    def test_deadlines(self):
        def add(p, **extra):
            p['events'].append(dict(p['events'][0], event_type='commitment_add',
                                    payload=dict(text='Giao nhà',**extra)))
        with self.assertRaisesRegex(ValueError,'deadline'):
            self.submit(1,add)
        self.submit(1,lambda p:add(p,due_day=1))
        with self.assertRaisesRegex(ValueError,'commitment'):
            self.submit(2)
        def close(p):
            p['events'].append(dict(p['events'][0],event_type='commitment_done'))
        self.submit(2,close)
        with open_story_db(self.db) as db:
            self.assertFalse(editorial.due_warnings(db,2,2))

    def test_genre_coverage(self):
        text = packet(1)[1]
        with open_story_db(self.db) as db:
            for selection in [genres.suggest(k) for k in genres.PACKS]+[{'lenses':[k]} for k in craft.LENSES]:
                spec = {**STRICT,**selection}
                craft.configure(db,spec)
                editorial.check_scene(spec,text,scene(1,text,spec),{'trust':'0'})
        with self.assertRaises(KeyError):
            editorial.check_scene(STRICT, text, dict(scene(1,text), lenses={}), {'trust':'0'})

    def test_ten_chapter_editorial_flow_each_pack(self):
        # Synthetic passages test wiring, not the literary merits of a genre.
        for pack in genres.PACKS:
            with self.subTest(pack=pack), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                spec = dict(STRICT, **genres.suggest(pack))
                with open_story_db(root/'book.db') as db:
                    init_db(db)
                    craft.configure(db,spec)
                    for n in range(1,11):
                        p,text = packet(n)
                        p['editor'] = scene(n,text,spec)
                        p['beat'].update(choice=f'Quyết định {n}', ending=f'kết {n%3}')
                        if n%2:
                            p['beat'].pop('paid',None)
                            p['beat'].update(seed=f'Câu hỏi {n}', due=n+1)
                        else:
                            p['beat']['paid'] = f'Câu hỏi {n-1}'
                            p['editor']['setup_quote'] = packet(n-1)[1].splitlines()[0]
                        p['canon'].update(story_day=n, is_payoff=n%2==0,
                                          conflict_type='family' if n%2 else 'internal')
                        fp = root/f'chuong-{n:03d}.md'
                        fp.write_text(text)
                        ctx = assemble_context_pack(db, chapter=n, beat=p['beat'])
                        self.assertLessEqual(ctx['estimated_tokens'],8000)
                        for k in spec['lenses']:
                            self.assertIn(craft.LENSES[k],ctx['markdown'])
                        self.assertIn(f'trust = {n-1}',ctx['markdown'])
                        self.assertNotIn('Sảng văn:',ctx['markdown'])
                        review.finalize(db,fp,p)
                    result = review.audit(db,root,10)
                    self.assertFalse(result['pending'])
                    self.assertEqual(result['state']['trust'],'10')

    def test_unreported_early_mention(self):
        spec = dict(STRICT, reveal_cues=[dict(fact='letter',terms=['tờ thư','ông An'],from_ch=4)])
        editorial.config(spec)
        text = 'Đây là tờ  thư do Ông An ký.'
        self.assertEqual(editorial.release_cues(spec,3,text)[0]['fact'],'letter')
        self.assertFalse(editorial.release_cues(spec,4,text))
        self.assertFalse(editorial.release_cues(spec,2,'Ông An đi rồi.'))
        self.assertIn('VERIFY_CUSTODY', str(editorial.prose_flags(1,'Tôi cầm theo lúc nào không nhớ.',{})))

    def test_prose_and_chance(self):
        body = 'Mai họp rồi. Ông ấy gửi quà năm con mười lăm tuổi. Hóa ra là anh trai.'
        codes = {h['code'] for h in editorial.prose_flags(1,body,PEOPLE)}
        self.assertTrue({'VERIFY_KINSHIP','VERIFY_RELATIVE_AGE','VERIFY_CALENDAR','TRY_CUT_COMMENT'} <= codes)
        p,text = packet(1)
        p['editor'] = dict(scene(1,text),cause_type='chance')
        self.assertIn('CHECK_CONVENIENCE',str(editorial.cluster({1:body,3:body},{1:p,3:p})))

    def test_blind_pack(self):
        folders = [self.root/'first',self.root/'second']
        for i,f in enumerate(folders):
            f.mkdir()
            (f/'chuong-001.md').write_text(f'Người về lúc trời mưa {i}')
            (f/'spoilers.json').write_text('secret')
        out = self.root/'blind'
        blind.prepare(out,folders,1,1)
        form = json.loads((out/'doc/phieu.json').read_text())
        self.assertEqual(len(list((out/'doc').iterdir())),3)
        form['reader']='editor'
        for label,book in form['books'].items():
            book.update(weakest=1,verdict='revise',question='why',counterexample='rain',genre_test='fear')
            book['scores']=dict.fromkeys(blind.AXES,7 if (out/'doc'/f'{label}-001.md').read_text().endswith('0') else 8)
            book['notes'][0].update(effect='quiet',doubt='timing',quote='Người về lúc trời mưa')
        with self.assertRaises(ValueError):
            blind.evaluate(out,form,'Editor')
        self.assertEqual(blind.evaluate(out,form,'Muse')['mean_delta'],1)
        with self.assertRaisesRegex(ValueError,'decision'):
            blind.release(out,form,'Muse',folders[0],1,{'warnings':[]})
        for book in form['books'].values():
            book.update(decision='accept',resolution='Checked the calendar')
        blind.release(out,form,'Muse',folders[0],1,{'warnings':[]})
        with self.assertRaisesRegex(ValueError,'resolve'):
            blind.release(out,form,'Muse',folders[0],1,{'warnings':['Undated commitment: abc']})
        (folders[0]/'chuong-001.md').write_text('Người về lúc trời mưa rồi.')
        with self.assertRaisesRegex(ValueError,'changed'):
            blind.evaluate(out,form,'Muse')

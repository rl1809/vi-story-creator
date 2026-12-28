import unittest
from longform import production, review, studio


class Production(unittest.TestCase):
    def test_repeat(self):
        event=dict(subject_id='lap-gieng',event_type='fact_assert')
        fact=dict(id='lap-gieng',quote='Họ thả đá xuống giếng.')
        pkt=dict(events=[event],studio=dict(facts=[fact]))
        seen={}
        review.unique_events(pkt,seen)
        fact['quote']='Xóm tôi lấp giếng rồi.'
        with self.assertRaises(ValueError):
            review.unique_events(pkt,seen)

    def test_opening(self):
        with self.assertRaises(ValueError):
            production.opening_guard({1:'Nhiều năm sau, làng đã đổi khác.'})
        line='Đêm đó bà ngoại lấy lược gỗ cất dưới đáy rương của người đàn bà tóc dài.'
        with self.assertRaises(ValueError):
            production.opening_guard({1:line,2:line})

    def test_editor_maps_anchors(self):
        quote='Em để nó ở đây, dưới cái bào.'
        fact=dict(id='tra',claim='Em để nó ở đây',quote=quote,why='Cô trả chìa bằng cách để nó dưới cái bào.')
        edit=dict(facts=[fact],reading='rạn nứt',quote=quote,doubt='vội',decision='keep',lens='romance')
        plan=dict(must=[['trả','chìa']])
        studio.production_claims(quote,plan,edit,'romance')
        fact['why']='Nó nằm dưới cái bào.'
        with self.assertRaises(ValueError):
            studio.production_claims(quote,plan,edit,'romance')

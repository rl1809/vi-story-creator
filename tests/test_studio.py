import unittest
from longform import studio


class Studio(unittest.TestCase):
    def test_mismatch(self):
        quote="Tôi mở tủ, lấy bản chưa tẩy ra chụp bằng máy của chị."
        for claim in ["Hải lấy ảnh của mình","Tôi lấy lại ảnh","Tôi lấy bản ảnh"]:
            with self.assertRaises(ValueError):
                studio.ground(quote, claim, quote)
        for word in ["chưa","không","suýt","định"]:
            q=f"An {word} trả chìa khóa."
            with self.assertRaises(ValueError):
                studio.ground(q,"An trả chìa khóa",q)

    def test_lenses(self):
        for lens in studio.RUBRICS:
            q="An trả chìa khóa cho tôi."
            edit=dict(lens=lens,chapter=1,reading="Thay đổi",doubt="Sao lại trả?",decision="keep",
                      quote=q,facts=[dict(claim="An trả chìa khóa",quote=q)])
            spec=dict(lenses=[lens],studio=dict(lens=lens,chapters=[dict(must=[["trả","chìa"]])]))
            p=dict(studio=edit,canon=dict(chapter=1),events=[],summary="An trả chìa khóa.")
            studio.verify_packet(spec,p,q)
            p["summary"]+=" Lấy ảnh."
            with self.assertRaises(ValueError):
                studio.verify_packet(spec,p,q)
            with self.assertRaises(ValueError):
                studio.check(q,dict(must=[["lấy","ảnh"]]),edit,lens)

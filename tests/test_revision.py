import unittest
from longform.revision import check


class Revision(unittest.TestCase):
    def setUp(self):
        self.old='Bà chạy ra sân sau.'
        self.new='Bà đứng ở ngưỡng cửa.'
        self.entry=dict(revision=[self.old,self.new]+['Bà đến cạnh cháu rồi']*3,
                        links=[],effects=['gặp cháu'],facts=[['id','claim',self.new,'why']])
        self.beats=[({},dict(story_day=i)) for i in [1,3]]

    def test_transfer(self):
        self.entry['transfers']=[['tay','bà','cửa','cháu','giếng',self.new]]
        with self.assertRaisesRegex(ValueError,'reach'):
            check([self.old],[self.new],[self.entry],self.beats[:1])
        self.entry['transfers'][0][4]='cửa'
        self.assertTrue(check([self.old],[self.new],[self.entry],self.beats[:1])[0]['changes'])

    def test_claim_and_clock(self):
        second=dict(self.entry,links=[[1,self.new,self.new,'Hai người còn đứng đó']])
        with self.assertRaisesRegex(ValueError,'repeated outcome'):
            check([self.old]*2,[self.new]*2,[self.entry,second],self.beats)
        self.entry['appointments']=[[3,2,'Sáng mai con sẽ đi']]
        with self.assertRaisesRegex(ValueError,'tomorrow'):
            check([self.old]*2,[self.new+' Sáng mai con sẽ đi',self.new],[self.entry,second],self.beats)

    def test_false_edit(self):
        self.entry['revision'][0]=self.new
        with self.assertRaisesRegex(ValueError,'actual edit'):
            check([self.new+' thêm'],[self.new],[self.entry],self.beats[:1])

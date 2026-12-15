import tempfile
import unittest
from pathlib import Path
from volatile import canonical, matches, sha
from alerts import collect

class ShadowEvidence(unittest.TestCase):
    url='https://thrillshare-cmsv2.services.thrillshare.com/calendar'
    data=b'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:12345678-abcd-1234-4321-123456789abc\nDTSTAMP:20261215T050000Z\nDTSTART:20270305T120000Z\nSUMMARY:No School\nEND:VEVENT\nEND:VCALENDAR'
    def test_noise(self):
        changed=self.data.replace(b'12345678-',b'deadbeef-').replace(b'050000Z',b'060000Z')
        self.assertIsNotNone(canonical(self.url,self.data))
        self.assertEqual(canonical(self.url,self.data),canonical(self.url,changed))
    def test_changes(self):
        for old,new in [(b'120000Z',b'130000Z'),(b'No School',b'Early Release'),(b'SUMMARY:',b'STATUS:CANCELLED\nSUMMARY:')]:
            self.assertNotEqual(canonical(self.url,self.data),canonical(self.url,self.data.replace(old,new)))
    def test_malformed(self):
        for value in [self.data[:-3],self.data.replace(b'UID:',b'RECURRENCE-ID:'),self.data.replace(b'UID:',b'X:')]:
            self.assertIsNone(canonical(self.url,value))
    def test_no_broad_script_stripping(self):
        u='https://www.carman.k12.mi.us/'
        html=b'<body><script>calendar="1"</script></body>'
        self.assertNotEqual(canonical(u,html),canonical(u,html.replace(b'1',b'2')))
    def test_failure(self):
        self.assertFalse(matches(dict(retrieval='failed',equivalent_review=['old'],observed={'sha256':'new'}),{'sha256':'old'}))
    def test_notice(self):
        html=b'<html><a href="/a">School Cancellation</a><a href="https://other.example/">Snow day</a></html>'
        url='https://district.example/'
        state=dict(completed=[url],sources={url:dict(retrieval='retrieved',observed={'sha256':sha(html)})})
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/sha(html)).write_bytes(html)
            n=collect(state,root,lambda u:b'<main>Dec 15 2026 Snow day</main>')
            self.assertEqual(len(n),1)
            self.assertEqual(n[0]['status'],'review')
            def inaccessible(u):raise OSError()
            self.assertEqual(collect(state,root,inaccessible)[0]['status'],'unverified')
    def test_same_day(self):
        from alerts import grouped
        items=[dict(url='https://example.org/'+str(i),publication=d) for i,d in enumerate(['December 15, 2026','Dec 15 2026','Dec 16 2026'])]
        self.assertEqual([len(g['evidence']) for g in grouped(items)],[2,1])
    def test_inline_closure(self):
        from alerts import grouped
        import json
        message='District Schools will be closed for today.'
        url='https://school.example/live-feed'
        def inspect_post(text, stamp):
            html=('<html><div class="page-container-item"><div class="status">'+text+
                  '</div></div><script>['+json.dumps(message)+',"about 9 hours ago",[],[],"'+stamp+'"]</script></html>').encode()
            state=dict(completed=[url],sources={url:dict(retrieval='retrieved',observed={'sha256':sha(html)})})
            with tempfile.TemporaryDirectory() as d:
                (Path(d)/sha(html)).write_bytes(html)
                return grouped(collect(state,Path(d),lambda _:self.fail()))
        self.assertEqual(inspect_post(message,'2026-12-15 03:58:43')[0]['date_candidate'],'2026-12-15')
        self.assertIsNone(inspect_post(message,'invalid')[0]['date_candidate'])
        self.assertFalse(inspect_post('Athletic events canceled today','2026-12-15 03:58:43'))

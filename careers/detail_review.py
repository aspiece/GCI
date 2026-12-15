"""Supplement excerpts with missing requirements and PDF inventory links."""
from verification_engine import Page,save
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.parse import urljoin
import subprocess,json,re,datetime,concurrent.futures
def detail(u):
    try:
        with urlopen(Request(u,headers={'User-Agent':'GeneseeLearningLab vacancy verification/1.0'}),timeout=18) as r:
            raw=r.read(3000000)
            out=dict(url=u,final=r.url,at=datetime.datetime.now(datetime.timezone.utc).isoformat())
            if raw.startswith(b'%PDF'):
                out['text']=subprocess.check_output(['pdftotext','-','-'],input=raw,timeout=10).decode(errors='replace')[:24000]
            else:
                p=Page()
                p.feed(raw.decode(errors='replace'))
                out['text']=' '.join(' '.join(p.parts).split())[:45000]
                out['links']=[[c['label'].strip()[:130],urljoin(r.url,c['href'])] for c in p.controls if c.get('href') and not c['disabled']][:500]
            return out
    except Exception as e:return dict(url=u,error=str(e))
if __name__=='__main__':
    jobs=json.load(open('careers/jobs.json'))['jobs']
    journal=json.load(open('verification-journal.json'))['results']
    targets=[j['url'] for j in jobs if journal[j['id']].get('status')==200 and (journal[j['id']].get('applyControls') or journal[j['id']].get('classification')=='non_html_review')]
    targets+=list(dict.fromkeys(x['url'] for x in json.load(open('fallback-evidence.json'))['results'].values()))
    targets+=['https://www.applitrack.com/oaklandschools/OnlineApp/JobPostings/view.asp?category=Technology&embed=1','https://geneseelearninglab.com/careers/jobs.json']
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        save(Path('detail.json'),list(pool.map(detail,targets)))

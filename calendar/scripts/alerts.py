"""Collect official closure notices for review. Never infer attendance from a headline."""
import re
from urllib.parse import urljoin,urlsplit
from bs4 import BeautifulSoup
from engine import digest

signal=re.compile(r'\b(snow day|school (?:cancellation|clos(?:ing|ed|ure))|schools (?:are |will be )?closed|weather delay|two.hour delay)\b',re.I)

def collect(state,archive,fetch):
    notices={}
    for url in state['completed']:
        record=state['sources'][url]
        if record['retrieval']!='retrieved':
            continue
        path=archive/record['observed']['sha256']
        data=path.read_bytes()
        if digest(data)!=path.name:
            raise ValueError('Corrupt evidence')
        if b'<html' not in data[:4096].lower() or urlsplit(url).hostname in ('docs.google.com','drive.google.com'):
            continue
        page=BeautifulSoup(data,'html.parser')
        for link in page.select('a[href]'):
            target=urljoin(url,link['href']).split('#')[0]
            parsed=urlsplit(target)
            if not signal.search(link.get_text(' ',strip=True)) or parsed.scheme!='https' or parsed.netloc!=urlsplit(url).netloc or target in notices:
                continue
            item=notices[target]={'source':url,'url':target,'status':'unverified'}
            try:
                raw=fetch(target)
                article=BeautifulSoup(raw,'html.parser').select_one('main')
                if not article:
                    continue
                content=' '.join(article.stripped_strings)
                date=re.search(r'\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* +\d{1,2},? +20\d\d\b',content)
                if date and signal.search(content):
                    item.update(status='review',publication=date.group(),sha256=digest(raw))
                    (archive/digest(raw)).write_bytes(raw)
            except (OSError,ValueError):
                continue
    return list(notices.values())

def grouped(notices):
    """Review one host/day together while preserving separate supporting links."""
    from datetime import datetime
    groups={}
    for notice in notices:
        host=urlsplit(notice['url']).hostname
        day=None
        if notice.get('publication'):
            tokens=notice['publication'].replace(',','').split()
            tokens[0]=tokens[0][:3]
            try:
                day=datetime.strptime(' '.join(tokens),'%b %d %Y').date().isoformat()
            except ValueError:
                pass
        key=(host,day or notice['url'])
        groups.setdefault(key,dict(host=host,date_candidate=day,evidence=[]))['evidence'].append(notice)
    return list(groups.values())

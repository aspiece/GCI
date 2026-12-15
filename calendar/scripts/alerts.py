"""Collect official closure notices for review. Never infer attendance from a headline."""
import re
import json
from datetime import date as calendar_date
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
        # Only visible status posts qualify. Match the same post in the site's
        # serialized data to obtain its publication date, never the fetch date.
        for block in page.select('.page-container-item .status, article .status'):
            message=' '.join(block.stripped_strings)
            if not re.search(r'\b(?:schools? (?:will be |are )?closed (?:for )?(?:today|tomorrow)|no school (?:today|tomorrow))\b',message,re.I):
                continue
            key=digest(message.encode())
            notice=dict(source=url,url=url,sha256=path.name,post_sha256=key,status='unverified')
            notices[(url,key)]=notice
            dates=set()
            needle=json.dumps(message,ensure_ascii=False)
            markup=json.dumps(block.decode_contents().replace('<br/>','<br>').strip(),ensure_ascii=False).replace('<',r'\u003C')
            for script in page.find_all('script'):
                raw=script.string or ''
                for hit in re.finditer('|'.join(map(re.escape,{needle,markup})),raw):
                    stamp=re.match(r',"(?:about )?[^"]{1,40} ago",\[\],\[\],"(\d{4}-\d{2}-\d{2}) \d{2}:\d{2}:\d{2}"',raw[hit.end():])
                    if stamp:
                        try:
                            dates.add(calendar_date.fromisoformat(stamp[1]))
                        except ValueError:
                            pass
            if len(dates)==1:
                notice.update(status='review',publication=dates.pop().strftime('%b %d %Y'))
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

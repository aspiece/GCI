"""Narrow, content-verified equivalence for the shadow runner only."""
import hashlib
import re
from urllib.parse import urlsplit

def sha(data):
    return hashlib.sha256(data).hexdigest()

def canonical(url, data):
    host = urlsplit(url).hostname
    if host == "thrillshare-cmsv2.services.thrillshare.com":
        if not data.startswith(b'BEGIN:VCALENDAR') or not data.rstrip().endswith(b'END:VCALENDAR'):
            return None
        if re.search(rb'(?im)^(RECURRENCE-ID|RELATED-TO|METHOD|BEGIN:VALARM|ATTENDEE)[:;\r\n]',data):
            return None
        ids = set()
        parts = data.split(b'BEGIN:VEVENT')
        if len(parts)<2 or len(parts)-1 != data.count(b'END:VEVENT'):
            return None
        for part in parts[1:]:
            event = part.split(b'END:VEVENT')[0]
            uid = re.findall(rb'(?m)^UID:([0-9a-f-]{36})\r?$',event)
            stamp = re.findall(rb'(?m)^DTSTAMP:\d{8}T\d{6}Z\r?$',event)
            if len(uid)!=1 or len(stamp)!=1 or uid[0] in ids or event.count(b'UID:')!=1:
                return None
            ids.add(uid[0])
        return re.sub(rb'(?m)^(UID:[0-9a-f-]{36}|DTSTAMP:\d{8}T\d{6}Z)\r?$',b'',data)
    if host == 'www.carman.k12.mi.us' and b'</body>' in data:
        # Keep all content except generated Cloudflare scripts at the end of the page.
        body,end=data.rsplit(b'</body>',1)
        for _ in range(2):
            start=body.rstrip().rfind(b'<script')
            block=body[start:].rstrip()
            if start<0 or not block.endswith(b'</script>') or block.count(b'</script>')!=1:
                break
            if not ((block.startswith(b'<script>(function(){function c(){var b=a.contentDocument') and b'window.__CF$cv$params' in block and block.endswith(b'})();</script>'))
                    or re.fullmatch(rb'<script [^>]*src="https://static.cloudflareinsights.com/beacon.min.js/[^>]*></script>',block)):
                break
            body=body[:start]
        return body.rstrip()+b'</body>'+end
    return None

def mark(state, archive, prior):
    for url,r in state['sources'].items():
        r.pop('equivalent_review',None)
        if url not in state['completed'] or r.get('retrieval')!='retrieved':
            continue
        current=r['observed']['sha256']
        if urlsplit(url).hostname not in ('www.carman.k12.mi.us','thrillshare-cmsv2.services.thrillshare.com'):
            continue
        def normalized(folder, key):
            if not re.fullmatch('[a-f0-9]{64}',key) or not (folder/key).is_file():
                return None
            data=(folder/key).read_bytes()
            if sha(data)!=key:
                raise ValueError('Archive hash mismatch')
            body=canonical(url,data)
            return sha(body) if body else None
        value=normalized(archive,current)
        if not value:
            continue
        refs=r.setdefault('review_hashes_v1',{})
        previous=prior['sources'].get(url,{}).get('observed',{}).get('sha256')
        if previous and previous!=current and previous not in refs:
            refs[previous]=normalized(archive.parent/'baseline',previous)
        refs[current]=value
        r['equivalent_review']=[k for k,v in refs.items() if k!=current and v==value]

def matches(record,fp):
    if record.get('observed')==fp:
        return True
    return bool(isinstance(fp,dict) and record.get('retrieval')=='retrieved' and not fp.get('page_hashes')
                and fp.get('sha256') in record.get('equivalent_review',[])
                and record.get('review_hashes_v1',{}).get(record['observed']['sha256'])
                and record['review_hashes_v1'][record['observed']['sha256']]==record['review_hashes_v1'].get(fp['sha256']))

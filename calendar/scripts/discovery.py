"""Extract review candidates from calendar listings. Never fetch arbitrary links."""
import html
import re
from urllib.parse import urljoin, urlparse

LINK = re.compile(r'''(?:href\s*=\s*["']|(?=https://))([^"'<>\s\\]+?\.(?:pdf|png|jpe?g)(?:\?[^"'<>\s\\]*)?)(?=["'<>\s\\]|$)''', re.I)


def candidates(url, data, years):
    if b"<html" not in data[:4096].lower():
        return []
    text = html.unescape(data.decode("utf-8", "replace").replace(r"\/", "/"))
    found = set()
    for match in LINK.finditer(text):
        link = urljoin(url, match[1]).split("#")[0]
        parsed = urlparse(link)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            continue
        name = parsed.path.lower()
        if re.search(rf"{int(years[0][:4])-1}[-_/ ](?:{years[0][:4]}|{years[0][2:4]})", name):
            continue
        if ("calendar" in name or "school-year" in name) and any(
                y[:4] in name or y[2:] in name for y in years):
            found.add(link)
    # School pages can embed an escaped link whose year is only in the label.
    clean = text.replace(chr(92) + '"', '"').replace(chr(92) + "u003C", "<")
    for link, label in re.findall(r'href="(https://aptg[.]co/[A-Za-z0-9_-]+)"[^>]*>([^<]{1,120})<', clean):
        if "calendar" in label.lower() and any(y[:4] in label or y[2:] in label for y in years):
            found.add(link)
    return sorted(found)


def new_links(manifest, state, archive, years):
    known = {item["url"] for item in manifest}
    result = []
    for item in manifest:
        url = item["url"]
        record = state["sources"][url]
        if record["retrieval"] != "retrieved":
            continue
        sha = record["observed"]["sha256"]
        path = archive / sha
        if path.exists():
            with path.open("rb") as stream:
                if b"<html" in stream.read(4096).lower():
                    record["candidate_links"] = candidates(url, path.read_bytes(), years)
                else:
                    record.pop("candidate_links", None)
        for link in record.get("candidate_links", []):
            if link not in known:
                result.append({"listing": url, "candidate": link, "scope": item["scope"]})
                known.add(link)
    return result

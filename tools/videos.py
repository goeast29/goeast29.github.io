"""유튜브 채널의 최신 영상 3개를 index.html에 넣는다. 깃허브가 하루 한 번 실행한다.

이미 목록에 있는 영상은 손으로 다듬은 제목을 그대로 두고, 새 영상만 유튜브 제목으로 만든다.
"""
import html
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=UCwCoExl9-R38goTSo5PeFmA"
PAGE = Path(__file__).resolve().parent.parent / "index.html"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
LIST = re.compile(r'(<ul class="videos"[^>]*>\n)(.*?)(        </ul>)', re.S)
ITEM = re.compile(r' *<li><a href="https://www\.youtube\.com/watch\?v=([\w-]{11})".*?</li>\n', re.S)


def get(url):
    with urllib.request.urlopen(url, timeout=20) as r:
        return r.read()


def latest(xml):
    out = []
    for e in ET.fromstring(xml).findall("a:entry", NS):
        link = e.find("a:link[@rel='alternate']", NS)
        if link is not None and "/shorts/" in link.get("href", ""):
            continue  # 쇼츠는 세로 영상이라 뺌
        vid = e.findtext("yt:videoId", "", NS)
        if re.fullmatch(r"[\w-]{11}", vid):
            out.append((e.findtext("a:published", "", NS), vid, e.findtext("a:title", "", NS)))
    return [(v, t) for _, v, t in sorted(out, reverse=True)[:3]]


def split_title(title):
    """'제목 · 6학년 | 2026 학예회 #2' -> ('제목', '6학년, 2026 학예회')"""
    clean = re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]|#\d+\s*$", "", title)
    parts = [p.strip() for p in re.split(r"\s+[·|/]\s+", clean) if p.strip()]
    return (parts[0], ", ".join(parts[1:])) if parts else (title, "")


def picture(vid):
    big = f"https://i.ytimg.com/vi/{vid}/maxresdefault.jpg"
    try:
        get(big)
        return big
    except OSError:
        return f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"


def item(vid, title):
    head, sub = (html.escape(s) for s in split_title(title))
    return (
        f'          <li><a href="https://www.youtube.com/watch?v={vid}" target="_blank" rel="noopener">\n'
        f'            <img src="{picture(vid)}" width="1280" height="720" alt="" loading="lazy" referrerpolicy="no-referrer">\n'
        f"            <div><h3>{head}</h3>{f'<p>{sub}</p>' if sub else ''}</div>\n"
        "          </a></li>\n"
    )


def update(page, videos):
    m = LIST.search(page)
    if not m:
        sys.exit("index.html에서 영상 목록을 찾지 못함")
    old = {i.group(1): i.group(0) for i in ITEM.finditer(m.group(2))}
    new = "".join(old.get(v) or item(v, t) for v, t in videos)
    return page[: m.start(2)] + new + page[m.end(2):]


def main():
    for wait in (5, 20, 0):
        try:
            videos = latest(get(FEED))
            break
        except (OSError, ET.ParseError) as e:
            print(f"::warning::유튜브 목록을 읽지 못함: {e}")
            time.sleep(wait)
    else:
        return  # 다음 차례에 다시 함
    if len(videos) < 3:
        print("::warning::영상이 3개보다 적어 그대로 둠")
        return
    page = PAGE.read_bytes().decode("utf-8")
    crlf = "\r\n" in page
    page = page.replace("\r\n", "\n")
    new = update(page, videos)
    if new == page:
        print("새 영상 없음")
        return
    PAGE.write_bytes((new.replace("\n", "\r\n") if crlf else new).encode("utf-8"))
    print("바뀜:", ", ".join(v for v, _ in videos))


if __name__ == "__main__":
    main()

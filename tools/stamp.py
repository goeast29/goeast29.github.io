"""배포 전에 실행: 파일 내용이 바뀌면 주소 뒤 ?v= 값도 바뀌어, 브라우저에 남은 예전 파일이 새 화면에 섞이지 않는다.

python tools/stamp.py
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def stamp(page, pattern):
    text = page.read_text(encoding="utf-8")

    def version(m):
        data = (page.parent / m[2]).read_bytes().replace(b"\r\n", b"\n")
        return f"{m[1]}{m[2]}?v={hashlib.sha256(data).hexdigest()[:8]}{m[3]}"

    new = re.sub(pattern, version, text)
    if new != text:
        page.write_text(new, encoding="utf-8", newline="\n")
        print("바뀜:", page.relative_to(ROOT))


# style.css가 부르는 파일부터 표시해야 style.css의 값도 맞음
stamp(ROOT / "assets/css/style.css", r'(@import url\(")(\./[\w.-]+\.css)(?:\?v=\w+)?("\))')
for html in sorted(ROOT.glob("*.html")):
    stamp(html, r'((?:href|src)=")(assets/[\w./-]+)(?:\?v=\w+)?(")')

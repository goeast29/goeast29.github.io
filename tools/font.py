"""글꼴을 나눈다: 사이트에 쓰인 글자만 담은 작은 파일을 먼저 받고, 다른 글자는 나올 때만 더 받는다.

새 글을 많이 넣은 뒤에 실행: pip install fonttools brotli && python tools/font.py && python tools/stamp.py
원본은 assets/fonts/SUIT-Variable.woff2. 라이선스(OFL)에 따라 나눈 파일은 이름을 "Goeast Sans"로 바꾼다.
"""
import hashlib
import io
import re
from collections import Counter
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "assets/fonts"
SOURCE = FONTS / "SUIT-Variable.woff2"
CSS = ROOT / "assets/css/style.css"
NAME = "Goeast Sans"

used = Counter("".join(p.read_text(encoding="utf-8") for p in [*ROOT.glob("*.html"), ROOT / "assets/js/site.js"]))
have = sorted(TTFont(SOURCE).getBestCmap())
core = {c for c in have if chr(c) in used or c < 0x180 or 0x2000 <= c < 0x2070}
rest = [c for c in have if c not in core]
size = -(-len(rest) // 8)
groups = [sorted(core), *(rest[i:i + size] for i in range(0, len(rest), size))]


def ranges(codes):
    out, start, last = [], codes[0], codes[0]
    for c in [*codes[1:], None]:
        if c is not None and c == last + 1:
            last = c
            continue
        out.append(f"U+{start:X}" if start == last else f"U+{start:X}-{last:X}")
        start = last = c
    return ", ".join(out)


rules = []
for old in FONTS.glob("goeast-sans-*.woff2"):
    old.unlink()
for n, codes in enumerate(groups):
    options = subset.Options(layout_features=["*"], flavor="woff2", notdef_outline=True)
    font = subset.load_font(str(SOURCE), options)
    worker = subset.Subsetter(options)
    worker.populate(unicodes=codes)
    worker.subset(font)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16, 25):
            record.string = NAME.replace(" ", "") if record.nameID in (6, 25) else NAME
    data = io.BytesIO()
    subset.save_font(font, data, options)
    file = FONTS / f"goeast-sans-{n}.woff2"
    file.write_bytes(data.getvalue())
    mark = hashlib.sha256(data.getvalue()).hexdigest()[:8]
    rules.append(f'@font-face {{ font-family: "{NAME}"; font-weight: 100 900; font-display: swap; src: url("../fonts/{file.name}?v={mark}") format("woff2"); unicode-range: {ranges(codes)}; }}')
    print(file.name, len(codes), "자", len(data.getvalue()) // 1024, "KB")

text = CSS.read_text(encoding="utf-8")
new, count = re.subn(r"(/\* 글꼴 시작[^\n]*\n).*?(/\* 글꼴 끝 \*/)", lambda m: m[1] + "\n".join(rules) + "\n" + m[2], text, flags=re.S)
assert count == 1, "style.css에서 글꼴 자리를 찾지 못함"
CSS.write_text(new, encoding="utf-8", newline="\n")

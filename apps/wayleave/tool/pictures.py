"""Puts stills of the special buildings together: the menu's pictures and a sheet to look at.

In apps/wayleave, after `pnpm build`: node ../../packages/shell/shot.mjs /tmp/p/a.png "shot=<all names of ITEMS>&map=8&town=civic&days=30&settle=1&ticks=2&sky=clear&scale=1&hour=10" 720x405
then: python3 tool/pictures.py /tmp/p a [sheet.png]
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

folder, stem = Path(sys.argv[1]), sys.argv[2]
names = re.findall(r"// ([\w-]+)", Path("src/civic/sizes.ts").read_text())


def still(i, name):
    im = Image.open(folder / (f"{stem}.png" if i == 0 else f"{stem}-{name}.png")).convert("RGB")
    w, h = im.size
    cut = min(w, h * 1.6)
    return im.crop((int((w - cut) / 2), 0, int((w + cut) / 2), h))


def sheet(cell, words):
    w, h = cell
    out = Image.new("RGB", (8 * w, 5 * h))
    for i, name in enumerate(names):
        im = still(i, name)
        if not words:  # a menu needs the building, not the land around it
            x, y = im.width * 0.13, im.height * 0.13
            im = im.crop((int(x), int(y), int(im.width - x), int(im.height - y)))
        out.paste(im.resize(cell, Image.LANCZOS), (i % 8 * w, i // 8 * h))
        if words:
            at = (i % 8 * w + 8, i // 8 * h + h - 24)
            draw = ImageDraw.Draw(out)
            draw.text(at, name.replace("-", " "), "white", ImageFont.load_default(16), stroke_width=2, stroke_fill="black")
    return out


sheet((160, 100), False).save("src/civic/pictures.webp", quality=78, method=6)
if len(sys.argv) > 3:
    sheet((400, 250), True).save(sys.argv[3])

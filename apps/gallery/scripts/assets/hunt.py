"""The small pictures of the detail hunt, side by side: python3 hunt.py, after pictures.py."""
import json
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
art = here / "../../public/art"
details = json.loads((here / "../../src/play/details.json").read_text())
side = 192
sheet = Image.new("RGB", (side * len(details), side))
for i, d in enumerate(details):
    im = Image.open(art / f"{d['work']}{'' if d['work'] == 'aurora' else '-0'}.avif").convert("RGB")
    if d["work"] == "aurora":  # two tiles side by side
        tiles = [Image.open(art / f"aurora-{k}.avif").convert("RGB") for k in (0, 1)]
        im = Image.new("RGB", (tiles[0].width + tiles[1].width, tiles[0].height))
        im.paste(tiles[0], (0, 0))
        im.paste(tiles[1], (tiles[0].width, 0))
    r = d["r"] * im.height
    x = min(max(d["u"] * im.width, r), im.width - r)
    y = min(max(d["v"] * im.height, r), im.height - r)
    sheet.paste(im.crop([round(q) for q in (x - r, y - r, x + r, y + r)]).resize((side, side), Image.LANCZOS), (i * side, 0))
sheet.save(art / "details.avif", quality=75)
sheet.save("/tmp/details.png")

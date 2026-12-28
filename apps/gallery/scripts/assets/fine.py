"""After pictures.py: the works as fine as the museum's files are, in tiles for the closer look: fine/<id>-<column>-<row>.avif.
   python3 fine.py <folder with the originals> [id ...]
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
from pictures import HERE, OUT, open_rgb

# As in src/art/detail.ts.
TILE = 1024
# Longest side. Some scans are 26,000 pixels long.
MOST = 8000
# Less than this much finer than the sharp tiles is not worth its bytes.
WORTH = 1.12
# Hangs as a landscape to walk into, never as a picture.
WITHOUT = {"bierstadt"}


def make(line, originals):
    name, file, crop, _size, grid, longest = [part.strip() for part in line.split("|")]
    im = open_rgb(originals / (name + Path(file).suffix))
    l, t, r, b = map(float, crop.split())
    im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
    if max(im.size) < int(longest) * WORTH:
        return name, None
    k = min(1, MOST / max(im.size))
    if k < 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    for y in range(0, im.height, TILE):
        for x in range(0, im.width, TILE):
            tile = im.crop((x, y, min(x + TILE, im.width), min(y + TILE, im.height)))
            tile.save(OUT / f"fine/{name}-{x // TILE}-{y // TILE}.avif", quality=60, speed=6)
    return name, im.size


if __name__ == "__main__":
    originals = Path(sys.argv[1])
    (OUT / "fine").mkdir(parents=True, exist_ok=True)
    lines = [l for l in (HERE / "works.txt").read_text().splitlines() if l and l[0] != "#"]
    lines = [l for l in lines if l.split("|")[0] not in WITHOUT and (len(sys.argv) < 3 or l.split("|")[0] in sys.argv[2:])]
    known = HERE.parent.parent / "src/art/fine.json"
    sizes = json.loads(known.read_text()) if known.exists() else {}
    with ProcessPoolExecutor(3) as pool:
        for name, size in pool.map(make, lines, [originals] * len(lines)):
            sizes.pop(name, None)
            if size:
                sizes[name] = size
            files = list(OUT.glob(f"fine/{name}-*.avif"))
            print(name, size, len(files), sum(f.stat().st_size for f in files) // 1024, "kB", flush=True)
    known.write_text(json.dumps(sizes) + "\n")

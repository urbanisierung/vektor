"""After pictures.py: writes src/art/sizes.json with what the gallery must know before it has loaded a picture."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
ART = HERE.parent.parent / "public/art"
sizes = {}
for line in (HERE / "works.txt").read_text().splitlines():
    if not line or line[0] == "#":
        continue
    name, _file, _crop, size, grid, _longest = [part.strip() for part in line.split("|")]
    small = Image.open(ART / f"{name}.avif").convert("RGB")
    tile = Image.open(ART / f"{name}-0.avif")
    c = np.asarray(small, np.float32) / 255
    mean = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92).mean((0, 1))
    width = float(size.split()[0])
    cols, rows = map(int, grid.split())
    sizes[name] = {
        "size": [width, round(width * tile.height * rows / (tile.width * cols), 3)],
        "grid": [cols, rows],
        "sharp": list(tile.size),
        "small": list(small.size),
        "mean": [round(float(v), 3) for v in mean],
    }
(HERE.parent.parent / "src/art/sizes.json").write_text(json.dumps(sizes, indent=2) + "\n")
print(len(sizes))

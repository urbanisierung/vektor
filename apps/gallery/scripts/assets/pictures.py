"""Fetches the works of works.txt and writes them as AVIF: <id>-<tile>.avif sharp, <id>.avif small and whole.
   python3 pictures.py <folder for originals> [id ...]
"""
import os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageCms
import io

Image.MAX_IMAGE_PIXELS = None
BUCKET = "https://smithsonian-open-access.s3-us-west-2.amazonaws.com/media/"
HERE = Path(__file__).parent
OUT = HERE.parent.parent / "public/art"


def open_rgb(path):
    try:
        im = Image.open(path)
        im.load()
    except Exception:
        import tifffile
        a = tifffile.imread(path)
        im = Image.fromarray((a >> 8).astype(np.uint8) if a.dtype == np.uint16 else a)
    profile = im.info.get("icc_profile")
    if im.mode != "RGB":
        im = im.convert("RGB")
    if profile:
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"))
    return im


def make(line, originals):
    name, file, crop, _size, grid, longest = [part.strip() for part in line.split("|")]
    path = originals / (name + Path(file).suffix)
    if not path.exists():
        subprocess.run(["curl", "-sf", "-o", path, BUCKET + file], check=True)
    im = open_rgb(path)
    l, t, r, b = map(float, crop.split())
    im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
    cols, rows = map(int, grid.split())
    k = min(1, int(longest) / max(im.size))
    w, h = round(im.width * k / cols), round(im.height * k / rows)
    im = im.resize((w * cols, h * rows), Image.LANCZOS)
    for i in range(cols * rows):
        x, y = i % cols * w, i // cols * h
        im.crop((x, y, x + w, y + h)).save(OUT / f"{name}-{i}.avif", quality=66, speed=4)
    small = im.copy()
    small.thumbnail((640, 640) if cols < 4 else (1200, 1200), Image.LANCZOS)
    small.save(OUT / f"{name}.avif", quality=60, speed=4)
    return f"{name} {im.width}x{im.height} {sum(f.stat().st_size for f in OUT.glob(name + '-*.avif')) // 1024} kB, tile {w}x{h}, small {small.width}x{small.height}"


if __name__ == "__main__":
    originals = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    lines = [l for l in (HERE / "works.txt").read_text().splitlines() if l and l[0] != "#"]
    if len(sys.argv) > 2:
        lines = [l for l in lines if l.split("|")[0] in sys.argv[2:]]
    with ProcessPoolExecutor(3) as pool:
        for done in pool.map(make, lines, [originals] * len(lines)):
            print(done, flush=True)

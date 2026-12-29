"""The country beyond the map, out to the horizon: data/far.bin, read by readFar of @vektor/newyork.

Run: CITY=karlsruhe python fetch.py <folder> far_cover; CITY=karlsruhe python far.py <folder> <folder for the result>
A map of rings around the origin, as packages/engine/src/outdoor/beyond.wgsl wants it; the format is that of the circuits' far.bin
(crates/formula/tool/country.py).
"""
import gzip
import math
import os
import struct
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO

import numpy as np
import pyarrow.parquet as pq
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

from place import LAT0, LON0, PLACE

SOURCE, OUT = sys.argv[1], sys.argv[2]
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 111050.0
HALF, REACH = 20480, 70000
COLUMNS, ROWS, SPREAD, INSET = 2048, 512, 36, 12  # as in beyond.wgsl
EARTH = 6_371_000 / 0.87  # its radius, as light bends
ZOOM = 11

angle = np.arange(COLUMNS) / COLUMNS * 2 * math.pi
row = np.arange(ROWS)[:, None]
square = 1 / np.maximum(np.abs(np.sin(angle)), np.abs(np.cos(angle)))
t = (np.maximum(row, 1) - 1) / (ROWS - 2)
r = np.where(row < 0.5, (HALF - INSET) * square, HALF * square + (REACH - HALF * square) * ((SPREAD**t - 1) / (SPREAD - 1)))
x, z = np.sin(angle) * r, -np.cos(angle) * r


def heights():
    n = 256 * 2**ZOOM
    px = (LON0 + x / KX + 180) / 360 * n - 0.5
    py = (1 - np.arcsinh(np.tan(np.radians(LAT0 - z / KZ))) / math.pi) / 2 * n - 0.5
    x0, y0, x1, y1 = int(px.min()) // 256, int(py.min()) // 256, int(px.max() + 1) // 256, int(py.max() + 1) // 256

    def tile(at):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{at[0]}/{at[1]}.png"
        with urllib.request.urlopen(url) as answer:
            p = np.asarray(Image.open(BytesIO(answer.read())).convert("RGB"), np.float32)
        return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768

    with ThreadPoolExecutor(16) as pool:
        made = list(pool.map(tile, [(i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]))
    w = x1 - x0 + 1
    sheet = np.vstack([np.hstack(made[i : i + w]) for i in range(0, len(made), w)])
    return ndimage.map_coordinates(sheet, [py - y0 * 256, px - x0 * 256], order=1)


high = heights()
# The river's height is taken off, as in the map (build.py), and the earth bends away behind its edge.
if "river" in PLACE:
    high -= np.interp(z, *zip(*PLACE["river"]))
past = np.maximum(np.maximum(np.abs(x), np.abs(z)) - HALF, 0)
SIDE, STEP = 4096, 36.0
where = [z / STEP + SIDE / 2, x / STEP + SIDE / 2]
at = lambda ring: [((lon - LON0) * KX / STEP + SIDE / 2, (LAT0 - lat) * KZ / STEP + SIDE / 2) for lon, lat, *_ in ring.coords]


def sea():
    """1 where salt water lies: the map has lagoons as shapes, but of the open sea only that no land is there."""
    if not os.path.exists(f"{SOURCE}/far_water.parquet"):
        return 0
    sheet = Image.new("L", (SIDE, SIDE))
    pen = ImageDraw.Draw(sheet)
    for water in pq.read_table(f"{SOURCE}/far_water.parquet").to_pylist():
        for shape in shapely.get_parts(shapely.from_wkb(water["geometry"])):
            if shape.geom_type == "Polygon" and (water["class"] in ("lagoon", "tidal_channel") or shape.area * KX * KZ > 4e6):
                pen.polygon(at(shape.exterior), fill=255)
                for hole in shape.interiors:
                    pen.polygon(at(hole), fill=0)
    return ndimage.map_coordinates(np.asarray(sheet, np.float32) / 255, where, order=1)


# The harbour's sheet is level out to the horizon and shows wherever the land here lies below it, so no land may.
high = np.where(sea() > 0.5, -9, np.maximum(np.maximum(high, 1) - past * past / (2 * EARTH), 1))

wanted = dict(forest=0, crop=1, grass=1, urban=2, barren=3)
sheets = [Image.new("L", (SIDE, SIDE)) for _ in range(4)]
drawing = [ImageDraw.Draw(s) for s in sheets]
table = pq.read_table(f"{SOURCE}/far_cover.parquet").to_pylist()
for land in table:
    # The same land is in there once more for each scale of a map, ever coarser.
    if land["subtype"] not in wanted or land["cartography"]["max_zoom"] < 15:
        continue
    pen = drawing[wanted[land["subtype"]]]
    for shape in shapely.get_parts(shapely.from_wkb(land["geometry"])):
        if shape.geom_type != "Polygon":
            continue
        pen.polygon(at(shape.exterior), fill=255)
        for hole in shape.interiors:
            pen.polygon(at(hole), fill=0)
cover = []
for sheet in sheets:
    near = np.asarray(sheet, np.float32)
    wide = ndimage.gaussian_filter(near, 3)
    share = np.clip((r - 26000) / 25000, 0, 1)
    v = ndimage.map_coordinates(ndimage.gaussian_filter(near, 0.8), where, order=1) * (1 - share) + ndimage.map_coordinates(wide, where, order=1) * share
    cover.append(np.clip(np.round(v), 0, 255).astype(np.uint8))

steps = np.diff(np.round(high * 2).astype(np.int64), axis=1, prepend=0).astype("<i2")
data = b"FAR1" + struct.pack("<IIf", COLUMNS, ROWS, REACH) + steps.tobytes() + np.stack(cover, 2).tobytes()
packed = gzip.compress(data, 9, mtime=0)
open(f"{OUT}/far.bin", "wb").write(packed)
print(f"far.bin {len(packed) >> 10} KB, up to {high.max():.0f} m, wood {cover[0].mean() / 255:.0%}, fields {cover[1].mean() / 255:.0%}, town {cover[2].mean() / 255:.0%}")

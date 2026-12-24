"""Takes out of data/land.bin what is not land: ships, cranes and halls that the measurement took for hills at shores and airports; and
cuts the ground down to the roadway where a bridge ends inside a hill. Buildings there get their new ground. Tiles keep their size.

Run after build.py: python level.py, then node tall.ts. Run it once per map.
"""
import gzip
import json
import os

import numpy as np
from scipy.ndimage import binary_dilation, grey_opening, label, map_coordinates

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/")
SIDE, COVER, STEP, HALF, TILE, COLUMNS = 1025, 2049, 40, 20480, 1024, 40
WATER, NATURE, RUNWAY, PIER = 1, (2, 3, 8, 9, 11), 13, 7


def read(path):
    with gzip.open(DATA + path) as f:
        return f.read()


def write(path, raw):
    with open(DATA + path, "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))


raw = read("land.bin")
n = SIDE * SIDE
low, high = np.frombuffer(raw[: 2 * n], np.uint8).reshape(2, n)
steps = (low.astype(np.uint16) | high.astype(np.uint16) << 8).reshape(SIDE, SIDE)
old = np.cumsum(steps, axis=1, dtype=np.uint16).astype(np.int16) / 10
cover = np.frombuffer(raw[2 * n :], np.uint8).reshape(COVER, COVER)[::2, ::2]
land = old.copy()


def near(where, metres):
    r = round(metres / STEP)
    y, x = np.ogrid[-r : r + 1, -r : r + 1]
    return binary_dilation(where, x * x + y * y <= r * r)


# Harbour, rivers and the sound, not ponds between hills.
waters, _ = label(cover == WATER)
wide = (np.bincount(waters.ravel()) * STEP**2 > 1.5e6)[waters] & (cover == WATER)
shore = near(wide | (cover == PIER), 280)
nature = np.isin(cover, NATURE)


# Real hills are large; the foot of a cliff belongs to one.
hills, _ = label(land > 9, np.ones((3, 3)))
small = (np.bincount(hills.ravel()) * STEP**2 < 4e5)[hills]
# Narrower than this and higher than its surroundings: not a hill, unless something grows on it.
for size, rise in ((5, 6), (9, 8)):
    flat = grey_opening(land, (size, size))
    bump = (land - flat > rise) & small & shore & (flat < 6) & ~near(nature, 60)
    bump = binary_dilation(bump, np.ones((3, 3))) & (land - flat > 1.5) & small & shore & (flat < 6)
    land[bump] = flat[bump]
airport = near(cover == RUNWAY, 360)
flat = grey_opening(land, (15, 15))
where = airport & (land - flat > 1.5) & (flat < 12)
land[where] = flat[where] + 1

# Where a deck comes out of a hill, the road runs on in a cutting.
gx, gz = np.meshgrid(np.arange(SIDE) * STEP - HALF, np.arange(SIDE) * STEP - HALF)
for bridge in json.load(open(DATA + "../landmarks.json")):
    deck = bridge.get("deck")
    if not deck or len(deck) < 2:
        continue
    for (x, z, y), (bx, bz, by) in ((deck[0], deck[1]), (deck[-1], deck[-2])):
        long = np.hypot(x - bx, z - bz)
        tx, tz = (x - bx) / long, (z - bz) / long
        along, across = (gx - x) * tx + (gz - z) * tz, np.abs((gx - x) * tz - (gz - z) * tx)
        most = y - 2 + np.maximum(along - 60, 0) * 0.06 + np.maximum(across - bridge["width"] / 2 - 30, 0) * 1.2
        cut = (along > -long) & (along < 500) & (across < 90) & (land > most)
        land[cut] = most[cut]

q = np.round(land * 10).astype(np.int16)
changed = q / 10 != old
print("points changed", int(changed.sum()), "by up to", round(float((old - land).max()), 1), "m")
q = np.diff(q, axis=1, prepend=np.int16(0)).astype(np.int16)
write("land.bin", np.frombuffer(q.tobytes(), np.uint8).reshape(-1, 2).T.tobytes() + raw[2 * n :])

index = json.load(open(DATA + "index.json"))
tiles = 0
for name in sorted(os.listdir(DATA + "tiles")):
    c, r = map(int, name[:-4].split("_"))
    k = TILE // STEP + 2
    i, j = c * TILE // STEP, r * TILE // STEP
    if not changed[j : j + k, i : i + k].any():
        continue
    b = bytearray(read("tiles/" + name))
    sizes = np.frombuffer(bytes(b[4:116]), np.uint32)
    start = 116 + np.concatenate(([0], np.cumsum(sizes))).astype(int)
    words = lambda s: np.frombuffer(bytes(b[start[s] : start[s + 1]]), np.uint8).reshape(2, -1)
    both = lambda s: words(s)[0].astype(np.uint16) | words(s)[1].astype(np.uint16) << 8
    rings, counts, points = both(0), both(1), both(2)
    if len(counts) == 0:
        continue
    ends = np.cumsum(counts)
    first = np.concatenate(([0], ends[:-1])).astype(int)
    x, z = points.reshape(2, -1)
    # Points are differences; a ring's first is one from the ring before.
    def follow(d):
        base = np.cumsum(d[first], dtype=np.uint16)
        whole = np.cumsum(d, dtype=np.uint16)
        return (whole - np.repeat(whole[first] - base, counts)).astype(np.int16)
    px, pz = follow(x) / 8 + c * TILE - HALF, follow(z) / 8 + r * TILE - HALF
    ring = np.concatenate(([0], np.cumsum(rings)[:-1])).astype(int)
    mid = lambda p: np.array([p[first[k] : ends[k]].mean() for k in ring])
    at = [(mid(pz) + HALF) / STEP, (mid(px) + HALF) / STEP]
    fall = map_coordinates(old, at, order=1) - map_coordinates(land, at, order=1)
    ground = both(5).astype(np.int16)
    new = np.where(fall > 0.3, np.round(ground - fall * 10), ground).astype(np.int16)
    if (new == ground).all():
        continue
    b[start[5] : start[6]] = np.frombuffer(new.tobytes(), np.uint8).reshape(-1, 2).T.tobytes()
    write("tiles/" + name, bytes(b))
    index["sizes"][r * COLUMNS + c] = os.path.getsize(DATA + "tiles/" + name)
    tiles += 1
print("tiles changed", tiles)
with open(DATA + "index.json", "w") as f:
    json.dump(index, f, separators=(",", ":"))

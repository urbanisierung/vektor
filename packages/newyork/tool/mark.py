"""Gives the buildings of a landmark in ../landmarks.json their mark in the tiles that exist, without making the map anew:
python mark.py 59; then node tall.ts. With no number it only sets the sizes in index.json right.
"""
import gzip
import json
import os
import sys

import numpy as np

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/")
TILE, HALF, COLUMNS = 1024, 20480, 40
wanted = [l for l in json.load(open(DATA + "../landmarks.json")) if str(l["id"]) in sys.argv[1:]]


def follow(d, first, counts):
    base = np.cumsum(d[first], dtype=np.uint16)
    whole = np.cumsum(d, dtype=np.uint16)
    return (whole - np.repeat(whole[first] - base, counts)).astype(np.int16)


for c, r in sorted({(int((x + dx + HALF) // TILE), int((z + dz + HALF) // TILE)) for l in wanted for x, z, reach in l["buildings"] for dx in (-reach, reach) for dz in (-reach, reach)}):
    name = f"{DATA}tiles/{c}_{r}.bin"
    b = bytearray(gzip.open(name).read())
    start = 116 + np.concatenate(([0], np.cumsum(np.frombuffer(bytes(b[4:116]), np.uint32)))).astype(int)
    words = lambda s: (lambda q: q[0].astype(np.uint16) | q[1].astype(np.uint16) << 8)(np.frombuffer(bytes(b[start[s] : start[s + 1]]), np.uint8).reshape(2, -1))
    rings, counts, points = words(0), words(1), words(2)
    ends = np.cumsum(counts)
    first = np.concatenate(([0], ends[:-1])).astype(int)
    x, z = (follow(d, first, counts) / 8 for d in points.reshape(2, -1))
    found = 0
    for i, k in enumerate(np.concatenate(([0], np.cumsum(rings)[:-1])).astype(int)):
        mx, mz = x[first[k] : ends[k]].mean() + c * TILE - HALF, z[first[k] : ends[k]].mean() + r * TILE - HALF
        for l in wanted:
            if any(np.hypot(mx - px, mz - pz) < reach for px, pz, reach in l["buildings"]):
                b[start[19] + i] = l["id"]
                found += 1
    print(f"{c}_{r}: {found} buildings")
    if found:
        with open(name, "wb") as f:
            f.write(gzip.compress(bytes(b), 9, mtime=0))

index = json.load(open(DATA + "index.json"))
for name in os.listdir(DATA + "tiles"):
    c, r = map(int, name[:-4].split("_"))
    index["sizes"][r * COLUMNS + c] = os.path.getsize(f"{DATA}tiles/{name}")
with open(DATA + "index.json", "w") as f:
    json.dump(index, f, separators=(",", ":"))

"""Paints the earth that one sees from the Ring: public/art/earth.avif, 2048 x 1024, longitude across.
   npm pack world-atlas@2.0.2 && tar xf world-atlas-2.0.2.tgz
   python3 earth.py package/land-50m.json
The coasts are Natural Earth's (public domain); everything else is invented here.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2048, 1024
OUT = Path(__file__).resolve().parent.parent.parent / "public/art/earth.avif"


def rings(path, name):
    topo = json.loads(Path(path).read_text())
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        p = np.cumsum(np.array(arc, float), 0)
        arcs.append(np.stack([p[:, 0] * sx + tx, p[:, 1] * sy + ty], 1))
    for g in topo["objects"][name]["geometries"]:
        for polygon in g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]:
            yield [np.concatenate([arcs[a] if a >= 0 else arcs[~a][::-1] for a in ring]) for ring in polygon]


def noise(p, period_free_seed):
    """Smooth noise in space, so that nothing shows where the map is sewn together."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    total = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2])
        q = i + o
        h = (q[..., 0] * 374761393 + q[..., 1] * 668265263 + q[..., 2] * 1274126177 + period_free_seed * 69069) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1103515245) & 0xFFFFFFFF
        h = (h ^ (h >> 16)) / 2**32
        total = total + h * np.prod(np.where(o, f, 1 - f), -1)
    return total * 2 - 1


def fbm(p, octaves, seed):
    p = p @ askew
    return sum(0.55 * 0.5**k * noise(p * 2.03**k + 17.3 * k, seed + k) for k in range(octaves))


lon = (np.arange(W) + 0.5) / W * 2 * np.pi - np.pi
lat = np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi
lon, lat = np.meshgrid(lon, lat)
at = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], -1)
# The noise has a grid that must not lie along the equator.
c1, s1, c2, s2 = np.cos(0.7), np.sin(0.7), np.cos(1.1), np.sin(1.1)
askew = np.array([[c1, -s1, 0], [s1, c1, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, c2, -s2], [0, s2, c2]])

mask = Image.new("L", (W * 2, H * 2))
draw = ImageDraw.Draw(mask)
# A ring that goes round the back of the globe comes out as one that leaves the sheet: drawn once more on the other side.
for polygon in rings(sys.argv[1], "land"):
    for k, ring in enumerate(polygon):
        step = np.diff(ring[:, 0])
        x = ring[:, 0] + np.concatenate([[0], np.cumsum(np.where(step > 180, -360, np.where(step < -180, 360, 0)))])
        for turn in (-360, 0, 360):
            draw.polygon([((a + turn + 180) / 360 * W * 2, (90 - y) / 180 * H * 2) for a, y in zip(x, ring[:, 1])], fill=0 if k else 255)
land = np.asarray(mask.resize((W, H), Image.LANCZOS), float) / 255
near = np.asarray(mask.resize((W, H)).filter(ImageFilter.GaussianBlur(7)), float) / 255

deg = np.degrees(lat)
rough = fbm(at * 9, 5, 3)
wet = fbm(at * 3.1, 4, 40)
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
rgb = lambda r, g, b: np.array([r, g, b], float)
sea = mix(rgb(0.008, 0.030, 0.085), rgb(0.010, 0.050, 0.115), 0.5 + rough)
sea = mix(sea, rgb(0.03, 0.19, 0.25), (near - 0.12) * 1.3 * (np.abs(deg) < 32))
green = mix(rgb(0.038, 0.058, 0.022), rgb(0.085, 0.085, 0.045), 0.5 + 1.3 * rough)
desert = mix(rgb(0.36, 0.235, 0.12), rgb(0.23, 0.13, 0.065), 0.5 + 1.5 * rough)
dry = np.exp(-(((np.abs(deg) - 23) / 9.5) ** 2)) * 1.5 + 0.9 * wet - 0.2
# South America's and Asia's tropics are green, Arabia, the Sahara and Australia are not.
lond = np.degrees(lon)
east = np.exp(-(((lond - 18) / 42) ** 2) - ((deg - 23) / 9) ** 2) + np.exp(-(((lond - 134) / 14) ** 2) - ((deg + 25) / 8) ** 2)
rain = np.exp(-(((lond + 58) / 16) ** 2) - ((deg + 6) / 13) ** 2) + np.exp(-(((lond - 105) / 18) ** 2) - ((deg - 15) / 14) ** 2)
ground = mix(green, desert, dry + 1.3 * east - 1.6 * rain)
ground = mix(ground, rgb(0.10, 0.10, 0.065), (np.abs(deg) - 52) / 14)
ground = mix(ground, rgb(0.78, 0.82, 0.86), (np.abs(deg) - 66 + 9 * rough) / 5)
colour = mix(sea, ground, land)
colour = mix(colour, rgb(0.72, 0.79, 0.85), (np.abs(deg) - 74 + 10 * rough) / 4)

# Clouds: stretched along the parallels, curled by a coarser noise, in belts and in a few whirls.
curl = np.stack([fbm(at * 2.3, 4, s) for s in (60, 70, 80)], -1)
p = at * np.array([3.4, 7.5, 3.4]) + 1.7 * curl
for (clon, clat, size, turn) in [(-48, 41, 0.2, 2.6), (150, 22, 0.1, 3.6), (-20, -50, 0.24, -2.4), (-155, 47, 0.2, 2.5), (-66, 25, 0.075, 4), (108, -53, 0.22, -2.5)]:
    c = np.array([np.cos(np.radians(clat)) * np.cos(np.radians(clon)), np.sin(np.radians(clat)), np.cos(np.radians(clat)) * np.sin(np.radians(clon))])
    d = np.linalg.norm(at - c, axis=-1)
    a = turn * np.exp(-((d / size) ** 2) * 1.6)
    k = np.cross(np.broadcast_to(c, at.shape), at)
    spun = at * np.cos(a)[..., None] + k * np.sin(a)[..., None] + c * ((at @ c) * (1 - np.cos(a)))[..., None]
    w = np.exp(-((d / (1.5 * size)) ** 4))[..., None]
    p = p * (1 - w) + (spun * 5.5 + 1.5 * curl + 3) * w
cloud = fbm(p, 7, 90) + 0.28 * fbm(at * 38 + 4 * curl, 4, 120)
belt = 0.17 * np.exp(-((deg - 6) / 7) ** 2) + 0.2 * np.exp(-(((np.abs(deg) - 52) / 15) ** 2)) - 0.2 * np.exp(-(((np.abs(deg) - 23) / 9) ** 2))
cover = np.clip((cloud + belt - 0.03) * 2.6, 0, 1)
cover = cover * cover * (3 - 2 * cover)
colour = colour * (1 - 0.35 * np.roll(cover, (3, -3), (0, 1)))[..., None]
colour = mix(colour, rgb(0.86, 0.88, 0.9), cover * 0.96)
srgb = np.where(colour > 0.0031308, 1.055 * np.maximum(colour, 1e-6) ** (1 / 2.4) - 0.055, colour * 12.92)
image = Image.fromarray((np.clip(srgb, 0, 1) * 255).round().astype(np.uint8))
image.save(OUT, quality=62, speed=4)
print(OUT.stat().st_size // 1024, "kB")
if len(sys.argv) > 2:
    image.save(sys.argv[2])

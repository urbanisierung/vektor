"""Turns the map extracts of fetch.py into the city's tiles: data/tiles/<column>_<row>.bin, data/land.bin.

The format is described in ../README.md and read by ../src/tile.ts; change all three together.
Run: python build.py <folder of fetch.py> <folder for the result>
"""
import collections
import gzip
import io
import json
import math
import os
import struct
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pyarrow.parquet as pq
import shapely
import shapely.ops
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates

SOURCE, OUT = sys.argv[1], sys.argv[2]
MAGIC = 0x3143594E  # "NYC1"
# The origin lies between Midtown and Queens; x points east, z south, metres.
LON0, LAT0 = -73.9700, 40.7300
KX = 111320 * math.cos(math.radians(LAT0))
KZ = 111050.0
TILE, COLUMNS = 1024, 40
HALF = TILE * COLUMNS / 2
UNIT = 8  # steps per metre inside a tile

# Planned or never finished: the map has them at full height.
NOT_BUILT = {"2 World Trade Center"}


def project(g):
    return shapely.transform(g, lambda c: np.column_stack(((c[:, 0] - LON0) * KX, (LAT0 - c[:, 1]) * KZ)))


def load(name, columns):
    path = f"{SOURCE}/{name}.parquet"
    have = pq.read_schema(path).names
    t = pq.read_table(path, columns=["geometry", *(c for c in columns if c in have)])
    g = project(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)))
    return g, {c: t[c].to_pylist() if c in have else [None] * len(g) for c in columns}


def floats(values):
    return np.array([np.nan if v is None else v for v in values], float)


def pieces(g, *attributes):
    """Multi-geometries apart, with their attributes repeated."""
    parts, index = shapely.get_parts(g, return_index=True)
    return parts, *(np.asarray(a)[index] for a in attributes)


# --- the land's height, from the open Terrarium tiles ---
def heights():
    zoom = 12
    n = 2**zoom
    column = lambda lon: (lon + 180) / 360 * n
    row = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    lon = lambda x: LON0 + x / KX
    lat = lambda z: LAT0 - z / KZ
    x0, x1 = int(column(lon(-HALF))), int(column(lon(HALF)))
    y0, y1 = int(row(lat(-HALF))), int(row(lat(HALF)))

    def one(at):
        x, y = at
        path = f"{SOURCE}/height_{zoom}_{x}_{y}.png"
        if not os.path.exists(path):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png"
            with urllib.request.urlopen(url) as r, open(path, "wb") as f:
                f.write(r.read())
        p = np.asarray(Image.open(path).convert("RGB"), float)
        return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768

    at = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with ThreadPoolExecutor(8) as pool:
        made = list(pool.map(one, at))
    w = x1 - x0 + 1
    # Holes in the measurement are far below the sea.
    whole = np.maximum(np.vstack([np.hstack(made[i : i + w]) for i in range(0, len(made), w)]), -6)

    def sample(x, z):
        px = (column(LON0 + np.asarray(x) / KX) - x0) * 256 - 0.5
        la = np.radians(LAT0 - np.asarray(z) / KZ)
        py = ((1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * n - y0) * 256 - 0.5
        return map_coordinates(whole, [py, px], order=1, mode="nearest")

    return sample


height_at = heights()

# --- areas: everything flat that is not a road ---
AREA = dict(water=1, grass=2, wood=3, sand=4, pitch=5, paved=6, pier=7, marsh=8, cemetery=9, rail=10, rock=11, pool=12, runway=13)


def areas():
    out = []

    def take(name, pick):
        g, a = load(name, ["subtype", "class"])
        kinds = np.array([AREA.get(pick(s, c) or "", 0) for s, c in zip(a["subtype"], a["class"])])
        keep = (kinds > 0) & (shapely.get_dimensions(g) == 2)
        out.append(pieces(shapely.make_valid(g[keep]), kinds[keep]))

    grass = {"park", "grass", "golf_course", "recreation_ground", "meadow", "garden", "village_green", "fairway", "green", "greenfield", "dog_park"}
    take("land_use", lambda s, c: "grass" if c in grass else "pitch" if c in ("pitch", "track", "playground") else "cemetery" if c in ("cemetery", "grave_yard") else "sand" if c in ("bunker", "beach") else "rail" if c == "railway" else "paved" if c in ("pedestrian", "plaza") else None)
    take("land", lambda s, c: "wood" if s == "forest" else "sand" if s == "sand" else "marsh" if s == "wetland" else "rock" if c in ("bare_rock", "scree", "shingle") else "grass" if s in ("grass", "shrub") else None)
    take("infrastructure", lambda s, c: "pier" if s == "pier" else "runway" if c in ("runway", "taxiway", "helipad") else "paved" if c in ("apron", "parking") else None)
    dry = {"swimming_pool", "cape", "shoal", "fairway", "bay", "strait", "waterfall", "wastewater"}
    take("water", lambda s, c: "pool" if c == "swimming_pool" else None if c in dry else "water")
    g = np.concatenate([o[0] for o in out])
    k = np.concatenate([o[1] for o in out])
    keep = (shapely.get_dimensions(g) == 2) & (shapely.area(g) > 30)
    g, k = shapely.simplify(g[keep], 0.6), k[keep]
    # Painted in this order: water over parks, piers over water, runways over all.
    rank = {v: i for i, v in enumerate(AREA[n] for n in ("grass", "cemetery", "wood", "marsh", "rock", "sand", "rail", "paved", "pitch", "water", "pool", "pier", "runway"))}
    order = np.lexsort((-shapely.area(g), [rank[v] for v in k]))
    return g[order], k[order]


# --- roads ---
ROAD = dict(motorway=1, trunk=2, primary=3, secondary=4, tertiary=5, residential=6, unclassified=6, living_street=6, service=7, pedestrian=8, footway=9, path=9, cycleway=9, track=9, standard_gauge=10, subway=10, light_rail=10, runway=11, taxiway=12)
WIDTH = {1: 15, 2: 14, 3: 14, 4: 13, 5: 11, 6: 9, 7: 5, 8: 6, 9: 2.5, 10: 4, 11: 46, 12: 23}


def spans(rules, value):
    """[(from, to, value)] of a linearly referenced rule, over the whole segment 0..1."""
    for r in rules or []:
        a, b = r.get("between") or (0, 1)
        v = value(r)
        if v:
            yield a or 0, 1 if b is None else b, v


def roads():
    g, a = load("segment", ["subtype", "class", "subclass", "road_flags", "level_rules"])
    lines, kinds, levels = [], [], []
    for line, cls, sub, flags, rules in zip(g, a["class"], a["subclass"], a["road_flags"], a["level_rules"]):
        kind = ROAD.get(cls, 0)
        # Pavements are painted beside their street.
        if not kind or sub in ("sidewalk", "crosswalk", "driveway", "parking_aisle"):
            continue
        tunnels = list(spans(flags, lambda r: "is_tunnel" in r["values"] and 1))
        bridges = list(spans(flags, lambda r: "is_bridge" in r["values"] and 1))
        level = list(spans(rules, lambda r: r["value"]))
        if not (tunnels or bridges or level):
            lines.append(line), kinds.append(kind), levels.append(0)
            continue
        cuts = sorted({0, 1, *(c for s in (tunnels, bridges, level) for a0, b0, _ in s for c in (a0, b0))})
        inside = lambda s, t: next((v for a0, b0, v in s if a0 <= t <= b0), 0)
        for t0, t1 in zip(cuts, cuts[1:]):
            t = (t0 + t1) / 2
            high = max(inside(level, t), 1) if inside(bridges, t) else inside(level, t)
            if inside(tunnels, t) or high < 0:
                continue
            lines.append(shapely.ops.substring(line, t0, t1, normalized=True) if (t0, t1) != (0, 1) else line)
            kinds.append(kind), levels.append(min(high, 7))
    more, b = load("infrastructure", ["class"])
    for line, cls in zip(more, b["class"]):
        if cls in ("runway", "taxiway") and shapely.get_dimensions(line) == 1:
            lines.append(line), kinds.append(ROAD[cls]), levels.append(0)
    g, kinds, levels = pieces(np.array(lines), kinds, levels)
    keep = shapely.length(g) > 1
    return shapely.simplify(g[keep], 0.4), kinds[keep], levels[keep]


# --- buildings ---
KIND = dict(house=0, row=1, masonry=2, tower=3, glass=4, stone=5, shed=6, civic=7, garage=8)
ROOF = dict(flat=0, gabled=1, hipped=2, pyramidal=3, round=4, dome=5, onion=5, skillion=6, saltbox=1, gambrel=1, half_hipped=2, mansard=2)


def kind_of(subtype, cls, h, area, roll):
    if cls in ("garage", "garages", "shed", "carport") or (h < 4.5 and area < 60):
        return KIND["garage"]
    if subtype in ("religious", "civic", "education", "medical") and h < 60:
        return KIND["civic"]
    if subtype == "industrial" or cls in ("warehouse", "hangar") or (area > 2500 and h < 16):
        return KIND["shed"]
    if cls in ("house", "detached", "semidetached_house") or (h < 12 and area < 160 and cls != "terrace"):
        return KIND["house"]
    if h < 20 and area < 400:
        return KIND["row"]
    if h > 110:
        return KIND["glass"] if roll < 0.62 else KIND["stone"] if roll < 0.85 else KIND["tower"]
    if h > 55:
        return KIND["tower"] if roll < 0.4 else KIND["stone"] if roll < 0.75 else KIND["glass"]
    return KIND["masonry"]


def buildings():
    columns = ["id", "subtype", "class", "names", "height", "min_height", "num_floors", "roof_shape", "roof_height", "is_underground"]
    g, a = load("building", [*columns, "has_parts"])
    p, b = load("building_part", ["building_id", *columns])
    names = [(n or {}).get("primary") for n in a["names"]]
    whole = dict(zip(a["id"], range(len(g))))
    with_parts = {q for q, under in zip(b["building_id"], b["is_underground"]) if not under}
    h = floats(a["height"])
    floors = floats(a["num_floors"])
    area = shapely.area(g)
    h = np.where(np.isfinite(h), h, floors * 3.3 + 1)
    # The usual height of an American building of that size, where nobody measured.
    h = np.where(np.isfinite(h), h, np.clip(3.2 + np.sqrt(area) * 0.28, 3, 9))
    keep = np.array([i not in with_parts and not u and n not in NOT_BUILT for i, u, n in zip(a["id"], a["is_underground"], names)])
    keep &= (area > 24) & ~((area < 45) & (h < 4))
    base = np.nan_to_num(floats(a["min_height"]))
    roll = (np.arange(len(g)) * 0.6180339887) % 1
    kinds = np.array([kind_of(s, c, *q) for s, c, *q in zip(a["subtype"], a["class"], h, area, roll)])
    shapes = np.array([ROOF.get(r, 0) for r in a["roof_shape"]])
    tops = np.nan_to_num(floats(a["roof_height"]))

    ph = floats(b["height"])
    pf = floats(b["num_floors"])
    owner = np.array([whole.get(q, -1) for q in b["building_id"]])
    ph = np.where(np.isfinite(ph), ph, pf * 3.3)
    ph = np.where(np.isfinite(ph), ph, np.where(owner >= 0, h[owner], 8))
    pk = ~np.array([bool(u) for u in b["is_underground"]]) & (shapely.area(p) > 1)
    pk &= np.array([o < 0 or names[o] not in NOT_BUILT for o in owner])
    cols = [
        np.concatenate([g[keep], p[pk]]),
        np.concatenate([h[keep], ph[pk]]),
        np.concatenate([base[keep], np.nan_to_num(floats(b["min_height"]))[pk]]),
        np.concatenate([kinds[keep], np.where(owner >= 0, kinds[owner], KIND["masonry"])[pk]]),
        np.concatenate([shapes[keep], np.array([ROOF.get(r, 0) for r in b["roof_shape"]])[pk]]),
        np.concatenate([tops[keep], np.nan_to_num(floats(b["roof_height"]))[pk]]),
    ]
    famous = [(round(float(h[i]), 1), n, i) for i, n in enumerate(names) if n and h[i] > 150]
    marks = []
    for high, n, i in sorted(famous, reverse=True):
        c = shapely.centroid(g[i])
        marks.append(dict(name=n, x=round(c.x), z=round(c.y), height=high))
    g, *cols = pieces(*cols)
    ok = shapely.get_dimensions(g) == 2
    s = shapely.simplify(shapely.make_valid(g), 0.35)
    ok &= (shapely.get_type_id(s) == 3) & ~shapely.is_empty(s) & (cols[0] > cols[1] + 0.3)
    return shapely.orient_polygons(s[ok]), [c[ok] for c in cols], marks


# --- writing ---
class Tiles:
    def __init__(self):
        self.sections = collections.defaultdict(dict)

    def put(self, tile, name, value):
        self.sections[tile][name] = value


def tile_of(x, z):
    i = np.floor((x + HALF) / TILE).astype(int)
    j = np.floor((z + HALF) / TILE).astype(int)
    inside = (i >= 0) & (j >= 0) & (i < COLUMNS) & (j < COLUMNS)
    return np.where(inside, j * COLUMNS + i, -1)


def corner(tile):
    return np.array([tile % COLUMNS * TILE - HALF, tile // COLUMNS * TILE - HALF])


def deltas(points, starts):
    """Fixed-point coordinates as differences along each ring; the first of a ring from the last ring's first."""
    q = np.clip(np.round(points * UNIT), -32768, 32767).astype(np.int32)
    d = np.diff(q, axis=0, prepend=np.zeros((1, 2), np.int32))
    firsts = q[starts]
    d[starts] = np.diff(firsts, axis=0, prepend=np.zeros((1, 2), np.int32))
    return ((d + 32768) % 65536 - 32768).astype(np.int16)


def write_rings(tiles, name, tile, polygons):
    rings, owner = shapely.get_rings(polygons, return_index=True)
    first = np.r_[True, owner[1:] != owner[:-1]] if len(owner) else np.zeros(0, bool)
    keep = first | (shapely.area(shapely.polygons(rings)) > 25)
    rings, owner = rings[keep], owner[keep]
    points, at = shapely.get_coordinates(rings, return_index=True)
    last = np.r_[at[1:] != at[:-1], True]  # the closing point repeats the first
    points, at = points[~last], at[~last]
    starts = np.searchsorted(at, np.arange(len(rings)))
    tiles.put(tile, f"{name}Rings", np.bincount(owner, minlength=len(polygons)).astype(np.uint16))
    tiles.put(tile, f"{name}Sizes", np.diff(np.r_[starts, len(points)]).astype(np.uint16))
    tiles.put(tile, f"{name}Points", deltas(points - corner(tile), starts))


def grouped(tile):
    order = np.argsort(tile, kind="stable")
    values, starts = np.unique(tile[order], return_index=True)
    for v, index in zip(values, np.split(order, starts[1:])):
        if v >= 0:
            yield int(v), index


SECTIONS = ["buildingRings", "buildingSizes", "buildingPoints", "buildingTop", "buildingBase", "buildingGround", "buildingKind", "buildingRoof", "buildingRoofHeight", "roadSizes", "roadPoints", "roadKind", "roadLevel", "roadWidth", "areaRings", "areaSizes", "areaPoints", "areaKind", "trees"]


def encode(s):
    """Magic, byte length per section, then the sections, 4-byte aligned, 16-bit ones as low bytes then high bytes."""
    head, body = [], b""
    for name in SECTIONS:
        v = s.get(name)
        raw = b"" if v is None else np.ascontiguousarray(v.T if v.ndim == 2 else v).tobytes()
        if v is not None and v.itemsize == 2:
            raw = np.frombuffer(raw, np.uint8).reshape(-1, 2).T.tobytes()
        head.append(len(raw))
        body += raw
    return struct.pack(f"<{1 + len(head)}I", MAGIC, *head) + body


def main():
    os.makedirs(f"{OUT}/tiles", exist_ok=True)
    tiles = Tiles()
    g, (top, base, kind, roof, roof_height), marks = buildings()
    print("buildings", len(g), flush=True)
    c = shapely.get_coordinates(shapely.centroid(g))
    ground = height_at(c[:, 0], c[:, 1])
    dm = lambda v: np.clip(np.round(v * 10), 0, 65535).astype(np.uint16)
    for tile, i in grouped(tile_of(c[:, 0], c[:, 1])):
        i = i[np.argsort(-top[i], kind="stable")]  # tallest first: far away only the first ones are drawn
        write_rings(tiles, "building", tile, g[i])
        tiles.put(tile, "buildingTop", dm(top[i]))
        tiles.put(tile, "buildingBase", dm(base[i]))
        tiles.put(tile, "buildingGround", np.round(ground[i] * 10).astype(np.int16))
        tiles.put(tile, "buildingKind", kind[i].astype(np.uint8))
        tiles.put(tile, "buildingRoof", roof[i].astype(np.uint8))
        tiles.put(tile, "buildingRoofHeight", dm(roof_height[i]))

    r, rk, rl = roads()
    print("roads", len(r), flush=True)
    m = shapely.get_coordinates(shapely.line_interpolate_point(r, 0.5, normalized=True))
    for tile, i in grouped(tile_of(m[:, 0], m[:, 1])):
        i = i[np.argsort(-rk[i], kind="stable")]  # large roads last: painted over the small ones
        points, at = shapely.get_coordinates(r[i], return_index=True)
        starts = np.searchsorted(at, np.arange(len(i)))
        tiles.put(tile, "roadSizes", np.diff(np.r_[starts, len(points)]).astype(np.uint16))
        tiles.put(tile, "roadPoints", deltas(points - corner(tile), starts))
        tiles.put(tile, "roadKind", rk[i].astype(np.uint8))
        tiles.put(tile, "roadLevel", rl[i].astype(np.uint8))
        tiles.put(tile, "roadWidth", np.array([WIDTH[k] * 4 for k in rk[i]], np.uint8))

    ag, ak = areas()
    print("areas", len(ag), flush=True)
    rows = np.arange(COLUMNS) * TILE - HALF
    tree = shapely.STRtree(ag)
    for j, z in enumerate(rows):
        in_row = np.sort(tree.query(shapely.box(-HALF, z, HALF, z + TILE)))
        strip = shapely.clip_by_rect(ag[in_row], -HALF, z, HALF, z + TILE)
        boxes = shapely.bounds(strip)
        for i, x in enumerate(rows):
            near = np.flatnonzero((boxes[:, 0] < x + TILE) & (boxes[:, 2] > x))
            cut = shapely.clip_by_rect(strip[near], x, z, x + TILE, z + TILE)
            parts, ks = pieces(shapely.make_valid(cut), ak[in_row][near])
            ok = (shapely.get_type_id(parts) == 3) & (shapely.area(parts) > 10)
            if not ok.any():
                continue
            write_rings(tiles, "area", j * COLUMNS + i, shapely.orient_polygons(parts[ok]))
            tiles.put(j * COLUMNS + i, "areaKind", ks[ok].astype(np.uint8))

    t, a = load("land", ["subtype"])
    t = shapely.get_coordinates(t[(np.array(a["subtype"]) == "tree") & (shapely.get_type_id(t) == 0)])
    for tile, i in grouped(tile_of(t[:, 0], t[:, 1])):
        q = np.round((t[i] - corner(tile)) * UNIT).astype(np.int16)
        tiles.put(tile, "trees", q)

    parts = collections.Counter()
    for s in list(tiles.sections.values())[::40]:
        for name, v in s.items():
            raw = np.ascontiguousarray(v.T if v.ndim == 2 else v).tobytes()
            if v.itemsize == 2:
                raw = np.frombuffer(raw, np.uint8).reshape(-1, 2).T.tobytes()
            parts[name] += len(gzip.compress(raw, 9)) * 40 // 1000
    print("KB per part, guessed:", parts.most_common())
    total = 0
    sizes = [0] * COLUMNS**2
    for old in os.listdir(f"{OUT}/tiles"):
        os.remove(f"{OUT}/tiles/{old}")
    for tile, s in tiles.sections.items():
        packed = gzip.compress(encode(s), 9, mtime=0)
        sizes[tile] = len(packed)
        total += len(packed)
        with open(f"{OUT}/tiles/{tile % COLUMNS}_{tile // COLUMNS}.bin", "wb") as f:
            f.write(packed)
    print("tiles", len(tiles.sections), "MB", round(total / 1e6, 1), "largest", max(sizes), flush=True)

    # The whole land, coarse: heights every 40 m in decimetres, what covers it every 20 m.
    at = np.linspace(-HALF, HALF, 1025)
    high = height_at(*np.meshgrid(at, at))
    side = 2049
    image = Image.new("L", (side, side), 0)
    draw = ImageDraw.Draw(image)
    spot = lambda ring: [((x + HALF) / 20, (z + HALF) / 20) for x, z in ring]
    for poly, k in zip(ag, ak):
        if shapely.area(poly) < 300:
            continue
        outline = spot(shapely.get_coordinates(poly.exterior))
        if poly.interiors:  # islands: painted apart, then laid over
            hole = Image.new("1", image.size, 0)
            d = ImageDraw.Draw(hole)
            d.polygon(outline, fill=1)
            for ring in poly.interiors:
                d.polygon(spot(shapely.get_coordinates(ring)), fill=0)
            image.paste(int(k), mask=hole)
        else:
            draw.polygon(outline, fill=int(k))
    q = np.round(high * 10).astype(np.int16)
    q = np.diff(q, axis=1, prepend=np.int16(0)).astype(np.int16)
    raw = np.frombuffer(q.tobytes(), np.uint8).reshape(-1, 2).T.tobytes() + np.asarray(image).tobytes()
    with open(f"{OUT}/land.bin", "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    image.point(lambda v: v * 18).save(f"{SOURCE}/cover.png")
    print("land", os.path.getsize(f"{OUT}/land.bin"), "heights", high.min(), high.max())
    with open(f"{OUT}/index.json", "w") as f:
        json.dump(dict(origin=[LON0, LAT0], tile=TILE, columns=COLUMNS, sizes=sizes, tall=marks), f, separators=(",", ":"))


main()

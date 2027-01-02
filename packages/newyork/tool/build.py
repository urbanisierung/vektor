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
import shapely.affinity
import shapely.ops
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, binary_opening, gaussian_filter, grey_opening, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

from decks import cut_at_bridges, raise_decks
from place import CITY, LANDMARKS, LAT0, LON0, PLACE, REACH

SOURCE, OUT = sys.argv[1], sys.argv[2]
MAGIC = 0x3243594E  # "NYC2"
KX = 111320 * math.cos(math.radians(LAT0))
KZ = 111050.0
TILE, COLUMNS = 1024, 40
HALF = TILE * COLUMNS / 2
UNIT = 8  # steps per metre inside a tile

# Planned or never finished: the map has them at full height.
NOT_BUILT = {"2 World Trade Center"}
# x, z, metres: the highest that stands there, where the map says otherwise. Towers under construction as of December 2026
# (newyorkyimby.com), and heights from the Council on Tall Buildings.
HEIGHTS = [
    (-1492, -3253, 230),  # 740 Eighth Avenue, half up in August 2026
    (-656, -2696, 30),  # 343 Madison Avenue, just above the street
    (-3514, 2113, 329),  # 3 World Trade Center
    (-3542, 2186, 298),  # 4 World Trade Center
    (170, -3524, 246),  # 731 Lexington Avenue
    (2183, -2078, 251),  # The Orchard
    (-3352, 2552, 283),  # 40 Wall Street
]

# x, z, width, depth, turn in degrees, metres: towers of which the map has only the podium.
TOWERS = [
    (-5757, 1390, 62, 21, 8, 191),  # Haus25
    (-6037, 1049, 34, 24, 8, 140),  # The Hendrix
]
if CITY:
    NOT_BUILT, HEIGHTS, TOWERS = set(PLACE["notBuilt"]), PLACE["heights"], PLACE["towers"]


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


def level_strips(raw):
    """The land with even runways, `strips` of the place: from x, z to x, z, metres to each side. The measurement has bumps of a metre."""
    made = []
    for ax, az, bx, bz, half in PLACE.get("strips", []):
        t = np.linspace(0, 1, 60)
        made.append(((ax, az), (bx - ax, bz - az), half, np.polyfit(t, raw(ax + (bx - ax) * t, az + (bz - az) * t), 1)))

    def level(x, z):
        x, z = np.asarray(x, float), np.asarray(z, float)
        h = raw(x, z)
        for (ax, az), (dx, dz), half, line in made:
            t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
            off = np.clip((np.hypot(x - ax - dx * t, z - az - dz * t) - half) / 200, 0, 1)
            h += (np.polyval(line, t) - h) * (1 - off * off * (3 - 2 * off))
        return h

    return level


def sea_cliffs(raw):
    """The land with upright cliffs over the sea, for places with `cliffs`: the measurement lays them down over a hundred metres. Towards the sea
    it is flat, and that many metres behind the cliff it has the height it has further inland. Its grid of 40 m falls behind the map's line, where a model of the
    cliff with a meadow on top covers it: apps/hudson/src/landmarks/kit/chalk.ts."""
    g, a = load("land", ["class"])
    w, b = load("water", ["class"])
    sea = shapely.union_all(w[[c == "ocean" for c in b["class"]]])
    ends, inward = [], []
    for line in g[[c == "cliff" for c in a["class"]]]:
        if line.length < 60 or line.distance(sea) > 250:
            continue
        p = shapely.get_coordinates(shapely.segmentize(line, 25))
        d = np.diff(p, axis=0)
        ok = np.hypot(*d.T) > 0.5
        p, d = np.stack([p[:-1][ok], p[1:][ok]], 1), d[ok]
        n = np.column_stack([-d[:, 1], d[:, 0]]) / np.hypot(*d.T)[:, None]
        m = p.mean(1)
        # Which side is the high one: all of a line agrees.
        side = np.sign(sum(np.median(raw(*(m + n * k).T) - raw(*(m - n * k).T)) for k in (40, 80, 120)))
        ends.append(p), inward.append(n * side)
    ends, inward = np.concatenate(ends), np.concatenate(inward)
    middle = ends.mean(1)
    high = np.max([raw(*(middle + inward * k).T) for k in (30, 60, 90, 120)], axis=0)
    tree = shapely.STRtree(shapely.linestrings(ends))
    far = PLACE["cliffs"]

    def steep(x, z):
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        h = np.array(raw(x, z), float)
        flat, px, pz = h.reshape(-1), x.reshape(-1), z.reshape(-1)
        i, k = tree.query_nearest(shapely.points(px, pz), max_distance=130, all_matches=False)
        off = (px[i] - middle[k, 0]) * inward[k, 0] + (pz[i] - middle[k, 1]) * inward[k, 1]
        flat[i] = np.where(off > far, np.maximum(flat[i], high[k]), np.minimum(flat[i], 1.2))
        return flat.reshape(h.shape)

    return steep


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
    # Where the measurement took roofs for land: only what is wider than a block stays. Pixels of some 25 m.
    if size := PLACE.get("smooth"):
        whole = gaussian_filter(grey_opening(whole, (size, size)), size / 3)

    def sample(x, z):
        px = (column(LON0 + np.asarray(x) / KX) - x0) * 256 - 0.5
        la = np.radians(LAT0 - np.asarray(z) / KZ)
        py = ((1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * n - y0) * 256 - 0.5
        return map_coordinates(whole, [py, px], order=1, mode="nearest")

    # A valley that slopes: its river's height by z, taken off everywhere, so that the river lies at 0 as the sea does.
    if fall := PLACE.get("river"):
        sample = lambda x, z, raw=sample: raw(x, z) - np.interp(z, *zip(*fall))
    if "cliffs" in PLACE:
        sample = sea_cliffs(sample)
    if "strips" in PLACE:
        sample = level_strips(sample)

    # Land behind dikes lies below the sea, which the game has at 0 everywhere: it is lifted to this height.
    if "floor" in PLACE:
        sample = lambda x, z, raw=sample: np.maximum(raw(x, z), PLACE["floor"])

    known = np.array(PLACE.get("ground", []), float)
    if len(known) == 0:
        return sample
    # Heights somebody knows better than the measurement: around each of them, x, z, metres, the land is shifted to it.
    off = known[:, 2] - sample(known[:, 0], known[:, 1])

    def shifted(x, z):
        x, z = np.asarray(x, float), np.asarray(z, float)
        sum_, weight = np.zeros(x.shape), np.full(x.shape, 0.02)
        for (kx, kz, _), o in zip(known, off):
            w = np.exp(-((x - kx) ** 2 + (z - kz) ** 2) / (2 * 70**2))
            # Far from all of them slowly back to what was measured.
            w += 0.01 * np.exp(-((x - kx) ** 2 + (z - kz) ** 2) / (2 * 220**2))
            sum_ += w * o
            weight += w
        return sample(x, z) + sum_ / weight

    return shifted


height_at = heights()

# --- areas: everything flat that is not a road ---
AREA = dict(water=1, grass=2, wood=3, sand=4, pitch=5, paved=6, pier=7, marsh=8, cemetery=9, rail=10, rock=11, pool=12, runway=13, parking=14, baseball=15, tennis=16, basketball=17, farm=18, lawn=20, gravel=22, forecourt=26, vineyard=27, orchard=28, allotments=29, ice=30)
# What New York has none of, by class of the map; and what covers the ground where the map says nothing.
COUNTRY = dict(farmland="farm", orchard="orchard", plant_nursery="orchard", vineyard="vineyard", allotments="allotments", farmyard="gravel", quarry="gravel", industrial="forecourt", commercial="forecourt", retail="forecourt", works="forecourt", garages="forecourt")
COVER = dict(crop="farm", grass="grass", shrub="grass", forest="wood", wetland="marsh")
if PLACE.get("mountains"):
    COVER |= dict(barren="rock", snow="rock", moss="grass")
# Classes of the map's water that are none to look at.
DRY = {"cape", "shoal", "fairway", "bay", "strait", "waterfall", "wastewater"}
SPORT = dict(baseball="baseball", softball="baseball", tennis="tennis", pickleball="tennis", basketball="basketball")
# In land.bin, which has room for few kinds.
COARSE = {14: 6, 15: 5, 16: 5, 17: 5, 26: 6}


def grass_strip(line):
    """Whether a runway is one of a glider field: all but the longest are."""
    return shapely.get_dimensions(line) == 1 and line.length < 1100 and not any(math.hypot(line.centroid.x - x, line.centroid.y - z) < 2500 for x, z in PLACE.get("paved", []))


def salt_meadow(high):
    """Where the map has sea, but the land lies higher than an ordinary tide: sheep graze there."""
    at = np.arange(-HALF, HALF + 1, 40.0)
    above = binary_opening(height_at(*np.meshgrid(at, at)) > high, np.ones((3, 3), bool))
    cells = [shapely.box(at[a] - 20, z - 20, at[b - 1] + 20, z + 20) for z, row in zip(at, above) for a, b in np.flatnonzero(np.diff(np.pad(row, 1).astype(int))).reshape(-1, 2)]
    return shapely.union_all(cells).buffer(30).buffer(-60).buffer(30).simplify(6)


def tide_over():
    """The sea at high water, without its edge."""
    g, a = load("water", ["class"])
    sea = shapely.union_all(shapely.make_valid(g[np.array([c == "ocean" for c in a["class"]])]))
    sea = shapely.difference(sea, salt_meadow(PLACE["meadow"])).buffer(-8)
    shapely.prepare(sea)
    return sea


def areas():
    out, grazed = [], []
    meadow = salt_meadow(PLACE["meadow"]) if "meadow" in PLACE else None

    def take(name, pick):
        g, a = load(name, ["subtype", "class", "source_tags"])
        if meadow is not None and name == "water":
            sea = np.array([c == "ocean" for c in a["class"]])
            grazed.append(pieces(shapely.intersection(g[sea], meadow), np.full(sea.sum(), AREA["marsh"])))
            g[sea] = shapely.difference(g[sea], meadow)
        if PLACE.get("country") and name == "land_use":
            pick = lambda s, c, usual=pick: COUNTRY.get(c) or usual(s, c)
        sports = [SPORT.get(dict(t or {}).get("sport")) for t in a["source_tags"]]
        picked = (pick(s, c) for s, c in zip(a["subtype"], a["class"]))
        kinds = np.array([AREA.get((sport if p == "pitch" and sport else p) or "", 0) for p, sport in zip(picked, sports)])
        keep = (kinds > 0) & (shapely.get_dimensions(g) == 2)
        if PLACE.get("country") and name == "infrastructure":  # garages under a square
            keep &= np.array([(v or 0) >= 0 for v in load(name, ["level"])[1]["level"]])
        out.append(pieces(shapely.make_valid(g[keep]), kinds[keep]))

    grass = {"park", "grass", "golf_course", "recreation_ground", "meadow", "garden", "village_green", "fairway", "green", "greenfield", "dog_park"}
    take("land_use", lambda s, c: "grass" if c in grass else "pitch" if c in ("pitch", "track", "playground") else "cemetery" if c in ("cemetery", "grave_yard") else "sand" if c in ("bunker", "beach") else "rail" if c == "railway" else "paved" if c in ("pedestrian", "plaza") else None)
    take("land", lambda s, c: "wood" if s == "forest" else "sand" if s == "sand" else "marsh" if s == "wetland" else "rock" if c in ("bare_rock", "scree", "shingle") else "ice" if s == "glacier" and PLACE.get("ice") else "grass" if s in ("grass", "shrub") else None)
    take("infrastructure", lambda s, c: "pier" if s == "pier" else "runway" if c in ("runway", "taxiway", "helipad") else "parking" if c == "parking" else "paved" if c == "apron" else None)
    take("water", lambda s, c: "pool" if c == "swimming_pool" else None if c in DRY else "water")
    known = sum(len(o[1]) for o in out)
    if PLACE.get("country"):
        take("land_cover", lambda s, c: COVER.get(s))
        # Its woods run under the towns.
        g, a = load("land_cover", ["subtype"])
        plots, b = load("land_use", ["subtype"])
        built = [g[[s == "urban" for s in a["subtype"]]], plots[[s in ("residential", "developed", "education", "medical", "religious") for s in b["subtype"]]]]
        built = np.concatenate(built)
        built = shapely.union_all(shapely.make_valid(built[shapely.get_dimensions(built) == 2]))
        out[-1] = pieces(shapely.difference(out[-1][0], built), out[-1][1])
        g, a = load("infrastructure", ["class"])
        strips = g[[c == "runway" and grass_strip(l) for l, c in zip(g, a["class"])]]
        out.append((shapely.buffer(strips, 15, cap_style="flat"), np.full(len(strips), AREA["lawn"])))
        # Where a tower or a ruin would stand hidden in the wood.
        open_ground = np.array([shapely.Point(x, z).buffer(r) for x, z, r in PLACE.get("clearings", [])])
        out.append((open_ground, np.full(len(open_ground), AREA["lawn"])))
        out += grazed
    g = np.concatenate([o[0] for o in out])
    k = np.concatenate([o[1] for o in out])
    if meadow is not None:
        # Short grass, and mud and pools only along the tide's edge.
        rim = shapely.difference(meadow, meadow.buffer(-110))
        k[k == AREA["marsh"]] = AREA["lawn"]
        rims = shapely.get_parts(shapely.intersection(shapely.union_all(grazed[0][0]), rim))
    guessed = np.zeros(len(k), int)
    guessed[known : known + len(out[4][1]) if len(out) > 4 else known] = -1
    if meadow is not None:
        g, k, guessed = np.concatenate([g, rims]), np.concatenate([k, np.full(len(rims), AREA["marsh"])]), np.concatenate([guessed, np.zeros(len(rims), int)])
    keep = (shapely.get_dimensions(g) == 2) & (shapely.area(g) > 30)
    if "river" in PLACE:
        # A scrap of beach under a steep bank would lie in the river at the height of the land's grid.
        keep &= (k != AREA["sand"]) | (shapely.area(g) > 1000)
    fine = in_detail(middles(g))
    if "detail" in PLACE:
        # Outside its circles no scraps, and no ditches narrower than a small road: a polder has tens of thousands.
        slim = 2 * shapely.area(g) / np.maximum(shapely.length(g), 1)
        keep &= fine | (shapely.area(g) > 150) & ((k != AREA["water"]) | (slim > 3.5))
    g, k, guessed = shapely.simplify(g[keep], np.where(fine[keep], 0.6, 1.5)), k[keep], guessed[keep]
    # Painted in this order: water over parks, piers over water, runways over all.
    rank = {v: i for i, v in enumerate(AREA[n] for n in ("farm", "orchard", "forecourt", "grass", "allotments", "vineyard", "gravel", "cemetery", "wood", "marsh", "rock", "ice", "lawn", "sand", "rail", "paved", "parking", "pitch", "baseball", "tennis", "basketball", "water", "pool", "pier", "runway"))}
    if PLACE.get("country"):
        # Lawns in a square lie on its stones, squares in a park on its grass: the smaller on the larger.
        rank |= dict.fromkeys((AREA[n] for n in ("grass", "paved", "parking", "gravel")), rank[AREA["paved"]])
    if meadow is not None:
        rank[AREA["marsh"]] = rank[AREA["lawn"]] + 0.5
    order = np.lexsort((-shapely.area(g), [rank[v] for v in k], guessed))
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


def within(line, places):
    """Whether a road's middle lies in one of the place's circles: `open`, a tunnel that lies on the ground here since a course needs it; `flat`, no bridge."""
    if line.length == 0:
        return False
    c = line.interpolate(0.5, normalized=True)
    return any(math.hypot(c.x - x, c.y - z) < reach for x, z, reach in PLACE.get(places, []))


def one_way(rule):
    when = rule.get("when") or {}
    modes = when.get("mode")
    return rule["access_type"] == "denied" and when.get("heading") and not when.get("during") and not when.get("vehicle") and (not modes or "motor_vehicle" in modes)


def roads():
    g, a = load("segment", ["subtype", "class", "subclass", "road_flags", "level_rules", "access_restrictions"])
    lines, kinds, levels, ways = [], [], [], []
    wet = tide_over() if "meadow" in PLACE else None
    for line, _, cls, sub, flags, rules, access in zip(g, *a.values()):
        kind = ROAD.get(cls, 0)
        # Pavements are painted beside their street.
        if not kind or sub in ("sidewalk", "crosswalk", "driveway", "parking_aisle"):
            continue
        closed = {r["when"]["heading"] for r in access or [] if one_way(r)}
        way = 0 if len(closed) != 1 else 1 if "backward" in closed else 2
        tunnels = list(spans(flags, lambda r: "is_tunnel" in r["values"] and 1))
        bridges = list(spans(flags, lambda r: "is_bridge" in r["values"] and 1))
        level = list(spans(rules, lambda r: r["value"]))
        if not (tunnels or bridges or level):
            # People walk across the sands at low tide.
            if wet is not None and kind == 9 and wet.intersects(line):
                line = shapely.difference(line, wet)
            lines.append(line), kinds.append(kind), levels.append(0), ways.append(way)
            continue
        cuts = sorted({0, 1, *(c for s in (tunnels, bridges, level) for a0, b0, _ in s for c in (a0, b0))})
        inside = lambda s, t: next((v for a0, b0, v in s if a0 <= t <= b0), 0)
        for t0, t1 in zip(cuts, cuts[1:]):
            t = (t0 + t1) / 2
            high = max(inside(level, t), 1) if inside(bridges, t) else inside(level, t)
            part = shapely.ops.substring(line, t0, t1, normalized=True) if (t0, t1) != (0, 1) else line
            if (inside(tunnels, t) or high < 0) and not within(part, "open"):
                continue
            high = 0 if within(part, "flat") else max(high, 0)
            lines.append(part)
            kinds.append(kind), levels.append(min(high, 7)), ways.append(way)
    more, b = load("infrastructure", ["class"])
    for line, cls in zip(more, b["class"]):
        if PLACE.get("country") and grass_strip(line):
            continue
        if cls in ("runway", "taxiway") and shapely.get_dimensions(line) == 1:
            lines.append(line), kinds.append(ROAD[cls]), levels.append(0), ways.append(0)
    g, kinds, levels, ways = pieces(np.array(lines), kinds, levels, ways)
    g, i, bridge = cut_at_bridges(g, levels, kinds)
    keep = shapely.length(g) > 1
    if "detail" in PLACE:
        long = shapely.length(g)
        far = ~in_detail(middles(g)) & (bridge == 0)
        keep &= ~(far & ((kinds[i] == 9) | ((kinds[i] == 7) & (long < 150))))
    g, i, bridge = g[keep], i[keep], bridge[keep]
    decks = raise_decks(g, kinds[i], levels[i], bridge, height_at)
    return shapely.linestrings(np.concatenate([p for p, _ in decks]), indices=np.repeat(np.arange(len(g)), [len(p) for p, _ in decks])), kinds[i], levels[i], ways[i], bridge, [h for _, h in decks]


def rays(lines, middle):
    """Which of them run straight away from `rays` of the place (x, z, from, to): avenues through a wood, wider than the path in them."""
    a, b = (shapely.get_coordinates(shapely.get_point(lines, k)) for k in (0, -1))
    along = b - a
    out = np.zeros(len(lines), bool)
    for x, z, near, far in PLACE.get("rays", []):
        off = middle - (x, z)
        away, long = np.hypot(*off.T), np.hypot(*along.T)
        across = np.abs(off[:, 0] * along[:, 1] - off[:, 1] * along[:, 0]) / np.maximum(away * long, 1e-6)
        out |= (away > near) & (away < far) & (across < 0.06) & (long > 12)
    return out


# --- buildings ---
DECK = 3  # metres of a houseboat over the water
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


STUFF = dict(brick=1, stone=2, limestone=2, concrete=3, cement_block=3, glass=4, metal=5, wood=6, plaster=7, brownstone=8, sandstone=8)


def colour(text):
    """#rrggbb as RGB565, 0 for none."""
    if not text or len(text) != 7:
        return 0
    v = int(text[1:], 16)
    return max((v >> 19 << 11) | ((v >> 10 & 63) << 5) | (v >> 3 & 31), 1)


def neighbours(at, area, h):
    """Heights where nobody measured: as the nearest measured buildings, most of all those of its size."""
    has = np.flatnonzero(np.isfinite(h) & (h < 60))
    none = ~np.isfinite(h)
    far, i = cKDTree(at[has]).query(at[none], k=16, workers=-1)
    alike = 1 / (0.15 + np.abs(np.log2(area[has][i] / area[none][:, None])) ** 2) * np.exp(-far / 200)
    mean = (h[has][i] * alike).sum(1) / np.maximum(alike.sum(1), 1e-30)
    usual = np.clip(3.2 + np.sqrt(area[none]) * 0.28, 3, 9)
    out = np.zeros(len(h))
    out[none] = np.where(far[:, 3] < 700, np.clip(mean, 3, 40), usual)
    return out


def marked(middle):
    """The landmark whose circle each of these points is in, 0 for none."""
    mark = np.zeros(len(middle), int)
    for l in LANDMARKS:
        for x, z, reach in l["buildings"]:
            mark[np.hypot(middle[:, 0] - x, middle[:, 1] - z) < reach] = l["id"]
    return mark


def between_parts(g, h, known, owner, p, base, ph, use):
    """What the parts of a building leave of its outline: podiums, and houses of which only the lift's hut is a part."""
    area = shapely.area(g)
    out, of, high = [], [], []
    order = np.argsort(owner, kind="stable")
    order = order[(owner[order] >= 0) & use[order]]
    for i, mine in zip(*(lambda v, s: (v, np.split(order, s[1:])))(*np.unique(owner[order], return_index=True))):
        # Without a height the outline is often a station below the ground.
        if area[i] < 60 or (not known[i] and area[i] > 8000) or area[i] > 100000:
            continue
        rest = shapely.difference(shapely.make_valid(g[i]), shapely.union_all(p[mine[base[mine] < 4]]).buffer(0.3))
        rest = rest.buffer(-0.8, join_style="mitre").buffer(0.8, join_style="mitre")
        if rest.area < max(40, 0.04 * area[i]):
            continue
        top = h[i] if known[i] else 8
        # The outline's height is that of its highest part, not that of the podium.
        if top > 50 and ph[mine].max() > 0.9 * top:
            top = 20
        out.append(rest), of.append(i), high.append(top)
    return np.array(out), np.array(of), np.array(high, float)


def afloat(g, cls, known):
    """What stands on the water, and what of it is a boat: houseboats, pontoons and river baths, which the map has among its houses: on the water, off the piers, and called a houseboat or of no
    height that anybody knows. They would get that of the houses on the quay. What stands on stilts or in a basin has a height or a name for it."""
    w, a = load("water", ["class"])
    w = w[(shapely.get_dimensions(w) == 2) & np.array([c not in DRY | {"swimming_pool"} for c in a["class"]])]
    p, b = load("infrastructure", ["subtype"])
    p = p[(shapely.get_dimensions(p) == 2) & np.array([s == "pier" for s in b["subtype"]])]
    g = shapely.make_valid(g)
    wet = np.zeros(len(g))
    for ground, sign in ((w, 1), (p, -1)):
        ground = shapely.make_valid(ground)
        i, j = shapely.STRtree(ground).query(g, predicate="intersects")
        np.add.at(wet, i, sign * shapely.area(shapely.intersection(g[i], ground[j])))
    boat = np.array([c == "houseboat" for c in cls])
    stands = np.array([c in ("storage_tank", "stilt_house", "bridge_structure") for c in cls])
    # A hall larger than any ship there is a pier that the map has not drawn.
    area = shapely.area(g)
    wet = (wet > 0.8 * area) & ~stands
    return wet, wet & (boat | ~known & (area < 3000))


def buildings():
    columns = ["id", "subtype", "class", "names", "height", "min_height", "num_floors", "roof_shape", "roof_height", "is_underground", "facade_color", "roof_color", "facade_material", "roof_direction"]
    g, a = load("building", [*columns, "has_parts"])
    p, b = load("building_part", ["building_id", *columns])
    names = [(n or {}).get("primary") for n in a["names"]]
    whole = dict(zip(a["id"], range(len(g))))
    with_parts = {q for q, under in zip(b["building_id"], b["is_underground"]) if not under}
    h = floats(a["height"])
    floors = floats(a["num_floors"])
    area = shapely.area(g)
    h = np.where(np.isfinite(h), h, floors * 3.3 + 1)
    known = np.isfinite(h)
    h = np.where(known, h, neighbours(shapely.get_coordinates(shapely.centroid(g)), area, h))
    # What stands on a beach is a bar or a hut, however high the hotels behind it are.
    land, kinds_of_land = load("land", ["class"])
    sand = land[np.array(kinds_of_land["class"]) == "beach"]
    if len(sand):
        near = shapely.STRtree(sand).query(shapely.centroid(g), predicate="dwithin", distance=12)[0]
        h[near] = np.where(known[near], h[near], np.minimum(h[near], 4.5))
    keep = np.array([i not in with_parts and not u and n not in NOT_BUILT for i, u, n in zip(a["id"], a["is_underground"], names)])
    keep &= (area > 24) & ~((area < 45) & (h < 4))
    base = np.nan_to_num(floats(a["min_height"]))
    middle = middles(g)
    mark = marked(middle)
    wet, boat = (v & (mark == 0) for v in afloat(g, a["class"], known))
    h[boat] = np.minimum(h[boat], DECK)
    print("afloat", int(boat.sum()), flush=True)
    most = np.full(len(g), np.inf)
    for x, z, high in HEIGHTS:
        i = np.argmin(np.hypot(middle[:, 0] - x, middle[:, 1] - z))
        most[i] = high
        h[i] = high
    look = lambda c: np.column_stack([[colour(v) for v in c["facade_color"]], [colour(v) for v in c["roof_color"]], [STUFF.get(v, 0) for v in c["facade_material"]], [0 if v is None else 1 + round(v % 360 * 254 / 360) for v in c["roof_direction"]], [min(int(v or 0), 255) for v in c["num_floors"]]])
    roll = (np.arange(len(g)) * 0.6180339887) % 1
    kinds = np.array([kind_of(s, c, *q) for s, c, *q in zip(a["subtype"], a["class"], h, area, roll)])
    shapes = np.array([ROOF.get(r, 0) for r in a["roof_shape"]])
    tops = np.nan_to_num(floats(a["roof_height"]))
    # Plain and flat: the houses' styles would put tiled gables on them.
    kinds[boat], shapes[boat], tops[boat] = KIND["garage"], ROOF["flat"], 0

    ph = floats(b["height"])
    pf = floats(b["num_floors"])
    owner = np.array([whole.get(q, -1) for q in b["building_id"]])
    ph = np.where(np.isfinite(ph), ph, pf * 3.3)
    ph = np.where(np.isfinite(ph), ph, np.where(owner >= 0, h[owner], 8))
    top_of = np.where(owner >= 0, most[owner], np.inf)
    highest = np.zeros(len(g))
    np.maximum.at(highest, owner[owner >= 0], ph[owner >= 0])
    ph = np.where(np.isfinite(top_of), np.where(ph >= highest[owner] - 0.1, top_of, np.minimum(ph, top_of)), ph)
    pk = ~np.array([bool(u) for u in b["is_underground"]]) & (shapely.area(p) > 1)
    pk &= np.array([o < 0 or names[o] not in NOT_BUILT for o in owner])
    rest, rest_of, rest_high = between_parts(g, h, known, owner, p, np.nan_to_num(floats(b["min_height"])), ph, pk)
    own, others = look(a), look(b)
    others = np.where((others == 0) & (owner >= 0)[:, None], own[owner], others)
    more = lambda v, w: np.concatenate([v[keep], w[pk], v[rest_of]])
    cols = [
        np.concatenate([g[keep], p[pk], rest]),
        np.concatenate([h[keep], ph[pk], rest_high]),
        np.concatenate([base[keep], np.nan_to_num(floats(b["min_height"]))[pk], np.zeros(len(rest))]),
        more(kinds, np.where(owner >= 0, kinds[owner], KIND["masonry"])),
        np.concatenate([shapes[keep], np.array([ROOF.get(r, 0) for r in b["roof_shape"]])[pk], np.zeros(len(rest), int)]),
        np.concatenate([tops[keep], np.nan_to_num(floats(b["roof_height"]))[pk], np.zeros(len(rest))]),
        more(mark, np.maximum(np.where(owner >= 0, mark[owner], 0), marked(shapely.get_coordinates(shapely.centroid(p))) if PLACE.get("country") else 0)),
        *(more(own[:, i], others[:, i]) for i in range(own.shape[1])),
        more(wet, np.zeros(len(p), bool)),
    ]
    # As high as its highest part, where it has any.
    peak = np.minimum(np.where(highest > 0, highest, h), most)
    famous = [(round(float(peak[i]), 1), n, i) for i, n in enumerate(names) if n and peak[i] > 150 and area[i] < 50000 and n not in NOT_BUILT | {"Art Students League of New York"}]
    marks = []
    for high, n, i in sorted(famous, reverse=True):
        c = shapely.centroid(g[i])
        marks.append(dict(name=n, x=round(c.x), z=round(c.y), height=high))
    g, *cols = pieces(*cols)
    for x, z, w, d, turn, high in TOWERS:
        g = np.append(g, shapely.affinity.rotate(shapely.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2), turn))
        cols = [np.append(c, v) for c, v in zip(cols, [high, 0, KIND["glass"], *[0] * 10])]
    if "detail" in PLACE:
        g, cols = as_rows(shapely.make_valid(g), cols, cols[6])
    ok = shapely.get_dimensions(g) == 2
    s = shapely.simplify(shapely.make_valid(g), np.where(in_detail(middles(g)), 0.35, 0.9))
    ok &= (shapely.get_type_id(s) == 3) & ~shapely.is_empty(s) & (cols[0] > cols[1] + 0.3)
    return shapely.orient_polygons(s[ok]), [c[ok] for c in cols], marks


def middles(g):
    """The middle of each shape's box; an empty one's lies nowhere."""
    box = shapely.bounds(g)
    return np.nan_to_num((box[:, :2] + box[:, 2:]) / 2, nan=1e9)


def in_detail(middle):
    """Whether each of these points lies in one of the place's circles `detail` (x, z, radius), where every house and path is kept. Everywhere without them."""
    if "detail" not in PLACE:
        return np.ones(len(middle), bool)
    return np.any([np.hypot(middle[:, 0] - x, middle[:, 1] - z) < r for x, z, r in PLACE["detail"]], axis=0)


def as_rows(g, cols, mark):
    """Cities of half a million small houses: outside `detail` sheds and garages are left out, and the houses of a row, wall to wall, are one."""
    area = shapely.area(g)
    free = ~in_detail(middles(g)) & (mark == 0)
    keep = ~free | (area > PLACE.get("least", 45))
    small = np.flatnonzero(free & keep & (area < 160) & (cols[0] < 16) & (cols[1] == 0))
    a, b = shapely.STRtree(g[small]).query(g[small], predicate="dwithin", distance=0.25)
    touch = coo_matrix((np.ones(len(a), bool), (a, b)), (len(small), len(small)))
    _, of = connected_components(touch, directed=False)
    order = np.argsort(of, kind="stable")
    made, like, high = [], [], []
    middle = middles(g)
    for group in np.split(small[order], np.flatnonzero(np.diff(of[order])) + 1):
        if len(group) < 2:
            continue
        # Along its longest direction, some eight houses at a time.
        off = middle[group] - middle[group].mean(0)
        along = off @ np.linalg.svd(off, full_matrices=False)[2][0]
        for part in np.array_split(group[np.argsort(along)], math.ceil(len(group) / 8)):
            if len(part) < 2:
                continue
            one = shapely.union_all(shapely.buffer(g[part], 0.2, join_style="mitre")).buffer(-0.2, join_style="mitre").simplify(1)
            if one.geom_type != "Polygon" or one.area < 0.78 * shapely.minimum_rotated_rectangle(one).area:
                continue
            keep[part] = False
            made.append(shapely.Polygon(one.exterior)), like.append(part[0]), high.append(np.median(cols[0][part]))
    g, cols = np.concatenate([g[keep], np.array(made, object)]), [np.concatenate([c[keep], c[like]]) for c in cols]
    cols[0][len(g) - len(made) :] = high
    return g, cols


def level_lakes(high, at, water):
    """Lakes are flat: the measurement has waves of a metre. What reaches the river is left to it, which lies at 0 anyway."""
    x, z = np.meshgrid(at, at)
    water = shapely.union_all(water)
    if "lakes" in PLACE:
        # Where long lakes are level, too, the rivers between them must not be: only what is wider than those.
        water = water.buffer(-45).buffer(45)
    for lake in shapely.get_parts(water):
        if lake.area < 8000:
            continue
        x0, z0, x1, z1 = lake.bounds
        near = (x > x0 - 40) & (x < x1 + 40) & (z > z0 - 40) & (z < z1 + 40)
        inside = near.copy()
        inside[near] = shapely.contains_xy(lake.buffer(30), x[near], z[near])
        if inside.sum() > 1 and x1 - x0 < PLACE.get("lakes", 6000):
            high[inside] = np.percentile(high[inside], 25)


# --- writing ---
class Tiles:
    def __init__(self):
        self.sections = collections.defaultdict(dict)

    def put(self, tile, name, value):
        self.sections[tile][name] = value


def near(i, j):
    """A tile with houses and streets."""
    middle = lambda k: np.abs((k + 0.5) * TILE - HALF)
    return (middle(i) < REACH) & (middle(j) < REACH)


def tile_of(x, z):
    i = np.floor((x + HALF) / TILE).astype(int)
    j = np.floor((z + HALF) / TILE).astype(int)
    inside = (i >= 0) & (j >= 0) & (i < COLUMNS) & (j < COLUMNS) & near(i, j)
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


SECTIONS = [  # new ones at the end
    "buildingRings", "buildingSizes", "buildingPoints", "buildingTop", "buildingBase", "buildingGround", "buildingKind", "buildingRoof", "buildingRoofHeight", "roadSizes", "roadPoints", "roadKind", "roadLevel", "roadWidth", "areaRings", "areaSizes", "areaPoints", "areaKind", "trees", "buildingMark", "buildingColour", "buildingRoofColour", "buildingMaterial", "buildingRoofTurn", "buildingFloors", "roadWay", "roadHeight", "roadBridge"]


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
    g, (top, base, kind, roof, roof_height, mark, *look, wet), marks = buildings()
    print("buildings", len(g), flush=True)
    c = shapely.get_coordinates(shapely.centroid(g))
    ground = height_at(c[:, 0], c[:, 1])
    ag, ak = areas()
    print("areas", len(ag), flush=True)
    if PLACE.get("country"):
        # What stands in the water where the game has it at 0 begins there, however high the land's grid has the quay. Lakes keep their height.
        rivers = [w for w in shapely.get_parts(shapely.union_all(ag[ak == AREA["water"]])) if np.abs(shapely.bounds(w)).max() > HALF - 1]
        rivers = np.array(rivers, object)
        there = np.flatnonzero(wet & (ground < PLACE.get("weirs", 30)))
        ground[there[np.unique(shapely.STRtree(rivers).query(shapely.points(c[there]), predicate="within")[0])]] = 0
    dm = lambda v: np.clip(np.round(v * 10), 0, 65535).astype(np.uint16)
    for tile, i in grouped(tile_of(c[:, 0], c[:, 1])):
        i = i[np.argsort(-top[i], kind="stable")]  # tallest first: far away only the first ones are drawn
        write_rings(tiles, "building", tile, g[i])
        tiles.put(tile, "buildingTop", dm(top[i]))
        tiles.put(tile, "buildingBase", dm(base[i]))
        tiles.put(tile, "buildingGround", np.round(ground[i] * 10).astype(np.int32).astype(np.int16))
        tiles.put(tile, "buildingKind", kind[i].astype(np.uint8))
        tiles.put(tile, "buildingRoof", roof[i].astype(np.uint8))
        tiles.put(tile, "buildingRoofHeight", dm(roof_height[i]))
        tiles.put(tile, "buildingMark", mark[i].astype(np.uint8))
        for name, v in zip(("Colour", "RoofColour", "Material", "RoofTurn", "Floors"), look):
            tiles.put(tile, f"building{name}", v[i].astype(np.uint16 if "Colour" in name else np.uint8))

    r, rk, rl, way, bridge, high = roads()
    print("roads", len(r), flush=True)
    m = shapely.get_coordinates(shapely.line_interpolate_point(r, 0.5, normalized=True))
    ray = rays(r, m) & (rk >= 6) & (rk <= 9) & (rl == 0)
    for tile, i in grouped(tile_of(m[:, 0], m[:, 1])):
        i = i[np.argsort(-rk[i], kind="stable")]  # large roads last: painted over the small ones
        points, at = shapely.get_coordinates(r[i], return_index=True)
        starts = np.searchsorted(at, np.arange(len(i)))
        tiles.put(tile, "roadSizes", np.diff(np.r_[starts, len(points)]).astype(np.uint16))
        tiles.put(tile, "roadPoints", deltas(points - corner(tile), starts))
        tiles.put(tile, "roadKind", rk[i].astype(np.uint8))
        tiles.put(tile, "roadLevel", rl[i].astype(np.uint8))
        tiles.put(tile, "roadWay", way[i].astype(np.uint8))
        tiles.put(tile, "roadBridge", bridge[i].astype(np.uint8))
        tiles.put(tile, "roadHeight", np.round(np.concatenate([high[k] for k in i]) * 10).astype(np.int32).astype(np.int16))
        wide = np.array([WIDTH[k] * 4 for k in rk[i]], np.uint8)
        tiles.put(tile, "roadWidth", np.where(ray[i], np.maximum(wide, 40), wide).astype(np.uint8))

    rows = np.arange(COLUMNS) * TILE - HALF
    tree = shapely.STRtree(ag)
    for j, z in enumerate(rows):
        in_row = np.sort(tree.query(shapely.box(-HALF, z, HALF, z + TILE)))
        strip = shapely.clip_by_rect(ag[in_row], -HALF, z, HALF, z + TILE)
        boxes = shapely.bounds(strip)
        for i, x in enumerate(rows):
            if not near(i, j):
                continue
            close = np.flatnonzero((boxes[:, 0] < x + TILE) & (boxes[:, 2] > x))
            cut = shapely.clip_by_rect(strip[close], x, z, x + TILE, z + TILE)
            parts, ks = pieces(shapely.make_valid(cut), ak[in_row][close])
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
    if PLACE.get("country"):
        level_lakes(high, at, ag[ak == AREA["water"]])
    side = 2049
    image = Image.new("L", (side, side), 0)
    draw = ImageDraw.Draw(image)
    spot = lambda ring: [((x + HALF) / 20, (z + HALF) / 20) for x, z in ring]
    for poly, k in zip(ag, ak):
        k = COARSE.get(int(k), int(k))
        if shapely.area(poly) < 300:
            continue
        outline = spot(shapely.get_coordinates(poly.exterior))
        if poly.interiors:  # islands: painted apart, then laid over
            hole = Image.new("1", image.size, 0)
            d = ImageDraw.Draw(hole)
            d.polygon(outline, fill=1)
            for ring in poly.interiors:
                d.polygon(spot(shapely.get_coordinates(ring)), fill=0)
            image.paste(k, mask=hole)
        else:
            draw.polygon(outline, fill=k)
    if "weirs" in PLACE:
        # Rivers run into the sea there. What of them lies higher than this is parted from it: the game has all water
        # that hangs together with the map's edge at 0.
        cover = np.array(image)
        low = np.arange(side) / 2
        above = map_coordinates(high, np.meshgrid(low, low, indexing="ij"), order=1) > PLACE["weirs"]
        water = cover == AREA["water"]
        # Under a steep bank the land's grid lies high over the river's own edge. That is no water above a weir.
        wide = binary_opening(water, np.ones((5, 5), bool)) & ~above
        above &= ~binary_dilation(wide, np.ones((3, 3), bool), iterations=3)
        rim = np.pad(np.zeros((side - 2, side - 2), bool), 1, constant_values=True)
        cover[water & above & (rim | binary_dilation(water & ~above, np.ones((3, 3), bool)))] = AREA["gravel"]
        image = Image.fromarray(cover)
    elif PLACE.get("mountains"):
        # Water that touches the map's edge lies at 0 in the game. No stream up here does.
        edge = ImageDraw.Draw(image)
        water = np.asarray(image) == AREA["water"]
        for i in range(side):
            for spot_ in ((i, 0), (i, side - 1), (0, i), (side - 1, i)):
                if water[spot_[1], spot_[0]]:
                    edge.point(spot_, fill=AREA["gravel"])
    q = np.round(high * 10).astype(np.int32).astype(np.int16)  # over 3276 m they wrap; no land lies as deep as they then seem to
    q = np.diff(q, axis=1, prepend=np.int16(0)).astype(np.int16)
    raw = np.frombuffer(q.tobytes(), np.uint8).reshape(-1, 2).T.tobytes() + np.asarray(image).tobytes()
    with open(f"{OUT}/land.bin", "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    image.point(lambda v: v * 8 % 256).save(f"{SOURCE}/cover.png")
    print("land", os.path.getsize(f"{OUT}/land.bin"), "heights", high.min(), high.max())
    with open(f"{OUT}/index.json", "w") as f:
        json.dump(dict(origin=[LON0, LAT0], tile=TILE, columns=COLUMNS, sizes=sizes, tall=marks), f, separators=(",", ":"))


main()

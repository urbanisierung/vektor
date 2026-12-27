"""Makes what lies around a circuit out of open data: land.bin, country.bin and far.bin in apps/formula/public/<name>.

    /tmp/fv/bin/python crates/formula/tool/fetch.py spielberg /tmp/map
    /tmp/fv/bin/python crates/formula/tool/country.py spielberg /tmp/map

What the json of a circuit may say about its woods: `leafy` trees of ten with leaves (10: no conifer at all); `grown` times the usual size of those, that much
further apart; `clear` metres behind the wall without trees; `belts` [from, to, side, near, deep] of trees behind the wall that the map lacks;
`oval` the file with the line of an old track, kept free and overgrown at its edges; `lone` trees of the map one by one (true, or metres from the road up to which); `crops` shares of FIELDS.
What is special about the country stands there under "country", all of it optional:
  open: square metres of a field, where the map says nothing about the land; sown: shares of FIELDS on farmland, and on open land;
  hedges: metres from the road up to which every field has a hedge; industrial: what covers its ground;
  meadow parks: square metres from which on a car park is grass; infield: metres from the road from which on buildings stand within the
  circuit; highest: metres above the start line that nothing passes, against single wrong heights far away; strips: old runways [width, x, z, x, z] in metres;
  ocean: metres from the circuit up to which the open sea counts: its bed sinks, dry land rises over it, "sea" in country.bin is its height, its coast in
  far.bin is bare as rock; beach: metres of it; tall: metres from which on a large building is a block of flats; dunes: hills of sand where the map has scrub, sand or nothing, see `dunes`; `spare`: kinds of land use they leave alone.
  city: {"most": buildings, "towers": of them high ones far away (fetch.py .. tower)}: all buildings in the list below instead of `houses`,
    yards and red earth between them, trees in the yards;
  crags: from that slope on (0.5: 27 degrees) woods end and rock shows, near by as "stones" and far away;
  spikes: metres over all that lies around, from which on a height within 40 km is a mistake;
  lakes: true where the far land has no bare rock but water (fetch.py .. lake): it goes where rock is in far.bin, and `rock` of the page looks like water.
  unbuilt: circles [x, z, metres] without houses, where the venue puts something of its own;
  low trees: broad low ones of so many times the usual size take the place of tall ones with leaves, as live oaks do; savanna: [metres from tree to tree, how
  much of the open land has some, 0 half of it, 1 a sixth], loose clumps of them where nobody ploughs.
  sea: metres past the square up to which rivers, lakes and the ocean go on, 200 square metres of them and more; calm: every water has one level all over, and
  the land beside it stands above that; shore: metres of stones along the water;
  quay: metres beside the road that stay dry though the map has the ocean there;
  bare: [x, z, radius] in metres of places without buildings, for landmarks that are not ours to show;
  edge: how steep the ground crosses a calm water's outline, metres a metre: the land meets it on the line, for a coping of stone (`look.edge` of the page);
  flat: [metres from the road, metres]: up to there nothing stands more than so much above or below the ground around it, where the heights
    were measured over the crowns of trees;
  gums: share of the large trees within 700 m of the road that are eucalypts (`look.gums` of the page): the kind `larch`;
  level: metres over which the heights of the square are evened out, where a plain has hills that are only roofs and trees;
  raised: [metres, times] from which distance on summits are drawn so many times higher, as a long lens shows them;
  reach: metres to which the far land goes instead of 40 km, for summits behind that; timber: [from, to] metres above the start line between which
  its slopes are wood where nobody ploughs or builds, bare rock above that;
  tide: metres that the sea lies lower than the heights have it, where they cannot tell a quay from the water;
  harbour: [x, z, radius, height] around which every coast is a wall of so many metres, not a beach: "quays" in country.bin, the page builds them.
  Of a city also: "streets": true keeps buildings however near the road they come, as long as they are clear of it by `houses` metres; "storeys": how
    many a building without a height has: [[area, least, most], ..], the first whose area is not smaller counts;
  oil: {"alone": metres from the road up to which palms stand one by one, "from": metres behind the wall where they begin, "open": true if they also grow
  where the map says nothing, "lawn": metres behind the wall, outside of the lap, from which on they stand in groups on mown grass}: plantations of oil palms in rows, on land that the map calls orchard, and past the edge;
  laterite: how rarely the red earth shows through the grass, in deviations of noise; building sites are all red;
  plain worship: true where the houses of worship have no steeple like ours: they stand as halls.

Run it after build.py. Everything is gzipped but land.bin, metres from the circuit's middle, x east, z south, heights above the start line.

country.bin: "CTY1", u32 length of the JSON, the JSON, then
  SIDE * SIDE u8: what covers the ground, a `COVER`, from 16 on the field `fields[v - 16]`;
  `trees` times u8 kind (`TREES`), u8 size (100: full grown), i16 x, i16 z (eighths of a metre), sorted by kind;
  `outer` times the same and i16 decimetres above the start line: trees past the edge of land.bin.
  `city` times, one array after the other, the most important ones first: i32 x, i32 z, i16 height of the ground (`ON_LAND`: ask the land), u16 half
  length, u16 half width, u16 height, all decimetres, u8 degrees, u8 kind in `CITY`.
JSON: fields [kind in FIELDS, degrees of its rows], houses [kind in HOUSES, x, z, half length, half width, degrees, height
of the eaves] in decimetres, roads [kind in ROADS, width, x, z, x, z ..] in decimetres, water {points [x, y, z ..] in decimetres,
triangles}, pylons [x, z], hedges [x, z, x, z], sea: metres, its height, if there is one, surf [width, x, z, x, z ..] in decimetres, quays [x, z, height of the edge, metres of paving behind it, ..] in
decimetres, one list for each piece of the wall, the water on its right.

far.bin: "FAR1", u32 columns, u32 rows, f32 reach, then i16 heights in half metres, delta coded along a row, then per
place u8 wood, u8 crops, u8 town, u8 bare rock. Places as `map_point` in packages/engine/src/outdoor/beyond.wgsl has them. What lies far
is lowered as the earth bends, and between two rows of the mesh the summits count, so that the skyline is the true one.
"""

import gzip
import json
import math
import pathlib
import struct
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pyarrow.parquet as pq
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
from shapely import affinity
from shapely.ops import split

from build import HERE, Heights
from land import SIDE, SPACING, make, save

COVER = ["turf", "meadow", "wood", "gravel", "asphalt", "stones", "soil"]
FIELDS = ["mown", "hay", "grass", "wheat", "barley", "maize", "soil"]
TREES = ["spruce", "larch", "beech", "small", "bush", "spruces", "mixed", "beeches", "palm", "oil", "grove"]
CITY = ["villa", "house", "bare", "hall", "flats"]
ON_LAND = 0x7FFF
# Layers of the page (`STUFF` in land/ground.ts) that a city has instead of fields.
YARDS, RED_SOIL = 7, 8
# Metres between two rows of oil palms and from palm to palm; sixteen of them make a grove. As in land/palm.ts.
ROW, APART = 7.8, 9.0
GROVE = 4 * APART, 4 * ROW
HOUSES = ["house", "farm", "shed", "hall", "flats", "church", "hangar"]
ROADS = {"motorway": 11, "secondary": 6.8, "tertiary": 5.6, "unclassified": 4.6, "residential": 4.8, "service": 3.6, "track": 2.8, "cycleway": 2.4, "concrete": 42}
HALF = (SIDE - 1) * SPACING / 2
NEAR_WOOD = 330  # metres from the road up to which trees stand on their own; further out six share an instance
MOST_HOUSES = 1500
SMALL_ROADS = 700  # metres from the circuit up to which lanes and driveways are drawn
OUTER = 700  # metres past the edge that still get trees
COLUMNS, ROWS, REACH = 2048, 512, 40000
SPREAD, INSET, MESH_ROWS = 36, 12, 5  # as in beyond.wgsl and beyond.ts
EARTH = 6_371_000 / 0.87  # its radius, as light bends


class Map:
    def __init__(self, folder, where):
        self.folder, self.where = folder, where

    def rows(self, kind):
        lon, lat = self.where["lon"], self.where["lat"]
        east, north = self.where["metresEast"], self.where["metresNorth"]
        for row in pq.read_table(self.folder / f"{kind}.parquet").to_pylist():
            shape = shapely.from_wkb(row["geometry"])
            shape = affinity.affine_transform(shape, [east, 0, 0, -north, -lon * east, lat * north])
            yield row, shape if shape.is_valid else shapely.make_valid(shape)


def parts(shape, kind="Polygon"):
    if shape.geom_type == kind:
        return [shape] if not shape.is_empty else []
    return [p for g in getattr(shape, "geoms", []) for p in parts(g, kind)]


class Raster:
    """Shapes drawn on a square grid whose first sample lies at `low` on both axes."""

    def __init__(self, side, spacing, low):
        self.side, self.spacing, self.low = side, spacing, low

    def points(self, ring):
        return [((x - self.low) / self.spacing, (y - self.low) / self.spacing) for x, y in ring.coords]

    def mask(self, shapes, width=None):
        image = Image.new("L", (self.side, self.side))
        draw = ImageDraw.Draw(image)
        for shape in shapes:
            # A line without a width, such as a row of trees that counts as a wood, covers nothing.
            for line in parts(shape, "LineString") if width else []:
                draw.line(self.points(line), fill=1, width=max(1, round(width / self.spacing)))
            for polygon in parts(shape):
                if polygon.interiors:
                    own = Image.new("L", image.size)
                    pen = ImageDraw.Draw(own)
                    pen.polygon(self.points(polygon.exterior), fill=1)
                    for hole in polygon.interiors:
                        pen.polygon(self.points(hole), fill=0)
                    image.paste(1, (0, 0), own.point(lambda v: v * 255))
                else:
                    draw.polygon(self.points(polygon.exterior), fill=1)
        return np.asarray(image).astype(bool)


def noise(shape, sigma, rng):
    v = ndimage.gaussian_filter(rng.standard_normal(shape), sigma, mode="wrap")
    return v / v.std()


def longest(shape):
    """The rectangle around a shape: middle, unit vector of its longer side, half length, half width."""
    c = np.array(shape.minimum_rotated_rectangle.exterior.coords)[:4]
    a, b = c[1] - c[0], c[2] - c[1]
    if np.hypot(*a) < np.hypot(*b):
        a, b = b, a
    long = max(np.hypot(*a), 0.1)
    return c.mean(0), a / long, long / 2, np.hypot(*b) / 2


def open_sea(chart, reach):
    """The sea out to `reach` metres. Lagoons and basins are ponds."""
    return shapely.union_all([shapely.clip_by_rect(s, -reach, -reach, reach, reach) for r, s in chart.rows("water") if r["subtype"] in ("ocean", "physical")])


def shored(land, away, level, shore):
    """`away`: metres from the sea, negative in it. A flat bed off a flat beach; what is dry lies over the water."""
    # Two bars off the beach, on which the swell breaks.
    out = np.clip(-away, 0, None)
    bed = level - np.minimum(0.1 + out * 0.017, 7) + 0.75 * np.exp(-(((out - 62) / 13) ** 2)) + 0.8 * np.exp(-(((out - 128) / 18) ** 2))
    beach = level + 0.02 + np.clip(away, 0, shore * 1.25) * 0.026
    rest = np.maximum(land, level + 0.9)
    t = np.clip((away - shore * 0.75) / (shore * 0.5), 0, 1)
    return np.where(away < 0, np.minimum(bed, level - 0.1), beach + (np.maximum(rest, beach) - beach) * t * t * (3 - 2 * t))


PAVED = 5.4  # metres of paving behind the edge of a quay: under it the land goes down to the bed


def walled(land, natural, wet, tide, harbour, beside, grid):
    """Coasts as walls: the land with a step under each of them, and the lines for the page. `wet`: the sea as one shape."""
    x0, z0, radius, high = harbour
    zone = shapely.Point(x0, z0).buffer(radius)
    axis = np.arange(SIDE) * SPACING - HALF
    gx, gz = np.meshgrid(axis, axis)
    inside = np.hypot(gx - x0, gz - z0) < radius + 30
    lines, marks, tops = [], [], []
    height = lambda x, z: ndimage.map_coordinates(natural, [(z + HALF) / SPACING, (x + HALF) / SPACING], order=1, mode="nearest")
    for polygon in parts(wet.intersection(zone.buffer(200))):
        # Water on the right as one goes along: z points down, so against the clock on the map.
        polygon = shapely.geometry.polygon.orient(polygon.simplify(0.8), 1)
        for ring in (polygon.exterior, *polygon.interiors):
            if ring.length < 40:
                continue
            count = max(8, round(ring.length / 4))
            c = np.array([ring.interpolate(k / count, normalized=True).coords[0] for k in range(count)])
            way = np.roll(c, -1, 0) - np.roll(c, 1, 0)
            way /= np.maximum(np.hypot(*way.T), 1e-6)[:, None]
            # Inland is on the left.
            land_side = np.stack([way[:, 1], -way[:, 0]], 1)
            if not wet.contains(shapely.Point(*(c[0] - land_side[0] * 0.5))):
                land_side = -land_side
            behind = c + land_side * 9
            top = np.clip(height(behind[:, 0], behind[:, 1]), tide + high, tide + 5)
            top = ndimage.gaussian_filter1d(ndimage.median_filter(top, 5, mode="wrap"), 3, mode="wrap")
            past = beside(c[:, 0], c[:, 1])[0]
            near = past < 14
            wide = np.clip(np.where(near, past + 0.6, PAVED), 1.2, PAVED)
            keep = np.array([zone.contains(shapely.Point(*q)) for q in c])
            marks.append(c), tops.append(top)
            # Pieces of the wall that are in the harbour, each with its last point again where the ring closes.
            order = np.arange(count + 1)
            if not keep.all():
                order = np.roll(np.arange(count), -int(np.argmin(keep)))
            run = []
            for i in order:
                i %= count
                if keep[i]:
                    run.append([c[i, 0], c[i, 1], top[i], wide[i]])
                elif run:
                    lines.append(run)
                    run = []
            lines.append(run)
    marks, tops = np.concatenate(marks), np.concatenate(tops)
    far, i = cKDTree(marks).query(np.stack([gx, gz], -1), distance_upper_bound=60)
    i = np.minimum(i, len(marks) - 1)
    under = grid.mask([wet])
    top = tops[i]
    t = np.clip((far - 8) / 14, 0, 1)
    level = np.where(far < 60, top - 0.12 + (np.maximum(natural, top - 0.12) - top + 0.12) * t * t * (3 - 2 * t), natural)
    made = np.where(under, tide - 5.5, np.where(far < PAVED - 1.1, tide - 2, level))
    # Never under the road itself, wherever the coast runs.
    inside &= beside(gx.ravel(), gz.ravel())[0].reshape(gx.shape) > -2.5
    return np.where(inside, made, land), [np.round(np.array(q) * 10).astype(int).ravel().tolist() for q in lines if len(q) > 2]


def dunes(how, land, open_, past, away, rng):
    """Hills of sand on `open_` ground: `high` metres on average, `front` metres of the ridge behind the beach. Heights, and 0..1 how bare each place is."""
    free = ndimage.gaussian_filter(open_.astype(float), 3.5)
    free = np.clip((free - 0.45) / 0.4, 0, 1) * np.clip((past - 4) / 24, 0, 1)
    warp = noise(land.shape, 9, rng) * 3
    folds = 1 - np.abs(ndimage.map_coordinates(noise(land.shape, 11, rng), np.indices(land.shape) + warp, order=1, mode="wrap")) * 1.25
    hills = np.clip(folds, 0, 1) ** 1.6 * (0.75 + 0.35 * noise(land.shape, 34, rng)).clip(0.15) + 0.13 * noise(land.shape, 2.6, rng)
    top = hills * how["high"]
    if away is not None:
        # The ridge that the wind heaps up behind the beach, with gaps.
        crest = np.exp(-(((away - how["at"]) / 34) ** 2)) * (0.72 + 0.3 * noise(land.shape, 10, rng)).clip(0.1, 1.2)
        top = np.maximum(top, crest * how["front"])
        top *= np.clip((away - how["at"] + 45) / 40, 0, 1)
    top = top * free
    bare = noise(land.shape, 5, rng) * 0.6 + noise(land.shape, 17, rng) * 0.7 + top / how["high"] * 0.55
    return land + top, bare


def strips(shape, size, rng):
    """Cuts land into fields of about `size` square metres, across its longer side."""
    if shape.area < 700:
        return []
    if shape.area < 1.5 * size:
        return [shape]
    middle, way, long, _ = longest(shape)
    at = middle + way * long * rng.uniform(-0.25, 0.25)
    across = np.array([-way[1], way[0]]) * 5000
    halves = parts(split(shape, shapely.LineString([at - across, at + across])))
    if len(halves) < 2:
        return [shape]
    return [f for half in halves for f in strips(half, size, rng)]


def sown(chart, how, cuts, use, taken, land, square):
    """More fields where the map has nothing: the open ground nearest to the road, first come first served. `how`: "sown" in tracks/<name>.json."""
    own = np.random.default_rng(1962)
    kept = [k for k in ("golf_course", "theme_park", "park", "pitch", "cemetery", "school", "grass", "recreation_ground") for k in use.get(k, [])]
    built = [s.buffer(9) for _, s in chart.rows("building") if square.contains(s.centroid)]
    ponds = [q.buffer(3) for _, s in chart.rows("water") for q in parts(s)]
    paved = [q.buffer(3) for r, s in chart.rows("infrastructure") if r["class"] in ("parking", "apron") for q in parts(s)]
    full = shapely.union_all([cuts, *kept, *built, *ponds, *paved, *(f.buffer(2) for _, f in taken)])
    road = shapely.LineString(chart.road)
    out = []
    # Nothing is sown between the arms of the circuit.
    free = square.buffer(-30).intersection(road.buffer(how["within"], 8)).difference(shapely.Polygon(chart.road).buffer(0))
    long, wide, block = how["long"], how["wide"], 420
    full = full.simplify(1)
    for x in np.arange(-HALF, HALF, block):
        for z in np.arange(-HALF, HALF, block):
            open_ = shapely.clip_by_rect(free, x, z, x + block, z + block).difference(shapely.clip_by_rect(full, x, z, x + block, z + block))
            # What roads and houses left is laid out anew, block by block, along its longest piece.
            open_ = open_.buffer(-5).buffer(4)
            if open_.area < long * wide:
                continue
            way = longest(max(parts(open_), key=lambda q: q.area))[1]
            angle = math.degrees(math.atan2(way[1], way[0]))
            for i in range(-4, 5):
                for k in range(-6, 7):
                    m = x + block / 2, z + block / 2
                    cell = shapely.box(m[0] + (i - 0.5) * long, m[1] + (k - 0.5) * wide, m[0] + (i + 0.5) * long, m[1] + (k + 0.5) * wide)
                    cell = affinity.rotate(cell.buffer(-how["path"]), angle, origin=m)
                    out += [q for q in parts(cell.intersection(open_)) if q.area > long * wide / 4]
    out.sort(key=road.distance)
    gz, gx = np.gradient(ndimage.gaussian_filter(land, 2), SPACING)
    steep = np.hypot(gx, gz)
    kinds = []
    for _, f in (chosen := [*taken, *((None, f) for f in out)][: how["most"]]):
        c = f.representative_point()
        slope = steep[round((c.y + HALF) / SPACING), round((c.x + HALF) / SPACING)]
        kinds.append(int(own.choice(len(FIELDS), p=how["steep" if slope > how["slope"] else "flat"])))
    return [f for _, f in chosen], kinds


def boxes(shape, depth=0):
    """A building's outline as one to four rectangles."""
    middle, way, long, wide = longest(shape)
    if shape.area > 0.8 * 4 * long * wide or depth == 2 or shape.area < 60:
        return [(middle, way, long, wide)]
    best = None
    for share in np.linspace(-0.6, 0.6, 9):
        for axis, reach in ((way, long), (np.array([-way[1], way[0]]), wide)):
            at, across = middle + axis * reach * share, np.array([-axis[1], axis[0]]) * 1000
            pieces = parts(split(shape, shapely.LineString([at - across, at + across])))
            rest = sum(p.minimum_rotated_rectangle.area - p.area for p in pieces)
            if len(pieces) > 1 and (best is None or rest < best[0]):
                best = rest, pieces
    if best is None:
        return [(middle, way, long, wide)]
    return [b for p in best[1] if p.area > 12 for b in boxes(p, depth + 1)]


def crowd(folder, chart, how, beside, around, near_houses, far_heights, rng, empty=()):
    """The buildings of a city as boxes: the arrays of `city`, and the outlines of those on the land. All of them near the road, then what shows most."""
    kept = []
    for kind in ("building", "tower"):
        for row, shape in chart.rows(kind):
            c = shape.centroid
            within = max(abs(c.x), abs(c.y)) < HALF
            # Towers come from a file of their own, the nearer ones are in both.
            if (kind == "tower") == (max(abs(c.x), abs(c.y)) < 3300) or row["class"] in ("grandstand", "roof", "parking") or shape.area < 20:
                continue
            if any(math.hypot(c.x - x, c.y - z) < r for x, z, r in empty):
                continue
            kept.append((row, shape, c, within))
    spot = np.array([(c.x, c.y) for _, _, c, _ in kept])
    past, pit, far_off = beside(spot[:, 0], spot[:, 1])
    out, outlines = [], []
    for (row, shape, c, within), past_, pit_, far_ in zip(kept, past, pit, far_off):
        if within:
            outlines.append(shape)
        streets = how.get("streets", False)
        if pit_ or not streets and (past_ < near_houses or (past_ < 90 and shape.area > 900) or around.contains(c)):
            continue
        high = row.get("height") or (row.get("num_floors") or 0) * 3.1 or 3.4
        if high == 3.4 and "storeys" in how:
            least, most = next((v[1:] for v in how["storeys"] if shape.area <= v[0]), how["storeys"][-1][1:])
            high = rng.uniform(least, most) * 3.1
        elif high < 8:
            # Measured from above roofs that touch each other: too low, and too much alike.
            high *= rng.uniform(1, 1.75)
        for at, way, long, wide in [longest(shape)] if shape.area < 350 or not within else boxes(shape):
            if any(math.hypot(at[0] - x, at[1] - z) < r for x, z, r in empty):
                continue
            if not within and shape.area < 55:
                continue
            fill = min(1, math.sqrt(shape.area / max(4 * long * wide, 1))) if shape.area < 350 else 1
            long, wide = long * fill, wide * fill
            if min(long, wide) < 1.4:
                continue
            if streets and past_ < 120:
                side = np.array([-way[1], way[0]])
                edge = [at + way * long * a + side * wide * b for a in np.linspace(-1, 1, 9) for b in (-1, -0.5, 0, 0.5, 1)]
                off, pits_, _ = beside(*np.array(edge).T)
                if off.min() < near_houses or pits_.any():
                    continue
            area = 4 * long * wide
            kind = "flats" if high > 11.5 and area < 2500 else "hall" if area > 520 else "villa" if area > 150 else "house" if area > 75 else "bare"
            if kind in ("villa", "house", "bare") and rng.random() < 0.25:
                kind = ["villa", "house", "bare"][int(rng.integers(3))]
            y = math.nan
            if not within:
                angle, r = math.atan2(at[0], -at[1]) % (2 * math.pi), math.hypot(*at)
                edge = ring_radius(np.array(angle), np.array(1.0))
                ring = 1 + math.log(1 + (r - edge) / (REACH - edge) * (SPREAD - 1)) / math.log(SPREAD) * (ROWS - 2)
                y = ndimage.map_coordinates(far_heights, [[ring], [angle / (2 * math.pi) * COLUMNS]], order=1, mode="nearest")[0] - 1
            degrees = round(math.degrees(math.atan2(way[1], way[0]))) % 180
            # Seen from the road: a high one shows over the others.
            shows = far_ / (math.sqrt(area) * max(high - 2, 1) ** 1.4) ** 0.5 if far_ > 260 else far_ / 1000
            out.append((shows, at[0], at[1], y, long, wide, max(high, 2.7), degrees, CITY.index(kind)))
    out.sort()
    out = np.array(out[: how["most"]])
    on_land = np.isnan(out[:, 3])
    d = lambda v, kind: np.round(v * 10).astype(kind)
    y = np.where(on_land, ON_LAND, np.round(np.where(on_land, 0, out[:, 3]) * 10))
    arrays = [d(out[:, 1], "<i4"), d(out[:, 2], "<i4"), y.astype("<i2"), d(out[:, 4], "<u2"), d(out[:, 5], "<u2"), d(out[:, 6], "<u2")]
    arrays += [out[:, 7].astype("u1"), out[:, 8].astype("u1")]
    print(f"{len(out)} buildings, {on_land.sum()} on the land, {(out[:, 6] > 27).sum()} towers, out to {np.hypot(out[:, 1], out[:, 2]).max():.0f} m")
    return arrays, outlines


def ring_radius(angle, row):
    square = 1 / np.maximum(np.abs(np.sin(angle)), np.abs(np.cos(angle)))
    edge = HALF * square
    t = (np.maximum(row, 1) - 1) / (ROWS - 2)
    r = edge + (REACH - edge) * ((SPREAD**t - 1) / (SPREAD - 1))
    return np.where(row < 0.5, (HALF - INSET) * square, r)


class Wide(Heights):
    """The same heights, coarser, for many places at once."""

    zoom = 12

    def many(self, lon, lat):
        n = 256 * 2**self.zoom
        x = (lon + 180) / 360 * n - 0.5
        y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 0.5
        x0, y0 = int(x.min()) // 256, int(y.min()) // 256
        x1, y1 = int(x.max() + 1) // 256, int(y.max() + 1) // 256
        names = [(i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]
        with ThreadPoolExecutor(16) as pool:
            tiles = list(pool.map(lambda t: self.tile(*t), names))
        w = x1 - x0 + 1
        sheet = np.block([[tiles[j * w + i] for i in range(w)] for j in range(y1 - y0 + 1)])
        return ndimage.map_coordinates(sheet, [y - y0 * 256, x - x0 * 256], order=1)


def beyond_edge(x, z):
    """How far the earth has bent away from the square's edge on, in metres."""
    past = np.maximum(np.maximum(np.abs(x), np.abs(z)) - HALF, 0)
    return past * (past + 2 * HALF) / (2 * EARTH)


def far(name, where, chart, out, highest, sea, lakes=False, spikes=0, ocean=None, tide=0.0, timber=None, raised=None, crags=0.0):
    angle = np.arange(COLUMNS) / COLUMNS * 2 * math.pi
    row = np.arange(ROWS)[:, None]
    r = ring_radius(angle[None], row)
    x, z = np.sin(angle) * r, -np.cos(angle) * r
    lon, lat = where["lon"] + x / where["metresEast"], where["lat"] - z / where["metresNorth"]
    h = Wide().many(lon, lat) - where["height"] - r * r / (2 * EARTH)
    h = np.minimum(h, highest)
    if spikes:
        around = ndimage.median_filter(h, 31, mode="nearest")
        # Not where a volcano may stand.
        h = np.where((h > around + spikes) & (r < 40000), around, h)
    if raised:
        t = np.clip((r - raised[0]) / 6000, 0, 1)
        h = np.where(h > 0, h * (1 + (raised[1] - 1) * t), h)
    flooded = np.zeros_like(h, bool)
    if sea:
        # Whoever stands on the shore looks over the water, not over the land that the pictures of the heights make of it.
        coast = Raster(4096, 8.0, -8.0 * 2048)
        i = np.clip(np.round((np.stack([z, x]) - coast.low) / coast.spacing).astype(int), 0, coast.side - 1)
        for level, shape in sea:
            wet = coast.mask([shape.buffer(6)])[i[0], i[1]] & (np.maximum(np.abs(x), np.abs(z)) < 16000)
            flooded |= wet
            h = np.where(wet, np.minimum(h, level - 5 - beyond_edge(x, z)), h)
    # The mesh has every fifth row: a summit between two of them counts for both, more so where they lie far apart.
    k = np.exp(-0.5 * (np.arange(-4, 5) / 1.8) ** 2)[:, None]
    soft = 40.0
    top = np.exp((h - h.max()) / soft)
    top = np.log(ndimage.convolve(top, k / k.sum(), mode="nearest")) * soft + h.max()
    share = np.clip((np.gradient(r, axis=0) * MESH_ROWS - 60) / 200, 0, 1)
    h = np.where(flooded, h, h + (top - h) * share)
    wet = None
    if ocean is not None:
        # No polder lies under the water of one sheet.
        coast = Raster(4096, 20.0, -20.0 * 2048).mask(parts(ocean))
        at = [(z + 20.0 * 2048) / 20.0, (x + 20.0 * 2048) / 20.0]
        wet = ndimage.map_coordinates(ndimage.gaussian_filter(coast.astype(np.float32), 0.7), at, order=1, mode="nearest")
        sand = np.clip(ndimage.map_coordinates(ndimage.gaussian_filter(coast.astype(np.float32), 4), at, order=1, mode="nearest") * 5, 0, 1)
        h = np.where(wet > 0.5, tide - 9, np.maximum(h, tide + 1.6))
    grid = Raster(4096, 20.0, -20.0 * 2048)
    wanted = {"forest": "wood", "crop": "crops", "grass": "crops", "urban": "town", "barren": "rock", "snow": "rock", "moss": "rock"}
    shapes = {"wood": [], "crops": [], "town": [], "rock": []}
    for land, shape in chart.rows("land_cover"):
        # The same land is in there once more for each scale of a map, ever coarser.
        if land["subtype"] in wanted and land["cartography"]["max_zoom"] >= 15:
            shapes[wanted[land["subtype"]]].append(shape)
    if lakes:
        shapes["rock"] = [s for r, s in chart.rows("lake") if parts(s) and s.area > 40000]
    bytes_ = []
    for kind in shapes:
        mask = grid.mask(shapes[kind]).astype(np.float32)
        near = ndimage.gaussian_filter(mask, 1.0)
        wide = ndimage.gaussian_filter(mask, 4.0)
        at = [(z - grid.low) / grid.spacing, (x - grid.low) / grid.spacing]
        t = np.clip((r - 6000) / 14000, 0, 1)
        v = ndimage.map_coordinates(near, at, order=1) * (1 - t) + ndimage.map_coordinates(wide, at, order=1) * t
        bytes_.append(np.round(np.clip(v, 0, 1) * 255).astype(np.uint8))
    if timber:
        # The map of what grows ends before the mountains do.
        true = h + r * r / (2 * EARTH) + 60 * noise(h.shape, 3, np.random.default_rng(5))
        slope = np.clip((true - timber[0]) / 250, 0, 1) * (1 - np.maximum(bytes_[1], bytes_[2]) / 255.0)
        over = np.clip((true - timber[1]) / 200, 0, 1)
        bytes_[0] = np.round(np.maximum(bytes_[0], slope * 255) * (1 - over)).astype(np.uint8)
        bytes_[3] = np.maximum(bytes_[3], np.round(over * 255).astype(np.uint8))
    if crags:
        turn = 2 * np.pi / COLUMNS
        slope = np.hypot(np.gradient(h, axis=0) / np.maximum(np.gradient(r, axis=0), 1), np.gradient(h, axis=1) / np.maximum(r * turn, 1))
        bare = np.clip((slope + 0.09 * noise(h.shape, 5, np.random.default_rng(3)) - crags) / 0.16, 0, 1)
        bytes_ = [*[np.round(b * (1 - bare)).astype(np.uint8) for b in bytes_[:3]], np.maximum(bytes_[3], np.round(bare * 255).astype(np.uint8))]
    if wet is not None:
        dry = [np.round(b * (1 - sand)).astype(np.uint8) for b in bytes_[:3]]
        bytes_ = [*dry, np.maximum(bytes_[3], np.round(sand * 255).astype(np.uint8))]
    steps = np.round(h * 2).astype(np.int64)
    delta = np.diff(steps, axis=1, prepend=0).astype("<i2")
    data = b"FAR1" + struct.pack("<IIf", COLUMNS, ROWS, REACH) + delta.tobytes() + np.stack(bytes_, 2).tobytes()
    (out / "far.bin").write_bytes(gzip.compress(data, 9, mtime=0))
    return h, bytes_[0]


def calm_level(land, wet):
    """Of a water whose heights are no more than noise."""
    return float(np.percentile(land[wet], 25)) - 0.5


def seas(chart, reach, land, grid, square):
    """[height, shape] of all water past the square's edge, up to `reach` metres from it."""
    out = []
    ring = HALF + reach
    for _, shape in chart.rows("water"):
        around = shapely.clip_by_rect(shape, -ring, -ring, ring, ring)
        inside = grid.mask(parts(around.intersection(square)))
        if inside.sum() < 12:
            continue
        rest = around.difference(square).simplify(6)
        level = calm_level(land, inside)
        out += [(level, q) for q in parts(rest) if q.area > 200]
    return out


def main():
    global REACH
    name, folder = sys.argv[1], pathlib.Path(sys.argv[2]) / sys.argv[1]
    where = json.loads((HERE / "tracks" / f"{name}.place.json").read_text())
    how = json.loads((HERE / "tracks" / f"{name}.json").read_text())
    out = HERE.parents[1] / "apps/formula/public" / name
    out.mkdir(parents=True, exist_ok=True)
    chart = Map(folder, where)
    rng = np.random.default_rng(1969)
    land, nodes = make(name)
    # How many trees of ten have leaves, in the woods; Styria's are spruces.
    special = how.get("country", {})
    leafy_share = how.get("leafy", 0) / 10
    # Where the woods are large, trees of their own cost a phone more memory than they show.
    alone = how.get("alone", NEAR_WOOD)
    # Metres from the road up to which bushes grow: they have no picture for the distance.
    bushes = how.get("bushes", math.inf)
    # Without larches their two pictures (their own, that of the mixed wood) need no memory either.
    larches = how.get("larches", True)
    # Metres of water that a stream shows, where the map has only its line. None by default.
    stream_width = how.get("streams", 0)
    how_all = how
    near_houses = how.get("houses", 12)  # metres behind the wall
    # One sheet of water at the height of the sea, out to the horizon.
    ocean = open_sea(chart, special["ocean"]) if "ocean" in special else None
    tide = -where["height"] + special.get("tide", 0)
    REACH = special.get("reach", REACH)
    grid = Raster(SIDE, SPACING, -HALF)
    square = shapely.box(-HALF, -HALF, HALF, HALF)
    sea = seas(chart, special["sea"], land, grid, square) if "sea" in special else []
    far_heights, far_wood = far(name, where, chart, out, special.get("highest", 9000), sea, special.get("lakes", False), special.get("spikes", 0), ocean, tide, special.get("timber"), special.get("raised"), special.get("crags", 0))

    axis = np.arange(SIDE) * SPACING - HALF
    gx, gz = np.meshgrid(axis, axis)

    # The road: metres past its wall, and what the pits need, beside the start straight.
    grown, lone_ones = how.get("grown", 1), how.get("lone")
    oval = None
    if "oval" in how:
        oval = shapely.LineString(json.loads((HERE.parents[1] / how["oval"]).read_text()))

    p = nodes[:, [0, 2]]
    tree = cKDTree(p)
    ahead = np.roll(p, -1, 0) - p
    step = np.hypot(*ahead.T)
    ahead /= step[:, None]
    along = np.r_[0, np.cumsum(step)[:-1]]
    start = how["rules"][0]  # the pits' side of the start straight

    def beside(x, z):
        """Metres past the wall; whether the pits stand there; metres from the middle of the road."""
        d, i = tree.query(np.stack([x, z], -1))
        ox, oz = x - p[i, 0], z - p[i, 1]
        right = -ahead[i, 1] * ox + ahead[i, 0] * oz > 0
        wall = np.where(right, nodes[i, 11 + 5], nodes[i, 3 + 5])
        pits = (right == (start["side"] == "right")) & (d < 95) & ((along[i] > start["from"] - 14) | (along[i] < start["to"] + 20))
        return d - wall, pits, d

    past, pits, middle = beside(gx, gz)
    away, quays = None, []
    if ocean is not None:
        made = special.get("quay", 0)
        # What was built into the water for the road: no sea there, nor in gaps as narrow as twice that.
        dry = shapely.LineString(np.r_[p, p[:1]]).buffer(2 * made).buffer(-made)
        kept = ocean.difference(dry) if made else ocean
        wet = grid.mask(parts(kept))
        # A coast past the square leaves the land as it is.
        if wet.any():
            away = (ndimage.distance_transform_edt(~wet) - ndimage.distance_transform_edt(wet)) * SPACING
            away = ndimage.gaussian_filter(away, 1.5)
            natural, shore = land, shored(land, away, tide, special.get("beach", 60))
            if "harbour" in special:
                shore, quays = walled(shore, natural, kept, tide, special["harbour"], beside, grid)
            land = np.where(past < 0, np.minimum(shore, land), shore) if made else shore

    if "flat" in special:
        reach, most = special["flat"]
        around_it = ndimage.gaussian_filter(land, 45, mode="nearest")
        t = np.clip((reach - middle) / 120, 0, 1) * np.clip((past + 4) / 40, 0, 1)
        calm_ = around_it + most * np.tanh((ndimage.gaussian_filter(land, 6, mode="nearest") - around_it) / most)
        land = land + (calm_ - land) * t

    use, wild = {}, {}
    for row, shape in chart.rows("land_use"):
        use.setdefault(row["class"], []).append(shape)
    for row, shape in chart.rows("land"):
        wild.setdefault(row["class"], []).append(shape)
    things = list(chart.rows("infrastructure"))
    lines = {}
    for row, shape in chart.rows("segment"):
        if row["class"] in ROADS and shape.geom_type == "LineString":
            lines.setdefault(row["class"], []).append(shape)
    streams, ponds = [], []
    for row, shape in chart.rows("water"):
        if row["class"] == "swimming_pool" or ocean is not None and row["subtype"] in ("ocean", "physical"):
            continue
        (ponds if parts(shape) else streams).append(shape)
    ponds = [q for s in ponds for q in parts(s.intersection(square)) if q.area > 150]
    if stream_width:
        # Not under roads and circuit, and not in the woods' ditches: they count from 60 m on.
        dry = shapely.union_all([shapely.LineString(np.r_[p, p[:1]]).buffer(32)] + [w.buffer(5) for ways in lines.values() for w in ways])
        for bed in parts(shapely.union_all([s.buffer(stream_width / 2) for s in streams]).intersection(square).difference(dry)):
            if bed.area > 60 * stream_width:
                ponds.append(bed)

    # Fields: farmland and meadows, cut by roads and streams, then by those who inherited them.
    cuts = shapely.union_all(
        [shapely.union_all(v).buffer(ROADS[k] / 2 + 1.5) for k, v in lines.items()]
        + [shapely.union_all(streams).buffer(4)]
        + [shapely.union_all([s for k in ("forest", "wood", "scrub") for s in wild.get(k, [])])]
        + [shapely.union_all([s for k in ("residential", "farmyard", "industrial", "commercial") for s in use.get(k, [])])]
        + [shapely.LineString(np.r_[p, p[:1]]).buffer(34)]
    )
    ploughed = [("farmland", 34000), ("meadow", 26000)]
    fields, taken = [], []
    cover = np.full((SIDE, SIDE), COVER.index("meadow"), np.uint8)
    for kind in ("grass", "residential", "pitch", "golf_course", "cemetery", "park", "theme_park"):
        cover[grid.mask(use.get(kind, []))] = COVER.index("turf")
    for row, shape in things:
        if row["class"] == "military_airport":
            cover[grid.mask([shape])] = COVER.index("turf")
    for kind, size in ploughed:
        whole = shapely.union_all(use.get(kind, [])).intersection(square)
        try:
            whole = whole.difference(cuts)
        except shapely.errors.GEOSException:  # a crossing finer than floats can tell: on a grid of a centimetre
            whole = shapely.difference(whole, cuts, grid_size=0.01)
        for piece in parts(whole):
            for field in strips(piece.buffer(-0.5), size, rng):
                for f in parts(field):
                    taken.append((kind, f))
    if "open" in special:
        # Nobody mapped who ploughs there: hedges and roads tell the fields.
        used = [s for k, v in use.items() if k not in ("farmland", "meadow") for s in v] + ponds
        used += [s for row, s in things if row["class"] in ("parking", "apron")]
        mapped = shapely.union_all([f for _, f in taken] + used)
        hedged = shapely.union_all([s for row, s in things if row["class"] == "hedge"]).buffer(1.5)
        inner = shapely.Polygon(np.r_[p, p[:1]]).buffer(0).buffer(90)
        for piece in parts(square.difference(shapely.union_all([cuts, mapped, hedged, inner]).buffer(1))):
            taken += [("open", f) for field in strips(piece.buffer(-3).buffer(3), special["open"], rng) for f in parts(field) if f.area > 5000]
    taken.sort(key=lambda t: -t[1].area)
    kinds = []
    if "sown" in how:
        chart.road = np.r_[p, p[:1]]
        shapes, kinds = sown(chart, how["sown"], cuts, use, taken, land, square)
        taken = [("farmland", f) for f in shapes]
    for kind, f in taken[:239]:
        _, way, _, _ = longest(f)
        chance = how.get("crops", [0.04, 0.06, 0.05, 0.33, 0.2, 0.27, 0.05]) if kind == "farmland" else [0.34, 0.22, 0.44, 0, 0, 0, 0]
        if "sown" in special:
            chance = special["sown"]["farmland" if kind == "farmland" else "open"]
        cover[grid.mask([f])] = 16 + len(fields)
        fields.append([kinds[len(fields)] if kinds else int(rng.choice(len(FIELDS), p=chance)), round(math.degrees(math.atan2(way[1], way[0])) % 180)])
    # Around the circuit people mow.
    cover[past < 60] = COVER.index("turf")

    wood = grid.mask(wild.get("forest", []) + wild.get("wood", []))
    scrub = grid.mask(wild.get("scrub", []))
    cover[scrub] = COVER.index("meadow")
    for kind in ("farmyard", "quarry", "industrial"):
        cover[grid.mask(use.get(kind, []))] = COVER.index(special.get(kind, "gravel"))
    cover[grid.mask(wild.get("shingle", [])) & (past > 60)] = COVER.index("stones")
    clear = (past < how.get("clear", 7)) | pits
    for a, b, side, near, deep in how.get("belts", []):
        d, i = tree.query(np.stack([gx, gz], -1))
        right = -ahead[i, 1] * (gx - p[i, 0]) + ahead[i, 0] * (gz - p[i, 1]) > 0
        within = (along[i] >= a) & (along[i] <= b) & (right == (side == "right"))
        wood |= within & (past > near) & (past < near + deep)
    if oval:
        # The line is its inner edge; what lies outside of it is on the right, with z as y.
        clear |= grid.mask([shapely.union_all([oval.buffer(-12, single_sided=True), oval.buffer(3)])])
    if "overgrown" in how:
        # Where nobody sows, mows or lives, and above all on slopes, a warm and wet country is wood.
        lived = grid.mask([s.buffer(16) for _, s in chart.rows("building") if square.contains(s.centroid)])
        lived |= grid.mask([shapely.union_all(v) for v in lines.values()], 12) | grid.mask(ponds)
        steep = np.hypot(*np.gradient(ndimage.gaussian_filter(land, 3), SPACING))
        idle = (cover == COVER.index("meadow")) & ~lived & (past > how["overgrown"]["from"])
        idle &= steep * 9 + noise(idle.shape, 14, np.random.default_rng(7)) > how["overgrown"]["least"]
        wood |= ndimage.binary_opening(idle, iterations=3)
    wood &= ~clear
    if "crags" in special:
        cliff = np.hypot(*np.gradient(ndimage.gaussian_filter(land, 1), SPACING))
        cliff = (cliff + 0.12 * noise(cliff.shape, 4, np.random.default_rng(3)) > special["crags"]) & (past > 25) & ~pits
        cover[cliff & np.isin(cover, [COVER.index("turf"), COVER.index("meadow")])] = COVER.index("stones")
        wood &= ~cliff
    if "dunes" in special:
        how_dunes = special["dunes"]
        lived = [s.buffer(9) for _, s in chart.rows("building") if square.contains(s.centroid)]
        lived += [w.buffer(ROADS[k] / 2 + 5) for k, ways in lines.items() if k not in ("track", "cycleway") for w in ways]
        lived += [s.buffer(6) for s in ponds] + [s.buffer(4) for row, s in things if row["class"] in ("parking", "apron") and parts(s)]
        lived += [s for k in ("residential", "static_caravan", "industrial", "camp_site", "pitch", "allotments", *how_dunes.get("spare", [])) for s in use.get(k, [])]
        idle = ~grid.mask(lived) & ~pits
        land, bare = dunes(how_dunes, land, idle, past, away, np.random.default_rng(1948))
        # From bare sand over tufts and moss to thickets; people keep the strip behind the wall short.
        name_of = lambda kind: len(COVER) + FIELDS.index(kind)
        sandy = grid.mask(wild.get("sand", []))
        idle &= past > how_dunes.get("from", 6)
        cover[idle & ~wood] = name_of("barley")
        cover[idle & ~wood & (bare < -0.75)] = COVER.index("meadow")
        cover[idle & (bare > 1.2) | sandy & (past > 2) & (bare > -0.4) & ~pits] = name_of("wheat")
        scrub &= (bare < -0.15) & (noise(bare.shape, 6, np.random.default_rng(5)) > 0.35)
        scrub &= idle & (past > 12)
        cover[scrub] = name_of("maize")
        wood &= ~sandy
    if away is not None:
        beach = away < special.get("beach", 60)
        if "harbour" in special:
            x0, z0, radius, _ = special["harbour"]
            beach &= np.hypot(gx - x0, gz - z0) > radius
            cover[(away < 12) & (np.hypot(gx - x0, gz - z0) <= radius)] = YARDS
        cover[beach] = len(COVER) + FIELDS.index("wheat")
        wood &= ~beach
        scrub &= ~beach
    cover[wood] = COVER.index("wood")
    oil = special.get("oil")
    orchard = np.zeros_like(wood)
    if oil:
        orchard = grid.mask(use.get("orchard", []))
        if oil.get("open"):
            lived = [s.buffer(22) for _, s in chart.rows("building") if square.contains(s.centroid)]
            lived += [s for k in ("residential", "commercial", "industrial", "retail", "school", "cemetery", "construction") for s in use.get(k, [])]
            orchard |= (cover == COVER.index("meadow")) & ~ndimage.binary_opening(grid.mask(lived), iterations=1)
        if "lawn" in oil:
            groups = noise(wood.shape, 13, np.random.default_rng(1957)) > oil.get("groups", -0.2)
            orchard |= (cover == COVER.index("turf")) & (past > oil["lawn"]) & groups & ~grid.mask([shapely.Polygon(np.r_[p, p[:1]]).buffer(0)])
        orchard = ndimage.binary_opening(orchard & ~wood & ~scrub & ~clear & (past > oil["from"]), iterations=2)
        cover[orchard] = 16 + len(fields)
        fields.append([FIELDS.index("maize"), 0])
    if "laterite" in special:
        site = grid.mask(use.get("construction", []))
        steep = np.hypot(*np.gradient(ndimage.gaussian_filter(land, 2), SPACING))
        own = np.random.default_rng(1999)
        worn = noise(wood.shape, 5, own) + 0.5 * noise(wood.shape, 2, own) + 3 * steep > special["laterite"]
        bald = np.isin(cover, [COVER.index("turf"), COVER.index("meadow")])
        cover[bald & worn & (past > 34)] = COVER.index("soil")
        cover[site & bald & (noise(wood.shape, 12, own) < 0.9)] = COVER.index("soil")

    roads = []
    paved = np.zeros_like(wood)
    around = shapely.Polygon(np.r_[p, p[:1]]).buffer(0)
    ribbon = shapely.LineString(np.r_[p, p[:1]])
    widest = nodes[:, [3 + 5, 11 + 5]].max() * 0.7
    gravel = grid.mask([g for g in lines.get("track", [])], 3)
    cover[gravel & ~clear] = COVER.index("gravel")
    for kind, ways in lines.items():
        for way in ways:
            # The circuit's own road and its service lanes belong to others.
            for piece in parts(way.intersection(square.buffer(-6)).difference(ribbon.buffer(widest)), "LineString"):
                far_off = kind in ("service", "cycleway") and piece.distance(ribbon) > SMALL_ROADS
                if piece.length < 12 or far_off or (kind == "service" and around.contains(piece)):
                    continue
                c = np.array(shapely.segmentize(piece.simplify(0.4), 12).coords)
                if "crags" in special and cliff[np.round((c[:, 1] + HALF) / SPACING).astype(int), np.round((c[:, 0] + HALF) / SPACING).astype(int)].any():
                    # In truth it goes through the rock or over a bridge.
                    continue
                roads.append([list(ROADS).index(kind), round(ROADS[kind] * 10), *np.round(c * 10).astype(int).ravel().tolist()])
        if kind != "track":
            paved |= grid.mask([w for w in ways if not around.contains(w)], ROADS[kind])
    for row, shape in things:
        if row["class"] in ("runway", "taxiway") and shape.geom_type == "LineString":
            width = 42 if row["class"] == "runway" else 14
            for piece in parts(shape.intersection(square.buffer(-6)), "LineString"):
                c = np.array(shapely.segmentize(piece, 12).coords)
                roads.append([list(ROADS).index("concrete") if "strips" in special else 1, width * 10, *np.round(c * 10).astype(int).ravel().tolist()])
            paved |= grid.mask([shape], width)
        if row["class"] in ("apron", "parking") and parts(shape):
            if shape.area > special.get("meadow parks", math.inf):
                cover[grid.mask([shape]) & (past > 1)] = COVER.index("turf")
                continue
            paved |= grid.mask([shape])
    for width, *line in special.get("strips", []):
        strip = shapely.LineString(np.reshape(line, (-1, 2)))
        c = np.array(shapely.segmentize(strip, 12).coords)
        roads.append([list(ROADS).index("concrete"), width * 10, *np.round(c * 10).astype(int).ravel().tolist()])
        paved |= grid.mask([strip], width)
    if "crags" in special:
        paved &= ~ndimage.binary_dilation(cliff)
    cover[paved & (past > 1) & ~pits] = COVER.index("asphalt")

    # Water lies level across and falls with the valley; the ground goes down under it.
    points, triangles = [], []
    if ponds:
        wet = grid.mask(ponds)
        weight = ndimage.gaussian_filter(wet.astype(float), 12)
        level = ndimage.gaussian_filter(np.where(wet, land, 0), 12) / np.maximum(weight, 1e-6) - 0.5
        if special.get("calm"):
            for pond in ponds:
                if (own := grid.mask([pond])).any():
                    level[own] = calm_level(land, own)
            # On land: the level of the nearest water.
            shore, (near_z, near_x) = ndimage.distance_transform_edt(~wet, return_indices=True)
            shore = shore * SPACING
            level = level[near_z, near_x]
            land = np.where(~wet & (shore < 40) & (past > 0), np.maximum(land, level + np.minimum(shore * 0.22, 1.5)), land)
        inside = ndimage.distance_transform_edt(wet) * SPACING
        if "edge" in special:
            # Metres from the outline itself, not from the samples: between two of them the ground crosses the water where the outline runs.
            rim = shapely.union_all(ponds).simplify(1.5)
            close = (inside < 14) & (ndimage.distance_transform_edt(~wet) * SPACING < 14) & (past > 0)
            spots = shapely.points(gx[close], gz[close])
            off = shapely.distance(rim.boundary, spots) * np.where(shapely.contains(rim, spots), -1, 1)
            meets = level[close] + np.clip(off * special["edge"], -1.6, 0.4)
            land[close] = np.where(off < 3.2, meets, np.maximum(land[close], meets))
            wet &= ~close | (land < level - 0.3)
        land = np.where(wet, np.minimum(land, level - np.clip(inside * 0.25, 0.3, 1.6)), land)
        cover[wet] = COVER.index("stones")
        if "shore" in special:
            cover[(ndimage.distance_transform_edt(~wet) * SPACING <= special["shore"]) & (past > 1) & ~paved] = COVER.index("stones")
        for pond in ponds:
            for t in parts(shapely.constrained_delaunay_triangles(shapely.segmentize(pond.simplify(1.5), 40))):
                c = np.array(t.exterior.coords)[:3]
                if t.exterior.is_ccw:
                    c = c[::-1]
                y = ndimage.map_coordinates(level, [(c[:, 1] + HALF) / SPACING, (c[:, 0] + HALF) / SPACING], order=1, mode="nearest")
                for (a, b), v in zip(c, y):
                    points.append((round(a * 10), round(v * 10), round(b * 10)))
        for height, shape in sea:
            for t in parts(shapely.constrained_delaunay_triangles(shapely.segmentize(shape, 400))):
                c = np.array(t.exterior.coords)[:3]
                if t.exterior.is_ccw:
                    c = c[::-1]
                for a, b in c:
                    points.append((round(a * 10), round((height - beyond_edge(a, b)) * 10), round(b * 10)))
        index = {q: i for i, q in enumerate(dict.fromkeys(points))}
        triangles, points = [index[q] for q in points], [v for q in index for v in q]

    # Houses. Stands and pits are the venue's.
    houses, built = [], []
    # A town has more than a page can show: all near the road, then ever fewer, the large ones first.
    buildings = [(row, shape) for row, shape in chart.rows("building") if square.contains(shape.centroid)]
    spot = np.array([shape.centroid.coords[0] for _, shape in buildings])
    away = beside(spot[:, 0], spot[:, 1])[2] / np.array([max(shape.area, 40) for _, shape in buildings]) ** 0.25
    if "city" in special:
        rows, built = crowd(folder, chart, special["city"], beside, around, near_houses, far_heights, rng, special.get("bare", []) + special.get("unbuilt", []))
        buildings, away = [], away[:0]
        # Between houses: concrete, dust, asphalt; here and there a garden or bare red earth.
        full = grid.mask(built)
        dense = ndimage.gaussian_filter(full.astype(float), 5)
        town = (dense > 0.13) & (past > (1.5 if special["city"].get("streets") else 12)) & ~grid.mask(use.get("park", []) + use.get("grass", []))
        kinds_of = noise(town.shape, 7, np.random.default_rng(4))
        open_ = np.isin(cover, [COVER.index("turf"), COVER.index("meadow")])
        cover[town & open_ & (kinds_of < 0.75)] = YARDS
        cover[town & open_ & (kinds_of >= 0.75) & (kinds_of < 1.05)] = RED_SOIL
        # Slopes that slid, paths that people trod.
        steep = np.hypot(*np.gradient(ndimage.gaussian_filter(land, 2), SPACING))
        worn = (past > 14) & open_ & ~town & (noise(town.shape, 5, np.random.default_rng(5)) + 3 * steep > 1.75)
        cover[worn] = RED_SOIL
        if special["city"].get("streets"):
            # What stands on short grass gets paving there (`Taken` in venue/ground.ts), so parks are not turf.
            cover[(past >= 13) & (cover == COVER.index("turf"))] = RED_SOIL
            # Paving up to the wall.
            cover[(past > 0.5) & (past < 13) & np.isin(cover, [COVER.index("turf"), COVER.index("meadow"), RED_SOIL])] = YARDS
    else:
        rows, town = None, None
    for row, shape in [buildings[i] for i in np.sort(np.argsort(away, kind="stable")[:special.get("most houses", MOST_HOUSES)])]:
        c = shape.centroid
        if not square.contains(c) or row["class"] in ("grandstand", "roof", "parking"):
            continue
        if any(math.hypot(c.x - x, c.y - z) < r for x, z, r in special.get("bare", [])):
            continue
        away, pit, _ = beside(np.array(c.x), np.array(c.y))
        if pit or away < 90 and (shape.area > 500 or away < near_houses) or around.contains(c) and away < special.get("infield", math.inf):
            continue
        if any(math.hypot(c.x - x, c.y - z) < r for x, z, r in special.get("unbuilt", [])):
            continue
        for polygon in parts(shape):
            for at, way, long, wide in boxes(polygon):
                if long * wide * 4 < 9:
                    continue
                area = polygon.area
                kind = {"garage": "shed", "shed": "shed", "hut": "shed", "hangar": "hangar", "cowshed": "farm", "farm": "farm", "stable": "farm",
                    "apartments": "flats", "chapel": "church", "commercial": "hall"}.get(row["class"])
                if row["subtype"] == "religious":
                    kind = "church"
                if kind == "church" and special.get("plain worship"):
                    kind = "hall"
                kind = kind or ("shed" if area < 45 else "house" if area < 330 else "farm" if area < 900 and wide < 9 else "hall")
                if area > 230 and kind != "church" and (row.get("height") or 0) >= special.get("tall", math.inf):
                    kind = "flats"
                eaves = {"house": 5.6, "farm": 5.2, "shed": 2.5, "hall": 7, "flats": 11, "church": 7, "hangar": 8}[kind]
                if row.get("height"):
                    eaves = max(2.4, row["height"] * (0.95 if kind == "hall" or kind == "flats" and "tall" in special else 0.7))
                eaves *= rng.uniform(0.92, 1.1)
                angle = round(math.degrees(math.atan2(way[1], way[0])) % 180)
                houses.append([HOUSES.index(kind), *(round(v * 10) for v in (*at, long, wide)), angle, round(eaves * 10)])
            built.append(polygon)
    # Where the swell breaks: a line over each bar, in pieces, for those who see no real waves.
    surf = []
    if ocean is not None:
        foam = np.random.default_rng(12)
        for out_, wide in ((9, 3.5), (58, 5), (122, 4)):
            for line in parts(ocean.buffer(-out_).boundary, "LineString"):
                line = line.intersection(square.buffer(-8))
                for piece in parts(line, "LineString"):
                    d = foam.uniform(0, 60)
                    while d < piece.length - 30:
                        run = foam.uniform(40, 170)
                        c = np.array([piece.interpolate(v).coords[0] for v in np.arange(d, min(d + run, piece.length), 12)])
                        if "harbour" in special and np.hypot(*(c - special["harbour"][:2]).T).min() < special["harbour"][2]:
                            pass
                        elif len(c) > 2 and np.hypot(*c.T).min() < 2600:
                            surf.append([round(wide * foam.uniform(0.6, 1.3) * 10), *np.round(c * 10).astype(int).ravel().tolist()])
                        d += run + foam.uniform(6, 70)
    occupied = grid.mask([shapely.union_all(built).buffer(4)]) if rows is None else grid.mask([b.buffer(1) for b in built])

    # Trees.
    stand = noise((SIDE, SIDE), 22, rng)
    mix = noise((SIDE, SIDE), 30, rng)
    edge = ndimage.distance_transform_edt(wood) * SPACING
    free = ~paved & ~occupied & ~clear & ~grid.mask(ponds)
    free &= ~grid.mask(lines.get("track", []), 4)
    found = []

    def look(grid_, x, z):
        i = np.clip(np.round((np.stack([z, x]) + HALF) / SPACING).astype(int), 0, SIDE - 1)
        return grid_[i[0], i[1]]

    def sow(step_, low=-HALF, high=HALF):
        n = int((high - low) / step_)
        a, b = np.meshgrid(np.arange(n), np.arange(n))
        # Every second row is shifted, or lines of sight open through the wood.
        x = low + (a + 0.5 * (b % 2) + rng.uniform(0.1, 0.9, a.shape)) * step_
        z = low + (b + rng.uniform(0.1, 0.9, a.shape)) * step_
        return x.ravel(), z.ravel()

    def add(kind, size, x, z):
        found.append((np.broadcast_to(kind, x.shape).astype(np.uint8), np.clip(np.broadcast_to(size, x.shape), 5, 250).astype(np.uint8), x, z))

    S = {k: i for i, k in enumerate(TREES)}
    x, z = sow(5.2 * grown)
    ok = look(wood & free, x, z) & (look(middle, x, z) < alone)
    x, z = x[ok], z[ok]
    rim, old, how, dice = look(edge, x, z), look(stand, x, z), look(mix, x, z), rng.random(len(x))
    leafy = dice < np.maximum(np.where(rim < 9, 0.5, np.where(how > 1.1, 0.45, 0.05)), leafy_share)
    larch = ~leafy & (rng.random(len(x)) < np.where(how < -0.8, 0.5, 0.12)) & larches
    size = (88 + 11 * np.clip(old, -2, 1.6)) * rng.uniform(0.78, 1.14, len(x)) * np.where(rim < 6, 0.82 if grown == 1 else 0.95, 1)
    size = np.where(leafy, size * grown, size)
    add(np.where(leafy, np.where((rim < 6) & (dice < 0.2), S["small"], S["beech"]), np.where(larch, S["larch"], S["spruce"])), size, x, z)

    x, z = sow(13.5 * grown**0.5)
    ok = look(wood, x, z) & (look(middle, x, z) >= alone - 6) & (look(edge, x, z) > 5) & ~look(clear | occupied | paved, x, z)
    x, z = x[ok], z[ok]
    rim, old, how, dice = look(edge, x, z), look(stand, x, z), look(mix, x, z), rng.random(len(x))
    kind = np.where(dice < np.maximum(np.where(rim < 12, 0.4, np.where(how > 1.1, 0.5, 0.04)), leafy_share), S["beeches"], np.where(dice > np.where(how < -0.8, 0.4, 0.86), S["mixed"], S["spruces"]))
    if not larches:
        kind = np.where(kind == S["mixed"], S["spruces"], kind)
    add(kind, (88 + 11 * np.clip(old, -2, 1.6)) * rng.uniform(0.88, 1.08, len(x)) * grown**0.5, x, z)

    if oil:
        # The lattice is one for the whole land: from palm to palm near the road, by the piece further out.
        planted = orchard & free
        gx_, gz_ = np.meshgrid(np.arange(-HALF, HALF, GROVE[0]), np.arange(-HALF, HALF, GROVE[1]))
        x, z = (gx_ + GROVE[0] / 2).ravel(), (gz_ + GROVE[1] / 2).ravel()
        # A piece stands where all of it is planted.
        full = ndimage.minimum_filter(planted, 7)
        whole = look(full, x, z) & (look(middle, x, z) > oil["alone"])
        add(S["grove"], 100, x[whole], z[whole])
        n, m = int(2 * HALF / APART), int(2 * HALF / ROW)
        i, k = (v.ravel() for v in np.meshgrid(np.arange(n), np.arange(m)))
        x, z = -HALF + (i + 0.25 + 0.5 * (k % 2)) * APART, -HALF + (k + 0.5) * ROW
        cell = np.minimum(((z + HALF) // GROVE[1]).astype(int), gx_.shape[0] - 1), np.minimum(((x + HALF) // GROVE[0]).astype(int), gx_.shape[1] - 1)
        ok = look(planted, x, z) & ~whole.reshape(gx_.shape)[cell] & (look(middle, x, z) < oil.get("loose", 900)) & (rng.random(len(x)) < 0.97)
        x, z = x[ok] + rng.normal(0, 0.35, ok.sum()), z[ok] + rng.normal(0, 0.35, ok.sum())
        add(S["oil"], rng.uniform(82, 116, len(x)), x, z)

    # Clearings grow over; streams run between alders; hedges and single trees stand where fields meet.
    x, z = sow(7)
    ok = look(scrub & free, x, z) & (rng.random(len(x)) < 0.62)
    x, z = x[ok], z[ok]
    dice = rng.random(len(x))
    if "dunes" in special:
        dice *= 0.62
    add(np.where(dice < 0.55, S["bush"], np.where(dice < 0.8, S["small"], S["spruce"])), np.where(dice < 0.8, rng.uniform(70, 130, len(x)), rng.uniform(18, 50, len(x))), x, z)
    banks = []
    for s in streams:
        for line in parts(s.intersection(square), "LineString"):
            n = int(line.length / 5.5)
            banks += [np.array(line.interpolate(rng.uniform(0, line.length)).coords[0]) + rng.normal(0, 2.6, 2) for _ in range(n)]
    for row, shape in things:
        if row["class"] == "hedge":
            for line in parts(shape, "LineString") + [p.exterior for p in parts(shape)]:
                banks += [np.array(line.interpolate(d).coords[0]) for d in np.arange(0, line.length, 2.8 if "hedges" in special else 1.6)]
    for shape in [line for row in wild.get("tree_row", []) for line in parts(row, "LineString")]:
        banks += [np.array(shape.interpolate(d).coords[0]) for d in np.arange(0, shape.length, 9)]
    if oval:
        # Brambles and young trees at its foot and behind its wall.
        for side, gap, n in ((3.5, 7, 1.0), (-15.5, 6, 1.6)):
            edge_ = oval.offset_curve(side)
            banks += [np.array(edge_.interpolate(d).coords[0]) + rng.normal(0, n, 2) for d in np.arange(0, edge_.length, gap)]
    if "hedges" in special:
        # Neighbours share theirs: one plant to a square of three metres.
        rows = [f.exterior.interpolate(d).coords[0] for _, f in taken[:239] for d in np.arange(0, f.exterior.length, 2.8)]
        rows = np.array(list({(round(x / 3), round(z / 3)): (x, z) for x, z in rows}.values()))
        away = beside(rows[:, 0], rows[:, 1])
        banks += list(rows[(away[2] < special["hedges"]) & (away[0] > 75)])
    if banks:
        b = np.array(banks)
        ok = look(free & ~wood, b[:, 0], b[:, 1]) & (np.abs(b).max(1) < HALF - 4)
        x, z = b[ok].T
        dice = rng.random(len(x))
        add(np.where(dice < 0.42, S["bush"], np.where(dice < 0.86, S["small"], S["beech"])), rng.uniform(70, 125, len(x)), x, z)
    for polygons, gap, kinds in (
        (use.get("residential", []) + use.get("farmyard", []), 17, [S["small"], S["small"], S["bush"], S["beech"], S["spruce"]]),
        (use.get("golf_course", []) + use.get("park", []) + use.get("theme_park", []), 34, [S["beech"], S["small"], S["spruce"], S["larch"]]),
    ):
        x, z = sow(gap)
        ok = look(grid.mask(polygons) & free & ~wood, x, z) & (rng.random(len(x)) < 0.7)
        x, z = x[ok], z[ok]
        add(rng.choice(kinds, len(x)), rng.uniform(45, 100, len(x)), x, z)
    if rows is not None:
        x, z = sow(special["city"].get("trees", 11))
        ok = look(town & free & ~wood, x, z) & (look(middle, x, z) < special["city"].get("shade", 1500)) & (rng.random(len(x)) < 0.8)
        x, z = x[ok], z[ok]
        add(rng.choice([S["small"], S["small"], S["beech"], S["bush"], S["palm"]], len(x), p=[0.3, 0.3, 0.16, 0.16, 0.08]), rng.uniform(45, 95, len(x)), x, z)
    for a, b, side, near, deep, count in how_all.get("palms", []):
        # Groups of palms that a gardener set.
        at, off = rng.uniform(a, b, count), rng.uniform(near, near + deep, count)
        i = np.searchsorted(along, at) - 1
        sign = 1 if side == "right" else -1
        d = nodes[i, 16 if side == "right" else 8] + off
        x, z = p[i, 0] - ahead[i, 1] * d * sign, p[i, 1] + ahead[i, 0] * d * sign
        ok = look(free, x, z)
        add(S["palm"], rng.uniform(75, 125, ok.sum()), x[ok], z[ok])
    if lone_ones:
        b = np.array([s.coords[0] for s in wild.get("tree", []) if s.geom_type == "Point" and square.contains(s)])
        nearest = look(middle, b[:, 0], b[:, 1]) < (math.inf if lone_ones is True else lone_ones)
        x, z = b[look(free & ~wood, b[:, 0], b[:, 1]) & nearest].T
        dice = rng.random(len(x))
        add(np.where(dice < 0.7, S["beech"], S["small"]), rng.uniform(75, 110, len(x)) * np.where(dice < 0.7, grown, 1), x, z)
    borders = [f.exterior for _, f in taken[:239]]
    lone = []
    for border in borders:
        at = rng.uniform(0, border.length)
        for _ in range(int(rng.integers(0, 5))):
            lone.append(border.interpolate((at + rng.uniform(0, 60)) % border.length).coords[0])
    x, z = np.array(lone).reshape(-1, 2).T
    ok = look(free & ~wood, x, z) & (look(past, x, z) > 70)
    dice = rng.random(ok.sum())
    add(np.where(dice < 0.45, S["small"], np.where(dice < 0.75, S["bush"], S["beech"])), rng.uniform(75, 115, ok.sum()), x[ok], z[ok])

    # Past the edge, thinning out, standing on the far land's own mesh.
    x, z = sow(17, -HALF - OUTER, HALF + OUTER)
    off = np.maximum(np.abs(x), np.abs(z)) - HALF
    ok = (off > 1) & (rng.random(len(x)) < 1.05 - off / OUTER)
    x, z = x[ok], z[ok]
    angle, r = np.arctan2(x, -z) % (2 * math.pi), np.hypot(x, z)
    edge_at = ring_radius(angle, 1.0)
    row = 1 + np.log(1 + (r - edge_at) / (REACH - edge_at) * (SPREAD - 1)) / math.log(SPREAD) * (ROWS - 2)
    at = [row, angle / (2 * math.pi) * COLUMNS]
    ok = ndimage.map_coordinates(far_wood.astype(float), at, order=1, mode="nearest") > 128
    y = ndimage.map_coordinates(far_heights, at, order=1, mode="nearest") - 1.2
    dice = rng.random(len(x))
    kinds = np.where(dice > 1 - leafy_share, S["beeches"], np.where(dice < 0.76, S["spruces"], np.where((dice < 0.9) & larches, S["mixed"], S["beeches"])))
    outer = np.zeros(int(ok.sum()), [("kind", "u1"), ("size", "u1"), ("x", "<i2"), ("z", "<i2"), ("y", "<i2")])
    outer["kind"], outer["size"] = kinds[ok], (rng.uniform(90, 122, len(x)))[ok]
    if oil:
        # The plantations go on: the same lattice of pieces, wherever trees grow at all.
        reach = np.arange(math.ceil(OUTER / GROVE[0]) * -GROVE[0] - HALF, HALF + OUTER, GROVE[0]), np.arange(math.ceil(OUTER / GROVE[1]) * -GROVE[1] - HALF, HALF + OUTER, GROVE[1])
        x, z = (v.ravel() for v in np.meshgrid(reach[0] + GROVE[0] / 2, reach[1] + GROVE[1] / 2))
        off = np.maximum(np.abs(x) - GROVE[0] / 2, np.abs(z) - GROVE[1] / 2) - HALF
        ok = (off > 1) & (off < OUTER - 200) & (noise((64, 64), 1.5, rng).ravel()[(np.abs(x // 90).astype(int) % 64) * 64 + np.abs(z // 90).astype(int) % 64] < 1.4)
        angle, r = np.arctan2(x, -z) % (2 * math.pi), np.hypot(x, z)
        edge_at = ring_radius(angle, 1.0)
        row = 1 + np.log(1 + np.maximum(r - edge_at, 0) / (REACH - edge_at) * (SPREAD - 1)) / math.log(SPREAD) * (ROWS - 2)
        y = ndimage.map_coordinates(far_heights, [row, angle / (2 * math.pi) * COLUMNS], order=1, mode="nearest") - 0.6
        outer = np.zeros(int(ok.sum()), outer.dtype)
        outer["kind"], outer["size"] = S["grove"], 100
    outer["x"], outer["z"], outer["y"] = np.round(x[ok] * 8), np.round(z[ok] * 8), np.round(y[ok] * 10)

    if leafy_share >= 1:
        # A land without conifers has none in its gardens either.
        broad = np.arange(len(TREES))
        broad[[S["spruce"], S["larch"], S["spruces"], S["mixed"]]] = [S["beech"], S["small"], S["beeches"], S["beeches"]]
        found = [(broad[kind].astype(np.uint8), *rest) for kind, *rest in found]
        outer["kind"] = broad[outer["kind"]]

    if "savanna" in special:
        gap, least = special["savanna"]
        meadow = [COVER.index("meadow"), *(16 + i for i, (kind, _) in enumerate(fields) if FIELDS[kind] in ("grass", "mown", "hay"))]
        loose = (np.isin(cover, meadow) | (cover == COVER.index("turf")) & (past > 45)) & free & ~wood
        loose &= noise((SIDE, SIDE), 9, rng) + 0.7 * stand > least
        x, z = sow(gap)
        ok = look(loose, x, z) & (look(middle, x, z) < 600)
        x, z = x[ok], z[ok]
        dice = rng.random(len(x))
        add(np.where(dice < 0.62, S["small"], S["bush"]), np.where(dice < 0.4, rng.uniform(125, 190, len(x)), rng.uniform(70, 120, len(x))), x, z)
        # Further away six of them share a picture.
        x, z = sow(gap * 2.2)
        ok = look(loose, x, z) & (look(middle, x, z) >= 600)
        add(S["beeches"], rng.uniform(80, 120, int(ok.sum())), x[ok], z[ok])
    if "low trees" in special:
        low = special["low trees"]
        found = [
            (np.where(kind == S["beech"], S["small"], kind).astype(np.uint8), np.clip(np.where(kind == S["beech"], size * low, np.where(kind == S["beeches"], size * 0.62, size)), 5, 250).astype(np.uint8), x, z)
            for kind, size, x, z in found
        ]
        outer["size"] = outer["size"] * 0.62

    if "gums" in special:
        own = np.random.default_rng(1956)
        found = [
            (np.where((kind == S["beech"]) & (tree.query(np.stack([x, z], -1))[0] < 700) & (own.random(len(x)) < special["gums"]), S["larch"], kind).astype(np.uint8), size, x, z)
            for kind, size, x, z in found
        ]

    trees = np.zeros(sum(len(f[0]) for f in found), [("kind", "u1"), ("size", "u1"), ("x", "<i2"), ("z", "<i2")])
    for i, key in enumerate(("kind", "size", "x", "z")):
        v = np.concatenate([f[i] for f in found])
        trees[key] = np.round(v * 8) if i > 1 else v
    trees = trees[(np.abs(trees["x"]) < HALF * 8) & (np.abs(trees["z"]) < HALF * 8)]
    trees = trees[(trees["kind"] != S["bush"]) | (tree.query(np.stack([trees["x"], trees["z"]], -1) / 8)[0] < bushes)]
    if not larches:
        trees["kind"][trees["kind"] == S["larch"]] = S["spruce"]
    trees = trees[np.argsort(trees["kind"], kind="stable")]
    outer = outer[np.argsort(outer["kind"], kind="stable")]

    text = json.dumps(
        {
            "fields": fields,
            "houses": houses,
            "roads": roads,
            "water": {"points": points, "triangles": triangles},
            "pylons": [[round(s.x), round(s.y)] for r_, s in things if r_["class"] == "power_tower" and square.contains(s)],
            "trees": len(trees),
            "outer": len(outer),
            **({"sea": round(tide, 2), "surf": surf} if ocean is not None else {}),
            **({"quays": quays} if quays else {}),
            **({} if rows is None else {"city": len(rows[0])}),
        },
        separators=(",", ":"),
    ).encode()
    data = b"CTY1" + struct.pack("<I", len(text)) + text + cover.tobytes() + trees.tobytes() + outer.tobytes()
    if rows is not None:
        data += b"".join(a.tobytes() for a in rows)
    (out / "country.bin").write_bytes(gzip.compress(data, 9, mtime=0))
    save(name, land)
    count = dict(zip(TREES, np.bincount(trees["kind"], minlength=len(TREES)).tolist()))
    print(f"{len(fields)} of {len(taken)} fields, {len(houses)} houses, {len(roads)} roads, {len(triangles) // 3} triangles of water")
    print(count, f"{len(outer)} outside")
    print({f.name: f.stat().st_size for f in out.iterdir()})


if __name__ == "__main__":
    main()

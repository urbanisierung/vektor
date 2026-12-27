"""Makes tracks/<name>.bin from open map and height data. See tracks/README.md.

    python3 -m venv /tmp/fv && /tmp/fv/bin/pip install numpy pillow rasterio
    git clone --depth 1 https://github.com/TUMFTM/racetrack-database /tmp/tum
    git clone --depth 1 https://github.com/bacinger/f1-circuits /tmp/circuits
    /tmp/fv/bin/python crates/formula/tool/build.py /tmp/tum /tmp/circuits spielberg
"""

import io
import json
import math
import pathlib
import struct
import sys
import urllib.request

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent.parent
STEP = 4.0  # metres between nodes
SURFACE = {"asphalt": 0, "kerb": 1, "grass": 2, "gravel": 3, "paint": 4, "concrete": 5}


def closed(p):
    return np.r_[p, p[:1]]


def lengths(p):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(closed(p), axis=0).T))]


def resample(p, values, step):
    """The closed line every `step` metres, with `values` (one row per point) along it."""
    s = lengths(p)
    n = round(s[-1] / step)
    at = np.arange(n) * s[-1] / n
    line = np.stack([np.interp(at, s, closed(p)[:, i]) for i in range(2)], 1)
    rest = np.stack([np.interp(at, s, closed(values)[:, i]) for i in range(values.shape[1])], 1)
    return line, rest


def blur(v, sigma):
    """Round the closed line; sigma in nodes."""
    r = int(4 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    pad = np.take(v, np.arange(-r, len(v) + r), axis=0, mode="wrap")
    if v.ndim == 1:
        return np.convolve(pad, k, "valid")
    return np.stack([np.convolve(pad[:, i], k, "valid") for i in range(v.shape[1])], 1)


class Heights:
    """https://registry.opendata.aws/terrain-tiles/"""

    zoom = 15

    def __init__(self):
        self.tiles = {}

    def tile(self, x, y):
        if (x, y) not in self.tiles:
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{self.zoom}/{x}/{y}.png"
            with urllib.request.urlopen(url, timeout=60) as r:
                a = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB")).astype(float)
            self.tiles[x, y] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        return self.tiles[x, y]

    def at(self, lon, lat):
        n = 256 * 2**self.zoom
        x = (lon + 180) / 360 * n - 0.5
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - 0.5
        x0, y0 = math.floor(x), math.floor(y)
        total = 0.0
        for dx, wx in ((0, 1 - (x - x0)), (1, x - x0)):
            for dy, wy in ((0, 1 - (y - y0)), (1, y - y0)):
                t = self.tile((x0 + dx) // 256, (y0 + dy) // 256)
                total += wx * wy * t[(y0 + dy) % 256, (x0 + dx) % 256]
        return total


class Radar:
    """https://registry.opendata.aws/copernicus-dem/, 30 m, for where the tiles above are coarse. It sees treetops and stands."""

    def __init__(self):
        self.sheets = {}

    def sheet(self, lon, lat):
        import rasterio  # only the circuits with this source need it

        name = f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}_00_{'E' if lon >= 0 else 'W'}{abs(lon):03d}_00"
        if name not in self.sheets:
            tile = f"Copernicus_DSM_COG_10_{name}_DEM"
            url = f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif"
            with urllib.request.urlopen(url, timeout=120) as r, rasterio.MemoryFile(r.read()) as file, file.open() as image:
                self.sheets[name] = image.read(1), ~image.transform
        return self.sheets[name]

    def at(self, lon, lat):
        heights, inverse = self.sheet(math.floor(lon), math.floor(lat))
        x, y = inverse * (lon, lat)
        x, y = x - 0.5, y - 0.5
        x0 = min(max(math.floor(x), 0), heights.shape[1] - 2)
        y0 = min(max(math.floor(y), 0), heights.shape[0] - 2)
        (a, b), (c, d) = heights[y0 : y0 + 2, x0 : x0 + 2].astype(float)
        fx, fy = x - x0, y - y0
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def grade(up, stiff, pins, hidden):
    """A road over the ground `up`: as smooth as roads are built, `stiff` in nodes, and below what stands on the ground.
    `pins`: node, height. `hidden`: nodes under trees, where `up` says nothing."""
    n = len(up)
    # Smallest squares with a weight on the change of the slope, on a closed line.
    bend = 2 * np.eye(n) - np.roll(np.eye(n), 1, 1) - np.roll(np.eye(n), -1, 1)
    bend = bend.T @ bend * stiff**4
    y, weight = up.copy(), np.ones(n)
    held = np.zeros(n)
    for node, height in pins:
        held[node], up[node] = 30.0, height
    for _ in range(12):
        off = up - y
        weight = np.where(off > 0, 1 / (1 + (off / 1.0) ** 2), 1 / (1 + (off / 3.0) ** 2)) * np.where(hidden, 0.001, 1) + held
        y = np.linalg.solve(np.diag(weight) + bend, weight * up)
    return y


def through(c, width):
    """A round line through a circuit's degrees, a point every 5 m or so, and half its `width` to each side."""
    lon0, lat0 = c.mean(0)
    p = (c - [lon0, lat0]) * [111_320 * math.cos(math.radians(lat0)), 111_130]
    p = p[:-1] if np.hypot(*(p[0] - p[-1])) < 1 else p
    made = []
    for i in range(len(p)):
        a, b, c, d = (p[(i + k) % len(p)] for k in (-1, 0, 1, 2))
        # Centripetal: it does not swing out where a short piece follows a long one.
        t = np.cumsum([0] + [max(np.hypot(*(v - u)), 0.1) ** 0.5 for u, v in ((a, b), (b, c), (c, d))])
        for x in np.linspace(t[1], t[2], max(2, round(np.hypot(*(c - b)) / 5) + 1))[:-1]:
            mix = lambda u, v, i, j: ((t[j] - x) * u + (x - t[i]) * v) / (t[j] - t[i])
            ab, bc, cd = mix(a, b, 0, 1), mix(b, c, 1, 2), mix(c, d, 2, 3)
            made.append(mix(mix(ab, bc, 0, 2), mix(bc, cd, 1, 3), 1, 2))
    return np.c_[made, np.full((len(made), 2), width / 2)]


def place(line, circuit):
    """Moves the line (metres, no place on earth) onto the circuit's degrees: returns the shift and the origin."""
    c = np.array(circuit["geometry"]["coordinates"])[:, :2]
    lon0, lat0 = c.mean(0)
    east = 111_320 * math.cos(math.radians(lat0))
    goal = (c - [lon0, lat0]) * [east, 111_130]
    if np.hypot(*(goal[0] - goal[-1])) < 1:
        goal = goal[:-1]
    goal, _ = resample(goal, np.zeros((len(goal), 1)), 5.0)
    turn, shift = np.eye(2), goal.mean(0) - line.mean(0)
    for _ in range(60):
        moved = line @ turn.T + shift
        near = goal[np.argmin(((moved[:, None] - goal[None]) ** 2).sum(2), 1)]
        a, b = line - line.mean(0), near - near.mean(0)
        u, _, vt = np.linalg.svd(a.T @ b)
        turn = (vt.T @ np.diag([1, np.linalg.det(vt.T @ u.T)]) @ u.T)
        shift = near.mean(0) - line.mean(0) @ turn.T
    moved = line @ turn.T + shift
    off = np.sqrt(((moved[:, None] - goal[None]) ** 2).sum(2).min(1))
    print(f"  onto the map: {off.mean():.1f} m off on average, {off.max():.1f} m at most")
    return moved, (lon0, lat0, east)


def main():
    tum, circuits, name = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3]
    how = json.loads((HERE / "tracks" / f"{name}.json").read_text())
    features = json.loads((circuits / "f1-circuits.geojson").read_text())["features"]
    circuit = next(f for f in features if f["properties"]["id"] == how["circuit"])
    print(name)
    if "layout" in how:
        raw = np.loadtxt(tum / "tracks" / how["layout"], delimiter=",")
    else:
        # Streets that the database lacks: the line of the map itself, in curves through its points, and one width.
        raw = through(np.array(circuit["geometry"]["coordinates"])[:, :2], how["width"])
    line, (lon0, lat0, east) = place(raw[:, :2], circuit)
    line, width = resample(line, raw[:, 2:4], STEP)
    for rule in how.get("soften", []):
        # Mapped bends are often a few points: rounder, as wide as a car really takes them.
        at = np.arange(len(line)) * STEP
        far = np.abs((at - rule["s"] + lengths(line)[-1] / 2) % lengths(line)[-1] - lengths(line)[-1] / 2)
        share = np.clip((rule["reach"] - far) / (0.5 * rule["reach"]), 0, 1)[:, None]
        share = share * share * (3 - 2 * share)
        line = line + (blur(line, rule["sigma"] / STEP) - line) * share
    for rule in how.get("widen", []):
        # A hairpin tighter than a race of ours can take: pushed `out` metres from its centre.
        at = lengths(line)[:-1]
        far = np.abs((at - rule["s"] + lengths(line)[-1] / 2) % lengths(line)[-1] - lengths(line)[-1] / 2)
        share = np.clip((rule["reach"] - far) / (0.6 * rule["reach"]), 0, 1)[:, None]
        way = blur(np.roll(line, -1, 0) - np.roll(line, 1, 0), 1.5)
        way /= np.hypot(*way.T)[:, None]
        line = line + np.stack([way[:, 1], -way[:, 0]], 1) * (-1 if rule["bend"] == "right" else 1) * rule["out"] * share * share * (3 - 2 * share)
    line, width = resample(line, width, STEP)
    # `soften` and `widen` count from the line in the source, all the rest from ours.
    line, width = (np.roll(v, -round(how.get("start", 0) / STEP), 0) for v in (line, width))
    n = len(line)
    s = np.arange(n) * lengths(line)[-1] / n
    length = lengths(line)[-1]
    print(f"  {length:.0f} m, official {how['length']} m, {n} nodes")

    # Heights along the road, without the steps of the grid.
    ground = Heights()
    up = np.array([ground.at(lon0 + x / east, lat0 + y / 111_130) for x, y in line])
    bridge = how.get("bridge")
    if how.get("heights") == "radar":
        radar = Radar()
        up = np.array([radar.at(lon0 + x / east, lat0 + y / 111_130) for x, y in line])
        hidden = np.any([(s >= h["from"]) & (s <= h["to"]) for h in how.get("hidden", [])] or [s < 0], axis=0)
        y = grade(up, how["smooth"] / STEP, [(round(p["s"] / STEP), p["y"]) for p in how.get("pins", [])], hidden)
    else:
        y = blur(up, how["smooth"] / STEP)
    for bump in how.get("bumps", []):
        # A crest or a dip that the grid is too coarse for.
        far = (s - bump["s"] + length / 2) % length - length / 2
        y += bump["height"] * np.exp(-0.5 * (far / bump["reach"]) ** 2)
    if bridge:
        over, under = (round(bridge[k] / STEP) % n for k in ("over", "under"))
        print(f"  the bridge: {y[over] - y[under]:.1f} m over the road below")
    low = y.min()
    y -= low
    rise = (np.roll(y, -1) - np.roll(y, 1)) / (2 * STEP) * 100
    print(f"  {y.max():.1f} m between lowest and highest, {rise.max():.1f} % up, {rise.min():.1f} % down")

    ahead = np.roll(line, -1, 0) - np.roll(line, 1, 0)
    ahead /= np.hypot(*ahead.T)[:, None]
    right = np.stack([ahead[:, 1], -ahead[:, 0]], 1)
    after, before = np.roll(ahead, -1, 0), np.roll(ahead, 1, 0)
    # Positive to the right.
    curve = -(before[:, 0] * after[:, 1] - before[:, 1] * after[:, 0]) / (2 * STEP)
    bend = blur(curve, 2.0)

    sides = {}
    for side, sign, column in (("left", -1, 1), ("right", 1, 0)):
        inside = np.maximum(bend * sign, 0)
        outside = np.maximum(-bend * sign, 0)
        w = blur(np.clip(width[:, column], 5.0, 9.0), 3)
        e = dict(
            width=w,
            camber=-np.clip(bend * sign * how["bank"], -0.05, 0.05) - 0.006,
            verge=np.full(n, -0.02),
            apron=w + 2.0,
            near=np.full(n, SURFACE["asphalt"]),
            far=np.full(n, SURFACE["grass"]),
        )
        # Kerbs: inside where the bend is, outside where it lets go.
        exit_ = np.zeros(n)
        for back in range(0, int(70 / STEP)):
            exit_ = np.maximum(exit_, np.roll(outside, back))
        turn_in = np.maximum.reduce([np.roll(outside, -b) for b in range(0, int(24 / STEP))])
        want = np.maximum(blur(inside, 2) * 1.0, np.maximum(exit_, turn_in * 0.8))
        e["kerb"] = 0.05 * np.clip(blur((want > 1 / 210).astype(float), 1.2) * 1.4 - 0.2, 0, 1)
        # Room: much on the outside of a bend, seen from where one would fly off.
        room = np.full(n, how["room"])
        for back in range(0, int(110 / STEP)):
            room = np.maximum(room, how["room"] + np.clip(np.roll(outside, back) * 2400, 0, how.get("run", 34)))
        e["wall"] = w + room
        sides[side] = e

    for rule in how["rules"]:
        span = ((s - rule["from"]) % length) <= (rule["to"] - rule["from"]) % length
        for side in ("left", "right") if rule["side"] == "both" else (rule["side"],):
            e = sides[side]
            for key, value in rule.items():
                if key in ("near", "far"):
                    e[key][span] = SURFACE[value]
                elif key in ("wall", "apron"):
                    e[key][span] = e["width"][span] + value
                elif key == "to wall":
                    # From the centre line, and the near surface up to there.
                    e["wall"][span], e["apron"][span] = value, value + 2
                elif key in ("camber", "kerb"):
                    e[key][span] = value

    for b in how.get("banked", []):
        # A bend that leans in: `slope` over the whole width, level again within 60 m before and after `half`.
        far = np.abs((s - b["s"] + length / 2) % length - length / 2)
        share = np.clip((b["half"] + 60 - far) / 60, 0, 1)
        share = share * share * (3 - 2 * share)
        turns = np.sign(bend[round(b["s"] / STEP) % n])
        for side, sign in (("left", -1), ("right", 1)):
            e = sides[side]
            e["camber"] += (-sign * turns * b["slope"] - e["camber"]) * share

    # How near a wall comes to the centre of a bend, as a share of its radius. `round`: how softly walls change, in nodes.
    tight = how.get("tight", 0.9)
    between = 6 if "tight" in how else 1.5  # metres between the walls of two parts of the road, halved
    # Where one part of the road crosses another on a bridge, neither gives way to the other.
    crosses = np.zeros((n, n), bool)
    if bridge:
        near = [np.abs((s - bridge[k] + length / 2) % length - length / 2) < 70 for k in ("over", "under")]
        crosses = np.outer(*near) | np.outer(*near[::-1])

    for side, sign in (("left", -1), ("right", 1)):
        e = sides[side]
        # The verge follows the land beside the road.
        lie = []
        for i in range(n):
            p = line[i] + right[i] * sign * (e["width"][i] + 22)
            q = line[i] + right[i] * sign * (e["width"][i] + 4)
            h = [ground.at(lon0 + v[0] / east, lat0 + v[1] / 111_130) for v in (p, q)]
            lie.append((h[0] - h[1]) / 18)
        verge = np.array(lie)
        for rule in how["rules"]:
            if "verge" in rule and rule["side"] in (side, "both"):
                verge[((s - rule["from"]) % length) <= (rule["to"] - rule["from"]) % length] = rule["verge"]
        e["verge"] = np.clip(blur(verge, 5), -0.12, 0.12)
        # Never over another part of the road, nor past the centre of a bend.
        most = np.full(n, 400.0)
        gap = np.abs((s[:, None] - s[None] + length / 2) % length - length / 2)
        for i in range(n):
            others = line[(gap[i] > 90) & ~crosses[i]]
            for out in np.arange(8, 90, 1.0):
                p = line[i] + right[i] * sign * out
                if np.hypot(*(others - p).T).min() < out + between:
                    most[i] = out
                    break
        inner = np.maximum.reduce([bend * sign, curve * sign, np.full(n, 1e-4)])
        most = np.minimum(most, (tight - 0.04) / inner)
        wall = np.minimum(e["wall"], most)
        wall = np.minimum.reduce([np.roll(wall, j) for j in range(-3, 4)])
        wall = np.minimum(blur(wall, how.get("round", 2.5)), tight / inner)
        if "tight" in how:
            # No wall runs across the way of a car: at most 1.2 m sideways every 4 m, and round.
            wall = np.minimum.reduce([np.roll(wall, j) + 1.2 * abs(j) for j in range(-30, 31)])
            wall = np.minimum(blur(wall, 1.5), wall + 0.3)
        e["wall"] = np.maximum(wall, e["width"] + 1.6)
        for key in ("camber", "apron"):
            e[key] = blur(e[key], 3)

    out = bytearray(b"TRK1" + struct.pack("<II", n, 1))
    for i in range(n):
        out += struct.pack("<3f", line[i, 0], y[i], -line[i, 1])
        for side in ("left", "right"):
            e = sides[side]
            keys = ("width", "camber", "kerb", "verge", "apron", "wall", "near", "far")
            out += struct.pack("<8f", *(float(e[k][i]) for k in keys))
    (HERE / "tracks" / f"{name}.bin").write_bytes(out)
    where = dict(lon=lon0, lat=lat0, metresEast=east, metresNorth=111_130, height=low)
    (HERE / "tracks" / f"{name}.place.json").write_text(json.dumps(where) + "\n")
    print(f"  {len(out)} bytes; walls {min(sides['left']['wall'].min(), sides['right']['wall'].min()):.0f} m and more")


if __name__ == "__main__":
    main()

"""How high roads and rails on bridges and viaducts run. The great bridges' decks are measured: ../landmarks.json."""
import math

import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra

from place import LANDMARKS, PLACE

STEP = 30  # metres between points on a deck
STOREY = 6.3  # of a level over what it crosses
SLOPE = 0.05
FAR = 1e6


def deck_at(bridge, points):
    """Height of its deck at each point, nan where it is not on it."""
    deck = np.array(bridge["deck"], float)
    axis = shapely.LineString(deck[:, :2])
    p = shapely.points(points)
    along = shapely.line_locate_point(axis, p)
    at = np.r_[0, np.cumsum(np.hypot(*np.diff(deck[:, :2], axis=0).T))]
    on = (shapely.distance(axis, p) <= bridge["width"] / 2 + 4) & (along > 0.5) & (along < axis.length - 0.5)
    # A curve through the measured places: no kink at a tower.
    from scipy.interpolate import PchipInterpolator

    return np.where(on, PchipInterpolator(at, deck[:, 2])(along), np.nan)


def cut_at_bridges(lines, levels, kinds):
    """Lines apart where a great bridge begins: (lines, index of the old line, the bridge's id or 0). A deck with `kinds` carries only those, one
    with `not` all others: two storeys of one bridge are two entries."""
    out, index, ids = [], [], []
    tree = shapely.STRtree(lines)
    areas = {}
    for b in LANDMARKS:
        if "deck" not in b:
            continue
        axis = shapely.LineString([p[:2] for p in b["deck"]])
        area = axis.buffer(b["width"] / 2 + 3, cap_style="flat")
        (x0, z0), (x1, z1) = axis.coords[0], axis.coords[-1]
        for i in tree.query(area, predicate="intersects"):
            if levels[i] <= 0 or kinds[i] in b.get("not", []) or kinds[i] not in b.get("kinds", [kinds[i]]):
                continue
            part = shapely.intersection(lines[i], area)
            if part.length < 15:
                continue
            ends = shapely.get_coordinates(part)[[0, -1]]
            dx, dz = ends[1] - ends[0]
            if abs(dx * (x1 - x0) + dz * (z1 - z0)) < 0.9 * math.hypot(dx, dz) * axis.length * 0.999:
                continue  # runs below it
            areas.setdefault(int(i), []).append((b["id"], area))
    for i, line in enumerate(lines):
        if i not in areas:
            out.append(line), index.append(i), ids.append(0)
            continue
        (id_, area) = areas[i][0]
        inner = [g for g in shapely.get_parts(shapely.intersection(line, area)) if g.geom_type == "LineString"]
        outer = [g for g in shapely.get_parts(shapely.difference(line, area)) if g.geom_type == "LineString"]
        for g in inner:
            out.append(g), index.append(i), ids.append(id_)
        for g in outer:
            out.append(g), index.append(i), ids.append(0)
    return np.array(out), np.array(index), np.array(ids)


def raise_decks(lines, kinds, levels, bridge, height_at):
    """Per line (points, metres above the sea or 0 on the ground)."""
    up = np.flatnonzero(levels > 0)
    fine = shapely.segmentize(lines[up], STEP)
    points, owner = shapely.get_coordinates(fine, return_index=True)
    key = np.round(points * 4).astype(np.int64)
    _, first, node = np.unique(key, axis=0, return_index=True, return_inverse=True)
    node = node.ravel()
    n = len(first)
    at = points[first]
    same = owner[1:] == owner[:-1]
    a, b = node[:-1][same], node[1:][same]
    long = np.hypot(*(points[1:] - points[:-1])[same].T) + 1e-3
    level = np.zeros(n)
    np.maximum.at(level, node, levels[up][owner])
    ground = np.maximum(height_at(at[:, 0], at[:, 1]), 0)

    # Bridges over the canals of an old town are low: `low` (x, z, radius, metres).
    storey = np.full(n, float(STOREY))
    for x, z, reach_, metres in PLACE.get("low", []):
        storey[np.hypot(at[:, 0] - x, at[:, 1] - z) < reach_] = metres

    fixed = np.full(n, np.nan)
    ids = np.zeros(n, int)
    np.maximum.at(ids, node, bridge[up][owner])
    for l in LANDMARKS:
        if "deck" in l and (ids == l["id"]).any():
            on = np.flatnonzero(ids == l["id"])
            fixed[on] = deck_at(l, at[on])
    great = np.isfinite(fixed)

    # Where a bridge meets the ground: a vertex of a line down there, or an end that nothing goes on from.
    low = np.flatnonzero((levels == 0) & (kinds < 11))
    low_points = shapely.get_coordinates(lines[low])
    ground_keys = np.unique(np.round(low_points * 4).astype(np.int64), axis=0)
    mix = lambda k: k[:, 0] * (1 << 32) + k[:, 1]
    touches = np.isin(mix(key[first]), mix(ground_keys))
    degree = np.bincount(np.r_[a, b], minlength=n)
    touches &= ~great
    graph = coo_matrix((np.r_[long, long], (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr()
    # An end in the middle of nowhere stays up, if its own viaduct has others that come down.
    _, part = connected_components(graph, directed=False)
    has = np.zeros(part.max() + 1, bool)
    np.logical_or.at(has, part[touches | great], True)
    touches |= (degree == 1) & ~has[part] & ~great

    def spread(start, slope):
        """min over the starts of value + slope * way, by one more node that leads to all of them."""
        s = np.flatnonzero(np.isfinite(start))
        if len(s) == 0:
            return np.full(n, FAR)
        low_ = start[s].min() - 1
        g = coo_matrix(
            (np.r_[graph.tocoo().data * slope, start[s] - low_], (np.r_[graph.tocoo().row, np.full(len(s), n)], np.r_[graph.tocoo().col, s])),
            (n + 1, n + 1),
        ).tocsr()
        return np.where(np.isfinite(d := dijkstra(g, indices=n)[:n]), d + low_, FAR)

    where = lambda mask, v: np.where(mask, v, np.nan)
    way = spread(where(touches, 0.0), 1)
    reach = np.zeros(part.max() + 1)
    np.maximum.at(reach, part, np.minimum(way, 1e4))
    end = np.clip(storey - SLOPE * reach[part], 0, None)
    base = np.maximum(ground, -spread(where(touches, -ground), 0.02))
    want = np.minimum(base + storey * level, spread(where(touches, ground + end), SLOPE))
    if great.any():
        most = spread(where(great, fixed), SLOPE)
        least = -spread(where(great, -fixed), SLOPE)
        to = spread(where(great, 0.0), 1)
        # A ramp too short for its climb is as steep as it must be.
        tight = (least > most) | (touches & (least > want))
        eased = np.clip(want, np.minimum(least, most), most)
        share = np.clip(to / (to + way), 0, 1)
        near = spread(where(great, fixed), 0.0001)
        steep = near + (ground - near) * share
        short = (way + to) * SLOPE < near - ground
        want = np.where(great, fixed, np.where(tight | (short & (to < FAR / 2) & (way < FAR / 2)), steep, eased))
    height = np.maximum(want, ground + 0.05)

    out = [None] * len(lines)
    starts = np.searchsorted(owner, np.arange(len(up) + 1))
    for k, i in enumerate(up):
        s = slice(starts[k], starts[k + 1])
        out[i] = thin(points[s], height[node[s]])

    # The street before a short bridge climbs too.
    lift = {tuple(k): h - g for k, h, g, t in zip(key[first], height, ground, touches) if t and h - g > 0.4}
    seed = np.isin(mix(np.round(low_points * 4).astype(np.int64)), mix(np.array(list(lift)))) if lift else np.zeros(len(low_points), bool)
    if seed.any():
        _, own = shapely.get_coordinates(lines[low], return_index=True)
        about = shapely.STRtree(lines[low]).query(shapely.points(low_points[seed]), predicate="dwithin", distance=130)[1]
        near = low[np.unique(about)]
        near = near[kinds[near] != 9]
        fine = shapely.segmentize(lines[near], 20)
        q, o = shapely.get_coordinates(fine, return_index=True)
        k = np.round(q * 4).astype(np.int64)
        _, f, nd = np.unique(k, axis=0, return_index=True, return_inverse=True)
        nd = nd.ravel()
        s = o[1:] == o[:-1]
        d = np.hypot(*(q[1:] - q[:-1])[s].T) + 1e-3
        g = coo_matrix((np.r_[d, d], (np.r_[nd[:-1][s], nd[1:][s]], np.r_[nd[1:][s], nd[:-1][s]])), (len(f) + 1, len(f) + 1)).tolil()
        for v, kk in enumerate(k[f]):
            h = lift.get(tuple(kk))
            if h:
                g[len(f), v] = (STOREY - h) / SLOPE + 1
        way = dijkstra(g.tocsr(), indices=len(f), limit=STOREY / SLOPE + 1)[: len(f)]
        rise = np.where(np.isfinite(way), np.clip(STOREY - (way - 1) * SLOPE, 0, None), 0)
        level_ = np.maximum(height_at(q[f][:, 0], q[f][:, 1]), 0)
        starts = np.searchsorted(o, np.arange(len(near) + 1))
        for j, i in enumerate(near):
            v = nd[starts[j] : starts[j + 1]]
            if rise[v].max() > 0.3:
                out[i] = thin(q[starts[j] : starts[j + 1]], np.where(rise[v] > 0.05, level_[v] + rise[v], 0))
    for i in range(len(lines)):
        if out[i] is None:
            p = shapely.get_coordinates(shapely.simplify(lines[i], 0.4))
            out[i] = (p, np.zeros(len(p)))
    return out


def thin(points, height):
    """Leaves out points that lie on the way between their neighbours, to 0.4 m."""
    line = shapely.linestrings(np.column_stack((points, height)))
    flat = shapely.get_coordinates(shapely.simplify(shapely.linestrings(points), 0.4))
    keep = {tuple(p) for p in flat}
    tall = shapely.get_coordinates(shapely.simplify(shapely.linestrings(np.column_stack((shapely.line_locate_point(shapely.linestrings(points), shapely.points(points)), height * 3))), 0.5))
    way = shapely.line_locate_point(shapely.linestrings(points), shapely.points(points))
    ways = set(np.round(tall[:, 0], 6))
    use = np.array([tuple(p) in keep or round(w, 6) in ways for p, w in zip(points, way)])
    use[[0, -1]] = True
    return points[use], height[use]

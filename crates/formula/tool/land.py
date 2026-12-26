"""Makes the land around a circuit, for the page: apps/formula/public/<name>/land.bin.

    /tmp/fv/bin/python crates/formula/tool/land.py spielberg

Run it after build.py, with the same Python. The file: "LND1", u32 samples a side, f32 metres between them, then
side * side heights as u16 (decimetres above -200 m), rows along x from the north-west corner, delta coded along x.
Under the road (up to its walls) the land lies half a metre lower, beside it it meets the edge of the road.
"""

import json
import pathlib
import struct
import sys

import numpy as np

from build import HERE, Heights, blur

SIDE, SPACING = 1025, 4.0
LOWER = 0.5
MEETS = 45.0  # metres over which the land comes to the height of the road's edge


def ribbon(name):
    data = (HERE / "tracks" / f"{name}.bin").read_bytes()
    n = struct.unpack_from("<I", data, 4)[0]
    return np.frombuffer(data, "<f4", n * 19, 12).reshape(n, 19).astype(float)


def rise(edge, out):
    """`Edge::rise` in crates/racing/src/ribbon.rs without the kerb. Columns of `edge` as in the file."""
    width, camber, verge = edge[..., 0], edge[..., 1], edge[..., 3]
    beyond = out - width
    t = np.clip(beyond / 6, 0, 1)
    mean = camber + (verge - camber) * 0.5 * t * t * (3 - 2 * t)
    far = 0.5 * (camber + verge) * 6 + verge * (beyond - 6)
    return np.where(beyond <= 0, camber * out, camber * width + np.where(beyond > 6, far, mean * beyond))


def main():
    name = sys.argv[1]
    where = json.loads((HERE / "tracks" / f"{name}.place.json").read_text())
    nodes = ribbon(name)
    ground = Heights()
    axis = (np.arange(SIDE) - (SIDE - 1) / 2) * SPACING
    coarse = axis[::4]
    lon = where["lon"] + coarse / where["metresEast"]
    lat = where["lat"] - coarse / where["metresNorth"]
    raw = np.array([[ground.at(a, b) for a in lon] for b in lat]) - where["height"]
    # The source has a value every 10 to 30 m, so 16 m lose nothing; in between it is round.
    land = np.array([np.interp(axis, coarse, row) for row in raw])
    land = np.array([np.interp(axis, coarse, column) for column in land.T]).T
    for _ in range(3):
        land[1:-1] = (land[:-2] + 2 * land[1:-1] + land[2:]) / 4
        land[:, 1:-1] = (land[:, :-2] + 2 * land[:, 1:-1] + land[:, 2:]) / 4

    p = nodes[:, [0, 2]]
    ahead = np.roll(p, -1, 0) - p
    run = np.hypot(*ahead.T)
    ahead /= run[:, None]
    goal, near = np.zeros_like(land), np.full(land.shape, 1e9)
    for row, z in enumerate(axis):
        close = np.flatnonzero(np.abs(p[:, 1] - z) < 140)
        if not len(close):
            continue
        dx, dz = axis[:, None] - p[close, 0][None], z - p[close, 1][None]
        t = np.clip(dx * ahead[close, 0] + dz * ahead[close, 1], 0, run[close])
        ox, oz = dx - t * ahead[close, 0], dz - t * ahead[close, 1]
        far = np.hypot(ox, oz)
        k = far.argmin(1)
        pick = np.arange(SIDE)
        node, t, d = close[k], t[pick, k] / run[close[k]], far[pick, k]
        right = -ahead[node, 1] * ox[pick, k] + ahead[node, 0] * oz[pick, k] > 0
        after = (node + 1) % len(p)
        side = np.where(right[:, None], nodes[node, 11:19], nodes[node, 3:11])
        then = np.where(right[:, None], nodes[after, 11:19], nodes[after, 3:11])
        edge = side + (then - side) * t[:, None]
        wall = edge[:, 5] + 1.5
        y = nodes[node, 1] + (nodes[after, 1] - nodes[node, 1]) * t
        goal[row] = y + rise(edge, np.minimum(d, wall))
        near[row] = d - wall
    t = np.clip(1 - near / MEETS, 0, 1)
    share = t * t * (3 - 2 * t)
    land = land + (goal - land) * share - LOWER * np.clip(-near / 3, 0, 1)

    steps = np.round((land + 200) * 10).astype(np.int64)
    assert steps.min() >= 0 and steps.max() < 65536
    delta = np.diff(steps, axis=1, prepend=0).astype("<i8").astype("<u2", casting="unsafe")
    out = pathlib.Path(__file__).resolve().parents[3] / "apps/formula/public" / name
    out.mkdir(parents=True, exist_ok=True)
    (out / "land.bin").write_bytes(b"LND1" + struct.pack("<If", SIDE, SPACING) + delta.tobytes())
    print(f"{name}: {land.min():.0f} to {land.max():.0f} m")


if __name__ == "__main__":
    main()

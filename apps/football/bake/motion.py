#!/usr/bin/env python3
"""Turns recordings of people who walk, run and kick into the tables of src/squad/moves/recorded.ts. See README.md.

    python3 motion.py <folder with cmu-mocap/data/*/*.bvh> > ../src/squad/moves/recorded.ts
"""
import glob
import sys

import numpy as np

UNIT = 0.0254 / 0.45  # metres
LEG = 0.78  # of a body of 1.7 m: thigh and shin
ANKLE = 0.105
UPPER, LOWER = 0.28, 0.245  # arm
CYCLE = 24
SWING = 13
MIRROR = np.diag([-1.0, 1, 1])
SIDES = ("Left", "Right")

GAITS = {
    "walk": ["07_01", "07_02", "35_01", "35_02", "35_05", "35_08", "35_11", "35_16", "16_47", "16_58"],
    "jog": ["16_35", "16_36", "16_37", "16_39"],
    "run_a": [f"09_{i:02d}" for i in range(1, 12)],
    "run_b": [f"35_{i}" for i in range(17, 27)],
    "run_c": ["16_45", "16_46", "16_48", "16_49", "16_50"],
    "fast": ["78_06", "78_07", "78_08", "78_12", "78_09", "78_10"],
}
KICKS = ["10_01", "10_02", "10_03", "10_05", "10_06", "11_01"]
FROM, TO, STEP = -0.35, 0.5, 0.05


def load(path):
    lines = open(path).read().split("\n")
    names, parent, offset, channels, stack = [], [], [], [], []
    i = 0
    while not lines[i].startswith("MOTION"):
        t = lines[i].split()
        i += 1
        if not t:
            continue
        if t[0] in ("ROOT", "JOINT", "End"):
            names.append(t[1] if t[0] != "End" else names[-1] + "_end")
            parent.append(stack[-1] if stack else -1)
            offset.append(None)
            channels.append(0)
        elif t[0] == "{":
            stack.append(len(names) - 1)
        elif t[0] == "}":
            stack.pop()
        elif t[0] == "OFFSET":
            offset[stack[-1]] = [float(x) for x in t[1:4]]
        elif t[0] == "CHANNELS":
            channels[stack[-1]] = int(t[1])
    n, dt = int(lines[i + 1].split()[1]), float(lines[i + 2].split()[2])
    data = np.array([[float(x) for x in l.split()] for l in lines[i + 3 : i + 3 + n]])
    return names, parent, np.array(offset) * UNIT, channels, data, dt


def turn(a, axis):
    c, s = np.cos(a), np.sin(a)
    r = np.zeros((len(a), 3, 3))
    p, q = [(1, 2), (2, 0), (0, 1)][axis]
    r[:, axis, axis] = 1
    r[:, p, p] = r[:, q, q] = c
    r[:, p, q] = -s
    r[:, q, p] = s
    return r


class Clip:
    """Joints in our axes (ahead is -z, right is +x), turned against the first frame, which is a T-pose; sized to our legs."""

    def __init__(self, folder, name):
        path = glob.glob(f"{folder}/**/{name}.bvh", recursive=True)[0]
        names, parent, offset, channels, data, self.dt = load(path)
        rot, pos, c = {}, {}, 0
        for j, joint in enumerate(names):
            at = np.tile(offset[j], (len(data), 1))
            if channels[j] == 6:
                at = at + data[:, c : c + 3] * UNIT
                c += 3
            r = np.tile(np.eye(3), (len(data), 1, 1))
            if channels[j]:
                a = np.radians(data[:, c : c + 3])
                c += 3
                r = turn(a[:, 0], 2) @ turn(a[:, 1], 1) @ turn(a[:, 2], 0)
            if parent[j] < 0:
                rot[joint], pos[joint] = r, at
            else:
                up = names[parent[j]]
                rot[joint] = rot[up] @ r
                pos[joint] = pos[up] + np.einsum("nij,nj->ni", rot[up], at)
        flip = np.diag([-1.0, 1, -1])
        rot = {k: flip @ v @ flip for k, v in rot.items()}
        pos = {k: v @ flip for k, v in pos.items()}
        far = lambda a, b: np.linalg.norm(pos[a][0] - pos[b][0])
        k = LEG / (far("LeftUpLeg", "LeftLeg") + far("LeftLeg", "LeftFoot"))
        self.rot = {j: rot[j][1:] @ rot[j][0].T for j in rot}
        self.pos = {j: pos[j][1:] * k for j in pos}
        self.n = len(data) - 1
        self.hips = (self.pos["LeftUpLeg"] + self.pos["RightUpLeg"]) / 2


def angles(r):
    """Pitch, yaw, roll as `euler` of packages/people has them."""
    pitch = np.arcsin(np.clip(-r[..., 1, 2], -1, 1))
    return np.unwrap(
        [pitch, np.arctan2(r[..., 0, 2], r[..., 2, 2]), np.arctan2(r[..., 1, 0], r[..., 1, 1])], axis=1
    )


def about_y(a):
    c, s, r = np.cos(a), np.sin(a), np.zeros(np.shape(a) + (3, 3))
    r[..., 0, 0] = r[..., 2, 2] = c
    r[..., 1, 1] = 1
    r[..., 0, 2] = s
    r[..., 2, 0] = -s
    return r


def flat(v):
    return v / (np.linalg.norm(v, axis=1)[:, None] + 1e-6)


def channels(clip, facing, origin, mirrored):
    """hips xyz, tilt, spine (3 each), then of the first side: wrist from the shoulder and elbow's way, both against the chest, ankle xyz, foot's pitch."""
    sides = SIDES[::-1] if mirrored else SIDES
    turned = (lambda m: MIRROR @ m @ MIRROR) if mirrored else (lambda m: m)
    moved = (lambda v: v * [-1, 1, 1]) if mirrored else (lambda v: v)
    back = np.swapaxes(facing, -1, -2)
    local = lambda v: moved(np.einsum("nij,nj->ni", back, v))
    hips, chest = turned(back @ clip.rot["Hips"]), turned(back @ clip.rot["Spine1"])
    out = [*local(clip.hips - origin).T, *angles(hips), *angles(np.swapaxes(hips, -1, -2) @ chest)]
    for s in sides:
        arm = lambda a, b: flat(
            np.einsum("nij,nj->ni", np.swapaxes(chest, -1, -2), local(clip.pos[s + b] - clip.pos[s + a]))
        )
        upper = arm("Arm", "ForeArm") * UPPER
        wrist = upper + arm("ForeArm", "Hand") * LOWER
        way = flat(wrist)
        elbow = flat(upper - way * np.sum(way * upper, axis=1)[:, None])
        ankle, toe = (local(clip.pos[s + j] - origin) for j in ("Foot", "ToeBase"))
        out += [*wrist.T, *elbow.T, *ankle.T, np.arcsin(flat(toe - ankle)[:, 1]) + 0.33]
    return np.array(out)


def steps(clip, speed):
    """Frames in which each foot comes down and leaves."""
    out = []
    for side, s in enumerate(SIDES):
        low, slow = [], []
        for j in ("ToeBase", "Foot"):
            p = clip.pos[s + j]
            low.append(p[:, 1] - np.percentile(p[:, 1], 3))
            slow.append(np.linalg.norm(np.gradient(p, clip.dt, axis=0)[:, [0, 2]], axis=1))
        down = (np.minimum(*low) < 0.035) & (np.minimum(*slow) < 0.35 * np.median(speed) + 0.1)
        i = 0
        while i < clip.n:
            if not down[i]:
                i += 1
                continue
            j = i
            while j + 1 < clip.n and down[j + 1 : j + 4].any():
                j += 1
            if (j - i) * clip.dt > 0.05:
                out.append((i, j, side))
            i = j + 1
    return sorted(out)


def gait(folder, names):
    cycle, speeds = [[] for _ in range(CYCLE)], []
    for name in names:
        clip = Clip(folder, name)
        t = np.arange(clip.n) * clip.dt
        path = [np.polyfit(t, clip.hips[:, a], 2) for a in (0, 2)]
        v = np.stack([np.polyval(np.polyder(p), t) for p in path], -1)
        speed = np.linalg.norm(v, axis=1)
        facing = about_y(np.arctan2(-v[:, 0], -v[:, 1]))
        found = steps(clip, speed)
        stood = [np.median(clip.pos[SIDES[s] + "Foot"][a : b + 1, 1]) for a, b, s in found]
        origin = np.stack([np.polyval(path[0], t), np.full(clip.n, np.median(stood) - ANKLE), np.polyval(path[1], t)], -1)
        downs = []
        for a, b, s in found:
            if a > 0 and not (downs and downs[-1][1] == s):
                downs.append((a, s))
        if len(downs) < 2:
            continue
        speeds.append(speed.mean())
        half = np.median(np.diff([d[0] for d in downs]))
        frames = [d[0] for d in downs]
        phases = [0.5 * downs[0][1] + 0.5 * i for i in range(len(downs))]
        frames = [frames[0] - 0.7 * half, *frames, frames[-1] + 0.7 * half]
        phases = [phases[0] - 0.35, *phases, phases[-1] + 0.35]
        at = np.interp(np.arange(clip.n), frames, phases, left=np.nan, right=np.nan)
        for mirrored in (False, True):
            data = channels(clip, facing, origin, mirrored)[:19]
            ok = ~np.isnan(at)
            p, d = at[ok] + 0.5 * mirrored, data[:, ok]
            for m in range(int(np.ceil(p[0] * CYCLE)), int(p[-1] * CYCLE) + 1):
                cycle[m % CYCLE].append([np.interp(m / CYCLE, p, x) for x in d])
    table = np.array([np.median(c, axis=0) for c in cycle]).T
    # Hips and trunk are the same half a turn later, seen in a mirror; and nothing trembles.
    keep = np.fft.rfft(table, axis=1)
    keep[:15, 6:] = 0
    keep[15:, 9:] = 0
    return np.fft.irfft(keep, CYCLE, axis=1), np.mean(speeds)


def stands_at(v):
    """Share of a stride that a foot stands; the same as `standsAt` of gait.ts."""
    if v < 2.2:
        return 0.64 + (0.5 - 0.64) * v / 2.2
    return 0.37 + (0.2 - 0.37) * min((v - 2) / 7, 1)


def smooth(table, at):
    """Reads a cycle between its samples."""
    c = np.fft.rfft(table) / CYCLE
    w = np.exp(2j * np.pi * np.outer(at, np.arange(len(c))))
    return np.real(w @ (c * np.r_[1, np.full(len(c) - 2, 2), 1]))


def swing(table, stands):
    """A foot in the air, 0..1 from leaving to landing: share of the way made, height over the straight line, pitch."""
    at = np.linspace(stands, 1, SWING)
    y, z, pitch = (smooth(table[c], at) for c in (16, 17, 18))
    t = np.linspace(0, 1, SWING)
    high = y - (y[0] + (y[-1] - y[0]) * t)
    return (z - z[0]) / (z[-1] - z[0]), high, pitch


def kick(folder, name):
    clip = Clip(folder, name)
    v = np.gradient(clip.pos["RightToeBase"], clip.dt, axis=0)
    i = np.linalg.norm(v, axis=1).argmax()
    d = v[max(0, i - 4) : i + 3].mean(0)
    facing = np.tile(about_y(np.array(np.arctan2(-d[0], -d[2]))), (clip.n, 1, 1))
    ball = clip.pos["RightFoot"][i].copy()
    ball[1] = np.percentile(clip.pos["LeftFoot"][:, 1], 10) - ANKLE
    c = channels(clip, facing, np.tile(ball, (clip.n, 1)), False)
    # The swinging foot against the hips.
    c[25:28:2] -= c[0:3:2]
    t = (np.arange(clip.n) - i) * clip.dt
    return [np.interp(np.arange(FROM, TO + 1e-6, STEP), t, x) for x in c]


def main():
    folder = sys.argv[1]
    g = {name: gait(folder, clips) for name, clips in GAITS.items()}
    runs = [g[n][0] for n in ("run_a", "run_b", "run_c")]
    run = np.mean(runs, axis=0)
    fast = (g["fast"][0] + g["run_c"][0]) / 2
    # Subject 78 bounces a ball: arms only from the others.
    fast[9:15] = run[9:15] + 0.15 * (run[9:15] - run[9:15].mean(1)[:, None])
    rows = [
        g["walk"],
        g["jog"],
        (run, np.mean([g[n][1] for n in ("run_a", "run_b", "run_c")])),
        (fast, g["fast"][1]),
    ]
    whole = lambda a: "[" + ", ".join(str(int(round(x * 1000))) for x in np.ravel(a)) + "]"
    print("/** Made by bake/motion.py from recordings of people (mocap.cs.cmu.edu); do not edit. Everything in thousandths. */")
    print(f"export const CYCLE = {CYCLE};\nexport const SWING = {SWING};")
    print(f"/** Metres per second of the rows. */\nexport const SPEEDS = [{', '.join(f'{r[1]:.2f}' for r in rows)}] as const;")
    print("/** Per row 15 channels of a whole stride, from the landing of the left foot: hips xyz, tilt, spine; left wrist from the shoulder, way of the elbow. */")
    print("export const STRIDES: readonly (readonly number[])[] = [")
    for r in rows:
        print(whole(r[0][:15]) + ",")
    print("];\n/** How three runners differ from their mean, the same channels. */\nexport const MANNERS: readonly (readonly number[])[] = [")
    for r in runs:
        print(whole((r - run)[:15]) + ",")
    print("];\n/** Per row a foot in the air: share of the way, height, pitch. */\nexport const SWINGS: readonly (readonly number[])[] = [")
    for r in rows:
        print(whole(swing(r[0], stands_at(r[1]))) + ",")
    print("];")
    k = np.median([kick(folder, n) for n in KICKS], axis=0)
    order = [*range(0, 9), *range(19, 25), *range(9, 15), 25, 26, 27]
    print("/** Seconds before and after the ball is met, and between two samples. */")
    print(f"export const KICK = {{ from: {FROM}, to: {TO}, step: {STEP} }} as const;")
    print("/** A shot with the right foot, 24 channels: hips xyz from where the ankle meets the ball, tilt, spine; wrist and elbow of the right, then the left arm; the right ankle, x and z from the hips. */")
    print("export const SHOT: readonly number[] = " + whole(np.array(k)[order]) + ";")


main()

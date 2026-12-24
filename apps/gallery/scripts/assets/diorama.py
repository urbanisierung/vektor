"""Bierstadt's valley as a place: cuts the painting into layers, fills what they hide, and folds them into space.
From the bench in front of the frame it looks exactly like the painting.

  python3 diorama.py <bierstadt.tif> <out dir> [preview.png]
"""
import gzip, struct, sys
import cv2
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
W = 1920  # working width of the painting itself
# Metres: the frame, the eye that everything is folded for, and its distance to the frame.
FW, EYE, DIST = 7.0, 1.65, 5.0
SHORE = 592 / 768  # where the lake ends, from the top
src = Image.open(sys.argv[1]).convert("RGB")
# The photograph shows a little of the dark edge.
src = src.crop((round(src.width * 0.004), round(src.height * 0.008), round(src.width * 0.996), round(src.height * 0.995)))
H = round(W * src.height / src.width)
FH = FW * H / W
rgb = np.asarray(src.resize((W, H), Image.LANCZOS))
out = sys.argv[2]
k = W / 1280


def poly(points):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(points) * k).astype(np.int32)], 1)
    return m


def grab(inner, outer, rounds=4):
    """`inner` is surely the thing, outside of `outer` surely not."""
    half = cv2.resize(rgb, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    small = lambda m: cv2.resize(m, (W // 2, H // 2), interpolation=cv2.INTER_NEAREST)
    i, o = small(inner), small(outer)
    m = np.where(i > 0, cv2.GC_FGD, np.where(o > 0, cv2.GC_PR_FGD, cv2.GC_BGD)).astype(np.uint8)
    cv2.grabCut(half[:, :, ::-1].copy(), m, None, np.zeros((1, 65)), np.zeros((1, 65)), rounds, cv2.GC_INIT_WITH_MASK)
    r = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    return (cv2.resize(r, (W, H), interpolation=cv2.INTER_LINEAR) > 0.5).astype(np.uint8)


def biggest(m, least=250):
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, np.uint8)
    keep[1:] = stats[1:, cv2.CC_STAT_AREA] > least * k * k
    return keep[lab]


lum = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
# --- masks -----------------------------------------------------------------------------------------------
line = [(0, 592), (760, 592), (870, 603), (1000, 600), (1150, 585), (1220, 560), (1280, 535)]
ground = poly([*line, (1280, 769), (0, 769)])
cliff = grab(
    poly([(0, 125), (60, 130), (130, 165), (215, 205), (315, 200), (335, 330), (380, 470), (425, 570), (440, 588), (0, 588)]),
    poly([(0, 90), (70, 100), (150, 135), (215, 168), (330, 170), (350, 285), (400, 400), (440, 490), (480, 592), (0, 592)]),
)
cliff |= poly([(0, 125), (60, 130), (130, 165), (215, 205), (315, 200), (335, 330), (380, 470), (425, 570), (462, 592), (0, 592)])
hills = poly([(230, 350), (300, 330), (360, 305), (420, 288), (510, 290), (545, 330), (570, 385), (600, 400), (625, 445), (690, 455), (700, 385), (745, 330),
              (800, 345), (830, 380), (880, 370), (905, 400), (905, 604), (230, 594)])
dark = (cv2.GaussianBlur(lum, (0, 0), 1.2) < 0.36).astype(np.uint8)
trees = grab(
    poly([(925, 345), (985, 330), (1040, 380), (1030, 430), (975, 440), (990, 600), (965, 600), (950, 440), (870, 440), (860, 410)])
    | poly([(1085, 235), (1140, 235), (1130, 330), (1105, 440), (1140, 625), (1118, 625), (1090, 440), (1090, 300)]) & dark,
    (poly([(835, 300), (930, 290), (1060, 330), (1062, 415), (1035, 440), (1010, 470), (1010, 618), (900, 618), (905, 500), (835, 470)])
     | poly([(1060, 215), (1165, 215), (1165, 340), (1130, 420), (1165, 632), (1100, 632), (1085, 470), (1085, 330), (1060, 330)]))
    & (dark | poly([(910, 500), (1010, 500), (1010, 632), (910, 632)]) | poly([(1100, 500), (1165, 500), (1165, 632), (1100, 632)])),
)
trees = biggest(trees, 60)
forest = poly([(745, 604), (742, 545), (770, 500), (778, 440), (800, 430), (825, 455), (838, 500), (850, 400), (900, 370), (960, 380), (1000, 330),
               (1003, 270), (1018, 268), (1035, 245), (1052, 290), (1075, 300), (1140, 300), (1155, 285), (1180, 320), (1186, 240), (1200, 238), (1222, 203),
               (1240, 240), (1262, 228), (1280, 250), (1280, 560), (1150, 592), (1000, 604)])
forest = biggest(grab(poly([(760, 600), (770, 545), (850, 520), (1000, 420), (1190, 340), (1215, 250), (1280, 290), (1280, 540), (1150, 585)]),
                      forest, 3), 400)
deer = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1, inner in [
    (612, 646, 658, 683, (640, 664)), (672, 652, 700, 678, (686, 664)), (698, 640, 768, 690, (740, 664)),
    (758, 644, 802, 675, (784, 658)), (800, 640, 840, 668, (822, 654)),
]:
    box = poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    region = lum[(box > 0)]
    m = ((lum < min(0.2, np.quantile(region, 0.32))) & (box > 0)).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        deer |= (lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)


def fill(img, hole, own, source, good=None):
    """
    What was behind: broad colours grown in from the edges, only from where the picture shows `own`, and the strokes
    of `source`, the picture moved or turned so that something of the same kind lies over the hole; only where it is `good`.
    """
    s = 8
    size = (W // s, H // s)
    wider = cv2.dilate(hole, np.ones((9, 9), np.uint8))
    unknown = wider | (cv2.erode(own, np.ones((13, 13), np.uint8)) == 0).astype(np.uint8)
    known = cv2.resize(1 - unknown.astype(np.float32), size, interpolation=cv2.INTER_AREA)[..., None]
    small = cv2.resize(img.astype(np.float32) * (1 - unknown[..., None]), size, interpolation=cv2.INTER_AREA)
    # Pushes colours outwards, wider and wider, and takes the nearest that there are.
    f, w = small.copy(), known.copy()
    for r in (2, 4, 8, 16, 32, 64):
        a, b = cv2.GaussianBlur(small, (0, 0), r), cv2.GaussianBlur(known, (0, 0), r)[..., None]
        need = np.clip(1 - w * 4, 0, 1)
        f += need * a * 4
        w += need * b * 4
    f = cv2.GaussianBlur(f / np.maximum(w, 1e-4), (0, 0), 1.5)
    f = cv2.resize(f, (W, H), interpolation=cv2.INTER_CUBIC)
    detail = source.astype(np.float32) - cv2.GaussianBlur(source.astype(np.float32), (0, 0), 22 * k)
    if good is not None:
        detail *= cv2.GaussianBlur(cv2.erode(good, np.ones((15, 15), np.uint8)).astype(np.float32), (0, 0), 5 * k)[..., None]
    a = cv2.GaussianBlur(wider.astype(np.float32), (0, 0), 3 * k)[..., None]
    a = np.maximum(a, hole[..., None])
    return np.clip(img * (1 - a) + (f + 0.8 * detail) * a, 0, 255).astype(np.uint8)


def turned(img, u):
    """Mirrored about the upright line at `u` of 1280."""
    x = np.abs(2 * u * k - np.arange(W)).astype(int)
    return img[:, np.where(x >= W, 2 * W - 2 - x, x)]


def over(img, line_v):
    """Mirrored about a level line."""
    y = np.abs(2 * line_v * H - np.arange(H)).astype(int)
    return img[np.where(y >= H, 2 * H - 2 - y, y)]


def rooted(img):
    """Below the shore the picture goes on as its own mirror image: that is where a layer stands in the water."""
    level = np.interp(np.arange(W), [p[0] * k for p in line], [p[1] / 768 * H for p in line]) - 3
    y = np.arange(H)[:, None] - level[None]
    row = np.clip(level[None] - np.abs(y), 0, H - 1).astype(int)
    turned_down = img[row, np.arange(W)[None]]
    a = np.clip(y / 4, 0, 1)[..., None]
    return (img * (1 - a) + turned_down * a * 0.86).astype(np.uint8)


def down(m, by=66):
    """Reaches below the shore: what stands out from its layer still stands in the water."""
    return cv2.dilate(m, np.ones((round(by * k), 1), np.uint8), anchor=(0, round(by * k) - 1))


wide = np.ones((round(26 * k), round(26 * k)), np.uint8)
# Twigs and leaves that the masks missed must not stay behind on the sky.
leaves = cv2.dilate(trees, wide)
woods = cv2.dilate(forest, wide)
# Nor the tops of the pines behind them.
tops = cv2.dilate(dark & poly([(735, 180), (1280, 140), (1280, 420), (800, 420)]), np.ones((round(13 * k), round(13 * k)), np.uint8))
front = leaves | woods | tops | cliff | hills | ground
clouds = 1 - (front | cv2.dilate(hills | cliff, wide))
# The lake goes on under what stands at its shore.
lake = ground | poly([(0, 590), (1280, 590), (1280, 769), (0, 769)])
layers = {
    "sky": (fill(rgb, front, clouds, over(rgb, 0.3), over(clouds, 0.3)), np.ones((H, W), np.uint8)),
    "hills": (rooted(fill(rgb, leaves | woods | (cliff & hills), hills & (1 - leaves) & (1 - woods), turned(rgb, 735))),
              down(cv2.dilate(hills, np.ones((3, 3), np.uint8)))),
    "cliff": (rooted(rgb), down(cliff)),
    "forest": (rooted(fill(rgb, leaves, forest & (1 - leaves), turned(rgb, 1075))), down(forest)),
    # Filled further up than it is cut, or the dark feet of the trees would line its edge.
    "ground": (fill(rgb, deer | (trees & ground) | (poly([(0, 540), (1280, 480), (1280, 769), (0, 769)]) & (1 - cv2.erode(ground, np.ones((7, 7), np.uint8)))), ground & (1 - deer),
                    np.roll(rgb, W // 4, 1), np.roll(ground & (1 - deer), W // 4, 1)), lake),
    "trees": (rgb, trees),
    "deer": (rgb, deer),
}
# --- space -----------------------------------------------------------------------------------------------
PX, PT = round(W * 0.35), round(H * 0.42)


def pad(a):
    p = ((PT, 0), (PX, PX)) + ((0, 0),) * (a.ndim - 2)
    return np.pad(a, p, mode="reflect")


shore = np.interp(np.arange(W), [p[0] * k for p in line], [p[1] / 768 for p in line])
shore = pad(np.broadcast_to(shore, (H, W)))[-1]


def depth(name, u, v, light, hidden):
    """Metres behind the frame. u, v: 0..1 in the painting, beyond it in the margins. hidden: 1 where others cover it."""
    side = np.clip(np.maximum(-u, u - 1), 0, 0.35) / 0.35
    if name == "sky":
        return 13.0 - 3.2 * side**1.5 - 1.6 * np.clip(-v, 0, 1)
    if name == "ground":
        t = (1 - v) / np.maximum(1e-3, 1 - np.interp(u, np.linspace(-0.35, 1.35, shore.size), shore))
        low = (1 - (1 - t * (1 - SHORE))) * FH
        flat = DIST * EYE / np.maximum(0.05, EYE - low) - DIST
        # Never below the floor, where the shore dips.
        py = (1 - v) * FH
        least = DIST * EYE / np.maximum(0.05, EYE - py) - DIST
        return np.clip(np.minimum(flat, least), 0, 7.02)
    if name == "hills":
        return 7.05 + 2.4 * np.clip((SHORE - v) / 0.4, 0, 1) - 0.9 * light * (1 - hidden) + 1.6 * hidden
    if name == "cliff":
        return 7.02 + 1.2 * np.clip((SHORE - v) / 0.6, 0, 1) - 1.3 * light - 4.2 * side + 0.9 * np.clip(u, 0, 0.35)
    if name == "forest":
        return 7.0 - 0.5 * light - 4.2 * side - 1.2 * np.clip((u - 0.8) / 0.2, 0, 1)
    if name == "trees":
        return np.where(u > 0.832, 4.35, 5.45) - 0.35 * light
    return np.interp(u, [0.49, 0.53, 0.545, 0.6, 0.62], [3.05, 3.1, 2.75, 2.9, 3.25]) - 0.03 * light


def place(u, v, d):
    x, y = (u - 0.5) * FW, (1 - v) * FH
    s = (DIST + d) / DIST
    return x * s, EYE + (y - EYE) * s, -d


covers = pad(cv2.GaussianBlur((cliff | forest | trees).astype(np.float32), (0, 0), 8 * k))
CELL = {"sky": 48, "hills": 10, "cliff": 10, "forest": 6, "ground": 20, "trees": 4, "deer": 2}
meta, blob = [], bytearray()
sheets = {}
for name, (img, mask) in layers.items():
    img, mask = pad(img), pad(mask)
    h, w = mask.shape
    soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.0) if name not in ("sky", "ground") else mask.astype(np.float32)
    ys, xs = np.nonzero(mask)
    margin = 6
    x0, x1 = max(0, xs.min() - margin), min(w - 1, xs.max() + margin)
    y0, y1 = max(0, ys.min() - margin), min(h - 1, ys.max() + margin)
    if name in ("trees", "deer", "forest", "cliff", "hills"):
        # Bleed the colours outwards so that no sky shines along the edges.
        m = (cv2.erode(mask, np.ones((3, 3), np.uint8)) == 0).astype(np.uint8)
        crop = np.s_[y0:y1 + 1, x0:x1 + 1]
        near = cv2.dilate(mask, np.ones((11, 11), np.uint8))[crop] & m[crop]
        img = img.copy()
        img[crop] = cv2.inpaint(img[crop], near, 3, cv2.INPAINT_TELEA)
    # Into the dark beyond the painting.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    beyond = np.maximum(np.maximum(PX - xx, xx - (PX + W)) / PX, (PT - yy) / PT).clip(0, 1)
    blurred = cv2.GaussianBlur(img, (0, 0), 7)
    t = np.clip(beyond * 3, 0, 1)[..., None]
    img = img * (1 - t) + blurred * t
    img = (img * (1 - 0.93 * beyond[..., None] ** 1.4)).astype(np.uint8)
    light = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255, (0, 0), 5)
    c = CELL[name]
    nx, ny = int(np.ceil((x1 - x0) / c)), int(np.ceil((y1 - y0) / c))
    gx = np.minimum(x0 + np.arange(nx + 1) * c, x1)
    gy = np.minimum(y0 + np.arange(ny + 1) * c, y1)
    val = soft[np.ix_(gy, gx)] - 0.5
    verts, index = [], {}

    def vertex(px, py):
        key = (round(px * 8), round(py * 8))
        if key not in index:
            index[key] = len(verts)
            u, v = (px - PX) / W, (py - PT) / H
            d = float(depth(name, np.float64(u), np.float64(v), *(float(a[min(h - 1, int(py)), min(w - 1, int(px))]) for a in (light, covers))))
            verts.append((*place(u, v, d), (px - x0) / (x1 - x0), (py - y0) / (y1 - y0)))
        return index[key]

    tris = []
    for j in range(ny):
        for i in range(nx):
            cs = [(gx[i], gy[j], val[j, i]), (gx[i], gy[j + 1], val[j + 1, i]), (gx[i + 1], gy[j + 1], val[j + 1, i + 1]), (gx[i + 1], gy[j], val[j, i + 1])]
            if all(q[2] <= 0 for q in cs):
                continue
            ring = []
            for a, b in zip(cs, cs[1:] + cs[:1]):
                if a[2] > 0:
                    ring.append(vertex(a[0], a[1]))
                if (a[2] > 0) != (b[2] > 0):
                    f = a[2] / (a[2] - b[2])
                    ring.append(vertex(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            for q in range(1, len(ring) - 1):
                if len({ring[0], ring[q], ring[q + 1]}) == 3:
                    tris.append((ring[0], ring[q], ring[q + 1]))
    v = np.array(verts, np.float32)
    t = np.array(tris, np.uint32)
    crop = img[y0:y1 + 1, x0:x1 + 1]
    scale = min(1, 2030 / max(crop.shape[:2]))
    if name == "sky":
        scale *= 0.75
    size = (round(crop.shape[1] * scale), round(crop.shape[0] * scale))
    Image.fromarray(crop).resize(size, Image.LANCZOS).save(f"{out}/valley-{name}.avif", quality=80, speed=4)
    meta.append({"name": name, "vertices": len(v), "triangles": len(t), "size": size})
    blob += struct.pack("<II", len(v), len(t)) + v.tobytes() + t.tobytes()
    sheets[name] = (v, t, crop)
    print(meta[-1])
open(f"{out}/valley.bin", "wb").write(gzip.compress(bytes(blob), 9))
print(len(gzip.compress(bytes(blob), 9)) // 1024, "kB", "frame", FW, FH)

if len(sys.argv) > 3:
    # The same scene from the bench, and from inside.
    def render(eye, look, fov, w=960, h=560):
        eye = np.array(eye, float)
        f = np.array(look, float) - eye
        f /= np.linalg.norm(f)
        r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
        up = np.cross(r, f)
        fl = h / 2 / np.tan(fov / 2)
        canvas = np.zeros((h, w, 3), np.uint8)
        todo = []
        for name, (v, t, img) in sheets.items():
            p = v[:, :3] - eye
            z = p @ f
            sx, sy = w / 2 + (p @ r) / np.maximum(z, 1e-3) * fl, h / 2 - (p @ up) / np.maximum(z, 1e-3) * fl
            ih, iw = img.shape[:2]
            mid = v[t].mean(1)
            col = img[np.clip(mid[:, 4] * (ih - 1), 0, ih - 1).astype(int), np.clip(mid[:, 3] * (iw - 1), 0, iw - 1).astype(int)]
            ok = (z[t] > 0.05).all(1)
            for a in np.nonzero(ok)[0]:
                todo.append((-z[t[a]].mean(), np.stack([sx[t[a]], sy[t[a]]], 1), col[a]))
        todo.sort(key=lambda q: q[0])
        for _, q, col in todo:
            cv2.fillConvexPoly(canvas, np.round(np.clip(q, -9999, 9999)).astype(np.int32), [int(c) for c in col])
        return canvas

    views = [render((0, 1.65, 5), (0, 2.1, 0), 0.8), render((-1.6, 1.65, 0.4), (0.6, 1.9, -7), 1.1), render((0.4, 1.65, -2), (3, 1.9, -6), 1.1), render((0, 1.65, -1), (-6, 2.2, -5), 1.1)]
    Image.fromarray(np.vstack([np.hstack(views[:2]), np.hstack(views[2:])])).save(sys.argv[3])

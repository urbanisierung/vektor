/** Across the basin: houses with gables, their lamps on the water, cranes, and the lighthouse. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import { type P2, type Palette, SEA, slab, X, Y } from "./plan";
import { Lines } from "./ships";

/** How far away the houses stand. */
const FAR = -104;
export const LIGHTHOUSE: V3 = [152, 25, -84];

type Gable = "steps" | "bell" | "plain" | "hoist";

function gable(kind: Gable, half: number, eaves: number, rise: number): P2[] {
  const right: P2[] = [[half, eaves]];
  if (kind === "steps") {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const [a, b] = [half * (1 - i / n), half * (1 - (i + 1) / n)];
      const y = eaves + (rise * (i + 1)) / n;
      right.push([a, y], [Math.max(b, half * 0.12), y]);
    }
  } else if (kind === "bell")
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      right.push([
        half * (1 - t) ** 0.75 * (0.62 + 0.38 * Math.cos(t * 5)) + half * 0.16,
        eaves + rise * t,
      ]);
    }
  else right.push([half * 0.1, eaves + rise]);
  return [[-half, 0], [half, 0], ...right, ...right.toReversed().map(([a, b]): P2 => [-a, b])];
}

/** The outline need not be convex: strips from side to side. */
function front(m: Model, wall: MaterialId, out: readonly P2[], [x, y, z]: V3, deep: number): void {
  const n = out.length / 2 - 1;
  const right = out.slice(1, 2 + n);
  for (let i = 0; i < right.length - 1; i++) {
    const [a, b] = [right[i]!, right[i + 1]!];
    if (b[1] - a[1] < 0.01) continue;
    m.flat(wall).prism(
      [
        [-a[0], a[1]],
        [a[0], a[1]],
        [b[0], b[1]],
        [-b[0], b[1]],
      ],
      [x, y, z],
      X,
      Y,
      deep,
    );
  }
}

function house(
  m: Model,
  p: Palette,
  mats: Mats,
  x: number,
  z: number,
  w: number,
  seed: number,
): void {
  const r = dice(seed);
  const kind = (["steps", "plain", "bell", "hoist"] as const)[Math.floor(r(0, 4))]!;
  const [half, eaves, rise] = [w / 2 - 0.15, r(9.6, 15.4), w * r(0.44, 0.66)];
  const wall = mats.walls[Math.floor(r(0, mats.walls.length))]!;
  const y = 1.4;
  const at: V3 = [x, y, z];
  front(m, wall, gable(kind, half, eaves, rise), at, 0.5);
  // Its roof behind the gable, lower.
  m.flat(mats.roof).prism(
    [
      [-half, eaves],
      [half, eaves],
      [0, eaves + rise * 0.93],
    ],
    [x, y, z - 9],
    X,
    Y,
    8.6,
  );
  slab(m, wall, [x - half, x + half], [y, y + eaves], [z - 17, z - 0.4]);
  slab(
    m,
    mats.trim,
    [x - half - 0.1, x + half + 0.1],
    [y + eaves - 0.3, y + eaves + 0.2],
    [z + 0.4, z + 0.75],
  );
  const floors = Math.floor(eaves / 4.6);
  const n = Math.max(2, Math.round(w / 4));
  const step = (half * 2) / n;
  const face = z + 0.5;
  const store = kind === "hoist" || kind === "plain";
  const window = (cx: number, cy: number, ww: number, wh: number): void => {
    const lit = r();
    const glass = lit < 0.27 ? mats.lit : lit < 0.45 ? mats.dim : mats.dark;
    slab(m, glass, [cx - ww, cx + ww], [cy - wh, cy + wh], [face, face + 0.06]);
    slab(
      m,
      mats.trim,
      [cx - ww - 0.22, cx + ww + 0.22],
      [cy - wh - 0.3, cy - wh],
      [face, face + 0.3],
    );
    slab(
      m,
      mats.trim,
      [cx - ww - 0.14, cx + ww + 0.14],
      [cy + wh, cy + wh + 0.24],
      [face, face + 0.18],
    );
    if (glass === mats.dark) return;
    slab(m, mats.trim, [cx - 0.08, cx + 0.08], [cy - wh, cy + wh], [face, face + 0.1]);
    slab(
      m,
      mats.trim,
      [cx - ww, cx + ww],
      [cy + wh * 0.2, cy + wh * 0.2 + 0.14],
      [face, face + 0.1],
    );
  };
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < n; i++) {
      const cx = x - half + step * (i + 0.5);
      const cy = y + 3 + f * 4.6;
      if (f === 0 && i === seed % n) {
        slab(m, mats.door, [cx - 1.1, cx + 1.1], [y, y + 4.2], [face, face + 0.12]);
        slab(m, p.pane, [cx - 0.95, cx + 0.95], [y + 3.3, y + 4], [face + 0.1, face + 0.16]);
      } else if (store && f > 0 && i === Math.floor(n / 2)) {
        slab(m, mats.door, [cx - 1.2, cx + 1.2], [cy - 1.7, cy + 1.5], [face, face + 0.14]);
      } else window(cx, cy, Math.min(0.85, step * 0.3), 1.25);
    }
  window(x, y + eaves + rise * 0.24, 0.8, 1.05);
  if (store) {
    const top = y + eaves + rise * 0.62;
    slab(m, mats.door, [x - 0.2, x + 0.2], [top, top + 0.45], [face, face + 3.6]);
  }
  const c = x + half * r(0.3, 0.7) * (r() < 0.5 ? -1 : 1);
  slab(
    m,
    mats.chimney,
    [c - 0.8, c + 0.8],
    [y + eaves, y + eaves + rise + 1.5],
    [z - 9, z - 7.4],
    0.08,
  );
}

interface Mats {
  walls: MaterialId[];
  roof: MaterialId;
  trim: MaterialId;
  dark: MaterialId;
  lit: MaterialId;
  dim: MaterialId;
  door: MaterialId;
  chimney: MaterialId;
}

/** A crane on four legs over a quay, its jib to the left or right. */
export function crane(
  m: Model,
  lines: Lines,
  p: Palette,
  [x, y, z]: V3,
  tall: number,
  way: number,
): void {
  const beam = (a: V3, b: V3, r: number): void => limb(m.round(p.iron), [a, b], [r, r], 6);
  const [w, h] = [tall * 0.13, tall * 0.42];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      beam(
        [x + sx * w, y, z + sz * w * 0.7],
        [x + sx * w * 0.72, y + h, z + sz * w * 0.5],
        tall * 0.009,
      );
  for (const sx of [-1, 1]) {
    beam(
      [x - sx * w, y + 0.4, z + w * 0.7],
      [x + sx * w * 0.72, y + h, z + w * 0.5],
      tall * 0.0055,
    );
  }
  slab(m, p.iron, [x - w, x + w], [y + h, y + h + tall * 0.025], [z - w * 0.7, z + w * 0.7], 0.04);
  // The house of the driver, light in its window.
  const top = y + h + tall * 0.025;
  slab(
    m,
    p.oxblood,
    [x - w * 0.8, x + w * 0.8],
    [top, top + tall * 0.12],
    [z - w * 0.55, z + w * 0.55],
    0.06,
  );
  slab(
    m,
    p.tar,
    [x - w * 0.95, x + w * 0.95],
    [top + tall * 0.12, top + tall * 0.135],
    [z - w * 0.7, z + w * 0.7],
    0.04,
  );
  const [cx, cy, face] = [x + way * w * 0.4, top + tall * 0.075, z + w * 0.55];
  slab(
    m,
    p.white,
    [cx - w * 0.29, cx + w * 0.29],
    [cy - tall * 0.03, cy + tall * 0.03],
    [face, face + 0.05],
  );
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      slab(
        m,
        p.pane,
        [cx + sx * w * 0.14 - w * 0.11, cx + sx * w * 0.14 + w * 0.11],
        [cy + sy * tall * 0.013 - tall * 0.0105, cy + sy * tall * 0.013 + tall * 0.0105],
        [face + 0.05, face + 0.09],
      );
  // The jib: three rails that meet at the tip.
  const root: V3 = [x + way * w * 0.7, top + tall * 0.02, z];
  const tip: V3 = [x + way * tall * 0.5, y + tall, z];
  const rail = (t: number, k: number): V3 => {
    const wide = tall * 0.024 * (1 - t * 0.8);
    const off: V3 = [
      [0, wide, 0] as V3,
      [way * wide * 0.6, -wide * 0.5, wide] as V3,
      [way * wide * 0.6, -wide * 0.5, -wide] as V3,
    ][k]!;
    return [
      root[0] + (tip[0] - root[0]) * t + off[0],
      root[1] + (tip[1] - root[1]) * t + off[1],
      root[2] + off[2],
    ];
  };
  for (let k = 0; k < 3; k++) beam(rail(0, k), rail(1, k), tall * 0.0042);
  const bays = 12;
  for (let i = 0; i < bays; i++)
    for (let k = 0; k < 2; k++)
      beam(rail(i / bays, k), rail((i + 1) / bays, (k + 1) % 2), tall * 0.0024);
  lines.add([x - way * w * 0.6, top + tall * 0.2, z], tip);
  lines.add([x - way * w * 0.6, top + tall * 0.2, z], rail(0.5, 0));
  beam(
    [x - way * w * 0.4, top + tall * 0.12, z],
    [x - way * w * 0.6, top + tall * 0.2, z],
    tall * 0.006,
  );
  ball(
    m.round(p.red),
    [tip[0], tip[1] + tall * 0.012, z],
    [tall * 0.007, tall * 0.007, tall * 0.007],
    8,
  );
}

function lighthouse(m: Model, p: Palette, white: MaterialId, red: MaterialId): void {
  const [x, top, z] = LIGHTHOUSE;
  const foot = SEA + 2.4;
  const tall = top - 1.7 - foot;
  const k = 0.56;
  const radius = (t: number): number => (5 - 2.1 * t ** 0.8) * k;
  for (let i = 0; i < 5; i++) {
    const [a, b] = [i / 5, (i + 1) / 5];
    m.round(i % 2 ? red : white).lathe(
      [a, (a + b) / 2, b].map((t) => [t * tall, radius(t)] as const),
      28,
      [x, foot, z],
      "y",
    );
    slab(
      m,
      p.pane,
      [x - 0.25, x + 0.25],
      [foot + tall * (a + 0.1), foot + tall * (a + 0.1) + 0.9],
      [z + radius(a + 0.1) - 0.1, z + radius(a + 0.1) + 0.1],
    );
  }
  m.round(p.tar).lathe(
    [
      [tall - 0.2, 2.9 * k],
      [tall, 4.2 * k],
      [tall + 0.3, 4.2 * k],
      [tall + 0.3, 2.2 * k],
    ],
    28,
    [x, foot, z],
    "y",
  );
  m.round(red).lathe(
    [
      [tall + 3.1, 2.7 * k],
      [tall + 3.8, 2.1 * k],
      [tall + 4.5, 0.6 * k],
      [tall + 5.4, 0.08],
      [tall + 5.4, 0],
    ],
    24,
    [x, foot, z],
    "y",
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    limb(
      m.round(p.tar),
      [
        [x + Math.sin(a) * 1.25, foot + tall + 0.3, z + Math.cos(a) * 1.25],
        [x + Math.sin(a) * 1.25, foot + tall + 3.2, z + Math.cos(a) * 1.25],
      ],
      [0.07, 0.07],
      5,
    );
  }
  // The mole it stands on.
  m.round(p.granite[3]!).lathe(
    [
      [SEA - 2, 10],
      [foot - 0.4, 6.4],
      [foot, 6],
      [foot, 0],
    ],
    13,
    [x, 0, z],
    "y",
  );
}

/** Returns where its street lamps burn. */
export function town(kit: Kit, p: Palette, left: number, right: number): V3[] {
  const { of, plain, glow } = kit.stuff;
  const mats: Mats = {
    walls: [0x9c5a48, 0x86685a, 0x74524c, 0xb08a68, 0x5e6470, 0xa8745a].map((c) =>
      of("brick", c, { tiling: 0.13 }),
    ),
    roof: of("clay", 0x4a3a3c, { tiling: 0.2, porosity: 0.8, roughness: 0.7 }),
    trim: plain({ baseColor: [0.4, 0.37, 0.32], roughness: 0.7 }),
    dark: plain({ baseColor: [0.008, 0.012, 0.02], roughness: 0.12 }),
    lit: glow(2.3, 1.08, 0.32),
    dim: glow(0.85, 0.35, 0.1),
    door: of("board", 0x3f5a50, { tiling: 0.3 }),
    chimney: of("brick", 0x6a463c, { tiling: 0.2 }),
  };
  const r = dice(77);
  const lamps: V3[] = [];
  let model = new Model();
  let from = left;
  let seed = 0;
  for (let x = left; x < right;) {
    const w = r(9, 15);
    house(model, p, mats, x + w / 2, FAR + r(-1.6, 1.6), w, ++seed * 5 + 2);
    // Another row behind, only roofs and a few lights.
    if (seed % 2) house(model, p, mats, x + w * 0.4, FAR - 26, w * 1.2, seed * 11 + 4);
    x += w + (r() < 0.16 ? 3.4 : 0.1);
    if (x - from > 90) {
      kit.place(model, false);
      model = new Model();
      from = x;
    }
  }
  // The quay before them, its lamps, and barges.
  slab(model, p.granite[3]!, [left, right], [SEA - 2, 1.4], [FAR - 3, FAR + 11]);
  for (let x = left + 6; x < right; x += 17) {
    const at: V3 = [x, 8.4, FAR + 8.6];
    limb(
      model.round(p.iron),
      [
        [x, 1.4, at[2]],
        [x, 7.9, at[2]],
      ],
      [0.22, 0.13],
      7,
    );
    ball(model.round(p.lamp), at, [0.46, 0.6, 0.46], 10);
    ball(model.round(p.iron), [x, 9.1, at[2]], [0.5, 0.18, 0.5], 9);
    lamps.push(at);
  }
  // A church over the roofs.
  const [cx, cz] = [46, FAR - 40];
  slab(model, mats.walls[1]!, [cx - 5, cx + 5], [0, 26], [cz - 5, cz + 5], 0.2);
  model.round(of("metal", 0x4c7a6c, { tiling: 0.2 })).lathe(
    [
      [26, 6.4],
      [28.4, 5.6],
      [32, 5.4],
      [36, 2.6],
      [38, 2.2],
      [41, 2.6],
      [44, 0.8],
      [53, 0.1],
      [53, 0],
    ],
    16,
    [cx, 0, cz],
    "y",
  );
  for (const d of [-2.2, 2.2])
    slab(model, p.dimpane, [cx + d - 0.8, cx + d + 0.8], [19, 23.4], [cz + 5, cz + 5.1]);
  lighthouse(
    model,
    p,
    of("clay", 0xe8e2d6, { tiling: 0.12 }),
    of("clay", 0xa8382c, { tiling: 0.12 }),
  );
  kit.place(model, false);
  return lamps;
}

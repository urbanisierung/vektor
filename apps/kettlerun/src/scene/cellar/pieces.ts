/** What stands and hangs in the way: crates, barrels, shelves, pipes. */
import type { V3 } from "@vektor/shell";
import type { Ledge, Level, Mover } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { type Palette, ROOF, WALL, WATER } from "./plan";
import { slab } from "./walls";

/** Of slats on four posts, its middle at x 0 and z 0, its top at `h`. */
export function crate(model: Model, p: Palette, w: number, h: number, open = false): void {
  const r = random(Math.round(w * 100));
  const [a, t] = [w / 2, 0.11];
  slab(
    model,
    p.black,
    [-a + 0.16, a - 0.16],
    [0.05, h - (open ? 0.5 : 0.12)],
    [-a + 0.16, a - 0.16],
  );
  const n = 4;
  const step = (h - 0.12) / n;
  for (let i = 0; i < n; i++) {
    const [y0, y1] = [0.02 + step * i, step * (i + 1) - 0.1];
    for (const s of [-1, 1]) {
      const out = a - 0.02 * r();
      slab(
        model,
        p.wood,
        [-a + 0.02, a - 0.02],
        [y0, y1],
        s < 0 ? [-out, -out + t] : [out - t, out],
        0.025,
      );
      slab(
        model,
        p.wood,
        s < 0 ? [-out, -out + t] : [out - t, out],
        [y0, y1],
        [-a + 0.1, a - 0.1],
        0.025,
      );
    }
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * (a - 0.2), sz * (a - 0.02)];
      slab(
        model,
        p.dark,
        [x - 0.17, x + 0.17],
        [0, h - 0.12],
        sz < 0 ? [z - 0.04, z + 0.1] : [z - 0.1, z + 0.04],
        0.03,
      );
      for (let i = 0; i < n; i++)
        ball(
          model.round(p.iron),
          [x, 0.02 + step * (i + 0.42), sz * (a + 0.02)],
          [0.035, 0.035, 0.02],
          6,
        );
    }
  if (open) return;
  for (let i = 0; i < 4; i++) {
    const b = (w + 0.04) / 4;
    const z = -a - 0.02 + b * i;
    slab(
      model,
      p.top,
      [-a - 0.03, a + 0.03],
      [h - 0.12, h - 0.012 * r()],
      [z + 0.015, z + b - 0.015],
      0.025,
    );
  }
}

const TAU = Math.PI * 2;
/** Staves and hoops around the upright; hardly any belly, for its sides are walls. `r` is the widest. */
export function barrel(
  model: Model,
  p: Palette,
  r: number,
  h: number,
  base = 0,
  belly = 0.06,
  lid = true,
): void {
  const staves = 18;
  const at = (t: number): number => r - 0.03 - belly * (2 * t - 1) ** 2;
  const rows = 6;
  const inner: [number, number][] = [];
  for (let j = 0; j <= rows; j++)
    inner.push([base + 0.02 + (h - 0.1) * (j / rows), at(j / rows) - 0.05]);
  turned(model.round(p.black), [0, 0, 0], inner, 20);
  for (let k = 0; k < staves; k++) {
    const grid: V3[][] = [];
    for (let j = 0; j <= rows; j++) {
      const [t, line] = [j / rows, [] as V3[]];
      for (const [u, d] of [
        [0.02, 0.05],
        [0.07, 0],
        [0.5, -0.006],
        [0.93, 0],
        [0.98, 0.05],
      ] as const) {
        const a = ((k + u) / staves) * TAU;
        line.push([
          Math.sin(a) * (at(t) - d),
          base + h * t - (t === 1 ? 0.03 : 0),
          Math.cos(a) * (at(t) - d),
        ]);
      }
      grid.push(line);
    }
    model.round(p.wood).grid(grid);
  }
  for (const t of [0.05, 0.23, 0.77, 0.95]) {
    const [y, q] = [base + h * t, at(t)];
    turned(
      model.round(p.iron),
      [0, 0, 0],
      [
        [y - 0.1, q - 0.02],
        [y - 0.095, q + 0.022],
        [y + 0.095, q + 0.022],
        [y + 0.1, q - 0.02],
      ],
      32,
    );
  }
  if (!lid) return;
  // The head: boards across, flush with the staves, light from many hands.
  const rim = at(1) - 0.01;
  for (let i = 0; i < 5; i++) {
    const [a, b] = [-1 + (2 / 5) * i + 0.008, -1 + (2 / 5) * (i + 1) - 0.008];
    const line: [number, number][] = [];
    for (let k = 0; k <= 6; k++) {
      const z = a + ((b - a) * k) / 6;
      line.push([Math.sqrt(Math.max(0, 1 - z * z)) * rim, -z * rim]);
    }
    for (let k = 6; k >= 0; k--) line.push([-line[k]![0], line[k]![1]]);
    model.flat(p.top).prism(line, [0, base + h - 0.06, 0], [1, 0, 0], [0, 0, -1], 0.06);
  }
}

/** Links of iron, one below the other, from height 0 down to -`length`. */
export function chain(model: Model, p: Palette, at: V3, length: number): void {
  const step = 0.3;
  for (let i = 0; i * step < length; i++) {
    const y = at[1] - (i + 0.5) * step;
    const ring = Array.from({ length: 9 }, (_, k): V3 => {
      const a = (k / 8) * TAU;
      const [s, c] = [Math.sin(a) * 0.09, Math.cos(a) * 0.19];
      return i % 2 ? [at[0] + s, y + c, at[2]] : [at[0], y + c, at[2] + s];
    });
    model.round(p.iron).pipe(ring, 0.033, 5);
  }
}

/** A thick board, light on top, with iron at both ends. Its top at `y`. */
function board(model: Model, p: Palette, x: number, y: number, w: number, r: () => number): void {
  for (let i = 0; i < 3; i++) {
    const z = -1.35 + 0.82 * i;
    slab(
      model,
      p.top,
      [x + 0.01 * r(), x + w - 0.01 * r()],
      [y - 0.26, y - 0.012 * r()],
      [z + 0.012, z + 0.808],
      0.035,
    );
  }
  for (const q of [x + 0.32, x + w - 0.32]) {
    slab(model, p.iron, [q - 0.09, q + 0.09], [y - 0.32, y - 0.26], [-1.4, 1.14]);
    slab(model, p.iron, [q - 0.09, q + 0.09], [y - 0.32, y + 0.004], [1.1, 1.15]);
  }
}

function shelf(
  model: Model,
  p: Palette,
  l: Ledge,
  floor: number | undefined,
  r: () => number,
): void {
  board(model, p, l.x, l.y, l.w, r);
  for (const q of [l.x + 0.32, l.x + l.w - 0.32]) {
    if (floor === undefined) {
      // Over the drains: a beam out of the wall, and a rope.
      slab(model, p.dark, [q - 0.17, q + 0.17], [l.y - 0.72, l.y - 0.32], [WALL, 0.9], 0.04);
      model.round(p.rope).pipe(
        [
          [q, l.y - 0.3, -1.2],
          [q, ROOF, -2.2],
        ],
        0.055,
        6,
      );
    } else {
      // Else posts that stand behind it on the floor.
      slab(model, p.dark, [q - 0.17, q + 0.17], [floor, l.y + 0.7], [-1.75, -1.4], 0.04);
      model.flat(p.iron).prism(
        [
          [-1.4, l.y - 0.32],
          [-1.4, l.y - 1.3],
          [-1.28, l.y - 1.3],
          [0.6, l.y - 0.44],
          [0.6, l.y - 0.32],
        ],
        [q, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        0.05,
      );
    }
  }
}

/** A curve around the corners of a path. */
function rounded(path: readonly V3[], r: number, n = 6): V3[] {
  const out: V3[] = [path[0]!];
  for (let i = 1; i < path.length - 1; i++) {
    const [a, b, c] = [path[i - 1]!, path[i]!, path[i + 1]!];
    const to = (q: V3): V3 => {
      const l = Math.hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]);
      return [0, 1, 2].map((k) => b[k]! + ((q[k]! - b[k]!) / l) * r) as unknown as V3;
    };
    const [s, e] = [to(a), to(c)];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      out.push(
        [0, 1, 2].map(
          (j) => s[j]! * (1 - t) ** 2 + 2 * b[j]! * t * (1 - t) + e[j]! * t * t,
        ) as unknown as V3,
      );
    }
  }
  out.push(path.at(-1)!);
  return out;
}

const RADIUS = 0.46;
function flange(model: Model, p: Palette, at: V3, axis: "x" | "z", radius = RADIUS): void {
  const [r, h] = [radius + 0.03, 0.09];
  const n = 20;
  const ring = (d: number, q: number): V3[] =>
    Array.from({ length: n }, (_, k): V3 => {
      const a = (k / n) * TAU;
      const [c, s] = [Math.cos(a) * q, Math.sin(a) * q];
      return axis === "x" ? [at[0] + d, at[1] + c, at[2] + s] : [at[0] - s, at[1] + c, at[2] + d];
    });
  model.round(p.brass).grid([ring(-h, r - 0.06), ring(-h, r), ring(h, r), ring(h, r - 0.06)], true);
}

/** Copper out of the wall, along the way and back into the wall. */
function pipe(model: Model, p: Palette, l: Ledge): void {
  const y = l.y - RADIUS;
  const [a, b] = [l.x + RADIUS, l.x + l.w - RADIUS];
  model.round(p.copper).pipe(
    rounded(
      [
        [a, y, WALL - 0.3],
        [a, y, 0],
        [b, y, 0],
        [b, y, WALL - 0.3],
      ],
      0.42,
    ),
    RADIUS,
    20,
  );
  for (const x of [a, b]) {
    for (const z of [-1.1, -4.4]) flange(model, p, [x, y, z], "z");
    slab(model, p.stone, [x - 0.8, x + 0.8], [y - 0.8, y + 0.8], [WALL - 0.1, WALL + 0.14], 0.05);
  }
  for (const x of [a + 0.55, b - 0.55]) flange(model, p, [x, y, 0], "x");
}

/** The mouth of a pipe that has burst, where the warm air comes from. */
function burst(model: Model, p: Palette, x: number, y: number, w: number): void {
  const [r, n] = [w * 0.36, 26];
  const ring = (h: number, q: number, torn: number): V3[] =>
    Array.from({ length: n }, (_, k): V3 => {
      const a = (k / n) * TAU;
      return [
        x + Math.sin(a) * q,
        h + torn * (Math.sin(k * 2.4) + 0.6 * Math.sin(k * 5.1)),
        Math.cos(a) * q,
      ];
    });
  const [foot, lip] = [WATER - 0.5, y - 0.25];
  const wall = [ring(foot, r, 0), ring(lip - 0.4, r, 0), ring(lip, r * 1.08, 0.13)];
  model.round(p.copper).grid(wall, true);
  model
    .round(p.copper)
    .grid(
      wall.map((q) => q.map(([a, b, c]): V3 => [x + (a - x) * 0.94, b, c * 0.94])).toReversed(),
      true,
    );
  turned(
    model.round(p.brass),
    [x, lip - 0.9, 0],
    [
      [-0.12, r],
      [-0.12, r + 0.14],
      [0.12, r + 0.14],
      [0.12, r],
    ],
    n,
  );
}

export function buildPieces(kit: Kit, level: Level, p: Palette): void {
  const r = random(41);
  for (const s of level.solids) {
    const model = new Model();
    if (s.stuff === "crate") crate(model, p, s.w, s.h);
    else if (s.stuff === "barrel") {
      const n = Math.max(1, Math.round(s.h / 2.6));
      for (let i = 0; i < n; i++) barrel(model, p, s.w / 2, s.h / n, (s.h / n) * i);
    } else continue;
    kit.many(model, [[s.x + s.w / 2, s.y, 0, 0, 1]]);
  }
  const model = new Model();
  for (const l of level.ledges)
    if (l.stuff === "pipe") pipe(model, p, l);
    else {
      const under = level.solids.find(
        (s) => s.stuff === "brick" && s.y < 0 && s.x <= l.x && s.x + s.w >= l.x + l.w,
      );
      shelf(model, p, l, under && under.y + under.h, r);
    }
  for (const d of level.drafts) if (d.y < 0) burst(model, p, d.x + d.w / 2, d.y, d.w);
  // The rail that the swinging tray runs along.
  for (const m of level.movers)
    if (m.dx !== 0)
      for (const z of [-0.95, 0.75])
        slab(
          model,
          p.iron,
          [m.x - 0.3, m.x + m.dx + m.w + 0.3],
          [ROOF - 0.14, ROOF],
          [z - 0.12, z + 0.12],
        );
  kit.place(model);
}

/** A tray on four chains that go up into the roof. */
export function tray(p: Palette, mover: Mover): Model {
  const model = new Model();
  board(model, p, 0, 0, mover.w, random(9));
  slab(model, p.dark, [0.04, mover.w - 0.04], [-0.26, 0.2], [-1.5, -1.36], 0.03);
  const up = ROOF + 0.4 - mover.y;
  for (const x of [0.32, mover.w - 0.32])
    for (const z of [-1.2, 1]) chain(model, p, [x, up, z], up + 0.05);
  return model;
}

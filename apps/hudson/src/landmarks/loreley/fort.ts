/** A castle on a slope over the Rhine, put together from a ring of walls, halls and towers. */
import type { V3 } from "@vektor/shell";
import { gabled, tower, type Tower, windows } from "../allgaeu/parts";
import { crag } from "../cinqueterre/crag";
import { rampart } from "../cinqueterre/parts";
import { inset, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, STAND } from "../kit/model";
import type { P2 } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

/** Its walls go down this far, whatever the slope does. */
export const DEEP = -34;

export interface Hall {
  /** Where its walls begin, unless on the castle's hill. */
  from?: number;
  /** Four corners; the ridge runs from the middle of the first side to that of the third. */
  plan: readonly [P2, P2, P2, P2];
  eaves: number;
  rise: number;
  wall?: StuffName;
  roof?: StuffName;
  steps?: number;
  /** Windows: sills, by default one row every four metres from five metres under the eaves down. */
  floors?: number;
}
export interface Fort {
  /** Map metres; `plan`, `ring` and towers are relative to it. */
  rings?: readonly { plan: readonly P2[]; to: number; stuff?: StuffName }[];
  halls?: readonly Hall[];
  towers?: readonly (Pick<Tower, "x" | "z" | "r" | "to"> & Partial<Tower>)[];
  /** Square towers, turned by `yaw`. */
  keeps?: readonly Keep[];
  wall: StuffName;
  roof: StuffName;
}
export interface Keep {
  x: number;
  z: number;
  side: number;
  deep?: number;
  to: number;
  yaw?: number;
  /** Height of its pyramid; none leaves battlements. */
  roof?: number;
  wall?: StuffName;
  cover?: StuffName;
}

const middle = (p: readonly P2[]): P2 => [
  p.reduce((s, q) => s + q[0], 0) / p.length,
  p.reduce((s, q) => s + q[1], 0) / p.length,
];

export function hall(kit: Kit, h: Hall, wall: StuffName, roof: StuffName): void {
  const { plan, eaves, rise, floors = 2, from = DEEP } = h;
  gabled(kit, plan, {
    from,
    eaves,
    rise,
    wall: h.wall ?? wall,
    roof: h.roof ?? roof,
    ...(h.steps ? { steps: h.steps } : {}),
  });
  windows(
    kit,
    plan,
    Array.from({ length: floors }, (_, i) => ({
      y: eaves - 3.4 - i * 3.8,
      w: 1.1,
      h: 1.9,
      bay: 3.4,
      flat: true,
    })),
    { least: 4 },
  );
  const [a, b, c, d] = plan;
  const ends: [P2, P2] = [middle([a, b]), middle([c, d])];
  kit.solid(
    [ends[0][0], (eaves + from) / 2, ends[0][1]],
    [ends[1][0], (eaves + from) / 2, ends[1][1]],
    Math.hypot(b[0] - a[0], b[1] - a[1]),
    eaves - from + rise,
    ERASE | STAND,
  );
}

const boxOf = (w: number, d: number): P2[] => [
  [-w / 2, -d / 2],
  [w / 2, -d / 2],
  [w / 2, d / 2],
  [-w / 2, d / 2],
];

export function keep(kit: Kit, k: Keep, stuff: StuffName): void {
  const { x, z, side, deep = side, to, yaw = 0, roof = 0, cover = "slate" } = k;
  const wall = k.wall ?? stuff;
  const at: V3 = [x, 0, z];
  placed(kit.both(wall), at, yaw, (s) =>
    s.walls(boxOf(side, deep), { from: DEEP, to, top: false }),
  );
  placed(kit.near(wall), at, yaw, (s) => {
    s.walls(boxOf(side + 0.8, deep + 0.8), { from: to - 2.2, to, bottom: true });
    for (const [w, d, turned] of [
      [side, deep, false],
      [deep, side, true],
    ] as const)
      for (const far of [-1, 1])
        for (let u = -w / 2 + 0.5; u <= w / 2 - 0.4; u += 2) {
          const [px, pz] = turned ? [far * (d / 2 + 0.1), u] : [u, far * (d / 2 + 0.1)];
          if (!roof) s.box([px, to + 0.7, pz], [1.1, 1.4, 1.1]);
        }
  });
  for (let q = 0; q < 4; q++) {
    const out = (q % 2 ? side : deep) / 2;
    placed(kit.near("warmWindow"), at, yaw + (q * Math.PI) / 2, (s) => {
      for (let y = to - 6; y > 3; y -= 7)
        s.facing(
          [
            [-0.4, y, -out - 0.06],
            [0.4, y, -out - 0.06],
            [0.4, y + 1.8, -out - 0.06],
            [-0.4, y + 1.8, -out - 0.06],
          ],
          [0, 0, -1],
        );
    });
  }
  if (roof)
    placed(kit.both(cover), at, yaw, (s) =>
      s.walls(boxOf(side + 1.2, deep + 1.2), { from: to, to: to + roof, into: boxOf(0.3, 0.3) }),
    );
  kit.solid([x, DEEP, z], [x, to + roof * 0.6, z], side, deep, ERASE | STAND);
}

/** Bare slate around the foot of walls, up to `top`. */
export const outcrop = (kit: Kit, plan: readonly P2[], top: number): void =>
  crag(kit, {
    outline: inset(plan, -13),
    foot: DEEP - 14,
    top,
    stuff: "rockSlate",
    cap: "foliageDark",
    seed: Math.round(Math.abs(plan[0]![0] * 7 + plan[1]![1] * 3)),
    columns: 30,
    beds: 3,
    rough: 4,
    lean: 0.22,
    loose: true,
  });

export function fort(kit: Kit, f: Fort): void {
  (f.rings ?? []).forEach((r, i) => {
    rampart(kit, r.plan, DEEP, r.to, r.stuff ?? f.wall);
    if (i > 0) return;
    // Grass in the court, and under the walls the rock they stand on.
    kit.both("lawn").flat(inset(r.plan, 0.5), r.to - 0.5);
    outcrop(kit, r.plan, r.to - 9);
  });
  for (const h of f.halls ?? []) hall(kit, h, f.wall, f.roof);
  for (const t of f.towers ?? []) {
    tower(kit, { from: DEEP, wall: f.wall, cover: f.roof, slits: [t.to - 4, t.to - 11], ...t });
    kit.solid(
      [t.x, DEEP, t.z],
      [t.x, t.to + (t.roof ?? 0) * 0.5, t.z],
      t.r * 1.8,
      t.r * 1.8,
      ERASE | STAND,
    );
  }
  for (const k of f.keeps ?? []) keep(kit, k, f.wall);
}

/** Walls of a ruin along a path: `tops` are their heights at its points, broken in steps between them. */
export function ruin(
  kit: Kit,
  path: readonly P2[],
  tops: readonly number[],
  stuff: StuffName,
  thick = 2,
): void {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / 5));
    const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const jag = (((k * 7 + i * 5) % 4) - 1.5) * 1.3;
      const top = tops[i - 1]! + (tops[i]! - tops[i - 1]!) * t + jag;
      placed(kit.both(stuff), [a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t], yaw, (s) =>
        s.box([0, (top + DEEP) / 2, 0], [long / n + 0.1, top - DEEP, thick], false),
      );
    }
    const top = Math.min(tops[i - 1]!, tops[i]!);
    kit.solid([a[0], top / 2, a[1]], [b[0], top / 2, b[1]], thick, top, ERASE);
  }
}

/** A flag on its pole, blown to the east. */
export function flag(kit: Kit, [x, y, z]: V3, high: number, stuffs: readonly StuffName[]): void {
  kit.near("white").bar([x, y, z], [x, y + high, z], 0.16);
  const [w, h] = [high * 0.34, (high * 0.22) / stuffs.length];
  stuffs.forEach((stuff, i) => {
    const top = y + high - 0.2 - i * h;
    for (const k of [-1, 1] as const)
      kit.both(stuff).facing(
        [
          [x + 0.1, top, z + k * 0.03],
          [x + w, top - 0.3, z + k * 0.03 - w * 0.2],
          [x + w, top - 0.3 - h, z + k * 0.03 - w * 0.2],
          [x + 0.1, top - h, z + k * 0.03],
        ],
        [0, 0, k],
      );
  });
}

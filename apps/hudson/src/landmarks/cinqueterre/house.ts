/** Tall narrow Ligurian houses: coloured plaster, green shutters, a low roof of tiles, on a plinth of dark rock. */
import type { V3 } from "@vektor/shell";
import { ERASE, type Kit, STAND } from "../kit/model";
import { rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import type { Lot } from "./data";

const COLOURS = [
  "ligRed",
  "ligRose",
  "ligYellow",
  "ligOchre",
  "ligRose",
  "ligYellow",
  "ligRed",
  "ligCream",
] as const;
const random = (a: number, b: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A shape whose axes are a lot's: x along the long side. */
function turned(shape: Shape, at: V3, yaw: number, draw: (s: Shape) => void): void {
  shape.place(at, yaw);
  draw(shape);
  shape.place();
}

/** Windows with their shutters in rows on the wall that looks to (nx, nz), `half` metres from the middle. */
function front(
  kit: Kit,
  at: V3,
  yaw: number,
  seed: number,
  w: { from: number; long: number; half: number; floors: number; side: boolean; to: -1 | 1 },
): void {
  const { from, long, half, floors, side, to } = w;
  const n = Math.max(1, Math.floor(long / 3));
  const normal: V3 = side ? [to, 0, 0] : [0, 0, to];
  const p = (u: number, y: number, out: number): V3 =>
    side ? [to * (half + out), y, u] : [u, y, to * (half + out)];
  const quad = (s: Shape, a: number, b: number, low: number, high: number, out: number): void =>
    s.facing([p(a, low, out), p(b, low, out), p(b, high, out), p(a, high, out)], normal);
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < n; i++) {
      const u = from + ((i + 0.5) * long) / n;
      const y = 1 + f * 3.1;
      const lit = random(seed + i, f + to) > 0.82;
      if (f === 0 && !side) {
        turned(kit.near("black"), at, yaw, (s) => quad(s, u - 0.7, u + 0.7, 0, 2.6, 0.06));
        continue;
      }
      turned(kit.near(lit ? "warmWindow" : "glass"), at, yaw, (s) =>
        quad(s, u - 0.5, u + 0.5, y, y + 1.7, 0.08),
      );
      turned(kit.near("shutterGreen"), at, yaw, (s) => {
        // Some are closed.
        if (!lit && random(seed + f, i - to) > 0.8) quad(s, u - 0.5, u + 0.5, y, y + 1.7, 0.12);
        else
          for (const k of [-1, 1])
            quad(s, u + k * 0.52 - 0.22, u + k * 0.52 + 0.22, y - 0.05, y + 1.75, 0.14);
      });
    }
}

/** Roof with its ridge along x over a house `wide` by `deep` whose walls end at `eaves`. */
function gable(s: Shape, x: number, wide: number, deep: number, eaves: number, rise: number): void {
  const [a, b, d] = [x - wide / 2 - 0.2, x + wide / 2 + 0.2, deep / 2 + 0.4];
  for (const k of [-1, 1] as const)
    s.facing(
      [
        [a, eaves, k * d],
        [b, eaves, k * d],
        [b, eaves + rise, 0],
        [a, eaves + rise, 0],
      ],
      [0, 1, k],
    );
}

export interface Houses {
  /** The middle of the model in the map's metres: lots are given in those. */
  at: V3;
  lots: readonly Lot[];
  /** Storeys, from and to. */
  floors?: readonly [number, number];
}

export function houses(kit: Kit, { at, lots, floors = [3, 5] }: Houses): void {
  lots.forEach(([mx, mz, long, short, yaw, ground], lot) => {
    const here: V3 = [mx - at[0], ground, mz - at[2]];
    const deep = Math.min(13, Math.max(5, short));
    const n = Math.max(1, Math.round(long / 7));
    const wide = long / n;
    let most = 0;
    for (let i = 0; i < n; i++) {
      const seed = lot * 17 + i;
      const count = floors[0] + Math.floor(random(seed, 3) * (floors[1] - floors[0] + 1));
      const high = count * 3.1 + 0.6;
      most = Math.max(most, high);
      const colour: StuffName =
        COLOURS[Math.floor(random(mx + i * 7.1, mz) * COLOURS.length) % COLOURS.length]!;
      const x = -long / 2 + (i + 0.5) * wide;
      turned(kit.near(colour), here, yaw, (s) => {
        s.walls(rect(x, 0, wide, deep), { from: -5, to: high, top: false });
        for (const k of [-1, 1] as const)
          s.facing(
            [
              [x + (k * wide) / 2, high, -deep / 2],
              [x + (k * wide) / 2, high, deep / 2],
              [x + (k * wide) / 2, high + 1.3, 0],
            ],
            [k, 0, 0],
          );
      });
      turned(kit.near("clayRoof"), here, yaw, (s) => gable(s, x, wide, deep, high, 1.35));
      // A band of darker rock at the foot, and chimneys.
      turned(kit.near("rockDark"), here, yaw, (s) =>
        s.walls(rect(x, 0, wide + 0.5, deep + 0.5), { from: -6, to: 0.3 }),
      );
      turned(kit.near("ligCream"), here, yaw, (s) =>
        s.box([x + wide * 0.2, high + 1.3, deep * 0.15], [0.7, 1.2, 0.7], false),
      );
      for (const to of [-1, 1] as const) {
        front(kit, here, yaw, seed, {
          from: x - wide / 2,
          long: wide,
          half: deep / 2,
          floors: count,
          side: false,
          to,
        });
        if ((to < 0 && i === 0) || (to > 0 && i === n - 1))
          front(kit, here, yaw, seed + 5, {
            from: -deep / 2,
            long: deep,
            half: long / 2,
            floors: count,
            side: true,
            to,
          });
      }
    }
    const colour = COLOURS[lot % COLOURS.length]!;
    turned(kit.far(colour), here, yaw, (s) =>
      s.walls(rect(0, 0, long, deep), { from: -5, to: most - 0.8, top: false }),
    );
    turned(kit.far("clayRoof"), here, yaw, (s) => s.flat(rect(0, 0, long, deep), most - 0.8));
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const half = long / 2;
    kit.solid(
      [here[0] - c * half, ground + most / 2 - 2, here[2] + s * half],
      [here[0] + c * half, ground + most / 2 - 2, here[2] - s * half],
      deep,
      most + 4,
      STAND | ERASE,
    );
  });
}

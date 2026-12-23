/**
 * Pulaski Skyway, 1932: 5 km of black steel on trusses under the roadway, which over the Passaic and the Hackensack rise through it into
 * two humped spans. Its way is not straight: the model follows the measured points of the map.
 */
import type { V3 } from "@vektor/shell";
import table from "../../../../packages/newyork/landmarks.json";
import { monotone } from "./kit/bridge";
import { type Kit, type Model, STAND } from "./kit/model";
import { type P2, rank, rect } from "./kit/shape";
import type { Curve } from "./span-parts";

const found = table.find((l) => l.name === "pulaski-skyway")!;
const points = found.deck as unknown as V3[];
const [first, last] = [points[0]!, points.at(-1)!];
const at: V3 = [(first[0] + last[0]) / 2, 0, (first[1] + last[1]) / 2];
const long = Math.hypot(first[0] - last[0], first[1] - last[1]);
const [tx, tz] = [(first[0] - last[0]) / long, (first[1] - last[1]) / long];
/** The measured places in the model's axes, -z from the last to the first, and how far along the way each is. */
const way = points.map(([x, z]): P2 => {
  const [dx, dz] = [x - at[0], z - at[2]];
  return [dz * tx - dx * tz, -(dx * tx + dz * tz)];
});
const along = [0];
for (let i = 1; i < way.length; i++)
  along.push(along[i - 1]! + Math.hypot(way[i]![0] - way[i - 1]![0], way[i]![1] - way[i - 1]![1]));
const height = monotone(
  along,
  points.map((p) => p[2]),
);
const length = along.at(-1)!;

/** A point `s` metres along the way, `off` to its right and `lift` over the roadway. */
function point(s: number, off = 0, lift = 0): V3 {
  let i = 0;
  while (i < way.length - 2 && s > along[i + 1]!) i++;
  const [a, b] = [way[i]!, way[i + 1]!];
  const run = along[i + 1]! - along[i]!;
  const [ux, uz] = [(b[0] - a[0]) / run, (b[1] - a[1]) / run];
  const t = s - along[i]!;
  return [a[0] + ux * t - uz * off, height(s) + lift, a[1] + uz * t + ux * off];
}
/** Places along the way, evenly, about `step` apart. */
const run = (from: number, to: number, step: number): number[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** The two river spans: their middles, half their length with the side arms, and the piers either side. */
const RIVERS = [along[2]!, along[7]!];
const ARM = 168;
const PIER = 84;
const X = 11;
const hump: Curve = (d) => {
  const u = Math.abs(d);
  if (u <= PIER) return 15 + 15 * (u / PIER) ** 2;
  return 1 + 29 * ((ARM - u) / (ARM - PIER)) ** 1.6;
};

/** One side of a truss from `from` to `to` between two heights over the roadway. */
function girder(
  kit: Kit,
  x: number,
  [from, to]: P2,
  panel: number,
  low: Curve,
  high: Curve,
  radius: number,
  farStep: number,
): void {
  const ss = run(from, to, panel);
  for (const of of [low, high]) {
    kit.near("lineDark").line(
      ss.map((s) => point(s, x, of(s))),
      radius,
    );
    kit.far("lineDark").line(
      run(from, to, farStep).map((s) => point(s, x, of(s))),
      radius * 1.6,
    );
  }
  ss.forEach((s, i) => {
    kit.near("lineDark").line([point(s, x, low(s)), point(s, x, high(s))], radius * 0.7);
    const next = ss[i + 1];
    if (next === undefined) return;
    const [a, b] = i % 2 ? [high, low] : [low, high];
    kit.near("lineDark").line([point(s, x, a(s)), point(next, x, b(next))], radius * 0.6);
  });
}

function pier(kit: Kit, s: number, far: boolean, solid = false): void {
  const top = height(s) - 10;
  if (top < 3) return;
  const [x, , z] = point(s);
  const [a, , b] = point(s + 1);
  const yaw = Math.atan2(a - x, b - z);
  for (const shape of [kit.near("steelDark"), ...(far ? [kit.far("steelDark")] : [])]) {
    shape.place([x, 0, z], yaw);
    for (const side of [-9, 9])
      shape.walls(rect(side, 0, 3.2, 3.6), { from: 3, to: top, top: false });
    shape.box([0, top - 1, 0], [22, 2, 3], false);
    shape.place();
  }
  const base = kit.near("concrete").place([x, 0, z], yaw);
  for (const side of [-9, 9])
    base.walls(rect(side, 0, 5.4, 7), { from: -4, to: 4, into: rect(side, 0, 4.4, 5.6) });
  base.place();
  if (solid)
    for (const side of [-9, 9]) kit.solid(point(s, side, -height(s) - 4), point(s, side, -9), 4);
}

export const pulaskiSkyway: Model = {
  id: "pulaski-skyway",
  marks: [found.id],
  at,
  bearing: (Math.atan2(tx, -tz) * 180) / Math.PI,
  far: 4200,
  build(kit) {
    for (const x of [-X, X]) {
      // Under the roadway all the way, deeper beside the rivers.
      girder(
        kit,
        x,
        [0, length],
        24,
        () => -9,
        () => -1.6,
        0.45,
        160,
      );
      for (const middle of RIVERS) {
        girder(
          kit,
          x,
          [middle - ARM, middle + ARM],
          14,
          () => -1.6,
          (s) => hump(s - middle),
          0.6,
          42,
        );
        const ss = run(middle - ARM, middle + ARM, 56);
        for (let i = 1; i < ss.length; i++)
          kit.solid(
            point(ss[i - 1]!, x, hump(ss[i - 1]! - middle)),
            point(ss[i]!, x, hump(ss[i]! - middle)),
            1.5,
            4,
          );
      }
    }
    for (const middle of RIVERS) {
      for (const s of run(middle - ARM, middle + ARM, 28)) {
        if (hump(s - middle) < 8) continue;
        kit
          .near("lineDark")
          .line([point(s, -X, hump(s - middle)), point(s, X, hump(s - middle))], 0.3);
      }
      for (const d of [-PIER, PIER]) pier(kit, middle + d, true, true);
    }
    let n = 0;
    for (const s of run(30, length - 30, 68)) {
      if (RIVERS.some((m) => Math.abs(s - m) < PIER + 40)) continue;
      pier(kit, s, n++ % 5 === 0);
    }
    for (const [shape, step] of [
      [kit.near("road"), 20],
      [kit.far("road"), 180],
    ] as const)
      shape.road(
        run(0, length, step).map((s) => point(s, 0, 0.02)),
        20,
        4,
      );
    kit.near("steelDark").bars(
      run(0, length, 20).map((s) => point(s, 0, -0.75)),
      22,
      1.4,
    );
    kit.far("steelDark").bars(
      run(0, length, 180).map((s) => point(s, 0, -0.75)),
      22,
      1.4,
    );
    run(20, length - 20, 48).forEach((s, i) => {
      for (const x of [-10.6, 10.6]) {
        kit.near("lineLampWarm").lamp(point(s, x, 6), 0.2, rank(i, 48));
        if (i % 20 === 0) kit.far("lineLampWarm").lamp(point(s, x, 6), 0.25);
      }
    });
    const ss = run(0, length, 220);
    for (let i = 1; i < ss.length; i++)
      kit.solid(point(ss[i - 1]!, 0, -0.5), point(ss[i]!, 0, -0.5), 23, 3, STAND);
  },
};

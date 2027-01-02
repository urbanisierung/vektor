/** The Eiffel Tower, 1889: 330 m of open iron. By night it is lit from inside in gold; every now and then twenty thousand lamps sparkle. */
import type { Model } from "../kit/model";
import type { Shape, V3 } from "@vektor/shell/shape";
import { type P2, rect } from "@vektor/shell/shape";
import { between, up } from "../kit/parts";

const FOOT = 37.6;
/** Half its width from outside to outside, by height. */
const OUTSIDE: readonly P2[] = [
  [0, 62.5],
  [14, 54],
  [28, 46.4],
  [43, 39.6],
  [57.6, 33.6],
  [72, 28.8],
  [86, 24.9],
  [101, 21.4],
  [115.7, 18.7],
  [135, 15.5],
  [155, 12.9],
  [180, 10.4],
  [205, 8.6],
  [235, 7],
  [276, 5.2],
];
/** Width of a leg. From 180 m on the four are one. */
const LEG: readonly P2[] = [
  [0, 25],
  [57.6, 14.6],
  [115.7, 10.2],
  [180, 10.4],
];
const outside = (h: number): number => between(OUTSIDE, h);
const leg = (h: number): number => between(LEG, h);
const FLOORS = [0, 9.5, 19, 28.5, 38, 47.5, 57.6, 67, 76.5, 86, 96, 106, 115.7] as const;

/** Corners of one leg at a height, clockwise: the outer one first. */
const legAt = (h: number, sx: number, sz: number): V3[] => {
  const [o, i] = [outside(h), outside(h) - leg(h)];
  return [
    [sx * o, h, sz * o],
    [sx * i, h, sz * o],
    [sx * i, h, sz * i],
    [sx * o, h, sz * i],
  ];
};
const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** A bay of lattice between two uprights a-c and b-d: crosses of double bars, a beam over it. */
function bay(line: Shape, a: V3, b: V3, c: V3, d: V3, r: number, fine: boolean): void {
  line.line([c, d], r, 0);
  for (const [p, q] of [
    [a, d],
    [b, c],
  ] as const) {
    if (!fine) {
      line.line([p, q], r, 0);
      continue;
    }
    // Two bars side by side. No rungs between them: a line is never thinner than a pixel, and from the quay they filled the tower up.
    line.line([up(p, r * 2.2), up(q, r * 2.2)], r * 0.55, 0);
    line.line([up(p, -r * 2.2), up(q, -r * 2.2)], r * 0.55, 0);
  }
}

export const eiffel: Model = {
  id: "eiffel",
  marks: [1],
  at: [-2029, FOOT, 382.3],
  bearing: 45,
  far: 1500,
  build(kit) {
    const iron = kit.both("eiffelIron");
    const line = kit.near("lineEiffel");
    // What lies deeper in the tower gets less of the light: without it the lattice is one flat orange.
    const deep = kit.near("lineEiffelDeep");
    const thin = kit.far("lineEiffel");
    // Feet of masonry.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        kit.near("floodStoneMid").walls(rect(sx * 50, sz * 50, 27, 27), {
          from: -3,
          to: 3.6,
          into: rect(sx * 49.6, sz * 49.6, 25, 25),
        });
        for (let k = 1; k < FLOORS.length; k++) {
          const [low, high] = [legAt(FLOORS[k - 1]!, sx, sz), legAt(FLOORS[k]!, sx, sz)];
          for (let c = 0; c < 4; c++) {
            const n = (c + 1) % 4;
            kit.near("eiffelIron").bar(low[c]!, high[c]!, k < 7 ? 1.05 : 0.75);
            if (k % 2 === 0)
              kit
                .far("eiffelIron")
                .bar(legAt(FLOORS[k - 2]!, sx, sz)[c]!, high[c]!, k < 7 ? 1.05 : 0.75);
            bay(
              c === 0 || c === 3 ? line : deep,
              low[c]!,
              low[n]!,
              high[c]!,
              high[n]!,
              k < 7 ? 0.24 : 0.18,
              c === 0 || c === 3,
            );
            if (k % 2 === 0) thin.line([legAt(FLOORS[k - 2]!, sx, sz)[c]!, high[n]!], 0.5, 0);
          }
          // The lifts and stairs inside: darker lines up the middle.
          deep.line([mix(low[0]!, low[2]!, 0.5), mix(high[0]!, high[2]!, 0.5)], 0.45, 0);
        }
      }
    // The upper part: one tapering mast, two crosses wide up to where the legs meet.
    let h = 115.7;
    while (h < 274) {
      const next = Math.min(276, h + Math.max(5.2, outside(h) * 0.72));
      for (let side = 0; side < 4; side++) {
        const turn = (x: number, y: number, z: number): V3 =>
          side === 0 ? [x, y, z] : side === 1 ? [-z, y, x] : side === 2 ? [-x, y, -z] : [z, y, -x];
        const [o, p] = [outside(h), outside(next)];
        iron.bar(turn(o, h, o), turn(p, next, p), 0.8);
        const [i, j] = [h < 180 ? o - leg(h) * 0.85 : 0, next < 180 ? p - leg(next) * 0.85 : 0];
        for (const s of [-1, 1]) {
          bay(
            line,
            turn(s * o, h, o),
            turn(s * i, h, o),
            turn(s * p, next, p),
            turn(s * j, next, p),
            0.16,
            h < 200,
          );
          if (i > 0.8) iron.bar(turn(s * i, h, o), turn(s * j, next, p), 0.45);
        }
        if (i > 0.8 && j > 0.8) line.line([turn(-j, next, p), turn(j, next, p)], 0.16);
        else line.line([turn(0, h, o), turn(0, next, p)], 0.18);
        thin.line([turn(-o, h, o), turn(p, next, p)], 0.35);
      }
      h = next;
    }
    // The great arches under the first floor.
    for (let side = 0; side < 4; side++) {
      const turn = (x: number, y: number, z: number): V3 =>
        side === 0 ? [x, y, z] : side === 1 ? [-z, y, x] : side === 2 ? [-x, y, -z] : [z, y, -x];
      const steps = 28;
      const at = (i: number, r: number): V3 => {
        const a = Math.PI * (0.035 + (0.93 * i) / steps);
        const y = 8 + Math.sin(a) * r * 0.84;
        return turn(Math.cos(a) * r, y, outside(y) - 0.4);
      };
      for (let i = 0; i < steps; i++) {
        kit.near("eiffelIron").bar(at(i, 37.4), at(i + 1, 37.4), 0.7, 0.5);
        iron.bar(at(i, 40.8), at(i + 1, 40.8), 0.9, 0.7);
        deep.line([at(i, 37.4), at(i + 1, 40.8)], 0.14, 0);
        deep.line([at(i + 1, 37.4), at(i, 40.8)], 0.14, 0);
        deep.line([at(i, 37.4), at(i, 40.8)], 0.16, 0);
        // Uprights from the arch to the floor over it.
        const foot = at(i, 40.8);
        if (i % 2 === 0 && foot[1] < 48) line.line([foot, [foot[0], 50, foot[2]]], 0.12, 4);
      }
    }
    // Floors: a deep girder with a lattice, a gallery with arches, a railing.
    for (const [y, half, depth, room] of [
      [57.6, 35.4, 6.6, 5],
      [115.7, 20.5, 4.2, 4.4],
    ] as const) {
      kit
        .both("eiffelIron")
        .walls(rect(0, 0, half * 2, half * 2), { from: y - 0.7, to: y + 0.3, bottom: true });
      kit.both("eiffelIron").walls(rect(0, 0, half * 2 - 1.4, half * 2 - 1.4), {
        from: y - depth,
        to: y - depth + 0.7,
        bottom: true,
      });
      kit.near("lampWarm").walls(rect(0, 0, half * 1.55, half * 1.55), {
        from: y + 0.4,
        to: y + room - 1.2,
        top: false,
      });
      kit.both("eiffelIron").walls(rect(0, 0, half * 1.72, half * 1.72), {
        from: y + room - 0.9,
        to: y + room - 0.3,
        bottom: true,
      });
      const many = Math.round(half / 1.15);
      for (let side = 0; side < 4; side++) {
        const turn = (x: number, h2: number, z: number): V3 =>
          side === 0
            ? [x, h2, z]
            : side === 1
              ? [-z, h2, x]
              : side === 2
                ? [-x, h2, -z]
                : [z, h2, -x];
        for (let i = 0; i < many; i++) {
          const [a, b] = [-half + (2 * half * i) / many, -half + (2 * half * (i + 1)) / many];
          deep.line([turn(a, y - depth, half - 0.7), turn(b, y - 0.6, half)], 0.13, 0);
          deep.line([turn(b, y - depth, half - 0.7), turn(a, y - 0.6, half)], 0.13, 0);
          line.line([turn(a, y - depth, half - 0.7), turn(a, y + 1.5, half)], 0.16, 0);
          if (i % 2 === 0)
            line.line(
              [turn(a * 0.86, y, half * 0.86), turn(a * 0.86, y + room - 0.8, half * 0.86)],
              0.13,
              0,
            );
        }
        line.line([turn(-half, y + 1.5, half), turn(half, y + 1.5, half)], 0.09, 0);
        line.line(
          [turn(-half, y - depth / 2, half - 0.3), turn(half, y - depth / 2, half - 0.3)],
          0.2,
          0,
        );
      }
    }
    // The top: a cabin, a lantern under a dome, the mast.
    iron.walls(rect(0, 0, 17, 17), {
      from: 274,
      to: 276,
      into: rect(0, 0, 18.4, 18.4),
      bottom: true,
    });
    kit.both("lampWarm").walls(rect(0, 0, 14, 14), { from: 276, to: 278.6, top: false });
    iron.walls(rect(0, 0, 16.5, 16.5), { from: 278.6, to: 280 });
    iron.walls(rect(0, 0, 9, 9), { from: 280, to: 288, into: rect(0, 0, 6.5, 6.5) });
    iron.lathe(
      [0, 288, 0],
      [
        [0, 4.6],
        [3, 4.4],
        [5.4, 2.8],
        [6.4, 1.6],
        [10, 1.4],
        [11, 0.6],
      ],
      12,
    );
    iron.bar([0, 298, 0], [0, 314, 0], 1.3);
    kit.both("lineEiffel").line(
      [
        [0, 314, 0],
        [0, 330, 0],
      ],
      0.35,
      0,
    );
    kit.near("lineLampRed").lamp([0, 330, 0], 0.4);
  },
  live(engine, place) {
    // Sparks: small lamps on the outside, a third of them at a time, for a quarter of every minute.
    const count = 420;
    const spots = new Float32Array(count * 3);
    let seed = 7;
    const roll = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < count; i++) {
      const h = 6 + 268 * roll() ** 1.7;
      const [o, w] = [outside(h) + 0.35, h < 180 ? leg(h) : outside(h) * 2];
      const along = (o - w * roll()) * (roll() < 0.5 ? -1 : 1);
      const s = roll() < 0.5 ? -1 : 1;
      const p = place(roll() < 0.5 ? [along, h, s * o] : [s * o, h, along]);
      spots.set(p, i * 3);
    }
    const transforms = engine.createTransforms(count);
    const matrices = new Float32Array(count * 16);
    transforms.write(matrices);
    const r = 0.42;
    engine.addBatch({
      mesh: engine.addMesh({
        // Two crossed slivers seen from all sides: an octahedron.
        vertices: new Float32Array(
          [
            [r, 0, 0],
            [0, 0, -r],
            [-r, 0, 0],
            [0, 0, r],
            [0, r, 0],
            [0, -r, 0],
          ].flatMap(([x, y, z]) => [x!, y!, z!, x! / r, y! / r, z! / r, 0, 0]),
        ),
        indices: new Uint32Array([
          0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3, 5,
        ]),
      }),
      material: engine.addMaterial({ baseColor: [0.5, 0.5, 0.5], emissive: [70, 66, 58] }),
      transforms,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });
    const top = place([0, 291, 0]);
    let [step, dark] = [-1, true];
    return {
      update(_dt, time) {
        // The beam that turns over the city.
        const { beams } = engine;
        beams.count = 0; // Nobody else in this game draws any.
        for (const half of [0, Math.PI]) {
          const a = time * 0.35 + half;
          const o = beams.count * 12;
          if (o + 12 > beams.data.length) break;
          beams.data.set(top, o);
          beams.data[o + 3] = 1.6;
          beams.data[o + 4] = top[0] + Math.cos(a) * 2600;
          beams.data[o + 5] = top[1] + 14;
          beams.data[o + 6] = top[2] + Math.sin(a) * 2600;
          beams.data[o + 7] = 0;
          beams.data[o + 8] = 0.05;
          beams.data[o + 9] = 0.056;
          beams.data[o + 10] = 0.07;
          beams.data[o + 11] = 0;
          beams.count++;
        }
        const on = time % 60 < 16 && engine.environment.lamps > 0.3;
        const now = Math.floor(time * 11);
        if (now === step || (!on && dark)) return;
        step = now;
        dark = !on;
        for (let i = 0; i < count; i++) {
          const size = on && ((i * 7919 + now * 104729) >> 3) % 3 === 0 ? 1 : 0;
          const o = i * 16;
          matrices[o] = matrices[o + 5] = matrices[o + 10] = size;
          matrices[o + 12] = spots[i * 3]!;
          matrices[o + 13] = spots[i * 3 + 1]!;
          matrices[o + 14] = spots[i * 3 + 2]!;
          matrices[o + 15] = 1;
        }
        transforms.write(matrices);
      },
    };
  },
};

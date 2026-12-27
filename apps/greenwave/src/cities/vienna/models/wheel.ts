/** The great wheel in the Prater, 1897: 65 m high, fifteen red wagons between two rims, held by spokes of rope and eight legs of lattice. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";

const AXLE = 34.4;
/** From the axle: the outer ring, the inner one, and where a wagon's middle hangs. */
const [OUTER, INNER, HANG] = [29.6, 25.4, 28.2];
/** From the plane of the wheel to each of its two rims. */
const RIM = 2.3;
const WAGONS = 15;
const TAU = Math.PI * 2;

const at = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, AXLE + Math.sin(a) * r, z];
const ring = (r: number, z: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => at((i / n) * TAU, r, z));

function rims(kit: Kit): void {
  const bays = WAGONS * 4;
  for (const z of [-RIM, RIM]) {
    kit.near("eiffelIron").pipe(ring(OUTER, z, bays), 0.24, 5);
    kit.near("eiffelIron").pipe(ring(INNER, z, bays), 0.18, 5);
    const lattice = kit.near("lineFloodCream");
    for (let i = 0; i < bays; i++) {
      const [a, b, c] = [i, i + 0.5, i + 1].map((k) => (k / bays) * TAU) as [
        number,
        number,
        number,
      ];
      lattice.line([at(a, INNER, z), at(b, OUTER, z), at(c, INNER, z)], 0.07, 1.6);
      if (i % 2 === 0) {
        // The ropes: each second one a little beside the axle, as they cross.
        const lean = i % 4 ? 0.5 : -0.5;
        kit
          .near("lineFloodSteel")
          .line(
            [[Math.cos(a + lean) * 1.1, AXLE + Math.sin(a + lean) * 1.1, z * 1.5], at(a, INNER, z)],
            0.035,
            2.6,
          );
      }
      kit.near("lineLampWarm").lamp(at(a, OUTER + 0.35, z * 1.12), 0.15, 3.1);
    }
  }
  // What ties both rims together.
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * TAU;
    kit.near("eiffelIron").bar(at(a, OUTER, -RIM), at(a, OUTER, RIM), 0.14);
    if (i % 2 === 0) kit.near("eiffelIron").bar(at(a, INNER, -RIM), at(a, INNER, RIM), 0.14);
  }
  // From afar.
  for (const z of [-RIM, RIM]) {
    kit.far("lineEiffel").line(ring(OUTER, z, 45), 0.3);
    kit.far("lineEiffel").line(ring(INNER, z, 45), 0.2);
    for (let i = 0; i < 30; i++)
      kit.far("lineFloodSteel").line([[0, AXLE, z * 1.4], at((i / 30) * TAU, INNER, z)], 0.05, 5);
  }
  for (let i = 0; i < 60; i++)
    kit.far("lineLampWarm").lamp(at((i / 60) * TAU, OUTER + 0.3, 0), 0.2, 3.1);
}

/** Wooden wagons with six windows on each long side, upright wherever they hang. */
function wagons(kit: Kit): void {
  for (let i = 0; i < WAGONS; i++) {
    const [x, y] = at(((i + 0.3) / WAGONS) * TAU, HANG, 0);
    const wood = kit.near("floodRed");
    const [w, d] = [5.2, 3.2];
    wood.box([x, y - 0.95, 0], [w, 1.1, d]);
    wood.box([x, y + 0.98, 0], [w, 0.34, d], false);
    kit.near("warmWindow").box([x, y + 0.2, 0], [w - 0.16, 1.24, d - 0.16], false);
    for (const z of [-d / 2 + 0.05, d / 2 - 0.05])
      for (let k = 0; k <= 6; k++)
        wood.box([x + (k / 6 - 0.5) * (w - 0.18), y + 0.2, z], [0.18, 1.24, 0.12], false);
    for (const side of [-1, 1])
      for (const z of [-0.6, 0.6])
        wood.box([x + side * (w / 2 - 0.05), y + 0.2, z], [0.12, 1.24, 0.16], false);
    // The roof falls to both sides.
    kit.near("floodStoneMid").walls(rect(x, 0, w + 0.5, d + 0.5), {
      from: y + 1.14,
      to: y + 1.62,
      into: rect(x, 0, w - 0.6, 0.5),
      bottom: true,
    });
    kit.near("eiffelIron").bar([x, y + 1.6, -RIM], [x, y + 1.6, RIM], 0.16);
    kit.far("floodRed").box([x, y, 0], [w, 2.9, d]);
  }
}

/** Four legs on each side meet at the axle; a frame of rails and crosses between them. */
function legs(kit: Kit): void {
  for (const side of [-1, 1]) {
    const top = (x: number): V3 => [x, AXLE, side * 4];
    for (const [foot, head] of [
      [-14.5, -0.8],
      [-6.2, -0.4],
      [6.2, 0.4],
      [14.5, 0.8],
    ] as const) {
      const [a, b] = [[foot, 0, side * 9.4] as V3, top(head)];
      const point = (t: number, dx: number): V3 => [
        a[0] + (b[0] - a[0]) * t + dx * (1 - t * 0.6),
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ];
      for (const dx of [-0.55, 0.55])
        kit.near("eiffelIron").bar(point(0, dx), point(1, dx), 0.2, 0.34);
      const steps = 16;
      for (let k = 0; k < steps; k++)
        kit
          .near("lineFloodCream")
          .line(
            [point(k / steps, k % 2 ? 0.55 : -0.55), point((k + 1) / steps, k % 2 ? -0.55 : 0.55)],
            0.05,
            1.8,
          );
      kit.far("eiffelIron").bar(a, b, 0.9, 0.5);
      kit.near("floodStoneMid").box([a[0], 0.6, a[2]], [2.6, 1.2, 2.2]);
    }
    for (const t of [0.34, 0.66]) {
      const x = 14.5 - 13.7 * t;
      const p = (sx: number): V3 => [sx * x, AXLE * t, side * (9.4 - 5.4 * t)];
      kit.near("eiffelIron").bar(p(-1), p(1), 0.24, 0.3);
      kit.far("eiffelIron").bar(p(-1), p(1), 0.4);
    }
  }
  kit.both("eiffelIron").pipe(
    [
      [0, AXLE, -5.2],
      [0, AXLE, 5.2],
    ],
    0.42,
    10,
  );
  for (const z of [-RIM * 1.5, RIM * 1.5])
    kit.near("eiffelIron").pipe(
      [
        [0, AXLE, z - 0.25],
        [0, AXLE, z + 0.25],
      ],
      1.25,
      14,
    );
}

/** The house below it, around the way in. */
function house(kit: Kit): void {
  for (const side of [-1, 1]) {
    const z = side * 13.4;
    kit.both("floodStoneMid").walls(rect(0, z, 46, 6), { from: 0, to: 4.6 });
    kit.near("floodCream").walls(rect(0, z, 47, 7), { from: 4.6, to: 5, bottom: true });
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 3.4;
      for (const s of [-1, 1]) {
        kit.near("warmWindow").box([x, 1.9, z + s * 3], [2.3, 2.9, 0.1]);
        kit.near("floodCream").box([x + 1.7, 2.3, z + s * 3.1], [0.4, 4.6, 0.3], false);
      }
    }
    kit.near("lineLampWarm");
    for (let i = 0; i <= 46; i++)
      kit.near("lineLampWarm").lamp([i - 23, 5.1, z + side * 3.55], 0.07, 1);
  }
}

export const wheel: Model = {
  id: "wheel",
  marks: [5],
  at: [3256.6, 5, -1515.4],
  bearing: 276.4,
  far: 900,
  build(kit) {
    rims(kit);
    wagons(kit);
    legs(kit);
    house(kit);
  },
};

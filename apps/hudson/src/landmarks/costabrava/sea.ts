/** Cap de Creus and the Medes: what the smoothed map lacks of a rocky coast. */
import type { V3 } from "@vektor/shell";
import { crag } from "../cinqueterre/crag";
import { moved } from "../cinqueterre/parts";
import { ERASE, type Kit, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { ISLETS, MEDES, SHORE } from "./sea-data";

const random = (a: number, b: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A square white house with a tower for the lamp in its middle. */
function light(kit: Kit, [x, y, z]: V3, side: number, high: number): void {
  kit.both("white").walls(rect(x, z, side, side), { from: y - 5, to: y + 6 });
  kit.near("castleStone").walls(rect(x, z, side + 0.5, side + 0.5), { from: y - 5, to: y + 1 });
  kit.near("limestone").walls(rect(x, z, side + 0.8, side + 0.8), {
    from: y + 6,
    to: y + 6.6,
    bottom: true,
  });
  kit.both("clayRoof").walls(rect(x, z, side - 1, side - 1), {
    from: y + 6.6,
    to: y + 7.8,
    into: rect(x, z, side * 0.35, side * 0.35),
  });
  kit.both("white").walls(circle(x, z, 2.6, 12), { from: y + 6, to: y + high });
  kit.near("black").walls(circle(x, z, 3.4, 12), { from: y + high, to: y + high + 0.4 });
  kit.both("glass").walls(circle(x, z, 2, 10), { from: y + high + 0.4, to: y + high + 3 });
  kit.both("black").walls(circle(x, z, 2.3, 10), {
    from: y + high + 3,
    to: y + high + 4.6,
    into: circle(x, z, 0.2, 10),
  });
  kit.near("lampWhite").box([x, y + high + 1.7, z], [1.2, 1.6, 1.2]);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let u = -side / 2 + 3; u < side / 2 - 1; u += 4) {
      const out = side / 2 + 0.1;
      const p = (du: number, dy: number): V3 => [
        x + c * out - s * (u + du),
        y + dy,
        z + s * out + c * (u + du),
      ];
      kit.near("glass").facing([p(-0.7, 2), p(0.7, 2), p(0.7, 4.2), p(-0.7, 4.2)], [c, 0, s]);
    }
  }
  kit.solid([x, y, z], [x, y + high + 4, z], side, side, STAND);
}

const CREUS: V3 = [12_000, 0, -13_200];
const capDeCreus: Model = {
  id: "cap-de-creus",
  marks: [1],
  at: CREUS,
  far: 2600,
  build(kit) {
    light(kit, [27, 73, -5], 22, 11);
    // The islets as they are on the map, dark and jagged.
    ISLETS.forEach(([size, outline], i) => {
      crag(kit, {
        outline: moved(CREUS, outline),
        foot: -5,
        top: Math.min(22, 3 + Math.sqrt(size) * 0.45),
        stuff: i % 3 ? "rockSchist" : "rockDark",
        seed: i,
        columns: size > 2000 ? 24 : 10,
        beds: 2,
        rough: size > 2000 ? 7 : 3,
        lean: 0.35,
        loose: size < 2000,
      });
    });
    // Folded rock all along the shore: ridges that lean the same way, out into the water.
    SHORE.forEach(([x, z], i) => {
      for (let k = 0; k < 3; k++) {
        const u = x - CREUS[0] + (random(i, k) - 0.5) * 34;
        const w = z - CREUS[2] + (random(k, i) - 0.5) * 34;
        const high = 5 + random(i, k + 7) * (k === 0 ? 14 : 8);
        ridge(kit, [u, -3, w], 9 + random(i, k + 3) * 13, high, i * 3 + k);
      }
    });
  },
};

/** A tooth of rock, long from west to east-north-east, its crest pushed over to one side. */
function ridge(kit: Kit, [x, y, z]: V3, long: number, high: number, seed: number): void {
  const turn = 0.5 + random(seed, 1) * 0.5;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const p = (u: number, w: number, up: number): V3 => [
    x + u * c - w * s,
    y + up,
    z + u * s + w * c,
  ];
  const foot = [
    p(-long, 0, 0),
    p(-long * 0.4, -long * 0.45, 0),
    p(long * 0.5, -long * 0.38, 0),
    p(long, 0, 0),
    p(long * 0.35, long * 0.5, 0),
    p(-long * 0.55, long * 0.4, 0),
  ];
  const a = p(-long * 0.35, long * 0.16, high * (0.6 + random(seed, 2) * 0.5) + 3);
  const b = p(long * 0.3, long * 0.2, high * (0.6 + random(seed, 3) * 0.5) + 3);
  const crest = [a, a, b, b, b, a];
  const stuff = seed % 4 === 0 ? "rockDark" : "rockSchist";
  const shapes = [kit.near(stuff), ...(seed % 6 === 0 ? [kit.far(stuff)] : [])];
  foot.forEach((q, i) => {
    const r = foot[(i + 1) % 6]!;
    const out: V3 = [(q[0] + r[0]) / 2 - x, long * 0.3, (q[2] + r[2]) / 2 - z];
    for (const shape of shapes) {
      shape.facing([q, r, crest[(i + 1) % 6]!], out);
      shape.facing([q, crest[(i + 1) % 6]!, crest[i]!], out);
    }
  });
}

const MEDA: V3 = [4350, 0, 16_900];
/** Heights in the order of the map's islets from the largest down, and where their walls end. */
const MEDES_HIGH: Readonly<Record<number, number>> = { 0: 68, 1: 36 };
const medes: Model = {
  id: "medes",
  marks: [2],
  at: MEDA,
  far: 3000,
  build(kit) {
    MEDES.forEach(([size, outline], i) => {
      const high = MEDES_HIGH[i] ?? Math.min(48, 6 + Math.sqrt(size) * 0.55);
      const local = moved(MEDA, outline);
      crag(kit, {
        outline: local,
        foot: -8,
        // The great one slopes down to the west, where one lands.
        top: i === 0 ? (x) => Math.min(high, 54 + (x + 90) * 0.14) : high,
        stuff: "rockPale",
        cap: i < 2 ? "foliageOlive" : "rockPale",
        seed: 40 + i,
        columns: i === 0 ? 96 : i === 1 ? 56 : 16,
        beds: i < 2 ? 5 : 3,
        rough: i < 2 ? 14 : 4,
        lean: i < 2 ? 0.07 : 0.35,
        loose: i === 0,
      });
    });
    kit.solid([-200, 20, 20], [250, 20, -20], 220, 50);
    light(kit, [-88, 57, -14], 11, 11);
    // The keepers' old sheds and the path down to the landing.
    kit.both("white").box([-64, 58, 0], [16, 5, 7], false);
    kit.both("clayRoof").box([-64, 60.8, 0], [17, 0.6, 8], false);
    const path: readonly P2[] = [
      [-92, -14],
      [-150, 20],
      [-205, 40],
    ];
    for (let i = 1; i < path.length; i++)
      kit
        .near("limestone")
        .bar(
          [path[i - 1]![0], 58 - (i - 1) * 24, path[i - 1]![1]],
          [path[i]![0], 58 - i * 24, path[i]![1]],
          3,
          1,
        );
    kit.solid([-64, 55, 0], [-64, 63, 0], 16, 8, ERASE | STAND);
  },
};

export const SEA: readonly Model[] = [capDeCreus, medes];

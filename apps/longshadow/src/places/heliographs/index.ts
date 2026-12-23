/** The four heliographs on the hilltops: a stone with a keepers' sign before each, and the light that goes from hill to hill. */
import type { Batch, Engine } from "@vektor/engine";
import { Flag, flag, HELD_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { type Piece, piecesOf, Site, Stock, type Stuff } from "../kit";
import { drawProp } from "../kit/props";
import { luck } from "../kit/ruin";
import { STUFFS } from "../kit/stuffs";

/** `HILLTOPS` and `KEEPERS_SIGN` in crates/longshadow/src/places. */
export const HILLTOPS = 9;
const KEEPERS_SIGN = 64;

type Point = readonly [number, number];
/**
 * What the arms do, from the shoulder over the elbow to the hand, in metres from the hip; the first is on the left as
 * seen. In the order of the plates: hold, let go, I see you, say it again.
 */
const SIGNS: readonly (readonly [Point, Point])[][] = [
  [
    [
      [-0.11, 0.05],
      [-0.12, -0.04],
    ],
    [
      [0.1, 0.32],
      [0.105, 0.46],
    ],
  ],
  [
    [
      [-0.14, 0.31],
      [-0.19, 0.45],
    ],
    [
      [0.14, 0.31],
      [0.19, 0.45],
    ],
  ],
  [
    [
      [-0.11, 0.05],
      [-0.12, -0.04],
    ],
    [
      [0.19, 0.24],
      [0.075, 0.36],
    ],
  ],
  [
    [
      [-0.11, 0.05],
      [-0.06, -0.03],
    ],
    [
      [0.17, 0.2],
      [0.055, 0.285],
    ],
  ],
];
const HAT = 2;

const STUFF: Readonly<Record<string, Stuff>> = {
  ...STUFFS,
  brass: { baseColor: [0.8, 0.56, 0.24], roughness: 0.42, metallic: 1 },
};

/** A figure in raised brass on a dark plate, in a stone that has stood in the wind. */
function sign(site: Site, { at, yaw, size: [w, h, d], style }: Piece): void {
  const of = (stuff: string) => site.stock(stuff, "both").stand(at, yaw);
  of("stone").box([0, h / 2 - 0.15, 0], [w, h + 0.3, d], 1.5, 0.05);
  of("rubble").box([0, 0.02, 0], [w + 0.3, 0.22, d + 0.3], 1.5, 0.05);
  const front = -d / 2;
  const middle = h - 0.5;
  of("iron").box([0, middle, front - 0.005], [w - 0.12, 0.84, 0.02], 1, 0.004);
  const brass = of("brass");
  for (const x of [-1, 1])
    brass.box([x * (w / 2 - 0.08), middle, front - 0.018], [0.02, 0.8, 0.012], 1, 0.003);
  for (const y of [-1, 1])
    brass.box([0, middle + y * 0.4, front - 0.018], [w - 0.14, 0.02, 0.012], 1, 0.003);
  // Seen from the front, right is -x.
  const p = ([x, y]: Point): V3 => [-x, middle - 0.06 + y, front - 0.024];
  const limb = (a: Point, b: Point, wide: number): void =>
    brass.beam(p(a), p(b), 0.026, wide, 1, 0.006, [1, 0, 0]);
  limb([-0.035, 0], [-0.075, -0.29], 0.055);
  limb([0.035, 0], [0.075, -0.29], 0.055);
  brass.beam(p([0, -0.03]), p([0, 0.23]), 0.026, 0.13, 1, 0.01, [1, 0, 0]);
  const head: V3[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    head.push(p([Math.sin(a) * 0.052, 0.3 + Math.cos(a) * 0.058]));
  }
  brass.sheet(head, [1, 0, 0], [0, 1, 0], 1);
  brass.sheet(head.toReversed(), [1, 0, 0], [0, 1, 0], 1);
  const arms = SIGNS[style]!;
  arms.forEach(([elbow, hand], side) => {
    limb([side ? 0.06 : -0.06, 0.2], elbow, 0.04);
    limb(elbow, hand, 0.036);
  });
  if (style === HAT) {
    limb([-0.095, 0.352], [0.095, 0.352], 0.018);
    limb([-0.05, 0.38], [0.05, 0.38], 0.05);
  }
  // Some brass has run down the stone.
  for (let i = 0; i < 3; i++)
    of("bronze").box(
      [(luck(style, i) - 0.5) * (w - 0.2), middle - 0.5, front - 0.002],
      [0.012, 0.12 + 0.1 * luck(style, i, 1), 0.006],
      1,
      0,
    );
}

/** The old mirror of the lighthouse: `LIGHTHOUSE` in map.rs, as high as heliographs.rs has it. */
function lampRoom({ side, spacing, heights }: Valley): V3 {
  const [x, z] = [215, 815];
  const at = (v: number): number => Math.round(v / spacing + (side - 1) / 2);
  return [x, heights[at(z) * side + at(x)]! + 18, z];
}

/** A thin light from one mirror to the next, four-sided, thicker where it ends. */
function beam(from: V3, to: V3): Stock {
  const stock = new Stock(from).stand([0, 0, 0], 0);
  stock.beam(from, to, 0.08, 0.08, 40, 0);
  return stock;
}

export function createHeliographs(engine: Engine, sim: Sim, valley: Valley): Part {
  const pieces = piecesOf(valley, HILLTOPS);
  const stones = pieces.filter((p) => p.kind === KEEPERS_SIGN);
  const feet = pieces.filter((p) => p.kind !== KEEPERS_SIGN);
  feet.forEach((foot, i) => {
    const site = new Site(engine, foot.at, STUFF, 90);
    drawProp(site, foot);
    sign(site, stones[i]!);
    site.finish();
  });

  const heads = feet.map(({ at }): V3 => {
    for (let k = 0; k < valley.held.length; k += HELD_STRIDE) {
      const [x, y, z] = valley.held.subarray(k + 1, k + 4) as unknown as V3;
      if (Math.hypot(x - at[0], z - at[2]) < 0.1) return [x, y, z];
    }
    throw new Error("a heliograph without its mirror");
  });
  const light = engine.addMaterial({
    baseColor: [0, 0, 0],
    emissive: [2.4, 1.9, 1.1],
    roughness: 1,
    opacity: 0.25,
  });
  const beams: Batch[] = heads.map((from, i) => {
    const transforms = engine.createTransforms(1);
    transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...from, 1]));
    const to = heads[i + 1] ?? lampRoom(valley);
    return engine.addBatch({
      mesh: engine.addMesh(beam(from, to).build()),
      material: light,
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });
  });
  return {
    update() {
      for (const [i, batch] of beams.entries()) batch.visible = flag(sim, Flag.HELIOGRAPHS + i);
    },
  };
}

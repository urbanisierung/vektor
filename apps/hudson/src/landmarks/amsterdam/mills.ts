/** Dutch windmills: eight sides on a base or a workshop, and four sails that turn slowly into the south-west wind. */
import type { Engine, Material } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { placed } from "../karlsruhe/parts";
import { ERASE, Kit, type Model } from "../kit/model";
import { circle, rect } from "../kit/shape";
import { type StuffName, STUFFS } from "../kit/stuffs";

/** Local +z of a mill's head looks south-west, where the wind comes from. */
const WIND = -0.75;

export interface Mill {
  /** Relative to its model. */
  at: V3;
  /** Metres of a sail from the axle. */
  sail: number;
  /** Height of the axle. */
  axle: number;
  /** Half the width of the body at its foot, and where its foot is. */
  r: number;
  from: number;
  wall: StuffName;
  /** Brick under the gallery. */
  base?: { r: number; stuff: StuffName };
  /** A long shed around its foot: length, width, eaves, turn. */
  shed?: readonly [number, number, number, number];
  cap?: StuffName;
}

const ringOf = (q: number, w: number, h: number): V3[] => [
  [w, 0, q],
  [w * 0.86, h * 0.55, q],
  [0, h, q],
  [-w * 0.86, h * 0.55, q],
  [-w, 0, q],
];

export function mill(kit: Kit, m: Mill): void {
  const [x, y, z] = m.at;
  const { axle, r, from, wall, cap = "foliageOlive" } = m;
  const top = axle - 1.6;
  const head = r * 0.56;
  const at = (high: number): V3 => [x, y + high, z];
  if (m.base)
    kit.both(m.base.stuff).walls(circle(x, z, m.base.r, 8, Math.PI / 8), {
      from: y - 4,
      to: y + from,
      into: circle(x, z, m.base.r * 0.93, 8, Math.PI / 8),
    });
  if (m.shed) {
    const [long, wide, eaves, turn] = m.shed;
    placed(kit.both("zaanGreen"), [x, y, z], turn, (s) => {
      s.walls(rect(0, 0, long, wide), { from: -3, to: eaves, top: false });
      for (const k of [-1, 1])
        s.facing(
          [
            [k * (long / 2), eaves, -wide / 2],
            [k * (long / 2), eaves, wide / 2],
            [k * (long / 2), eaves + wide * 0.4, 0],
          ],
          [k, 0, 0],
        );
    });
    placed(kit.both("clayRoof"), [x, y, z], turn, (s) => {
      for (const k of [-1, 1])
        s.facing(
          [
            [-long / 2 - 0.5, eaves - 0.3, k * (wide / 2 + 0.5)],
            [long / 2 + 0.5, eaves - 0.3, k * (wide / 2 + 0.5)],
            [long / 2 + 0.5, eaves + wide * 0.4, 0],
            [-long / 2 - 0.5, eaves + wide * 0.4, 0],
          ],
          [0, 1, k],
        );
    });
    placed(kit.near("white"), [x, y, z], turn, (s) => {
      for (const k of [-1, 1]) {
        for (let u = -long / 2 + 2; u < long / 2 - 1; u += 3)
          s.box([u, eaves * 0.5, k * (wide / 2 + 0.03)], [1.1, 1.5, 0.08]);
        s.bar(
          [k * (long / 2 + 0.3), eaves, -wide / 2],
          [k * (long / 2 + 0.3), eaves + wide * 0.4, 0],
          0.15,
          0.35,
        );
        s.bar(
          [k * (long / 2 + 0.3), eaves, wide / 2],
          [k * (long / 2 + 0.3), eaves + wide * 0.4, 0],
          0.15,
          0.35,
        );
      }
    });
  }
  const turn = Math.PI / 8;
  kit.both(wall).walls(circle(x, z, r, 8, turn), {
    from: y + from,
    to: y + top,
    into: circle(x, z, head, 8, turn),
  });
  for (let i = 0; i < 8; i += 2)
    for (const t of [0.15, 0.45, 0.7]) {
      const a = (i * Math.PI) / 4 + Math.PI / 4;
      const out = (r + (head - r) * t) * Math.cos(turn) + 0.08;
      placed(
        kit.near("white"),
        [x + Math.cos(a) * out, y + from + (top - from) * t, z + Math.sin(a) * out],
        -a,
        (s) => s.box([0, 0, 0], [0.14, 1.1, 0.7]),
      );
    }
  // The gallery around it.
  if (from > 3) {
    const deck = circle(x, z, r + 2.6, 8, turn);
    kit.both("planks").walls(deck, { from: y + from - 0.2, to: y + from, bottom: true });
    deck.forEach((a, i) => {
      const b = deck[(i + 1) % 8]!;
      for (const h of [0.55, 1.05])
        kit.near("white").bar([a[0], y + from + h, a[1]], [b[0], y + from + h, b[1]], 0.1);
      kit.near("white").bar([a[0], y + from, a[1]], [a[0], y + from + 1.1, a[1]], 0.14);
      const c = (m.base?.r ?? r) * 0.95;
      const k = Math.PI / 8 + (i * Math.PI) / 4;
      kit
        .near("wood")
        .bar(
          [a[0], y + from - 0.2, a[1]],
          [x + Math.cos(k) * c, y + from - 2.8, z + Math.sin(k) * c],
          0.2,
        );
    });
  }
  // Its head, with the axle and the tail by which it is turned.
  placed(kit.both(cap), at(top), WIND, (s) => {
    const h = head * 1.25;
    s.grid([
      ringOf(-head * 1.3, head * 0.5, h * 0.55),
      ringOf(-head * 0.5, head, h * 0.95),
      ringOf(head * 0.9, head, h),
      ringOf(head * 1.25, head * 0.86, h * 0.92),
    ]);
    s.facing(ringOf(head * 1.25, head * 0.86, h * 0.92), [0, 0, 1]);
    s.facing(ringOf(-head * 1.3, head * 0.5, h * 0.55), [0, 0, -1]);
    s.flat(
      [
        [-head, -head],
        [head, -head],
        [head, head * 1.2],
        [-head, head * 1.2],
      ],
      0,
      false,
    );
  });
  placed(kit.near("white"), at(top), WIND, (s) => {
    for (const k of [-1, 1]) {
      const foot = Math.max(from, 0.4) - top;
      s.bar([k * head * 0.8, 0.4, -head * 0.8], [k * 0.3, foot + 1, -r - 2.2], 0.22);
    }
    s.bar([0, 0.8, -head * 1.2], [0, Math.max(from, 0.4) - top, -r - 2.4], 0.3);
    s.box([0, 1.6, head * 1.25 + 0.2], [1.3, 1.5, 0.3]);
  });
  kit.solid([x, y, z], [x, y + axle + 1, z], r * 1.7, r * 1.7, 3);
  const [fx, fz] = [Math.sin(WIND), Math.cos(WIND)];
  const d = head * 1.25 + 1.2;
  kit.solid(
    [x + fx * d, y + axle - m.sail * 0.7, z + fz * d],
    [x + fx * d, y + axle + m.sail * 0.7, z + fz * d],
    m.sail * 1.4,
    0.8,
    ERASE,
  );
}

/** Four sails one metre long, around z. */
function cross(kit: Kit): void {
  const wood = kit.both("white");
  const cloth = kit.both("sailCloth");
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // u along the sail, v across it, w towards the wind.
    const p = (u: number, v: number, w: number): V3 => [c * u - s * v, s * u + c * v, w];
    wood.bar(p(0, 0, 0), p(1, 0, 0), 0.026, 0.026, true);
    for (const v of [-0.075, -0.14]) wood.bar(p(0.16, v, 0.012), p(0.99, v, 0), 0.008);
    for (let u = 0.16; u <= 1; u += 0.069)
      wood.bar(p(u, 0.035, -0.004), p(u, -0.142, 0.012), 0.008);
    for (const k of [-1, 1] as const)
      cloth.facing(
        [
          p(0.18, -0.01, 0.014 + k * 0.002),
          p(0.98, -0.01, 0.014 + k * 0.002),
          p(0.98, -0.138, 0.002 + k * 0.002),
          p(0.18, -0.138, 0.02 + k * 0.002),
        ],
        [0, 0, k],
      );
  }
  wood.box([0, 0, -0.03], [0.07, 0.07, 0.1]);
}

/** Turns the sails of all mills of one model, a whole round in some nine seconds. */
export const sails =
  (mills: readonly Mill[]): NonNullable<Model["live"]> =>
  (engine: Engine, place): Part => {
    const kit = new Kit();
    cross(kit);
    const transforms = engine.createTransforms(mills.length);
    const matrices = new Float32Array(mills.length * 16);
    const hubs = mills.map((m): V3 => {
      const d = m.r * 0.56 * 1.25 + 0.9;
      return place([m.at[0] + Math.sin(WIND) * d, m.at[1] + m.axle, m.at[2] + Math.cos(WIND) * d]);
    });
    const [cy, sy] = [Math.cos(WIND), Math.sin(WIND)];
    const write = (time: number): void => {
      for (let i = 0; i < mills.length; i++) {
        const size = mills[i]!.sail;
        const a = i * 0.9 + 0.5 - time * (0.62 + (i % 3) * 0.07);
        const [c, s] = [Math.cos(a) * size, Math.sin(a) * size];
        const o = i * 16;
        matrices[o] = c * cy;
        matrices[o + 1] = s;
        matrices[o + 2] = -c * sy;
        matrices[o + 4] = -s * cy;
        matrices[o + 5] = c;
        matrices[o + 6] = s * sy;
        matrices[o + 8] = size * sy;
        matrices[o + 10] = size * cy;
        matrices[o + 12] = hubs[i]![0];
        matrices[o + 13] = hubs[i]![1];
        matrices[o + 14] = hubs[i]![2];
        matrices[o + 15] = 1;
      }
      transforms.write(matrices);
    };
    write(0);
    const instances = Uint32Array.from(mills, (_, i) => i);
    for (const { stuff, vertices, indices } of kit.pieces()) {
      // Both are plain colours, without a picture.
      const look = STUFFS[stuff] as Material;
      engine.addBatch({
        mesh: engine.addMesh({ vertices, indices }),
        material: engine.addMaterial(look),
        transforms,
        instances,
        far: 7000,
      });
    }
    const at = hubs[0]!;
    return {
      update(_dt, time) {
        const eye = engine.camera.position;
        if (Math.hypot(eye[0]! - at[0], eye[2]! - at[2]) < 8000) write(time);
      },
    };
  };

const model = (id: string, mark: number, at: V3, m: Omit<Mill, "at">): Model => {
  const one: Mill = { ...m, at: [0, 0, 0] };
  return { id, marks: [mark], at, far: 2400, build: (kit) => mill(kit, one), live: sails([one]) };
};

const SCHANS: V3 = [1130, 1.3, -9400];
const on = (x: number, z: number): V3 => [x - SCHANS[0], 0, z - SCHANS[2]];
/** From the south: wood, dye, oil, mustard, and the sawmill on its wheel. */
const ZAAN: readonly Mill[] = [
  {
    at: on(775, -9036),
    sail: 10.4,
    axle: 16,
    r: 4.6,
    from: 5.5,
    wall: "thatch",
    base: { r: 5, stuff: "zaanGreen" },
  },
  {
    at: on(1129, -9241),
    sail: 10.2,
    axle: 15.5,
    r: 4.2,
    from: 7,
    wall: "thatch",
    shed: [26, 11, 5, 0.1],
  },
  {
    at: on(1196, -9352),
    sail: 11,
    axle: 16.5,
    r: 3.6,
    from: 5,
    wall: "zaanGreen",
    shed: [22, 7, 4.4, 0.4],
  },
  {
    at: on(1213, -9438),
    sail: 11,
    axle: 17,
    r: 4.6,
    from: 7.5,
    wall: "thatch",
    shed: [30, 11, 5.4, 0.1],
  },
  {
    at: on(1193, -9551),
    sail: 11,
    axle: 17,
    r: 4.5,
    from: 7.5,
    wall: "thatch",
    shed: [28, 11, 5.4, 0.15],
  },
  {
    at: on(1125, -9567),
    sail: 11,
    axle: 18,
    r: 4.8,
    from: 8,
    wall: "zaanGreen",
    shed: [40, 12, 5, 0.3],
  },
  {
    at: on(903, -9778),
    sail: 11,
    axle: 17,
    r: 4.5,
    from: 7.5,
    wall: "thatch",
    shed: [28, 11, 5.4, 0.2],
  },
];
const zaanseSchans: Model = {
  id: "zaanse-schans",
  marks: [11],
  at: SCHANS,
  far: 3000,
  build(kit) {
    for (const m of ZAAN) mill(kit, m);
  },
  live: sails(ZAAN),
};

export const MILLS: readonly Model[] = [
  zaanseSchans,
  model("de-gooyer", 15, [8572, 3.5, 2576], {
    sail: 13.3,
    axle: 23,
    r: 6,
    from: 8.5,
    wall: "thatch",
    base: { r: 6.4, stuff: "brickOld" },
  }),
  model("molen-van-sloten", 16, [-525, 1.3, 5377], {
    sail: 13,
    axle: 18,
    r: 5.8,
    from: 2,
    wall: "thatch",
    base: { r: 6, stuff: "brickOld" },
  }),
  model("de-adriaan", 17, [-10_689, 2.4, 688], {
    sail: 12.5,
    axle: 28,
    r: 5.2,
    from: 12,
    wall: "zaanGreen",
    base: { r: 6.6, stuff: "brickOld" },
  }),
];

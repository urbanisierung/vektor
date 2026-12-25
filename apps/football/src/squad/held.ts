/** What officials hold in the right hand: cards, the assistant's flag, the whistle. */
import type { Batch, Engine, MaterialId, MeshId, Rgb } from "@vektor/engine";
import { ARM, bone } from "@vektor/people";
import { add, cross, Mesher, scale, type V3 } from "@vektor/shell";
import { linear } from "../colour";
import { boneRest, OFFICIAL } from "./body/person";

export const Held = { none: 0, yellow: 1, red: 2, flag: 3, whistle: 4 } as const;

/** Middle of the right palm of somebody who stands in `rest`, three floats per bone. */
export function palmOf(rest: Float32Array): V3 {
  const at = (name: string, c: number): number => rest[bone(name) * 3 + c]!;
  const [x, y, z] = [0, 1, 2].map((c) => (at("handR", c) + at("middle1R", c)) / 2) as [
    number,
    number,
    number,
  ];
  // The palm looks at the thigh.
  return [x - 0.018, y, z];
}

/** The hand's directions: on along the fingers, forwards to the thumb, out of the back of the hand. */
const ALONG: V3 = ARM;
const THUMB: V3 = [0, 0, -1];
const BACK: V3 = cross(THUMB, ALONG);

/** A point `a` metres along the fingers, `t` to the thumb, `b` out of the back, from the palm. */
const at = (a: number, t: number, b = 0): V3 =>
  add(add(scale(ALONG, a), scale(THUMB, t)), scale(BACK, b));

/** Both sides of a flat sheet through `rows` of points. */
function sheet(mesher: Mesher, rows: readonly (readonly V3[])[]): void {
  mesher.grid(rows);
  mesher.grid(rows.map((row) => row.toReversed()));
}

type Part = readonly [Mesher, Rgb, number];

const corners = (t: number): V3[] => [
  at(0.005, t, -0.036),
  at(0.11, t, -0.038),
  at(0.11, t, 0.038),
  at(0.005, t, 0.036),
];

function card(color: Rgb): Part[] {
  const m = new Mesher();
  // Faces ahead, and still does when the arm is straight up.
  m.face(corners(0.001), THUMB);
  m.face(corners(-0.001), scale(THUMB, -1));
  return [[m, color, 0.35]];
}

/** 45 cm of stick from the hand, with 30 by 26 cm of cloth in four checks. */
function flag(): Part[] {
  const stick = new Mesher();
  stick.pipe([at(-0.09, 0), at(0.47, 0)], 0.009, 8);
  const grip = new Mesher();
  grip.pipe([at(-0.095, 0), at(0.07, 0)], 0.014, 8);
  const [yellow, red] = [new Mesher(), new Mesher()];
  const cloth = (a: number, b: number): V3 =>
    // Falls in soft waves away from the stick.
    at(0.47 - a - b * 0.25, Math.sin(b * 24 + a * 9) * 0.018 * (b / 0.3), 0.009 + b);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      sheet(
        (i + j) % 2 ? red : yellow,
        [0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3].map((k) => cloth((i + k / 3) * 0.13, (j + r / 3) * 0.15)),
        ),
      );
  return [
    [stick, linear("#d9dbd6"), 0.3],
    [grip, linear("#17181c"), 0.7],
    [yellow, linear("#ffd816"), 0.75],
    [red, linear("#e0261c"), 0.75],
  ];
}

function whistle(): Part[] {
  const m = new Mesher();
  // A round chamber and a flat mouthpiece.
  m.pipe([at(0.012, -0.013), at(0.012, 0.013)], 0.015, 12);
  m.pipe([at(0.022, 0), at(0.06, 0)], 0.007, 8);
  const cord = new Mesher();
  cord.pipe([at(0.004, 0), at(-0.03, 0.01), at(-0.055, 0)], 0.0022, 5);
  return [
    [m, linear("#14161b"), 0.25],
    [cord, linear("#d8ff3e"), 0.7],
  ];
}

interface Kind {
  mesh: MeshId;
  material: MaterialId;
}
const MADE = new WeakMap<Engine, { palm: string; things: Kind[][] }>();

function thingsFor(engine: Engine, palm: V3): Kind[][] {
  let made = MADE.get(engine);
  if (!made || made.palm !== palm.join()) {
    const things = [card(linear("#ffd60a")), card(linear("#e01f1f")), flag(), whistle()].map(
      (parts) =>
        parts.map(([mesher, baseColor, roughness]) => {
          const { vertices, indices } = mesher.build(40);
          for (let v = 0; v < vertices.length; v += 8)
            for (let c = 0; c < 3; c++) vertices[v + c]! += palm[c]!;
          return {
            mesh: engine.addMesh({ vertices, indices }),
            material: engine.addMaterial({ baseColor, roughness }),
          };
        }),
    );
    made = { palm: palm.join(), things };
    MADE.set(engine, made);
  }
  return made.things;
}

/**
 * One holder of one thing at a time. `rest`: the rest pose whose right hand it sits in; the matrix given to
 * `update` is that hand bone's, from this pose to the world. For somebody of another height pass
 * `boneRest(OFFICIAL, 1)` times their scale.
 */
export function createHeld(engine: Engine, rest: Float32Array = boneRest(OFFICIAL, 1)) {
  const transforms = engine.createTransforms(1);
  const instances = new Uint32Array([0]);
  const things: Batch[][] = thingsFor(engine, palmOf(rest)).map((parts) =>
    parts.map(({ mesh, material }) => {
      const batch = engine.addBatch({ mesh, material, transforms, instances });
      batch.visible = false;
      return batch;
    }),
  );
  const m = new Float32Array(16);
  let shown = 0;
  return {
    update(which: number, matrix: ArrayLike<number>, offset: number): void {
      if (which !== shown) {
        for (let i = 0; i < things.length; i++)
          for (let k = 0; k < things[i]!.length; k++) things[i]![k]!.visible = which === i + 1;
        shown = which;
      }
      if (!which) return;
      for (let i = 0; i < 16; i++) m[i] = matrix[offset + i]!;
      transforms.write(m);
    },
  };
}

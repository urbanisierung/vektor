/** Low-poly shapes of what lives without a purpose, and the things and lanes made of them. */
import type { CrowdLane, CrowdShape, CrowdThing, Rgb } from "@vektor/engine";
import { block, lump, matte, Model, paint, sail } from "@vektor/shell/nature";

/** Order of the things: sheep and cows share a shape and differ by size and tint. */
export const Kind = { sheep: 0, cow: 1, sail: 2, puff: 3 } as const;
const Shape = { beast: 0, boat: 1, puff: 2 } as const;

export const Lane = { sail: 0, smoke: 1, billow: 2, steam: 3 } as const;

const scaled = (shape: CrowdShape, by: number, capacity: number): CrowdShape => {
  const vertices = shape.vertices.slice();
  for (let v = 0; v < vertices.length; v += 8) {
    for (let a = 0; a < 3; a++) vertices[v + a]! *= by;
  }
  return { ...shape, vertices, capacity };
};

const hide = paint(0x2c251f, 230);
const coat = paint(0xffffff, 250, 0, 0, 255);

/** A grazing animal at the size of a cow, 2.3 m long and 1.45 m high, the head down. */
function beast(capacity: number): CrowdShape {
  const model = new Model()
    .part(coat, (m) => {
      lump(m, [-0.15, 1.05, 0], [0.95, 0.46, 0.4], 4);
      lump(m, [-0.65, 1.1, 0], [0.45, 0.4, 0.38], 7);
      block(m, [0.45, 0.85], [0.65, 1.3], 0.15, [0.6, 0.95], 0.2);
      lump(m, [0.95, 0.72, 0], [0.3, 0.24, 0.18], 9);
    })
    .part(hide, (m) => {
      block(m, [1.1, 1.3], [0.48, 0.68], 0.11);
      for (const x of [-0.75, 0.45]) {
        for (const z of [-0.24, 0.24]) {
          block(m, [x - 0.06, x + 0.06], [0, 0.8], 0.06, [x - 0.11, x + 0.11], 0.1, z);
        }
      }
    });
  return model.shape(capacity);
}

/** Smoke and steam. */
const puff = (radius: number, capacity: number): CrowdShape =>
  new Model()
    .part(matte, (m) => {
      lump(m, [0, 0, 0], [radius, radius * 0.75, radius], 1);
      lump(
        m,
        [-radius * 0.7, radius * 0.25, radius * 0.35],
        [radius * 0.7, radius * 0.55, radius * 0.7],
        5,
      );
    })
    .shape(capacity, false, "leaf");

export function shapes(lean: boolean): CrowdShape[] {
  const n = lean ? 0.4 : 1;
  return [
    beast(Math.round(2900 * n)),
    // A river yacht of 10 m.
    scaled(sail(), 0.7, 96),
    puff(0.75, Math.round(7400 * n)),
  ];
}

const one = (shape: number, to: number, tints: readonly Rgb[]): CrowdThing => ({
  levels: [{ shape, to }],
  tints,
});

export const THINGS: readonly CrowdThing[] = [
  one(Shape.beast, 1500, [
    [0.7, 0.66, 0.57],
    [0.62, 0.58, 0.5],
    [0.74, 0.71, 0.64],
  ]),
  one(Shape.beast, 2000, [
    [0.32, 0.21, 0.14],
    [0.14, 0.12, 0.11],
    [0.45, 0.33, 0.21],
  ]),
  one(Shape.boat, 5000, [
    [0.72, 0.72, 0.68],
    [0.4, 0.2, 0.17],
    [0.2, 0.25, 0.33],
  ]),
  one(Shape.puff, 1800, [
    [0.56, 0.57, 0.58],
    [0.48, 0.49, 0.51],
  ]),
];

const lane = (speed: number, gap: number, density: number, thing: number): CrowdLane => ({
  speed,
  gap,
  density,
  stop: 0,
  things: [{ thing, share: 1 }],
});

export const LANES: readonly CrowdLane[] = [
  lane(2.5, 290, 1, Kind.sail),
  lane(1.6, 1.3, 0.55, Kind.puff),
  lane(2.2, 4.2, 0.9, Kind.puff),
  lane(0.7, 3.5, 0.85, Kind.puff),
];

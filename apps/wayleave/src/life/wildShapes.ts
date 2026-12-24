/** Low-poly shapes of what lives without a purpose, and the things and lanes made of them. */
import type { CrowdLane, CrowdShape, CrowdThing, Rgb } from "@vektor/engine";
import { bird, block, lump, matte, Model, paint, sail, twoSided, wake } from "@vektor/shell/nature";

/** Order of the shapes and of the things: one thing a shape. */
export const Kind = {
  bird: 0,
  sail: 1,
  wake: 2,
  sheep: 3,
  cow: 4,
  puff: 5,
  billow: 6,
  balloon: 7,
  flag: 8,
} as const;

export const Lane = { sail: 0, wake: 1, smoke: 2, billow: 3, steam: 4 } as const;

const scaled = (shape: CrowdShape, by: number, capacity: number, lift = 1): CrowdShape => {
  const vertices = shape.vertices.slice();
  for (let v = 0; v < vertices.length; v += 8) {
    for (let a = 0; a < 3; a++) vertices[v + a]! *= a === 1 ? by * lift : by;
  }
  return { ...shape, vertices, capacity };
};

type Mesher = Parameters<Parameters<Model["part"]>[1]>[0];
type V3 = Parameters<Mesher["tri"]>[0];

const hide = paint(0x2c251f, 230);
const wool = paint(0xffffff, 250, 0, 0, 255);

function legs(model: Model, x: number, z: number, high: number, thick: number): Model {
  return model.part(hide, (m) => {
    for (const a of [-x, x]) {
      for (const b of [-z, z]) {
        block(m, [a - thick, a + thick], [0, high], thick, [a - thick, a + thick], thick, b);
      }
    }
  });
}

function sheep(capacity: number): CrowdShape {
  const model = new Model()
    .part(wool, (m) => lump(m, [0, 0.82, 0], [0.82, 0.55, 0.52], 4))
    .part(hide, (m) => lump(m, [0.86, 0.78, 0], [0.28, 0.24, 0.2], 9));
  return legs(model, 0.42, 0.24, 0.45, 0.08).shape(capacity);
}

function cow(capacity: number): CrowdShape {
  const model = new Model()
    .part(wool, (m) => block(m, [-1.15, 0.95], [0.75, 1.65], 0.5, [-1.1, 0.85], 0.42))
    .part(wool, (m) => block(m, [0.9, 1.55], [0.85, 1.4], 0.27, [1.05, 1.5], 0.22))
    .part(hide, (m) => block(m, [1.5, 1.78], [0.85, 1.12], 0.18))
    .part(paint(0xd8cfc0, 220), (m) => block(m, [-0.55, 0.05], [1.2, 1.67], 0.515));
  return legs(model, 0.78, 0.3, 0.78, 0.13).shape(capacity);
}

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

function balloon(): CrowdShape {
  const profile: readonly (readonly [number, number])[] = [
    [3, 1.1],
    [6.5, 4.2],
    [10.5, 7],
    [14.5, 7.6],
    [18, 6],
    [20.4, 2.8],
    [21, 0],
  ];
  const at = (i: number, k: number): V3 => {
    const [y, r] = profile[i]!;
    const a = (k / 12) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const gores = (odd: number) => (m: Mesher) => {
    for (let k = odd; k < 12; k += 2) {
      for (let i = 0; i + 1 < profile.length; i++) {
        const out = at(i, k + 0.5);
        const way: V3 = [out[0], (i - 2) * 2, out[2]];
        m.face(
          i + 2 < profile.length
            ? [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]
            : [at(i, k), at(i, k + 1), at(i + 1, k)],
          way,
        );
      }
    }
  };
  return new Model()
    .part(paint(0xffffff, 160, 0, 40, 255), gores(0), 50)
    .part(paint(0xf3ead2, 160, 0, 40), gores(1), 50)
    .part(paint(0x6a4a28, 230), (m) => block(m, [-1.1, 1.1], [0, 1.4], 1.1))
    .part(paint(0x333333, 200), (m) => {
      for (const x of [-0.9, 0.9]) block(m, [x - 0.06, x + 0.06], [1.4, 3.2], 0.06);
    })
    .shape(16);
}

function flag(): CrowdShape {
  return new Model()
    .part(paint(0xc8ccd0, 120, 150), (m) => block(m, [-0.09, 0.09], [0, 9], 0.09))
    .part(
      paint(0xffffff, 200, 0, 0, 255),
      (m) => {
        const wave = [0, 0.28, -0.12, 0.3];
        for (let i = 0; i < 3; i++) {
          const x = 0.1 + i * 1.1;
          const low: V3 = [x, 6.8 - i * 0.12, wave[i]!];
          const high: V3 = [x, 8.9 - i * 0.08, wave[i]!];
          const nextLow: V3 = [x + 1.1, 6.68 - i * 0.12, wave[i + 1]!];
          const nextHigh: V3 = [x + 1.1, 8.82 - i * 0.08, wave[i + 1]!];
          twoSided(m, low, nextLow, nextHigh);
          twoSided(m, low, nextHigh, high);
        }
      },
      0,
    )
    .shape(128);
}

export function shapes(lean: boolean): CrowdShape[] {
  const n = lean ? 0.4 : 1;
  return [
    scaled(bird(), 2, Math.round(700 * n), 2.5),
    scaled(sail(), 0.8, 96),
    scaled(wake(), 0.22, 96),
    sheep(Math.round(2000 * n)),
    cow(Math.round(900 * n)),
    puff(0.75, Math.round(5000 * n)),
    puff(2.2, Math.round(2400 * n)),
    balloon(),
    flag(),
  ];
}

const one = (shape: number, to: number, tints: readonly Rgb[]): CrowdThing => ({
  levels: [{ shape, to }],
  tints,
});

export const THINGS: readonly CrowdThing[] = [
  one(Kind.bird, 1400, [
    [0.12, 0.12, 0.14],
    [0.85, 0.85, 0.82],
    [0.3, 0.31, 0.34],
  ]),
  one(Kind.sail, 5000, [
    [0.72, 0.72, 0.68],
    [0.4, 0.2, 0.17],
    [0.2, 0.25, 0.33],
  ]),
  // Little lighter than the water: from above it is foam, no paint.
  one(Kind.wake, 1200, [[0.3, 0.42, 0.42]]),
  one(Kind.sheep, 1500, [
    [0.7, 0.66, 0.57],
    [0.62, 0.58, 0.5],
    [0.74, 0.71, 0.64],
  ]),
  one(Kind.cow, 2000, [
    [0.32, 0.21, 0.14],
    [0.14, 0.12, 0.11],
    [0.45, 0.33, 0.21],
  ]),
  one(Kind.puff, 1600, [
    [0.56, 0.57, 0.58],
    [0.48, 0.49, 0.51],
  ]),
  one(Kind.billow, 4000, [
    [0.56, 0.57, 0.58],
    [0.48, 0.49, 0.51],
  ]),
  one(Kind.balloon, 9000, [
    [0.75, 0.08, 0.06],
    [0.95, 0.62, 0.05],
    [0.08, 0.3, 0.65],
    [0.1, 0.45, 0.22],
    [0.55, 0.12, 0.5],
  ]),
  one(Kind.flag, 1200, [
    [0.75, 0.08, 0.07],
    [0.08, 0.2, 0.55],
    [0.95, 0.7, 0.08],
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
  // The wake runs under its boat: the same speed, gap and share of places.
  lane(2.5, 290, 1, Kind.wake),
  lane(1.6, 1.3, 0.55, Kind.puff),
  lane(2.2, 4.2, 0.9, Kind.billow),
  lane(0.7, 3.5, 0.85, Kind.puff),
];

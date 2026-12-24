/**
 * The meshes of the traffic, in the order of `Shape`: invented makes of a European city. Metres, x forward,
 * y up, z right (the doors of public transport), the origin on the ground under the middle. `body` and `matte`
 * take the thing's tint.
 */
import type { CrowdShape } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import {
  block,
  body,
  matte,
  Model,
  paint,
  type Paint,
  pale,
  side,
  steel,
  white,
  type XY,
} from "@vektor/shell/nature";

export const Shape = {
  hatch: 0,
  estate: 1,
  suv: 2,
  van: 3,
  carMid: 4,
  carFar: 5,
  bus: 6,
  tram: 7,
  tramHead: 8,
  longFar: 9,
  truck: 10,
  lorry: 11,
  fireEngine: 12,
  ambulance: 13,
  police: 14,
  refuse: 15,
  plough: 16,
  cyclist: 17,
  walkerA: 18,
  walkerB: 19,
  child: 20,
  sitter: 21,
  dogWalker: 22,
  walkerFar: 23,
  coach: 24,
  lamp: 25,
  shelter: 26,
  vanFar: 27,
} as const;

const glass = paint(0x121a24, 20, 170);
const dark = paint(0x17181b, 190, 30);
const tyre = paint(0x0e0e10, 235);
const hub = paint(0xaeb3b8, 80, 200);
const headLamp = paint(0xfff1d6, 40, 0, 230);
const tailLamp = paint(0xc0140f, 60, 0, 200);
const amber = paint(0xff9a10, 60, 0, 180);
const blueLamp = paint(0x2a62ff, 50, 0, 200);
const sign = paint(0xffb52a, 90, 0, 170);
const plate = paint(0xe4e6e2, 120);
const blue = paint(0x1b3f9a, 110, 40);
const yellow = paint(0xd9e021, 120, 20);
const red = paint(0xb8201a, 110, 40);
const orange = paint(0xe66a10, 110, 40);
// 1, 2 and 3 for metal: the engine picks a tone of skin, hair and trousers for each person.
const skin = paint(0xb98a6c, 190, 1);
const hair = paint(0x33241a, 210, 2);
const trousers = paint(0x14161c, 220, 3);
const shoe = paint(0x1a1412, 200);
const fur = paint(0x7a5630, 230);

type Way = -1 | 1;
const BOTH: readonly Way[] = [-1, 1];

/** A flat panel on a side wall at `z`, facing away from the middle. */
function panel(m: Mesher, [x0, x1]: XY, [y0, y1]: XY, z: number): void {
  m.face(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    [0, 0, z],
  );
}

const panels = (m: Mesher, x: XY, y: XY, half: number): void => {
  for (const w of BOTH) panel(m, x, y, w * half);
};

/** A panel across, at `x` (below) to `x + lean` (above), facing `way` along x. */
function across(m: Mesher, x: number, [y0, y1]: XY, [z0, z1]: XY, way: Way, lean = 0): void {
  m.face(
    [
      [x, y0, z0],
      [x, y0, z1],
      [x + lean, y1, z1],
      [x + lean, y1, z0],
    ],
    [way, lean ? -(lean * way) / (y1 - y0) : 0, 0],
  );
}

/** One on the left, one on the right. */
const pair = (m: Mesher, x: number, y: XY, [from, to]: XY, way: Way): void => {
  across(m, x, y, [from, to], way);
  across(m, x, y, [-to, -from], way);
};

/** A closed box. */
const slab = (m: Mesher, x: XY, y: XY, z: XY): void =>
  m.box(
    [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2],
  );

/** Eight corners around an axle at height `r`, their chords `radius` from it. */
const rim = (x: number, r: number, radius: number, z: number): V3[] =>
  Array.from({ length: 8 }, (_, k): V3 => {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    const c = radius / Math.cos(Math.PI / 8);
    return [x + Math.cos(a) * c, r + Math.sin(a) * c, z];
  });

/** Eight sided wheel standing on the ground, outer face at `way * z`, with its hub. */
function wheel(model: Model, x: number, r: number, z: number, way: Way, wide = 0.24): void {
  model
    .part(tyre, (m) => {
      const [inner, outer] = [rim(x, r, r, way * (z - wide)), rim(x, r, r, way * z)];
      m.face(outer, [0, 0, way]);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        const a = ((i + 1) / 8) * Math.PI * 2;
        m.face([inner[i]!, inner[j]!, outer[j]!, outer[i]!], [Math.cos(a), Math.sin(a), 0]);
      }
    })
    .part(hub, (m) => m.face(rim(x, r, r * 0.56, way * (z + 0.008)), [0, 0, way]));
}

function axles(model: Model, xs: readonly number[], r: number, z: number, wide?: number): void {
  for (const x of xs) for (const w of BOTH) wheel(model, x, r, z, w, wide);
}

/** A station along a body: x, underside, top, half width. From tail to nose. */
type Station = readonly [x: number, low: number, high: number, half: number];

function between(stations: readonly Station[], x: number): Station {
  const i = Math.max(
    1,
    stations.findIndex((s) => s[0] >= x),
  );
  const [a, b] = [stations[i - 1]!, stations[i]!];
  const t = (x - a[0]) / (b[0] - a[0] || 1);
  const mix = (k: 1 | 2 | 3): number => a[k] + (b[k] - a[k]) * t;
  return [x, mix(1), mix(2), mix(3)];
}

const curve = (r: number, k: number, grow: number): XY => {
  const a = (k / 4) * Math.PI;
  return [Math.cos(a) * (r + grow), r + Math.sin(a) * (r + grow)];
};

/**
 * A lofted body with chamfered shoulders and a dark sill, cut out over the wheels, which get a dark band
 * around their arches.
 */
function shell(
  model: Model,
  p: typeof body,
  stations: readonly Station[],
  arches: readonly (readonly [x: number, r: number])[] = [],
  shoulder = 0.09,
  sill = 0.16,
): void {
  const [first, last] = [stations[0]![0], stations.at(-1)![0]];
  const cuts: Station[] = [];
  for (const [x, r] of arches) {
    const edge = r + 0.07;
    for (const e of [-edge - 0.002, edge + 0.002]) cuts.push(between(stations, x + e));
    for (let k = 0; k <= 4; k++) {
      const [dx, y] = curve(r, k, 0.07);
      const s = between(stations, x + dx);
      cuts.push([s[0], Math.max(s[1], k === 0 || k === 4 ? r : y), s[2], s[3]]);
    }
  }
  const inArch = (x: number): boolean => arches.some(([at, r]) => Math.abs(x - at) <= r + 0.071);
  const all = [...stations.filter((s) => !inArch(s[0])), ...cuts]
    .filter((s) => s[0] >= first && s[0] <= last)
    .toSorted((a, b) => a[0] - b[0]);
  const rings = all.map(([x, low, high, half]): V3[] => {
    const waist = Math.min(low + sill, high - shoulder - 0.02);
    return [
      [x, waist, -half],
      [x, high - shoulder, -half],
      [x, high, -(half - shoulder)],
      [x, high, half - shoulder],
      [x, high - shoulder, half],
      [x, waist, half],
      [x, low, half - 0.05],
      [x, low, -(half - 0.05)],
    ];
  });
  model
    .part(
      p,
      (m) => {
        m.grid(rings.map((r) => r.slice(0, 6)));
        m.face(rings[0]!.slice(0, 6), [-1, 0, 0]);
        m.face(rings.at(-1)!.slice(0, 6), [1, 0, 0]);
      },
      50,
    )
    .part(dark, (m) => {
      m.grid(rings.map((r) => [...r.slice(5), r[0]!]));
      for (const [ring, way] of [
        [rings[0]!, -1],
        [rings.at(-1)!, 1],
      ] as const) {
        m.face([ring[0]!, ring[5]!, ring[6]!, ring[7]!], [way, 0, 0]);
      }
      for (const [x, r] of arches) {
        const half = between(stations, x)[3] + 0.006;
        for (const w of BOTH) {
          for (let k = 0; k < 4; k++) {
            const points = [
              curve(r, k, 0.05),
              curve(r, k + 1, 0.05),
              curve(r, k + 1, 0.13),
              curve(r, k, 0.13),
            ].map(([dx, y]): V3 => [x + dx, y, w * half]);
            m.face(points, [0, 0, w]);
          }
        }
      }
    });
}

/** Glasshouse on a shoulder line: x of rear foot, rear roof, front roof, front foot. */
interface Cabin {
  x: readonly [number, number, number, number];
  belt: number;
  roof: number;
  half: number;
  top: number;
  /** x of body coloured pillars between the windows. */
  posts: readonly number[];
}

function cabin(model: Model, roofPaint: typeof body, c: Cabin): void {
  const [a, b, d, e] = c.x;
  const { belt, roof, half, top } = c;
  const zAt = (y: number): number => half + ((top - half) * (y - belt)) / (roof - belt);
  const foot = (x: number, w: Way): V3 => [x, belt, w * half];
  const head = (x: number, w: Way): V3 => [x, roof, w * top];
  const crownRing = (x: number, lift: number, wide: number): V3[] => [
    [x, roof - 0.005, -wide],
    [x, roof + lift, -wide * 0.72],
    [x, roof + lift, wide * 0.72],
    [x, roof - 0.005, wide],
  ];
  model
    .part(
      glass,
      (m) => {
        m.face([foot(e, -1), foot(e, 1), head(d, 1), head(d, -1)], [1, 1, 0]);
        m.face([foot(a, -1), foot(a, 1), head(b, 1), head(b, -1)], [-1, 1, 0]);
        for (const w of BOTH) m.face([foot(a, w), foot(e, w), head(d, w), head(b, w)], [0, 0, w]);
      },
      0,
    )
    .part(
      roofPaint,
      (m) => {
        // Pillars: at both ends along the rake, and upright between.
        const post = (x0: number, x1: number, wide: number, w: Way): void => {
          const at = (x: number, y: number): V3 => [x, y, w * (zAt(y) + 0.008)];
          m.face(
            [at(x0 - wide, belt), at(x0 + wide, belt), at(x1 + wide, roof), at(x1 - wide, roof)],
            [0, 0.2, w],
          );
        };
        for (const w of BOTH) {
          post(e - 0.05, d - 0.02, 0.04, w);
          post(a + 0.1, b + 0.06, 0.09, w);
          for (const x of c.posts) post(x, x, 0.04, w);
        }
      },
      0,
    )
    .part(
      roofPaint,
      (m) => {
        const rings = [
          crownRing(b - 0.03, 0.015, top + 0.012),
          crownRing(b + 0.22, 0.07, top + 0.012),
          crownRing(d - 0.25, 0.07, top + 0.012),
          crownRing(d + 0.03, 0.01, top + 0.012),
        ];
        m.grid(rings);
        m.face(rings[0]!, [-1, 0, 0]);
        m.face(rings[3]!, [1, 0, 0]);
      },
      40,
    );
}

interface Car {
  length: number;
  half: number;
  ride: number;
  r: number;
  /** Height of bonnet at the nose and at the windscreen, and of the tail. */
  nose: number;
  belt: number;
  tail: number;
  cabin: Omit<Cabin, "belt" | "half">;
}

const HATCH: Car = {
  length: 4.1,
  half: 0.89,
  ride: 0.2,
  r: 0.32,
  nose: 0.72,
  belt: 0.95,
  tail: 0.98,
  cabin: { x: [-1.98, -1.62, 0.18, 0.98], roof: 1.42, top: 0.66, posts: [-0.45] },
};
const ESTATE: Car = {
  length: 4.7,
  half: 0.91,
  ride: 0.2,
  r: 0.33,
  nose: 0.7,
  belt: 0.93,
  tail: 0.98,
  cabin: { x: [-2.3, -1.95, 0.22, 1.08], roof: 1.41, top: 0.67, posts: [-0.45, -1.35] },
};
const SUV: Car = {
  length: 4.6,
  half: 0.95,
  ride: 0.27,
  r: 0.39,
  nose: 0.93,
  belt: 1.12,
  tail: 1.14,
  cabin: { x: [-2.2, -1.92, 0.3, 1.02], roof: 1.58, top: 0.73, posts: [-0.4, -1.3] },
};

function car(c: Car, p: typeof body = body): Model {
  const h = c.length / 2;
  const w = c.half;
  const model = new Model();
  const wheels: readonly (readonly [number, number])[] = [
    [-h + 0.78, c.r],
    [h - 0.82, c.r],
  ];
  shell(
    model,
    p,
    [
      [-h, c.ride + 0.2, c.tail - 0.2, w - 0.12],
      [-h + 0.1, c.ride + 0.06, c.tail - 0.02, w - 0.04],
      [-h + 0.45, c.ride, c.tail, w],
      [c.cabin.x[3], c.ride, c.belt, w],
      [h - 0.6, c.ride, c.nose + 0.1, w],
      [h - 0.14, c.ride + 0.02, c.nose, w - 0.07],
      [h, c.ride + 0.18, c.nose - 0.14, w - 0.18],
    ],
    wheels,
  );
  cabin(model, p, { ...c.cabin, belt: c.belt - 0.015, half: w - 0.08 });
  axles(
    model,
    wheels.map((x) => x[0]),
    c.r,
    w - 0.015,
  );
  const front = c.nose - 0.14;
  const rear = c.tail - 0.2;
  const inset = w - 0.18;
  return model
    .part(headLamp, (m) =>
      pair(m, h + 0.006, [front - 0.14, front - 0.03], [0.36, inset - 0.04], 1),
    )
    .part(tailLamp, (m) =>
      pair(m, -h - 0.006, [rear - 0.16, rear - 0.01], [0.44, inset + 0.02], -1),
    )
    .part(dark, (m) => {
      across(m, h + 0.005, [c.ride + 0.2, front - 0.04], [-0.32, 0.32], 1);
      across(m, h + 0.007, [c.ride + 0.18, c.ride + 0.27], [-inset + 0.06, inset - 0.06], 1);
      across(m, -h - 0.005, [c.ride + 0.2, c.ride + 0.3], [-inset + 0.06, inset - 0.06], -1);
      for (const s of BOTH) {
        // Door shut lines and handles.
        for (const x of [c.cabin.x[3] - 0.08, -0.45, -1.32]) {
          panel(m, [x, x + 0.015], [c.ride + 0.2, c.belt - 0.12], s * (w + 0.003));
        }
        for (const x of [-0.3, -1.15])
          panel(m, [x, x + 0.14], [c.belt - 0.2, c.belt - 0.16], s * (w + 0.005));
        slab(
          m,
          [c.cabin.x[3] - 0.2, c.cabin.x[3] - 0.16],
          [c.belt, c.belt + 0.05],
          s > 0 ? [w - 0.1, w + 0.06] : [-w - 0.06, -w + 0.1],
        );
      }
    })
    .part(p, (m) => {
      const x = c.cabin.x[3];
      for (const s of BOTH) m.box([x - 0.19, c.belt + 0.11, s * (w + 0.06)], [0.07, 0.07, 0.08], 0);
    })
    .part(plate, (m) => {
      across(m, h + 0.012, [c.ride + 0.28, c.ride + 0.39], [-0.26, 0.26], 1);
      across(m, -h - 0.012, [rear - 0.25, rear - 0.12], [-0.26, 0.26], -1);
    });
}

const hatch = (): CrowdShape => car(HATCH).shape(2500);
const estate = (): CrowdShape => car(ESTATE).shape(2500);
const suv = (): CrowdShape =>
  car(SUV)
    .part(steel, (m) => {
      for (const z of [-0.6, 0.6]) slab(m, [-1.7, 0.1], [1.62, 1.65], [z - 0.025, z + 0.025]);
    })
    .shape(2500);

function police(): CrowdShape {
  const c = ESTATE;
  const half = c.half + 0.009;
  const model = car(c, white);
  for (let i = 0; i < 8; i++) {
    const x = -1.15 + i * 0.28;
    model
      .part(i % 2 ? yellow : blue, (m) => panels(m, [x, x + 0.28], [0.52, 0.68], half))
      .part(i % 2 ? blue : yellow, (m) => panels(m, [x, x + 0.28], [0.36, 0.52], half));
  }
  return model
    .part(dark, (m) => slab(m, [-0.55, -0.25], [1.46, 1.54], [-0.58, 0.58]))
    .part(blueLamp, (m) => {
      for (const z of [-0.38, 0.38]) slab(m, [-0.54, -0.26], [1.54, 1.63], [z - 0.19, z + 0.19]);
    })
    .shape(60);
}

function van(): CrowdShape {
  const model = new Model();
  const wheels = [-1.75, 1.85] as const;
  shell(
    model,
    body,
    [
      [-2.8, 0.45, 2.34, 0.98],
      [-2.68, 0.34, 2.42, 1],
      [1.2, 0.34, 2.42, 1],
      [1.65, 0.34, 2.3, 1],
      [2.35, 0.34, 1.35, 0.99],
      [2.68, 0.34, 1.12, 0.94],
      [2.8, 0.48, 0.92, 0.84],
    ],
    wheels.map((x) => [x, 0.36] as const),
    0.11,
  );
  axles(model, wheels, 0.36, 0.98);
  return model
    .part(
      glass,
      (m) => {
        m.face(
          [
            [2.34, 1.4, -0.86],
            [2.34, 1.4, 0.86],
            [1.71, 2.25, 0.84],
            [1.71, 2.25, -0.84],
          ],
          [1, 1, 0],
        );
        for (const s of BOTH) {
          m.face(
            [
              [0.95, 1.42, s * 1.006],
              [2.18, 1.42, s * 1.006],
              [1.62, 2.16, s * 1.006],
              [0.95, 2.16, s * 1.006],
            ],
            [0, 0, s],
          );
        }
      },
      0,
    )
    .part(dark, (m) => {
      for (const x of [0.85, -0.5]) panels(m, [x, x + 0.02], [0.55, 2.25], 1.004);
      panels(m, [-2.4, -0.55], [1.42, 1.46], 1.004);
      across(m, -2.806, [0.55, 2.25], [-0.012, 0.012], -1);
      across(m, 2.806, [0.55, 0.78], [-0.5, 0.5], 1);
      for (const s of BOTH) m.box([1.85, 1.5, s * 1.13], [0.07, 0.2, 0.1], 0);
    })
    .part(headLamp, (m) => pair(m, 2.808, [0.78, 0.9], [0.52, 0.8], 1))
    .part(tailLamp, (m) => pair(m, -2.808, [0.8, 1.3], [0.82, 0.93], -1))
    .part(plate, (m) => {
      across(m, 2.812, [0.56, 0.68], [-0.26, 0.26], 1);
      across(m, -2.812, [0.75, 0.88], [-0.26, 0.26], -1);
    })
    .shape(1200);
}

const midArches = (m: Mesher): void => {
  for (const x of [-1.38, 1.38]) {
    for (const s of BOTH) {
      const hex: readonly XY[] = [
        [-0.43, 0.2],
        [-0.28, 0.66],
        [0.28, 0.66],
        [0.43, 0.2],
      ];
      m.face(
        hex.map(([dx, y]): V3 => [x + dx, y, s * 0.894]),
        [0, 0, s],
      );
      m.face(
        [
          [x - 0.3, 0.3, s * 0.9],
          [x - 0.18, 0, s * 0.9],
          [x + 0.18, 0, s * 0.9],
          [x + 0.3, 0.3, s * 0.9],
          [x + 0.15, 0.58, s * 0.9],
          [x - 0.15, 0.58, s * 0.9],
        ],
        [0, 0, s],
      );
    }
  }
};

function carMid(): CrowdShape {
  return new Model()
    .part(body, (m) =>
      side(
        m,
        [
          [-2.15, 0.25],
          [2.1, 0.25],
          [2.2, 0.62],
          [1.95, 0.78],
          [0.95, 0.95],
          [-2.05, 0.98],
          [-2.2, 0.75],
        ],
        0.89,
      ),
    )
    .part(glass, (m) => block(m, [-1.9, 1.02], [0.95, 1.4], 0.82, [-1.45, 0.3], 0.68))
    .part(body, (m) => block(m, [-1.47, 0.32], [1.4, 1.47], 0.69, [-1.3, 0.1], 0.6))
    .part(tyre, midArches)
    .part(headLamp, (m) => pair(m, 2.205, [0.5, 0.62], [0.4, 0.75], 1))
    .part(tailLamp, (m) => pair(m, -2.205, [0.62, 0.76], [0.45, 0.8], -1))
    .shape(9000);
}

const carFar = (): CrowdShape =>
  new Model()
    .part(body, (m) => block(m, [-2.2, 2.2], [0, 0.95], 0.89), 0)
    .part(glass, (m) => block(m, [-1.85, 1], [0.95, 1.45], 0.82, [-1.35, 0.25], 0.66), 0)
    .shape(20000, false);

function bus(): CrowdShape {
  const model = new Model();
  const wheels = [-3.3, 3.55] as const;
  shell(
    model,
    body,
    [
      [-6, 0.45, 2.85, 1.2],
      [-5.82, 0.3, 2.95, 1.27],
      [5.72, 0.3, 2.95, 1.27],
      [5.93, 0.32, 2.88, 1.22],
      [6, 0.45, 2.75, 1.13],
    ],
    wheels.map((x) => [x, 0.48] as const),
    0.14,
  );
  axles(model, wheels, 0.48, 1.255, 0.34);
  return model
    .part(glass, (m) => {
      for (let i = 0; i < 7; i++) {
        const x = -5.6 + i * 1.5;
        panel(m, [x, x + 1.4], [1.3, 2.5], -1.276);
      }
      // The kerb side: windows between three doors, which reach down.
      for (const [x0, x1] of [
        [-5.6, -4.3],
        [-2.6, -1.2],
        [-1.1, 0.3],
        [1.9, 3.2],
        [3.3, 4.6],
      ] as const) {
        panel(m, [x0, x1], [1.3, 2.5], 1.276);
      }
      for (const x of [-4.15, 0.45, 4.7]) {
        for (const dx of [0, 0.56]) panel(m, [x + dx, x + dx + 0.52], [0.5, 2.5], 1.278);
      }
      across(m, 6.006, [1.05, 2.4], [-1.08, 1.08], 1);
      across(m, -6.006, [1.6, 2.4], [-0.95, 0.95], -1);
    })
    .part(dark, (m) => {
      panels(m, [-5.75, 5.7], [2.52, 2.8], 1.279);
      across(m, 6.009, [1.05, 2.4], [-0.015, 0.015], 1);
      across(m, -6.008, [0.65, 1.35], [-0.7, 0.7], -1);
      for (const s of BOTH) m.box([5.92, 2.1, s * 1.36], [0.07, 0.24, 0.07], 0);
    })
    .part(sign, (m) => across(m, 6.01, [2.45, 2.7], [-0.75, 0.75], 1))
    .part(pale, (m) => {
      block(m, [-4.8, -1.8], [2.95, 3.22], 0.95, [-4.65, -1.95], 0.8);
      block(m, [0, 3.4], [2.95, 3.14], 0.85, [0.2, 3.2], 0.7);
    })
    .part(headLamp, (m) => pair(m, 6.01, [0.6, 0.76], [0.66, 1.02], 1))
    .part(tailLamp, (m) => pair(m, -6.01, [0.8, 1.3], [0.92, 1.08], -1))
    .part(plate, (m) => across(m, 6.012, [0.6, 0.74], [-0.26, 0.26], 1))
    .shape(300);
}

/** The folds that join two sections, from `x0` to `x1`. */
function bellows(model: Model, x0: number, x1: number): void {
  const n = 4;
  const rings = Array.from({ length: n + 1 }, (_, i): V3[] => {
    const x = x0 + ((x1 - x0) * i) / n;
    const s = i % 2 ? 0.92 : 1;
    return [
      [x, 0.45, -1.05 * s],
      [x, 3.05 * s, -1.05 * s],
      [x, 3.2 * s, -0.85 * s],
      [x, 3.2 * s, 0.85 * s],
      [x, 3.05 * s, 1.05 * s],
      [x, 0.45, 1.05 * s],
    ];
  });
  model.part(dark, (m) => m.grid(rings), 0);
}

/** Windows, doors, band and running gear of a tram section between `from` and `to`. */
function tramSides(model: Model, from: number, to: number, doors: readonly number[]): void {
  const free = (x0: number, x1: number): boolean =>
    doors.every((d) => x1 < d - 0.7 || x0 > d + 0.7);
  model
    .part(glass, (m) => {
      const n = Math.round((to - from) / 1.2);
      const step = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [from + i * step + 0.05, from + (i + 1) * step - 0.05];
        if (free(x0, x1)) panels(m, [x0, x1], [1.3, 2.6], 1.206);
      }
      for (const d of doors) {
        for (const dx of [-0.64, 0.04]) panels(m, [d + dx, d + dx + 0.6], [0.42, 2.6], 1.208);
      }
    })
    .part(dark, (m) => {
      panels(m, [from, to], [2.68, 2.98], 1.207);
      for (const d of doors) panels(m, [d - 0.7, d + 0.7], [0.36, 2.66], 1.204);
    })
    .part(white, (m) => {
      for (const d of doors) panels(m, [d - 0.04, d + 0.04], [0.42, 2.6], 1.21);
      panels(m, [from, to], [1.14, 1.22], 1.207);
    });
}

/** Skirts with the small wheels showing under them. */
function bogie(model: Model, x: number): void {
  model.part(dark, (m) => slab(m, [x - 1.1, x + 1.1], [0.12, 0.45], [-1.08, 1.08]));
  axles(model, [x - 0.6, x + 0.6], 0.3, 1.12, 0.1);
}

function tram(): CrowdShape {
  const model = new Model();
  shell(
    model,
    body,
    [
      [-4.2, 0.36, 3.3, 1.2],
      [4.2, 0.36, 3.3, 1.2],
    ],
    [],
    0.2,
    0.3,
  );
  bellows(model, -4.5, -4.2);
  bellows(model, 4.2, 4.5);
  tramSides(model, -4.05, 4.05, [-2.2, 2.2]);
  for (const x of [-2.6, 2.6]) bogie(model, x);
  return model
    .part(pale, (m) => {
      for (const x of [-2.2, 2.2])
        block(m, [x - 1.4, x + 1.4], [3.3, 3.55], 0.85, [x - 1.25, x + 1.25], 0.7);
    })
    .shape(300);
}

function tramHead(): CrowdShape {
  const model = new Model();
  shell(
    model,
    body,
    [
      [-4.2, 0.36, 3.3, 1.2],
      [2.8, 0.36, 3.3, 1.2],
      [3.5, 0.36, 3.22, 1.17],
      [4.05, 0.36, 2.95, 1.08],
      [4.35, 0.38, 2.3, 0.92],
      [4.5, 0.48, 1.2, 0.68],
    ],
    [],
    0.2,
    0.3,
  );
  bellows(model, -4.5, -4.2);
  tramSides(model, -4.05, 2.9, [-2.2, 1.4]);
  for (const x of [-2.4, 2.4]) bogie(model, x);
  // The windscreen lies on the slopes of the nose.
  const screen: readonly (readonly [number, number, number])[] = [
    [4.362, 2.25, 0.82],
    [4.072, 2.89, 0.86],
    [3.52, 3.17, 0.9],
  ];
  return model
    .part(
      glass,
      (m) => {
        m.grid(
          screen.map(([x, y, z]): V3[] => [
            [x, y + 0.012, z],
            [x, y + 0.012, -z],
          ]),
        );
        across(m, 4.512, [0.9, 1.16], [-0.5, 0.5], 1);
        m.face(
          [
            [4.51, 1.24, -0.66],
            [4.51, 1.24, 0.66],
            [4.374, 2.22, 0.8],
            [4.374, 2.22, -0.8],
          ],
          [1, 0.2, 0],
        );
        for (const s of BOTH) panel(m, [3, 3.8], [1.3, 2.55], s * 1.19);
      },
      30,
    )
    .part(sign, (m) => across(m, 4.386, [2.02, 2.18], [-0.45, 0.45], 1, -0.035))
    .part(headLamp, (m) => pair(m, 4.515, [0.66, 0.8], [0.34, 0.6], 1))
    .part(pale, (m) => {
      block(m, [-3, -0.4], [3.3, 3.6], 0.85, [-2.85, -0.55], 0.7);
      block(m, [0.6, 2.4], [3.3, 3.48], 0.75, [0.8, 2.2], 0.6);
    })
    .shape(200);
}

const longFar = (): CrowdShape =>
  new Model()
    .part(body, (m) => block(m, [-5, 5], [0.45, 1.5], 1.27), 0)
    .part(glass, (m) => block(m, [-4.95, 4.95], [1.5, 2.5], 1.25), 0)
    .part(body, (m) => block(m, [-4.95, 4.95], [2.5, 3.05], 1.27), 0)
    .part(dark, (m) => block(m, [-4, 4], [0, 0.45], 1.15), 0)
    .shape(3000, false);

const vanFar = (): CrowdShape =>
  new Model()
    .part(body, (m) => block(m, [-2.8, 1.75], [0, 2.42], 1), 0)
    .part(body, (m) => block(m, [1.75, 2.8], [0, 1.25], 0.98), 0)
    .part(glass, (m) => block(m, [1.75, 2.4], [1.25, 2.3], 0.96, [1.75, 1.8], 0.9), 0)
    .shape(4000, false);

/** A forward control cab whose front is at `front`, `high` to its roof. */
function cab(model: Model, p: typeof body, front: number, high: number): void {
  shell(
    model,
    p,
    [
      [front - 2.1, 0.55, high - 0.1, 1.22],
      [front - 1.98, 0.5, high, 1.25],
      [front - 0.45, 0.5, high, 1.25],
      [front - 0.16, 0.5, high - 0.22, 1.24],
      [front, 0.55, high - 0.9, 1.2],
    ],
    [[front - 1, 0.52]],
    0.12,
    0.3,
  );
  const sill = high - 1.25;
  model
    .part(
      glass,
      (m) => {
        m.face(
          [
            [front + 0.012, high - 0.92, -1.06],
            [front + 0.012, high - 0.92, 1.06],
            [front - 0.148, high - 0.22, 1.08],
            [front - 0.148, high - 0.22, -1.08],
          ],
          [1, 0.2, 0],
        );
        across(m, front + 0.008, [sill - 0.05, high - 0.97], [-1.06, 1.06], 1);
        panels(m, [front - 1.2, front - 0.22], [sill, high - 0.35], 1.256);
      },
      0,
    )
    .part(dark, (m) => {
      across(m, front + 0.006, [0.95, sill - 0.22], [-0.7, 0.7], 1);
      panels(m, [front - 1.35, front - 1.32], [0.9, high - 0.3], 1.256);
      for (const s of BOTH) m.box([front - 0.1, sill + 0.35, s * 1.38], [0.06, 0.28, 0.07], 0);
    })
    .part(headLamp, (m) => pair(m, front + 0.008, [0.72, 0.88], [0.75, 1.08], 1))
    .part(plate, (m) => across(m, front + 0.012, [0.64, 0.78], [-0.26, 0.26], 1));
}

/** Frame, rear lamps, mudguards. */
function chassis(model: Model, from: number, to: number): void {
  model
    .part(dark, (m) => {
      slab(m, [from, to], [0.65, 1], [-0.75, 0.75]);
      slab(m, [from, from + 0.1], [0.55, 0.75], [-1.2, 1.2]);
    })
    .part(tailLamp, (m) => pair(m, from - 0.008, [0.58, 0.72], [0.7, 1.1], -1))
    .part(plate, (m) => across(m, from - 0.008, [0.58, 0.72], [-0.26, 0.26], -1));
}

function truck(): CrowdShape {
  const model = new Model();
  cab(model, body, 4, 2.9);
  chassis(model, -4, 2.2);
  axles(model, [3], 0.52, 1.24, 0.34);
  axles(model, [-2.3], 0.52, 1.24, 0.5);
  return model
    .part(pale, (m) => slab(m, [-4, 1.7], [1.12, 3.5], [-1.27, 1.27]))
    .part(body, (m) => panels(m, [-4, 1.7], [1.55, 1.9], 1.276))
    .part(steel, (m) => {
      panels(m, [-4, 1.7], [1.12, 1.22], 1.278);
      for (const z of [-0.62, 0, 0.62]) across(m, -4.008, [1.2, 3.42], [z - 0.02, z + 0.02], -1);
      for (const s of BOTH) slab(m, [-1.4, 1], [0.6, 0.85], s > 0 ? [0.95, 1.18] : [-1.18, -0.95]);
    })
    .shape(900);
}

function lorry(): CrowdShape {
  const model = new Model();
  cab(model, body, 8, 3.3);
  chassis(model, 4.1, 6.2);
  chassis(model, -8, -3.4);
  axles(model, [7], 0.52, 1.24, 0.34);
  axles(model, [4.6], 0.52, 1.24, 0.5);
  axles(model, [-4.4, -5.7, -7], 0.52, 1.24, 0.4);
  return model
    .part(white, (m) => slab(m, [-8, 5.4], [1.25, 3.85], [-1.27, 1.27]))
    .part(body, (m) => {
      panels(m, [-8, 5.4], [1.7, 2.2], 1.276);
      block(m, [6, 7.55], [3.3, 3.75], 1.15, [6, 6.8], 1.05);
    })
    .part(dark, (m) => {
      panels(m, [-8, 5.4], [1.25, 1.36], 1.278);
      for (const s of BOTH) {
        slab(m, [-2.9, 3.2], [0.55, 0.62], s > 0 ? [1.12, 1.18] : [-1.18, -1.12]);
        slab(m, [-0.1, 0.1], [0.55, 1.25], s > 0 ? [0.8, 0.92] : [-0.92, -0.8]);
      }
      for (const z of [-0.62, 0, 0.62]) across(m, -8.008, [1.4, 3.75], [z - 0.02, z + 0.02], -1);
    })
    .shape(700);
}

/** Horizontal ridges of a roller shutter. */
function shutters(model: Model, bays: readonly XY[], y: XY, half: number): void {
  model
    .part(steel, (m) => {
      for (const x of bays) panels(m, x, y, half + 0.006);
    })
    .part(dark, (m) => {
      for (const x of bays) {
        for (let i = 1; i < 6; i++) {
          const at = y[0] + ((y[1] - y[0]) * i) / 6;
          panels(m, x, [at, at + 0.018], half + 0.009);
        }
      }
    });
}

function fireEngine(): CrowdShape {
  const model = new Model();
  cab(model, body, 4.1, 2.95);
  chassis(model, -4.1, 2.2);
  const wheels = [-2.4] as const;
  shell(
    model,
    body,
    [
      [-4.1, 0.6, 2.75, 1.25],
      [1.85, 0.6, 2.75, 1.25],
    ],
    wheels.map((x) => [x, 0.52] as const),
    0.08,
  );
  axles(model, [3.1, -2.4], 0.52, 1.24, 0.36);
  shutters(
    model,
    [
      [-4, -3.15],
      [-1.65, 0],
      [0.1, 1.75],
    ],
    [1.05, 2.55],
    1.25,
  );
  return model
    .part(steel, (m) => {
      for (const z of [-0.45, 0.45]) slab(m, [-4.1, 2.9], [3.08, 3.18], [z - 0.035, z + 0.035]);
      for (let x = -3.9; x < 2.8; x += 0.4) slab(m, [x, x + 0.05], [3.11, 3.15], [-0.42, 0.42]);
      for (const x of [-3.7, 0.9]) slab(m, [x, x + 0.12], [2.75, 3.1], [-0.5, 0.5]);
    })
    .part(white, (m) => panels(m, [-4.1, 1.85], [0.92, 1.01], 1.256))
    .part(yellow, (m) => across(m, -4.108, [0.95, 1.15], [-1.1, 1.1], -1))
    .part(blueLamp, (m) => {
      for (const z of [-0.85, 0.85]) slab(m, [3.3, 3.6], [2.95, 3.14], [z - 0.2, z + 0.2]);
      pair(m, -4.108, [2.4, 2.6], [0.85, 1.05], -1);
    })
    .shape(60);
}

function ambulance(): CrowdShape {
  const model = new Model();
  const wheels = [-1.8, 1.95] as const;
  shell(
    model,
    white,
    [
      [1.0, 0.36, 2.3, 1],
      [1.75, 0.36, 2.25, 1],
      [2.45, 0.36, 1.35, 0.99],
      [2.83, 0.36, 1.12, 0.94],
      [2.95, 0.48, 0.92, 0.84],
    ],
    [[wheels[1], 0.36]],
    0.11,
  );
  shell(
    model,
    white,
    [
      [-2.95, 0.45, 2.66, 1.1],
      [1.1, 0.45, 2.66, 1.1],
    ],
    [[wheels[0], 0.36]],
    0.12,
  );
  axles(model, wheels, 0.36, 1.02);
  for (let i = 0; i < 8; i++) {
    const x = -2.9 + i * 0.5;
    model
      .part(i % 2 ? yellow : red, (m) => panels(m, [x, x + 0.5], [1.05, 1.3], 1.107))
      .part(i % 2 ? red : yellow, (m) => panels(m, [x, x + 0.5], [0.8, 1.05], 1.107));
  }
  return model
    .part(
      glass,
      (m) => {
        m.face(
          [
            [2.44, 1.4, -0.86],
            [2.44, 1.4, 0.86],
            [1.8, 2.22, 0.84],
            [1.8, 2.22, -0.84],
          ],
          [1, 1, 0],
        );
        for (const s of BOTH) panel(m, [1.15, 1.85], [1.45, 2.1], s * 1.006);
        panel(m, [-0.5, 0.5], [1.6, 2.2], 1.108);
        pair(m, -2.958, [1.6, 2.2], [0.15, 0.7], -1);
      },
      0,
    )
    .part(red, (m) => {
      for (const s of BOTH) {
        panel(m, [-1.62, -1.38], [1.5, 2.3], s * 1.11);
        panel(m, [-1.9, -1.1], [1.78, 2.02], s * 1.112);
      }
    })
    .part(blueLamp, (m) => {
      for (const z of [-0.75, 0.75]) slab(m, [0.7, 1.0], [2.66, 2.8], [z - 0.2, z + 0.2]);
      for (const z of [-0.9, 0.9]) slab(m, [-2.9, -2.7], [2.66, 2.78], [z - 0.1, z + 0.1]);
    })
    .part(headLamp, (m) => pair(m, 2.958, [0.78, 0.9], [0.52, 0.8], 1))
    .part(tailLamp, (m) => pair(m, -2.958, [0.75, 1.2], [0.9, 1.05], -1))
    .part(plate, (m) => across(m, -2.958, [0.62, 0.75], [-0.26, 0.26], -1))
    .shape(60);
}

function refuse(): CrowdShape {
  const model = new Model();
  cab(model, body, 4.1, 2.95);
  chassis(model, -3.5, 2.2);
  axles(model, [3.1], 0.52, 1.24, 0.34);
  axles(model, [-0.9, -2.3], 0.52, 1.24, 0.45);
  return model
    .part(
      body,
      (m) =>
        side(
          m,
          [
            [-2.7, 1.1],
            [1.7, 1.1],
            [1.85, 1.5],
            [1.85, 2.9],
            [1.55, 3.25],
            [0.9, 3.4],
            [-1.9, 3.4],
            [-2.55, 3.22],
            [-2.7, 2.9],
          ],
          1.26,
        ),
      35,
    )
    .part(steel, (m) => {
      for (const x of [-1.6, -0.5, 0.6]) panels(m, [x, x + 0.09], [1.2, 3.25], 1.267);
    })
    .part(dark, (m) => {
      // The rear loader: hopper and lifting arms.
      side(
        m,
        [
          [-4.1, 0.85],
          [-2.7, 0.7],
          [-2.7, 3],
          [-3.4, 2.85],
          [-4.1, 1.7],
        ],
        1.2,
      );
      for (const z of [-0.8, 0.8]) slab(m, [-4.2, -4.08], [0.6, 1.8], [z - 0.07, z + 0.07]);
    })
    .part(yellow, (m) => {
      pair(m, -4.21, [0.7, 1.5], [0.74, 0.86], -1);
      panels(m, [-2.7, 1.7], [1.14, 1.3], 1.268);
    })
    .part(amber, (m) => {
      slab(m, [2.6, 2.9], [2.95, 3.12], [-0.6, -0.3]);
      slab(m, [2.6, 2.9], [2.95, 3.12], [0.3, 0.6]);
    })
    .shape(60);
}

/** x of the cutting edge of the plough blade at `z`. */
const lip = (z: number): number => 3.55 - z * 0.24 + 0.335;

function plough(): CrowdShape {
  const model = new Model();
  cab(model, orange, 2.9, 2.95);
  chassis(model, -3.6, 1);
  axles(model, [1.9], 0.52, 1.24, 0.34);
  axles(model, [-2], 0.52, 1.24, 0.5);
  // The blade: a curved plate, angled to throw the snow to the kerb.
  const profile: readonly XY[] = [
    [0.32, 0.04],
    [0.08, 0.45],
    [0.06, 0.85],
    [0.24, 1.18],
  ];
  const sheet = (m: Mesher, back: number): void => {
    const rows = [-1.6, 0, 1.6].map((z) =>
      profile.map(([x, y]): V3 => [3.55 - z * 0.24 + x - back, y, z]),
    );
    m.grid(back ? rows.toReversed() : rows);
  };
  return model
    .part(orange, (m) => sheet(m, 0), 50)
    .part(dark, (m) => {
      sheet(m, 0.04);
      slab(m, [2.9, 3.65], [0.55, 0.75], [-0.5, 0.5]);
    })
    .part(steel, (m) => {
      for (let i = 0; i < 8; i++) {
        const z = -1.6 + i * 0.4;
        m.face(
          [
            [lip(z), 0.02, z],
            [lip(z + 0.4), 0.02, z + 0.4],
            [lip(z + 0.4), 0.16, z + 0.4],
            [lip(z), 0.16, z],
          ],
          [1, 0, 0],
        );
      }
    })
    .part(orange, (m) => block(m, [-3, 0], [1.6, 2.6], 0.75, [-3.4, 0.4], 1.25))
    .part(dark, (m) => {
      block(m, [-3, 0], [1, 1.6], 0.75);
      slab(m, [-3.4, 0.4], [2.6, 2.68], [-1.25, 1.25]);
      slab(m, [-3.95, -3.55], [0.55, 0.65], [-0.3, 0.3]);
      slab(m, [-3.7, -3.55], [0.6, 1.3], [-0.1, 0.1]);
    })
    .part(amber, (m) => {
      for (const z of [-0.8, 0.8]) slab(m, [1.8, 2.1], [2.95, 3.14], [z - 0.15, z + 0.15]);
    })
    .shape(40);
}

/** Point, half width across, half width the other way. */
type Joint = readonly [V3, number, number?];

const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A round, tapering limb or trunk through joints, closed at the ends asked for. */
function tube(
  m: Mesher,
  joints: readonly Joint[],
  sides: number,
  caps: "" | "start" | "end" | "both" = "",
): void {
  const [a, b] = [joints[0]![0], joints.at(-1)![0]];
  const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const ref: V3 = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const k = ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2];
  const u = unit([ref[0] - d[0] * k, ref[1] - d[1] * k, ref[2] - d[2] * k]);
  const v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const rings = joints.map(([p, ru, rv = ru]) =>
    Array.from({ length: sides }, (_, i): V3 => {
      const t = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(t) * ru, Math.sin(t) * rv];
      return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
    }),
  );
  m.grid(rings, true);
  if (caps === "start" || caps === "both") m.face(rings[0]!, [-d[0], -d[1], -d[2]]);
  if (caps === "end" || caps === "both") m.face(rings.at(-1)!, d);
}

interface Pose {
  hip: V3;
  chest: V3;
  head: V3;
  /** Knee and ankle of the left and the right leg; elbow and hand of the arms. */
  legs: readonly [readonly [V3, V3], readonly [V3, V3]];
  arms: readonly [readonly [V3, V3], readonly [V3, V3]];
  size?: number;
  /** Corners around trunk and head. */
  round?: number;
  /** Feet point this way from the ankle. */
  toe?: number;
  /** In a coat, and with long hair. */
  coat?: boolean;
}

function shoeOn(m: Mesher, a: V3, toe: number, s: number): void {
  const k = 0.05 * s;
  m.face(
    [
      [a[0] - 0.07 * toe, a[1] - 0.07 * s, a[2] - k],
      [a[0] + 0.17 * toe, a[1] - 0.07 * s, a[2] - k],
      [a[0] + 0.04 * toe, a[1] + 0.03 * s, a[2]],
    ],
    [0, 0, -1],
  );
  m.face(
    [
      [a[0] - 0.07 * toe, a[1] - 0.07 * s, a[2] + k],
      [a[0] + 0.17 * toe, a[1] - 0.07 * s, a[2] + k],
      [a[0] + 0.04 * toe, a[1] + 0.03 * s, a[2]],
    ],
    [0, 0, 1],
  );
  m.face(
    [
      [a[0] + 0.17 * toe, a[1] - 0.07 * s, a[2] - k],
      [a[0] + 0.17 * toe, a[1] - 0.07 * s, a[2] + k],
      [a[0] + 0.04 * toe, a[1] + 0.03 * s, a[2]],
    ],
    [1, 1, 0],
  );
  m.face(
    [
      [a[0] - 0.07 * toe, a[1] - 0.07 * s, a[2] - k],
      [a[0] - 0.07 * toe, a[1] - 0.07 * s, a[2] + k],
      [a[0] + 0.04 * toe, a[1] + 0.03 * s, a[2]],
    ],
    [-1, 1, 0],
  );
}

function person(model: Model, q: Pose, walks = false): Model {
  const s = q.size ?? 1;
  const n = q.round ?? 8;
  /** A paint for a limb that the engine lets swing: 1 and 2 legs, 3 and 4 arms. */
  const limb = (p: Paint, which: number): Paint =>
    walks ? { ...p, look: (p.look | (which << 24) | (Math.round(s * 16) << 27)) >>> 0 } : p;
  const [h, c, top] = [q.hip, q.chest, q.head];
  const up = (p: V3, y: number, x = 0): V3 => [p[0] + x, p[1] + y * s, p[2]];
  model.part(
    matte,
    (m) => {
      tube(
        m,
        [
          ...(q.coat ? [[up(h, -0.3), 0.17 * s, 0.13 * s] as const] : []),
          [h, 0.15 * s, 0.1 * s],
          [[(h[0] + c[0]) / 2, (h[1] + c[1]) / 2, c[2]], 0.15 * s, 0.1 * s],
          [c, 0.21 * s, 0.12 * s],
          [up(c, 0.1), 0.19 * s, 0.09 * s],
          [up(c, 0.15), 0.07 * s, 0.06 * s],
        ],
        n,
        "start",
      );
    },
    60,
  );
  q.arms.forEach(([elbow, hand], i) => {
    const w = i ? 1 : -1;
    const on = (k: number): V3 => [
      elbow[0] + (hand[0] - elbow[0]) * k,
      elbow[1] + (hand[1] - elbow[1]) * k,
      elbow[2] + (hand[2] - elbow[2]) * k,
    ];
    model
      .part(
        limb(matte, 3 + i),
        (m) =>
          tube(
            m,
            [
              [[c[0], c[1] + 0.05 * s, c[2] + w * 0.18 * s], 0.066 * s],
              [elbow, 0.047 * s],
              [on(0.8), 0.035 * s],
            ],
            4,
            "start",
          ),
        60,
      )
      .part(
        limb(skin, 3 + i),
        (m) =>
          tube(
            m,
            [
              [on(0.78), 0.032 * s],
              [hand, 0.026 * s],
            ],
            3,
            "end",
          ),
        60,
      );
  });
  q.legs.forEach(([knee, ankle], i) => {
    const w = i ? 1 : -1;
    model
      .part(
        limb(trousers, 1 + i),
        (m) =>
          tube(
            m,
            [
              [[h[0], h[1] + 0.05 * s, h[2] + w * 0.085 * s], 0.085 * s],
              [knee, 0.062 * s],
              [ankle, 0.043 * s],
            ],
            5,
          ),
        60,
      )
      .part(limb(shoe, 1 + i), (m) => shoeOn(m, ankle, (q.toe ?? 1) * s, s), 0);
  });
  model
    .part(
      skin,
      (m) => {
        tube(
          m,
          [
            [up(top, -0.14), 0.045 * s],
            [up(top, -0.08), 0.07 * s, 0.075 * s],
            [top, 0.095 * s, 0.105 * s],
            [up(top, 0.075), 0.075 * s, 0.09 * s],
            [up(top, 0.11), 0.02 * s],
          ],
          n,
        );
      },
      60,
    )
    .part(
      hair,
      (m) =>
        tube(
          m,
          [
            ...(q.coat ? [[up(top, -0.2, -0.07 * s), 0.05 * s, 0.09 * s] as const] : []),
            [up(top, -0.03, -0.035 * s), 0.1 * s, 0.085 * s],
            [up(top, 0.07, -0.012 * s), 0.095 * s, 0.11 * s],
            [up(top, 0.125, -0.008 * s), 0.04 * s, 0.05 * s],
          ],
          n - 2,
          "end",
        ),
      60,
    );
  return model;
}

/** An adult on foot: `k` is how far the feet are apart, `lead` which leg is ahead. */
function stride(x: number, k: number, lead: -1 | 1, size = 1, round?: number): Pose {
  const p = (px: number, y: number, z = 0): V3 => [x + px * size, y * size, z * size];
  const leg = (way: number, w: number): readonly [V3, V3] => [
    p(way * k * 0.55 + 0.03, 0.51, w * 0.09),
    p(way * k, way > 0 ? 0.07 : 0.11, w * 0.1),
  ];
  const arm = (way: number, w: number): readonly [V3, V3] => [
    p(way * k * 0.45, 1.13, w * 0.235),
    p(way * k * 0.85 + 0.05, 0.86, w * 0.24),
  ];
  return {
    hip: p(0, 0.92),
    chest: p(0.02, 1.37),
    head: p(0.04, 1.65),
    legs: [leg(-lead, -1), leg(lead, 1)],
    arms: [arm(lead, -1), arm(-lead, 1)],
    size,
    ...(round ? { round } : {}),
  };
}

const walkerA = (): CrowdShape => person(new Model(), stride(0, 0.05, 1), true).shape(6000);
const walkerB = (): CrowdShape =>
  person(new Model(), { ...stride(0, 0.03, -1, 0.97, 7), coat: true }, true).shape(6000);
const child = (): CrowdShape => person(new Model(), stride(0, 0.04, 1, 0.68, 6), true).shape(800);

const sittingLeg = (z: number): readonly [V3, V3] => [
  [0.3, 0.52, z],
  [0.34, 0.07, z],
];

const sittingArm = (w: number): readonly [V3, V3] => [
  [-0.06, 0.76, w * 0.25],
  [0.18, 0.62, w * 0.14],
];

function sitter(): CrowdShape {
  return person(new Model(), {
    hip: [-0.17, 0.53, 0],
    chest: [-0.2, 0.98, 0],
    head: [-0.17, 1.26, 0],
    legs: [sittingLeg(-0.11), sittingLeg(0.11)],
    arms: [sittingArm(-1), sittingArm(1)],
    round: 7,
  }).shape(1500, false);
}

function dogWalker(): CrowdShape {
  const q = stride(-0.6, 0.05, 1, 1, 7);
  const model = person(
    new Model(),
    {
      ...q,
      arms: [
        q.arms[0],
        [
          [-0.42, 1.14, 0.265],
          [-0.22, 0.95, 0.24],
        ],
      ],
    },
    true,
  );
  return model
    .part(
      fur,
      (m) => {
        tube(
          m,
          [
            [[0.35, 0.4, 0.16], 0.08],
            [[0.55, 0.39, 0.16], 0.09],
            [[0.75, 0.43, 0.16], 0.1],
          ],
          6,
          "both",
        );
        tube(
          m,
          [
            [[0.72, 0.46, 0.16], 0.06],
            [[0.82, 0.6, 0.16], 0.065],
            [[0.94, 0.57, 0.16], 0.028],
          ],
          5,
          "both",
        );
        for (const [x, foot] of [
          [0.37, 0.3],
          [0.45, 0.47],
          [0.68, 0.64],
          [0.74, 0.82],
        ] as const) {
          const z = x === 0.37 || x === 0.68 ? 0.11 : 0.21;
          tube(
            m,
            [
              [[x, 0.38, z], 0.032],
              [[foot, 0.008, z], 0.022],
            ],
            3,
            "end",
          );
        }
        tube(
          m,
          [
            [[0.37, 0.43, 0.16], 0.025],
            [[0.22, 0.6, 0.16], 0.008],
          ],
          3,
        );
      },
      60,
    )
    .part(
      red,
      (m) =>
        tube(
          m,
          [
            [[-0.22, 0.95, 0.24], 0.008],
            [[0.73, 0.5, 0.17], 0.008],
          ],
          3,
        ),
      60,
    )
    .shape(300);
}

const bar = (m: Mesher, a: V3, b: V3, radius = 0.017): void =>
  tube(
    m,
    [
      [a, radius],
      [b, radius],
    ],
    3,
  );

/** Corner `i` of ten on a bicycle wheel. */
const spoke = (x: number, y: number, i: number, radius: number, z: number): V3 => {
  const a = (i / 10) * Math.PI * 2;
  return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z];
};

function cyclist(): CrowdShape {
  const [r, rear, front] = [0.34, -0.53, 0.53];
  const model = new Model().part(
    tyre,
    (m) => {
      for (const x of [rear, front]) {
        for (const w of BOTH) {
          for (let i = 0; i < 10; i++) {
            m.face(
              [
                spoke(x, r, i, r - 0.045, w * 0.018),
                spoke(x, r, i, r, w * 0.018),
                spoke(x, r, i + 1, r, w * 0.018),
                spoke(x, r, i + 1, r - 0.045, w * 0.018),
              ],
              [0, 0, w],
            );
          }
        }
      }
    },
    0,
  );
  const crank: V3 = [-0.08, 0.32, 0];
  const saddle: V3 = [-0.24, 0.86, 0];
  const headTube: V3 = [0.36, 0.88, 0];
  model.part(
    body,
    (m) => {
      bar(m, crank, saddle);
      bar(m, crank, headTube);
      bar(m, [-0.22, 0.79, 0], headTube);
      bar(m, [rear, r, 0], crank);
      bar(m, [rear, r, 0], [-0.22, 0.8, 0]);
      bar(m, [front, r, 0], headTube);
    },
    0,
  );
  model.part(
    dark,
    (m) => {
      bar(m, headTube, [0.38, 1.03, 0]);
      bar(m, [0.38, 1.03, -0.24], [0.38, 1.03, 0.24]);
      slab(m, [-0.34, -0.14], [0.86, 0.9], [-0.05, 0.05]);
      bar(m, [-0.08, 0.18, -0.09], [-0.08, 0.46, 0.09]);
    },
    0,
  );
  return person(model, {
    hip: [-0.22, 0.96, 0],
    chest: [0.08, 1.33, 0],
    head: [0.22, 1.56, 0],
    legs: [
      [
        [0.1, 0.63, -0.11],
        [-0.08, 0.26, -0.13],
      ],
      [
        [0.19, 0.88, 0.11],
        [-0.04, 0.54, 0.13],
      ],
    ],
    arms: [
      [
        [0.2, 1.12, -0.25],
        [0.38, 1.04, -0.21],
      ],
      [
        [0.2, 1.12, 0.25],
        [0.38, 1.04, 0.21],
      ],
    ],
    round: 6,
    toe: 0.8,
  })
    .part(headLamp, (m) => across(m, 0.42, [0.92, 0.97], [-0.03, 0.03], 1))
    .part(tailLamp, (m) => across(m, -0.36, [0.8, 0.85], [-0.03, 0.03], -1))
    .shape(1500, false);
}

const walkerFar = (): CrowdShape =>
  new Model()
    .part(trousers, (m) => block(m, [-0.16, 0.16], [0, 0.88], 0.14, [-0.1, 0.1], 0.14), 0)
    .part(matte, (m) => block(m, [-0.13, 0.13], [0.8, 1.48], 0.25, [-0.1, 0.1], 0.16), 0)
    .part(skin, (m) => block(m, [-0.08, 0.13], [1.48, 1.66], 0.09), 0)
    .part(hair, (m) => block(m, [-0.12, 0.09], [1.6, 1.76], 0.11, [-0.09, 0.05], 0.08), 0)
    .shape(12000, false);

function coach(): CrowdShape {
  const model = new Model();
  shell(
    model,
    pale,
    [
      [-8.75, 1.15, 3.55, 1.3],
      [-8.45, 1.0, 3.8, 1.4],
      [8.45, 1.0, 3.8, 1.4],
      [8.75, 1.15, 3.55, 1.3],
    ],
    [],
    0.35,
    0.25,
  );
  for (const x of [-6.2, 6.2]) axles(model, [x - 1.2, x + 1.2], 0.46, 1.1, 0.14);
  return model
    .part(glass, (m) => {
      for (let i = 0; i < 8; i++) {
        const x = -6.2 + i * 1.55;
        panels(m, [x + 0.08, x + 1.47], [2.15, 3], 1.406);
      }
      for (const x of [-7.6, 7.6]) panels(m, [x - 0.3, x + 0.3], [2.1, 3], 1.41);
    })
    .part(body, (m) => {
      panels(m, [-8.45, 8.45], [1.55, 1.85], 1.406);
      for (const x of [-7.6, 7.6]) panels(m, [x - 0.55, x + 0.55], [1.15, 3.15], 1.408);
    })
    .part(dark, (m) => {
      for (const x of [-6.2, 6.2]) slab(m, [x - 1.9, x + 1.9], [0.35, 1], [-0.95, 0.95]);
      slab(m, [-2.6, 2.6], [0.55, 1], [-1.15, 1.15]);
      for (const w of BOTH) slab(m, w > 0 ? [8.75, 9] : [-9, -8.75], [1.2, 3.25], [-0.85, 0.85]);
    })
    .part(pale, (m) => block(m, [-7.4, 7.4], [3.8, 4], 0.95, [-7.2, 7.2], 0.75))
    .shape(200);
}

function lamp(): CrowdShape {
  return new Model()
    .part(
      paint(0xffffff, 255, 0, 255),
      (m) =>
        m.face(
          [
            [-1, -1, 0],
            [1, -1, 0],
            [1, 1, 0],
            [-1, 1, 0],
          ],
          [0, 0, 1],
        ),
      0,
    )
    .shape(60000, false, "lamp");
}

/** A stop: a glass shelter with a bench, and the sign at the front. The road lies towards -z. */
function shelter(): CrowdShape {
  return new Model()
    .part(dark, (m) => {
      for (const x of [-2, 2]) for (const z of [-0.55, 0.62]) m.box([x, 1.2, z], [0.04, 1.2, 0.04]);
      m.box([0, 2.44, 0], [2.25, 0.06, 0.85]);
      m.box([3.1, 1.35, -0.7], [0.035, 1.35, 0.035]);
    })
    .part(paint(0x9fb4bb, 30, 60), (m) => {
      m.box([0, 1.25, 0.64], [1.94, 0.95, 0.012]);
      m.box([-2, 1.25, 0.03], [0.012, 0.95, 0.52]);
    })
    .part(paint(0x8a6a45, 190), (m) => m.box([0, 0.46, 0.36], [1.5, 0.035, 0.19]))
    .part(body, (m) => m.box([3.1, 2.55, -0.7], [0.03, 0.28, 0.28]))
    .part(sign, (m) => m.box([1.4, 2.2, -0.6], [0.45, 0.11, 0.03]))
    .shape(400);
}

const MAKERS: Record<keyof typeof Shape, () => CrowdShape> = {
  hatch,
  estate,
  suv,
  van,
  carMid,
  carFar,
  bus,
  tram,
  tramHead,
  longFar,
  truck,
  lorry,
  fireEngine,
  ambulance,
  police,
  refuse,
  plough,
  cyclist,
  walkerA,
  walkerB,
  child,
  sitter,
  dogWalker,
  walkerFar,
  coach,
  lamp,
  shelter,
  vanFar,
};

/** People, whose shadows a small screen does not show. */
const PEOPLE: ReadonlySet<string> = new Set(["walkerA", "walkerB", "child", "dogWalker"]);

/** `lean`: for small devices, with room for fewer. */
export function buildShapes(lean = false): CrowdShape[] {
  return (Object.keys(Shape) as (keyof typeof Shape)[]).map((name) => {
    const shape = MAKERS[name]();
    if (!lean) return shape;
    const capacity = Math.max(Math.round(shape.capacity * 0.35), Math.min(shape.capacity, 60));
    return PEOPLE.has(name) ? { ...shape, capacity, castsShadow: false } : { ...shape, capacity };
  });
}

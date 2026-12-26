/** Cars, caravans and camper vans. */
import {
  CLOTH,
  PAINT,
  WHITE,
  DARK,
  TYRE,
  GLASS,
  STEEL,
  HEAD,
  TAIL,
  wheel,
  type Builder,
  type P,
  type Skin,
} from "./field-mesh";

const CARAVAN_SIDE: readonly (readonly [number, number])[] = [
  [-2.3, 0.55],
  [2.0, 0.55],
  [2.25, 1.0],
  [2.1, 2.1],
  [1.6, 2.5],
  [-2.0, 2.5],
  [-2.35, 2.15],
  [-2.4, 0.9],
];

export function caravan(b: Builder): void {
  b.extrude(CARAVAN_SIDE, 1.12, WHITE);
  for (const s of [-1, 1]) {
    const z = s * 1.132;
    b.face(
      [
        [-2.3, 1.05, z],
        [2.2, 1.05, z],
        [2.2, 1.22, z],
        [-2.3, 1.22, z],
      ],
      [0, 0, s],
      CLOTH,
    );
    for (const [x0, x1] of [
      [-1.8, -0.8],
      [0.6, 1.6],
    ] as const)
      b.face(
        [
          [x0, 1.45, z],
          [x1, 1.45, z],
          [x1, 2.0, z],
          [x0, 2.0, z],
        ],
        [0, 0, s],
        GLASS,
      );
    wheel(b, -0.3, s * 1.15, s, 0.34);
  }
  b.face(
    [
      [-0.4, 0.62, 1.134],
      [0.2, 0.62, 1.134],
      [0.2, 2.1, 1.134],
      [-0.4, 2.1, 1.134],
    ],
    [0, 0, 1],
    STEEL,
  );
  b.face(
    [
      [2.19, 1.45, -0.8],
      [2.19, 1.45, 0.8],
      [2.14, 1.9, 0.8],
      [2.14, 1.9, -0.8],
    ],
    [1, 0, 0],
    GLASS,
  );
  for (const s of [-1, 1]) b.stick([2.0, 0.6, s * 0.5], [3.0, 0.5, 0], 0.03, DARK);
  b.stick([2.85, 0, 0], [2.85, 0.55, 0], 0.03, STEEL);
  b.box([-0.9, 2.5, -0.35], [-0.2, 2.62, 0.35], STEEL);
}

const CAMPER_SIDE: readonly (readonly [number, number])[] = [
  [-2.95, 0.55],
  [2.55, 0.55],
  [2.95, 0.75],
  [2.9, 1.25],
  [2.3, 1.45],
  [1.85, 2.2],
  [2.65, 2.3],
  [2.65, 2.75],
  [2.2, 2.95],
  [-2.95, 2.95],
];

export function camper(b: Builder): void {
  b.extrude(CAMPER_SIDE, 1.1, WHITE, [
    [0, 1, 2, 3, 4, 5, 9],
    [5, 6, 7, 8, 9],
  ]);
  // Windscreen on the slant under the bed over the cab.
  b.face(
    [
      [2.3, 1.49, -0.95],
      [2.3, 1.49, 0.95],
      [1.9, 2.15, 0.95],
      [1.9, 2.15, -0.95],
    ],
    [1, 0.6, 0],
    GLASS,
  );
  for (const s of [-1, 1]) {
    const z = s * 1.112;
    const flat = (x0: number, y0: number, x1: number, y1: number, what: Skin): void =>
      b.face(
        [
          [x0, y0, z],
          [x1, y0, z],
          [x1, y1, z],
          [x0, y1, z],
        ],
        [0, 0, s],
        what,
      );
    b.face(
      [
        [1.0, 1.45, z],
        [2.2, 1.45, z],
        [1.8, 2.1, z],
        [1.0, 2.1, z],
      ],
      [0, 0, s],
      GLASS,
    );
    flat(-2.3, 1.7, -1.3, 2.25, GLASS);
    flat(-0.5, 1.7, 0.4, 2.25, GLASS);
    flat(-2.9, 1.15, 2.4, 1.3, CLOTH);
    for (const x of [-1.8, 2.05]) wheel(b, x, s * 1.13, s, 0.36);
  }
  for (const s of [-1, 1]) {
    b.face(
      [
        [2.97, 0.85, s * 0.6],
        [2.97, 0.85, s * 0.95],
        [2.96, 1.1, s * 0.95],
        [2.96, 1.1, s * 0.6],
      ],
      [1, 0, 0],
      HEAD,
    );
    b.face(
      [
        [-2.962, 0.8, s * 0.75],
        [-2.962, 0.8, s * 1],
        [-2.962, 1.2, s * 1],
        [-2.962, 1.2, s * 0.75],
      ],
      [-1, 0, 0],
      TAIL,
    );
  }
  b.box([-1.6, 2.95, -0.4], [-0.8, 3.08, 0.4], STEEL);
}

export interface Car {
  /** Nose and tail. */
  front: number;
  rear: number;
  half: number;
  /** Height of the belt under the windows and of the roof. */
  belt: number;
  roof: number;
  /** x of the windscreen's foot, then of the roof's two ends, then of the foot of the rear window. */
  screen: number;
  top: readonly [number, number];
  tail: number;
  axles: readonly [number, number];
}
export const ESTATE: Car = {
  front: 2.35,
  rear: -2.35,
  half: 0.92,
  belt: 0.95,
  roof: 1.48,
  screen: 0.95,
  top: [0.35, -1.85],
  tail: -2.28,
  axles: [1.45, -1.4],
};
export const HATCH: Car = {
  front: 2.05,
  rear: -2.05,
  half: 0.9,
  belt: 0.96,
  roof: 1.5,
  screen: 0.85,
  top: [0.2, -1.25],
  tail: -1.95,
  axles: [1.3, -1.25],
};
export const VAN: Car = {
  front: 2.45,
  rear: -2.45,
  half: 0.97,
  belt: 1.15,
  roof: 2.0,
  screen: 1.65,
  top: [1.05, -2.35],
  tail: -2.42,
  axles: [1.55, -1.45],
};

/** The greenhouse narrows towards the roof by this much a side. */
const TUCK = 0.14;

/** Glass all round between belt and roof, a painted roof on it. */
function cabin(b: Builder, c: Car, glass: Skin, roof: Skin): void {
  const low = c.half - 0.04;
  const high = c.half - TUCK;
  const y = c.roof - 0.07;
  const [a, d] = c.top;
  b.face(
    [
      [c.screen, c.belt, -low],
      [c.screen, c.belt, low],
      [a, y, high],
      [a, y, -high],
    ],
    [1, 1, 0],
    glass,
  );
  b.face(
    [
      [c.tail, c.belt, -low],
      [c.tail, c.belt, low],
      [d, y, high],
      [d, y, -high],
    ],
    [-1, 0.5, 0],
    glass,
  );
  for (const s of [-1, 1])
    b.face(
      [
        [c.screen, c.belt, s * low],
        [c.tail, c.belt, s * low],
        [d, y, s * high],
        [a, y, s * high],
      ],
      [0, 0.2, s],
      glass,
    );
  b.face(
    [
      [a, c.roof, -high],
      [d, c.roof, -high],
      [d, c.roof, high],
      [a, c.roof, high],
    ],
    [0, 1, 0],
    roof,
  );
  b.face(
    [
      [a, y, -high],
      [a, y, high],
      [a, c.roof, high],
      [a, c.roof, -high],
    ],
    [1, 0, 0],
    roof,
  );
  b.face(
    [
      [d, y, -high],
      [d, y, high],
      [d, c.roof, high],
      [d, c.roof, -high],
    ],
    [-1, 0, 0],
    roof,
  );
  for (const s of [-1, 1])
    b.face(
      [
        [a, y, s * high],
        [d, y, s * high],
        [d, c.roof, s * high],
        [a, c.roof, s * high],
      ],
      [0, 0, s],
      roof,
    );
}

export function car(b: Builder, c: Car): void {
  const { front, rear, half, belt } = c;
  b.extrude(
    [
      [rear, 0.38],
      [front - 0.12, 0.3],
      [front, 0.45],
      [front - 0.06, 0.72],
      [c.screen, belt],
      [c.tail, belt],
      [rear, belt - 0.2],
    ],
    half,
    PAINT,
  );
  cabin(b, c, GLASS, PAINT);
  for (const s of [-1, 1]) {
    // The post between the doors.
    const x = (c.top[0] + c.top[1]) / 2 + 0.15;
    const post: P[] = [
      [x - 0.06, belt, s * (half - 0.028)],
      [x + 0.06, belt, s * (half - 0.028)],
      [x + 0.06, c.roof - 0.07, s * (half - TUCK + 0.012)],
      [x - 0.06, c.roof - 0.07, s * (half - TUCK + 0.012)],
    ];
    b.face(post, [0, 0, s], PAINT);
    for (const axle of c.axles) wheel(b, axle, s * (half + 0.025), s, 0.33);
    const z0 = s * (half - 0.45);
    const z1 = s * (half - 0.08);
    b.face(
      [
        [front - 0.022, 0.55, z0],
        [front - 0.022, 0.55, z1],
        [front - 0.052, 0.68, z1],
        [front - 0.052, 0.68, z0],
      ],
      [1, 0.2, 0],
      HEAD,
    );
    b.face(
      [
        [rear - 0.012, 0.6, z0],
        [rear - 0.012, 0.6, z1],
        [rear - 0.012, 0.74, z1],
        [rear - 0.012, 0.74, z0],
      ],
      [-1, 0, 0],
      TAIL,
    );
  }
  b.face(
    [
      [front + 0.008, 0.36, -0.5],
      [front + 0.008, 0.36, 0.5],
      [front - 0.015, 0.5, 0.5],
      [front - 0.015, 0.5, -0.5],
    ],
    [1, 0, 0],
    DARK,
  );
  b.face(
    [
      [rear - 0.012, 0.4, -0.28],
      [rear - 0.012, 0.4, 0.28],
      [rear - 0.012, 0.55, 0.28],
      [rear - 0.012, 0.55, -0.28],
    ],
    [-1, 0, 0],
    WHITE,
  );
}

/** The same outline from far: body, greenhouse and a slab of wheel at each axle. */
export function carFar(b: Builder, c: Car): void {
  b.box([c.rear, 0.32, -c.half], [c.front, c.belt, c.half], PAINT);
  cabin(b, c, GLASS, PAINT);
  for (const x of c.axles)
    for (const s of [-1, 1]) {
      const z = s * (c.half + 0.015);
      b.face(
        [
          [x - 0.3, 0, z],
          [x + 0.3, 0, z],
          [x + 0.3, 0.55, z],
          [x - 0.3, 0.55, z],
        ],
        [0, 0, s],
        TYRE,
      );
    }
}

export const caravanFar = (b: Builder): void => {
  b.box([-2.35, 0.55, -1.12], [2.2, 2.5, 1.12], WHITE);
  for (const s of [-1, 1])
    b.face(
      [
        [-0.7, 0, s * 1.13],
        [0.1, 0, s * 1.13],
        [0.1, 0.6, s * 1.13],
        [-0.7, 0.6, s * 1.13],
      ],
      [0, 0, s],
      TYRE,
    );
};

export const camperFar = (b: Builder): void => {
  b.box([-2.95, 0.55, -1.1], [1.85, 2.95, 1.1], WHITE);
  b.box([1.85, 0.55, -1.1], [2.9, 1.5, 1.1], WHITE);
  for (const s of [-1, 1])
    for (const x of [-1.8, 2.05])
      b.face(
        [
          [x - 0.35, 0, s * 1.11],
          [x + 0.35, 0, s * 1.11],
          [x + 0.35, 0.6, s * 1.11],
          [x - 0.35, 0.6, s * 1.11],
        ],
        [0, 0, s],
        TYRE,
      );
};

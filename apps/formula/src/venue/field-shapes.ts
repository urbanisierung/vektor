/** What spectators bring, as the crowd draws it: the things of a camp here, the vehicles in field-cars.ts. */
import {
  CLOTH,
  WHITE,
  DARK,
  RIM,
  STEEL,
  make,
  type Builder,
  type P,
  type Mesh,
  type Skin,
} from "./field-mesh";
import {
  camper,
  camperFar,
  car,
  caravan,
  caravanFar,
  carFar,
  ESTATE,
  HATCH,
  VAN,
} from "./field-cars";
import { Kind } from "./field-place";

function chair(b: Builder): void {
  // Seat and back of cloth on two crossed pairs of legs.
  b.sheet(
    [
      [-0.2, 0.42, -0.25],
      [0.22, 0.42, -0.25],
      [0.22, 0.42, 0.25],
      [-0.2, 0.42, 0.25],
    ],
    [0, 1, 0],
    CLOTH,
  );
  b.sheet(
    [
      [-0.2, 0.46, -0.25],
      [-0.34, 0.92, -0.25],
      [-0.34, 0.92, 0.25],
      [-0.2, 0.46, 0.25],
    ],
    [1, 0.3, 0],
    CLOTH,
  );
  for (const z of [-0.27, 0.27]) {
    b.stick([-0.25, 0, z], [0.22, 0.46, z], 0.018, DARK);
    b.stick([0.25, 0, z], [-0.34, 0.92, z], 0.018, DARK);
    b.sheet(
      [
        [-0.24, 0.62, z - 0.03],
        [0.2, 0.62, z - 0.03],
        [0.2, 0.62, z + 0.03],
        [-0.24, 0.62, z + 0.03],
      ],
      [0, 1, 0],
      DARK,
    );
  }
}

/** Corner i of a parasol's eight. */
const rim = (i: number): P => {
  const a = (i / 8) * Math.PI * 2;
  return [Math.cos(a) * 1.1, 1.85, Math.sin(a) * 1.1];
};

function parasol(b: Builder): void {
  const top: P = [0, 2.2, 0];
  for (let i = 0; i < 8; i++) {
    const what = i % 2 ? WHITE : CLOTH;
    b.face([rim(i), rim(i + 1), top], [0, 1, 0], what);
    b.face([rim(i), rim(i + 1), top], [0, -1, 0], what);
  }
  b.stick([0, 0, 0], [0, 2.16, 0], 0.025, STEEL);
  b.stick([0, 2.14, 0], [0, 2.3, 0], 0.02, DARK);
}

/** Half axes 1.5 along x and 1.2 along z, 1.45 high. */
function dome(b: Builder, sides: number, rings: readonly (readonly [number, number])[]): void {
  const at = (i: number, [y, r]: readonly [number, number]): P => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * 1.5 * r, y, Math.sin(a) * 1.2 * r];
  };
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < sides; i++) {
      const [low, high] = [rings[k]!, rings[k + 1]!];
      const out = at(i + 0.5, [0.7, 1]);
      const corners = [at(i, low), at(i + 1, low), at(i + 1, high), at(i, high)];
      b.face(high[1] ? corners : corners.slice(0, 3), out, CLOTH);
    }
}

const domeNear = (b: Builder): void => {
  dome(b, 10, [
    [-0.25, 1],
    [0.55, 0.93],
    [1.1, 0.67],
    [1.4, 0.3],
    [1.48, 0],
  ]);
  // The door, proud of the skin.
  b.face(
    [
      [1.52, 0.02, -0.4],
      [1.52, 0.02, 0.4],
      [1.3, 0.85, 0],
    ],
    [1, 0.3, 0],
    DARK,
  );
};

const ARCH: readonly (readonly [number, number])[] = [
  [-1.2, -0.25],
  [-1.14, 0.75],
  [-0.75, 1.38],
  [0, 1.6],
  [0.75, 1.38],
  [1.14, 0.75],
  [1.2, -0.25],
];

function tunnel(
  b: Builder,
  arch: typeof ARCH,
  parts: readonly (readonly [number, number, Skin])[],
): void {
  for (const [x0, x1, what] of parts)
    for (let i = 0; i < arch.length - 1; i++) {
      const [z, y] = arch[i]!;
      const [w, v] = arch[i + 1]!;
      b.face(
        [
          [x0, y, z],
          [x1, y, z],
          [x1, v, w],
          [x0, v, w],
        ],
        [0, (y + v) / 2 - 0.4, (z + w) / 2],
        what,
      );
    }
  for (const [x, s] of [
    [parts[0]![0], -1],
    [parts.at(-1)![1], 1],
  ] as const)
    b.face(
      arch.map(([z, y]): P => [x, y, z]),
      [s, 0, 0],
      CLOTH,
    );
}

const tunnelNear = (b: Builder): void => {
  tunnel(b, ARCH, [
    [-2.1, -0.2, CLOTH],
    [-0.2, 0.5, DARK],
    [0.5, 2.1, CLOTH],
  ]);
  b.face(
    [
      [2.112, 0.02, -0.5],
      [2.112, 0.02, 0.5],
      [2.112, 1.2, 0],
    ],
    [1, 0, 0],
    DARK,
  );
};

function pavilion(b: Builder, far: boolean): void {
  const corners: readonly (readonly [number, number])[] = [
    [1.5, 1.5],
    [-1.5, 1.5],
    [-1.5, -1.5],
    [1.5, -1.5],
  ];
  const top: P = [0, 2.85, 0];
  for (let i = 0; i < 4; i++) {
    const [x, z] = corners[i]!;
    const [u, w] = corners[(i + 1) % 4]!;
    const roof: P[] = [[x, 2.15, z], [u, 2.15, w], top];
    b.face(roof, [x + u, 2, z + w], CLOTH);
    if (far) {
      // From far a leg is one strip that looks out of its corner.
      const [a, c] = [x * 0.06, z * 0.06];
      b.face(
        [
          [x - c / 2, 0, z + a / 2],
          [x + c / 2, 0, z - a / 2],
          [x + c / 2, 2.15, z - a / 2],
          [x - c / 2, 2.15, z + a / 2],
        ],
        [x, 0, z],
        STEEL,
      );
      continue;
    }
    b.face(roof, [-x - u, -2, -z - w], CLOTH);
    b.sheet(
      [
        [x, 1.93, z],
        [u, 1.93, w],
        [u, 2.15, w],
        [x, 2.15, z],
      ],
      [x + u, 0, z + w],
      WHITE,
    );
    b.stick([x, -0.2, z], [x, 2.15, z], 0.03, STEEL);
  }
}

function flag(b: Builder): void {
  b.stick([0, -0.3, 0], [0, 5, 0], 0.035, STEEL);
  b.box([-0.05, 5, -0.05], [0.05, 5.08, 0.05], RIM);
  // The cloth hangs out to the right in two waves.
  b.sheet(
    [
      [0, 4.0, 0.03],
      [0.14, 3.9, 0.55],
      [0.14, 4.8, 0.55],
      [0, 4.95, 0.03],
    ],
    [1, 0, 0],
    CLOTH,
  );
  b.sheet(
    [
      [0.14, 3.9, 0.55],
      [-0.04, 3.75, 1.05],
      [-0.04, 4.6, 1.05],
      [0.14, 4.8, 0.55],
    ],
    [1, 0, 0],
    CLOTH,
  );
}

/** By `Kind`: the near shape and, for what is seen far off, a simpler one. */
export function fieldShapes(): readonly (readonly Mesh[])[] {
  const shapes: Mesh[][] = [];
  const put = (kind: number, ...draw: ((b: Builder) => void)[]): void => {
    shapes[kind] = draw.map(make);
  };
  put(Kind.chair, chair);
  put(Kind.parasol, parasol);
  put(Kind.dome, domeNear, (b) =>
    dome(b, 6, [
      [-0.25, 1],
      [0.9, 0.75],
      [1.45, 0],
    ]),
  );
  put(Kind.tunnel, tunnelNear, (b) =>
    tunnel(b, [ARCH[0]!, ARCH[1]!, ARCH[3]!, ARCH[5]!, ARCH[6]!], [[-2.1, 2.1, CLOTH]]),
  );
  put(Kind.caravan, caravan, caravanFar);
  put(Kind.camper, camper, camperFar);
  for (const [kind, type] of [
    [Kind.estate, ESTATE],
    [Kind.hatch, HATCH],
    [Kind.van, VAN],
  ] as const)
    put(
      kind,
      (b) => car(b, type),
      (b) => carFar(b, type),
    );
  put(
    Kind.pavilion,
    (b) => pavilion(b, false),
    (b) => pavilion(b, true),
  );
  put(Kind.flag, flag);
  return shapes;
}

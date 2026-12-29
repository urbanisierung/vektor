/** What Venice is built of: rows of arches, domes of lead, temple fronts, bell towers. Fronts are drawn along x and look to -z. */
import type { V3 } from "@vektor/shell";
import { inset, placed } from "../karlsruhe/parts";
import type { Kit } from "../kit/model";
import { arch, area, circle, type Outline, type P2, rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

export const WHITE = "floodRingMarble";
export const BRICK = "floodBrick";
export const LEAD = "leadGrey";
export const TILES = "clayRoof";

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** Map metres around `at` in the axes of a model that has a `bearing`. */
export function turned(outline: Outline, bearing: number, [dx, dz]: P2 = [0, 0]): P2[] {
  const [s, c] = [Math.sin(rad(bearing)), Math.cos(rad(bearing))];
  return outline.map(([a, b]): P2 => {
    const [x, z] = [a + dx, b + dz];
    return [x * c + z * s, z * c - x * s];
  });
}
/** The corners so that what lies inside is to the right on the way around. */
export const around = (o: Outline): P2[] => (area(o) > 0 ? [...o] : o.toReversed());

export const lengthOf = (a: P2, b: P2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Draws from a to b along x; what is on the left on the way lies at -z. */
export function along(shape: Shape, a: P2, b: P2, y: number, draw: (s: Shape) => void): void {
  placed(shape, [a[0], y, a[1]], Math.atan2(a[1] - b[1], b[0] - a[0]), draw);
}

/** Something flat in front of a wall. */
export const panel = (s: Shape, points: Outline, out: number): void =>
  s.facing(
    points.map(([x, y]): V3 => [x, y, -out]),
    [0, 0, -1],
  );

/** A wall of `high` metres with `n` arches that stand on the ground, and holes besides. */
export function arcade(
  s: Shape,
  n: number,
  long: number,
  high: number,
  opening: { wide: number; spring: number; top: number; foot?: number; steps?: number },
  thick = 0.9,
  holes: readonly Outline[] = [],
): void {
  const { wide, spring, top, foot = 0, steps = 4 } = opening;
  const bay = long / n;
  const line: P2[] = [[0, foot]];
  for (let i = 0; i < n; i++)
    line.push(...arch((i + 0.5) * bay, foot, wide, spring, top, steps).toReversed());
  line.push([long, foot], [long, high], [0, high]);
  s.plate(line, holes, [0, 0, thick / 2], [1, 0, 0], [0, 1, 0], thick);
}

export interface Row {
  n: number;
  long: number;
  wide: number;
  foot: number;
  spring: number;
  top: number;
  /** Metres of stone around the glass. */
  frame?: number;
  from?: number;
  steps?: number;
}
/** Dark windows with round or pointed heads in frames of stone, close to the wall. */
export function windows(kit: Kit, a: P2, b: P2, y: number, trim: StuffName, w: Row): void {
  const { n, long, wide, foot, spring, top, frame = 0.35, from = 0, steps = 3 } = w;
  const each = (f: number, out: number) => (s: Shape) => {
    for (let i = 0; i < n; i++)
      panel(
        s,
        arch(from + ((i + 0.5) * long) / n, foot - f, wide + f * 2, spring, top + f, steps),
        out,
      );
  };
  if (frame > 0) along(kit.near(trim), a, b, y, each(frame, 0.1));
  along(kit.near("glass"), a, b, y, each(0, 0.2));
  along(kit.far("glass"), a, b, y, (s) => {
    const step = Math.max(1, Math.ceil(n / 24));
    for (let i = 0; i < n; i += step)
      panel(s, arch(from + ((i + 0.5) * long) / n, foot, wide * 1.1, spring, top, 1), 0.3);
  });
}

/** A band of stone along a front. */
export const band = (s: Shape, long: number, y: number, high: number, out: number, from = 0) =>
  s.box([from + long / 2, y + high / 2, 0.2 - out / 2], [long + out, high, out + 0.4]);

/** Standing figure, a metre or three high. */
export const figure = (s: Shape, at: V3, high = 2.2): void =>
  void s.lathe(
    at,
    [
      [0, 0.24 * high],
      [0.12 * high, 0.16 * high],
      [0.62 * high, 0.17 * high],
      [0.8 * high, 0.07 * high],
      [0.92 * high, 0.08 * high],
      [high, 0.01],
    ],
    5,
  );

export const column = (s: Shape, at: V3, high: number, r: number, sides = 8): void =>
  void s.lathe(
    at,
    [
      [0, r * 1.5],
      [r, r * 1.05],
      [high * 0.45, r],
      [high - r * 2.2, r * 0.85],
      [high - r * 0.5, r * 1.5],
      [high, r * 1.5],
    ],
    sides,
  );

export interface Dome {
  r: number;
  /** Metres of the upright ring with windows, of the dome over it, of the lantern on top. */
  drum: number;
  rise: number;
  lantern: number;
  wall: StuffName;
  windows?: number;
  ribs?: number;
  /** How far it swells over its ring: 0 is a half ball. */
  swell?: number;
  roof?: StuffName;
  cap?: "statue" | "cross";
}
export function dome(kit: Kit, [x, y, z]: V3, d: Dome): void {
  const { r, drum, rise, lantern, wall, ribs = 16, swell = 0, roof = LEAD } = d;
  const n = 32;
  for (const [shape, sides] of [
    [kit.near(wall), n],
    [kit.far(wall), 16],
  ] as const)
    shape.lathe(
      [x, y, z],
      [
        [0, r],
        [drum, r],
      ],
      sides,
    );
  for (const h of [0.05, drum - 0.6])
    kit.near(wall).lathe(
      [x, y + h, z],
      [
        [0, r],
        [0.05, r + 0.35],
        [0.3, r + 0.55],
        [0.6, r + 0.6],
        [0.62, r - 0.4],
      ],
      n,
    );
  if (d.windows)
    for (let i = 0; i < d.windows; i++) {
      const a = (i / d.windows) * Math.PI * 2;
      const wide = Math.min(1.9, (r * 2.6) / d.windows);
      const top = drum - 0.9;
      for (const [stuff, f, out] of [
        [wall, 0.28, 0.12],
        ["glass", 0, 0.2],
      ] as const)
        placed(kit.near(stuff), [x, y, z], a, (s) =>
          panel(s, arch(0, 0.9 - f, wide + 2 * f, top - wide / 2, top + f, 3), r + out),
        );
    }
  const m = 9;
  const curve = Array.from({ length: m + 1 }, (_, i): P2 => {
    const a = (i / m) * (Math.PI / 2);
    const wide = Math.cos(a) * (1 + swell * Math.sin(a * 2));
    return [Math.sin(a) * rise, Math.max(0.12, wide) * (r + 0.1)];
  });
  kit.near(roof).lathe([x, y + drum, z], curve, n);
  kit.far(roof).lathe(
    [x, y + drum, z],
    curve.filter((_, i) => i % 3 === 0),
    16,
  );
  for (let i = 0; i < ribs; i++) {
    const a = ((i + 0.5) / ribs) * Math.PI * 2;
    kit.near("linePale").line(
      curve
        .slice(0, -1)
        .map(([h, q]): V3 => [
          x + Math.cos(a) * (q + 0.04),
          y + drum + h + 0.03,
          z + Math.sin(a) * (q + 0.04),
        ]),
      0.1,
      3,
    );
  }
  const top = y + drum + rise - 0.3;
  const w = Math.max(0.8, r * 0.17);
  const body = lantern * 0.42;
  kit.both(wall).lathe(
    [x, top, z],
    [
      [0, w * 1.35],
      [0.5, w * 1.35],
      [0.55, w],
      [body, w],
      [body + 0.1, w * 1.3],
      [body + 0.5, w * 1.3],
    ],
    10,
  );
  for (let i = 0; i < 6; i++)
    placed(kit.near("glass"), [x, top, z], (i / 6) * Math.PI * 2 + 0.3, (s) =>
      panel(s, arch(0, 0.8, w * 0.5, body - w * 0.4, body - 0.1, 2), w + 0.06),
    );
  kit.both(roof).lathe(
    [x, top + body + 0.5, z],
    [
      [0, w * 1.15],
      [w * 0.6, w * 1.2],
      [w * 1.3, w * 0.7],
      [w * 1.9, w * 0.2],
      [lantern * 0.36, 0.08],
    ],
    12,
  );
  const tip = top + body + 0.5 + lantern * 0.34;
  if (d.cap === "statue") figure(kit.both(WHITE), [x, tip - 0.6, z], lantern * 0.3);
  else {
    kit.near("gold").lathe(
      [x, tip - 0.3, z],
      [
        [0, 0.08],
        [0.35, 0.4],
        [0.7, 0.08],
        [lantern * 0.24, 0.05],
      ],
      7,
    );
    kit.near("gold").box([x, tip + lantern * 0.15, z], [0.12, 0.12, 1.1]);
  }
}

export interface Hall {
  wide: number;
  long: number;
  eaves: number;
  rise: number;
  wall: StuffName;
  roof?: StuffName;
  from?: number;
  trim?: StuffName;
}
/** Walls under a gabled roof whose ridge runs along z, around `at`. */
export function hall(kit: Kit, at: V3, yaw: number, h: Hall): void {
  const { wide, long, eaves, rise, wall, roof = TILES, from = -3, trim } = h;
  const [a, l] = [wide / 2, long / 2];
  placed(kit.both(wall), at, yaw, (s) => {
    s.walls(rect(0, 0, wide, long), { from, to: eaves, top: false });
    for (const k of [-1, 1])
      s.facing(
        [
          [-a, eaves, k * l],
          [a, eaves, k * l],
          [0, eaves + rise, k * l],
        ],
        [0, 0, k],
      );
  });
  placed(kit.both(roof), at, yaw, (s) => {
    const o = 0.5;
    for (const k of [-1, 1]) {
      const low = eaves - (o * rise) / a + 0.25;
      const p: V3[] = [
        [k * (a + o), low, -l - 0.15],
        [k * (a + o), low, l + 0.15],
        [0, eaves + rise + 0.25, l + 0.15],
        [0, eaves + rise + 0.25, -l - 0.15],
      ];
      s.facing(p, [k * rise, a, 0]);
      for (const e of [-1, 1])
        s.facing(
          [
            [k * (a + o), low - 0.4, e * (l + 0.15)],
            [k * (a + o), low, e * (l + 0.15)],
            [0, eaves + rise + 0.25, e * (l + 0.15)],
            [0, eaves + rise - 0.15, e * (l + 0.15)],
          ],
          [0, 0, e],
        );
    }
  });
  if (trim)
    placed(kit.near(trim), at, yaw, (s) => {
      for (const k of [-1, 1]) s.box([k * (a + 0.1), eaves - 0.5, 0], [0.6, 0.9, long]);
    });
}

/** Front of a temple: giant columns on a base, beam and gable. Stands along x around `at` and looks to -z. */
export function temple(
  kit: Kit,
  at: V3,
  yaw: number,
  t: {
    wide: number;
    high: number;
    rise: number;
    columns: number;
    door?: number;
    figures?: number;
    r?: number;
  },
): void {
  const { wide, high, rise, columns, door = 0, figures = 0, r = 0.85 } = t;
  const [a, beam] = [wide / 2, 1.9];
  placed(kit.both(WHITE), at, yaw, (s) => {
    s.box([0, high / 2 - 1, 0.7], [wide, high + 2, 1.4]);
    s.box([0, high + beam / 2, 0.1], [wide + 0.6, beam, 2.6]);
    s.facing(
      [
        [-a, high + beam, -0.5],
        [a, high + beam, -0.5],
        [0, high + beam + rise, -0.5],
      ],
      [0, 0, -1],
    );
    for (const k of [-1, 1])
      s.bar(
        [k * (a + 0.7), high + beam + 0.1, -0.1],
        [0, high + beam + rise + 0.3, -0.1],
        2.8,
        0.8,
      );
  });
  placed(kit.near(WHITE), at, yaw, (s) => {
    s.box([0, high + beam - 0.3, -0.1], [wide + 1.6, 0.5, 3.4]);
    for (let i = 0; i < columns; i++) {
      const x = (i / (columns - 1) - 0.5) * (wide - 2.6);
      s.box([x, 1.1, -0.6], [2.5, 2.6, 2.2]);
      column(s, [x, 2.4, -0.7], high - 2.4, r, 10);
    }
    if (figures)
      for (let i = 0; i < figures; i++) {
        const x = figures === 1 ? 0 : (i / (figures - 1) - 0.5) * (wide + 0.6);
        const y = high + beam + rise * (1 - Math.abs(x) / (a + 0.3));
        s.box([x, y + 0.5, 0], [1, 1.2, 1]);
        figure(s, [x, y + 1, 0], 3);
      }
  });
  if (door)
    placed(kit.both("black"), at, yaw, (s) =>
      panel(s, arch(0, 0, door, door * 1.7, door * 2.2, 4), 0.06),
    );
}

export interface Tower {
  side: number;
  /** Metres above `at`: top of the shaft, of the room with the bells, of what stands on it. */
  shaft: number;
  belfry: number;
  wall: StuffName;
  bells?: StuffName;
  arches: number;
  lesenes?: number;
}
/** Square bell tower up to the cornice over its bells. */
export function campanile(kit: Kit, at: V3, yaw: number, t: Tower): void {
  const { side, shaft, belfry, wall, bells = WHITE, arches, lesenes = 3 } = t;
  const h = side / 2;
  const flute = side / (lesenes * 2 + 1);
  placed(kit.both(wall), at, yaw, (s) =>
    s.walls(rect(0, 0, side - 0.5, side - 0.5), { from: -3, to: shaft, top: false }),
  );
  placed(kit.far(bells), at, yaw, (s) =>
    s.box([0, (shaft + belfry) / 2, 0], [side - 0.4, belfry - shaft, side - 0.4]),
  );
  placed(kit.both(bells), at, yaw, (s) => {
    s.box([0, shaft + 0.4, 0], [side + 0.9, 0.8, side + 0.9]);
    s.box([0, belfry + 0.4, 0], [side + 1.1, 0.8, side + 1.1]);
  });
  const high = belfry - shaft - 0.8;
  const bay = (side - 0.6) / arches;
  const wide = bay * 0.72;
  for (let k = 0; k < 4; k++) {
    const turn = yaw + (k * Math.PI) / 2;
    // Flat strips of brick, joined by small arches at the top.
    placed(kit.near(wall), at, turn, (s) => {
      for (let i = 0; i <= lesenes; i++)
        s.box([-h + flute * (i * 2 + 0.5), shaft / 2 - 1, -h + 0.05], [flute, shaft + 2, 0.4]);
      s.box([0, shaft - 0.9, -h + 0.05], [side - 0.02, 1.8, 0.38]);
    });
    placed(kit.near("steelDark"), at, turn, (s) => {
      for (let i = 1; i < 6; i++) s.box([0, (shaft * i) / 6, -h + 0.24], [0.45, 1.3, 0.1]);
    });
    placed(kit.near(bells), at, turn, (s) => {
      const line: P2[] = [[-h + 0.3, 0]];
      for (let i = 0; i < arches; i++)
        line.push(
          ...arch(
            -h + 0.3 + (i + 0.5) * bay,
            0.9,
            wide,
            high - wide / 2 - 0.9,
            high - 0.9,
            4,
          ).toReversed(),
        );
      line.push([h - 0.3, 0], [h - 0.3, high], [-h + 0.3, high]);
      s.plate(line, [], [0, shaft + 0.8, -h + 0.55], [1, 0, 0], [0, 1, 0], 0.6);
      s.box([0, shaft + 1.25, -h + 0.5], [side - 0.7, 0.9, 0.3]);
    });
    placed(kit.far("black"), at, turn, (s) => {
      for (let i = 0; i < arches; i++)
        panel(
          s,
          arch(
            -h + 0.3 + (i + 0.5) * bay,
            shaft + 1.7,
            wide,
            belfry - wide / 2 - 0.9,
            belfry - 0.9,
            2,
          ),
          h,
        );
    });
  }
  // The bells in the dark.
  placed(kit.near("bronzeDark"), at, yaw, (s) => {
    for (const [x, z] of [
      [-1, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
    ] as const)
      s.lathe(
        [x * side * 0.2, shaft + high * 0.45, z * side * 0.2],
        [
          [0, 0.75],
          [0.3, 0.6],
          [1, 0.42],
          [1.3, 0.1],
        ],
        8,
      );
  });
  placed(kit.near(wall), at, yaw, (s) =>
    s.box([0, shaft + 0.9 + high / 2, 0], [side * 0.22, high, side * 0.22]),
  );
}

/** Rows of ribs that make a roof of tiles or a wall of boards look like one: thin lines down a slope. */
export function moulded(
  kit: Kit,
  outline: Outline,
  y: number,
  out: number,
  high: number,
  stuff: StuffName,
): void {
  kit.near(stuff).walls(inset(outline, -out), { from: y, to: y + high, bottom: true });
}

/** Cone or needle on a ring of `r` metres. */
export const spire = (s: Shape, at: V3, r: number, high: number, sides = 8): void =>
  void s.walls(circle(at[0], at[2], r, sides, Math.PI / sides), {
    from: at[1],
    to: at[1] + high,
    into: circle(at[0], at[2], 0.12, sides, Math.PI / sides),
  });

/** Moored gondola under its blue cover, eleven metres, the iron at -z. */
export function gondola(kit: Kit, at: V3, yaw: number, covered = true): void {
  const stations = [
    [-5.5, 0.05, 1.5],
    [-4.2, 0.4, 0.75],
    [-2, 0.68, 0.5],
    [1.4, 0.7, 0.48],
    [3.8, 0.42, 0.65],
    [5.2, 0.06, 1.25],
  ] as const;
  placed(kit.near("black"), at, yaw, (s) => {
    s.grid(
      stations
        .map(([z, w, y]): V3[] => [
          [-w, y, z],
          [0, -0.25, z * 0.86],
          [w, y, z],
        ])
        .toReversed(),
    );
    s.box([0, 1.2, -5.55], [0.08, 1, 0.3]);
  });
  placed(kit.near(covered ? "seatBlue" : "red"), at, yaw, (s) => {
    s.grid(
      stations.slice(1, 5).map(([z, w, y]): V3[] => [
        [-w, y, z],
        [0, y + 0.22, z],
        [w, y, z],
      ]),
    );
  });
}

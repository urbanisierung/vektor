/**
 * The grandstands, one bay of 12 m at a time, and the pieces that close the two ends of a row. Treads and seats follow places.ts, where the
 * people sit. Bays stand side by side, so nothing lies on their borders twice: columns and masts are set inside them.
 */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { Print, printed } from "../brands";
import {
  CAST,
  cast as concrete,
  DARK,
  DARK_CLADDING,
  glass,
  Kit,
  line,
  type Model,
  ORANGE,
  paint,
  print,
  seats,
  STEEL,
  type Stuff,
  WARM_LIGHT,
  WHITE,
} from "../kit";
import { AISLE, SEAT, SEATS, TIERS, TREAD, TRIBUNE_DEPTH } from "../places";
import type { TribuneKind } from "../plan";

type Level = "near" | "mid" | "far";
const KINDS = ["main", "roofed", "open"] as const;
const HALF = 6;
const YELLOW = paint([0.75, 0.48, 0.02], 0.6);
/** Sheet that lets daylight through. */
const SKIN = paint([0.42, 0.5, 0.55], 0.2);
const TUBE = line([0.46, 0.48, 0.5]);

/** Trodden and dusty: pale steps between people who stand against the light look like paper, too. */
const DECK = concrete([0.2, 0.195, 0.185]);
/** Not white: single white seats between people in the shade look like paper. */
const PALE = [0.24, 0.245, 0.26] as const;

interface Look {
  /** The two seat colours, and which seat of a bay (0..19 from its -x end) takes the second. */
  colours: readonly [Stuff["baseColor"], Stuff["baseColor"]];
  second(column: number, row: number): boolean;
  /** The mean of both, for the far level. */
  mean: Stuff;
}
const LOOKS: Readonly<Record<TribuneKind, Look>> = {
  // Diagonal sweeps, one to a bay, so that they run on along the row.
  main: {
    colours: [[0.24, 0.012, 0.016], PALE],
    second: (column, row) => (column + row) % 20 < 4,
    mean: paint([0.24, 0.06, 0.06], 0.6),
  },
  roofed: {
    colours: [
      [0.012, 0.035, 0.16],
      [0.04, 0.14, 0.4],
    ],
    second: (column, row) => (column + 20 - (row % 20)) % 20 < 5,
    mean: paint([0.025, 0.065, 0.2], 0.6),
  },
  open: {
    colours: [PALE, ORANGE.baseColor],
    second: (column, row) => Math.floor(column / 5) % 2 === (row >> 2) % 2,
    mean: paint([0.38, 0.22, 0.15], 0.6),
  },
};

/** A strip across x from one depth and height to another: a wall seen from the front, a tread, a slope. It faces up and forward. */
function band(shape: Shape, x0: number, x1: number, [z0, y0]: P2, [z1, y1]: P2): void {
  shape.face([
    [x1, y0, z0],
    [x0, y0, z0],
    [x0, y1, z1],
    [x1, y1, z1],
  ]);
}
/** The same seen from behind and below. */
function under(shape: Shape, x0: number, x1: number, [z0, y0]: P2, [z1, y1]: P2): void {
  shape.face([
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z1],
    [x0, y1, z1],
  ]);
}
/** A printed board whose face looks along -z. */
function board(kit: Kit, x: number, y: number, z: number, wide: number, brand: number): void {
  const [a, b] = [wide / 2, wide / 8];
  kit.of(print).face(
    [
      [x + a, y - b, z],
      [x - a, y - b, z],
      [x - a, y + b, z],
      [x + a, y + b, z],
    ],
    printed(Print.sponsor(brand)),
  );
}
/** A rail on posts across the bay: posts stay off the borders, the bars run through. */
function rail(shape: Shape, y: number, z: number, high: number, posts: boolean): void {
  shape.bar([-HALF, y + high, z], [HALF, y + high, z], 0.06);
  if (!posts) return;
  shape.bar([-HALF, y + high * 0.55, z], [HALF, y + high * 0.55, z], 0.03);
  for (let x = -4.5; x <= 4.5; x += 3) shape.bar([x, y, z], [x, y + high, z], 0.05);
}

interface Row {
  y: number;
  z: number;
  rise: number;
  /** Counted through all tiers. */
  index: number;
}
const rowsOf = (kind: TribuneKind): Row[] =>
  TIERS[kind]
    .flatMap(({ rows, y, z, rise }) =>
      Array.from({ length: rows }, (_, i) => ({ y: y + i * rise, z: z + i * TREAD, rise })),
    )
    .map((row, index) => ({ ...row, index }));

/** One shell: lip, pan, the back from before and behind. `capped` closes the top of the back. */
function shell(shape: Shape, x: number, y: number, z: number, capped: boolean): void {
  const [a, b] = [x - 0.21, x + 0.21];
  band(shape, a, b, [z + 0.3, y + 0.37], [z + 0.3, y + 0.44]);
  band(shape, a, b, [z + 0.3, y + 0.44], [z + 0.66, y + 0.43]);
  band(shape, a, b, [z + 0.66, y + 0.43], [z + 0.72, y + 0.85]);
  under(shape, a, b, [z + 0.7, y + 0.37], [z + 0.77, y + 0.85]);
  if (capped) band(shape, a, b, [z + 0.72, y + 0.85], [z + 0.77, y + 0.85]);
}

/** A row's seats as two textured strips, cut where the colour changes: backs and pans. */
function seatStrips(kit: Kit, kind: TribuneKind, { y, z, index }: Row, pans: boolean): void {
  const { colours, second } = LOOKS[kind];
  const half = SEATS.length / 2;
  // Columns from the -x end: SEATS lists each half from the aisle outwards.
  for (const side of [-1, 1]) {
    let from = 0;
    for (let i = 1; i <= half; i++) {
      const column = (at: number): number => (side < 0 ? half - 1 - at : half + at);
      if (i < half && second(column(i), index) === second(column(from), index)) continue;
      const near = side * (AISLE / 2 + from * SEAT);
      const far = side * (AISLE / 2 + i * SEAT);
      const [x0, x1] = [Math.min(near, far), Math.max(near, far)];
      const shape = kit.of(seats(colours[second(column(from), index) ? 1 : 0]));
      // Cells of the picture are 0.5 m wide and begin at the aisle. v down: a back lies in 0..0.25, a pan in 0.25..0.5.
      const [u0, u1] = [(x1 - (side * AISLE) / 2) / 4, (x0 - (side * AISLE) / 2) / 4];
      const strip = (a: P2, b: P2, low: number, top: number): void =>
        shape.face(
          [
            [x1, a[1], a[0]],
            [x0, a[1], a[0]],
            [x0, b[1], b[0]],
            [x1, b[1], b[0]],
          ],
          [
            [-u0, low],
            [-u1, low],
            [-u1, top],
            [-u0, top],
          ],
        );
      strip([z + 0.66, y + 0.43], [z + 0.72, y + 0.85], 0.25, 0);
      if (pans) strip([z + 0.3, y + 0.43], [z + 0.66, y + 0.44], 0.5, 0.25);
      from = i;
    }
  }
}

/** Treads, risers, the gangway with its half steps, and the seats. */
function terrace(kit: Kit, kind: TribuneKind, level: "near" | "mid", deck: Stuff): void {
  const floor = kit.of(deck);
  const { colours, second } = LOOKS[kind];
  const shells = level === "near" && !kit.lean;
  const all = rowsOf(kind);
  for (const row of all) {
    const { y, z, rise, index } = row;
    band(floor, -HALF, HALF, [z, y - rise], [z, y]);
    band(floor, -HALF, HALF, [z, y], [z + TREAD, y]);
    if (!shells) {
      seatStrips(kit, kind, row, level === "near");
    } else {
      SEATS.forEach((x, i) => {
        // SEATS lists each half from the aisle outwards.
        const column = i < SEATS.length / 2 ? SEATS.length / 2 - 1 - i : i;
        const colour = colours[second(column, index) ? 1 : 0];
        shell(kit.of(paint(colour, 0.7)), x, y, z, kind === "main");
      });
      // The beam the shells are bolted to.
      for (const side of [-1, 1]) {
        const [a, b] = [side * (AISLE / 2 + 0.05), side * (AISLE / 2 + 4.95)];
        band(
          kit.of(STEEL),
          Math.min(a, b),
          Math.max(a, b),
          [z + 0.5, y + 0.3],
          [z + 0.5, y + 0.37],
        );
      }
    }
    // Half a step before every riser, its nose painted; none before the first row of a tier.
    const before = all[index - 1];
    if (level !== "near" || kit.lean || !before || before.z < z - TREAD - 0.01) continue;
    const [a, top] = [AISLE / 2, y - rise / 2];
    band(floor, -a, a, [z - 0.34, y - rise], [z - 0.34, top]);
    band(floor, -a, a, [z - 0.34, top], [z - 0.012, top]);
    band(kit.of(YELLOW), -a, a, [z - 0.33, top + 0.008], [z - 0.26, top + 0.008]);
    band(kit.of(YELLOW), -a, a, [z - 0.012, y - 0.05], [z - 0.012, y - 0.005]);
  }
}

/** The front of a stand: a deck before the first row, the wall under it with boards, the rail. */
function front(kit: Kit, kind: TribuneKind, detail: boolean, brands: readonly number[]): void {
  const first = TIERS[kind][0]!;
  const deck = first.y - first.rise;
  // The scaffold stand has planks and a skirt of cladding where the others have concrete.
  const open = kind === "open";
  band(kit.of(open ? DARK_CLADDING : CAST), -HALF, HALF, [0.25, -3], [0.25, deck]);
  band(kit.of(open ? STEEL : CAST), -HALF, HALF, [0.25, deck], [first.z, deck]);
  brands.forEach((brand, i) => board(kit, (i - 1) * 4, deck - 0.55, 0.22, 3.8, brand));
  if (detail) rail(kit.of(DARK), deck, 0.32, 1.1, !kit.lean);
}

/** Heights of the main stand's roof: z and y of its front edge and of its back. */
const ROOF = { front: [6, 20.6] as P2, back: [26.3, 18.9] as P2 };
const roofY = (z: number): number =>
  ROOF.front[1] +
  ((ROOF.back[1] - ROOF.front[1]) * (z - ROOF.front[0])) / (ROOF.back[0] - ROOF.front[0]);
const onRoof = (z: number, down = 0): P2 => [z, roofY(z) - down];

function mainRoof(kit: Kit, level: "near" | "mid"): void {
  const white = kit.of(WHITE);
  const [a, b] = [ROOF.front[0], ROOF.back[0]];
  // Membrane on both sides, with a strip of light in it.
  const skylight = kit.of(glass);
  for (const [from, to] of [
    [a, 10],
    [12, b],
  ] as const) {
    band(white, -HALF, HALF, onRoof(from), onRoof(to));
    under(white, -HALF, HALF, onRoof(from, 0.18), onRoof(to, 0.18));
  }
  for (const down of [0, 0.18]) {
    const [p, q] = [onRoof(10, down), onRoof(12, down)];
    const points: V3[] = [
      [HALF, p[1], p[0]],
      [-HALF, p[1], p[0]],
      [-HALF, q[1], q[0]],
      [HALF, q[1], q[0]],
    ];
    skylight.face(down ? points.toReversed() : points, [
      [0, 1],
      [1, 1],
      [1, 0.75],
      [0, 0.75],
    ]);
  }
  // Fascia of the front edge and the gutter behind.
  white.box([0, roofY(a) - 0.12, a - 0.1], [12, 0.6, 0.2]);
  kit.of(DARK).box([0, roofY(b) - 0.15, b + 0.05], [12, 0.34, 0.2]);

  // Mast and truss in the middle of the bay.
  const steel = kit.of(STEEL);
  const mast = 25.9;
  white.bar([0, -3, mast], [0, 24, mast], 0.55, 0.55, true);
  const top = (z: number): V3 => [0, roofY(z) - 0.32, z];
  const bottom = (z: number): V3 => [0, 17.2 + ((mast - z) / (mast - a)) * 2.9, z];
  white.bar(top(a), top(mast), 0.2, 0.26);
  white.bar(bottom(a + 0.3), bottom(mast), 0.22, 0.26);
  steel.bar([0, 23.8, mast], [0, roofY(9) + 0.05, 9], 0.14);
  steel.bar([0, 23.8, mast], [0, roofY(17) + 0.05, 17], 0.14);
  if (level === "mid") return;
  const n = kit.lean ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const z = a + 0.3 + ((mast - a - 0.3) * i) / n;
    const next = a + 0.3 + ((mast - a - 0.3) * (i + 1)) / n;
    steel.bar(bottom(z), top((z + next) / 2), 0.09);
    steel.bar(top((z + next) / 2), bottom(next), 0.09);
  }
  // Purlins, floodlights under the edge, loudspeakers.
  for (const z of [8, 14.5, 19, 23])
    white.bar([-HALF, roofY(z) - 0.28, z], [HALF, roofY(z) - 0.28, z], 0.12, 0.18);
  const dark = kit.of(DARK);
  const lamp = kit.of(WARM_LIGHT);
  for (const x of [-4.5, -2.8, 2.8, 4.5]) {
    const y = roofY(a) - 0.62;
    dark.box([x, y, a + 0.1], [1, 0.32, 0.3]);
    band(lamp, x - 0.4, x + 0.4, [a - 0.062, y - 0.11], [a - 0.062, y + 0.09]);
  }
  if (kit.lean) return;
  for (const x of [-1.4, 1.4]) {
    dark.box([x, roofY(7.5) - 0.9, 7.5], [0.45, 0.75, 0.4]);
    steel.bar([x, roofY(7.5) - 0.55, 7.5], [x, roofY(7.5) - 0.2, 7.5], 0.05);
  }
}

/** A face of glass across the bay, one storey of the picture high. */
function glazing(kit: Kit, z: number, y0: number, y1: number, back = false): void {
  const points: V3[] = [
    [HALF, y0, z],
    [-HALF, y0, z],
    [-HALF, y1, z],
    [HALF, y1, z],
  ];
  const uv: P2[] = [
    [0, 1],
    [1, 1],
    [1, 0.75],
    [0, 0.75],
  ];
  kit.of(glass).face(back ? [points[1]!, points[0]!, points[3]!, points[2]!] : points, uv);
}

/** Boxes and concourse between the tiers, the underside of the upper one, the walk on top. */
function mainBody(kit: Kit, level: "near" | "mid"): void {
  const cast = kit.of(CAST);
  const white = kit.of(WHITE);
  // Behind the lower tier: a walk, then the glazed boxes under the upper one.
  band(cast, -HALF, HALF, [12.8, 6.74], [14.1, 6.74]);
  glazing(kit, 14.1, 6.74, 9.05);
  band(white, -HALF, HALF, [13.385, 8.55], [13.385, 9.4]);
  under(white, -HALF, HALF, [13.4, 8.55], [23.8, 14.7]);
  [3, 5, 6].forEach((brand, i) => board(kit, (i - 1) * 4, 8.97, 13.37, 2.8, brand));
  // The walk at the top and its parapet.
  band(cast, -HALF, HALF, [23.8, 15.4], [25.2, 15.4]);
  band(cast, -HALF, HALF, [25.2, 15.4], [25.2, 16.5]);
  if (level === "mid") return;
  const steel = kit.of(STEEL);
  rail(kit.of(DARK), 9.4, 13.48, 0.9, !kit.lean);
  rail(steel, 16.5, 25.2, 0.25, false);
  if (kit.lean) return;
  for (let x = -4.5; x <= 4.5; x += 3) white.bar([x, 6.74, 13.95], [x, 9, 13.95], 0.16);
}

/** Back facade: open ground floor with the raker frames, glass, fins, a stair to every bay. */
function mainBack(kit: Kit, level: "near" | "mid"): void {
  const cast = kit.of(CAST);
  const z = 25.2;
  under(cast, -HALF, HALF, [z, 3.6], [z, 16.5]);
  glazing(kit, z + 0.03, 4.4, 6.7, true);
  glazing(kit, z + 0.03, 11.4, 13.7, true);
  for (const x of [-3, 3]) {
    cast.bar([x, 0.9, 2.4], [x, 5.9, 12.8], 0.5, 0.8);
    cast.bar([x, 7.8, 13.8], [x, 14.2, 24.4], 0.5, 0.8);
    for (const at of [6, 13.6, 24.4])
      cast.bar([x, -3, at], [x, at > 20 ? 14.2 : at > 10 ? 8 : 2.6, at], 0.5);
  }
  if (level === "mid") return;
  const fins = kit.of(WHITE);
  // Fins beside the stair, every 1.2 m.
  for (let i = 0; i < (kit.lean ? 3 : 7); i++) {
    const x = -5.4 + i * (kit.lean ? 2 : 0.75);
    fins.box([x, 10.2, z + 0.22], [0.1, 12.6, 0.4]);
  }
  const steel = kit.of(STEEL);
  // Behind the mast.
  const run = z + 1.6;
  for (let i = 0; i < 4; i++) {
    const [y, side] = [i * 3.85, i % 2 ? -1 : 1];
    const from: V3 = [side > 0 ? 0.3 : 5.2, y, run];
    const to: V3 = [side > 0 ? 5.2 : 0.3, y + 3.85, run];
    cast.bar(from, to, 1.1, 0.24, true);
    steel.bar([from[0], from[1] + 1.1, z + 2.13], [to[0], to[1] + 1.1, z + 2.13], 0.06);
    cast.box([to[0] + side * 0.4, to[1], run], [0.8, 0.24, 1.1]);
    // Back to the storey behind the facade.
    cast.box([to[0] + side * 0.4, to[1], z + 0.55], [0.8, 0.16, 1]);
    if (!kit.lean) steel.bar(to, [to[0], to[1] + 1.1, z + 2.13], 0.06);
  }
}

/** Roof of the roofed stand: z and y along its curve, front first. */
const ARC: readonly P2[] = [
  [1.4, 13.5],
  [4.4, 14.05],
  [7.6, 14.35],
  [11, 14.3],
  [14.4, 13.95],
  [17.4, 13.35],
  [19.8, 12.65],
];
function roofedShell(kit: Kit, level: "near" | "mid"): void {
  const skin = kit.of(SKIN);
  const steel = kit.of(STEEL);
  const arc = level === "mid" ? ARC.filter((_, i) => i % 2 === 0) : ARC;
  for (let i = 1; i < arc.length; i++) {
    const [a, b] = [arc[i - 1]!, arc[i]!];
    band(skin, -HALF, HALF, a, b);
    under(skin, -HALF, HALF, [a[0], a[1] - 0.06], [b[0], b[1] - 0.06]);
    for (const x of [-3, 3]) steel.bar([x, a[1] - 0.22, a[0]], [x, b[1] - 0.22, b[0]], 0.16, 0.3);
  }
  for (const [z, y] of [ARC[0]!, ARC[6]!])
    steel.bar([-HALF, y - 0.14, z], [HALF, y - 0.14, z], 0.14, 0.24);
  // Slim columns at the back, masts above them and rods down to the roof.
  for (const x of [-3, 3]) {
    steel.bar([x, -3, 18.6], [x, 17, 18.6], 0.28, 0.28, true);
    for (const [z, y] of [ARC[1]!, ARC[3]!]) steel.bar([x, 16.9, 18.6], [x, y - 0.1, z], 0.08);
    steel.bar([x, 16.9, 18.6], [x, 8, 19.5], 0.08);
  }
  // Dark cladding behind, open below it.
  const clad = kit.of(DARK_CLADDING);
  band(clad, -HALF, HALF, [19.6, 3.2], [19.6, 12.5]);
  under(clad, -HALF, HALF, [19.6, 3.2], [19.6, 12.5]);
  if (level === "mid") return;
  if (!kit.lean)
    for (const [z, y] of ARC.slice(1, 6))
      steel.bar([-HALF, y - 0.14, z], [HALF, y - 0.14, z], 0.08);
  for (const x of [-3, 3]) {
    steel.bar([x, 0.6, 3.4], [x, 8.6, 17.6], 0.2, 0.35);
    steel.bar([x, -3, 10], [x, 4.4, 10], 0.2);
    steel.bar([x, -3, 10], [x, 8.6, 17.6], 0.1);
    steel.bar([x, -3, 18.6], [x, 4.4, 10], 0.1);
  }
  rail(kit.of(DARK), 9.58, 17.7, 1.1, !kit.lean);
}

function openShell(kit: Kit, level: "near" | "mid"): void {
  const steel = kit.of(STEEL);
  const { rows, y, z, rise } = TIERS.open[0]!;
  const back = z + rows * TREAD;
  const top = y + (rows - 1) * rise;
  const under0 = (at: number): number => y - rise + ((at - z) / TREAD) * rise - 0.08;
  if (level === "near") {
    rail(steel, top, back + 0.05, 1.1, !kit.lean);
    const tube = kit.of(TUBE);
    const posts = [0.45, 3.6, 6.8, 10, back - 0.1];
    for (const x of kit.lean ? [-3, 3] : [-4.5, -1.5, 1.5, 4.5]) {
      posts.forEach((at, i) => {
        const head = Math.max(y - rise - 0.1, under0(at));
        tube.line(
          [
            [x, -3, at],
            [x, head, at],
          ],
          0.028,
        );
        const next = posts[i + 1];
        if (next === undefined || kit.lean) return;
        tube.line(
          [
            [x, 0, at],
            [x, Math.max(y, under0(next)), next],
          ],
          0.022,
        );
      });
      tube.line(
        [
          [x, under0(z), z],
          [x, under0(back), back],
        ],
        0.028,
      );
    }
    // Ledgers across, and braces that are seen from behind.
    for (const at of posts.slice(1)) {
      for (let h = 1.9; h < under0(at); h += 2)
        tube.line(
          [
            [-HALF, h, at],
            [HALF, h, at],
          ],
          0.022,
        );
    }
    for (const x of [-4.5, 1.5])
      tube.line(
        [
          [x, 0, back - 0.1],
          [x + 3, top - 0.4, back - 0.1],
        ],
        0.022,
      );
  }
  // Banner mesh on the back rail.
  for (const [i, x] of [-3, 3].entries()) {
    kit.of(print).face(
      [
        [x - 2.9, top + 0.1, back + 0.12],
        [x + 2.9, top + 0.1, back + 0.12],
        [x + 2.9, top + 1.05, back + 0.12],
        [x - 2.9, top + 1.05, back + 0.12],
      ],
      printed(Print.sponsor(6 + i)),
    );
  }
}

/** The far level: the silhouette in mean colours. */
function farBay(kit: Kit, kind: TribuneKind, bare: boolean): void {
  const cast = kit.of(CAST);
  const seat = kit.of(LOOKS[kind].mean);
  const tiers = TIERS[kind];
  for (const { rows, y, z, rise } of tiers)
    band(seat, -HALF, HALF, [z, y + 0.5], [z + rows * TREAD - 0.2, y + (rows - 1) * rise + 0.7]);
  const first = tiers[0]!;
  band(cast, -HALF, HALF, [0.25, -3], [first.z, first.y + 0.5]);
  const white = kit.of(WHITE);
  if (kind === "main") {
    band(white, -HALF, HALF, [13.4, 7.2], [13.4, 9.9]);
    band(cast, -HALF, HALF, [13.45, 5], [13.45, 7.2]);
    under(cast, -HALF, HALF, [25.2, 0], [25.2, 16.5]);
    if (bare) return;
    band(white, -HALF, HALF, ROOF.front, ROOF.back);
    under(white, -HALF, HALF, onRoof(6, 0.3), onRoof(26.3, 0.3));
    band(white, -HALF, HALF, [5.9, 20.1], [5.9, 20.6]);
    white.bar([0, 0, 25.9], [0, 24, 25.9], 0.6);
  } else if (kind === "roofed") {
    for (const [a, b] of [
      [ARC[0]!, ARC[3]!],
      [ARC[3]!, ARC[6]!],
    ] as const) {
      band(white, -HALF, HALF, a, b);
      under(white, -HALF, HALF, [a[0], a[1] - 0.3], [b[0], b[1] - 0.3]);
    }
    under(cast, -HALF, HALF, [19.6, 3], [19.6, 12.5]);
    for (const x of [-3, 3]) white.bar([x, 0, 18.6], [x, 13, 18.6], 0.35);
  } else {
    under(cast, -HALF, HALF, [14.8, 0], [14.8, 8.9]);
  }
}

/** `bare`: without a roof, for those that bring one of their own. */
function bay(kit: Kit, kind: TribuneKind, level: Level, bare = false): void {
  if (level === "far") return farBay(kit, kind, bare);
  const brands = { main: [0, 1, 2], roofed: [3, 4, 5], open: [6, 7, 1] }[kind];
  terrace(kit, kind, level, kind === "open" ? STEEL : DECK);
  front(kit, kind, level === "near", brands);
  if (kind === "main") {
    mainBody(kit, level);
    mainBack(kit, level);
    if (!bare) mainRoof(kit, level);
  } else if (kind === "roofed") roofedShell(kit, level);
  else openShell(kit, level);
}

/** The side of a stand below its seats, as a drawing: z and y. */
const CHEEKS: Readonly<Record<"main" | "roofed", readonly P2[]>> = {
  main: [
    [0.2, -3],
    [25.3, -3],
    [25.3, 16.8],
    [23.8, 16.8],
    [13.3, 9.9],
    [13.3, 8.5],
    [14.15, 8.5],
    [14.15, 7.4],
    [12.8, 7.4],
    [1.6, 2.15],
    [0.2, 2.15],
  ],
  roofed: [
    [0.2, -3],
    [6, -3],
    [19.6, 6],
    [19.6, 10.5],
    [17.6, 10.5],
    [1.6, 2.1],
    [0.2, 2.1],
  ],
};
/** Outside stairs: flights from one z and height to another. */
const FLIGHTS: Readonly<Record<"main" | "roofed", readonly (readonly [P2, P2])[]>> = {
  main: [
    [
      [1, 0],
      [12.4, 6.75],
    ],
    [
      [14.2, 6.75],
      [24, 15.4],
    ],
  ],
  roofed: [
    [
      [1.2, 0],
      [16.2, 9.6],
    ],
  ],
};

/** The end of a row, built for the +x end and mirrored for the other. It reaches outwards from x = 0. */
function end(kit: Kit, kind: TribuneKind, mirror: boolean, level: Level, bare = false): void {
  const of = (stuff: Stuff): Shape => kit.of(stuff).place([0, 0, 0], 0, mirror);
  const rows = rowsOf(kind);
  const depth = TRIBUNE_DEPTH[kind];
  if (level === "far") {
    const shape = of(CAST);
    const flat = (points: readonly P2[]): void =>
      shape.facing(
        points.map(([z, y]): V3 => [0.1, y, z]),
        [mirror ? -1 : 1, 0, 0],
      );
    if (kind === "main") {
      flat([
        [0.2, -3],
        [13.4, -3],
        [13.4, 7.4],
        [0.2, 2.1],
      ]);
      flat([
        [13.4, -3],
        [25.3, -3],
        [25.3, 16.8],
        [13.4, 9.6],
      ]);
    } else {
      const top = rows.at(-1)!;
      flat([
        [0.2, 0],
        [top.z + TREAD, 0],
        [top.z + TREAD, top.y + 0.5],
        [0.2, rows[0]!.y + 0.4],
      ]);
    }
    return;
  }
  const rails = of(STEEL);
  // Side rail along the steps of each tier.
  for (const { rows: n, y, z, rise } of TIERS[kind]) {
    const [a, b]: [V3, V3] = [
      [0.12, y, z],
      [0.12, y + n * rise, z + n * TREAD],
    ];
    for (const high of kit.lean || level === "mid" ? [1.2] : [1.2, 0.75])
      rails.bar([a[0], a[1] + high, a[2]], [b[0], b[1] + high, b[2]], 0.06);
    if (level !== "near" || kit.lean) continue;
    for (let i = 0; i <= n; i += 2) {
      const [py, pz] = [y + i * rise, z + i * TREAD];
      rails.bar([0.12, py, pz], [0.12, py + 1.2, pz], 0.05);
    }
  }
  if (kind === "open") {
    openEnd(of, mirror, level);
    return;
  }
  const cheek = of(kind === "main" ? CAST : DARK_CLADDING);
  cheek.plate(CHEEKS[kind], [], [0.11, 0, 0], [0, 0, 1], [0, 1, 0], 0.2);
  if (kind === "main") {
    // Fascia of the roof and an outer mast face, and glass to the boxes.
    if (!bare)
      of(WHITE).plate(
        [
          [6, roofY(6) - 0.4],
          [26.3, roofY(26.3) - 0.4],
          [26.3, roofY(26.3) + 0.08],
          [6, roofY(6) + 0.08],
        ],
        [],
        [0.09, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        0.14,
      );
    of(glass).face(
      [
        [0.23, 9.9, 21],
        [0.23, 9.9, 15.5],
        [0.23, 12.2, 19],
        [0.23, 12.2, 21],
      ],
      [
        [0, 1],
        [0.5, 1],
        [0.2, 0.75],
        [0, 0.75],
      ],
    );
  } else {
    const rim = of(STEEL);
    for (let i = 1; i < ARC.length; i++) {
      const [a, b] = [ARC[i - 1]!, ARC[i]!];
      rim.bar([0.06, a[1] - 0.06, a[0]], [0.06, b[1] - 0.06, b[0]], 0.1, 0.4);
    }
  }
  stairs(of, FLIGHTS[kind], level === "near" && !kit.lean, depth);
}

/** An outside stair 2 m wide: sawtooth near, a slab further off, a landing after every flight. */
function stairs(
  of: (stuff: Stuff) => Shape,
  flights: readonly (readonly [P2, P2])[],
  stepped: boolean,
  depth: number,
): void {
  const cast = of(CAST);
  const rails = of(STEEL);
  for (const [[z0, y0], [z1, y1]] of flights) {
    const n = Math.max(2, Math.round((y1 - y0) / 0.2));
    const [dz, dy] = [(z1 - z0) / n, (y1 - y0) / n];
    const teeth = stepped
      ? Array.from({ length: n }, (_, i): P2[] => [
          [z0 + i * dz, y0 + (i + 1) * dy],
          [z0 + (i + 1) * dz, y0 + (i + 1) * dy],
        ]).flat()
      : [[z1, y1] as P2];
    cast.plate(
      [[z0, y0 - 0.3], [z0, y0], ...teeth, [z1, y1 - 0.45]],
      [],
      [1.3, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      2,
    );
    const landing = Math.min(1.4, depth - z1);
    cast.box([1.3, y1 - 0.15, z1 + landing / 2], [2, 0.3, landing]);
    rails.bar([2.27, y0 + 1.1, z0], [2.27, y1 + 1.1, z1], 0.07);
    rails.bar([2.27, y1 + 1.1, z1], [2.27, y1 + 1.1, z1 + landing], 0.07);
    if (stepped)
      for (let i = 0; i <= 5; i++) {
        const [z, y] = [z0 + ((z1 - z0) * i) / 5, y0 + ((y1 - y0) * i) / 5];
        rails.bar([2.27, y, z], [2.27, y + 1.1, z], 0.05);
      }
    rails.bar([2.1, -3, z1 + landing / 2], [2.1, y1 - 0.3, z1 + landing / 2], 0.16);
  }
}

/** Scaffold side of the open stand: tubes with braces, a toe board along the steps, a banner below. */
function openEnd(of: (stuff: Stuff) => Shape, mirror: boolean, level: "near" | "mid"): void {
  const { rows, y, z, rise } = TIERS.open[0]!;
  const [back, top] = [z + rows * TREAD, y + (rows - 1) * rise];
  of(STEEL).bar([0.08, y - rise - 0.1, z], [0.08, top, back], 0.08, 0.36, true);
  of(STEEL).bar([0.12, top + 1.1, z + rows * TREAD - 0.8], [0.12, top + 1.1, back + 0.05], 0.06);
  // The banner closes the lower triangle; its print reads from outside, so it is not mirrored.
  const [a, b] = [4, 12];
  const x = 0.1;
  const [p, q, r, s] = printed(Print.sponsor(7));
  of(print).face(
    [
      [x, 0.3, b],
      [x, 0.3, a],
      [x, 2.3, a],
      [x, 2.3, b],
    ],
    mirror ? [q!, p!, s!, r!] : [p!, q!, r!, s!],
  );
  if (level !== "near") return;
  const tube = of(TUBE);
  const posts = [0.45, 3.6, 6.8, 10, back - 0.1];
  posts.forEach((at, i) => {
    const head = Math.max(y - rise - 0.1, y - rise + ((at - z) / TREAD) * rise - 0.1);
    tube.line(
      [
        [0.06, -3, at],
        [0.06, head, at],
      ],
      0.028,
    );
    const next = posts[i + 1];
    if (next !== undefined)
      tube.line(
        [
          [0.06, 0, at],
          [0.06, head, next],
        ],
        0.022,
      );
  });
  for (const h of [0.2, 2.4])
    tube.line(
      [
        [0.06, h, h < 1 ? posts[0]! : posts[2]!],
        [0.06, h, back - 0.1],
      ],
      0.022,
    );
}

const model = (build: (kit: Kit, level: Level) => void): Model => ({
  levels: (
    [
      ["near", 110],
      ["mid", 350],
      ["far", 3000],
    ] as const
  ).map(([level, to]) => ({ to, build: (kit: Kit) => build(kit, level) })),
});

export const TRIBUNES: Readonly<Record<string, Model>> = Object.fromEntries([
  ["tribune-bare", model((kit, level) => bay(kit, "main", level, true))],
  ["tribune-bare-left", model((kit, level) => end(kit, "main", true, level, true))],
  ["tribune-bare-right", model((kit, level) => end(kit, "main", false, level, true))],
  ...KINDS.flatMap((kind) => [
    [`tribune-${kind}`, model((kit, level) => bay(kit, kind, level))],
    [`tribune-${kind}-left`, model((kit, level) => end(kit, kind, true, level))],
    [`tribune-${kind}-right`, model((kit, level) => end(kit, kind, false, level))],
  ]),
]);

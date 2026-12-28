/** The domes over the roofs of the old town: a drum with windows between pilasters, a ribbed cap of lead, a lantern. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect } from "@vektor/shell/shape";

const TURN = Math.PI * 2;
/** A round or many-sided outline, counter-clockwise like `rect`. */
const ring = (x: number, z: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * TURN;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });

interface Dome {
  /** Metres of the drum's radius. */
  r: number;
  /** Height of the drum above the church's roof. */
  drum: number;
  /** Height of the cap above the drum. */
  cap: number;
  /** Windows around the drum. */
  bays: number;
  /** Corners of drum and cap: 8 makes it octagonal. */
  sides?: number;
  stone?: "floodStone" | "floodCream";
}

/** Radius and height of the cap, from the drum up to the lantern. */
const curve = (r: number, high: number, steps: number): P2[] =>
  Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = (i / steps) * 1.36;
    return [r * Math.cos(a), (high * Math.sin(a)) / Math.sin(1.36)];
  });

/** As `Shape.lathe` has it: height first. */
const turned = (points: readonly P2[]): P2[] => points.map(([p, h]) => [h, p]);

/** Its foot at (x, 0, z): the roof of the church. */
function dome(kit: Kit, x: number, z: number, d: Dome): void {
  const { r, drum, cap, bays, sides = 24, stone = "floodStone" } = d;
  const dim = stone === "floodCream" ? "floodStoneMid" : "floodStoneDim";
  const wall = kit.near("floodStoneMid");
  // The drum, begun below the roof so that no gap shows.
  wall.walls(ring(x, z, r, sides), { from: -4, to: drum, top: false });
  // Mouldings: a plinth, the cornice and the attic over it.
  const band = (radius: number, from: number, to: number, stuff: typeof stone | typeof dim) =>
    kit.near(stuff).walls(ring(x, z, radius, sides), { from, to, bottom: true });
  band(r + 0.55, -0.4, 1.3, dim);
  band(r + 0.45, 1.3, 1.8, stone);
  band(r + 0.6, drum * 0.72, drum * 0.76, dim);
  band(r + 1.05, drum * 0.76, drum * 0.84, stone);
  band(r + 0.25, drum * 0.84, drum * 0.96, dim);
  band(r + 0.6, drum * 0.96, drum, stone);
  // Windows with little gables, pairs of pilasters between them.
  const wide = Math.min(2.6, ((TURN * r) / bays) * 0.42);
  for (let i = 0; i < bays; i++) {
    const a = ((i + 0.5) / bays) * TURN;
    const flat = r * (sides < 12 ? Math.cos(Math.PI / sides) : 1);
    const at = (away: number) => [x + Math.cos(a) * away, 0, z + Math.sin(a) * away] as const;
    const put = (stuff: "floodStoneDim" | "warmWindow" | typeof stone) =>
      kit.near(stuff).place([...at(flat)], -a);
    const [low, high] = [drum * 0.24, drum * 0.6];
    put(i % 3 === 1 ? "warmWindow" : "floodStoneDim").box(
      [0.06, (low + high) / 2, 0],
      [0.2, high - low, wide],
    );
    put(stone).box([0.2, high + 0.3, 0], [0.55, 0.45, wide + 0.9]);
    put(stone).box([0.2, high + 0.75, 0], [0.45, 0.45, wide * 0.6]);
    put(stone).box([0.15, low - 0.2, 0], [0.45, 0.35, wide + 0.6]);
    for (const stuff of ["floodStoneDim", stone] as const) kit.near(stuff).place();
    const between = (i / bays) * TURN;
    const out = r * (sides < 12 && i % (bays / sides) !== 0 ? Math.cos(Math.PI / sides) : 1);
    for (const side of [-1, 1]) {
      const b = between + (side * 0.55) / r;
      const p = [x + Math.cos(b) * out, drum * 0.45, z + Math.sin(b) * out] as const;
      kit
        .near(stone)
        .place([...p], -b)
        .box([0.18, 0, 0], [0.55, drum * 0.62, 0.62], false);
      kit.near(stone).place();
    }
  }
  kit.near("warmWindow").place();
  // The cap: dim lead, its ribs bright.
  kit.near("floodLeadDim").lathe([x, drum, z], turned(curve(r * 0.98, cap, 8)), sides);
  const ribs = sides < 12 ? sides : bays;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TURN;
    const path = curve(r * 0.98, cap, 8).map(
      ([p, h]) =>
        [x + Math.cos(a) * (p + 0.16), drum + h, z + Math.sin(a) * (p + 0.16)] as [
          number,
          number,
          number,
        ],
    );
    kit.near("floodLead").bars(path, 0.6, 0.35);
    // Little windows in the lead, between the ribs.
    const b = ((i + 0.5) / ribs) * TURN;
    const [p, h] = curve(r * 0.98, cap, 8)[2]!;
    kit
      .near(stone)
      .place([x + Math.cos(b) * p, drum + h, z + Math.sin(b) * p], -b)
      .box([0, 0, 0], [0.5, 1.3, 0.9]);
    kit.near(stone).place();
  }
  // The lantern on its ring: light between small columns, a cone of lead, the ball.
  const [top, neck] = [drum + cap, r * 0.98 * Math.cos(1.36)];
  const small = Math.max(1.3, neck);
  kit.near(stone).walls(ring(x, z, small + 0.6, 12), { from: top - 0.6, to: top + 0.4 });
  const high = cap * 0.36;
  kit.near("archGlow").walls(ring(x, z, small * 0.66, 8), { from: top + 0.4, to: top + high });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TURN;
    kit
      .near(stone)
      .box(
        [x + Math.cos(a) * small * 0.82, top + 0.4 + high / 2, z + Math.sin(a) * small * 0.82],
        [0.42, high, 0.42],
        false,
      );
  }
  kit.near(stone).walls(ring(x, z, small + 0.15, 12), { from: top + high, to: top + high + 0.6 });
  kit.near("floodLead").lathe(
    [x, top + high + 0.6, z],
    [
      [0, small],
      [small * 0.8, small * 0.45],
      [small * 1.7, 0.2],
      [small * 1.8, 0],
    ],
    10,
  );
  const ball = top + high + 0.6 + small * 1.8;
  kit.near("floodGold").lathe(
    [x, ball, z],
    [
      [0, 0],
      [0.5, 0.55],
      [1, 0],
    ],
    8,
  );
  kit.near("floodGold").box([x, ball + 1.7, z], [0.18, 1.6, 0.18]);

  kit.far("floodStoneMid").walls(ring(x, z, r + 0.3, 8), { from: -4, to: drum, top: false });
  kit.far(stone).walls(ring(x, z, r + 0.8, 8), { from: drum * 0.78, to: drum * 0.86 });
  kit.far("floodLeadDim").lathe([x, drum, z], turned(curve(r, cap, 4)), 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TURN;
    kit.far("floodLead").bars(
      curve(r, cap, 3).map(([p, h]) => [
        x + Math.cos(a) * (p + 0.2),
        drum + h,
        z + Math.sin(a) * (p + 0.2),
      ]),
      0.7,
      0.4,
    );
  }
  kit.far(stone).box([x, top + high / 2, z], [small * 1.8, high + 1, small * 1.8], false);
}

/** A bell tower of two open storeys, its foot on the roof. */
function tower(kit: Kit, x: number, z: number): void {
  kit.both("floodStoneMid").walls(ring(x, z, 3.6, 8), { from: -4, to: 6 });
  kit.both("floodStone").walls(ring(x, z, 4.1, 8), { from: 6, to: 7 });
  kit.near("archGlow").walls(ring(x, z, 2, 8), { from: 7, to: 12 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TURN;
    const p = [x + Math.cos(a) * 3, 9.5, z + Math.sin(a) * 3] as const;
    kit.near("floodStone").box([...p], [0.8, 5, 0.8], false);
  }
  kit.far("floodStoneMid").walls(ring(x, z, 3, 4), { from: 7, to: 12 });
  kit.both("floodStone").walls(ring(x, z, 3.7, 8), { from: 12, to: 13 });
  kit.both("floodLeadDim").lathe(
    [x, 13, z],
    [
      [0, 3],
      [1.5, 3.1],
      [3.6, 1.6],
      [4.4, 0.5],
      [6, 0.4],
      [6.6, 0],
    ],
    8,
  );
}

/** The synagogue: a square dome of metal on a square drum. */
function synagogue(kit: Kit): void {
  kit.both("floodCream").walls(rect(0, 0, 19, 19), { from: -4, to: 7 });
  for (const [w, from, to] of [
    [20.4, 0, 0.8],
    [20.8, 6.2, 7.2],
  ] as const)
    kit.near("floodStone").walls(rect(0, 0, w, w), { from, to, bottom: true });
  // Three arched windows a side.
  for (let side = 0; side < 4; side++) {
    const a = (side / 4) * TURN;
    for (const along of [-5, 0, 5]) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [c * 9.55 - s * along, s * 9.55 + c * along];
      kit.near("warmWindow").place([x, 3.3, z], -a).box([0, 0, 0], [0.2, 3.6, 2]);
      kit.near("floodStone").place([x, 5.4, z], -a).box([0, 0, 0], [0.5, 0.5, 2.8]);
    }
  }
  kit.near("warmWindow").place();
  kit.near("floodStone").place();
  const steps: P2[] = [
    [18.4, 7],
    [18, 10],
    [16.4, 13.4],
    [13.4, 16.6],
    [9.6, 19],
    [5, 20.4],
  ];
  for (let i = 1; i < steps.length; i++) {
    const [[w, y], [v, to]] = [steps[i - 1]!, steps[i]!];
    kit.both("floodSteel").walls(rect(0, 0, w, w), { from: y, to, into: rect(0, 0, v, v) });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        kit
          .near("floodSteelBright")
          .bar([(sx * w) / 2, y, (sz * w) / 2], [(sx * v) / 2, to, (sz * v) / 2], 0.6, 0.6);
    // The middle rib of each side.
    for (const s of [-1, 1]) {
      kit.near("floodSteelBright").bar([(s * w) / 2, y, 0], [(s * v) / 2, to, 0], 0.4, 0.4);
      kit.near("floodSteelBright").bar([0, y, (s * w) / 2], [0, to, (s * v) / 2], 0.4, 0.4);
    }
  }
  kit.both("floodStone").walls(rect(0, 0, 5.6, 5.6), { from: 20.4, to: 21.4 });
  kit.near("archGlow").walls(rect(0, 0, 3, 3), { from: 21.4, to: 24 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      kit.near("floodStone").box([sx * 1.8, 22.7, sz * 1.8], [0.5, 2.6, 0.5], false);
  kit.both("floodStone").walls(rect(0, 0, 5, 5), { from: 24, to: 24.8 });
  kit.both("floodSteel").walls(rect(0, 0, 4.4, 4.4), {
    from: 24.8,
    to: 28,
    into: rect(0, 0, 0.3, 0.3),
  });
}

/** `at` y is the roof of the church below: packages/newyork/src/fronts/rome.ts raises it to there. */
const model = (
  id: string,
  [x, z]: P2,
  roof: number,
  build: (kit: Kit) => void,
  bearing = 0,
): Model => ({ id, at: [x, roof, z], bearing, far: 400, build });
const single = (id: string, at: P2, roof: number, d: Dome): Model =>
  model(id, at, roof, (kit) => dome(kit, 0, 0, d));

export const DOMES: readonly Model[] = [
  single("sant-andrea", [-470, 11], 45.2, { r: 11.5, drum: 17, cap: 16, bays: 8 }),
  single("catinari", [-429, 250], 42.6, {
    r: 8.5,
    drum: 9,
    cap: 10,
    bays: 8,
    stone: "floodCream",
  }),
  single("chiesa-nuova", [-895, -291], 41.9, {
    r: 6.5,
    drum: 7,
    cap: 8,
    bays: 8,
    stone: "floodCream",
  }),
  single("san-carlo-corso", [-192, -1030], 48.4, { r: 10, drum: 13, cap: 14, bays: 8 }),
  model("sant-agnese", [-617, -308], 39.8, (kit) => {
    dome(kit, 0, 0, { r: 9.5, drum: 13, cap: 13, bays: 8 });
    // The two towers at the front on Piazza Navona.
    tower(kit, 14, -21);
    tower(kit, 16, 19);
  }),
  single("gesu", [-9, 8], 44.8, { r: 10.5, drum: 10, cap: 13, bays: 8, sides: 8 }),
  single("loreto", [307, 3], 37.7, { r: 8.5, drum: 9, cap: 14, bays: 8, sides: 8 }),
  single("nome-di-maria", [372.5, -13.5], 42.8, {
    r: 7.5,
    drum: 10,
    cap: 11,
    bays: 8,
    stone: "floodCream",
  }),
  model("synagogue", [-166, 450], 37.1, synagogue, 22),
  single("luca-martina", [416, 316], 43.1, { r: 8, drum: 9, cap: 10, bays: 8 }),
];

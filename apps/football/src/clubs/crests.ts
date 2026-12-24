/** One badge per club, in the colours of its home shirt. Each tells a story of its own and has an outline of its own. */
import { at, circle, type Drawing, poly, rect, star } from "./drawing";
import type { Club } from "./list";

const INK = "#15181d";
const CHALK = "#f7f4ec";
const ring = (n: number): number[] => Array.from({ length: n }, (_, i) => (i * 360) / n);

/** Amber lamp in an eight-cornered plate. */
function lanterns(a: string, b: string): Drawing {
  return [
    { d: poly([28, 3, 72, 3, 97, 28, 97, 72, 72, 97, 28, 97, 3, 72, 3, 28]), fill: b },
    { d: poly([31, 9, 69, 9, 91, 31, 91, 69, 69, 91, 31, 91, 9, 69, 9, 31]), stroke: a, width: 3 },
    { d: "M39 27C39 14 61 14 61 27", stroke: a, width: 5 },
    { d: poly([30, 36, 42, 25, 58, 25, 70, 36]), fill: a },
    { d: poly([32, 39, 68, 39, 63, 73, 37, 73]), fill: a },
    { d: poly([34, 76, 66, 76, 70, 84, 30, 84]), fill: a },
    {
      d: "M50 42C51 50 62 55 61 63C60 74 40 74 39 63C39 56 45 56 45 49C48 52 50 48 50 42Z",
      fill: CHALK,
    },
    { d: "M37 39L40 73M63 39L60 73", stroke: b, width: 3 },
  ];
}

/** The view through the dome of a lookout pavilion. */
function belvedere(a: string, b: string): Drawing {
  return [
    { d: circle(50, 50, 47), fill: b },
    { d: circle(50, 50, 40), fill: a },
    { d: circle(50, 17, 4), fill: b },
    { d: "M24 45C24 14 76 14 76 45Z", fill: b },
    { d: rect(21, 46, 58, 6), fill: b },
    { d: rect(27, 52, 7, 21) + rect(46.5, 52, 7, 21) + rect(66, 52, 7, 21), fill: b },
    { d: rect(19, 73, 62, 7), fill: b },
    { d: "M38 37C40 28 45 24 50 22", stroke: CHALK, width: 3 },
  ];
}

/** The verbena flower of the summer night fair: the flower is the badge. */
function verbena(a: string, b: string): Drawing {
  return [
    ...ring(8).map((deg) => ({ d: circle(...at(50, 50, 32, deg), 16), fill: a })),
    { d: circle(50, 50, 33), fill: a },
    ...ring(8).map((deg) => ({
      d: poly([...at(50, 50, 12, deg - 26), ...at(50, 50, 42, deg), ...at(50, 50, 12, deg + 26)]),
      fill: b,
    })),
    { d: circle(50, 50, 16), fill: CHALK },
    { d: star(50, 50, 12, 5, 5), fill: a },
  ];
}

/** Three curls of the north wind. */
function tramuntana(a: string, b: string): Drawing {
  return [
    { d: "M20 4L80 4Q96 4 96 20L96 80Q96 96 80 96L20 96Q4 96 4 80L4 20Q4 4 20 4Z", fill: a },
    { d: "M13 36L57 36C74 36 76 14 62 14C53 14 50 21 53 26", stroke: b, width: 8 },
    { d: "M13 53L72 53C92 53 92 80 76 80C65 80 63 68 71 66", stroke: CHALK, width: 8 },
    { d: "M13 70L40 70C54 70 54 87 43 87C37 87 35 82 37 79", stroke: b, width: 8 },
  ];
}

/** Peak and river. */
function isar(a: string, b: string): Drawing {
  return [
    { d: poly([50, 2, 92, 26, 92, 74, 50, 98, 8, 74, 8, 26]), fill: a },
    { d: poly([50, 8, 87, 29, 87, 71, 50, 92, 13, 71, 13, 29]), stroke: b, width: 2.5 },
    { d: poly([17, 58, 40, 24, 50, 38, 62, 20, 83, 58]), fill: b },
    {
      d:
        poly([40, 24, 46, 33, 41, 37, 37, 33, 34, 33]) +
        poly([62, 20, 71, 35, 65, 35, 61, 40, 55, 30]),
      fill: "#8fb8a0",
    },
    { d: "M20 68Q30 60 40 68T60 68T80 68", stroke: b, width: 6 },
    { d: "M28 80Q39 73 50 80T72 80", stroke: b, width: 5 },
  ];
}

/** The old power station: three chimneys and the spark. */
function spree(a: string, b: string): Drawing {
  return [
    { d: rect(5, 5, 90, 90), fill: a },
    { d: rect(5, 5, 90, 9) + rect(5, 86, 90, 9), fill: b },
    {
      d: poly([14, 74, 18, 30, 28, 30, 32, 74]) + poly([68, 74, 72, 30, 82, 30, 86, 74]),
      fill: CHALK,
    },
    { d: rect(17, 36, 12, 5) + rect(71, 36, 12, 5), fill: a },
    {
      d: poly([56, 18, 34, 54, 48, 54, 40, 82, 68, 42, 53, 42, 64, 18]),
      fill: b,
      stroke: a,
      width: 3,
    },
    { d: "M12 78L88 78", stroke: CHALK, width: 4 },
  ];
}

/** A canal bridge at dusk, mirrored in the water. */
function navigli(a: string, b: string): Drawing {
  return [
    {
      d: "M8 46C8 16 28 3 50 3C72 3 92 16 92 46L92 70C92 86 70 94 50 98C30 94 8 86 8 70Z",
      fill: b,
    },
    { d: circle(50, 25, 10), fill: a },
    { d: "M14 62C22 32 78 32 86 62L72 62C66 46 34 46 28 62Z", fill: a },
    { d: "M20 43C36 29 64 29 80 43", stroke: a, width: 3 },
    { d: "M25 39L25 46M40 33L40 40M50 32L50 38M60 33L60 40M75 39L75 46", stroke: a, width: 2.5 },
    { d: "M22 71L45 71M55 71L78 71M31 79L69 79M42 87L58 87", stroke: a, width: 4 },
  ];
}

/** The pine cone. */
function pigna(a: string, b: string): Drawing {
  const scales: string[] = [];
  const rows: readonly [number, number][] = [
    [31, 1],
    [42, 2],
    [53, 3],
    [64, 2],
    [75, 1],
  ];
  for (const [y, n] of rows)
    for (let i = 0; i < n; i++) {
      const x = 50 + (i - (n - 1) / 2) * 15;
      scales.push(`M${x - 7.5} ${y}Q${x} ${y + 15} ${x + 7.5} ${y}`);
    }
  return [
    { d: "M50 2C78 2 93 24 93 50C93 76 78 98 50 98C22 98 7 76 7 50C7 24 22 2 50 2Z", fill: a },
    {
      d: "M50 8C74 8 87 27 87 50C87 73 74 92 50 92C26 92 13 73 13 50C13 27 26 8 50 8Z",
      stroke: b,
      width: 2.5,
    },
    {
      d: "M50 18C68 26 75 42 74 57C72 74 62 84 50 87C38 84 28 74 26 57C25 42 32 26 50 18Z",
      fill: b,
    },
    { d: scales.join(""), stroke: a, width: 4 },
    {
      d: "M50 20C44 10 34 10 29 15C36 17 42 20 50 20C56 20 64 17 71 15C66 10 56 10 50 20Z",
      fill: "#56703a",
    },
  ];
}

/** Three gabled houses on the canal. */
function grachten(a: string, b: string): Drawing {
  const windows = [21, 29].flatMap((x) => [rect(x, 45, 4, 7), rect(x, 57, 4, 7)]);
  const more = [68, 76].flatMap((x) => [rect(x, 45, 4, 7), rect(x, 57, 4, 7)]);
  const middle = [43, 53].flatMap((x) => [rect(x, 34, 5, 9), rect(x, 49, 5, 9)]);
  return [
    { d: "M5 5L95 5L95 72Q95 95 72 95L28 95Q5 95 5 72Z", fill: a },
    {
      d: poly([
        16, 72, 16, 38, 20, 38, 20, 31, 24, 31, 24, 25, 30, 25, 30, 31, 34, 31, 34, 38, 38, 38, 38,
        72,
      ]),
      fill: b,
    },
    { d: "M63 72L63 38C69 36 67 24 74 24C81 24 79 36 85 38L85 72Z", fill: b },
    { d: poly([39, 72, 39, 27, 50, 12, 61, 27, 61, 72]), fill: CHALK },
    { d: [...windows, ...more].join(""), fill: a },
    { d: middle.join("") + rect(46, 62, 8, 10) + circle(50, 25, 3.5), fill: a },
    { d: "M16 79Q24 74 33 79T50 79T67 79T84 79M30 87Q40 83 50 87T70 87", stroke: b, width: 4 },
  ];
}

/** The lighthouse and its beams. */
function farol(a: string, b: string): Drawing {
  return [
    { d: circle(50, 50, 47), fill: b },
    { d: poly([43, 28, 7, 20, 5, 46]) + poly([57, 28, 93, 20, 95, 46]), fill: a },
    { d: poly([39, 80, 43, 36, 57, 36, 61, 80]), fill: CHALK },
    {
      d:
        poly([41.7, 50, 58.3, 50, 59.2, 60, 40.8, 60]) + poly([40, 68, 60, 68, 60.9, 78, 39.1, 78]),
      fill: "#d9482f",
    },
    { d: rect(36, 33, 28, 5), fill: CHALK },
    { d: rect(43, 22, 14, 11), fill: a, stroke: CHALK, width: 3 },
    { d: "M40 21Q50 7 60 21Z", fill: CHALK },
    { d: "M19 82Q27 76 35 82T51 82T67 82T81 82", stroke: a, width: 5 },
  ];
}

/** The bridge between two shores, under a coral sun. */
function bogaz(a: string, b: string): Drawing {
  return [
    { d: "M4 12Q50 0 96 12L96 52C96 76 72 90 50 98C28 90 4 76 4 52Z", fill: a },
    { d: "M28 47A22 22 0 0 1 72 47Z", fill: b },
    { d: rect(25, 27, 6, 43) + rect(69, 27, 6, 43), fill: CHALK },
    { d: "M8 51Q20 48 28 28Q50 80 72 28Q80 48 92 51", stroke: CHALK, width: 3.5 },
    { d: "M39 47L39 57M50 54L50 57M61 47L61 57", stroke: CHALK, width: 2 },
    { d: rect(8, 57, 84, 6), fill: CHALK },
    {
      d: "M22 74Q29 69 36 74T50 74T64 74T78 74M36 83Q43 79 50 83T64 83",
      stroke: CHALK,
      width: 3.5,
    },
  ];
}

/** The big wheel. */
function prater(a: string, b: string): Drawing {
  const spokes = ring(8).map((deg) => `M50 45L${at(50, 45, 31, deg).join(" ")}`);
  return [
    { d: circle(50, 50, 47), fill: a },
    { d: poly([50, 45, 29, 89, 37, 89, 50, 59, 63, 89, 71, 89]), fill: INK },
    { d: circle(50, 45, 31), stroke: b, width: 4.5 },
    { d: spokes.join(""), stroke: b, width: 2.5 },
    ...ring(8).map((deg) => ({
      d: circle(...at(50, 45, 31, deg), 6.5),
      fill: b,
      stroke: INK,
      width: 2,
    })),
    { d: circle(50, 45, 7), fill: INK, stroke: b, width: 3 },
  ];
}

/** The astronomical clock. */
function orloj(a: string, b: string): Drawing {
  const hours = ring(12).map(
    (deg) => `M${at(50, 50, 33, deg).join(" ")}L${at(50, 50, 39, deg).join(" ")}`,
  );
  return [
    { d: star(50, 50, 49, 43, 16), fill: b },
    { d: circle(50, 50, 43), fill: a },
    { d: circle(50, 50, 30), stroke: b, width: 2 },
    { d: hours.join(""), stroke: b, width: 3.5 },
    { d: circle(56, 42, 19), stroke: CHALK, width: 3.5 },
    { d: "M50 50L50 21M50 50L71 64", stroke: b, width: 5 },
    { d: star(50, 21, 9, 4, 8), fill: b },
    { d: "M74 60A7 7 0 1 0 74 74A9 9 0 0 1 74 60Z", fill: CHALK },
    { d: circle(50, 50, 5), fill: CHALK },
  ];
}

/** A red sail in the harbour. */
function havnen(a: string, b: string): Drawing {
  const dark = "#22364a";
  return [
    { d: "M8 4L92 4L92 62L50 97L8 62Z", fill: a },
    { d: "M8 4L92 4L92 62L50 97L8 62Z", stroke: dark, width: 4 },
    { d: "M50 12L50 66", stroke: dark, width: 3.5 },
    { d: "M54 14C76 28 82 46 80 60L54 60Z", fill: b },
    { d: "M46 24C34 36 26 48 22 60L46 60Z", fill: CHALK },
    { d: "M20 64L82 64L72 75L31 75Z", fill: dark },
    { d: "M22 80Q31 74 40 80T58 80T76 80", stroke: dark, width: 4 },
  ];
}

/** The little owl. */
function glafka(a: string, b: string): Drawing {
  return [
    { d: "M9 4Q30 16 50 16Q70 16 91 4L94 56C94 80 74 97 50 97C26 97 6 80 6 56Z", fill: a },
    { d: circle(32, 45, 19) + circle(68, 45, 19), fill: b },
    { d: circle(32, 45, 11.5) + circle(68, 45, 11.5), fill: "#e8b62c" },
    { d: circle(33.5, 46, 6) + circle(66.5, 46, 6), fill: INK },
    { d: circle(36, 43, 2.2) + circle(69, 43, 2.2), fill: CHALK },
    { d: "M12 25Q33 19 50 37Q67 19 88 25", stroke: b, width: 6 },
    { d: poly([43, 52, 57, 52, 50, 68]), fill: "#e8b62c" },
    { d: "M29 72L36 78L43 72M57 72L64 78L71 72M43 82L50 88L57 82", stroke: b, width: 4 },
  ];
}

/** Warp, weft and the shuttle, on a diamond. */
function looms(a: string, b: string): Drawing {
  const gold = [36, 50, 64].map((x) => rect(x - 4, 23, 8, 54));
  const weft = [34, 50, 66].map((y) => rect(23, y - 4, 54, 8));
  const over = [
    rect(32, 30, 8, 8),
    rect(60, 30, 8, 8),
    rect(46, 46, 8, 8),
    rect(32, 62, 8, 8),
    rect(60, 62, 8, 8),
  ];
  return [
    { d: poly([50, 1, 99, 50, 50, 99, 1, 50]), fill: a },
    { d: poly([50, 8, 92, 50, 50, 92, 8, 50]), stroke: b, width: 3 },
    { d: gold.join(""), fill: b },
    { d: weft.join(""), fill: CHALK },
    { d: over.join(""), fill: b },
    { d: "M14 62Q38 40 86 38Q62 60 14 62Z", fill: INK, stroke: CHALK, width: 2.5 },
    { d: "M37 53Q50 44 65 45Q52 55 37 53Z", fill: b },
  ];
}

const CRESTS: Readonly<Record<string, (main: string, second: string) => Drawing>> = {
  lanterns,
  belvedere,
  verbena,
  tramuntana,
  isar,
  spree,
  navigli,
  pigna,
  grachten,
  farol,
  bogaz,
  prater,
  orloj,
  havnen,
  glafka,
  looms,
};

export function crestOf(club: Club): Drawing {
  const draw = CRESTS[club.id];
  if (!draw) throw new RangeError(`no crest ${club.id}`);
  return draw(club.home.shirt, club.home.second);
}

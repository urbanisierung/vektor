/** An emblem and a sponsor for every club, all invented. */
import type { Kit } from "../../clubs/list";

type Ctx = OffscreenCanvasRenderingContext2D;
const INK = "#15181d";
const CHALK = "#f6f3ea";

/* Drawn in a square of 100, the crest in 192 texels. */

const path = (d: string): Path2D => new Path2D(d);
function fill(c: Ctx, color: string, d: string): void {
  c.fillStyle = color;
  c.fill(path(d));
}
function line(c: Ctx, color: string, width: number, d: string): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(path(d));
}
const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/**
 * The shield: its ground, then what is in it, then a light rim and a dark hair around, so that it stands off any
 * cloth.
 */
function shield(c: Ctx, outline: string, ground: string, rim: string, inside: () => void): void {
  c.save();
  c.scale(1.92, 1.92);
  c.lineJoin = "round";
  c.lineCap = "round";
  c.save();
  c.clip(path(outline));
  fill(c, ground, outline);
  inside();
  c.restore();
  line(c, INK, 7.5, outline);
  line(c, rim, 4.5, outline);
  c.restore();
}

type Crest = (c: Ctx, kit: Kit) => void;

const HEATER = "M10 8H90V46C90 70 72 86 50 95C28 86 10 70 10 46Z";
const ROUND = circle(50, 50, 44);

export const CRESTS: Readonly<Record<string, Crest>> = {
  // A hanging lantern.
  lanterns: (c, k) =>
    shield(c, HEATER, k.shirt, CHALK, () => {
      line(c, INK, 4, "M50 6V22M42 25C42 16 58 16 58 25");
      fill(c, INK, "M32 34L50 22L68 34ZM34 37H66L60 70H40ZM38 73H62V79H38ZM46 80H54L50 87Z");
      fill(c, CHALK, "M41 42H59L55 65H45Z");
      fill(c, k.shirt, "M50 45C57 54 56 62 50 62C44 62 43 54 50 45Z");
    }),
  // A pavilion with a dome, for the view.
  belvedere: (c, k) =>
    shield(
      c,
      "M50 4C73 4 86 24 86 50S73 96 50 96S14 76 14 50S27 4 50 4Z",
      k.shorts,
      k.shirt,
      () => {
        fill(
          c,
          k.shirt,
          "M28 40C28 16 72 16 72 40ZM26 43H74V49H26ZM31 51H38V72H31ZM46.500 51H53.500V72H46.500ZM62 51H69V72H62ZM24 74H76V80H24Z",
        );
        fill(c, CHALK, circle(50, 17, 4));
        line(c, CHALK, 3, "M22 87C36 83 64 83 78 87");
      },
    ),
  // Five petals.
  verbena: (c, k) =>
    shield(c, ROUND, k.shirt, k.second, () => {
      c.translate(50, 50);
      for (let i = 0; i < 5; i++) {
        fill(c, k.second, "M0 -4C-18 -14 -20 -38 -7 -39L0 -33L7 -39C20 -38 18 -14 0 -4Z");
        c.rotate((Math.PI * 2) / 5);
      }
      fill(c, CHALK, circle(0, 0, 9));
      fill(c, k.shirt, circle(0, 0, 4));
    }),
  // Three gusts.
  tramuntana: (c, k) =>
    shield(c, "M50 3L95 50L50 97L5 50Z", k.shirt, k.second, () => {
      line(c, k.second, 7.5, "M20 38H58C72 38 72 22 61 23C55 24 55 30 59 31");
      line(c, CHALK, 7.5, "M13 52H70C88 52 86 36 76 37C70 38 70 45 74 45");
      line(c, k.second, 7.5, "M22 66H56C70 66 70 80 59 79C53 78 53 72 57 71");
    }),
  // A river under a peak.
  isar: (c, k) =>
    shield(
      c,
      "M22 6H78Q94 6 94 22V78Q94 94 78 94H22Q6 94 6 78V22Q6 6 22 6Z",
      k.shirt,
      CHALK,
      () => {
        fill(c, CHALK, "M6 54L36 18L50 34L62 24L94 54Z");
        line(c, CHALK, 8, "M0 66C16 56 30 56 46 66S78 76 100 64");
        line(c, "#7fc4d8", 8, "M0 82C16 72 30 72 46 82S78 92 100 80");
      },
    ),
  // A power station's chimneys at a bend of the river.
  spree: (c, k) =>
    shield(c, "M50 3L91 26V74L50 97L9 74V26Z", k.shirt, k.second, () => {
      fill(c, k.second, "M26 62V24H36V62ZM40 62V16H50V62ZM54 62V40H76V62Z");
      fill(c, k.shirt, "M58 46H63V54H58ZM67 46H72V54H67Z");
      line(c, CHALK, 8, "M4 72C30 62 42 86 62 80S86 66 98 70");
    }),
  // A bridge over the canal.
  navigli: (c, k) =>
    shield(c, "M30 6H70L94 30V70L70 94H30L6 70V30Z", k.shirt, k.second, () => {
      fill(c, k.second, "M4 58C20 22 80 22 96 58V70H76C72 44 28 44 24 70H4Z");
      line(
        c,
        k.second,
        3.5,
        "M22 36V25M36 30V20M50 28V18M64 30V20M78 36V25M22 25C38 16 62 16 78 25",
      );
      line(c, CHALK, 5, "M18 78C28 73 36 83 46 78S66 73 76 78M32 88C40 85 46 91 54 88S64 85 70 87");
    }),
  // A golden sun behind the arches of an aqueduct.
  aurelia: (c, k) =>
    shield(c, "M10 94V42C10 -8 90 -8 90 42V94Z", k.shirt, CHALK, () => {
      fill(c, "#ffc93c", circle(50, 44, 17));
      line(c, "#ffc93c", 4.5, "M50 14V21M26 24L32 30M74 24L68 30M18 45H27M82 45H73");
      fill(
        c,
        CHALK,
        "M6 58H94V96H80V78C80 66 62 66 62 78V96H56V78C56 66 44 66 44 78V96H38V78C38 66 20 66 20 78V96H6Z",
      );
    }),
  // Gabled houses by the water.
  grachten: (c, k) =>
    shield(c, "M20 4H80V72L50 97L20 72Z", k.shirt, k.second, () => {
      fill(c, k.second, "M24 64V34H28V28H32V20H38V28H42V34H45V64Z");
      fill(c, CHALK, "M48 64V30L55 30C55 18 68 18 68 30L76 30V64Z");
      fill(
        c,
        k.shirt,
        "M31 38H38V47H31ZM31 52H38V64H31ZM55 37H60V46H55ZM65 37H70V46H65ZM55 52H60V64H55Z",
      );
      line(c, CHALK, 4.5, "M24 73C32 69 38 77 46 73S62 69 76 73M36 83C42 80 50 86 64 82");
    }),
  // A lighthouse and its beam.
  farol: (c, k) =>
    shield(c, "M8 8H92V56L50 97L8 56Z", k.second, k.shirt, () => {
      fill(c, k.shirt, "M54 27L96 12V44ZM46 27L4 12V44Z");
      fill(c, CHALK, "M40 36H60L65 80H35ZM42 22H58V33H42ZM40 22L50 12L60 22Z");
      fill(c, "#d8442f", "M39 45H61L62 55H38ZM37 64H63L64 73H36Z");
      line(c, CHALK, 4, "M36 34H64");
    }),
  // A sail on the strait.
  bogaz: (c, k) =>
    shield(c, ROUND, k.shirt, CHALK, () => {
      fill(c, CHALK, "M52 14C76 30 80 50 78 62H52Z");
      fill(c, k.second, "M47 24C30 40 24 52 22 62H47Z");
      fill(c, CHALK, "M18 66H84L74 76H30Z");
      fill(c, k.second, "M0 80C16 72 32 88 50 80S84 72 100 80V100H0Z");
    }),
  // The big wheel.
  prater: (c, k) =>
    shield(
      c,
      "M50 4Q62 12 76 9Q80 22 94 28Q88 40 96 50Q88 60 94 72Q80 78 76 91Q62 88 50 96Q38 88 24 91Q20 78 6 72Q12 60 4 50Q12 40 6 28Q20 22 24 9Q38 12 50 4Z",
      k.shirt,
      CHALK,
      () => {
        line(c, CHALK, 3.5, `${circle(50, 46, 28)}M50 18V74M22 46H78M30 26L70 66M70 26L30 66`);
        line(c, CHALK, 5, "M36 86L50 46L64 86");
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.39;
          fill(c, CHALK, circle(50 + Math.cos(a) * 29, 46 + Math.sin(a) * 29, 5.5));
        }
        fill(c, INK, circle(50, 46, 5));
      },
    ),
  // The dial of an astronomical clock.
  orloj: (c, k) =>
    shield(c, ROUND, k.shirt, k.second, () => {
      line(c, k.second, 5, circle(50, 50, 33));
      line(c, k.second, 3.5, circle(58, 44, 18));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        line(
          c,
          CHALK,
          3,
          `M${50 + Math.cos(a) * 37} ${50 + Math.sin(a) * 37}L${50 + Math.cos(a) * 41} ${50 + Math.sin(a) * 41}`,
        );
      }
      line(c, CHALK, 5, "M50 50L27 34M50 50L66 72");
      fill(c, k.second, circle(27, 34, 6));
      fill(c, CHALK, "M70 62A9 9 0 1 0 74 77A11 11 0 0 1 70 62Z");
    }),
  // A herring above the swell.
  havnen: (c, k) =>
    shield(c, "M50 3L90 36L50 97L10 36Z", k.shorts, k.shirt, () => {
      fill(c, k.shirt, "M24 44C36 28 58 28 70 40L81 32V56L70 48C58 60 36 60 24 44Z");
      fill(c, k.shorts, circle(36, 42, 3.5));
      line(c, k.shorts, 3, "M47 34C52 40 52 48 47 54");
      line(
        c,
        k.second,
        6.5,
        "M20 68C30 60 38 74 50 68S68 60 80 68M34 82C42 76 48 86 56 82S64 78 68 80",
      );
    }),
  // An owl, all eyes.
  glafka: (c, k) =>
    shield(c, "M10 10H90V54C90 80 72 95 50 95S10 80 10 54Z", k.shirt, CHALK, () => {
      fill(c, CHALK, "M20 20L38 28C46 25 54 25 62 28L80 20L77 46C84 70 68 86 50 86S16 70 23 46Z");
      fill(c, k.shirt, `${circle(37, 45, 12)}${circle(63, 45, 12)}`);
      fill(c, "#ffc93c", `${circle(37, 45, 8)}${circle(63, 45, 8)}`);
      fill(c, INK, `${circle(37, 45, 4)}${circle(63, 45, 4)}`);
      fill(c, "#e8952a", "M44 55H56L50 66Z");
      line(c, k.shirt, 3.5, "M38 71L44 75L50 71L56 75L62 71");
    }),
  // A shuttle through the threads.
  looms: (c, k) =>
    shield(c, "M8 6H92V82L71 94L50 82L29 94L8 82Z", k.shirt, k.second, () => {
      line(c, CHALK, 3.5, "M22 10V90M36 10V90M50 10V90M64 10V90M78 10V90");
      fill(c, k.second, "M4 50C24 30 76 30 96 50C76 70 24 70 4 50Z");
      fill(c, INK, "M30 50C36 41 64 41 70 50C64 59 36 59 30 50Z");
      line(c, CHALK, 3.5, "M36 50H64");
    }),
};

export const SPONSORS: Readonly<Record<string, readonly [string, string]>> = {
  lanterns: ["SLOW KETTLE", "TEAHOUSE"],
  belvedere: ["MODEST VIEW", "OPTICIANS"],
  verbena: ["SIESTA", "PILLOWS"],
  tramuntana: ["HOLD YOUR", "HATS"],
  isar: ["DRY SOCK", "LAUNDRY"],
  spree: ["AMPLE", "EXTENSION CORDS"],
  navigli: ["SOGGY", "OAR NOODLES"],
  aurelia: ["ALMOST STRAIGHT", "ROADS"],
  grachten: ["UPRIGHT", "BICYCLES"],
  farol: ["MOSTLY SAFE", "INSURANCE"],
  bogaz: ["SECOND CUP", "FERRIES"],
  prater: ["ROUNDABOUT", "CAKES"],
  orloj: ["NEARLY", "PUNCTUAL"],
  havnen: ["DAMP", "COAT CO"],
  glafka: ["WISE ENOUGH", "BOOKS"],
  looms: ["LOOSE THREAD", "TAILORS"],
};

/** Small signs beside the words, in a square of 100. */
const SIGNS: Readonly<Record<string, string>> = {
  lanterns:
    "M14 42H70V58C70 92 14 92 14 58ZM70 46C94 42 94 72 66 72L68 64C82 64 82 52 70 54ZM28 34C20 24 36 20 28 8H36C44 20 28 24 36 34ZM50 34C42 24 58 20 50 8H58C66 20 50 24 58 34Z",
  belvedere:
    "M8 50C28 18 72 18 92 50C72 82 28 82 8 50ZM50 34a16 16 0 1 0 .1 0ZM50 43a7 7 0 1 1 -.1 0Z",
  verbena: "M62 8A44 44 0 1 0 92 70A36 36 0 0 1 62 8Z",
  tramuntana: "M24 62C24 16 76 16 76 62L94 66V76H6V66Z",
  isar: "M34 8H62V52L84 68C94 78 84 92 70 90L36 68Q34 66 34 60Z",
  spree: "M34 8H43V30H57V8H66V30H74V48C74 62 64 68 55 69V92H45V69C36 68 26 62 26 48V30H34Z",
  navigli: "M62 6C80 14 82 38 70 50L58 40C52 28 52 12 62 6ZM55 42L63 50L22 94L14 86Z",
  aurelia: "M36 8H64L86 92H14ZM47 16V30H53V16ZM46 42V60H54V42ZM45 72V92H55V72Z",
  grachten:
    "M28 40a24 24 0 1 0 .1 0ZM28 50a14 14 0 1 1 -.1 0ZM72 40a24 24 0 1 0 .1 0ZM72 50a14 14 0 1 1 -.1 0ZM30 62L44 28H36V20H56V28H52L74 62L68 66L48 36L36 66Z",
  farol:
    "M50 6L88 20V48C88 72 70 86 50 94C30 86 12 72 12 48V20ZM30 48L44 64L72 36L64 30L44 50L38 42Z",
  bogaz: "M8 56H92L76 82H24ZM28 34H68V52H28ZM50 12H62V30H50Z",
  prater: "M50 8a42 42 0 1 0 .1 0ZM50 34a16 16 0 1 1 -.1 0Z",
  orloj: "M50 6a44 44 0 1 0 .1 0ZM50 16a34 34 0 1 1 -.1 0ZM45 24H55V46L72 58L66 66L45 52Z",
  havnen: "M28 8L42 20H58L72 8L94 30L80 44L74 40V92H26V40L20 44L6 30Z",
  glafka:
    "M6 18C24 10 40 14 48 24V88C38 78 22 76 6 82ZM94 18C76 10 60 14 52 24V88C62 78 78 76 94 82Z",
  looms:
    "M22 6a16 16 0 1 0 .1 0ZM78 6a16 16 0 1 0 .1 0ZM30 30L84 90L74 92L46 62ZM70 30L16 90L26 92L54 62Z",
};

const FACES = [
  `800 {}px "Barlow Condensed", "Roboto Condensed", "Arial Narrow", Arial, sans-serif`,
  `700 {}px Georgia, "Times New Roman", serif`,
  `italic 800 {}px "Trebuchet MS", "Segoe UI", sans-serif`,
  `700 {}px "Courier Prime", "Courier New", monospace`,
];

/** The word on the chest in a box of 576 by 192, one colour: the shirt's print. */
export function paintSponsor(c: Ctx, id: string): void {
  const [first, second] = SPONSORS[id]!;
  const n = Object.keys(SPONSORS).indexOf(id);
  const face = FACES[n % FACES.length]!;
  /** How the two lines share the box: the longer word is the small one. */
  const big = second.length <= first.length ? 1 : 0;
  c.save();
  c.fillStyle = "#fff";
  c.strokeStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.save();
  c.translate(16, 46);
  c.scale(1.08, 1.08);
  c.fill(path(SIGNS[id]!), "evenodd");
  c.restore();
  const word = (text: string, size: number, baseline: number): void => {
    c.font = face.replace("{}", String(size));
    c.fillText(text, 352, baseline, 410);
  };
  if (n % 3 === 0) c.fillRect(147, 93, 410, 9);
  word(first, big === 0 ? 76 : 52, big === 0 ? 85 : 80);
  word(second, big === 1 ? 76 : 52, big === 1 ? 166 : 152);
  c.restore();
}

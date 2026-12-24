/** What the shirts wear beyond `Kit`, the keepers, and who changes when two look alike. */
import { type Club, CLUBS, type Hex, type Kit, type Pattern } from "./list";

export type Collar = "crew" | "v" | "polo" | "band" | "lace" | "wrap";
/** A faint second pattern woven into the cloth, drawn over the shirt under numbers and crest. */
export interface Fine {
  motif: "pinline" | "chevron" | "dots" | "grid" | "wave" | "diamond" | "zigzag" | "rays";
  /** Centimetres on the shirt from one repeat to the next. */
  pitch: number;
  /** Line or dot width as a share of `pitch`, 0..1. */
  weight: number;
  /** Turn in degrees, clockwise. */
  angle: number;
  colour: Hex;
  /** Opacity, 0..1. */
  alpha: number;
}
export interface KitStyle {
  collar: Collar;
  /** Of collar, cuffs and the seam down the shorts. */
  trim: Hex;
  fine: Fine;
}

const style = (
  collar: Collar,
  trim: Hex,
  motif: Fine["motif"],
  pitch: number,
  weight: number,
  angle: number,
  colour: Hex,
  alpha = 0.22,
): KitStyle => ({ collar, trim, fine: { motif, pitch, weight, angle, colour, alpha } });

const INK: Hex = "#15181d";
const CHALK: Hex = "#f1eee6";

const STYLES: Readonly<Record<string, KitStyle>> = {
  lanterns: style("crew", INK, "rays", 9, 0.12, 0, CHALK),
  belvedere: style("v", "#23443c", "grid", 5, 0.08, 45, CHALK, 0.3),
  verbena: style("wrap", "#f08a24", "dots", 3.5, 0.45, 0, "#f08a24"),
  tramuntana: style("band", "#e7d3a1", "wave", 4, 0.2, -12, CHALK),
  isar: style("polo", CHALK, "diamond", 6, 0.1, 0, CHALK),
  spree: style("crew", "#d7f03c", "zigzag", 7, 0.12, 0, "#d7f03c", 0.18),
  navigli: style("v", "#7a1f3a", "wave", 6, 0.14, 0, CHALK),
  pigna: style("lace", CHALK, "chevron", 4.5, 0.18, 180, "#40200f"),
  grachten: style("band", "#f36f21", "pinline", 2.5, 0.12, 90, CHALK, 0.18),
  farol: style("polo", "#1e5fa8", "rays", 6, 0.2, 0, CHALK),
  bogaz: style("v", "#f2665b", "wave", 3, 0.16, -45, CHALK),
  prater: style("lace", INK, "dots", 5, 0.25, 45, CHALK),
  orloj: style("wrap", "#c8a24a", "diamond", 9, 0.06, 0, "#c8a24a", 0.3),
  havnen: style("crew", "#22364a", "grid", 4, 0.07, 0, "#22364a"),
  glafka: style("band", CHALK, "chevron", 6, 0.12, 0, CHALK),
  looms: style("polo", "#e0b13a", "grid", 2, 0.25, 45, CHALK, 0.16),
};

export function styleOf(club: Club): KitStyle {
  return STYLES[club.id]!;
}

export const VISIONS = ["normal", "deutan", "protan"] as const;
export type Vision = (typeof VISIONS)[number];

/** Machado, Oliveira and Fernandes 2009, severity 1, on linear RGB. */
const SEES: Readonly<Record<Vision, readonly number[]>> = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  deutan: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  protan: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
};

const linear = (hex: string): number[] =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

function lab(hex: string, vision: Vision): [number, number, number] {
  const m = SEES[vision];
  const c = linear(hex);
  const [r, g, b] = [0, 3, 6].map((row) =>
    Math.min(1, Math.max(0, m[row]! * c[0]! + m[row + 1]! * c[1]! + m[row + 2]! * c[2]!)),
  ) as [number, number, number];
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIE76 difference of two colours as `vision` sees them: 0 the same, 100 black and white. */
export function difference(a: string, b: string, vision: Vision): number {
  const p = lab(a, vision);
  const q = lab(b, vision);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
/** CIE L*, 0..100. */
export const lightness = (hex: string): number => lab(hex, "normal")[0];

/** Share of the shirt that shows `second`. */
const SHARE: Readonly<Record<Pattern, number>> = {
  plain: 0,
  stripes: 0.45,
  hoops: 0.45,
  halves: 0.5,
  sash: 0.2,
  sleeves: 0.22,
  pinstripes: 0.1,
};

/** The one colour a shirt has from the gantry: both colours mixed by their area. */
export function seen(kit: Kit): Hex {
  const share = SHARE[kit.pattern];
  const b = linear(kit.second);
  return `#${linear(kit.shirt)
    .map((v, i) => {
      const c = v * (1 - share) + b[i]! * share;
      const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(s * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
}

/** Apart for every kind of sight, and in lightness alone. */
function apartBy(a: Kit, b: Kit, delta: number, light: number): boolean {
  const p = seen(a);
  const q = seen(b);
  return (
    Math.abs(lightness(p) - lightness(q)) >= light &&
    VISIONS.every((v) => difference(p, q, v) >= delta)
  );
}

const srgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
const rgbApart = (a: string, b: string): number => {
  const q = srgb(b);
  return Math.hypot(...srgb(a).map((v, i) => v - q[i]!));
};

/** Shirts must differ in their base colour too, not only in the mix of a pattern: that is what one sees close up. */
const shirtsApart = (a: Kit, b: Kit): boolean =>
  apartBy(a, b, 24, 16) &&
  difference(a.shirt, b.shirt, "normal") >= 30 &&
  Math.abs(lightness(a.shirt) - lightness(b.shirt)) >= 16 &&
  rgbApart(a.shirt, b.shirt) > 0.31;

const plain = (shirt: Hex, print: Hex): Kit => ({
  shirt,
  second: print,
  pattern: "plain",
  shorts: shirt,
  socks: shirt,
  print,
});

/** Keepers' colours from dark to light: some of them always differ from any two shirts. */
const GLOVED = {
  night: plain("#101216", "#c9f24a"),
  plum: plain("#4a1259", CHALK),
  navy: plain("#10306e", "#8fe3ff"),
  ruby: plain("#a3123a", CHALK),
  violet: plain("#8a35d6", CHALK),
  azure: plain("#1583d8", CHALK),
  flame: plain("#ff5a1f", INK),
  magenta: plain("#ff2e9a", INK),
  grass: plain("#2fb457", INK),
  grey: plain("#8d949c", INK),
  cyan: plain("#22d3e0", INK),
  lime: plain("#b6f22c", INK),
  sun: plain("#ffd91c", INK),
  rose: plain("#ffb3c8", INK),
  white: plain("#fbfbf8", INK),
} as const;

const pair = (a: keyof typeof GLOVED, b: keyof typeof GLOVED): readonly [Kit, Kit] => [
  GLOVED[a],
  GLOVED[b],
];
/** The two keeper kits a club owns. */
export const KEEPERS: Readonly<Record<string, readonly [Kit, Kit]>> = {
  lanterns: pair("azure", "plum"),
  belvedere: pair("flame", "navy"),
  verbena: pair("lime", "night"),
  tramuntana: pair("magenta", "sun"),
  isar: pair("flame", "grey"),
  spree: pair("magenta", "white"),
  navigli: pair("cyan", "night"),
  pigna: pair("navy", "lime"),
  grachten: pair("grass", "white"),
  farol: pair("ruby", "night"),
  bogaz: pair("sun", "plum"),
  prater: pair("cyan", "grass"),
  orloj: pair("azure", "rose"),
  havnen: pair("night", "lime"),
  glafka: pair("violet", "sun"),
  looms: pair("magenta", "night"),
};

/** For the pairings in which neither shirt of the visitors will do: light or dark, with a sash in their colour if that still reads. */
const thirds = (club: Club): Kit[] => {
  const light: Kit = { ...plain("#f6f4ee", INK), second: club.home.shirt };
  const dark: Kit = { ...plain("#14161b", CHALK), second: club.home.shirt };
  return [{ ...light, pattern: "sash" }, { ...dark, pattern: "sash" }, light, dark];
};

export interface Kits {
  home: Kit;
  away: Kit;
  homeKeeper: Kit;
  awayKeeper: Kit;
}

/** `keeper`: which of its two kits a keeper would rather wear. The home side always plays in its home kit. */
export function kitsFor(home: Club, away: Club, opts: { keeper?: 0 | 1 } = {}): Kits {
  const shirt = home.home;
  const other = [away.home, away.away, ...thirds(away)].find((k) => shirtsApart(shirt, k))!;
  const keeperOf = (club: Club, taken: Kit | null): Kit => {
    const own = KEEPERS[club.id]!;
    const first = opts.keeper ?? 0;
    return [own[first], own[1 - first]!, ...Object.values(GLOVED)].find(
      (k) =>
        [shirt, other].every(
          (s) => apartBy(k, s, 22, 12) && difference(k.shirt, s.shirt, "normal") >= 30,
        ) &&
        (!taken || apartBy(k, taken, 18, 0)),
    )!;
  };
  const homeKeeper = keeperOf(home, null);
  return { home: shirt, away: other, homeKeeper, awayKeeper: keeperOf(away, homeKeeper) };
}

/** Every club has a style: a club added to the list without one fails at once. */
for (const club of CLUBS) if (!STYLES[club.id]) throw new RangeError(`no style ${club.id}`);

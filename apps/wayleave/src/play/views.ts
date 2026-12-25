/** The data views: their words and their colours. The sim gives bytes, 0 nothing there, 1 bad or none, to 255 good or much. */
import { ITEMS, LAND_SIDE, PLAY, VIEW_SIDE, WORLD } from "@vektor/wayleave-wasm";

/** The README's numbers. */
export const View = {
  power: 0,
  water: 1,
  waste: 2,
  landValue: 3,
  happiness: 4,
  air: 5,
  noise: 6,
  fire: 7,
  police: 8,
  health: 9,
  education: 10,
  leisure: 11,
  transit: 12,
  traffic: 13,
  density: 14,
  level: 15,
  /** The page makes it from `City.flood`. */
  flood: 16,
} as const;

export interface ViewInfo {
  name: string;
  low: string;
  high: string;
  about: string;
  /** supply: has it or not. scale: bad to good. amount: little to much. */
  kind: "supply" | "scale" | "amount";
}

const info = (
  kind: ViewInfo["kind"],
  name: string,
  low: string,
  high: string,
  about: string,
): ViewInfo => ({ kind, name, low, high, about });

export const VIEWS: readonly ViewInfo[] = [
  info(
    "supply",
    "Power",
    "No power",
    "Powered",
    "Warm dark colours have no power and light ones are supplied.",
  ),
  info(
    "supply",
    "Water",
    "No water",
    "Supplied",
    "Warm dark colours have no water and light ones are supplied.",
  ),
  info(
    "supply",
    "Waste",
    "Not collected",
    "Collected",
    "Warm dark colours are left with their rubbish and light ones are served.",
  ),
  info(
    "amount",
    "Land value",
    "Cheap",
    "Dear",
    "The darker the colour, the more the land is worth.",
  ),
  info(
    "scale",
    "Happiness",
    "Unhappy",
    "Happy",
    "Dark colours are unhappy places and light ones are happy.",
  ),
  info(
    "scale",
    "Air",
    "Dirty",
    "Clean",
    "Dark colours mean foul air and light ones mean clean air.",
  ),
  info("scale", "Noise", "Loud", "Quiet", "Dark colours are loud places and light ones are quiet."),
  info(
    "scale",
    "Fire cover",
    "Unprotected",
    "Protected",
    "Light colours are well guarded against fire and dark ones are not.",
  ),
  info(
    "scale",
    "Police",
    "Unsafe",
    "Safe",
    "Light colours are safe streets and dark ones lack police.",
  ),
  info(
    "scale",
    "Health",
    "No care",
    "Well cared for",
    "Light colours have doctors within reach and dark ones do not.",
  ),
  info(
    "scale",
    "Education",
    "No schools",
    "Well taught",
    "Light colours have schools within reach and dark ones do not.",
  ),
  info(
    "scale",
    "Leisure",
    "Nothing to do",
    "Plenty to do",
    "Light colours have parks and pastimes nearby and dark ones do not.",
  ),
  info(
    "scale",
    "Transit",
    "Not served",
    "Well served",
    "Light colours are near a good line and dark ones are far from any.",
  ),
  info(
    "scale",
    "Traffic",
    "Jammed",
    "Flowing",
    "Dark colours are jammed roads and light ones flow freely.",
  ),
  info(
    "amount",
    "Density",
    "Sparse",
    "Crowded",
    "The darker the colour, the more people live and work there.",
  ),
  info(
    "amount",
    "Level",
    "Modest",
    "Grand",
    "The darker the colour, the higher the level of the building.",
  ),
  info(
    "scale",
    "Floods",
    "Often wet",
    "Dry",
    "Dark colours go under in a small flood and light ones stay dry in a great one.",
  ),
];

/** Floods that the view tells apart, metres, and what land is worth that each still reaches. */
const FLOODS: readonly [number, number][] = [
  [3, 170],
  [2, 85],
  [1, 1],
];
/** What a flood leaves dry, in the grid of the views: `flood` gives heights of the land, half as far apart, over the whole world. */
export function floods(flood: (level: number) => ArrayLike<number> | null, out: Uint8Array): void {
  out.fill(255);
  const first = (WORLD - PLAY) / 8;
  for (const [level, worth] of FLOODS) {
    const wet = flood(level);
    if (!wet) continue;
    for (let j = 0; j < VIEW_SIDE; j++)
      for (let i = 0; i < VIEW_SIDE; i++)
        if (wet[(first + 2 * j + 1) * LAND_SIDE + first + 2 * i + 1])
          out[j * VIEW_SIDE + i] = worth;
  }
}

/** redgreen: safe for deuteranopia and protanopia. blueyellow: safe for tritanopia. */
export type Palette = "standard" | "redgreen" | "blueyellow";

type Lab = [number, number, number];

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const byte = (c: number) => Math.round(Math.min(1, Math.max(0, gamma(c))) * 255);

function lab(hex: number): Lab {
  const [r, g, b] = [16, 8, 0].map((shift) => linear(((hex >> shift) & 255) / 255)) as Lab;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function paint([L, a, b]: Lab, out: Uint8Array, at: number): void {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  out[at] = byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[at + 1] = byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  out[at + 2] = byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}

/* Colours from value 0 to 255. Lightness runs one way in each, so it reads without hue too. */
const SCALE: Record<Palette, readonly number[]> = {
  standard: [0xa02c2c, 0xe09a2a, 0xc8f5a8],
  redgreen: [0x8a3b00, 0x9a95a0, 0xbfe6ff],
  blueyellow: [0x8f1d2c, 0xc4868c, 0xbdf7f2],
};
/* Supply: the warning at 0, then power, water, waste. */
const SUPPLY: Record<Palette, readonly [number, readonly number[]]> = {
  standard: [0xb02a28, [0xffee99, 0xb4e0ff, 0xc8efb0]],
  redgreen: [0x9c4400, [0xfff2a8, 0xbfe3ff, 0xe6dcff]],
  blueyellow: [0xa8202c, [0xcdf7f2, 0xc4ecff, 0xd2f5d8]],
};
/* Amounts are told apart by lightness, so one set serves every palette. */
const AMOUNT: Record<number, readonly number[]> = {
  [View.landValue]: [0xf7ecb0, 0xb98a1c, 0x664000],
  [View.density]: [0xf3d9f5, 0xa45cc0, 0x4c1268],
  [View.level]: [0xccf0e6, 0x2f97a0, 0x08405c],
};

function stops(view: number, palette: Palette): readonly number[] {
  const { kind } = VIEWS[view]!;
  if (kind === "amount") return AMOUNT[view]!;
  if (kind === "scale") return SCALE[palette];
  const [warning, supplied] = SUPPLY[palette];
  return [warning, supplied[view]!];
}

/** How strongly the colour covers the paled city. */
function cover(kind: ViewInfo["kind"], v: number): number {
  if (kind === "supply") return 165 + (25 * v) / 255;
  if (kind === "scale") return v < 128 ? 205 - (55 * v) / 128 : 150 + (30 * (v - 128)) / 127;
  if (v >= 64) return 150 + (50 * (v - 64)) / 191;
  const t = v / 64;
  return 150 * t * t * (3 - 2 * t);
}

function make(view: number, palette: Palette): Uint8Array {
  const points = stops(view, palette).map(lab);
  const lengths = points.slice(1).map((p, i) => Math.hypot(...p.map((c, k) => c - points[i]![k]!)));
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  const out = new Uint8Array(1024);
  for (let v = 0; v < 256; v++) {
    // By the length of the way through OKLab, so equal steps of the value look equal.
    let along = (v / 255) * whole;
    let i = 0;
    while (i < lengths.length - 1 && along > lengths[i]!) along -= lengths[i++]!;
    const t = Math.min(1, along / lengths[i]!);
    const [a, b] = [points[i]!, points[i + 1]!];
    paint(a.map((c, k) => c + (b[k]! - c) * t) as Lab, out, v * 4);
    out[v * 4 + 3] = Math.round(cover(VIEWS[view]!.kind, v));
  }
  return out;
}

const made = new Map<string, Uint8Array>();

/** 256 sRGB colours with alpha, one per value. Cached: do not write into it. */
export function ramp(view: number, palette: Palette): Uint8Array {
  const key = `${palette}${view}`;
  let out = made.get(key);
  if (!out) made.set(key, (out = make(view, palette)));
  return out;
}

/** Swatches from low to high; only the ends have words. */
export function legend(
  view: number,
  palette: Palette,
  steps = 5,
): { color: string; label: string }[] {
  const colors = ramp(view, palette);
  const { low, high } = VIEWS[view]!;
  return Array.from({ length: steps }, (_, i) => {
    const at = Math.round((i / (steps - 1)) * 255) * 4;
    return {
      color: `rgb(${colors[at]} ${colors[at + 1]} ${colors[at + 2]})`,
      label: i === 0 ? low : i === steps - 1 ? high : "",
    };
  });
}

const BY_ITEM: Record<(typeof ITEMS)[number], number> = {
  "wind-turbine": View.power,
  "water-tower": View.water,
  "small-park": View.leisure,
  "primary-school": View.education,
  "gas-plant": View.power,
  "coal-plant": View.power,
  "solar-field": View.power,
  "battery-hall": View.power,
  "pump-station": View.water,
  "sewage-works": View.water,
  "recycling-yard": View.waste,
  landfill: View.waste,
  incinerator: View.waste,
  clinic: View.health,
  hospital: View.health,
  "fire-house": View.fire,
  "fire-station": View.fire,
  "police-post": View.police,
  "police-station": View.police,
  "high-school": View.education,
  university: View.education,
  library: View.education,
  playground: View.leisure,
  square: View.leisure,
  "big-park": View.leisure,
  "sports-ground": View.leisure,
  pool: View.leisure,
  stadium: View.leisure,
  "town-hall": View.happiness,
  court: View.police,
  museum: View.leisure,
  theatre: View.leisure,
  "market-hall": View.leisure,
  "bus-depot": View.transit,
  "tram-depot": View.transit,
  "railway-station": View.transit,
  harbour: View.traffic,
  "heating-plant": View.power,
  "weather-station": View.education,
  observatory: View.education,
};

/** The view of an item of `ITEMS`, -1 if there is no such item. */
export function viewOfItem(item: number): number {
  const name = ITEMS[item];
  return name ? BY_ITEM[name] : -1;
}

/** The view to show while a tool is in the hand, or -1. */
export function viewOfTool(tool: {
  do: string;
  kind?: number;
  item?: number;
  zone?: number;
}): number {
  return tool.do === "place" && tool.item !== undefined ? viewOfItem(tool.item) : -1;
}

/** As the display lists them. */
export const DATA_VIEWS: readonly (readonly [name: string, ends: readonly [string, string]])[] =
  VIEWS.map((v) => [v.name, [v.low, v.high]]);

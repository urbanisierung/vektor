/** What the ground is made of, what people did to the fields, and the grass on them. */
import {
  type Engine,
  type GrassKind,
  type LandField,
  type Material,
  type Rgb,
  type Terrain,
  isLean,
} from "@vektor/engine";
import { GROUND } from "../road/surfaces";
import { SURFACES } from "../surfaces";
import { Taken } from "../venue/ground";
import { type Country, Cover, FIELDS, FIRST_FIELD, type Land } from "./read";
import type { readFar } from "@vektor/shell/far";
import { LAND } from "./surfaces";

type FieldName = (typeof FIELDS)[number];

interface Stuff {
  /** Of `SURFACES`. */
  layer?: string;
  color: Rgb;
  /** How large its pattern is. */
  size?: number;
  roughness?: number;
  grass?: GrassKind | undefined;
  /** 0..255 */
  dense?: number;
}
const GOLD: Rgb = [0.34, 0.27, 0.1];

/** In the order of the layers: first those of `Cover`, then the fields', then what lies far away. */
const STUFF: Readonly<Record<string, Stuff>> = {
  turf: {
    layer: "turf",
    color: [1, 1, 1],
    grass: { height: 0.07, color: [0.11, 0.18, 0.035], dry: 0.05 },
    dense: 150,
  },
  meadow: {
    layer: "meadow",
    color: [1, 1, 1],
    grass: { height: 0.46, color: [0.13, 0.19, 0.04], flowers: [0.8, 0.62, 0.05], dry: 0.3 },
    dense: 235,
  },
  wood: {
    layer: "litter",
    color: [1, 1, 1],
    grass: { height: 0.24, color: [0.06, 0.11, 0.025], dry: 0.1 },
    dense: 45,
  },
  gravel: { layer: "gravel", color: [0.62, 0.58, 0.52] },
  asphalt: { layer: "asphalt", color: [1.5, 1.5, 1.5] },
  stones: { layer: "gravel", color: [0.8, 0.8, 0.8], size: 2 },
  soil: { layer: "soil", color: [1, 1, 1] },
  mown: {
    layer: "turf",
    color: [1.25, 1.3, 1],
    size: 1.3,
    grass: { height: 0.09, color: [0.16, 0.23, 0.05], dry: 0.15 },
    dense: 190,
  },
  hay: {
    layer: "turf",
    color: [2, 1.55, 1.5],
    size: 1.3,
    grass: { height: 0.07, color: [0.26, 0.25, 0.09], dry: 0.8 },
    dense: 130,
  },
  grass: {
    layer: "meadow",
    color: [1.1, 1.05, 1],
    grass: { height: 0.52, color: [0.15, 0.2, 0.045], flowers: [0.75, 0.75, 0.7], dry: 0.4 },
    dense: 255,
  },
  wheat: {
    layer: "crop",
    color: [0.36, 0.36, 0.13],
    grass: { height: 0.72, color: [0.27, 0.26, 0.09], dry: 0.85 },
    dense: 255,
  },
  barley: {
    layer: "crop",
    color: [0.62, 0.5, 0.22],
    grass: { height: 0.66, color: GOLD, dry: 1 },
    dense: 255,
  },
  maize: {
    layer: "crop",
    color: [0.13, 0.24, 0.05],
    grass: { height: 0.6, color: [0.09, 0.17, 0.03] },
    dense: 150,
  },
  // Crowns from afar, the rock and the last snow of the Tauern.
  crowns: { color: [0.03, 0.05, 0.018], roughness: 1 },
  rock: { color: [0.24, 0.23, 0.21], roughness: 0.95 },
  snow: { color: [0.75, 0.78, 0.82], roughness: 0.8 },
};
export type Dress = Readonly<Record<string, Partial<Stuff>>>;

const NAMES = Object.keys(STUFF);
const layerOf = (name: string): number => NAMES.indexOf(name);

const ROWS: Record<FieldName, Omit<NonNullable<LandField["rows"]>, "direction"> | null> = {
  mown: { work: "swaths", apart: 9, strength: 0.24 },
  hay: { work: "hay", apart: 6.4, strength: 0.85 },
  grass: { work: "swaths", apart: 24, strength: 0.05 },
  wheat: { work: "ruts", apart: 21, strength: 0.9 },
  barley: { work: "ruts", apart: 18, strength: 0.9 },
  maize: { work: "furrows", apart: 0.75, strength: 0.7 },
  soil: { work: "furrows", apart: 0.5, strength: 0.5 },
};

export type Rows = Partial<typeof ROWS>;

/** 0..1, the same for the same field. */
const chance = (i: number, salt: number): number => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** No two neighbours were sown on one day. */
export const landFields = (fields: Country["fields"], own: Rows = {}): LandField[] =>
  fields.map(([kind, degrees], i) => {
    const name = FIELDS[kind]!;
    const light = 0.84 + 0.34 * chance(i, 1);
    const warm = 0.9 + 0.22 * chance(i, 2);
    const rows = { ...ROWS, ...own }[name];
    return {
      layer: layerOf(name),
      tint: [light * warm, light, light * (2 - warm) * 0.95],
      ...(rows && { rows: { ...rows, direction: (degrees * Math.PI) / 180 } }),
    };
  });

export function createGround(
  engine: Engine,
  land: Land,
  { cover, fields }: Country,
  far: ReturnType<typeof readFar>,
  taken: Uint8Array,
  dress: Dress = {},
  rows?: Rows,
  /** What the far land is where nothing else is said. */
  low = "meadow",
  // The last snow lies in the gullies over 2300 m.
  snow = 1780,
): void {
  const stuffOf = (name: string): Stuff => ({ ...STUFF[name]!, ...dress[name] });
  const { side, spacing, heights } = land;
  const sizes: Record<string, number> = { ...GROUND.layers, ...LAND.layers };
  const layers = NAMES.map((name) => {
    const { layer, color, size = 1, roughness = 1 } = stuffOf(name);
    const material: Material = {
      baseColor: color,
      roughness,
      ...(stuffOf(name).grass && { translucency: 1 }),
    };
    if (layer) {
      material.layer = SURFACES[layer]!;
      material.tiling = 1 / (sizes[layer]! * size);
    }
    return engine.addMaterial(material);
  });
  const dense = NAMES.map((name) => stuffOf(name).dense);
  const density = new Uint8Array(side * side);
  for (let i = 0; i < density.length; i++) {
    // Where people sit they have trodden it down.
    if (taken[i] !== Taken.free) cover[i] = Cover.turf;
    const v = cover[i]!;
    const layer = v < FIRST_FIELD ? v : layerOf(FIELDS[fields[v - FIRST_FIELD]![0]]!);
    density[i] = taken[i] === Taken.built ? 0 : (dense[layer] ?? 0);
  }
  const half = ((side - 1) * spacing) / 2;
  const terrain: Terrain = {
    side,
    spacing,
    min: [-half, -half],
    heights,
    cover,
    layers,
    fields: landFields(fields, rows),
    halved: isLean(engine.context.quality.tier),
    beyond: {
      reach: far.reach,
      peaks: [1700],
      snow,
      layers: {
        low: layerOf(low),
        wood: layerOf("crowns"),
        steep: layerOf("rock"),
        high: layerOf("snow"),
      },
      map: far,
    },
  };
  engine.setTerrain(terrain);
  engine.setGrass({ density, kinds: NAMES.map((name) => stuffOf(name).grass ?? null) });
}

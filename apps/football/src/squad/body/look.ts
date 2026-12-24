/** The numbers paint.wgsl reads for everybody: skin, hair, kit, number, sweat. */
import type { Rgb } from "@vektor/engine";
import type { Kit, Pattern } from "../../clubs/list";
import { linear } from "../../colour";
import { BEARDS, HAIRS, type Person } from "./person";

/** vec4 per person, `row(n)` in the shader. */
export const ROWS = 12;
const PATTERNS: readonly Pattern[] = [
  "plain",
  "stripes",
  "hoops",
  "halves",
  "sash",
  "sleeves",
  "pinstripes",
];

export interface Wear {
  kit: Kit;
  /** 0 home, 1 away: whose crest and digits. */
  team: number;
  /** 0: none. */
  number: number;
  /** Index into the names of prints.ts, -1 for none. */
  name: number;
  captain: boolean;
  /** A referee has no crest and no word on the chest. */
  plain?: boolean;
  gloves?: Rgb;
}

export function writeLook(out: Float32Array, i: number, p: Person, w: Wear): void {
  const { kit } = w;
  const rows: readonly (readonly [Rgb, number])[] = [
    [p.tone, 0], // sweat, see `writeState`
    [p.hair.color, BEARDS.indexOf(p.beard)],
    [linear(kit.shirt), PATTERNS.indexOf(kit.pattern)],
    [linear(kit.second), w.number],
    [linear(kit.shorts), w.name],
    [linear(kit.socks), w.team],
    [linear(kit.print), w.plain ? 1 : 0],
    [p.boots[0], 0], // dirt
    [p.boots[1], w.captain ? 1 : 0],
    [p.iris, (p.seed % 4096) / 4096],
    [[p.brows, p.age, HAIRS.indexOf(p.hair.style)], p.face.man],
    [w.gloves ?? [0.6, 0.62, 0.6], 0],
  ];
  rows.forEach(([rgb, last], n) => out.set([...rgb, last], (i * ROWS + n) * 4));
}

/** What changes during a match: 0..1 each. */
export function writeState(out: Float32Array, i: number, sweat: number, dirt: number): void {
  out[i * ROWS * 4 + 3] = sweat;
  out[(i * ROWS + 7) * 4 + 3] = dirt;
}

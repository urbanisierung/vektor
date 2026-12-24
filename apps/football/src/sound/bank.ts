/** Makes every buffer, the ones heard first first. Pure: for the worker and the offline render. */
import { SONGS } from "../mood";
import { chant, recipes, type SoundName, whistle } from "./crowd";
import { WHISTLES } from "./heard";
import type { Stems } from "./synth";

export type BufferName = SoundName | `whistle${number}` | `chant${number}.${number}`;
export interface Made {
  name: BufferName;
  rate: number;
  stems: Stems;
}

/** Effects are short and bright: full bandwidth. Crowd and theme need no top octave. */
const FULL = 48_000;
const HALF = 24_000;
const LONG: readonly SoundName[] = [
  "murmur",
  "theme",
  "excite",
  "roar",
  "groan",
  "applause",
  "jeer",
  "rain",
];

/** `clubs`: the ids of home and away, whose chants are sung. */
export function* bank(clubs: readonly [string, string]): Generator<Made> {
  const full = recipes(FULL);
  for (const name of Object.keys(full) as SoundName[])
    if (!LONG.includes(name)) yield { name, rate: FULL, stems: full[name]() };
  for (const [phase, blasts] of Object.entries(WHISTLES))
    for (const [i, [, long]] of blasts!.entries())
      yield { name: `whistle${Number(phase) * 8 + i}`, rate: FULL, stems: whistle(FULL, long) };
  const half = recipes(HALF);
  for (const name of LONG) yield { name, rate: HALF, stems: half[name]() };
  for (let i = 0; i < SONGS.length; i++)
    for (let camp = 0; camp < 2; camp++)
      yield { name: `chant${camp}.${i}`, rate: HALF, stems: chant(HALF, i, clubs[camp]!) };
}

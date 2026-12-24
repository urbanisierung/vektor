/** Who plays for a club. Now all of a team are alike but for chance and their place; workstream `clubs` gives them names and gifts. */
import { SKILLS, type Skills, SQUAD, type TeamSheet } from "@vektor/football-wasm";
import type { Club } from "./list";

export interface Footballer {
  /** On the shirt. */
  name: string;
  number: number;
  skills: Skills;
  /** For face, hair, build: the same person always looks the same. */
  seed: number;
}

/** Numbers 0..1 from a text and a count, the same everywhere. */
export function chance(text: string, n: number): number {
  let h = 2_166_136_261 ^ n;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16_777_619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

export function squadOf(club: Club): readonly Footballer[] {
  return Array.from({ length: SQUAD }, (_, i) => {
    const keeper = i === 0 || i === 11;
    const roll = (k: number): number => chance(club.id, i * 64 + k);
    const skills = Object.fromEntries(
      SKILLS.map((name, k) => [name, Math.min(1, club.strength - 0.12 + 0.24 * roll(k))]),
    ) as Skills;
    skills.keeping = keeper ? club.strength : 0.1;
    skills.height = 1.72 + 0.2 * roll(40) + (keeper ? 0.06 : 0);
    skills.left = roll(41) < 0.24 ? 1 : 0;
    return { name: `PLAYER ${i + 1}`, number: i + 1, skills, seed: Math.floor(roll(42) * 2 ** 31) };
  });
}

export function sheetOf(club: Club): TeamSheet {
  return {
    plan: { formation: club.formation, pressing: 0.5, width: 0.5, direct: 0.5, line: 0.5 },
    squad: squadOf(club).map((p) => p.skills),
  };
}

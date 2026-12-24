/** The body below the neck, with its kit: one mesh for everybody of a kind, at 1.80 m. */
import { Mould, type Skinned } from "@vektor/people";
import { boots } from "./boots";
import { shirt, shorts, sleeves, socks } from "./kit";
import type { Ctx } from "./limbs";
import type { Level } from "./mould";
import { boneRest, KINDS } from "./person";
import { Region } from "./regions";
import { limbs } from "./skin";
import { together } from "./anatomy";

export function mouldAthlete(kind: number, level: Level): Skinned {
  const of = KINDS[kind]!;
  const c: Ctx = {
    m: new Mould(),
    kind: of,
    level,
    rest: boneRest(kind, 1),
    wide: of.build.shoulders,
    flesh: of.build.weight,
  };
  shirt(c);
  sleeves(c);
  shorts(c);
  socks(c);
  boots(c);
  const made = c.m.build();
  seams(made.mesh.vertices);
  return together([made, ...limbs(c)]);
}

/** Front and back of the shirt are two sheets: one normal where they meet. */
function seams(v: Float32Array): void {
  const at = new Map<string, number[]>();
  for (let o = 0; o < v.length; o += 8) {
    const region = Math.floor(v[o + 6]! / 8);
    if (region !== Region.shirtFront && region !== Region.shirtBack) continue;
    const key = `${v[o]!.toFixed(4)},${v[o + 1]!.toFixed(4)},${v[o + 2]!.toFixed(4)}`;
    const same = at.get(key);
    if (same) same.push(o);
    else at.set(key, [o]);
  }
  for (const same of at.values()) {
    if (same.length < 2) continue;
    const n = [3, 4, 5].map((i) => same.reduce((sum, o) => sum + v[o + i]!, 0));
    const l = Math.hypot(...n) || 1;
    for (const o of same) for (let i = 0; i < 3; i++) v[o + 3 + i] = n[i]! / l;
  }
}

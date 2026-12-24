import { bone, Mould, type P3, type Skinned } from "@vektor/people";
import type { Level } from "./mould";
import { boneRest } from "./person";
import { Region, shiftOf } from "./regions";

export function mouldAthlete(kind: number, level: Level): Skinned {
  const rest = boneRest(kind, 1);
  const at = (name: string): P3 => {
    const o = bone(name) * 3;
    return [rest[o]!, rest[o + 1]!, rest[o + 2]!];
  };
  const m = new Mould();
  const limb = (region: Region, from: string, to: string, r: number): void => {
    m.shift = shiftOf(region);
    const [a, b] = [at(from), at(to)];
    m.sheet({
      nu: 6 + 6 * level,
      nv: 6,
      closed: true,
      at(u, v, out) {
        const w = u * Math.PI * 2;
        out[0] = a[0] + (b[0] - a[0]) * v + Math.cos(w) * r;
        out[1] = a[1] + (b[1] - a[1]) * v;
        out[2] = a[2] + (b[2] - a[2]) * v + Math.sin(w) * r;
      },
      pull: () => [[bone(from), 1]],
    });
  };
  limb(Region.shorts, "hips", "spine", 0.14);
  limb(Region.shirtFront, "spine", "neck", 0.14);
  limb(Region.skin, "neck", "head", 0.055);
  for (const s of ["L", "R"]) {
    limb(Region.skin, `arm${s}`, `fore${s}`, 0.047);
    limb(Region.skin, `fore${s}`, `hand${s}`, 0.038);
    limb(Region.shorts, `thigh${s}`, `shin${s}`, 0.078);
    limb(Region.sock, `shin${s}`, `foot${s}`, 0.052);
    limb(Region.boot, `foot${s}`, `toe${s}`, 0.045);
  }
  return m.build();
}

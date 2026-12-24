/** Bodies. Now a jointed dummy; workstream `players` puts people in its place: anything skinned to the bones of packages/people. */
import { bone, Mould, restPose, AVERAGE, type Skinned } from "@vektor/people";
import { Mesher, type V3 } from "@vektor/shell";

/** Bone, to which other bone it reaches, thickness. */
const LIMBS: readonly (readonly [string, string, number])[] = [
  ["hips", "spine", 0.14],
  ["spine", "chest", 0.135],
  ["chest", "neck", 0.15],
  ["neck", "head", 0.055],
  ...["L", "R"].flatMap((s) => [
    [`arm${s}`, `fore${s}`, 0.047] as const,
    [`fore${s}`, `hand${s}`, 0.038] as const,
    [`thigh${s}`, `shin${s}`, 0.078] as const,
    [`shin${s}`, `foot${s}`, 0.052] as const,
    [`foot${s}`, `toe${s}`, 0.045] as const,
  ]),
];

const ball = (r: number, p: V3): Mesher => {
  const m = new Mesher();
  const rows = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return [-Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  m.lathe(rows.toReversed(), 12, p, "y");
  return m;
};

export function mouldDummy(): Skinned & { rest: Float32Array; bones: number } {
  const rest = restPose({ ...AVERAGE, height: 1.8, shoulders: 1.08 });
  const at = (name: string): V3 => {
    const o = bone(name) * 3;
    return [rest[o]!, rest[o + 1]!, rest[o + 2]!];
  };
  const mould = new Mould(1);
  for (const [from, to, thick] of LIMBS) {
    const [a, b] = [at(from), at(to)];
    const limb = new Mesher();
    limb.pipe([a, b], thick, 12);
    mould.add(limb.build(60), bone(from));
    mould.add(ball(thick * 1.02, a).build(60), bone(from));
  }
  const [x, y, z] = at("head");
  mould.add(ball(0.11, [x, y + 0.09, z]).build(60), bone("head"));
  return { ...mould.build(), rest, bones: rest.length / 3 };
}

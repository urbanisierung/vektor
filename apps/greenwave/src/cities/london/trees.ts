/** Plane trees in early April: trunks that fork, twigs without leaves. Grown by a rule, as `TreeLook.grow` wants them. */
import { Mesher, type V3 } from "@vektor/shell";
import type { TreeLook } from "../../street/trees";

type Tree = ReturnType<NonNullable<TreeLook["grow"]>>;
/** Into how many a branch forks, by how often it has forked before. */
const FORKS = [4, 3, 2, 2, 3] as const;

const random = (seed: number): number => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** `most`: how often it forks; `thick` makes up for the twigs that are missing. */
function wood(shape: number, most: number, thick: number): Mesher {
  const m = new Mesher();
  const branch = (from: V3, way: V3, long: number, radius: number, path: number): void => {
    // By its place in the tree, so that the coarse tree is the fine one without its ends.
    const next = (n: number, a: number, b: number): number =>
      a + (b - a) * random(path * 17.3 + n + shape * 1000);
    const depth = Math.floor(Math.log(path) / Math.log(5) + 1e-6);
    const [dx, dy, dz] = way;
    const mid: V3 = [
      from[0] + dx * long * 0.5 + next(0, -0.07, 0.07) * long,
      from[1] + dy * long * 0.5,
      from[2] + dz * long * 0.5 + next(1, -0.07, 0.07) * long,
    ];
    // They bend up towards the light.
    const to: V3 = [from[0] + dx * long, from[1] + dy * long + long * 0.08, from[2] + dz * long];
    const last = depth === FORKS.length;
    m.pipe(last ? [from, to] : [from, mid, to], radius * thick, [8, 5, 4, 3, 3, 3][depth]!);
    if (depth >= most) return;
    const forks = FORKS[depth]!;
    const turn = next(2, 0, 6.28);
    for (let i = 0; i < forks; i++) {
      const a = turn + (i / forks) * Math.PI * 2 + next(3 + i, -0.4, 0.4);
      const open = next(8 + i, 0.4, 0.78);
      const raw: V3 = [
        dx * Math.cos(open) + Math.cos(a) * Math.sin(open),
        dy * Math.cos(open) + 0.12,
        dz * Math.cos(open) + Math.sin(a) * Math.sin(open),
      ];
      const size = Math.hypot(...raw);
      branch(
        to,
        [raw[0] / size, raw[1] / size, raw[2] / size],
        long * next(13 + i, 0.6, 0.78),
        radius * (depth ? 0.5 : 0.55),
        path * 5 + i,
      );
    }
  };
  branch([0, -0.3, 0], [0, 1, 0], 4.4, 0.27, 1);
  return m;
}

export const PLANES: TreeLook = {
  kind: 2,
  grow: (shape): Tree => ({
    levels: [
      { wood: null, leaves: null },
      { wood: wood(shape, 5, 1).build(50), leaves: null },
      { wood: wood(shape, 3, 1.35).build(50), leaves: null },
    ],
  }),
  size: 1.15,
  leaves: [1, 1, 1],
  bark: [0.62, 0.56, 0.46],
  glow: [0, 0, 0],
};

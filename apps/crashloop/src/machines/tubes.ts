/** The pneumatic post: glass tubes under the ceilings that grow with the cluster, one drop per machine. */
import type { Ref } from "@vektor/cluster";
import type { V3 } from "@vektor/shell";
import { roomOf } from "../building/plan";
import { INLET } from "./journey";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { boxes, sculpt } from "./shapes";
import { Group, Pose } from "./stage";
import { BELT, FOOT, Lines, LINE, ROOT, stretches, wayTo } from "./ways";
import type { World } from "./world";

export const RADIUS = 0.125;
const QUIET = { castsShadow: false } as const;
/** Metres between two sleeves. */
const SLEEVE = 2.4;

/** Along +Y with length 1, open at both ends. */
const GLASS = sculpt((m) =>
  m.lathe(
    [
      [0, RADIUS],
      [1, RADIUS],
    ],
    18,
    [0, 0, 0],
    "y",
  ),
);
const ring = (half: number, inner: number, outer: number) =>
  sculpt((m) =>
    m.lathe(
      [
        [-half, inner],
        [-half, outer - 0.006],
        [-half + 0.006, outer],
        [half - 0.006, outer],
        [half, outer - 0.006],
        [half, inner],
      ],
      18,
      [0, 0, 0],
      "y",
    ),
  );
const COLLAR = ring(0.035, RADIUS - 0.002, RADIUS + 0.014);
const FLANGE = ring(0.012, RADIUS - 0.002, RADIUS + 0.07);
/** Where tubes meet: a cast box with a lid and screws. */
const BOX = boxes(
  [[0, 0, 0], [0.15, 0.15, 0.15], 0.03],
  [[0, 0, 0.152], [0.11, 0.11, 0.008], 0.006],
  [[0, 0, -0.152], [0.11, 0.11, 0.008], 0.006],
  ...([-1, 1] as const).flatMap((x) =>
    ([-1, 1] as const).flatMap((y) =>
      ([-1, 1] as const).map(
        (z) => [[x * 0.085, y * 0.085, z * 0.162], [0.009, 0.009, 0.004], 0.003] as const,
      ),
    ),
  ),
);
/** A rod up to the ceiling with its plate. */
const HANGER = boxes(
  [
    [0, 0.21, 0],
    [0.006, 0.21, 0.006],
  ],
  [[0, 0.435, 0], [0.045, 0.006, 0.045], 0.004],
);
/** Funnel with a rubber lip: the end of a drop. */
const MOUTH = sculpt((m) =>
  m.lathe(
    [
      [0, RADIUS - 0.004],
      [0, RADIUS + 0.045],
      [0.03, RADIUS + 0.045],
      [0.09, RADIUS + 0.012],
      [0.12, RADIUS + 0.012],
      [0.12, RADIUS - 0.004],
    ],
    18,
    [0, 0, 0],
    "y",
  ),
);
const PLATE = boxes([[0, 0, 0], [0.62, 0.13, 0.012], 0.008]);

export interface Tubes {
  /** Way from the desk to a machine, for parcels. Builds what is missing of it. */
  way(stand: Stand): readonly V3[];
  /** The machine is gone. */
  drop(ref: Ref): void;
}

export function createTubes({ stage }: Pick<World, "stage">): Tubes {
  const lines = new Lines();
  const joints = new Set<string>();
  const drops = new Map<Ref, { stand: Stand; points: readonly V3[]; group: Group }>();
  const lay = (group: Group | null, a: V3, b: V3): void => {
    const parts = stretches(a, b);
    parts.forEach((part, i) => {
      const { room } = part;
      const own = group ?? new Group(stage, room);
      own.add([GLASS, LOOKS.tube, QUIET]).span(...part.a, ...part.b);
      const d = [0, 1, 2].map((k) => part.b[k]! - part.a[k]!) as [number, number, number];
      const length = Math.hypot(...d);
      const u = d.map((v) => v / length) as [number, number, number];
      const flat = Math.abs(u[1]) < 0.5;
      // `span` looks along the tube; a ring of length 1 would stretch, so it is turned instead.
      const place = (mesh: typeof COLLAR, look: (typeof LOOKS)["brass"], s: number): void => {
        const at = new Pose(part.a[0] + u[0] * s, part.a[1] + u[1] * s, part.a[2] + u[2] * s);
        const rx = Math.abs(u[2]) > 0.5 ? Math.PI / 2 : 0;
        const rz = Math.abs(u[0]) > 0.5 ? Math.PI / 2 : 0;
        own.put([mesh, look, QUIET], at, 0, 0, 0, 1, 1, 1, 0, rx, rz);
        if (flat && mesh === COLLAR) own.put([HANGER, LOOKS.steel, QUIET], at, 0, RADIUS - 0.1, 0);
      };
      if (i > 0) place(FLANGE, LOOKS.brass, 0.012);
      if (i < parts.length - 1) place(FLANGE, LOOKS.brass, length - 0.012);
      const count = Math.floor(length / SLEEVE);
      for (let k = 1; k <= count; k++) place(COLLAR, LOOKS.brass, (k * length) / (count + 1));
    });
  };
  const joint = (p: V3): void => {
    const key = p.map((v) => v.toFixed(2)).join();
    if (joints.has(key)) return;
    joints.add(key);
    const [part] = stretches(p, [p[0], p[1] + 0.01, p[2]]);
    if (part)
      new Group(stage, part.room).put([BOX, LOOKS.graphiteLight, QUIET], new Pose(...p), 0, 0, 0);
  };

  // The desk: in from the street, out to the building.
  const lobby = roomOf("lobby");
  const desk = new Group(stage, lobby);
  lay(desk, INLET[0]!, INLET[1]!);
  for (const [x] of [INLET[1]!, ROOT]) {
    joint([x, LINE, BELT.z]);
    lay(desk, [x, 1.42, BELT.z], [x, LINE, BELT.z]);
    desk.put([MOUTH, LOOKS.brass, QUIET], new Pose(x, 1.38, BELT.z), 0, 0, 0);
  }
  desk.put(
    [FLANGE, LOOKS.brass, QUIET],
    new Pose(-1.9, LINE, 22.18),
    0,
    0,
    0,
    1,
    1,
    1,
    0,
    Math.PI / 2,
  );
  const sign = new Pose(-1.9, LINE + 0.34, 22.15, Math.PI);
  desk.put([PLATE, LOOKS.graphite, QUIET], sign, 0, 0, 0);
  new Label(stage, lobby, LOOKS.white, sign, [0, -0.055, 0.015], 0.11, { middle: true }).write(
    "The Internet",
  );

  const drop = (ref: Ref): void => {
    drops.get(ref)?.group.remove();
    drops.delete(ref);
  };
  return {
    drop,
    way(stand) {
      const known = drops.get(stand.ref);
      if (known?.stand === stand) return known.points;
      drop(stand.ref);
      const { points, trunk } = wayTo(stand.namespace, stand.pose);
      const branch = points[trunk - 1]!.map((v) => v.toFixed(2)).join();
      for (let i = 1; i < points.length - 1; i++) {
        const zone = i < trunk ? "trunk" : branch;
        for (const [a, b] of lines.add(zone, points[i - 1]!, points[i]!)) lay(null, a, b);
        joint(points[i]!);
      }
      const group = new Group(stage, stand.room);
      const { pose } = stand;
      lay(group, points.at(-1)!, points.at(-2)!);
      group.put([MOUTH, LOOKS.brass, QUIET], pose, 0, FOOT, 0);
      drops.set(stand.ref, { stand, points, group });
      return points;
    },
  };
}

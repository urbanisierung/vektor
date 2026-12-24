/**
 * The container port: ship-to-shore cranes on the quays of Newark, Elizabeth, Bayonne and Red Hook, 78 m to the top of their frames and
 * 108 m to the tip of a raised boom, and behind them the stacks of containers.
 */
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

interface Quay {
  id: string;
  /** The ends of the quay's edge in the world's metres, and the way to the water. */
  ends: readonly [P2, P2];
  water: P2;
  cranes: number;
  /** Colour of the frame and of the boom. */
  paint: readonly [StuffName, StuffName];
  /** Which cranes have their booms up: every so many. */
  up: number;
  /** Stacks behind: from and to along the quay (0..1), and metres inland. */
  stacks: readonly (readonly [number, number, number, number])[];
}

export const QUAYS: readonly Quay[] = [
  {
    id: "port-newark",
    ends: [
      [-14244, 6228],
      [-15084, 7824],
    ],
    water: [0.885, 0.466],
    cranes: 12,
    paint: ["steelBlue", "steelWhite"],
    up: 3,
    stacks: [
      [0.02, 0.3, 62, 104],
      [0.36, 0.64, 62, 104],
      [0.7, 0.98, 62, 104],
      [0.06, 0.34, 130, 172],
      [0.4, 0.62, 130, 172],
    ],
  },
  {
    id: "elizabeth-north",
    ends: [
      [-14245, 6230],
      [-15745, 5006],
    ],
    water: [0.635, -0.773],
    cranes: 8,
    paint: ["steelRed", "steelWhite"],
    up: 4,
    stacks: [
      [0.08, 0.34, 62, 104],
      [0.42, 0.68, 62, 104],
      [0.74, 0.94, 62, 104],
      [0.14, 0.4, 128, 160],
    ],
  },
  {
    id: "elizabeth-south",
    ends: [
      [-15084, 7824],
      [-15760, 7480],
    ],
    water: [-0.454, 0.89],
    cranes: 4,
    paint: ["steelWhite", "steelRed"],
    up: 2,
    stacks: [[0.1, 0.9, 62, 108]],
  },
  {
    id: "red-hook-cranes",
    ends: [
      [-3520, 5071],
      [-3246, 4851],
    ],
    water: [-0.625, -0.78],
    cranes: 4,
    paint: ["steelBlue", "steelBlue"],
    up: 2,
    stacks: [[0.3, 0.75, 52, 80]],
  },
  {
    id: "port-jersey",
    ends: [
      [-9720, 6246],
      [-9005, 6642],
    ],
    water: [-0.485, 0.875],
    cranes: 6,
    paint: ["steelWhite", "steelBlue"],
    up: 3,
    stacks: [
      [0.06, 0.44, 58, 100],
      [0.54, 0.92, 58, 100],
    ],
  },
];

/** The same number from the same place every time, 0..1. */
const chance = (i: number): number => {
  const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A crane at `x` on the quay: its rails run at z = 6 and 36, its boom reaches towards -z. */
function crane(kit: Kit, q: Quay, x: number, raised: boolean): void {
  const [frame, boom] = q.paint;
  const at = (dx: number, y: number, z: number): V3 => [x + dx, y, z];
  const [front, back, deck] = [6, 36, 46];
  const main = kit.near(frame);
  for (const dx of [-10, 10]) {
    for (const z of [front, back]) {
      main.bar(at(dx, -3, z), at(dx, deck, z), 1.5);
      kit.near("steelDark").box(at(dx, 0.9, z), [6, 1.8, 1.8]);
      kit.solid(at(dx, -3, z), at(dx, deck, z), 2);
    }
    main.bar(at(dx, 17, front), at(dx, 17, back), 1, 1.6);
    main.bar(at(dx, 17, front), at(dx, deck - 1, back), 0.7);
    main.bar(at(dx, deck - 1, front), at(dx, deck - 1, back), 0.9, 1.2);
    // The frame above, and what holds the boom.
    main.bar(at(dx, deck, front), at(dx * 0.3, 78, front + 5), 1.1);
    main.bar(at(dx * 0.3, 78, front + 5), at(dx * 0.45, deck + 2, back + 8), 0.7);
    kit.far(frame).bar(at(dx, -3, front), at(dx, deck, front), 1.8, 1.8);
    kit.far(frame).bar(at(dx, -3, back), at(dx, deck, back), 1.8, 1.8);
    kit.far(frame).bar(at(dx, deck, front), at(dx * 0.3, 78, front + 5), 1.2, 1.2);
  }
  for (const z of [front, back]) {
    main.bar(at(-10, 17, z), at(10, 17, z), 1, 1.6);
    main.bar(at(-10, deck, z), at(10, deck, z), 1.2, 1.6);
  }
  main.bar(at(-3, 78, front + 5), at(3, 78, front + 5), 1.4, 1.4, true);
  // The girder over the yard and the boom over the water.
  const tip: V3 = raised ? at(0, deck + 62, front - 14) : at(0, deck + 1, front - 62);
  const hinge: V3 = at(0, deck + 1, front - 1);
  for (const dx of [-3.6, 3.6]) {
    const side = (p: V3): V3 => [p[0] + dx, p[1], p[2]];
    main.bar(at(dx, deck + 1, front - 1), at(dx, deck + 1, back + 16), 0.9, 2, true);
    kit.near(boom).bar(side(hinge), side(tip), 0.9, 1.9, true);
    for (const k of raised ? [0.55] : [0.5, 0.92]) {
      const hold: V3 = [
        x + dx,
        hinge[1] + (tip[1] - hinge[1]) * k + 1,
        hinge[2] + (tip[2] - hinge[2]) * k,
      ];
      kit.near("lineDark").line([at(dx * 0.8, 78, front + 5), hold], 0.14);
    }
    kit.near("lineDark").line([at(dx * 0.8, 78, front + 5), at(dx, deck + 2, back + 15)], 0.14);
  }
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    const p: V3 = [x, hinge[1] + (tip[1] - hinge[1]) * t, hinge[2] + (tip[2] - hinge[2]) * t];
    kit.near(boom).bar([x - 3.6, p[1], p[2]], [x + 3.6, p[1], p[2]], 0.5, 0.6);
    if (k % 2 === 0) kit.near("lineLamp").lamp([p[0], p[1] - 1.4, p[2]], 0.25, 20);
  }
  kit.far(frame).bar(at(0, deck + 1, front), at(0, deck + 1, back + 16), 8, 2);
  kit.far(boom).bar(hinge, tip, 8, 1.9);
  // Machinery house, the driver's cab, and on some a box on the ropes.
  kit.near("white").box(at(0, deck + 5.6, back + 2), [9, 6, 15]);
  kit.near("steelDark").box(at(0, deck + 9, back + 2), [9.6, 0.6, 15.6]);
  kit.far("white").box(at(0, deck + 5.6, back + 2), [9, 6, 15]);
  const out = raised ? 20 : -28 - Math.round(chance(x) * 20);
  kit.near("white").box(at(0, deck - 1.8, out), [3.4, 2.6, 4]);
  kit.near("glass").box(at(0, deck - 1.8, out - 2.1), [3, 1.8, 0.2]);
  if (!raised && chance(x + 1) > 0.5) {
    for (const dx of [-2.5, 2.5])
      kit.near("lineDark").line([at(dx, deck - 3, out), at(dx, 27.6, out)], 0.1);
    kit.near("steelTan").box(at(0, 26.3, out), [12.2, 2.6, 2.4]);
  }
  kit.near("lampWarm").box(at(0, deck - 0.6, front + 8), [3, 0.3, 1]);
  kit.both("lineLampRed").lamp(raised ? [tip[0], tip[1] + 1, tip[2]] : at(0, 79.6, front + 5), 0.5);
  kit.solid(at(0, deck + 1, front), at(0, deck + 1, back + 16), 9, 3);
  kit.solid(hinge, tip, 9, 3);
  kit.solid(at(0, deck, front + 5), at(0, 78, front + 5), 8, 2);
}

const BOXES = ["steelRed", "steelBlue", "steelGreen", "steelWhite", "steelTan"] as const;

/** Stacks of containers, one to four high, in rows along the quay. */
function stack(kit: Kit, x0: number, x1: number, z0: number, z1: number): void {
  const [bays, rows] = [Math.floor((x1 - x0) / 12.7), Math.floor((z1 - z0) / 3.6)];
  for (let i = 0; i < bays; i++)
    for (let j = 0; j < rows; j++) {
      const seed = Math.round(x0) * 7 + i * 31 + j * 5 + z0;
      const high = Math.floor(chance(seed) * 5);
      // A colour of its own for every box that shows: the top one, and the one under it at the ends.
      for (let k = 0; k < high; k++) {
        const colour = BOXES[Math.floor(chance(seed + k * 13.3) * BOXES.length)]!;
        kit
          .near(colour)
          .box(
            [x0 + i * 12.7 + 6.3, -0.5 + k * 2.65 + 1.3, z0 + j * 3.6 + 1.8],
            [12.2, 2.6, 2.5],
            false,
          );
      }
    }
  const chunk = (x1 - x0) / 3;
  for (let i = 0; i < 3; i++)
    kit
      .far(BOXES[Math.floor(chance(x0 + i + z0) * 3)]!)
      .walls(rect(x0 + chunk * (i + 0.5), (z0 + z1) / 2, chunk - 1, z1 - z0), {
        from: -0.5,
        to: 6,
      });
}

function port(q: Quay): Model {
  const [a, b] = q.ends;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bearing = (Math.atan2(q.water[0], -q.water[1]) * 180) / Math.PI;
  const turn = (bearing * Math.PI) / 180;
  // Which way along the quay the model's x runs.
  const flip = Math.sign((b[0] - a[0]) * Math.cos(turn) + (b[1] - a[1]) * Math.sin(turn));
  const along = (t: number): number => (t - 0.5) * long * flip;
  return {
    id: q.id,
    at: [(a[0] + b[0]) / 2, 3, (a[1] + b[1]) / 2],
    bearing,
    far: 2200,
    build(kit) {
      for (let i = 0; i < q.cranes; i++)
        crane(
          kit,
          q,
          along((i + 0.5 + (chance(i + long) - 0.5) * 0.35) / q.cranes),
          i % q.up === 1,
        );
      for (const [t0, t1, z0, z1] of q.stacks) {
        const [x0, x1] = [along(t0), along(t1)];
        stack(kit, Math.min(x0, x1), Math.max(x0, x1), z0, z1);
      }
    },
  };
}

export const harbour: readonly Model[] = QUAYS.map(port);

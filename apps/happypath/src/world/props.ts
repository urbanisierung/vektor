/** What stands on the terraces: who or what does the work there. Everything is built around its own origin and faces +z. */
import type { MaterialId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball, sheet, turned } from "../look/forms";
import { type Kit, Model } from "../look/kit";
import { dice } from "../look/noise";
import type { Node } from "../rules/bpmn";

export type Scene =
  | "counter"
  | "machine"
  | "post"
  | "bench"
  | "door"
  | "shelves"
  | "kitchen"
  | "stairs"
  | "kennel"
  | "car"
  | "desk";

/** By the type of the task, unless the file says otherwise (`happy:scene`). */
export function sceneOf(node: Node): Scene {
  if (node.scene) return node.scene as Scene;
  if (node.marker === "service" || node.marker === "script" || node.marker === "businessRule")
    return "machine";
  if (node.marker === "send" || node.marker === "receive") return "post";
  if (node.marker === "manual") return "bench";
  return "counter";
}

export interface Prop {
  model: Model;
  /** Half of the room it takes. */
  half: readonly [number, number];
  /** Where a thing that one can get here floats. */
  offer: V3;
  /** Where somebody stands who works here, or null. */
  clerk: V3 | null;
  /** Wheels that turn: middle, radius, speed. */
  gears: readonly (readonly [V3, number, number])[];
  /** Where smoke comes out. */
  smoke: V3 | null;
  /** Where a lamp hangs. */
  lamp: V3 | null;
}

interface Tools {
  kit: Kit;
  m: Model;
  roll: ReturnType<typeof dice>;
  wood: MaterialId;
  dark: MaterialId;
  brass: MaterialId;
  iron: MaterialId;
  glow: MaterialId;
}

const AWNINGS = [0xc8452f, 0x2e7f86, 0xd99a2b, 0x4e7d4a, 0x8a4f86] as const;

/** Striped cloth from a wall down over a counter, scalloped at its hem. */
function awning(t: Tools, w: number, back: V3, front: V3, colour: number): void {
  const { kit, m } = t;
  const stripes = Math.max(5, Math.round(w / 0.42) | 1);
  for (let i = 0; i < stripes; i++) {
    const cloth = kit.stuff.of("cloth", i % 2 ? 0xf4ead6 : colour, { translucency: 0.5 });
    const [a, b] = [(i / stripes - 0.5) * w, ((i + 1) / stripes - 0.5) * w];
    sheet(
      m.round(cloth),
      4,
      10,
      (u, v) => {
        const x = a + (b - a) * u;
        const hang = v > 0.8 ? (v - 0.8) * 5 : 0;
        const k = Math.min(1, v / 0.8);
        const sag = -0.09 * Math.sin(k * Math.PI);
        const scallop = hang * (0.14 + 0.1 * Math.sin(u * Math.PI));
        return [
          x,
          back[1] + (front[1] - back[1]) * k + sag - scallop,
          back[2] + (front[2] - back[2]) * k + hang * 0.015,
        ];
      },
      true,
    );
  }
}

/** A lantern of brass and glass that hangs from its top. */
export function lantern(m: Model, kit: Kit, at: V3, size = 1): void {
  const { brass, glow } = kit.stuff;
  const warm = glow(5.5, 3.1, 1.1);
  const s = size;
  turned(
    m.round(brass),
    at,
    [
      [-0.02 * s, 0.03 * s],
      [-0.05 * s, 0.05 * s],
      [-0.12 * s, 0.13 * s],
      [-0.14 * s, 0.13 * s],
    ]
      .map(([y, r]) => [y!, r!] as const)
      .toReversed(),
    12,
  );
  ball(m.round(warm), [at[0], at[1] - 0.25 * s, at[2]], [0.085 * s, 0.11 * s, 0.085 * s], 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    const [x, z] = [Math.cos(a) * 0.12 * s, Math.sin(a) * 0.12 * s];
    m.flat(brass).box([at[0] + x, at[1] - 0.26 * s, at[2] + z], [0.008 * s, 0.14 * s, 0.008 * s]);
  }
  m.flat(brass).box([at[0], at[1] - 0.41 * s, at[2]], [0.11 * s, 0.015 * s, 0.11 * s], 0.005);
}

function shelf(
  t: Tools,
  x: number,
  z: number,
  w: number,
  h: number,
  rows: number,
  fill: "papers" | "books" | "jars",
): void {
  const { kit, m, roll, wood, dark } = t;
  const side = m.flat(wood);
  for (const s of [-1, 1]) side.box([x + (s * w) / 2, h / 2, z], [0.045, h / 2, 0.24], 0.012);
  m.flat(dark).box([x, h / 2, z - 0.21], [w / 2, h / 2, 0.02]);
  side.box([x, h + 0.04, z], [w / 2 + 0.1, 0.05, 0.3], 0.015);
  const tones = [0xc8452f, 0x2e6f78, 0xd9a441, 0x6b7f4a, 0x7a4b63, 0xe8dcc0, 0x3e5a7a].map((c) =>
    kit.stuff.of("cloth", c),
  );
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + (r / rows) * (h - 0.1);
    side.box([x, y, z], [w / 2, 0.022, 0.23], 0.006);
    const room = (h - 0.1) / rows - 0.05;
    if (fill === "papers") {
      // Pigeon holes, some of them full.
      const n = Math.max(3, Math.round(w / 0.3));
      for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + ((i + 0.5) / n) * w;
        side.box([x - w / 2 + (i / n) * w, y + room / 2, z], [0.012, room / 2, 0.22]);
        const full = roll();
        if (full < 0.25) continue;
        const layers = 1 + Math.floor(full * 4);
        for (let k = 0; k < layers; k++)
          m.flat(tones[k === 1 ? Math.floor(roll(0, 7)) : 5]!).box(
            [cx + roll(-0.01, 0.01), y + 0.04 + k * 0.032, z + 0.03 + roll(-0.02, 0.04)],
            [(w / n) * 0.4, 0.012, 0.17],
            0.004,
            roll(-0.05, 0.05),
          );
      }
    } else
      for (let bx = x - w / 2 + 0.1; bx < x + w / 2 - 0.12;) {
        const thick = fill === "books" ? roll(0.035, 0.075) : 0.09;
        const high = room * roll(0.62, 0.92);
        if (fill === "books") {
          if (roll() > 0.08)
            m.flat(tones[Math.floor(roll(0, 7))]!).box(
              [bx + thick, y + high / 2 + 0.02, z + 0.04],
              [thick * 0.94, high / 2, 0.15],
              0.008,
            );
        } else
          turned(
            m.round(
              kit.stuff.of("lacquer", [0xe8d9b8, 0x3f7f7a, 0xc96f3b][Math.floor(roll(0, 3))]!),
            ),
            [bx + 0.09, y + 0.022, z],
            [
              [0, 0],
              [0, 0.075],
              [high * 0.7, 0.085],
              [high * 0.8, 0.05],
              [high * 0.95, 0.055],
              [high * 0.95, 0],
            ],
            14,
          );
        bx += thick * 2 + (fill === "jars" ? 0.06 : 0.006);
      }
  }
}

/** A counter with a clerk behind it, pigeon holes and an awning. */
function counter(t: Tools): Omit<Prop, "model"> {
  const { m, wood, dark, brass, kit, roll } = t;
  const top = m.flat(kit.stuff.of("lacquer", 0x2b4f49, { clearcoat: 0.4 }));
  m.flat(wood).box([0, 0.5, 0.55], [1.7, 0.5, 0.3], 0.03);
  for (let i = -3; i <= 3; i++) m.flat(dark).box([i * 0.47, 0.52, 0.87], [0.17, 0.36, 0.02], 0.015);
  top.box([0, 1.05, 0.55], [1.84, 0.05, 0.43], 0.03);
  m.flat(brass).box([0, 0.06, 0.88], [1.7, 0.05, 0.03], 0.01);
  shelf(t, 0, -1.05, 3.3, 2.5, 6, "papers");
  const poles = [-1.85, 1.85];
  for (const x of poles) {
    turned(
      m.round(brass),
      [x, 0, 1.15],
      [
        [0, 0.09],
        [0.08, 0.09],
        [0.12, 0.04],
        [2.55, 0.035],
        [2.62, 0.07],
        [2.7, 0],
      ],
      14,
    );
    m.flat(wood).box([x, 1.5, -1.05], [0.06, 1.5, 0.06], 0.01);
  }
  awning(t, 3.9, [0, 3.05, -1.05], [0, 2.52, 1.2], AWNINGS[Math.floor(roll(0, 5))]!);
  // A bell, a lamp, a stack of paper, an ink well.
  turned(
    m.round(brass),
    [1.15, 1.1, 0.75],
    [
      [0, 0.1],
      [0.02, 0.1],
      [0.03, 0.085],
      [0.075, 0.055],
      [0.09, 0.015],
      [0.115, 0.012],
      [0.12, 0],
    ],
    20,
  );
  const paper = m.flat(kit.stuff.of("cloth", 0xf3ead4));
  for (let i = 0; i < 6; i++)
    paper.box(
      [-1.2 + roll(-0.02, 0.02), 1.11 + i * 0.013, 0.6],
      [0.13, 0.006, 0.18],
      0,
      roll(-0.15, 0.15),
    );
  lantern(m, kit, [-1.3, 2.5, 0.6], 1.1);
  return {
    half: [2.1, 1.35],
    offer: [0.35, 1.55, 0.75],
    clerk: [-0.25, 0, -0.35],
    gears: [],
    smoke: null,
    lamp: [-1.3, 2.2, 0.6],
  };
}

/** A lonely desk with a lamp. */
function desk(t: Tools): Omit<Prop, "model"> {
  const { m, wood, dark, brass, kit, roll } = t;
  m.flat(wood).box([0, 0.78, 0], [1.05, 0.04, 0.5], 0.015);
  for (const s of [-1, 1]) {
    m.flat(wood).box([s * 0.78, 0.38, 0], [0.24, 0.38, 0.44], 0.015);
    for (let i = 0; i < 3; i++) {
      m.flat(dark).box([s * 0.78, 0.17 + i * 0.22, 0.445], [0.2, 0.09, 0.012], 0.008);
      ball(m.round(brass), [s * 0.78, 0.17 + i * 0.22, 0.47], [0.02, 0.02, 0.02], 8);
    }
  }
  const paper = m.flat(kit.stuff.of("cloth", 0xf3ead4));
  for (let i = 0; i < 5; i++)
    paper.box(
      [roll(-0.5, 0.2), 0.825 + i * 0.004, roll(-0.2, 0.25)],
      [0.11, 0.002, 0.15],
      0,
      roll(-0.6, 0.6),
    );
  turned(
    m.round(brass),
    [0.68, 0.82, -0.2],
    [
      [0, 0.12],
      [0.02, 0.12],
      [0.04, 0.03],
      [0.42, 0.018],
      [0.44, 0],
    ],
    16,
  );
  turned(
    m.round(kit.stuff.of("lacquer", 0x2c7a55, { clearcoat: 0.7 })),
    [0.6, 1.2, -0.16],
    [
      [0, 0.22],
      [0.1, 0.13],
      [0.15, 0.03],
      [0.15, 0],
    ],
    20,
  );
  ball(m.round(t.glow), [0.6, 1.2, -0.16], [0.06, 0.05, 0.06], 10);
  shelf(t, 0, -1.2, 2.4, 2.1, 5, "books");
  return {
    half: [1.35, 1.35],
    offer: [-0.1, 1.35, 0.15],
    clerk: [0, 0, -0.68],
    gears: [],
    smoke: null,
    lamp: [0.6, 1.15, -0.1],
  };
}

/** An office machine as tall as a house: enamel, wheels, a dial and a slot. */
function machine(t: Tools): Omit<Prop, "model"> {
  const { m, brass, iron, kit, roll } = t;
  const tone = [0x2e7f7c, 0xc2502f, 0x35597f, 0xc98a2b][Math.floor(roll(0, 4))]!;
  const shell = m.flat(kit.stuff.of("lacquer", tone, { clearcoat: 0.6 }));
  const pale = m.flat(kit.stuff.of("lacquer", 0xefe3c8, { clearcoat: 0.5 }));
  shell.box([0, 1.35, -0.35], [1.35, 1.25, 0.75], 0.14);
  shell.box([-0.55, 2.85, -0.4], [0.62, 0.42, 0.55], 0.12);
  m.flat(iron).box([0, 0.08, -0.3], [1.5, 0.08, 0.9], 0.03);
  pale.box([0, 1.75, 0.41], [0.98, 0.42, 0.03], 0.02);
  // The slot with its tray.
  m.flat(iron).box([0, 1.02, 0.41], [0.42, 0.09, 0.03], 0.02);
  m.flat(brass).box([0, 0.86, 0.62], [0.5, 0.02, 0.24], 0.01);
  for (const s of [-1, 1]) m.flat(brass).box([s * 0.5, 0.91, 0.62], [0.015, 0.06, 0.24], 0.005);
  // Dials.
  for (const [x, r] of [
    [-0.62, 0.2],
    [0.66, 0.15],
  ] as const) {
    m.round(brass).append(plate(r + 0.03, 0.06), { at: [x, 1.76, 0.46], yaw: 0 });
    m.round(kit.stuff.of("cloth", 0xfaf2de)).append(plate(r, 0.065), {
      at: [x, 1.76, 0.46],
      yaw: 0,
    });
    const a = roll(-1, 1);
    m.flat(iron).pipe(
      [
        [x, 1.76, 0.5],
        [x + Math.sin(a) * r * 0.8, 1.76 + Math.cos(a) * r * 0.8, 0.5],
      ],
      0.012,
      5,
    );
  }
  for (let i = 0; i < 5; i++)
    ball(m.round(i % 2 ? t.glow : brass), [-0.2 + i * 0.13, 1.5, 0.45], [0.035, 0.035, 0.03], 10);
  // Pipes and the chimney.
  m.round(brass).pipe(
    [
      [0.75, 2.55, -0.4],
      [0.75, 3.1, -0.4],
      [0.2, 3.1, -0.4],
    ],
    0.09,
    12,
  );
  m.round(brass).pipe(
    [
      [1.33, 0.6, -0.3],
      [1.62, 0.6, -0.3],
      [1.62, 2.2, -0.3],
      [1.33, 2.2, -0.3],
    ],
    0.07,
    12,
  );
  turned(
    m.round(iron),
    [-0.62, 3.2, -0.45],
    [
      [0, 0.17],
      [0.9, 0.15],
      [0.9, 0.22],
      [1.05, 0.24],
      [1.05, 0.15],
      [0.95, 0],
    ],
    20,
  );
  // Rivets.
  for (let i = 0; i < 9; i++)
    for (const y of [0.32, 2.4])
      ball(m.round(brass), [-1.15 + i * 0.29, y, 0.4], [0.025, 0.025, 0.018], 8);
  // A funnel for what it needs.
  turned(
    m.round(brass),
    [0.55, 2.55, 0],
    [
      [0, 0.09],
      [0.25, 0.11],
      [0.62, 0.36],
      [0.66, 0.36],
      [0.64, 0.33],
      [0.3, 0.05],
    ],
    24,
  );
  return {
    half: [1.65, 1.15],
    offer: [0, 1.35, 0.75],
    clerk: null,
    gears: [
      [[-1.42, 1.65, -0.2], 0.52, 0.9],
      [[-1.42, 0.95, 0.22], 0.3, -1.56],
    ],
    smoke: [-0.62, 4.3, -0.45],
    lamp: [0, 2.3, 0.7],
  };
}

function plate(r: number, thick: number): Mesher {
  const m = new Mesher();
  m.prism(
    Array.from({ length: 32 }, (_, i): [number, number] => {
      const a = (i / 32) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    thick / 2,
  );
  return m;
}

/** A letter box of the size that one finds in dreams, with a tube that takes everything away. */
function post(t: Tools): Omit<Prop, "model"> {
  const { m, brass, iron, kit } = t;
  const red = m.round(kit.stuff.of("lacquer", 0xc23a26, { clearcoat: 0.8 }));
  turned(
    red,
    [0, 0, -0.2],
    [
      [0, 0.92],
      [0.14, 0.92],
      [0.2, 0.82],
      [2.05, 0.8],
      [2.12, 0.94],
      [2.24, 0.96],
      [2.3, 0.86],
      [2.62, 0.55],
      [2.75, 0.2],
      [2.78, 0],
    ],
    40,
  );
  turned(
    m.round(brass),
    [0, 0, -0.2],
    [
      [1.98, 0.81],
      [2.0, 0.83],
      [2.05, 0.83],
      [2.07, 0.81],
    ],
    40,
  );
  m.flat(iron).box([0, 1.62, 0.6], [0.44, 0.055, 0.05], 0.02);
  m.flat(brass).box([0, 1.72, 0.62], [0.5, 0.05, 0.07], 0.02);
  m.flat(kit.stuff.of("cloth", 0xf7eed8)).box([0, 1.12, 0.6], [0.27, 0.2, 0.02], 0.01);
  m.round(brass).pipe(
    [
      [0, 2.7, -0.2],
      [0, 3.7, -0.2],
      [0, 4.1, -0.6],
      [0, 4.1, -1.2],
    ],
    0.16,
    16,
  );
  // Sacks beside it.
  const sack = m.round(kit.stuff.of("cloth", 0xb79a6a));
  ball(sack, [1.35, 0.36, 0], [0.42, 0.42, 0.36], 18, 0.8);
  ball(sack, [1.35, 0.82, 0], [0.12, 0.14, 0.12], 12);
  ball(sack, [-1.25, 0.3, 0.1], [0.36, 0.34, 0.4], 18, 0.8);
  return {
    half: [1.75, 1],
    offer: [0, 1.9, 0.95],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: null,
  };
}

/** A shelter with a bench, for work that nobody helps with. */
function bench(t: Tools): Omit<Prop, "model"> {
  const { m, wood, kit, roll } = t;
  const boards = m.flat(wood);
  for (const x of [-1.55, 1.55])
    for (const z of [-0.95, 0.75]) boards.box([x, 1.25, z], [0.07, 1.25, 0.07], 0.015);
  for (let i = 0; i < 9; i++) boards.box([-1.4 + i * 0.35, 1.2, -0.97], [0.15, 1.1, 0.025], 0.008);
  const roof = m.flat(
    kit.stuff.of("tiles", [0xd07a52, 0x7fa08d, 0xb8864e][Math.floor(roll(0, 3))]!),
  );
  roof.prism(
    [
      [-1.45, 0],
      [0, 0.85],
      [1.35, 0],
      [1.3, -0.1],
      [0, 0.72],
      [-1.4, -0.1],
    ],
    [0, 2.52, -0.1],
    [0, 0, 1],
    [0, 1, 0],
    1.95,
  );
  for (let i = 0; i < 4; i++) boards.box([0, 0.48, -0.72 + i * 0.13], [1.25, 0.025, 0.055], 0.012);
  for (const x of [-1, 1]) m.flat(t.iron).box([x, 0.23, -0.53], [0.04, 0.23, 0.22], 0.01);
  lantern(m, kit, [1.2, 2.4, 0.5]);
  turned(
    m.round(kit.stuff.of("tiles", 0xcf8258)),
    [-1.95, 0, 0.6],
    [
      [0, 0.2],
      [0.05, 0.24],
      [0.42, 0.3],
      [0.46, 0.34],
      [0.5, 0.3],
      [0.4, 0],
    ],
    20,
  );
  return {
    half: [1.75, 1.1],
    offer: [0, 1.25, 0.1],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: [1.2, 2.1, 0.5],
  };
}

/** A door in its frame and nothing behind it. */
function door(t: Tools): Omit<Prop, "model"> {
  const { m, kit, brass } = t;
  const stone = m.flat(kit.stuff.of("ashlar", 0xf0e4ce));
  for (const s of [-1, 1]) stone.box([s * 1.05, 1.35, 0], [0.32, 1.35, 0.42], 0.04);
  stone.box([0, 2.95, 0], [1.5, 0.3, 0.5], 0.05);
  stone.prism(
    [
      [-1.6, 0],
      [1.6, 0],
      [0, 0.75],
    ],
    [0, 3.25, 0],
    [1, 0, 0],
    [0, 1, 0],
    0.45,
  );
  stone.box([0, 0.07, 0.6], [1.15, 0.07, 0.4], 0.03);
  const leaf = m.flat(kit.stuff.of("lacquer", 0xb5331f, { clearcoat: 0.8 }));
  leaf.box([0, 1.36, 0.02], [0.74, 1.28, 0.06], 0.01);
  for (const y of [0.75, 1.95])
    for (const x of [-0.35, 0.35]) leaf.box([x, y, 0.09], [0.24, 0.42, 0.02], 0.018);
  ball(m.round(brass), [0.58, 1.3, 0.16], [0.055, 0.055, 0.055], 14);
  lantern(m, kit, [1.05, 2.45, 0.62], 1.1);
  return {
    half: [1.5, 0.75],
    offer: [0, 1.4, 0.75],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: [1.05, 2.1, 0.7],
  };
}

function shelves(t: Tools): Omit<Prop, "model"> {
  for (const [z, fill] of [
    [0.25, "books"],
    [-0.95, "papers"],
  ] as const)
    shelf(t, 0, z, 3.8, 2.9, 6, fill);
  const { m, wood } = t;
  // A ladder that leans on them.
  const rail = m.flat(wood);
  for (const s of [-1, 1])
    rail.pipe(
      [
        [1.1 + s * 0.22, 0, 1.05],
        [1.1 + s * 0.22, 2.9, 0.42],
      ],
      0.032,
      6,
    );
  for (let i = 1; i < 9; i++)
    rail.pipe(
      [
        [0.88, i * 0.32, 1.05 - i * 0.07],
        [1.32, i * 0.32, 1.05 - i * 0.07],
      ],
      0.02,
      6,
    );
  return {
    half: [2, 1.2],
    offer: [-0.6, 1.3, 0.85],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: null,
  };
}

/** A tiled stove, a table and a cake. */
function kitchen(t: Tools): Omit<Prop, "model"> {
  const { m, wood, brass, kit, iron } = t;
  const tile = m.flat(kit.stuff.of("lacquer", 0xf1e6cf, { clearcoat: 0.7 }));
  const blue = m.flat(kit.stuff.of("lacquer", 0x3f6d8c, { clearcoat: 0.7 }));
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 6; x++)
      ((x + y) % 2 ? tile : blue).box(
        [-1.65 + x * 0.3, 0.16 + y * 0.29, -0.4],
        [0.142, 0.138, 0.5],
        0.012,
      );
  m.flat(iron).box([-0.9, 1.52, -0.4], [0.98, 0.05, 0.56], 0.02);
  m.flat(iron).box([-0.9, 0.7, 0.11], [0.36, 0.24, 0.02], 0.02);
  ball(m.round(t.glow), [-0.9, 0.7, 0.12], [0.22, 0.1, 0.02], 12);
  turned(
    m.round(brass),
    [-1.25, 1.57, -0.4],
    [
      [0, 0],
      [0, 0.22],
      [0.24, 0.24],
      [0.3, 0.12],
      [0.36, 0.03],
      [0.37, 0],
    ],
    22,
  );
  turned(
    m.round(iron),
    [-0.4, 1.57, -0.55],
    [
      [0, 0.13],
      [2.3, 0.13],
      [2.3, 0],
    ],
    16,
  );
  // The table.
  const cloth = m.round(kit.stuff.of("cloth", 0xe9dfc8));
  turned(
    cloth,
    [1.15, 0, 0.35],
    [
      [0.32, 0.9],
      [0.8, 0.82],
      [0.84, 0.78],
      [0.845, 0],
    ],
    36,
  );
  turned(
    m.flat(wood),
    [1.15, 0, 0.35],
    [
      [0, 0.35],
      [0.06, 0.3],
      [0.1, 0.09],
      [0.8, 0.09],
    ],
    14,
  );
  turned(
    m.round(kit.stuff.of("lacquer", 0xffffff, { clearcoat: 1 })),
    [1.15, 0.85, 0.35],
    [
      [0, 0.1],
      [0.12, 0.03],
      [0.14, 0.32],
      [0.155, 0.33],
      [0.15, 0],
    ],
    28,
  );
  turned(
    m.round(kit.stuff.of("cloth", 0x9a5a30)),
    [1.15, 1, 0.35],
    [
      [0, 0.26],
      [0.17, 0.27],
      [0.19, 0.2],
      [0.19, 0],
    ],
    28,
  );
  turned(
    m.round(kit.stuff.of("lacquer", 0xf6dfe0)),
    [1.15, 1.17, 0.35],
    [
      [-0.03, 0.272],
      [0.02, 0.28],
      [0.05, 0.22],
      [0.05, 0],
    ],
    28,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ball(
      m.round(kit.stuff.of("lacquer", 0xc22a30, { clearcoat: 1 })),
      [1.15 + Math.cos(a) * 0.17, 1.25, 0.35 + Math.sin(a) * 0.17],
      [0.035, 0.035, 0.035],
      10,
    );
  }
  return {
    half: [2.05, 1],
    offer: [1.15, 1.75, 0.35],
    clerk: [0.2, 0, -0.3],
    gears: [],
    smoke: [-0.4, 3.95, -0.55],
    lamp: [-0.9, 0.9, 0.6],
  };
}

/** Three floors of a stair that winds around a pillar. */
function stairs(t: Tools): Omit<Prop, "model"> {
  const { m, kit, brass } = t;
  const stone = m.flat(kit.stuff.of("slab", 0xe9dcc3));
  const wall = m.round(kit.stuff.of("ashlar", 0xf0e5d1));
  turned(
    wall,
    [0, 0, 0],
    [
      [0, 0.42],
      [5, 0.38],
      [5.02, 0.5],
      [5.2, 0.5],
      [5.25, 0],
    ],
    26,
  );
  const n = 30;
  const rail: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = 0.9 - (i / n) * Math.PI * 3.4;
    const y = 0.16 + i * 0.158;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    stone.box([c * 0.85, y - 0.05, s * 0.85], [0.52, 0.06, 0.2], 0.015, -a);
    m.flat(brass).box([c * 1.3, y + 0.4, s * 1.3], [0.014, 0.42, 0.014]);
    rail.push([c * 1.3, y + 0.83, s * 1.3]);
  }
  m.round(brass).pipe(rail, 0.03, 8);
  lantern(m, kit, [0, 5.75, 0], 1.6);
  m.flat(brass).box([0, 5.75, 0], [0.02, 0.5, 0.02]);
  return {
    half: [1.45, 1.45],
    offer: [0, 1.2, 1.7],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: [0, 5.6, 0.6],
  };
}

function kennel(t: Tools): Omit<Prop, "model"> {
  const { m, wood, kit, brass, dark } = t;
  const board = m.flat(wood);
  for (const s of [-1, 1]) board.box([s * 0.85, 0.6, 0], [0.05, 0.6, 1], 0.015);
  board.box([0, 0.6, -0.97], [0.85, 0.6, 0.04], 0.01);
  board.prism(
    [
      [-0.88, 0],
      [-0.88, 1.2],
      [0, 2],
      [0.88, 1.2],
      [0.88, 0],
      [0.45, 0],
      [0.45, 0.75],
      [0.25, 1.08],
      [0, 1.18],
      [-0.25, 1.08],
      [-0.45, 0.75],
      [-0.45, 0],
    ].slice(0, 5) as [number, number][],
    [0, 0, -0.9],
    [1, 0, 0],
    [0, 1, 0],
    0.03,
  );
  for (const [x, y, w, h] of [
    [-0.66, 0.6, 0.2, 0.6],
    [0.66, 0.6, 0.2, 0.6],
    [0, 1.42, 0.55, 0.3],
  ] as const)
    board.box([x, y, 0.95], [w, h, 0.035], 0.012);
  m.flat(dark).box([0, 0.55, 0.88], [0.5, 0.58, 0.01]);
  const roof = m.flat(kit.stuff.of("tiles", 0xc9553a));
  for (const s of [-1, 1])
    roof.prism(
      [
        [0, 2.12],
        [s * 1.12, 1.1],
        [s * 1.12, 0.98],
        [0, 1.98],
      ],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      1.2,
    );
  turned(
    m.round(kit.stuff.of("lacquer", 0x3f7fa0, { clearcoat: 0.8 })),
    [1.6, 0, 0.7],
    [
      [0, 0.3],
      [0.16, 0.24],
      [0.18, 0.21],
      [0.06, 0.16],
      [0.06, 0],
    ],
    24,
  );
  m.round(kit.stuff.of("cloth", 0xf2e6cb)).pipe(
    [
      [1.45, 0.17, 0.7],
      [1.78, 0.2, 0.66],
    ],
    0.04,
    10,
  );
  ball(m.round(brass), [0, 1.42, 1], [0.12, 0.12, 0.02], 14);
  return {
    half: [1.75, 1.15],
    offer: [0, 1.4, 1.4],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: null,
  };
}

/** A small round car of the fifties, its lights on. */
function car(t: Tools): Omit<Prop, "model"> {
  const { m, kit, brass, iron } = t;
  const paint = m.round(kit.stuff.of("lacquer", 0x6f9fa0, { clearcoat: 1, tiling: 0.1 }));
  ball(paint, [0, 0.62, 0], [1.75, 0.42, 0.78], 36, 0.62);
  ball(paint, [0.12, 1.05, 0], [0.95, 0.5, 0.66], 32, 0.7);
  const glass = m.round(
    kit.stuff.plain({ baseColor: [0.02, 0.03, 0.035], roughness: 0.06, clearcoat: 1 }),
  );
  ball(glass, [0.12, 1.1, 0], [0.8, 0.33, 0.69], 32, 0.6);
  ball(glass, [0.12, 1.1, 0], [0.985, 0.32, 0.52], 32, 0.6);
  for (const x of [-1.05, 1.05])
    for (const z of [-0.7, 0.7]) {
      m.round(kit.stuff.plain({ baseColor: [0.02, 0.02, 0.02], roughness: 0.9 })).append(
        plate(0.34, 0.2),
        { at: [x, 0.34, z], yaw: 0 },
      );
      m.round(brass).append(plate(0.17, 0.23), { at: [x, 0.34, z], yaw: 0 });
    }
  for (const z of [-0.45, 0.45]) ball(m.round(t.glow), [-1.68, 0.68, z], [0.06, 0.12, 0.12], 14);
  m.round(iron).pipe(
    [
      [-1.82, 0.4, -0.6],
      [-1.84, 0.4, 0.6],
    ],
    0.05,
    8,
  );
  return {
    half: [1.95, 0.95],
    offer: [0, 1.9, 0.9],
    clerk: null,
    gears: [],
    smoke: null,
    lamp: [-2.2, 0.8, 0],
  };
}

const MAKERS: Readonly<Record<Scene, (t: Tools) => Omit<Prop, "model">>> = {
  counter,
  machine,
  post,
  bench,
  door,
  shelves,
  kitchen,
  stairs,
  kennel,
  car,
  desk,
};

export function createProp(kit: Kit, node: Node, seed: number): Prop {
  const { of, brass, glow } = kit.stuff;
  const m = new Model();
  const scene = sceneOf(node);
  const make = MAKERS[scene] ?? counter;
  const made = make({
    kit,
    m,
    roll: dice(seed),
    wood: of("plank", 0xa8733f),
    dark: of("plank", 0x5a3a22),
    brass,
    iron: of("metal", 0x3a4543, { metallic: 0.85 }),
    glow: glow(5, 2.9, 1.1),
  });
  return { model: m, ...made };
}

/** A toothed wheel around the origin that faces +x. */
export function gear(kit: Kit): Model {
  const m = new Model();
  const teeth = 16;
  const rim: [number, number][] = [];
  for (let i = 0; i < teeth; i++)
    for (const [d, r] of [
      [0, 0.86],
      [0.28, 0.86],
      [0.36, 1],
      [0.66, 1],
      [0.74, 0.86],
    ] as const) {
      const a = ((i + d) / teeth) * Math.PI * 2;
      rim.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  // A ring made of pieces, spokes and a hub.
  const metal = m.flat(kit.stuff.brass);
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % rim.length]!;
    const [ip, iq] = [p, q].map(([x, y]) => {
      const l = Math.hypot(x!, y!);
      return [(x! / l) * 0.66, (y! / l) * 0.66] as [number, number];
    }) as [[number, number], [number, number]];
    metal.prism([ip, p, q, iq], [0, 0, 0], [0, 1, 0], [0, 0, 1], 0.1);
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    metal.pipe(
      [
        [0, 0, 0],
        [0, Math.cos(a) * 0.7, Math.sin(a) * 0.7],
      ],
      0.07,
      6,
    );
  }
  m.round(kit.stuff.brass).lathe(
    [
      [-0.2, 0],
      [-0.2, 0.18],
      [0.2, 0.18],
      [0.2, 0],
    ],
    18,
    [0, 0, 0],
    "x",
  );
  return m;
}

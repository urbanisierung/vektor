/** Databases: a card index of oak beside every postgres. A query pulls a drawer. */
import type { Manifest, Ref } from "@vektor/cluster";
import { companions, type Machine, readyPod } from "./fridge";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, CUBE, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Flow, Traffic } from "./traffic";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

/** Connections that came through the Service of a database. */
export function visits(flows: readonly Flow[], via: Ref): { ok: number; failed: number } {
  let ok = 0;
  let failed = 0;
  for (const flow of flows)
    if (flow.via === via) {
      if (flow.ok) ok += flow.count;
      else failed += flow.count;
    }
  return { ok, failed };
}

export function cardsState(
  pod: Manifest | undefined,
  jammed: number,
): { lamp: "good" | "bad" | "off"; open: boolean } {
  const open = pod !== undefined && readyPod({ get: () => pod }, { seats: ["it"] }) !== undefined;
  return { lamp: !open ? "off" : jammed > 0 ? "bad" : "good", open };
}

const [COLUMNS, ROWS, CELL] = [4, 6, 0.165];
const DRAWERS = COLUMNS * ROWS;
const [W, H] = [(COLUMNS * CELL) / 2, ROWS * CELL];
/** Foot of the lowest drawer, and front and back of the cabinet. */
const FOOT = 0.56;
const [FRONT, BACK] = [0.18, -0.24];
/** How far a drawer comes out, and how long that and a jam take. */
const OUT = 0.22;
const SLIDE = 1.4;
const JAM = 8;

const CARCASS = boxes(
  ...[-1, 1].map(
    (s) =>
      [
        [s * (W + 0.022), FOOT + H / 2, (FRONT + BACK) / 2],
        [0.022, H / 2 + 0.02, (FRONT - BACK) / 2],
        0.008,
      ] as [[number, number, number], [number, number, number], number],
  ),
  [
    [0, FOOT + H + 0.035, (FRONT + BACK) / 2 + 0.01],
    [W + 0.07, 0.025, (FRONT - BACK) / 2 + 0.03],
    0.01,
  ],
  [[0, FOOT - 0.06, (FRONT + BACK) / 2], [W + 0.044, 0.055, (FRONT - BACK) / 2], 0.01],
  [
    [0, FOOT + H / 2, BACK + 0.012],
    [W, H / 2, 0.012],
  ],
  ...Array.from(
    { length: ROWS },
    (_, i) =>
      [
        [0, FOOT + i * CELL, (FRONT + BACK) / 2 - 0.006],
        [W, 0.005, (FRONT - BACK) / 2 - 0.006],
      ] as [[number, number, number], [number, number, number]],
  ),
  ...Array.from(
    { length: COLUMNS - 1 },
    (_, i) =>
      [
        [(i + 1 - COLUMNS / 2) * CELL, FOOT + H / 2, FRONT - 0.03],
        [0.005, H / 2, 0.024],
      ] as [[number, number, number], [number, number, number]],
  ),
);
/** Turned legs. */
const LEGS = sculpt((m) => {
  for (const x of [-W, W])
    for (const z of [BACK + 0.05, FRONT - 0.04])
      m.lathe(
        [
          [0, 0.02],
          [0.04, 0.028],
          [0.08, 0.016],
          [0.3, 0.026],
          [0.4, 0.036],
          [FOOT - 0.1, 0.03],
        ].map(([y, r]) => [y!, r!] as const),
        10,
        [x, 0, z],
        "y",
      );
});
/** A drawer: origin in the middle of the foot of its front. */
const FACE = boxes([[0, CELL / 2, -0.008], [CELL / 2 - 0.007, CELL / 2 - 0.007, 0.01], 0.004]);
const HARDWARE = sculpt((m) => {
  const [x, low, high, z] = [0.042, 0.088, 0.132, 0.005];
  m.pipe(
    [
      [-x, low, z],
      [x, low, z],
      [x, high, z],
      [-x, high, z],
      [-x, low, z],
    ],
    0.0045,
    5,
  );
  m.pipe(
    [
      [0, 0.048, 0],
      [0, 0.048, 0.03],
    ],
    0.014,
    7,
  );
});
const TAG = boxes([
  [0, 0.11, 0.003],
  [0.04, 0.02, 0.001],
]);
const TRAY = boxes(
  [
    [0, 0.018, -0.13],
    [0.066, 0.004, 0.115],
  ],
  [
    [-0.064, 0.055, -0.13],
    [0.004, 0.04, 0.115],
  ],
  [
    [0.064, 0.055, -0.13],
    [0.004, 0.04, 0.115],
  ],
);
const CARDS = boxes(
  ...Array.from(
    { length: 6 },
    (_, i) =>
      [
        [(i % 2) * 0.006 - 0.003, 0.075 + (i % 3) * 0.006, -0.035 - i * 0.032],
        [0.055, 0.052, 0.002],
      ] as [[number, number, number], [number, number, number]],
  ),
);
/** A banker's lamp on top. */
const TOP = FOOT + H + 0.06;
const STEM = sculpt((m) => {
  m.lathe(
    [
      [0, 0.08],
      [0.018, 0.07],
      [0.028, 0.012],
      [0.17, 0.009],
    ].map(([y, r]) => [y!, r!] as const),
    12,
    [0, TOP, -0.06],
    "y",
  );
});
const SHADE = sculpt((m) =>
  m.pipe(
    [
      [-0.14, TOP + 0.19, -0.05],
      [0.14, TOP + 0.19, -0.05],
    ],
    0.05,
    14,
  ),
);
const BOARD = boxes([[0, FOOT + H + 0.34, BACK + 0.03], [W + 0.03, 0.065, 0.012], 0.006]);

class Cards implements Machine {
  private readonly group: Group;
  private readonly labels: Label[];
  private readonly drawers: {
    face: Piece;
    hardware: Piece;
    tag: Piece;
    tray: Piece;
    cards: Piece;
  }[];
  /** Seconds left of each drawer's movement; negative for a jam. */
  private readonly left = new Float32Array(DRAWERS);
  private readonly shade: Record<"good" | "bad" | "off", Piece>;
  private readonly alarm: Piece;
  private lamp: "good" | "bad" | "off" = "off";
  private open = false;
  private next = 0;
  private readonly via: Ref;

  constructor(
    private readonly world: World,
    readonly stand: Stand,
  ) {
    const { stage, things } = world;
    const pose = stand.companion!.pose;
    const { room } = stand;
    this.via = `${stand.namespace}/service/${stand.name}`;
    this.group = new Group(stage, room);
    const { group } = this;
    group.put([CARCASS, LOOKS.oak], pose, 0, 0, 0);
    group.put([LEGS, LOOKS.oak, QUIET], pose, 0, 0, 0);
    group.put([STEM, LOOKS.brass, QUIET], pose, 0, 0, 0);
    group.put([BOARD, LOOKS.graphite], pose, 0, 0, 0);
    this.shade = {
      good: group.add([SHADE, LOOKS.good, QUIET]),
      bad: group.add([SHADE, LOOKS.bad, QUIET]),
      off: group.add([SHADE, LOOKS.green, QUIET]),
    };
    this.drawers = Array.from({ length: DRAWERS }, () => ({
      face: group.add([FACE, LOOKS.oak, QUIET]),
      hardware: group.add([HARDWARE, LOOKS.brass, QUIET]),
      tag: group.add([TAG, LOOKS.paper, QUIET]),
      tray: group.add([TRAY, LOOKS.oak, QUIET]),
      cards: group.add([CARDS, LOOKS.paper, QUIET]),
    }));
    this.alarm = group.add([BALL, LOOKS.bad, QUIET]);
    const name = new Label(
      stage,
      room,
      LOOKS.white,
      pose,
      [0, FOOT + H + 0.31, BACK + 0.044],
      0.065,
      {
        width: 0.68,
        middle: true,
      },
    );
    name.write(stand.name);
    group.put(
      [CUBE, LOOKS.yellow, QUIET],
      pose,
      0.1,
      FOOT - 0.058,
      FRONT + 0.004,
      0.4,
      0.052,
      0.003,
      0,
      0,
      -0.03,
    );
    const note = new Label(stage, room, LOOKS.ink, pose, [0.1, FOOT - 0.07, FRONT + 0.007], 0.026, {
      middle: true,
    });
    note.write("no select * pls");
    this.labels = [name, note];
    for (let i = 0; i < DRAWERS; i++) this.draw(i, 0);
    things.set(`cards ${stand.ref}`, {
      pose,
      min: [-W - 0.07, 0, BACK],
      max: [W + 0.07, FOOT + H + 0.41, FRONT + 0.05],
      describe: () => {
        const pod = readyPod(world.view, stand);
        return {
          ref: stand.ref,
          title: stand.name,
          kind: "Database",
          namespace: stand.namespace,
          state: !pod
            ? "no pod ready"
            : this.lamp === "bad"
              ? `${pod.metadata.name}: a connection has just failed`
              : `${pod.metadata.name}: ready`,
          skill: "psql",
          bad: this.lamp !== "good",
        };
      },
    });
  }

  /** `t`: seconds left of the movement, negative for a jam. */
  private draw(i: number, t: number): void {
    const pose = this.stand.companion!.pose;
    const jammed = t < 0;
    const out = jammed ? 0.15 : t > 0 ? OUT * Math.sin((Math.PI * t) / SLIDE) : 0;
    const x = ((i % COLUMNS) - (COLUMNS - 1) / 2) * CELL;
    const y = FOOT + Math.floor(i / COLUMNS) * CELL;
    const tilt = jammed ? 0.14 : 0;
    const d = this.drawers[i]!;
    const z = FRONT + out;
    d.face.set(pose, x, y, z, 1, 1, 1, 0, 0, tilt);
    d.hardware.set(pose, x, y, z, 1, 1, 1, 0, 0, tilt);
    d.tag.set(pose, x, y, z, 1, 1, 1, 0, 0, tilt);
    if (out > 0.01) {
      d.tray.set(pose, x, y, z, 1, 1, 1, 0, 0, tilt);
      d.cards.set(pose, x, y, z, 1, 1, 1, 0, 0, tilt);
    } else {
      d.tray.hide();
      d.cards.hide();
    }
    if (jammed) this.alarm.set(pose, x + 0.04, y + 0.035, z + 0.02, 0.022);
  }

  private light(): void {
    let jammed = 0;
    for (let i = 0; i < DRAWERS; i++) if (this.left[i]! < 0) jammed++;
    const { lamp } = cardsState(readyPod(this.world.view, this.stand), jammed);
    if (jammed === 0 || lamp === "off") this.alarm.hide();
    this.lamp = lamp;
    const pose = this.stand.companion!.pose;
    for (const key of ["good", "bad", "off"] as const)
      if (key === lamp) this.shade[key].set(pose, 0, 0, 0);
      else this.shade[key].hide();
  }

  show(): void {
    const { open } = cardsState(readyPod(this.world.view, this.stand), 0);
    if (!open && this.open)
      for (let i = 0; i < DRAWERS; i++) {
        this.left[i] = 0;
        this.draw(i, 0);
      }
    this.open = open;
    this.light();
  }

  /** The next drawer that is at rest; they are not taken in order. */
  private pick(): number {
    for (let tries = 0; tries < DRAWERS; tries++) {
      const i = (this.next++ * 7 + 9) % DRAWERS;
      if (this.left[i] === 0) return i;
    }
    return -1;
  }

  traffic({ flows }: Traffic): void {
    if (!this.open) return;
    const { ok, failed } = visits(flows, this.via);
    if (failed > 0) {
      // One drawer for all who are turned away, so it stays one that one can point at.
      let i = this.left.findIndex((t) => t < 0);
      if (i < 0) i = this.pick();
      if (i >= 0) {
        this.left[i] = -JAM;
        this.draw(i, -JAM);
        this.light();
      }
    }
    for (let n = 0; n < Math.min(2, ok); n++) {
      const i = this.pick();
      if (i >= 0) this.left[i] = SLIDE - n * 0.001;
    }
  }

  update(dt: number): void {
    const near = this.world.near(this.stand.companion!.pose);
    for (let i = 0; i < DRAWERS; i++) {
      const t = this.left[i]!;
      if (t === 0) continue;
      const now = t > 0 ? Math.max(0, t - dt) : Math.min(0, t + dt);
      this.left[i] = now;
      if (t > 0 && near) this.draw(i, now);
      else if (now === 0) {
        this.draw(i, 0);
        if (t < 0) this.light();
      }
    }
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    this.world.things.delete(`cards ${this.stand.ref}`);
  }
}

export const createCards = (world: World): Section =>
  companions(world, "cards", (stand) => new Cards(world, stand));

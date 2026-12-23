/** The operator: an industrial arm that builds customers, and the blueprints it builds from: Loaf objects. */
import type { Manifest, Ref } from "@vektor/cluster";
import { companions, type Machine, readyPod } from "./fridge";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, CUBE, ROD, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

export interface Sheet {
  name: string;
  order: string;
  version: string;
  ready: string;
  good: boolean;
}

/** What is written on the blueprint of a Loaf. */
export function sheetOf({ metadata, spec, status }: Manifest): Sheet {
  const ready: string = status?.ready ?? "?";
  const [have, want] = ready.split("/");
  return {
    name: metadata.name,
    order: `${spec?.plan ?? "no plan"} x${spec?.engines ?? 1}`,
    version: `v${spec?.version ?? "?"}`,
    ready: `ready ${ready}`,
    good: want !== undefined && have === want,
  };
}

/** Is there something to build or to repair? */
export const worksOn = (changed: readonly Manifest[], customers: ReadonlySet<string>): boolean =>
  changed.some(
    (m) => m.kind === "Loaf" || (m.kind !== "Event" && customers.has(m.metadata.namespace ?? "")),
  );

/**
 * Two segments from the origin to `hand`, the elbow up. `hand` is pulled into reach.
 */
export function reach(hand: number[], upper: number, fore: number, elbow: number[]): void {
  const [x = 0, y = 0, z = 0] = hand;
  const far = Math.sqrt(x * x + y * y + z * z) || 1;
  const d = Math.min(upper + fore - 1e-6, Math.max(Math.abs(upper - fore) + 1e-6, far));
  const [ux, uy, uz] = [x / far, y / far, z / far];
  hand[0] = ux * d;
  hand[1] = uy * d;
  hand[2] = uz * d;
  const along = (upper * upper - fore * fore + d * d) / (2 * d);
  const up = Math.sqrt(Math.max(0, upper * upper - along * along));
  // Straight up, as far as it is across the line to the hand.
  const flat = Math.sqrt(1 - uy * uy);
  const ax = flat > 1e-4 ? (-ux * uy) / flat : 0;
  const ay = flat > 1e-4 ? flat : 0;
  const az = flat > 1e-4 ? (-uz * uy) / flat : 1;
  elbow[0] = ux * along + ax * up;
  elbow[1] = uy * along + ay * up;
  elbow[2] = uz * along + az * up;
}

const [UPPER, FORE] = [0.38, 0.34];
/** Seconds of work for every change. */
const WORK = 6;
const TABLE = 0.72;
const SHOULDER = [-0.56, TABLE + 0.2, -0.14] as const;

const DESK = boxes(
  [[-0.36, TABLE - 0.025, 0], [0.36, 0.025, 0.3], 0.008],
  [
    [-0.36, 0.22, 0],
    [0.33, 0.012, 0.26],
  ],
  ...[-0.68, -0.04].flatMap((x) =>
    [-0.26, 0.26].map(
      (z) =>
        [
          [x, (TABLE - 0.05) / 2, z],
          [0.022, (TABLE - 0.05) / 2, 0.022],
        ] as [[number, number, number], [number, number, number]],
    ),
  ),
);
/** The drawing on the table: a toaster, seen from the front, with its measures. */
const PLAN = boxes([
  [-0.27, TABLE + 0.002, 0.07],
  [0.2, 0.002, 0.16],
]);
const LINES = boxes(
  ...(
    [
      [-0.27, 0.0, 0.11, 0.003],
      [-0.27, 0.13, 0.11, 0.003],
      [-0.38, 0.065, 0.003, 0.065],
      [-0.16, 0.065, 0.003, 0.065],
      [-0.29, 0.04, 0.06, 0.003],
      [-0.29, 0.1, 0.06, 0.003],
      [-0.35, 0.07, 0.003, 0.03],
      [-0.23, 0.07, 0.003, 0.03],
      [-0.19, 0.04, 0.008, 0.008],
      [-0.19, 0.09, 0.008, 0.008],
      [-0.27, 0.18, 0.11, 0.002],
      [-0.27, -0.05, 0.14, 0.002],
    ] as const
  ).map(
    ([x, z, w, d]) =>
      [
        [x, TABLE + 0.005, z],
        [w, 0.001, d],
      ] as [[number, number, number], [number, number, number]],
  ),
);
const BASE = sculpt((m) =>
  m.lathe(
    [
      [0, 0.12],
      [0.03, 0.12],
      [0.05, 0.08],
      [0.16, 0.065],
      [0.2, 0.05],
    ].map(([y, r]) => [y!, r!] as const),
    18,
    [SHOULDER[0], TABLE, SHOULDER[2]],
    "y",
  ),
);
/** The hand: origin in the wrist, fingers downwards. */
const HAND = boxes(
  [[0, -0.045, 0], [0.055, 0.02, 0.032], 0.006],
  [[-0.04, -0.1, 0], [0.008, 0.04, 0.018], 0.003],
  [[0.04, -0.1, 0], [0.008, 0.04, 0.018], 0.003],
);
const MUG = sculpt((m) => {
  m.lathe(
    [
      [0, 0],
      [0, 0.04],
      [0.09, 0.043],
      [0.09, 0.036],
      [0.012, 0.033],
    ].map(([y, r]) => [y!, r!] as const),
    14,
    [-0.09, TABLE, -0.17],
    "y",
  );
  m.pipe(
    [
      [-0.052, TABLE + 0.07, -0.17],
      [-0.02, TABLE + 0.055, -0.17],
      [-0.052, TABLE + 0.022, -0.17],
    ],
    0.008,
    6,
  );
});

const BOARD_Z = -0.24;
const [BOARD_X, BOARD_W] = [0.39, 0.35];
const BOARD = boxes(
  [[BOARD_X, 1.4, BOARD_Z - 0.025], [BOARD_W, 0.62, 0.015], 0.008],
  ...[-1, 1].map(
    (s) =>
      [
        [BOARD_X + s * (BOARD_W - 0.03), 0.4, BOARD_Z - 0.025],
        [0.015, 0.4, 0.015],
      ] as [[number, number, number], [number, number, number]],
  ),
  ...[-1, 1].map(
    (s) =>
      [
        [BOARD_X + s * (BOARD_W - 0.03), 0.015, BOARD_Z - 0.025],
        [0.025, 0.015, 0.14],
      ] as [[number, number, number], [number, number, number]],
  ),
);
/** A sheet: origin in the middle of its top. */
const SHEET = boxes([
  [0, -0.165, 0],
  [0.155, 0.165, 0.003],
]);
const SHEETS = 6;
const sheetAt = (i: number): [x: number, y: number, z: number] => [
  BOARD_X + ((i % 2) - 0.5) * 0.33,
  1.89 - Math.floor(i / 2) * 0.355,
  BOARD_Z - 0.006,
];

interface Pinned {
  paper: Piece;
  pins: readonly [good: Piece, bad: Piece];
  lines: readonly Label[];
}

class Robot implements Machine {
  private readonly group: Group;
  private readonly labels: Label[] = [];
  private readonly sheets: Pinned[];
  private readonly more: Label;
  private readonly upper: Piece;
  private readonly fore: Piece;
  private readonly joints: readonly [Piece, Piece, Piece];
  private readonly hand: Piece;
  private readonly lamps: Record<"good" | "waiting" | "off", Piece>;
  private ready = false;
  private work = 0;
  private lamp = "";
  private clock = 0;
  /** As seen from the shoulder. */
  private readonly at = [0, 0, 0];
  private readonly goal = [0, 0, 0];
  private readonly elbow = [0, 0, 0];
  private first = true;
  private loaves: readonly string[] = [];

  constructor(
    private readonly world: World,
    readonly stand: Stand,
  ) {
    const { stage, things } = world;
    const pose = stand.companion!.pose;
    const { room } = stand;
    this.group = new Group(stage, room);
    const { group } = this;
    group.put([DESK, LOOKS.oak], pose, 0, 0, 0);
    group.put([PLAN, LOOKS.blue, QUIET], pose, 0, 0, 0);
    group.put([LINES, LOOKS.paper, QUIET], pose, 0, 0, 0);
    group.put([BASE, LOOKS.graphite], pose, 0, 0, 0);
    group.put([MUG, LOOKS.cream, QUIET], pose, 0, 0, 0);
    group.put([BOARD, LOOKS.oak], pose, 0, 0, 0);
    this.upper = group.add([ROD, LOOKS.yellow]);
    this.fore = group.add([ROD, LOOKS.yellow]);
    this.joints = [
      group.add([BALL, LOOKS.graphite, QUIET]),
      group.add([BALL, LOOKS.graphite, QUIET]),
      group.add([BALL, LOOKS.graphite, QUIET]),
    ];
    this.hand = group.add([HAND, LOOKS.steel, QUIET]);
    this.lamps = {
      good: group.add([BALL, LOOKS.good, QUIET]),
      waiting: group.add([BALL, LOOKS.waiting, QUIET]),
      off: group.add([BALL, LOOKS.off, QUIET]),
    };
    const text = (
      look: typeof LOOKS.white | typeof LOOKS.ink,
      place: readonly [number, number, number],
      size: number,
      width = 0.28,
    ): Label => {
      const made = new Label(stage, room, look, pose, place, size, { width, middle: true });
      this.labels.push(made);
      return made;
    };
    text(LOOKS.white, [BOARD_X, 1.93, BOARD_Z - 0.008], 0.05, 0.6).write("loaves");
    this.more = text(LOOKS.white, [BOARD_X, 0.8, BOARD_Z - 0.008], 0.03, 0.6);
    group.put(
      [CUBE, LOOKS.yellow, QUIET],
      pose,
      -0.36,
      TABLE - 0.11,
      0.29,
      0.5,
      0.07,
      0.006,
      0,
      0,
      0.02,
    );
    text(LOOKS.ink, [-0.36, TABLE - 0.105, 0.296], 0.028, 0.48).write("works on my cluster");
    text(LOOKS.ink, [-0.36, TABLE - 0.135, 0.296], 0.02, 0.48).write("(it is this one)");
    this.sheets = Array.from({ length: SHEETS }, (_, i) => {
      const [x, y, z] = sheetAt(i);
      return {
        paper: group.add([SHEET, LOOKS.blue, QUIET]),
        pins: [group.add([BALL, LOOKS.good, QUIET]), group.add([BALL, LOOKS.bad, QUIET])] as const,
        lines: [
          text(LOOKS.white, [x, y - 0.085, z + 0.004], 0.028, 0.3),
          text(LOOKS.white, [x, y - 0.15, z + 0.004], 0.03),
          text(LOOKS.white, [x, y - 0.21, z + 0.004], 0.03),
          text(LOOKS.white, [x, y - 0.29, z + 0.004], 0.036),
        ],
      };
    });
    things.set(`robot ${stand.ref}`, {
      pose,
      min: [-0.74, 0, -0.3],
      max: [0.01, 1.5, 0.32],
      describe: () => {
        const pod = readyPod(world.view, stand);
        return {
          ref: stand.ref,
          title: stand.name,
          kind: "Operator",
          namespace: stand.namespace,
          state: !pod ? "no pod ready" : this.work > 0 ? "working" : "watching its Loaf objects",
          skill: "operator",
          bad: !pod,
        };
      },
    });
    for (let i = 0; i < SHEETS; i++) {
      const [x, y, z] = sheetAt(i);
      things.set(`loaf ${i} ${stand.ref}`, {
        pose,
        min: [x - 0.155, y - 0.33, z - 0.02],
        max: [x + 0.155, y, z + 0.02],
        describe: () => {
          const ref: Ref = `loaf/${this.loaves[i]}`;
          const loaf = world.view.get(ref);
          if (!loaf) return null;
          const sheet = sheetOf(loaf);
          return {
            ref,
            title: sheet.name,
            kind: "Loaf",
            namespace: "",
            state: `${sheet.order}, ${sheet.version}, ${sheet.ready}`,
            skill: "crd",
            bad: !sheet.good,
          };
        },
      });
    }
  }

  changed(objects: readonly Manifest[]): void {
    const customers = new Set(this.world.view.list("loaf").map((l) => l.metadata.name));
    if (worksOn(objects, customers)) this.work = WORK;
  }

  show(): void {
    const { view } = this.world;
    const pose = this.stand.companion!.pose;
    const loaves = view
      .list("loaf")
      .toSorted((a, b) => a.metadata.name.localeCompare(b.metadata.name));
    this.loaves = loaves.map((l) => l.metadata.name);
    this.sheets.forEach(({ paper, pins, lines }, i) => {
      const loaf = loaves[i];
      const sheet = loaf && sheetOf(loaf);
      const [x, y, z] = sheetAt(i);
      if (sheet) paper.set(pose, x, y, z);
      else paper.hide();
      pins.forEach((pin, k) => {
        if (sheet && (sheet.good ? 0 : 1) === k) pin.set(pose, x, y - 0.025, z + 0.012, 0.02);
        else pin.hide();
      });
      lines[0]!.write(sheet?.name ?? "");
      lines[1]!.write(sheet?.order ?? "");
      lines[2]!.write(sheet?.version ?? "");
      lines[3]!.write(sheet?.ready ?? "");
    });
    this.more.write(loaves.length > SHEETS ? `and ${loaves.length - SHEETS} more` : "");
    const ready = readyPod(view, this.stand) !== undefined;
    const turned = ready !== this.ready;
    this.ready = ready;
    this.light();
    if (this.first || (turned && !this.world.near(pose))) {
      this.first = false;
      this.aim();
      this.at.splice(0, 3, ...this.goal);
      this.draw();
    }
  }

  private light(): void {
    const lamp = !this.ready ? "off" : this.work > 0 ? "waiting" : "good";
    if (lamp === this.lamp) return;
    this.lamp = lamp;
    const pose = this.stand.companion!.pose;
    for (const key of ["good", "waiting", "off"] as const)
      if (key === lamp) this.lamps[key].set(pose, -0.56, TABLE + 0.085, -0.062, 0.028);
      else this.lamps[key].hide();
  }

  /** Where the wrist wants to be. */
  private aim(): void {
    const t = this.clock;
    let [x, y, z] = [-0.34, TABLE + 0.45, 0];
    if (!this.ready) [x, y, z] = [-0.33, TABLE - 0.12, 0.4];
    else if (this.work > 0) {
      x = -0.28 + 0.14 * Math.sin(t * 2.1);
      y = TABLE + 0.15 + 0.1 * Math.abs(Math.sin(t * 4.4));
      z = 0.07 + 0.11 * Math.sin(t * 3.3);
    }
    this.goal[0] = x - SHOULDER[0];
    this.goal[1] = y - SHOULDER[1];
    this.goal[2] = z - SHOULDER[2];
  }

  private draw(): void {
    const pose = this.stand.companion!.pose;
    const { at, elbow } = this;
    reach(at, UPPER, FORE, elbow);
    const [sx, sy, sz] = SHOULDER;
    const ex = sx + elbow[0]!;
    const ey = sy + elbow[1]!;
    const ez = sz + elbow[2]!;
    const hx = sx + at[0]!;
    const hy = sy + at[1]!;
    const hz = sz + at[2]!;
    const { cos, sin } = pose;
    this.upper.span(
      pose.x + cos * sx + sin * sz,
      pose.y + sy,
      pose.z + cos * sz - sin * sx,
      pose.x + cos * ex + sin * ez,
      pose.y + ey,
      pose.z + cos * ez - sin * ex,
      0.045,
    );
    this.fore.span(
      pose.x + cos * ex + sin * ez,
      pose.y + ey,
      pose.z + cos * ez - sin * ex,
      pose.x + cos * hx + sin * hz,
      pose.y + hy,
      pose.z + cos * hz - sin * hx,
      0.034,
    );
    this.joints[0].set(pose, sx, sy, sz, 0.065);
    this.joints[1].set(pose, ex, ey, ez, 0.056);
    this.joints[2].set(pose, hx, hy, hz, 0.044);
    this.hand.set(pose, hx, hy, hz);
  }

  update(dt: number): void {
    if (this.work > 0) {
      this.work = Math.max(0, this.work - dt);
      if (this.work === 0) this.light();
      else if (this.ready && this.lamp !== "waiting") this.light();
    }
    if (!this.world.near(this.stand.companion!.pose)) return;
    this.clock += dt;
    this.aim();
    const k = Math.min(1, dt * (this.ready ? 6 : 1.6));
    let moved = 0;
    for (let i = 0; i < 3; i++) {
      const step = (this.goal[i]! - this.at[i]!) * k;
      this.at[i] = this.at[i]! + step;
      moved += Math.abs(step);
    }
    if (moved > 1e-4) this.draw();
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    this.world.things.delete(`robot ${this.stand.ref}`);
    for (let i = 0; i < SHEETS; i++) this.world.things.delete(`loaf ${i} ${this.stand.ref}`);
  }
}

export const createRobot = (world: World): Section =>
  companions(world, "robot", (stand) => new Robot(world, stand));

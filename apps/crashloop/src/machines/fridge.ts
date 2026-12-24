/** The cache: a fridge of the old kind beside redis. Its memory is bread. */
import type { Manifest, Ref } from "@vektor/cluster";
import { CRUMB, CRUST } from "../pods/unit";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Companion, Stand } from "./seating";
import { BALL, boxes, CUBE, ROD, sculpt } from "./shapes";
import { Group, type Piece, type Pose } from "./stage";
import type { Traffic } from "./traffic";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

/** The first pod of a stand that is ready for work. */
export function readyPod(
  view: { get(ref: Ref): Manifest | undefined },
  { seats }: { readonly seats: readonly (Ref | null)[] },
): Manifest | undefined {
  for (const ref of seats) {
    const pod = ref ? view.get(ref) : undefined;
    const ready = pod?.["status"]?.conditions?.some(
      (c: { type: string; status: string }) => c.type === "Ready" && c.status === "True",
    );
    if (ready && !pod!.metadata["deletionTimestamp"]) return pod;
  }
  return undefined;
}

/** One machine beside a cabinet. */
export interface Machine {
  readonly stand: Stand;
  /** What has changed since the machine was made, before `show`. */
  changed?(objects: readonly Manifest[]): void;
  /** After anything has changed or has been measured. */
  show(): void;
  update?(dt: number): void;
  traffic?(traffic: Traffic): void;
  remove(): void;
}

/** A machine for every stand with this companion; they come, move and go with the stand. */
export function companions(
  world: World,
  kind: Companion,
  make: (stand: Stand) => Machine,
): Section & { readonly all: ReadonlyMap<Ref, Machine> } {
  const all = new Map<Ref, Machine>();
  const list: Machine[] = [];
  const sync = (): void => {
    for (const [ref, machine] of all)
      if (world.seating.stands.get(ref) !== machine.stand) {
        machine.remove();
        all.delete(ref);
      }
    for (const [ref, stand] of world.seating.stands)
      if (stand.companion?.kind === kind && !all.has(ref)) all.set(ref, make(stand));
    list.length = 0;
    list.push(...all.values());
    for (const machine of list) machine.show();
  };
  return {
    all,
    change(changed) {
      for (const machine of list) machine.changed?.(changed);
      sync();
    },
    traffic(traffic) {
      for (const machine of list) {
        machine.traffic?.(traffic);
        if (traffic.gauges) machine.show();
      }
    },
    update(dt) {
      for (let i = 0; i < list.length; i++) list[i]!.update?.(dt);
    },
  };
}

/** Slices that fit, on three shelves. */
export const SLICES = 36;
const PER_SHELF = 12;
/** Above this share of the limit the door does not close. */
const FULL = 0.9;
const LAMPS = ["good", "bad", "off"] as const;

export interface FridgeState {
  door: "shut" | "ajar" | "open";
  lamp: "good" | "bad" | "off";
  slices: number;
}

export function fridgeState(pod: Manifest | undefined, memory: number | undefined): FridgeState {
  const running = pod && readyPod({ get: () => pod }, { seats: ["it"] });
  if (!running) return { door: "open", lamp: "off", slices: 0 };
  const slices = Math.min(SLICES, Math.ceil((memory ?? 0) * SLICES));
  return (memory ?? 0) > FULL
    ? { door: "ajar", lamp: "bad", slices }
    : { door: "shut", lamp: "good", slices };
}

export const used = (memory: number): string => `${Math.round(memory * 100)}%`;

const [HALF, DEPTH] = [0.34, 0.29];
/** Lower and upper edge of the door, and of the window in it. */
const [FOOT, HEAD] = [0.1, 1.5];
const [SILL, LINTEL, JAMB] = [0.42, 1.4, 0.09];
const TOP = 1.8;
const SHELVES = [0.45, 0.77, 1.09] as const;

/** The round shoulders of the fifties: seen from the front. */
const shoulders = (half: number, from: number, to: number): [number, number][] => {
  const r = 0.2;
  const points: [number, number][] = [
    [-half, from],
    [half, from],
  ];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    points.push([half - r + r * Math.cos(a), to - r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    points.push([-half + r - r * Math.sin(a), to - r + r * Math.cos(a)]);
  }
  return points;
};
const BODY = sculpt((m) => {
  for (const x of [-HALF + 0.025, HALF - 0.025])
    m.box([x, (FOOT + HEAD) / 2, 0], [0.025, (HEAD - FOOT) / 2, DEPTH], 0.012);
  m.box([0, (FOOT + SILL) / 2, -0.005], [HALF - 0.04, (SILL - FOOT) / 2, DEPTH - 0.005], 0.008);
  m.prism(shoulders(HALF, HEAD, TOP), [0, 0, 0.025], [1, 0, 0], [0, 1, 0], DEPTH + 0.025);
}, 35);
const LINER = boxes(
  [
    [0, (SILL + HEAD) / 2, -DEPTH + 0.02],
    [HALF - 0.04, (HEAD - SILL) / 2, 0.015],
  ],
  [
    [0, HEAD - 0.012, 0],
    [HALF - 0.05, 0.012, DEPTH - 0.02],
  ],
);
const RACKS = sculpt((m) => {
  for (const y of SHELVES) {
    for (const z of [-0.14, 0.2])
      m.pipe(
        [
          [-HALF + 0.05, y, z],
          [HALF - 0.05, y, z],
        ],
        0.007,
        6,
      );
    for (let i = 0; i < 7; i++)
      m.pipe(
        [
          [-0.27 + i * 0.09, y, -0.14],
          [-0.27 + i * 0.09, y, 0.2],
        ],
        0.004,
        5,
      );
  }
});
const LEGS = sculpt((m) => {
  for (const x of [-HALF + 0.07, HALF - 0.07])
    for (const z of [-DEPTH + 0.07, DEPTH - 0.05])
      m.pipe(
        [
          [x, 0, z],
          [x, FOOT, z],
        ],
        0.028,
        10,
      );
});
/** The door, hinged at its left edge: origin in the hinge, at its back. */
const WIDE = 2 * HALF;
const DOOR = boxes(
  [[JAMB / 2, (FOOT + HEAD) / 2, 0.025], [JAMB / 2, (HEAD - FOOT) / 2 - 0.006, 0.025], 0.012],
  [
    [WIDE - JAMB / 2, (FOOT + HEAD) / 2, 0.025],
    [JAMB / 2, (HEAD - FOOT) / 2 - 0.006, 0.025],
    0.012,
  ],
  [[HALF, (FOOT + SILL) / 2, 0.025], [HALF - JAMB, (SILL - FOOT) / 2 - 0.006, 0.025], 0.01],
  [[HALF, (LINTEL + HEAD) / 2, 0.025], [HALF - JAMB, (HEAD - LINTEL) / 2 - 0.006, 0.025], 0.01],
);
const PANE = boxes([
  [HALF, (SILL + LINTEL) / 2, 0.024],
  [HALF - JAMB, (LINTEL - SILL) / 2, 0.003],
]);
/** Chrome: window frame, the long handle and a badge. */
const FITTINGS = sculpt((m) => {
  const z = 0.056;
  const [l, r] = [JAMB, WIDE - JAMB];
  m.pipe(
    [
      [l, SILL, z],
      [r, SILL, z],
      [r, LINTEL, z],
      [l, LINTEL, z],
      [l, SILL, z],
    ],
    0.01,
    8,
  );
  m.pipe(
    [
      [WIDE - 0.045, 0.75, 0.045],
      [WIDE - 0.045, 0.78, 0.1],
      [WIDE - 0.045, 1.18, 0.1],
      [WIDE - 0.045, 1.21, 0.045],
    ],
    0.017,
    10,
  );
  for (const y of [0.25, 0.29])
    m.pipe(
      [
        [HALF - 0.14, y, z - 0.004],
        [HALF + 0.14, y, z - 0.004],
      ],
      0.007,
      6,
    );
});
const PUDDLE = sculpt((m) => {
  const points = Array.from({ length: 24 }, (_, i): [number, number] => {
    const a = (i / 24) * Math.PI * 2;
    const r = 1 + 0.22 * Math.sin(3 * a) + 0.12 * Math.sin(5 * a + 1);
    return [0.42 * r * Math.cos(a), 0.27 * r * Math.sin(a)];
  });
  m.prism(points, [0, 0.004, 0], [1, 0, 0], [0, 0, 1], 0.003);
}, 0);
const COLLAR = sculpt((m) => {
  m.lathe(
    [
      [TOP - 0.02, 0.085],
      [TOP + 0.03, 0.075],
      [TOP + 0.04, 0.04],
    ].map(([y, r]) => [y!, r!] as const),
    16,
    [0, 0, 0],
    "y",
  );
});

class Fridge implements Machine {
  private readonly group: Group;
  private readonly labels: Label[];
  private readonly door: Piece[];
  private readonly bread: Piece[] = [];
  private readonly spill: Piece[] = [];
  private readonly lamps: Record<FridgeState["lamp"], Piece>;
  private readonly light: Piece;
  private readonly puddle: Piece;
  private readonly column: Piece;
  private state: FridgeState = { door: "shut", lamp: "good", slices: -1 };
  private shown = "";
  private memory: number | undefined;
  private swing = 0;
  private flicker = 0;
  private dark = false;
  private readonly hinge: Pose;
  private readonly via: Ref;

  constructor(
    private readonly world: World,
    readonly stand: Stand,
  ) {
    const { stage, things } = world;
    const pose = stand.companion!.pose;
    const { room } = stand;
    this.via = `${stand.namespace}/service/${stand.name}`;
    this.hinge = pose.pose(-HALF, 0, DEPTH + 0.004);
    this.group = new Group(stage, room);
    const { group } = this;
    group.put([BODY, LOOKS.mint], pose, 0, 0, 0);
    group.put([LINER, LOOKS.cream, QUIET], pose, 0, 0, 0);
    group.put([RACKS, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    group.put([LEGS, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    group.put([COLLAR, LOOKS.brass, QUIET], pose, 0, 0, 0);
    this.door = (
      [
        [DOOR, LOOKS.mint],
        [PANE, LOOKS.glass, QUIET],
        [FITTINGS, LOOKS.chrome, QUIET],
      ] as const
    ).map((fitting) => group.add(fitting));
    this.light = group.add([CUBE, LOOKS.white, QUIET]);
    this.puddle = group.add([PUDDLE, LOOKS.water, QUIET]);
    // The thermometer on top: how full.
    group.put([ROD, LOOKS.smoked, QUIET], pose, 0, TOP + 0.03, 0, 0.045, 0.18, 0.045);
    for (let i = 0; i <= 4; i++)
      group.put([CUBE, LOOKS.brass, QUIET], pose, 0.062, TOP + 0.06 + i * 0.035, 0, 0.024, 0.006);
    this.column = group.add([ROD, LOOKS.red, QUIET]);
    this.lamps = {
      good: group.add([BALL, LOOKS.good, QUIET]),
      bad: group.add([BALL, LOOKS.bad, QUIET]),
      off: group.add([BALL, LOOKS.off, QUIET]),
    };
    for (let i = 0; i < SLICES; i++)
      this.bread.push(
        group.add([CRUMB, LOOKS.dough, QUIET]),
        group.add([CRUST, LOOKS.toast, QUIET]),
      );
    for (let i = 0; i < 8; i++)
      this.spill.push(
        group.add([CRUMB, LOOKS.dough, QUIET]),
        group.add([CRUST, LOOKS.toast, QUIET]),
      );
    const front = DEPTH + 0.052;
    const name = new Label(stage, room, LOOKS.chrome, pose, [0, 1.625, front], 0.075, {
      width: 0.56,
      middle: true,
    });
    name.write(stand.name);
    // Somebody has been here.
    group.put(
      [CUBE, LOOKS.yellow, QUIET],
      pose,
      0.17,
      1.545,
      front,
      0.19,
      0.085,
      0.004,
      0,
      0,
      0.07,
    );
    const note = (text: string, y: number): Label => {
      const made = new Label(stage, room, LOOKS.ink, pose, [0.17, y, front + 0.003], 0.022, {
        middle: true,
      });
      made.write(text);
      return made;
    };
    this.labels = [name, note("NO FLUSHALL", 1.556), note("- MGMT", 1.522)];
    things.set(`fridge ${stand.ref}`, {
      pose,
      min: [-HALF, 0, -DEPTH],
      max: [HALF, TOP + 0.34, DEPTH + 0.1],
      describe: () => {
        const pod = readyPod(world.view, stand);
        const { memory } = this;
        return {
          ref: stand.ref,
          title: stand.name,
          kind: "Cache",
          namespace: stand.namespace,
          state: !pod
            ? "no pod ready"
            : memory === undefined
              ? "running"
              : `${pod.metadata.name}: memory at ${used(memory)} of its limit`,
          skill: "redis-cli",
          bad: this.state.lamp !== "good",
        };
      },
    });
  }

  show(): void {
    const pod = readyPod(this.world.view, this.stand);
    this.memory = pod
      ? this.world.gauges.pods[`${this.stand.namespace}/pod/${pod.metadata.name}`]
      : undefined;
    const state = fridgeState(pod, this.memory);
    const key = `${state.door} ${state.lamp} ${state.slices} ${this.memory?.toFixed(2)}`;
    if (key === this.shown) return;
    const first = this.shown === "";
    this.shown = key;
    this.state = state;
    if (first) this.swing = this.angle();
    this.draw();
  }

  private angle(): number {
    return this.state.door === "shut" ? 0 : this.state.door === "ajar" ? -0.27 : -1.5;
  }

  private draw(): void {
    const { state, stand, hinge } = this;
    const pose = stand.companion!.pose;
    for (const piece of this.door) piece.set(hinge, 0, 0, 0, 1, 1, 1, this.swing);
    for (let i = 0; i < SLICES; i++) {
      const x = -0.235 + (i % PER_SHELF) * 0.043;
      const y = SHELVES[Math.floor(i / PER_SHELF)]! + 0.008;
      for (let part = 0; part < 2; part++) {
        const piece = this.bread[2 * i + part]!;
        if (i < state.slices)
          piece.set(pose, x, y, 0.03, 0.95, 0.95 + 0.06 * Math.sin(i * 7), 0.55, 1.12);
        else piece.hide();
      }
    }
    // Pressed out of the gap, and dropped.
    for (let i = 0; i < 8; i++)
      for (let part = 0; part < 2; part++) {
        const piece = this.spill[2 * i + part]!;
        if (state.door !== "ajar") piece.hide();
        else if (i < 5)
          piece.set(pose, 0.27, 0.5 + i * 0.2, 0.34, 0.7, 0.7, 0.6, 0.25, 0, -1.1 + 0.13 * i);
        else piece.set(pose, 0.1 + 0.13 * (i - 5), 0.02, 0.55, 0.8, 0.8, 0.7, i * 1.7, Math.PI / 2);
      }
    const open = state.door === "open";
    if (open) {
      this.light.hide();
      this.puddle.set(pose, -0.02, 0, 0.5);
    } else {
      this.light.set(pose, 0, HEAD - 0.035, 0.18, 0.4, 0.014, 0.03);
      this.puddle.hide();
    }
    const height = 0.17 * Math.min(1, this.memory ?? 0);
    if (height > 0) this.column.set(pose, 0, TOP + 0.035, 0, 0.026, height, 0.026);
    else this.column.hide();
    this.lamp();
  }

  private lamp(): void {
    const pose = this.stand.companion!.pose;
    for (const lamp of LAMPS) {
      const lit = lamp === (this.dark ? "off" : this.state.lamp);
      if (lit) this.lamps[lamp].set(pose, 0, TOP + 0.27, 0, 0.07);
      else this.lamps[lamp].hide();
    }
  }

  traffic({ flows }: Traffic): void {
    for (const flow of flows) if (flow.via === this.via) this.flicker = 0.6;
  }

  update(dt: number): void {
    const goal = this.angle();
    if (this.swing !== goal) {
      const step = dt * 2.5;
      this.swing =
        Math.abs(goal - this.swing) <= step
          ? goal
          : this.swing + Math.sign(goal - this.swing) * step;
      for (const piece of this.door) piece.set(this.hinge, 0, 0, 0, 1, 1, 1, this.swing);
    }
    if (this.flicker <= 0) return;
    this.flicker -= dt;
    const dark = this.flicker > 0 && (this.flicker * 9) % 1 < 0.45;
    if (dark === this.dark) return;
    this.dark = dark;
    this.lamp();
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    this.world.things.delete(`fridge ${this.stand.ref}`);
  }
}

export const createFridge = (world: World): Section =>
  companions(world, "fridge", (stand) => new Fridge(world, stand));

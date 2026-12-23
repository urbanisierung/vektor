/** Nodes: a rack for each, with the pods that run on it as blades in its two long sides. */
import { type Manifest, podStatus, type Ref, START } from "@vektor/cluster";
import type { Material } from "@vektor/engine";
import { textWidth } from "@vektor/shell";
import { RACKS, roomOf } from "../building/plan";
import { refOf } from "../cluster/view";
import { PodState, type PodStateId, podState, severity } from "../pods/state";
import { Label, printable } from "./lettering";
import { LOOKS } from "./looks";
import { BALL, boxes, CUBE, sculpt } from "./shapes";
import { Group, type Piece, Pose } from "./stage";
import type { Load } from "./traffic";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

/* ------------------------------------------------------------------ picture ------------------- */

const COLS = 6;
const ROWS = 5;
/** Both sides together. */
export const SLOTS = 2 * COLS * ROWS;
/** Rows from the floor up: the ones at eye level fill first. */
const ROW_ORDER = [3, 2, 1, 4, 0] as const;

/** Side 0 looks to +X, side 1 to -X; columns from the left, rows from the floor. */
export function slotAt(slot: number): { side: number; col: number; row: number } {
  const n = slot >> 1;
  return { side: slot & 1, col: n % COLS, row: ROW_ORDER[Math.floor(n / COLS)]! };
}

/** Who had a slot keeps it; the others take the lowest free one, as long as there is one. */
export function assignSlots(
  taken: ReadonlyMap<Ref, number>,
  pods: readonly Ref[],
): Map<Ref, number> {
  const next = new Map<Ref, number>();
  const used = new Set<number>();
  for (const pod of pods) {
    const slot = taken.get(pod);
    if (slot === undefined) continue;
    next.set(pod, slot);
    used.add(slot);
  }
  let free = 0;
  for (const pod of pods) {
    if (next.has(pod)) continue;
    while (used.has(free)) free++;
    if (free >= SLOTS) break;
    next.set(pod, free);
    used.add(free);
  }
  return next;
}

export interface BladePicture {
  window: "toast" | "amber" | "red" | "off";
  lamp: "good" | "waiting" | "bad" | "off";
  bread: "toast" | "dough" | "burnt" | null;
}

/** `dark`: its node is not ready. */
export function bladeOf(state: PodStateId, dark = false): BladePicture {
  if (dark || state === PodState.terminating || state === PodState.done)
    return { window: "off", lamp: "off", bread: null };
  const bad = severity(state);
  if (bad === 0) return { window: "toast", lamp: "good", bread: "toast" };
  if (bad === 1) return { window: "amber", lamp: "waiting", bread: "dough" };
  return { window: "red", lamp: "bad", bread: "burnt" };
}

export interface RackPicture {
  ready: boolean;
  cordoned: boolean;
  /** 0..1, null without a measurement. */
  cpu: number | null;
  memory: number | null;
  /** Follows the load of the CPU. */
  temperature: string;
  /** Short keys of the taints that somebody has put there. */
  taints: string[];
  /** The taint that keeps work off the control plane. */
  sign: boolean;
  /** "memory pressure", … */
  pressure: string[];
  state: string;
  skill: "nodes" | "taints" | "drain" | "top";
  bad: boolean;
}

interface Taint {
  key: string;
}
interface Condition {
  type: string;
  status: string;
}

const CONTROL = "node-role.kubernetes.io/control-plane";
/** Those that Kubernetes puts itself say nothing that the rack does not show already. */
const AUTOMATIC = /^node\.kubernetes\.io\//;

export function rackPicture(node: Manifest, pods: number, load?: Load): RackPicture {
  const conditions: Condition[] = node["status"]?.conditions ?? [];
  const is = (type: string): boolean =>
    conditions.some((c) => c.type === type && c.status === "True");
  const ready = !conditions.some((c) => c.type === "Ready") || is("Ready");
  const cordoned = Boolean(node["spec"]?.unschedulable);
  const all: Taint[] = node["spec"]?.taints ?? [];
  const sign = node.metadata.name === "control-1" && all.some((t) => t.key === CONTROL);
  const taints = all
    .filter((t) => !AUTOMATIC.test(t.key) && !(sign && t.key === CONTROL))
    .map((t) => t.key.slice(t.key.lastIndexOf("/") + 1));
  const pressure = ["MemoryPressure", "DiskPressure", "PIDPressure"]
    .filter(is)
    .map((t) => `${t.slice(0, -"Pressure".length).toLowerCase()} pressure`)
    .map((t) => t.replace("pid", "PID"));
  const cpu = ready && load ? load.cpu : null;
  const memory = ready && load ? load.memory : null;
  const words = [ready ? "Ready" : "NotReady"];
  if (cordoned) words.push("SchedulingDisabled");
  words.push(`${pods} pods`);
  if (cpu !== null) words.push(`cpu ${Math.round(cpu * 100)}%`);
  return {
    ready,
    cordoned,
    cpu,
    memory,
    temperature: cpu === null ? "--" : `${Math.round(34 + 50 * Math.min(cpu, 1.2))} C`,
    taints,
    sign,
    pressure,
    state: words.join(", "),
    skill: !ready
      ? "nodes"
      : cordoned
        ? "drain"
        : taints.length > 0
          ? "taints"
          : (cpu ?? 0) > 0.85
            ? "top"
            : "nodes",
    bad: !ready || cordoned || pressure.length > 0,
  };
}

/** 0 green, 1 amber, 2 red. */
export const loadColor = (value: number): 0 | 1 | 2 => (value < 0.6 ? 0 : value < 0.85 ? 1 : 2);

/* ------------------------------------------------------------------ meshes -------------------- */

type Box = [[number, number, number], [number, number, number], number?];

/** Half length of the long side, and height of the box. */
const LONG = 1.6;
const PITCH = 0.49;
const RISE = 0.336;
const FLOOR = 0.22;
const HEAD = -0.03;

const colX = (col: number): number => (col - (COLS - 1) / 2) * PITCH;
const rowY = (row: number): number => FLOOR + row * RISE;

/** Seen from the middle of the floor under the rack. */
const CORE = boxes(
  [
    [0, 1.12, 0],
    [0.79, 1.12, 1.55],
  ],
  // Ends.
  [[0, 1.17, LONG - 0.05], [1, 1.17, 0.05], 0.014],
  [[0, 1.17, -LONG + 0.05], [1, 1.17, 0.05], 0.014],
  // Plinth and head.
  [[0, 0.09, 0], [0.97, 0.09, 1.52], 0.012],
  [[0, 2.12, 0], [0.97, 0.22, 1.52], 0.012],
);
/** Enamel on the short ends, as on a good fridge, with a stripe of chrome. */
const ENDS = boxes(
  ...[-1, 1].map((s): Box => [[0, 1.24, s * (LONG + 0.004)], [0.86, 0.98, 0.012], 0.01]),
);
const STRIPE = boxes(
  ...[-1, 1].map((s): Box => [[0, 1.72, s * (LONG + 0.02)], [0.86, 0.022, 0.006], 0.004]),
);
const ROOF = boxes([[0, 2.37, 0], [1, 0.03, LONG], 0.012]);
const EDGES = sculpt((m) => {
  for (const x of [-0.985, 0.985])
    for (const z of [-LONG + 0.015, LONG - 0.015])
      m.pipe(
        [
          [x, 0.02, z],
          [x, 2.34, z],
        ],
        0.015,
        8,
      );
});
/** Slats in the plinth and rails between the slots, seen from a long side. */
const GRID = boxes(
  ...Array.from({ length: ROWS + 1 }, (_, r): Box => [
    [0, rowY(r) - 0.018, -0.11],
    [1.5, 0.016, 0.1],
  ]),
  ...Array.from({ length: COLS + 1 }, (_, c): Box => [
    [(c - COLS / 2) * PITCH, (rowY(0) + rowY(ROWS)) / 2 - 0.018, -0.11],
    [0.03, (ROWS * RISE) / 2, 0.104],
  ]),
  ...Array.from({ length: 3 }, (_, i): Box => [
    [0, 0.055 + i * 0.043, -0.026],
    [1.36, 0.011, 0.012],
    0.003,
  ]),
);
/** A free slot. */
const BLANK = boxes(
  [
    [0, 0.15, -0.09],
    [0.21, 0.15, 0.008],
  ],
  ...Array.from({ length: 5 }, (_, i): Box => [
    [0, 0.05 + i * 0.05, -0.068],
    [0.17, 0.012, 0.016],
  ]),
);

/* A blade: origin at the bottom middle of its front. */
const WINDOW_X = -0.04;
const CHASSIS = boxes([[0, 0.15, -0.115], [0.2, 0.14, 0.09], 0.006]);
const FRONT = boxes(
  [[0, 0.043, -0.012], [0.21, 0.043, 0.012], 0.007],
  [[0, 0.284, -0.012], [0.21, 0.016, 0.012], 0.007],
  [[-0.1975, 0.177, -0.012], [0.0125, 0.093, 0.012], 0.005],
  [[0.1575, 0.177, -0.012], [0.0525, 0.093, 0.012], 0.007],
);
const WINDOW = boxes([
  [WINDOW_X, 0.177, -0.022],
  [0.146, 0.091, 0.003],
]);

const disc = (radius: number, sides: number) =>
  sculpt((m) =>
    m.face(
      Array.from({ length: sides }, (_, i): [number, number, number] => {
        const a = (i / sides) * Math.PI * 2;
        return [radius * Math.cos(a), radius * Math.sin(a), 0];
      }),
      [0, 0, 1],
    ),
  );
/** A blade is small and there are many: its lamp and its slice are flat. */
const LAMP = disc(0.023, 10);
/** Outline of a slice of bread from the front, in two convex pieces: the body and its dome. */
const BREAD_SHAPE: readonly (readonly (readonly [number, number])[])[] = [
  [
    [-0.82, 0],
    [0.82, 0],
    [0.86, 1.05],
    [-0.86, 1.05],
  ],
  [
    [-0.86, 1.05],
    [0.86, 1.05],
    [1.03, 1.3],
    [0.92, 1.55],
    [0.55, 1.72],
    [0, 1.78],
    [-0.55, 1.72],
    [-0.92, 1.55],
    [-1.03, 1.3],
  ],
];
const slice = (grow: number) =>
  sculpt((m) => {
    for (const piece of BREAD_SHAPE)
      m.face(
        piece.map(([x, y]) => [x * 0.073 * grow, 0.06 + (y - 0.89) * 0.073 * grow, 0]),
        [0, 0, 1],
      );
  });
const CRUST = slice(1);
const CRUMB = slice(0.83);

/* The head, seen from a long side. */
const PLATE = boxes([[-0.92, 2.13, HEAD + 0.008], [0.54, 0.17, 0.008], 0.006]);
const BAR = { from: -0.11, length: 0.5 } as const;
const TRACKS = boxes(
  ...[2.247, 2.137].map((y): Box => [
    [BAR.from + BAR.length / 2, y, HEAD + 0.003],
    [BAR.length / 2 + 0.012, 0.042, 0.003],
  ]),
);
const FAN_AT = [1.09, 2.13] as const;
const FAN_WELL = sculpt((m) =>
  m.face(
    Array.from({ length: 24 }, (_, i): [number, number, number] => {
      const a = (i / 24) * Math.PI * 2;
      return [0.155 * Math.cos(a), 0.155 * Math.sin(a), 0.004];
    }),
    [0, 0, 1],
  ),
);
const RING = (radius: number, thick: number) =>
  sculpt((m) =>
    m.pipe(
      Array.from({ length: 25 }, (_, i): [number, number, number] => {
        const a = (i / 24) * Math.PI * 2;
        return [radius * Math.cos(a), radius * Math.sin(a), 0];
      }),
      thick,
      6,
    ),
  );
const FAN_RING = RING(0.158, 0.012);
const BEZEL = RING(0.055, 0.01);
/** Five blades and a hub. */
const FAN = sculpt((m) => {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const at = (r: number, turn: number, z: number): [number, number, number] => [
      r * Math.cos(a + turn),
      r * Math.sin(a + turn),
      z,
    ];
    m.face([at(0.03, 0, 0), at(0.14, -0.1, 0.012), at(0.14, 0.6, 0), at(0.03, 0.9, 0)], [0, 0, 1]);
  }
  m.pipe(
    [
      [0, 0, 0],
      [0, 0, 0.022],
    ],
    0.034,
    12,
  );
});

/* Tapes and signs, seen from a long side. */
const TAPE_Y = 0.6;
const TAPE_Z = 0.04;
const HAZARD = boxes([
  [0, TAPE_Y, TAPE_Z],
  [1.5, 0.065, 0.003],
]);
const STRIPES = sculpt((m) => {
  for (let x = -1.46; x < 1.42; x += 0.16)
    m.face(
      [
        [x - 0.04, TAPE_Y - 0.065, TAPE_Z + 0.004],
        [x + 0.03, TAPE_Y - 0.065, TAPE_Z + 0.004],
        [x + 0.11, TAPE_Y + 0.065, TAPE_Z + 0.004],
        [x + 0.04, TAPE_Y + 0.065, TAPE_Z + 0.004],
      ],
      [0, 0, 1],
    );
});
const SIGN = boxes([[0, 0.72, 0.03], [0.62, 0.1, 0.008], 0.006]);
const SCREWS = boxes(
  ...[-0.57, 0.57].map((x): Box => [[x, 0.72, 0.04], [0.016, 0.016, 0.005], 0.004]),
);

/** Barrier: posts in front of the corners and a sagging tape in two colours. */
const POST_Z = 0.38;
const POSTS = sculpt((m) => {
  for (const x of [-1.52, 1.52]) {
    m.lathe(
      [
        [0, 0.13],
        [0.025, 0.12],
        [0.035, 0.025],
        [1, 0.022],
        [1.02, 0.04],
        [1.06, 0.035],
        [1.075, 0],
      ],
      12,
      [x, 0, POST_Z],
      "y",
    );
  }
});
const barrier = (odd: number) =>
  boxes(
    ...Array.from({ length: 16 }, (_, i): Box => {
      const x = -1.5 + (i + 0.5) * (3 / 16);
      return [
        [x, 0.95 - 0.07 * (1 - (x / 1.5) ** 2), POST_Z],
        [3 / 32 + 0.002, 0.045, 0.004],
      ];
    }).filter((_, i) => i % 2 === odd),
  );
const BARRIER_RED = barrier(0);
const BARRIER_WHITE = barrier(1);

const BEACON = sculpt((m) =>
  m.lathe(
    [
      [0, 0.16],
      [0.04, 0.15],
      [0.05, 0.1],
      [0.22, 0.03],
      [0.23, 0],
    ],
    14,
    [0, 2.4, 0],
    "y",
  ),
);
const BEACON_DOME = sculpt((m) =>
  m.lathe(
    [
      [0, 0.09],
      [0.07, 0.085],
      [0.13, 0.055],
      [0.15, 0],
    ],
    14,
    [0, 2.62, 0],
    "y",
  ),
);

/** The mug that somebody has left on the machine next to the coffee. */
const MUG = sculpt((m) => {
  m.lathe(
    [
      [0, 0],
      [0, 0.075],
      [0.19, 0.085],
      [0.19, 0.072],
      [0.03, 0.065],
      [0.03, 0],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  m.pipe(
    [
      [0.07, 0.15, 0],
      [0.13, 0.14, 0],
      [0.135, 0.07, 0],
      [0.075, 0.05, 0],
    ],
    0.014,
    8,
  );
});
const STAIN = boxes(
  // A puddle, and what ran down.
  [
    [0, 2.401, -0.11],
    [0.14, 0.002, 0.11],
  ],
  [
    [-0.075, 2.29, 0.001],
    [0.012, 0.11, 0.002],
  ],
  [
    [-0.035, 2.34, 0.001],
    [0.008, 0.06, 0.002],
  ],
);

/* ------------------------------------------------------------------ pieces -------------------- */

const WINDOWS: Record<BladePicture["window"], Material> = {
  toast: LOOKS.windowToast,
  amber: LOOKS.windowAmber,
  red: LOOKS.windowRed,
  off: LOOKS.black,
};
const LAMPS: Record<BladePicture["lamp"], Material> = {
  good: LOOKS.good,
  waiting: LOOKS.waiting,
  bad: LOOKS.bad,
  off: LOOKS.off,
};
const BREAD = { toast: LOOKS.toast, dough: LOOKS.dough, burnt: LOOKS.burnt } as const;
const BARS = [LOOKS.good, LOOKS.waiting, LOOKS.bad] as const;

class Blade {
  private lights: Group;
  private readonly body: Group;
  private readonly name: Label;
  private shown = "";
  constructor(
    private readonly world: World,
    readonly pose: Pose,
    readonly slot: number,
    name: string,
  ) {
    const { stage } = world;
    const room = roomOf("nodes");
    this.body = new Group(stage, room);
    this.body.put([CHASSIS, LOOKS.graphiteLight, QUIET], pose, 0, 0, 0);
    this.body.put([FRONT, LOOKS.cream, QUIET], pose, 0, 0, 0);
    this.lights = new Group(stage, room);
    this.name = new Label(stage, room, LOOKS.ink, pose, [0, 0.028, 0.001], 0.032, {
      width: 0.39,
      middle: true,
    });
    this.name.write(name);
  }

  show(picture: BladePicture): void {
    const key = `${picture.window} ${picture.lamp} ${picture.bread}`;
    if (key === this.shown) return;
    this.shown = key;
    this.lights.remove();
    const { pose, lights } = this;
    lights.put([WINDOW, WINDOWS[picture.window], QUIET], pose, 0, 0, 0);
    lights.put([LAMP, LAMPS[picture.lamp], QUIET], pose, 0.158, 0.19, 0.002);
    if (!picture.bread) return;
    const crust = picture.bread === "burnt" ? LOOKS.black : LOOKS.crust;
    lights.put([CRUST, crust, QUIET], pose, WINDOW_X, 0.11, -0.016);
    lights.put([CRUMB, BREAD[picture.bread], QUIET], pose, WINDOW_X, 0.11, -0.014);
  }

  remove(): void {
    this.body.remove();
    this.lights.remove();
    this.name.remove();
  }
}

/** One long side: what changes on it. */
interface Side {
  readonly pose: Pose;
  readonly bars: readonly (readonly Piece[])[];
  readonly values: readonly Label[];
  readonly temperature: Label;
  readonly word: Label;
  readonly alarm: Label;
  readonly taint: Label;
  readonly lamps: readonly Piece[];
  readonly fan: Piece;
}

class Rack {
  private readonly pose: Pose;
  private readonly group: Group;
  private extras: Group;
  private readonly sides: readonly Side[];
  /** What the short ends say below the name: seen from the doors. */
  private readonly ends: readonly Label[];
  private readonly beacon: Piece;
  private readonly beaconBase: Piece;
  private readonly blanks: Piece[] = [];
  private readonly blades = new Map<Ref, Blade>();
  private slots = new Map<Ref, number>();
  private extra = "";
  private readonly signs: Label[] = [];
  private turns = false;
  private angle = 0;
  private lit = false;
  picture: RackPicture | null = null;

  constructor(
    private readonly world: World,
    readonly name: string,
  ) {
    const { stage, things } = world;
    const room = roomOf("nodes");
    const [x, , z] = RACKS[name]!;
    const pose = (this.pose = new Pose(x, 0, z));
    const group = (this.group = new Group(stage, room));
    this.extras = new Group(stage, room);
    group.put([CORE, LOOKS.graphite], pose, 0, 0, 0);
    group.put([ROOF, LOOKS.graphiteLight], pose, 0, 0, 0);
    group.put([ENDS, LOOKS.mint, QUIET], pose, 0, 0, 0);
    group.put([STRIPE, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    this.ends = [0, Math.PI].map((yaw) => {
      const end = pose.pose(0, 0, 0, yaw);
      const at = LONG + 0.017;
      new Label(stage, room, LOOKS.ink, end, [0, 1.36, at], 0.24, {
        width: 1.6,
        middle: true,
      }).write(name);
      return new Label(stage, room, LOOKS.ink, end, [0, 1.12, at], 0.11, {
        width: 1.6,
        middle: true,
      });
    });
    group.put([EDGES, LOOKS.brass, QUIET], pose, 0, 0, 0);
    this.beaconBase = group.add([BEACON, LOOKS.graphiteLight, QUIET]);
    this.beacon = group.add([BEACON_DOME, LOOKS.bad, QUIET]);

    this.sides = [1, -1].map((s): Side => {
      const side = pose.pose(s, 0, 0, (s * Math.PI) / 2);
      group.put([GRID, LOOKS.graphiteLight, QUIET], side, 0, 0, 0);
      group.put([PLATE, LOOKS.cream, QUIET], side, 0, 0, 0);
      group.put([TRACKS, LOOKS.black, QUIET], side, 0, 0, 0);
      const [fx, fy] = FAN_AT;
      group.put([FAN_WELL, LOOKS.black, QUIET], side, fx, fy, HEAD);
      group.put([FAN_RING, LOOKS.chrome, QUIET], side, fx, fy, HEAD + 0.016);
      group.put([BEZEL, LOOKS.brass, QUIET], side, 1.385, 2.13, HEAD + 0.004);
      const label = (
        look: Material,
        lx: number,
        y: number,
        lz: number,
        size: number,
        width: number,
        middle = false,
      ): Label => new Label(stage, room, look, side, [lx, y, lz], size, { width, middle });
      const size = Math.min(0.2, 0.98 / textWidth(printable(name), 1));
      label(LOOKS.ink, -0.92, 2.13 - size / 2, HEAD + 0.017, size, 1, true).write(name);
      label(LOOKS.white, -0.33, 2.213, HEAD, 0.066, 0.2).write("cpu");
      label(LOOKS.white, -0.33, 2.103, HEAD, 0.066, 0.2).write("mem");
      return {
        pose: side,
        bars: [0, 1].map(() => BARS.map((look) => group.add([CUBE, look, QUIET]))),
        values: [2.213, 2.103].map((y) => label(LOOKS.white, 0.43, y, HEAD, 0.066, 0.3)),
        temperature: label(LOOKS.white, 0.7, 2.213, HEAD, 0.075, 0.22),
        word: label(LOOKS.waiting, -0.33, 1.965, HEAD, 0.07, 1.25),
        alarm: label(LOOKS.bad, -0.33, 1.965, HEAD, 0.07, 1.25),
        taint: label(LOOKS.yellow, 0, TAPE_Y - 0.04, TAPE_Z + 0.016, 0.08, 1.1, true),
        lamps: [LOOKS.good, LOOKS.bad].map((look) => group.add([BALL, look, QUIET])),
        fan: group.add([FAN, LOOKS.steel, QUIET]),
      };
    });

    for (let i = 0; i < SLOTS; i++)
      this.blanks.push(group.add([BLANK, LOOKS.graphiteLight, QUIET]));

    if (name === "node-5") {
      // Stands next to the coffee machine.
      const side = this.sides[0]!.pose;
      group.put([MUG, LOOKS.cream, QUIET], side, -1.42, 2.4, -0.1);
      group.put([STAIN, LOOKS.crust, QUIET], side, -1.42, 0, 0);
    }

    things.set(`rack ${name}`, {
      pose,
      min: [-1, 0, -LONG],
      max: [1, 2.4, LONG],
      describe: () => {
        const { picture } = this;
        if (!picture) return null;
        return {
          ref: `node/${name}`,
          title: name,
          kind: "Node",
          namespace: "",
          state: picture.state,
          skill: picture.skill,
          bad: picture.bad,
        };
      },
    });
  }

  private slotPose(slot: number): Pose {
    const { side, col, row } = slotAt(slot);
    return this.sides[side]!.pose.pose(colX(col), rowY(row), 0);
  }

  /** The pods of this node: who is new takes a slot, who is gone leaves it. */
  seat(pods: readonly Manifest[], dark: boolean): void {
    const { world, blades } = this;
    const byRef = new Map(pods.map((p) => [refOf(p), p]));
    this.slots = assignSlots(this.slots, [...byRef.keys()]);
    for (const [ref, blade] of blades)
      if (this.slots.get(ref) !== blade.slot) {
        blade.remove();
        blades.delete(ref);
        world.things.delete(`blade ${ref}`);
      }
    for (const [ref, slot] of this.slots) {
      const pod = byRef.get(ref)!;
      let blade = blades.get(ref);
      if (!blade) {
        blade = new Blade(world, this.slotPose(slot), slot, pod.metadata.name);
        blades.set(ref, blade);
        world.things.set(`blade ${ref}`, {
          pose: blade.pose,
          min: [-0.21, 0, -0.1],
          max: [0.21, 0.3, 0.03],
          describe: () => this.describePod(ref),
        });
      }
      blade.show(bladeOf(this.stateOf(pod), dark));
    }
    const used = new Set(this.slots.values());
    this.blanks.forEach((piece, i) => {
      if (used.has(i)) return piece.hide();
      const { side, col, row } = slotAt(i);
      piece.set(this.sides[side]!.pose, colX(col), rowY(row), 0);
    });
  }

  private stateOf(pod: Manifest): PodStateId {
    const born = Date.parse(String(pod.metadata["creationTimestamp"]));
    return podState(pod, this.world.view.now - (born - START) / 1000);
  }

  private describePod(ref: Ref) {
    const pod = this.world.view.get(ref);
    if (!pod) return null;
    const bad = severity(this.stateOf(pod)) === 2;
    return {
      ref,
      title: pod.metadata.name,
      kind: "Pod",
      namespace: pod.metadata.namespace ?? "",
      state: `${podStatus(pod)}, on ${this.name}`,
      skill: bad ? "logs" : "describe",
      bad,
    };
  }

  show(picture: RackPicture): void {
    this.picture = picture;
    const { pose } = this;
    const { ready } = picture;
    this.turns = ready;
    if (ready) {
      this.beacon.hide();
      this.beaconBase.hide();
    } else {
      this.beaconBase.set(pose, 0, 0, 0);
      this.beacon.set(pose, 0, 0, 0);
      this.lit = true;
    }
    const word = [...(picture.cordoned ? ["cordoned"] : []), ...picture.pressure].join(" - ");
    const trouble = !ready
      ? "not ready"
      : picture.cordoned
        ? "cordoned"
        : picture.taints.length > 0
          ? "tainted"
          : (picture.pressure[0] ?? "");
    for (const label of this.ends) label.write(trouble);
    for (const side of this.sides) {
      [picture.cpu, picture.memory].forEach((value, row) => {
        const y = row === 0 ? 2.247 : 2.137;
        side.bars[row]!.forEach((piece, color) => {
          if (value === null || loadColor(value) !== color) return piece.hide();
          const length = BAR.length * Math.min(1, Math.max(0.03, value));
          piece.set(side.pose, BAR.from + length / 2, y, HEAD + 0.01, length, 0.06, 0.008);
        });
        side.values[row]!.write(value === null ? "--" : `${Math.round(value * 100)}%`);
      });
      side.temperature.write(picture.temperature);
      side.word.write(ready ? word : "");
      side.alarm.write(ready ? "" : "not ready");
      side.lamps.forEach((piece, i) =>
        (i === 0) === ready ? piece.set(side.pose, 1.385, 2.13, HEAD, 0.048) : piece.hide(),
      );
      side.fan.set(side.pose, FAN_AT[0], FAN_AT[1], HEAD + 0.008, 1, 1, 1, 0, 0, this.angle);
      side.taint.write(picture.taints.join(" + "));
    }
    this.hang(picture);
  }

  /** Tapes and signs, made anew only when they change. */
  private hang(picture: RackPicture): void {
    const key = `${picture.cordoned} ${picture.sign} ${picture.taints.join(" ")}`;
    if (key === this.extra) return;
    this.extra = key;
    this.extras.remove();
    for (const label of this.signs) label.remove();
    this.signs.length = 0;
    const { extras, world } = this;
    for (const { pose } of this.sides) {
      if (picture.cordoned) {
        extras.put([POSTS, LOOKS.steel], pose, 0, 0, 0);
        extras.put([BARRIER_RED, LOOKS.red, QUIET], pose, 0, 0, 0);
        extras.put([BARRIER_WHITE, LOOKS.paper, QUIET], pose, 0, 0, 0);
      }
      if (picture.taints.length > 0) {
        extras.put([HAZARD, LOOKS.yellow, QUIET], pose, 0, 0, 0);
        extras.put([STRIPES, LOOKS.black, QUIET], pose, 0, 0, 0);
        // A patch for the key.
        const text = printable(picture.taints.join(" + "));
        const wide = Math.min(1.1, textWidth(text, 0.08)) + 0.12;
        extras.put([CUBE, LOOKS.black, QUIET], pose, 0, TAPE_Y, TAPE_Z + 0.008, wide, 0.12, 0.008);
      }
      if (picture.sign) {
        extras.put([SIGN, LOOKS.brass, QUIET], pose, 0, 0, 0);
        extras.put([SCREWS, LOOKS.chrome, QUIET], pose, 0, 0, 0);
        const room = roomOf("nodes");
        const label = new Label(world.stage, room, LOOKS.ink, pose, [0, 0.685, 0.04], 0.075, {
          width: 1.1,
          middle: true,
        });
        label.write("control plane only");
        this.signs.push(label);
      }
    }
  }

  update(dt: number): void {
    const { world, pose } = this;
    if (!world.near(pose)) return;
    if (this.turns) {
      this.angle = (this.angle + dt * 7) % (Math.PI * 2);
      for (let i = 0; i < this.sides.length; i++) {
        const side = this.sides[i]!;
        side.fan.set(side.pose, FAN_AT[0], FAN_AT[1], HEAD + 0.008, 1, 1, 1, 0, 0, this.angle);
      }
    } else if (this.picture) {
      const lit = (world.time * 1.4) % 1 < 0.55;
      if (lit !== this.lit) {
        this.lit = lit;
        if (lit) this.beacon.set(pose, 0, 0, 0);
        else this.beacon.hide();
      }
    }
  }
}

export function createRacks(world: World): Section {
  const { view } = world;
  const racks = new Map<string, Rack>();
  const all: Rack[] = [];
  const refresh = (): void => {
    const pods = new Map<string, Manifest[]>();
    for (const pod of view.list("pod")) {
      const node: string | undefined = pod["spec"]?.nodeName;
      if (!node) continue;
      let of = pods.get(node);
      if (!of) pods.set(node, (of = []));
      of.push(pod);
    }
    for (const node of view.list("node")) {
      const { name } = node.metadata;
      if (!RACKS[name]) continue;
      let rack = racks.get(name);
      if (!rack) {
        racks.set(name, (rack = new Rack(world, name)));
        all.push(rack);
      }
      const own = pods.get(name) ?? [];
      const picture = rackPicture(node, own.length, world.gauges.nodes[name]);
      rack.show(picture);
      rack.seat(own, !picture.ready);
    }
  };
  return {
    change: refresh,
    traffic(traffic) {
      if (traffic.gauges) refresh();
    },
    update(dt) {
      for (let i = 0; i < all.length; i++) all[i]!.update(dt);
    },
  };
}

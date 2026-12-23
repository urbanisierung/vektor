/** The queues: a conveyor beside rabbitmq, one lane each, with a parcel for every message. */
import type { Ref } from "@vektor/cluster";
import { companions, type Machine, readyPod } from "./fridge";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, CUBE, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Gauges, Traffic } from "./traffic";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

export const BELT = 2.6;
/** Boxes per lane, however long the queue. */
export const MOST = 60;
const LANES = 3;
const COLUMNS = 12;
/** Layers on the belt, and in the leaning tower. */
const LAYERS = 3;
const TOWER = 10;
/** More messages than this is an emergency. */
const TOO_MANY = 1000;

export interface Pile {
  belt: number;
  floor: number;
  tower: number;
}

/** One box a message up to a dozen; after that by the logarithm. */
export function pile(messages: number): Pile {
  const all =
    messages <= COLUMNS
      ? messages
      : Math.min(
          MOST,
          COLUMNS +
            Math.ceil(
              ((MOST - COLUMNS) * Math.log(messages / COLUMNS)) / Math.log(TOO_MANY / COLUMNS),
            ),
        );
  const tower = messages > TOO_MANY ? TOWER : 0;
  const belt = Math.min(LAYERS * COLUMNS, all - tower);
  return { belt, floor: all - tower - belt, tower };
}

/** What the broker of this stand said last. */
export function queuesOf(
  queues: Gauges["queues"],
  { seats }: { readonly seats: readonly (Ref | null)[] },
): Record<string, number> | undefined {
  for (const ref of seats) if (ref && queues[ref]) return queues[ref];
  return undefined;
}

/** The three longest, by name. */
export const lanes = (queues: Record<string, number>): [string, number][] =>
  Object.entries(queues)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, LANES)
    .toSorted((a, b) => a[0].localeCompare(b[0]));

/** Top of the belt, its middle and half its depth. */
const SURFACE = 0.78;
const [MID, DEEP] = [-0.06, 0.3];
const [BOX_W, BOX_H, BOX_D] = [0.15, 0.11, 0.14];
const laneZ = (count: number, lane: number): number => MID - DEEP + ((2 * lane + 1) * DEEP) / count;

/** Where box `i` of a lane lies: on the belt from the far end, then on the floor, then in the tower. */
export function slot(count: number, lane: number, i: number, p: Pile, out: number[]): void {
  if (i < p.belt) {
    out[0] = BELT / 2 - 0.12 - (i % COLUMNS) * 0.2;
    out[1] = SURFACE + Math.floor(i / COLUMNS) * (BOX_H + 0.002);
    out[2] = laneZ(count, lane);
  } else if (i < p.belt + p.floor) {
    const j = i - p.belt;
    out[0] = (lane - (count - 1) / 2) * 0.8 + ((j % 4) - 1.5) * 0.18;
    out[1] = Math.floor(j / 4) * (BOX_H + 0.002);
    out[2] = 0.36;
  } else {
    const k = i - p.belt - p.floor;
    out[0] = -BELT / 2 + 0.13 - 0.0008 * k * k;
    out[1] = SURFACE + k * (BOX_H + 0.002);
    out[2] = laneZ(count, lane) + 0.0019 * k * k;
  }
}

const half = BELT / 2;
const FRAME = boxes(
  ...[MID - DEEP - 0.025, MID + DEEP + 0.025].map(
    (z) =>
      [[0, SURFACE - 0.045, z], [half, 0.055, 0.022], 0.01] as [
        [number, number, number],
        [number, number, number],
        number,
      ],
  ),
  ...[-half + 0.08, 0, half - 0.08].flatMap((x) =>
    [MID - DEEP - 0.01, MID + DEEP + 0.01].map(
      (z) =>
        [
          [x, (SURFACE - 0.1) / 2, z],
          [0.025, (SURFACE - 0.1) / 2, 0.025],
        ] as [[number, number, number], [number, number, number]],
    ),
  ),
  ...[-half + 0.08, 0, half - 0.08].map(
    (x) =>
      [
        [x, 0.16, MID],
        [0.02, 0.02, DEEP],
      ] as [[number, number, number], [number, number, number]],
  ),
);
const RUBBER = boxes(
  [
    [0, SURFACE - 0.012, MID],
    [half - 0.05, 0.01, DEEP],
  ],
  [
    [0, SURFACE - 0.135, MID],
    [half - 0.05, 0.006, DEEP],
  ],
);
/** The drums at both ends and the rollers under the belt. */
const ROLLERS = sculpt((m) => {
  for (let i = 0; i <= 10; i++) {
    const end = i === 0 || i === 10;
    const x = -half + 0.06 + (i / 10) * (BELT - 0.12);
    m.pipe(
      [
        [x, SURFACE - (end ? 0.074 : 0.052), MID - DEEP - 0.04],
        [x, SURFACE - (end ? 0.074 : 0.052), MID + DEEP + 0.04],
      ],
      end ? 0.064 : 0.03,
      end ? 14 : 8,
    );
  }
});
/** Seams of the belt: what shows that it moves. */
const SEAMS = 13;
/** A parcel with its foot at the origin, and its tape. */
const PARCEL = boxes([[0, BOX_H / 2, 0], [BOX_W / 2, BOX_H / 2, BOX_D / 2], 0.008]);
const TAPE = boxes(
  [
    [0, BOX_H + 0.001, 0],
    [0.02, 0.0015, BOX_D / 2 - 0.006],
  ],
  [
    [0, BOX_H * 0.72, BOX_D / 2 + 0.001],
    [0.02, BOX_H * 0.25, 0.0015],
  ],
);
const SIGN_Y = 1.62;
const GANTRY = boxes(
  ...[-0.56, 0.56].map(
    (x) =>
      [
        [x, (SURFACE + SIGN_Y) / 2, MID - DEEP - 0.04],
        [0.018, (SIGN_Y - SURFACE) / 2 + 0.05, 0.018],
      ] as [[number, number, number], [number, number, number]],
  ),
);
const SIGN = boxes([[0, SIGN_Y + 0.21, MID - DEEP - 0.04], [0.66, 0.21, 0.025], 0.012]);
const SIGN_Z = MID - DEEP - 0.012;

const RIDE = 3;
const RIDERS = 3;

class Conveyor implements Machine {
  private readonly group: Group;
  private readonly labels: Label[] = [];
  private readonly names: Label[];
  private readonly counts: Label[];
  private readonly lamps: (readonly [good: Piece, bad: Piece])[];
  private readonly boxes: Piece[][] = [];
  private readonly rails: Piece[];
  private readonly seams: Piece[];
  private readonly riders: { box: Piece; tape: Piece; lane: number; t: number }[];
  private running = false;
  private shown = "";
  private known: [string, number][] = [];
  private phase = 0;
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
    group.put([FRAME, LOOKS.mint], pose, 0, 0, 0);
    group.put([RUBBER, LOOKS.rubber, QUIET], pose, 0, 0, 0);
    group.put([ROLLERS, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    group.put([GANTRY, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    group.put([SIGN, LOOKS.graphite], pose, 0, 0, 0);
    this.seams = Array.from({ length: SEAMS }, () => group.add([CUBE, LOOKS.graphiteLight, QUIET]));
    this.rails = Array.from({ length: LANES + 1 }, () => group.add([CUBE, LOOKS.brass, QUIET]));
    const text = (look: typeof LOOKS.white | typeof LOOKS.ink, at: number[], size: number) => {
      const made = new Label(stage, room, look, pose, [at[0]!, at[1]!, at[2]!], size, {
        width: 0.7,
      });
      this.labels.push(made);
      return made;
    };
    const rows = Array.from({ length: LANES }, (_, i) => SIGN_Y + 0.25 - i * 0.11);
    this.names = rows.map((y) => text(LOOKS.white, [-0.49, y, SIGN_Z], 0.065));
    this.counts = rows.map((y) => text(LOOKS.white, [0.27, y, SIGN_Z], 0.065));
    text(LOOKS.white, [-0.59, SIGN_Y + 0.35, SIGN_Z], 0.035).write("messages waiting");
    this.lamps = rows.map(
      () => [group.add([BALL, LOOKS.good, QUIET]), group.add([BALL, LOOKS.bad, QUIET])] as const,
    );
    // Taped to the front rail.
    group.put(
      [CUBE, LOOKS.yellow, QUIET],
      pose,
      0.55,
      SURFACE - 0.045,
      MID + DEEP + 0.05,
      0.6,
      0.07,
      0.004,
    );
    text(LOOKS.ink, [0.29, SURFACE - 0.062, MID + DEEP + 0.053], 0.032).write(
      "no piling up, kevin",
    );
    for (let lane = 0; lane < LANES; lane++) {
      const own: Piece[] = [];
      for (let i = 0; i < MOST; i++)
        own.push(
          group.add([PARCEL, LOOKS.cardboard]),
          group.add([TAPE, i % 7 === 3 ? LOOKS.red : LOOKS.tape, QUIET]),
        );
      this.boxes.push(own);
    }
    this.riders = Array.from({ length: RIDERS }, () => ({
      box: group.add([PARCEL, LOOKS.cardboard]),
      tape: group.add([TAPE, LOOKS.tape, QUIET]),
      lane: 0,
      t: RIDE,
    }));
    things.set(`conveyor ${stand.ref}`, {
      pose,
      min: [-half - 0.05, 0, -0.42],
      max: [half + 0.05, SIGN_Y + 0.42, 0.45],
      describe: () => ({
        ref: stand.ref,
        title: stand.name,
        kind: "Queue",
        namespace: stand.namespace,
        state: !this.running
          ? "no pod ready"
          : this.known.length === 0
            ? "running"
            : this.known
                .map(([name, n]) => `${name}: ${n} message${n === 1 ? "" : "s"}`)
                .join(", "),
        skill: "rabbitmqctl",
        bad: !this.running || this.known.some(([, n]) => n > TOO_MANY),
      }),
    });
    this.slats();
  }

  show(): void {
    const running = readyPod(this.world.view, this.stand) !== undefined;
    const queues = running ? queuesOf(this.world.gauges.queues, this.stand) : undefined;
    const known = queues ? lanes(queues) : [];
    const key = `${running} ${known.join(";")}`;
    if (key === this.shown) return;
    this.shown = key;
    this.running = running;
    this.known = known;
    const pose = this.stand.companion!.pose;
    const count = Math.max(1, known.length);
    this.rails.forEach((rail, i) => {
      if (i > count) return rail.hide();
      const z = MID - DEEP + (i * 2 * DEEP) / count;
      rail.set(pose, 0, SURFACE + 0.008, z, BELT - 0.1, 0.016, 0.012);
    });
    const at = [0, 0, 0];
    for (let lane = 0; lane < LANES; lane++) {
      const [name, messages] = known[lane] ?? ["", 0];
      const down = !running && lane === 0;
      this.names[lane]!.write(down ? "no answer" : name);
      this.counts[lane]!.write(name ? String(messages) : "");
      const [good, bad] = this.lamps[lane]!;
      const alarm = down || messages > TOO_MANY;
      const y = SIGN_Y + 0.282 - lane * 0.11;
      if (name && !alarm) good.set(pose, -0.56, y, SIGN_Z, 0.028);
      else good.hide();
      if (alarm) bad.set(pose, -0.56, y, SIGN_Z, 0.032);
      else bad.hide();
      const p = pile(messages);
      const all = p.belt + p.floor + p.tower;
      for (let i = 0; i < MOST; i++) {
        const box = this.boxes[lane]![2 * i]!;
        const tape = this.boxes[lane]![2 * i + 1]!;
        if (i >= all) {
          box.hide();
          tape.hide();
          continue;
        }
        slot(count, lane, i, p, at);
        // Nobody stacks them neatly.
        const turn = 0.16 * Math.sin(i * 12.9 + lane * 4);
        box.set(pose, at[0]!, at[1]!, at[2]!, 1, 1, 1, turn);
        tape.set(pose, at[0]!, at[1]!, at[2]!, 1, 1, 1, turn);
      }
    }
  }

  private slats(): void {
    const pose = this.stand.companion!.pose;
    const step = (BELT - 0.14) / SEAMS;
    for (let i = 0; i < SEAMS; i++)
      this.seams[i]!.set(
        pose,
        -half + 0.07 + i * step + this.phase * step,
        SURFACE,
        MID,
        0.014,
        0.004,
        2 * DEEP - 0.02,
      );
  }

  /** A message has come in: it rides to the end, unless it has to queue. */
  traffic({ flows }: Traffic): void {
    if (!this.running || !flows.some((f) => f.ok && f.via === this.via)) return;
    const rider = this.riders.find((r) => r.t >= RIDE);
    if (!rider) return;
    const count = Math.max(1, this.known.length);
    for (let i = 0; i < count; i++) {
      rider.lane = this.next++ % count;
      if ((this.known[rider.lane]?.[1] ?? 0) === 0) {
        rider.t = 0;
        return;
      }
    }
  }

  update(dt: number): void {
    const pose = this.stand.companion!.pose;
    if (!this.running || !this.world.near(pose)) return;
    this.phase = (this.phase + dt * 2.2) % 1;
    this.slats();
    const count = Math.max(1, this.known.length);
    for (let i = 0; i < RIDERS; i++) {
      const rider = this.riders[i]!;
      if (rider.t >= RIDE) continue;
      rider.t += dt;
      if (rider.t >= RIDE) {
        rider.box.hide();
        rider.tape.hide();
        continue;
      }
      const x = -half + 0.12 + (rider.t / RIDE) * (BELT - 0.2);
      const z = laneZ(count, rider.lane);
      rider.box.set(pose, x, SURFACE, z);
      rider.tape.set(pose, x, SURFACE, z);
    }
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    this.world.things.delete(`conveyor ${this.stand.ref}`);
  }
}

export const createConveyor = (world: World): Section =>
  companions(world, "conveyor", (stand) => new Conveyor(world, stand));

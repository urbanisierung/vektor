/** CronJobs: an alarm clock on the cabinet. Every Job of one: a little worker who ends its shift. */
import { type Manifest, type Ref, START } from "@vektor/cluster";
import { CRUMB, CRUST } from "../pods/unit";
import { HEIGHT } from "./cabinets";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, CUBE, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;
const TURN = Math.PI * 2;

/** Minutes since midnight, UTC, `now` seconds after the cluster started. */
const minuteOfDay = (now: number): number => Math.floor((START / 1000 + now) / 60) % 1440;
const hourAngle = (minutes: number): number => ((minutes % 720) / 720) * TURN;
const minuteAngle = (minutes: number): number => ((minutes % 60) / 60) * TURN;

export function handsAt(now: number): { hour: number; minute: number } {
  const minutes = minuteOfDay(now);
  return { hour: hourAngle(minutes), minute: minuteAngle(minutes) };
}

export type JobState = "running" | "done" | "failed";
export function jobState({ status }: Manifest): JobState {
  const is = (type: string): boolean =>
    status?.conditions?.some(
      (c: { type: string; status: string }) => c.type === type && c.status === "True",
    ) ?? false;
  return is("Failed") ? "failed" : is("Complete") ? "done" : "running";
}

/** The Jobs of a CronJob, the newest first. */
export const jobsOf = (jobs: readonly Manifest[], cronjob: string): Manifest[] =>
  jobs
    .filter((j) =>
      (j.metadata["ownerReferences"] as { kind: string; name: string }[] | undefined)?.some(
        (o) => o.kind === "CronJob" && o.name === cronjob,
      ),
    )
    .toSorted((a, b) =>
      String(b.metadata["creationTimestamp"]).localeCompare(
        String(a.metadata["creationTimestamp"]),
      ),
    );

/** Middle of the clock. */
const [Y, Z] = [HEIGHT + 0.37, 0.2];
const RADIUS = 0.26;
const circle = (r: number, n = 28): [number, number][] =>
  Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * TURN), r * Math.sin((i / n) * TURN)]);

const CASE = sculpt((m) => {
  m.prism(circle(RADIUS), [0, Y, Z], [1, 0, 0], [0, 1, 0], 0.07);
  // What holds the arm.
  m.pipe(
    [
      [0.2, Y - 0.12, Z],
      [0.36, Y - 0.12, Z + 0.02],
    ],
    0.018,
    8,
  );
  // Legs of an alarm clock, down to the roof of the cabinet.
  for (const s of [-1, 1])
    m.pipe(
      [
        [s * 0.13, Y - 0.2, Z],
        [s * 0.2, HEIGHT, Z],
      ],
      0.022,
      8,
    );
}, 40);
const FACE = sculpt((m) => {
  m.prism(circle(RADIUS - 0.03), [0, Y, Z + 0.072], [1, 0, 0], [0, 1, 0], 0.004);
}, 40);
const RIM = sculpt((m) => {
  const ring = circle(RADIUS - 0.02, 32).map(([x, y]) => [x, Y + y, Z + 0.075] as const);
  m.pipe([...ring, ring[0]!] as [number, number, number][], 0.018, 8);
});
const TICKS = boxes(
  ...circle(RADIUS - 0.065, 12).map(
    ([x, y], i) =>
      [
        [x, Y + y, Z + 0.078],
        [i % 3 ? 0.006 : 0.012, i % 3 ? 0.006 : 0.012, 0.002],
      ] as [[number, number, number], [number, number, number]],
  ),
);
const BELLS = sculpt((m) => {
  for (const s of [-1, 1])
    m.lathe(
      [
        [0, 0.085],
        [0.035, 0.075],
        [0.065, 0.045],
        [0.075, 0],
      ].map(([y, r]) => [y!, r!] as const),
      16,
      [s * 0.17, Y + 0.21, Z],
      "y",
    );
});
/** From the origin upwards, to turn about it. */
const POINTER = boxes([
  [0, 0.45, 0],
  [0.5, 0.55, 0.5],
]);
const STRIKER = sculpt((m) => {
  m.pipe(
    [
      [0, 0, 0],
      [0, 0.34, 0],
    ],
    0.012,
    8,
  );
  m.pipe(
    [
      [-0.05, 0.34, 0],
      [0.05, 0.34, 0],
    ],
    0.035,
    10,
  );
});
/** A dust sheet thrown over it, with folds. */
const CLOTH = sculpt((m) => {
  const rows = [
    [Y + 0.34, 0.2, 0.0],
    [Y + 0.31, 0.29, 0.06],
    [Y + 0.2, 0.32, 0.12],
    [Y, 0.33, 0.13],
    [Y - 0.14, 0.34, 0.12],
  ].map(([y, half, out], r) =>
    Array.from({ length: 17 }, (_, i): [number, number, number] => {
      const t = i / 8 - 1;
      const fold = Math.sin(i * 1.9) * 0.018 * r;
      const hem = r === 4 ? Math.sin(i * 1.3) * 0.05 : 0;
      return [t * half!, y! + hem - 0.03 * t * t, Z + out! * (1 - 0.4 * t ** 4) + fold];
    }),
  );
  m.grid(
    rows.map((row) => row.toReversed()),
    false,
  );
}, 70);

/** A worker: origin of the torso in its hip, of a limb in its joint. */
const TORSO = boxes(
  [[0, 0.1, 0], [0.072, 0.09, 0.05], 0.025],
  [[0, 0.265, 0], [0.066, 0.055, 0.052], 0.02],
  [
    [0, 0.2, 0],
    [0.02, 0.02, 0.02],
  ],
  [
    [0, 0.34, 0],
    [0.004, 0.025, 0.004],
  ],
  [[0, 0.37, 0], [0.012, 0.012, 0.012], 0.004],
);
const LEG = boxes(
  [
    [0, -0.07, 0],
    [0.017, 0.075, 0.017],
  ],
  [[0, -0.145, 0.015], [0.027, 0.015, 0.042], 0.006],
);
const ARM = boxes([
  [0, -0.065, 0],
  [0.015, 0.075, 0.015],
]);
const HAMMER = boxes(
  // Forearm, handle and head.
  [
    [0, 0, 0.05],
    [0.015, 0.015, 0.06],
  ],
  [
    [0, -0.02, 0.11],
    [0.008, 0.05, 0.008],
  ],
  [[0, -0.07, 0.12], [0.022, 0.024, 0.042], 0.006],
);
const BENCH = boxes(
  [[0, 0.135, 0], [0.085, 0.014, 0.07], 0.005],
  [
    [0, 0.06, 0],
    [0.025, 0.062, 0.025],
  ],
);

/** As many stand in front of one cabinet. */
const CREW = 4;

class Worker {
  private readonly group: Group;
  private readonly torso: Piece;
  private readonly legs: readonly [Piece, Piece];
  private readonly arm: Piece;
  private readonly hammer: Piece;
  private readonly eyes: Record<JobState, Piece>;
  private readonly slice: readonly Piece[];
  private readonly burnt: readonly Piece[];
  private readonly bench: Piece;
  private state: JobState | undefined;
  private t = 0;
  private x = 0;

  constructor(
    private readonly world: World,
    private readonly stand: Stand,
  ) {
    this.group = new Group(world.stage, stand.room);
    const { group } = this;
    this.torso = group.add([TORSO, LOOKS.cream]);
    this.legs = [group.add([LEG, LOOKS.graphite, QUIET]), group.add([LEG, LOOKS.graphite, QUIET])];
    this.arm = group.add([ARM, LOOKS.steel, QUIET]);
    this.hammer = group.add([HAMMER, LOOKS.steel, QUIET]);
    this.eyes = {
      running: group.add([BALL, LOOKS.waiting, QUIET]),
      done: group.add([BALL, LOOKS.idle, QUIET]),
      failed: group.add([BALL, LOOKS.bad, QUIET]),
    };
    this.slice = [group.add([CRUMB, LOOKS.toast, QUIET]), group.add([CRUST, LOOKS.crust, QUIET])];
    this.burnt = [group.add([CRUMB, LOOKS.burnt, QUIET]), group.add([CRUST, LOOKS.black, QUIET])];
    this.bench = group.add([BENCH, LOOKS.oak, QUIET]);
  }

  show(state: JobState, x: number): void {
    if (state === this.state && x === this.x) return;
    this.state = state;
    this.x = x;
    const { pose } = this.stand;
    const z = 0.66;
    const hip = state === "running" ? 0.16 : 0.035;
    if (state === "failed") {
      // On its back, across the way, for all to see.
      const [at, quarter] = [z + 0.34, Math.PI / 2];
      this.torso.set(pose, x, 0.055, at, 1, 1, 1, quarter, -quarter);
      this.legs.forEach((leg, i) =>
        leg.set(pose, x, 0.02, at + (i - 0.5) * 0.09, 1, 1, 1, quarter, -quarter),
      );
      this.arm.set(pose, x - 0.15, 0.015, at + 0.085, 1, 1, 1, 0.5, -quarter);
      this.hammer.set(pose, x + 0.02, 0.09, at + 0.2, 1, 1, 1, 1.9);
      this.eyes.failed.set(pose, x - 0.265, 0.115, at, 0.03);
    } else {
      const forward = state === "running" ? 0 : -Math.PI / 2;
      this.torso.set(pose, x, hip, z);
      this.legs.forEach((leg, i) =>
        leg.set(pose, x + (i - 0.5) * 0.08, hip, z, 1, 1, 1, 0, forward),
      );
      this.arm.set(pose, x - 0.088, hip + 0.16, z, 1, 1, 1, 0, 0, -0.12);
      this.hammer.set(pose, x + 0.09, hip + 0.14, z, 1, 1, 1, -0.25);
      this.eyes[state].set(pose, x, hip + 0.272, z + 0.052, 0.028);
    }
    for (const key of ["running", "done", "failed"] as const)
      if (key !== state) this.eyes[key].hide();
    const front = z + (state === "running" ? 0.16 : 0.25);
    this.bench.set(pose, x, 0, front);
    for (const piece of this.slice)
      if (state === "failed") piece.hide();
      else piece.set(pose, x, 0.155, front + 0.05, 0.42, 0.42, 0.42, 0, -Math.PI / 2);
    for (const piece of this.burnt)
      if (state !== "failed") piece.hide();
      else piece.set(pose, x, 0.155, front + 0.05, 0.42, 0.42, 0.42, 0, -Math.PI / 2);
  }

  /** Hammers toast. */
  update(dt: number): void {
    if (this.state !== "running" || !this.world.near(this.stand.pose)) return;
    this.t += dt;
    const lift = -1.1 * Math.abs(Math.sin(this.t * 5 + this.x * 9));
    this.hammer.set(this.stand.pose, this.x + 0.09, 0.3, 0.66, 1, 1, 1, -0.25, lift);
  }

  remove(): void {
    this.group.remove();
  }
}

class Clock {
  private readonly group: Group;
  private readonly hands: readonly [hour: Piece, minute: Piece];
  private readonly striker: Piece;
  private readonly cloth: Piece;
  private readonly plate: Piece;
  private readonly snore: Label;
  private readonly crew = new Map<string, Worker>();
  private busy: Worker[] = [];
  /** Every Job seen, so that the arm swings once for each. */
  private readonly seen = new Set<string>();
  private minute = -1;
  private swing = 0;
  private suspended = false;

  constructor(
    private readonly world: World,
    readonly stand: Stand,
  ) {
    const { stage, things, view } = world;
    const { pose, room, ref } = stand;
    this.group = new Group(stage, room);
    const { group } = this;
    group.put([CASE, LOOKS.mint], pose, 0, 0, 0);
    group.put([FACE, LOOKS.cream, QUIET], pose, 0, 0, 0);
    group.put([RIM, LOOKS.chrome, QUIET], pose, 0, 0, 0);
    group.put([TICKS, LOOKS.black, QUIET], pose, 0, 0, 0);
    group.put([BELLS, LOOKS.brass, QUIET], pose, 0, 0, 0);
    this.hands = [group.add([POINTER, LOOKS.black, QUIET]), group.add([POINTER, LOOKS.red, QUIET])];
    group.put([BALL, LOOKS.brass, QUIET], pose, 0, Y, Z + 0.09, 0.022);
    this.striker = group.add([STRIKER, LOOKS.steel, QUIET]);
    this.cloth = group.add([CLOTH, LOOKS.paper]);
    this.plate = group.add([CUBE, LOOKS.graphite, QUIET]);
    this.snore = new Label(stage, room, LOOKS.white, pose, [0, Y - 0.04, Z + 0.175], 0.11, {
      middle: true,
    });
    things.set(`clock ${ref}`, {
      pose,
      min: [-0.36, HEIGHT, 0],
      max: [0.45, Y + 0.36, Z + 0.15],
      describe: () => {
        const m = view.get(ref);
        if (!m) return null;
        const { schedule, suspend } = m["spec"];
        return {
          ref,
          title: stand.name,
          kind: "CronJob",
          namespace: stand.namespace,
          state: `${schedule}${suspend ? ", suspended" : ""}`,
          skill: "cronjobs",
          bad: false,
        };
      },
    });
  }

  private time(): void {
    const minute = minuteOfDay(this.world.view.now);
    if (minute === this.minute) return;
    this.minute = minute;
    const { pose } = this.stand;
    this.hands[0].set(pose, 0, Y, Z + 0.08, 0.026, 0.12, 0.004, 0, 0, -hourAngle(minute));
    this.hands[1].set(pose, 0, Y, Z + 0.086, 0.016, 0.19, 0.004, 0, 0, -minuteAngle(minute));
  }

  private strike(angle: number): void {
    this.striker.set(this.stand.pose, 0.35, Y - 0.12, Z + 0.02, 1, 1, 1, 0, 0, angle);
  }

  show(first: boolean): void {
    const { view } = this.world;
    const { pose, ref, name, namespace } = this.stand;
    const m = view.get(ref);
    this.time();
    this.suspended = m?.["spec"].suspend === true;
    if (this.suspended) {
      this.cloth.set(pose, 0, 0, 0);
      this.plate.set(pose, 0, Y + 0.015, Z + 0.16, 0.28, 0.16, 0.012);
    } else {
      this.cloth.hide();
      this.plate.hide();
    }
    this.snore.write(this.suspended ? "zzz" : "");
    const jobs = jobsOf(view.list("job", namespace), name);
    for (const job of jobs) {
      if (this.seen.has(job.metadata.name)) continue;
      this.seen.add(job.metadata.name);
      if (!first) this.swing = 2;
    }
    if (this.swing <= 0) this.strike(-0.35);
    const shown = jobs.slice(0, CREW);
    for (const [job, worker] of this.crew)
      if (!shown.some((j) => j.metadata.name === job)) {
        worker.remove();
        this.crew.delete(job);
        this.world.things.delete(`worker ${ref} ${job}`);
      }
    shown.forEach((job, i) => {
      const own = job.metadata.name;
      const x = (i - (shown.length - 1) / 2) * 0.29;
      let worker = this.crew.get(own);
      if (!worker) this.crew.set(own, (worker = new Worker(this.world, this.stand)));
      const state = jobState(job);
      worker.show(state, x);
      this.world.things.set(`worker ${ref} ${own}`, {
        pose,
        min: [x - 0.14, 0, 0.5],
        max: [x + 0.14, 0.55, 1.1],
        describe: () => ({
          ref: `${namespace}/job/${own}`,
          title: own,
          kind: "Job",
          namespace,
          state: state === "done" ? "succeeded" : state,
          skill: "jobs",
          bad: state === "failed",
        }),
      });
    });
    this.busy = [...this.crew.values()];
  }

  update(dt: number): void {
    if (!this.world.near(this.stand.pose)) return;
    this.time();
    for (let i = 0; i < this.busy.length; i++) this.busy[i]!.update(dt);
    if (this.swing <= 0) return;
    this.swing -= dt;
    this.strike(this.swing > 0 ? -0.1 + 0.55 * Math.sin(this.swing * 22) : -0.35);
  }

  remove(): void {
    this.group.remove();
    this.snore.remove();
    for (const [job, worker] of this.crew) {
      worker.remove();
      this.world.things.delete(`worker ${this.stand.ref} ${job}`);
    }
    this.world.things.delete(`clock ${this.stand.ref}`);
  }
}

export function createClocks(world: World): Section {
  const clocks = new Map<Ref, Clock>();
  const list: Clock[] = [];
  return {
    change() {
      for (const [ref, clock] of clocks)
        if (world.seating.stands.get(ref) !== clock.stand) {
          clock.remove();
          clocks.delete(ref);
        }
      for (const [ref, stand] of world.seating.stands) {
        if (stand.kind !== "CronJob") continue;
        let clock = clocks.get(ref);
        const first = !clock;
        if (!clock) clocks.set(ref, (clock = new Clock(world, stand)));
        clock.show(first);
      }
      list.length = 0;
      list.push(...clocks.values());
    },
    update(dt) {
      for (let i = 0; i < list.length; i++) list[i]!.update(dt);
    },
  };
}

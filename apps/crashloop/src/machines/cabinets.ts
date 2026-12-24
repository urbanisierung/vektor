/** The cabinet of a workload: seats for its pods, its name, and how many of them are ready. */
import type { Manifest, Ref } from "@vektor/cluster";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import { LOWER, SEAT, seatAt, type Stand, UPPER } from "./seating";
import { boxes, CUBE, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Section, World } from "./world";

export const HEIGHT = 2.06;
const HALF = 0.37;
const FASCIA = { y: 1.9, z: HALF + 0.012 } as const;
const QUIET = { castsShadow: false } as const;

/** Side of the cabinet, outside at x = 0, inside towards +X. */
const CHEEK = boxes(
  [[0.03, HEIGHT / 2 + 0.02, 0], [0.03, HEIGHT / 2 - 0.02, HALF], 0.008],
  // Feet.
  [
    [0.03, 0.02, HALF - 0.08],
    [0.026, 0.02, 0.03],
  ],
  [
    [0.03, 0.02, -HALF + 0.08],
    [0.026, 0.02, 0.03],
  ],
);
/** Rounded edges of brass on the front of the sides. */
const EDGE = sculpt((m) =>
  m.pipe(
    [
      [0.03, 0.05, HALF + 0.004],
      [0.03, HEIGHT - 0.02, HALF + 0.004],
    ],
    0.012,
    8,
  ),
);
/** One column of seats: floors, back, rail for the sockets. */
const COLUMN = boxes(
  ...[LOWER, UPPER].flatMap(
    (y) =>
      [
        [
          [0, y - 0.02, 0],
          [SEAT / 2, 0.02, HALF - 0.01],
        ],
        // Rail with the sockets, a little in front.
        [[0, y - 0.075, HALF - 0.03], [SEAT / 2, 0.034, 0.03], 0.006],
      ] as [[number, number, number], [number, number, number], number?][],
  ),
  [
    [0, 1.76, 0],
    [SEAT / 2, 0.02, HALF - 0.01],
  ],
  [
    [0, HEIGHT / 2, -HALF + 0.012],
    [SEAT / 2, HEIGHT / 2 - 0.05, 0.01],
  ],
  // Runners that the units slide on.
  ...[LOWER, UPPER].flatMap((y) =>
    [-1, 1].map(
      (s) =>
        [
          [s * 0.31, y + 0.02, -0.02],
          [0.012, 0.02, HALF - 0.06],
        ] as [[number, number, number], [number, number, number]],
    ),
  ),
);
/** Louvres of the plinth. */
const PLINTH = boxes(
  ...Array.from(
    { length: 4 },
    (_, i) =>
      [[0, 0.055 + i * 0.036, HALF - 0.02 - i * 0.004], [SEAT / 2 - 0.02, 0.012, 0.012], 0.003] as [
        [number, number, number],
        [number, number, number],
        number,
      ],
  ),
);
/** Socket under a seat. */
const SOCKET = sculpt((m) =>
  m.lathe(
    [
      [0, 0.022],
      [0.012, 0.016],
      [0.012, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  ),
);

const BULB = sculpt((m) => {
  const steps = 5;
  m.lathe(
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * Math.PI;
      return [-0.022 * Math.cos(a), 0.022 * Math.sin(a)] as const;
    }),
    12,
    [0, 0, 0],
    "y",
  );
}, 60);

/** Where the cable of a Service ends: at the rail under the seat of a pod. */
export function socketOf(stand: Stand, seat: number): [number, number, number] {
  const at = [0, 0, 0];
  seatAt(stand.columns, seat, at);
  return stand.pose.point(at[0]!, at[1]! - 0.075, HALF + 0.012) as [number, number, number];
}

/** "2/3", as `kubectl get` says it. Ready first. */
export function readiness(m: Manifest): readonly [ready: number, wanted: number] | null {
  const { spec = {}, status = {} } = m;
  if (m.kind === "DaemonSet") return [status.numberReady ?? 0, status.desiredNumberScheduled ?? 0];
  if (m.kind === "Deployment" || m.kind === "StatefulSet" || m.kind === "ReplicaSet")
    return [status.readyReplicas ?? 0, spec.replicas ?? 1];
  return null;
}

class Cabinet {
  private readonly group: Group;
  private readonly labels: Label[] = [];
  private readonly count: Label;
  private readonly note: Label;
  private readonly lamps: readonly Piece[];
  private lamp = -1;
  constructor(
    { stage }: World,
    readonly stand: Stand,
  ) {
    const { pose, room, columns, width } = stand;
    this.group = new Group(stage, room);
    const { group } = this;
    const half = width / 2;
    group.put([CHEEK, LOOKS.graphite], pose, -half, 0, 0);
    group.put([CHEEK, LOOKS.graphite], pose, half - 0.06, 0, 0);
    group.put([EDGE, LOOKS.brass, QUIET], pose, -half, 0, 0);
    group.put([EDGE, LOOKS.brass, QUIET], pose, half - 0.06, 0, 0);
    for (let c = 0; c < columns; c++) {
      const x = (c - (columns - 1) / 2) * SEAT;
      group.put([COLUMN, LOOKS.graphiteLight], pose, x, 0, 0);
      group.put([PLINTH, LOOKS.graphite, QUIET], pose, x, 0, 0);
      for (const y of [LOWER, UPPER])
        group.put(
          [SOCKET, LOOKS.brass, QUIET],
          pose,
          x,
          y - 0.075,
          HALF - 0.002,
          1,
          1,
          1,
          0,
          Math.PI / 2,
        );
    }
    // Name board.
    group.put([CUBE, LOOKS.mint], pose, 0, FASCIA.y, 0.02, width - 0.12, 0.24, HALF * 2 - 0.02);
    group.put([CUBE, LOOKS.graphite], pose, 0, HEIGHT - 0.01, 0, width, 0.035, HALF * 2 + 0.03);
    const inner = width - 0.2;
    const z = HALF + 0.022;
    const label = (x: number, y: number, size: number, room_: number): Label => {
      const made = new Label(stage, room, LOOKS.white, pose, [x, y, z], size, { width: room_ });
      this.labels.push(made);
      return made;
    };
    label(-inner / 2, 1.915, Math.min(0.075, inner / 9), inner).write(stand.name);
    this.count = label(-inner / 2 + 0.055, 1.825, 0.045, 0.3);
    this.note = label(-inner / 2 + 0.36, 1.825, 0.03, inner - 0.36);
    this.lamps = [LOOKS.good, LOOKS.waiting, LOOKS.bad, LOOKS.idle].map((look) =>
      group.add([BULB, look, QUIET]),
    );
    if (stand.kind === "StatefulSet")
      stand.seats.forEach((_, seat) => {
        const at = [0, 0, 0];
        seatAt(columns, seat, at);
        const number = new Label(
          stage,
          room,
          LOOKS.brass,
          pose,
          [at[0]! + 0.2, at[1]! - 0.09, HALF + 0.001],
          0.035,
        );
        number.write(String(seat));
        this.labels.push(number);
      });
  }

  show(m: Manifest | undefined): void {
    const [text, note, lamp] = summary(this.stand, m);
    this.count.write(text);
    this.note.write(note);
    if (lamp === this.lamp) return;
    this.lamp = lamp;
    const x = -(this.stand.width - 0.2) / 2 + 0.018;
    this.lamps.forEach((piece, i) =>
      i === lamp ? piece.set(this.stand.pose, x, 1.848, HALF + 0.03) : piece.hide(),
    );
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
  }
}

/** Count, small print, and which lamp is on: 0 good, 1 waiting, 2 bad, 3 at rest. */
export function summary(
  stand: Pick<Stand, "kind" | "leaving">,
  m: Manifest | undefined,
): readonly [string, string, 0 | 1 | 2 | 3] {
  if (!m) return ["", stand.leaving ? "moving out" : "", 1];
  const ready = readiness(m);
  if (ready) {
    const [have, want] = ready;
    const revision = m.metadata.annotations?.["deployment.kubernetes.io/revision"];
    const note = m["spec"].paused ? "paused" : revision ? `rev ${revision}` : m.kind;
    return [`${have}/${want}`, note, want === 0 ? 3 : have >= want ? 0 : have === 0 ? 2 : 1];
  }
  const { spec = {}, status = {} } = m;
  if (m.kind === "CronJob")
    return [spec.suspend ? "off" : "on", spec.schedule, spec.suspend ? 3 : 0];
  if (m.kind === "Job") {
    const failed = status.conditions?.some((c: { type: string }) => c.type === "Failed");
    const want = spec.completions ?? 1;
    const have = status.succeeded ?? 0;
    return [`${have}/${want}`, failed ? "failed" : "job", failed ? 2 : have >= want ? 3 : 1];
  }
  return ["", m.kind, 3];
}

const SKILL: Readonly<Record<string, string>> = {
  Deployment: "rollout",
  StatefulSet: "statefulset",
  DaemonSet: "nodes",
  CronJob: "cronjobs",
  Job: "jobs",
  ReplicaSet: "rollout",
};

export function createCabinets(world: World): Section {
  const { seating, view, things } = world;
  const cabinets = new Map<Ref, Cabinet>();
  const drop = (ref: Ref): void => {
    cabinets.get(ref)?.remove();
    cabinets.delete(ref);
    things.delete(`cabinet ${ref}`);
  };
  return {
    change() {
      for (const ref of seating.gone) drop(ref);
      for (const ref of seating.touched) {
        const stand = seating.stands.get(ref);
        if (!stand || stand.kind === "Service") continue;
        let cabinet = cabinets.get(ref);
        if (cabinet && cabinet.stand !== stand) {
          drop(ref); // it has moved
          cabinet = undefined;
        }
        if (!cabinet) {
          cabinets.set(ref, (cabinet = new Cabinet(world, stand)));
          things.set(`cabinet ${ref}`, {
            pose: stand.pose,
            min: [-stand.width / 2, 0, -HALF],
            max: [stand.width / 2, HEIGHT, HALF - 0.1],
            describe() {
              const m = view.get(ref);
              if (!m) return null;
              const [count, note, lamp] = summary(stand, m);
              return {
                ref,
                title: stand.name,
                kind: m.kind,
                namespace: stand.namespace,
                state: readiness(m) ? `${count} ready` : `${count} ${note}`,
                skill: SKILL[m.kind] ?? "describe",
                bad: lamp === 2,
              };
            },
          });
        }
        cabinet.show(view.get(ref));
      }
    },
  };
}

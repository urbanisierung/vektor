/** A Service: a switchboard beside the cabinet, with a cable to every pod that stands behind it. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { Material } from "@vektor/engine";
import { Cable } from "./cable";
import { HEIGHT, socketOf } from "./cabinets";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import { PANEL, type Stand } from "./seating";
import { boxes, sculpt } from "./shapes";
import { Group, type Piece } from "./stage";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;
const FRONT = 0.3;
const HALF = PANEL / 2 - 0.02;
const COLUMNS = 4;
const ROWS = 4;

const CASE = boxes(
  [[0, 1.42, 0], [HALF, 0.6, FRONT - 0.02], 0.02],
  [[0, 0.44, 0.03], [HALF - 0.05, 0.4, FRONT - 0.12], 0.02],
  [[0, 0.03, 0], [HALF, 0.03, FRONT - 0.03], 0.01],
);
const FACE = boxes([[0, 1.3, FRONT - 0.018], [HALF - 0.035, 0.4, 0.006], 0.004]);
/** All sockets of the board. */
const JACKS = sculpt((m) => {
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const [x, y] = jackAt(i);
    m.pipe(
      [
        [x, y, FRONT - 0.014],
        [x, y, FRONT],
      ],
      0.019,
      10,
    );
  }
});
const LAMP = sculpt((m) =>
  m.lathe(
    [
      [0.03, 0],
      [0.024, 0.02],
      [0.008, 0.03],
      [0, 0.03],
    ]
      .map(([a, r]) => [a!, r!] as const)
      .toReversed(),
    14,
    [0, 0, 0],
    "y",
  ),
);
function jackAt(i: number): [number, number] {
  return [((i % COLUMNS) - (COLUMNS - 1) / 2) * 0.095, 1.56 - Math.floor(i / COLUMNS) * 0.13];
}

/** Colours of cables; neighbours differ. */
const CABLES: readonly Material[] = [LOOKS.yellow, LOOKS.blue, LOOKS.red, LOOKS.green, LOOKS.cream];
const colorOf = (name: string): Material => {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum = (sum * 31 + name.charCodeAt(i)) >>> 0;
  return CABLES[sum % CABLES.length]!;
};

/** The ready pods behind a Service, in a fixed order. */
export function endpointsOf(endpoints: Manifest | undefined): Ref[] {
  const subsets = (endpoints?.["subsets"] ?? []) as {
    addresses?: { targetRef?: { kind: string; namespace: string; name: string } }[];
  }[];
  return subsets
    .flatMap((s) => s.addresses ?? [])
    .flatMap((a) => (a.targetRef ? [`${a.targetRef.namespace}/pod/${a.targetRef.name}`] : []))
    .toSorted();
}

class Switchboard {
  private readonly group: Group;
  private readonly labels: Label[];
  private readonly lamps: readonly Piece[];
  /** By socket of the board. */
  private readonly cables: ({ pod: Ref; cable: Cable } | null)[] = [];
  private loose: Cable[] = [];
  private readonly moving = new Set<Cable>();
  private lamp = -1;

  constructor(
    private readonly world: World,
    readonly stand: Stand,
  ) {
    const { stage } = world;
    const { pose, room, name } = stand;
    this.group = new Group(stage, room);
    this.group.put([CASE, LOOKS.cream], pose, 0, 0, 0);
    this.group.put([FACE, LOOKS.graphite, QUIET], pose, 0, 0, 0);
    this.group.put([JACKS, LOOKS.brass, QUIET], pose, 0, 0, 0);
    this.labels = [
      new Label(stage, room, LOOKS.ink, pose, [0, 1.9, FRONT + 0.001], 0.034, {
        width: 0.4,
        middle: true,
      }),
      new Label(stage, room, LOOKS.ink, pose, [0, 1.84, FRONT + 0.001], 0.024, {
        width: 0.4,
        middle: true,
      }),
      new Label(stage, room, LOOKS.white, pose, [0, 0.95, FRONT + 0.001], 0.03, {
        width: 0.36,
        middle: true,
      }),
    ];
    this.labels[0]!.write(name);
    this.lamps = [LOOKS.good, LOOKS.bad, LOOKS.off].map((look) =>
      this.group.add([LAMP, look, QUIET]),
    );
  }

  /** Cable that leads to a pod, if there is one. */
  to(pod: Ref): Cable | undefined {
    return this.cables.find((c) => c?.pod === pod)?.cable;
  }

  show(service: Manifest, endpoints: readonly Ref[]): void {
    const { stand, world } = this;
    const { pose, room } = stand;
    const { spec } = service;
    const ports: { port: number }[] = spec.ports ?? [];
    this.labels[1]!.write(
      `${spec.type === "ClusterIP" ? (spec.clusterIP === "None" ? "headless" : "service") : spec.type} ${ports.map((p) => p.port).join(" ")}`,
    );
    const lonely = endpoints.length === 0 && spec.type !== "ExternalName";
    this.labels[2]!.write(lonely ? "nobody here" : "");
    const lamp = lonely ? 1 : 0;
    if (lamp !== this.lamp) {
      this.lamp = lamp;
      this.lamps.forEach((piece, i) =>
        i === lamp ? piece.set(pose, 0, HEIGHT - 0.04, 0) : piece.hide(),
      );
    }
    const front = pose.point(0, 0, 1).map((v, k) => v - [pose.x, pose.y, pose.z][k]!) as [
      number,
      number,
      number,
    ];
    const jack = (i: number) => pose.point(...jackAt(i), FRONT);
    const wanted = new Map<Ref, readonly [number, number, number]>();
    for (const pod of endpoints) {
      const seat = world.seating.seats.get(pod);
      if (seat && wanted.size < COLUMNS * ROWS) wanted.set(pod, socketOf(seat.stand, seat.seat));
    }
    // Those that lost their pod let go; they are the first to be plugged in again.
    for (let i = 0; i < this.cables.length; i++) {
      const known = this.cables[i];
      if (!known || wanted.has(known.pod)) continue;
      known.cable.move(null);
      this.moving.add(known.cable);
      this.loose.push(known.cable);
      this.cables[i] = null;
    }
    for (const [pod, socket] of wanted) {
      const known = this.cables.find((c) => c?.pod === pod);
      if (known) {
        if (Math.hypot(...[0, 1, 2].map((k) => known.cable.goal[k]! - socket[k]!)) < 1e-3) continue;
        known.cable.move(socket);
        this.moving.add(known.cable);
        continue;
      }
      let at = this.cables.indexOf(null);
      const old = this.loose.pop();
      if (at < 0) at = this.cables.length;
      const cable =
        old ?? new Cable(world.stage, room, colorOf(stand.name), jack(at), socket, front);
      if (old) old.move(socket);
      this.moving.add(cable);
      this.cables[at] = { pod, cable };
    }
    // One or two that hang are enough to see that somebody is missing.
    const spare = lonely ? 2 : 0;
    while (this.loose.length > spare) {
      const cable = this.loose.pop()!;
      this.moving.delete(cable);
      cable.remove();
    }
    while (this.loose.length < spare) {
      const cable = new Cable(
        world.stage,
        room,
        colorOf(stand.name),
        jack(this.loose.length + 1),
        null,
        front,
      );
      this.loose.push(cable);
    }
  }

  update(dt: number): void {
    for (const cable of this.moving) if (!cable.update(dt)) this.moving.delete(cable);
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    for (const c of this.cables) c?.cable.remove();
    for (const c of this.loose) c.remove();
  }
}

export interface Switchboards extends Section {
  /** The cable from a Service to a pod, for what runs through it. */
  cable(service: Ref, pod: Ref): Cable | undefined;
}

export function createSwitchboards(world: World): Switchboards {
  const { seating, view, things } = world;
  const boards = new Map<Ref, Switchboard>();
  const drop = (ref: Ref): void => {
    boards.get(ref)?.remove();
    boards.delete(ref);
    things.delete(`board ${ref}`);
  };
  const endpoints = (ref: Ref): Ref[] =>
    endpointsOf(view.get(ref.replace("/service/", "/endpoints/")));
  return {
    cable: (service, pod) => boards.get(service)?.to(pod),
    change() {
      for (const ref of seating.gone) drop(ref);
      for (const stand of seating.stands.values()) {
        if (stand.kind !== "Service") continue;
        const { ref } = stand;
        const service = view.get(ref);
        if (!service) continue;
        let board = boards.get(ref);
        if (!board) {
          boards.set(ref, (board = new Switchboard(world, stand)));
          things.set(`board ${ref}`, {
            pose: stand.pose,
            min: [-HALF, 0, -FRONT],
            max: [HALF, HEIGHT, FRONT],
            describe() {
              const m = view.get(ref);
              if (!m) return null;
              const count = endpoints(ref).length;
              const external = m["spec"].type === "ExternalName";
              return {
                ref,
                title: stand.name,
                kind: "Service",
                namespace: stand.namespace,
                state: external
                  ? `leads to ${m["spec"].externalName}`
                  : count === 0
                    ? "no endpoints"
                    : `${count} endpoint${count > 1 ? "s" : ""}`,
                skill: count === 0 ? "endpoints" : "service-selector",
                bad: count === 0 && !external,
              };
            },
          });
        }
        board.show(service, endpoints(ref));
      }
    },
    update(dt) {
      for (const board of boards.values()) board.update(dt);
    },
  };
}

/** NetworkPolicies: a turnstile in front of the cabinets that a policy guards. It knocks at the refused. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { V3 } from "@vektor/shell";
import { refOf } from "../cluster/view";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import { homeOf, inRow, roomOfHome } from "./places";
import { BALL, boxes, CUBE, ROD, sculpt } from "./shapes";
import { Group, type Piece, type Pose } from "./stage";
import type { Leg, Traffic } from "./traffic";
import type { Section, World } from "./world";

interface Selector {
  matchLabels?: Record<string, string>;
  matchExpressions?: { key: string; operator: string; values?: string[] }[];
}

/** As the API server does it: an empty selector selects all. */
export function selects(
  { matchLabels = {}, matchExpressions = [] }: Selector,
  labels: Record<string, string> = {},
): boolean {
  return (
    Object.entries(matchLabels).every(([k, v]) => labels[k] === v) &&
    matchExpressions.every(({ key, operator, values = [] }) => {
      const has = key in labels;
      if (operator === "Exists") return has;
      if (operator === "DoesNotExist") return !has;
      const among = has && values.includes(labels[key]!);
      return operator === "In" ? among : !among;
    })
  );
}

export interface Gate {
  ref: Ref;
  name: string;
  namespace: string;
  ingress: boolean;
  egress: boolean;
  /** One of its directions has no rule at all. */
  denies: boolean;
  /** Which directions those are. */
  closed: readonly string[];
  /** Selects every pod of its namespace. */
  everything: boolean;
  pods: Ref[];
}

export function gatesOf(policies: readonly Manifest[], pods: readonly Manifest[]): Gate[] {
  return policies.map((policy) => {
    const { name, namespace = "default" } = policy.metadata;
    const { spec = {} } = policy;
    const types: string[] = spec.policyTypes ?? ["Ingress", ...(spec.egress ? ["Egress"] : [])];
    const closed = types.filter((t) => !spec[t.toLowerCase()]?.length).map((t) => t.toLowerCase());
    const selector: Selector = spec.podSelector ?? {};
    return {
      ref: refOf(policy),
      name,
      namespace,
      ingress: types.includes("Ingress"),
      egress: types.includes("Egress"),
      denies: closed.length > 0,
      closed,
      everything:
        Object.keys(selector.matchLabels ?? {}).length === 0 && !selector.matchExpressions?.length,
      pods: pods
        .filter((p) => p.metadata.namespace === namespace && selects(selector, p.metadata.labels))
        .map(refOf),
    };
  });
}

const count = (n: number): string => `${n} pod${n === 1 ? "" : "s"}`;
export function stateOfGate({ denies, closed, ingress, egress, pods }: Gate): string {
  if (denies) return `denies all ${closed.join(" and ")}, ${count(pods.length)}`;
  const open = [ingress && "ingress", egress && "egress"].filter(Boolean).join(" and ");
  return `${open} rules, ${count(pods.length)}`;
}

/** A connection that was refused on its way through a Service to pods behind this gate. */
export function refusedAt(
  gate: Pick<Gate, "pods">,
  leg: Leg,
  get: (ref: Ref) => Manifest | undefined,
): boolean {
  if (leg.ok || leg.to !== null || !leg.via?.includes("/service/")) return false;
  const selector: Record<string, string> | undefined = get(leg.via)?.["spec"].selector;
  if (!selector) return false;
  const namespace = leg.via.split("/")[0];
  return gate.pods.some((ref) => {
    const pod = get(ref);
    return (
      pod !== undefined &&
      pod.metadata.namespace === namespace &&
      selects({ matchLabels: selector }, pod.metadata.labels)
    );
  });
}

const QUIET = { castsShadow: false } as const;
const HALF = 0.45;
const HUB = 0.82;
const ARM = 0.6;
const post = (x: number) =>
  sculpt((m) => {
    m.pipe(
      [
        [x, 0, 0],
        [x, 0.97, 0],
      ],
      0.034,
      12,
    );
    m.pipe(
      [
        [x, 0, 0],
        [x, 0.03, 0],
      ],
      0.085,
      14,
    );
  });
const POSTS = [post(-HALF), post(HALF)] as const;
const CAPS = sculpt((m) => {
  for (const x of [-HALF, HALF])
    m.pipe(
      [
        [x, 0.955, 0],
        [x, 0.99, 0],
      ],
      0.042,
      12,
    );
});
/** The motor on the left post, and the stalk of the sign. */
const BOX = boxes(
  [[-HALF + 0.035, HUB, 0], [0.065, 0.07, 0.06], 0.012],
  [
    [-HALF, 1.04, 0],
    [0.012, 0.05, 0.012],
  ],
);
const SIGN = boxes([[-HALF, 1.2, 0], [0.24, 0.115, 0.016], 0.008]);
const FRAME = boxes(
  ...[1.09, 1.31].map(
    (y) =>
      [
        [-HALF, y, 0.014],
        [0.235, 0.006, 0.006],
      ] as [V3, V3],
  ),
  ...[-0.232, 0.232].map(
    (x) =>
      [
        [-HALF + x, 1.2, 0.014],
        [0.006, 0.11, 0.006],
      ] as [V3, V3],
  ),
);
/** A line on the floor that one should not cross. */
const LINE = boxes([
  [0, 0.004, 0],
  [HALF, 0.004, 0.035],
]);

/** The three arms: a tripod that turns about an axis which leans inwards and down. */
const S = Math.SQRT1_2;
function armEnd(turn: number, out: number[]): void {
  const c = Math.cos(turn) * S;
  // Along the axis, and round it: one arm is level and bars the way.
  out[0] = (S * S + c * S) * ARM;
  out[1] = (-S * S + c * S) * ARM;
  out[2] = Math.sin(turn) * S * ARM;
}

/** Seconds of one knock, and of the red flashing. */
const KNOCK = 0.7;
const FLASH = 1.6;

class Turnstile {
  private readonly group: Group;
  private readonly arms: readonly Piece[];
  private readonly lamp: Piece;
  private readonly alarm: Piece;
  private readonly labels: Label[];
  private readonly end = [0, 0, 0];
  private left = 0;

  constructor(
    private readonly world: World,
    readonly pose: Pose,
    room: number,
    readonly gate: Gate,
  ) {
    const { stage } = world;
    const group = (this.group = new Group(stage, room));
    group.put([POSTS[0], LOOKS.steel], pose, 0, 0, 0);
    group.put([POSTS[1], LOOKS.steel], pose, 0, 0, 0);
    group.put([CAPS, LOOKS.brass, QUIET], pose, 0, 0, 0);
    group.put([BOX, LOOKS.graphite, QUIET], pose, 0, 0, 0);
    group.put([SIGN, gate.denies ? LOOKS.graphite : LOOKS.cream], pose, 0, 0, 0);
    group.put([FRAME, LOOKS.brass, QUIET], pose, 0, 0, 0);
    group.put([LINE, gate.denies ? LOOKS.red : LOOKS.yellow, QUIET], pose, 0, 0, 0);
    this.arms = [0, 1, 2].map(() => group.add([ROD, LOOKS.chrome, QUIET]));
    this.lamp = group.add([BALL, gate.denies ? LOOKS.alarm : LOOKS.good, QUIET]);
    this.lamp.set(pose, HALF, 1.02, 0, 0.042);
    this.alarm = group.add([BALL, LOOKS.bad, QUIET]);
    if (gate.denies)
      // A red cross that is seen from the door.
      for (const turn of [-1, 1])
        group.put(
          [CUBE, LOOKS.bad, QUIET],
          pose,
          HALF,
          1.22,
          0,
          0.3,
          0.05,
          0.03,
          0,
          0,
          turn * 0.78,
        );
    const look = gate.denies ? LOOKS.white : LOOKS.ink;
    const label = (y: number, size: number, text: string): Label => {
      const made = new Label(stage, room, look, pose, [-HALF, y, 0.018], size, {
        width: 0.43,
        middle: true,
      });
      made.write(text);
      return made;
    };
    const words = [gate.ingress && "INGRESS", gate.egress && "EGRESS"].filter(Boolean).join(" ");
    this.labels = [label(1.22, 0.042, gate.name), label(1.135, 0.03, words)];
    this.draw(0);
  }

  private draw(turn: number): void {
    const { pose, end } = this;
    const x = -HALF + 0.08;
    // By hand: `Pose.point` would make a list every frame.
    const worldX = (dx: number, dz: number): number => pose.x + pose.cos * dx + pose.sin * dz;
    const worldZ = (dx: number, dz: number): number => pose.z + pose.cos * dz - pose.sin * dx;
    for (let i = 0; i < 3; i++) {
      armEnd(turn + (i * Math.PI * 2) / 3, end);
      this.arms[i]!.span(
        worldX(x, 0),
        pose.y + HUB,
        worldZ(x, 0),
        worldX(x + end[0]!, end[2]!),
        pose.y + HUB + end[1]!,
        worldZ(x + end[0]!, end[2]!),
        0.022,
      );
    }
  }

  knock(): void {
    this.left = FLASH;
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.left = Math.max(0, this.left - dt);
    const since = FLASH - this.left;
    if (this.left > 0 && (since * 5) % 1 < 0.6) this.alarm.set(this.pose, HALF, 1.02, 0, 0.055);
    else this.alarm.hide();
    if (!this.world.near(this.pose)) return;
    // Against the lock and back.
    this.draw(
      since < KNOCK ? Math.sin((since / KNOCK) * Math.PI * 4) * 0.3 * (1 - since / KNOCK) : 0,
    );
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
  }
}

export function createTurnstiles(world: World): Section {
  const { view, seating, things } = world;
  const made = new Map<string, { signature: string; gate: Turnstile }>();
  let gates: Gate[] = [];

  const drop = (key: string): void => {
    made.get(key)?.gate.remove();
    made.delete(key);
    things.delete(`gate ${key}`);
  };

  return {
    change() {
      gates = gatesOf(view.list("networkpolicy"), view.list("pod"));
      /** Where gates stand: those in front of the same cabinet side by side. */
      const places = new Map<string, { gate: Gate; pose: Pose; room: number }[]>();
      for (const gate of gates) {
        if (gate.everything) {
          const home = homeOf(gate.namespace);
          const pose = inRow(home, home.rows[0]!, 0.45).pose(0, 0, 1.9);
          const at = places.get(gate.namespace) ?? [];
          at.push({ gate, pose, room: roomOfHome(home) });
          places.set(gate.namespace, at);
          continue;
        }
        const stands = new Set(gate.pods.map((pod) => seating.seats.get(pod)?.stand));
        for (const stand of stands) {
          if (!stand) continue;
          const at = places.get(stand.ref) ?? [];
          at.push({ gate, pose: stand.pose.pose(0, 0, 1.15), room: stand.room });
          places.set(stand.ref, at);
        }
      }
      const seen = new Set<string>();
      for (const [where, list] of places)
        list.forEach(({ gate, pose: middle, room }, i) => {
          const key = `${gate.ref} ${where}`;
          seen.add(key);
          const pose = middle.pose((i - (list.length - 1) / 2) * 1.25, 0, 0);
          const signature = JSON.stringify([
            pose.x,
            pose.z,
            gate.ingress,
            gate.egress,
            gate.closed,
          ]);
          const known = made.get(key);
          if (known?.signature === signature) {
            // Other pods may be behind it now.
            Object.assign(known.gate.gate, gate);
            return;
          }
          drop(key);
          const turnstile = new Turnstile(world, pose, room, { ...gate });
          made.set(key, { signature, gate: turnstile });
          things.set(`gate ${key}`, {
            pose,
            min: [-HALF - 0.24, 0, -0.1],
            max: [HALF + 0.06, 1.33, 0.1],
            describe() {
              const now = turnstile.gate;
              return {
                ref: now.ref,
                title: now.name,
                kind: "NetworkPolicy",
                namespace: now.namespace,
                state: stateOfGate(now),
                skill: "networkpolicy",
                bad: now.denies,
              };
            },
          });
        });
      for (const key of made.keys()) if (!seen.has(key)) drop(key);
    },
    traffic({ flows, trips }: Traffic) {
      for (const { gate } of made.values())
        if (
          flows.some((leg) => refusedAt(gate.gate, leg, view.get)) ||
          trips.some((trip) => trip.legs.some((leg) => refusedAt(gate.gate, leg, view.get)))
        )
          gate.knock();
    },
    update(dt) {
      for (const { gate } of made.values()) gate.update(dt);
    },
  };
}

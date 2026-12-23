/**
 * Which machine stands where, and which pod sits in which seat. Every workload has a cabinet with seats
 * for its pods, every Service a switchboard beside it. What stands stays where it is.
 */
import type { Manifest, Ref } from "@vektor/cluster";
import { refOf } from "../cluster/view";
import { type Home, homeOf, inRow, roomOfHome, type Row } from "./places";
import type { Pose } from "./stage";

/** A seat for a pod, in metres. */
export const SEAT = 0.66;
const FRAME = 0.12;
export const PANEL = 0.5;
const GAP = 0.12;
const MAX_COLUMNS = 5;

/** Machines that belong to an image, beside its cabinet, with their width. */
export const COMPANIONS = { fridge: 0.86, conveyor: 2.7, cards: 0.8, robot: 1.5 } as const;
export type Companion = keyof typeof COMPANIONS;
const companionOf = (workload: Manifest): Companion | null => {
  const image: string = workload["spec"]?.template?.spec?.containers?.[0]?.image ?? "";
  if (/\/redis\b/.test(image)) return "fridge";
  if (/\/rabbitmq\b/.test(image)) return "conveyor";
  if (/\/postgres\b/.test(image)) return "cards";
  return /\/loaf-operator\b/.test(image) ? "robot" : null;
};

const WORKLOADS = new Set([
  "Deployment",
  "StatefulSet",
  "DaemonSet",
  "CronJob",
  "Job",
  "ReplicaSet",
]);

/** Something that takes up a part of a row. */
export interface Stand {
  /** Of the object that it stands for. */
  readonly ref: Ref;
  readonly kind: string;
  readonly name: string;
  readonly namespace: string;
  readonly room: number;
  readonly width: number;
  /** Middle of its foot, looking to the front. */
  readonly pose: Pose;
  /** Pods by seat, the upper row first. None for a Service. */
  readonly seats: (Ref | null)[];
  readonly columns: number;
  readonly companion: { kind: Companion; pose: Pose } | null;
  /** Its object is gone, its pods are not. */
  leaving: boolean;
  /** Changes when something else sits in it. */
  version: number;
}

/** What a stand is before it has a place. */
interface Plan {
  ref: Ref;
  kind: string;
  name: string;
  namespace: string;
  columns: number;
  companion: Companion | null;
}
const widthOf = (p: Plan): number =>
  p.kind === "Service"
    ? PANEL
    : p.columns * SEAT + FRAME + (p.companion ? COMPANIONS[p.companion] + GAP : 0);

interface Taken {
  from: number;
  to: number;
}

/** Seats that a workload wants. */
export function wantedPods(m: Manifest, nodes: number): number {
  if (m.kind === "DaemonSet") return Math.max(m["status"]?.desiredNumberScheduled ?? 0, nodes, 1);
  if (m.kind === "CronJob" || m.kind === "Job") return m["spec"]?.parallelism ?? 1;
  return m["spec"]?.replicas ?? 1;
}
const columnsFor = (pods: number, kind: string): number =>
  Math.min(
    MAX_COLUMNS,
    Math.max(
      1,
      kind === "DaemonSet"
        ? Math.ceil(pods / 2)
        : pods > 3
          ? Math.max(3, Math.ceil(pods / 2))
          : pods,
    ),
  );

export class Seating {
  readonly stands = new Map<Ref, Stand>();
  /** Where a pod sits. */
  readonly seats = new Map<Ref, { stand: Stand; seat: number }>();
  /** Stands that came, moved or got other pods since the last `clean`, and those that went. */
  readonly touched = new Set<Ref>();
  readonly gone = new Set<Ref>();
  private readonly rows = new Map<Row, Taken[]>();
  private readonly spans = new Map<Ref, { row: Row; taken: Taken }>();

  constructor(private readonly get: (ref: Ref) => Manifest | undefined) {}

  clean(): void {
    this.touched.clear();
    this.gone.clear();
  }

  /** For `ClusterView.onChange`. `nodes` is how many there are. */
  take(changed: readonly Manifest[], gone: readonly Ref[], nodes = 6): void {
    const leavers: Ref[] = [];
    for (const ref of gone) {
      const sat = this.seats.get(ref);
      if (sat) this.stand(ref, sat);
      if (this.stands.has(ref) && !this.get(ref)) leavers.push(ref);
    }
    const plans: Plan[] = [];
    for (const m of changed) {
      if (m.kind === "Service" ? m.metadata.name === "kubernetes" : !WORKLOADS.has(m.kind))
        continue;
      // Someone else's: a Deployment stands for its ReplicaSets, a CronJob for its Jobs.
      if (m.kind !== "Service" && this.ownerOf(m)) continue;
      const ref = refOf(m);
      const pods = m.kind === "Service" ? 0 : wantedPods(m, nodes);
      const known = this.stands.get(ref);
      if (known) {
        if (known.leaving) known.leaving = false;
        if (pods > known.seats.length && known.columns < MAX_COLUMNS) this.widen(known, pods);
        this.touched.add(ref);
      } else plans.push(this.plan(ref, m, pods));
    }
    if (plans.length > 0) this.place(plans);
    for (const m of changed) if (m.kind === "Pod") this.sit(m);
    for (const ref of leavers) {
      const stand = this.stands.get(ref)!;
      stand.leaving = true;
      this.leave(stand);
    }
  }

  private plan(ref: Ref, m: Manifest, pods: number): Plan {
    return {
      ref,
      kind: m.kind,
      name: m.metadata.name,
      namespace: m.metadata.namespace ?? "default",
      columns: m.kind === "Service" ? 0 : columnsFor(pods, m.kind),
      companion: m.kind === "Service" ? null : companionOf(m),
    };
  }

  private ownerOf(m: Manifest): Ref | null {
    const owners = (m.metadata["ownerReferences"] ?? []) as { kind: string; name: string }[];
    const owner = owners.find((o) => WORKLOADS.has(o.kind));
    return owner ? `${m.metadata.namespace}/${owner.kind.toLowerCase()}/${owner.name}` : null;
  }

  /** The topmost owner that still exists, or the pod itself. */
  private headOf(pod: Manifest): { ref: Ref; kind: string; name: string } {
    let at = pod;
    let ref = refOf(pod);
    for (let i = 0; i < 4; i++) {
      const owner = this.ownerOf(at);
      if (!owner) break;
      const next = this.get(owner);
      if (!next) {
        // Its owner has just gone: the cabinet may still be there.
        const [, kind = "", name = ""] = owner.split("/");
        const above = `${pod.metadata.namespace}/deployment/${name.replace(/-[^-]+$/, "")}`;
        if (kind === "replicaset" && this.stands.has(above)) return this.stands.get(above)!;
        const stand = this.stands.get(owner);
        return stand ?? { ref, kind: at.kind, name: at.metadata.name };
      }
      at = next;
      ref = owner;
    }
    return { ref, kind: at.kind, name: at.metadata.name };
  }

  private sit(pod: Manifest): void {
    const ref = refOf(pod);
    const known = this.seats.get(ref);
    if (known) {
      this.touched.add(known.stand.ref);
      return;
    }
    const head = this.headOf(pod);
    const namespace = pod.metadata.namespace ?? "default";
    if (!this.stands.has(head.ref)) {
      const m = this.get(head.ref) ?? pod;
      this.place([{ ...this.plan(head.ref, m, 1), namespace }]);
    }
    let stand = this.stands.get(head.ref);
    if (!stand) return; // no room in the whole building
    let seat = this.seatIn(stand, pod);
    if (seat < 0 && stand.columns < MAX_COLUMNS) {
      this.widen(stand, stand.seats.length + 1);
      stand = this.stands.get(head.ref)!;
      seat = this.seatIn(stand, pod);
    }
    if (seat < 0) return; // stands in the nodes hall only
    stand.seats[seat] = ref;
    stand.version++;
    this.seats.set(ref, { stand, seat });
    this.touched.add(stand.ref);
  }

  private seatIn(stand: Stand, pod: Manifest): number {
    if (stand.kind === "StatefulSet") {
      const own = Number(/-(\d+)$/.exec(pod.metadata.name)?.[1] ?? -1);
      if (own >= 0 && own < stand.seats.length && stand.seats[own] === null) return own;
    }
    return stand.seats.indexOf(null);
  }

  /** Leaves the seat. */
  private stand(ref: Ref, { stand, seat }: { stand: Stand; seat: number }): void {
    this.seats.delete(ref);
    stand.seats[seat] = null;
    stand.version++;
    this.touched.add(stand.ref);
    // A pod without an owner is its own cabinet.
    if (stand.ref === ref) stand.leaving = true;
    this.leave(stand);
  }

  private leave(stand: Stand): void {
    if (!stand.leaving || stand.seats.some((s) => s !== null)) return;
    this.stands.delete(stand.ref);
    this.touched.delete(stand.ref);
    this.gone.add(stand.ref);
    this.release(stand.ref);
  }

  private release(ref: Ref): void {
    const span = this.spans.get(ref);
    if (!span) return;
    this.spans.delete(ref);
    const taken = this.rows.get(span.row)!;
    taken.splice(taken.indexOf(span.taken), 1);
  }

  private widen(stand: Stand, pods: number): void {
    const { seats, version } = stand;
    this.release(stand.ref);
    this.stands.delete(stand.ref);
    const plan: Plan = {
      ref: stand.ref,
      kind: stand.kind,
      name: stand.name,
      namespace: stand.namespace,
      companion: stand.companion?.kind ?? null,
      columns: Math.min(MAX_COLUMNS, Math.max(stand.columns + 1, Math.ceil(pods / 2))),
    };
    this.place([plan]);
    let made = this.stands.get(stand.ref);
    if (!made) {
      // No room for more: as it was. Its old place is still free.
      this.place([{ ...plan, columns: stand.columns }]);
      made = this.stands.get(stand.ref)!;
    }
    made.version = version + 1;
    made.leaving = stand.leaving;
    seats.forEach((ref, seat) => {
      if (!ref) return;
      made.seats[seat] = ref;
      this.seats.set(ref, { stand: made, seat });
    });
  }

  /** Those of the same name stay together, the Service first. */
  private place(plans: readonly Plan[]): void {
    const groups = new Map<string, Plan[]>();
    for (const plan of plans) {
      const key = `${plan.namespace}/${plan.name}`;
      const group = groups.get(key);
      if (group) group.push(plan);
      else groups.set(key, [plan]);
    }
    const rank = (group: readonly Plan[]): number => {
      const { namespace, name } = group[0]!;
      const at = homeOf(namespace)
        .rows.flatMap((r) => r.names ?? [])
        .indexOf(name);
      return at < 0 ? 100 : at;
    };
    for (const group of [...groups.values()].toSorted((a, b) => rank(a) - rank(b))) {
      group.sort((a, b) => Number(b.kind === "Service") - Number(a.kind === "Service"));
      if (!this.fit(group)) for (const plan of group) if (group.length > 1) this.fit([plan]);
    }
  }

  private fit(group: readonly Plan[]): boolean {
    const { namespace, name } = group[0]!;
    const width = group.reduce((sum, p) => sum + widthOf(p) + GAP, -GAP);
    const own = homeOf(namespace);
    const others = homeOf("");
    const mine = own.rows.toSorted(
      (a, b) => Number(b.names?.includes(name) ?? false) - Number(a.names?.includes(name) ?? false),
    );
    const choices: [Home, Row][] = [
      ...mine.map((row): [Home, Row] => [own, row]),
      ...(own === others ? [] : others.rows.map((row): [Home, Row] => [others, row])),
    ];
    for (const [home, row] of choices) {
      let taken = this.rows.get(row);
      if (!taken) this.rows.set(row, (taken = []));
      let from = 0;
      for (const t of taken.toSorted((a, b) => a.from - b.from)) {
        if (t.from - from >= width + 2 * GAP) break;
        from = Math.max(from, t.to + 3 * GAP);
      }
      if (from + width > row.length + 1e-6) continue;
      for (const plan of group) {
        const w = widthOf(plan);
        const span = { from, to: from + w };
        taken.push(span);
        this.spans.set(plan.ref, { row, taken: span });
        const cabinet = plan.kind === "Service" ? PANEL : plan.columns * SEAT + FRAME;
        this.stands.set(plan.ref, {
          ref: plan.ref,
          kind: plan.kind,
          name: plan.name,
          namespace,
          room: roomOfHome(home),
          width: cabinet,
          pose: inRow(home, row, from + cabinet / 2),
          seats: Array.from({ length: plan.columns * 2 }, () => null),
          columns: plan.columns,
          companion: plan.companion && {
            kind: plan.companion,
            pose: inRow(home, row, from + w - COMPANIONS[plan.companion] / 2),
          },
          leaving: false,
          version: 0,
        });
        this.touched.add(plan.ref);
        this.gone.delete(plan.ref);
        from += w + GAP;
      }
      return true;
    }
    return false;
  }
}

/** Middle of the foot of a seat, as seen from the pose of its stand. */
export function seatAt(columns: number, seat: number, out: number[]): void {
  out[0] = ((seat % columns) - (columns - 1) / 2) * SEAT;
  out[1] = seat < columns ? UPPER : LOWER;
  out[2] = 0;
}
export const UPPER = 1.06;
export const LOWER = 0.3;

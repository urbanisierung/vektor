/** Makes room for a more important pod: the fewest and least important ones have to go. */
import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import { disruption } from "./disruption";
import type { Core } from "./loop";
import type { Room } from "./placement";

const SOURCE = { component: "default-scheduler" };
const priority = (pod: Manifest): number => pod["spec"].priority ?? 0;

interface Candidate {
  room: Room;
  victims: Manifest[];
  /** Pods whose budget would not allow it. */
  breaking: number;
}

/** `rest` is the room without these pods. */
type Fits = (rest: Room, all: Room[]) => boolean;

function without(room: Room, gone: ReadonlySet<Manifest>, requests: Requests): Room {
  const used = { ...room.used };
  for (const pod of gone)
    for (const [name, value] of Object.entries(requests(pod["spec"])))
      used[name] = (used[name] ?? 0) - value;
  return { node: room.node, used, pods: room.pods.filter((p) => !gone.has(p)) };
}

type Requests = (spec: Manifest["spec"]) => Record<string, number>;

export function preempt(
  { store, events }: Core,
  pod: Manifest,
  rooms: Room[],
  requests: Requests,
  fits: Fits,
): string | undefined {
  const candidates: Candidate[] = [];
  for (const room of rooms) {
    const lower = room.pods.filter(
      (p) => priority(p) < priority(pod) && !p.metadata["deletionTimestamp"] && p.metadata["uid"],
    );
    if (lower.length === 0) continue;
    const works = (gone: ReadonlySet<Manifest>): boolean => {
      const rest = without(room, gone, requests);
      return fits(
        rest,
        rooms.map((r) => (r === room ? rest : r)),
      );
    };
    const gone = new Set(lower);
    if (!works(gone)) continue;
    const breaks = (p: Manifest): boolean =>
      store.list("poddisruptionbudget", p.metadata.namespace).some((budget) => {
        const { covers, allowed } = disruption(store, budget, p);
        return covers && allowed === 0;
      });
    // The most important ones stay, if the new one still fits.
    for (const p of lower.toSorted(
      (a, b) => Number(breaks(b)) - Number(breaks(a)) || priority(b) - priority(a),
    )) {
      gone.delete(p);
      if (!works(gone)) gone.add(p);
    }
    const victims = [...gone];
    candidates.push({ room, victims, breaking: victims.filter(breaks).length });
  }
  const worth = (c: Candidate): number[] => [
    c.breaking,
    Math.max(...c.victims.map(priority)),
    c.victims.reduce((n, p) => n + priority(p), 0),
    c.victims.length,
  ];
  const [best] = candidates.toSorted((a, b) => {
    const [x, y] = [worth(a), worth(b)];
    const at = x.findIndex((v, i) => v !== y[i]);
    return at < 0 ? 0 : x[at]! - y[at]!;
  });
  if (!best) return undefined;
  const node = best.room.node.metadata.name;
  for (const victim of best.victims) {
    const conditions = withCondition(
      victim["status"]?.conditions,
      {
        type: "DisruptionTarget",
        status: "True",
        reason: "PreemptionByScheduler",
        message: "default-scheduler: preempting to accommodate a higher priority pod",
      },
      store.now,
    );
    const marked = store.status(victim, { ...victim["status"], conditions });
    events.normal(marked, "Preempted", `Preempted by pod ${uidOf(pod)} on node ${node}`, SOURCE);
    remove(store, marked);
  }
  return node;
}

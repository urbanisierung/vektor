/**
 * What was there before the game: a company's cluster is years old, not minutes. When the manifests
 * bring a node with a date of birth, everything of the first seconds gets one that fits, from its
 * owner, its namespace or that node. A cluster whose nodes have none starts from nothing.
 */
import type { Manifest } from "../api";
import { hash } from "../util/random";
import { iso, seconds } from "../util/time";

const SETUP = 30;
const DAY = 86_400;
/** The oldest of a kind, in days: what is released often is younger than what holds it. */
const YOUNG: Readonly<Record<string, number>> = { ReplicaSet: 60, Pod: 23 };
const TIMELESS = new Set(["Event", "Lease"]);

const born = (object: Manifest | undefined): number | undefined => {
  const at = object?.metadata["creationTimestamp"] as string | undefined;
  return at ? seconds(at) : undefined;
};

export class Past {
  private readonly begin: number;
  private readonly origin: number;

  constructor(manifests: readonly Manifest[], begin: number) {
    this.begin = begin;
    const nodes = manifests.filter((m) => m.kind === "Node").map((m) => born(m) ?? begin);
    this.origin = Math.min(begin, ...nodes);
  }

  private open(now: number): boolean {
    return this.origin < this.begin && now - this.begin < SETUP;
  }

  /** The date of birth of a new object. */
  date(object: Manifest, parent: Manifest | undefined, now: number): string {
    if (!this.open(now) || TIMELESS.has(object.kind)) return iso(now);
    const { namespace, name } = object.metadata;
    const share = (hash(`${object.kind}/${namespace}/${name}`) % 1000) / 1000;
    const whole = this.begin - (born(parent) ?? this.origin);
    const most = Math.min(whole, (YOUNG[object.kind] ?? Infinity) * DAY);
    return iso(
      this.begin - Math.round(most * (YOUNG[object.kind] ? 0.1 + 0.9 * share : 0.7 + 0.3 * share)),
    );
  }

  /** Whether `object`, at work since `now`, has been so for long. */
  old(object: Manifest, now: number): boolean {
    return this.open(now) && (born(object) ?? -Infinity) < this.begin - DAY / 24;
  }
}

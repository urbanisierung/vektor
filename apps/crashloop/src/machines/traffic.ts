/**
 * What moves in the cluster, for the eye: requests from outside with the way they took, what the apps say
 * to each other, and how full things are. Runs in the worker; everything here is measured, nothing invented.
 */
import {
  type Cluster,
  CUSTOMERS,
  DOMAIN,
  type Hop,
  type Manifest,
  type Ref,
} from "@vektor/cluster";

/** A piece of a way. `to` is null where nobody was reached. */
export interface Leg {
  from: Ref | null;
  /** Service or Ingress. */
  via: Ref | null;
  to: Ref | null;
  ok: boolean;
}

/** A request from outside. */
export interface Trip {
  host: string;
  /** From the door inwards, as far as it got. When it failed, the last leg is the one to blame. */
  legs: Leg[];
  /** What came back, 0 for nothing. */
  status: number;
}

/** Connections between two apps since the last look. */
export interface Flow extends Leg {
  count: number;
}

/** 0..1, or more where a limit is missing. */
export interface Load {
  cpu: number;
  memory: number;
}

export interface Gauges {
  /** By node name. Empty without a metrics-server. */
  nodes: Record<string, Load>;
  /** Memory of a pod by its limit. */
  pods: Record<Ref, number>;
  /** Messages by queue, by pod of the broker. */
  queues: Record<Ref, Record<string, number>>;
  /** Fill level by PersistentVolumeClaim. */
  disks: Record<Ref, number>;
}

export interface Traffic {
  trips: Trip[];
  flows: Flow[];
  /** Only when measured again. */
  gauges?: Gauges;
}

const good = (h: Hop): boolean => h.error === undefined && h.status < 400;
const legOf = (h: Hop): Leg => ({ from: h.from, via: h.via, to: h.to, ok: good(h) });

/** The one chain of connections that explains the answer: into the failure, or else as deep as it goes. */
export function tripOf(host: string, hops: readonly Hop[]): Trip {
  const legs: Leg[] = [];
  let at = 0;
  let end = hops.length;
  while (at < end) {
    const hop = hops[at]!;
    legs.push(legOf(hop));
    // Its children, each with all that is below it.
    const children: [from: number, to: number][] = [];
    for (let i = at + 1; i < end && hops[i]!.depth > hop.depth; i++)
      if (hops[i]!.depth === hop.depth + 1) children.push([i, i + 1]);
      else children.at(-1)![1] = i + 1;
    const next =
      (good(hop) ? undefined : children.findLast(([i]) => !good(hops[i]!))) ??
      children.toSorted((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
    if (!next) break;
    [at, end] = next;
    // A failure that somebody caught on the way is not the end of the story.
    if (good(hop) && !good(hops[at]!)) break;
  }
  return { host, legs, status: hops[0]?.status ?? 0 };
}

/** Sums up what goes the same way. */
export function flowsOf(hops: readonly Hop[]): Flow[] {
  const flows = new Map<string, Flow>();
  for (const hop of hops) {
    if (hop.from === null) continue;
    const leg = legOf(hop);
    const key = `${leg.from} ${leg.via ?? hop.host} ${leg.to} ${leg.ok}`;
    const known = flows.get(key);
    if (known) known.count++;
    else flows.set(key, { ...leg, count: 1 });
  }
  return [...flows.values()];
}

const UNITS: Record<string, number> = {
  m: 1e-3,
  Ki: 2 ** 10,
  Mi: 2 ** 20,
  Gi: 2 ** 30,
  Ti: 2 ** 40,
};
/** A Kubernetes quantity as a number: "250m", "16Gi". */
export function quantity(text: unknown): number {
  const [, number = "0", unit = ""] = /^([\d.]+)(\w*)$/.exec(String(text ?? 0)) ?? [];
  return Number(number) * (UNITS[unit] ?? { k: 1e3, M: 1e6, G: 1e9 }[unit] ?? 1);
}

/** Lines of a table to words. */
const table = (text: string): string[][] => text.split("\n").map((l) => l.trim().split(/\s+/));

const refOf = (pod: Manifest): Ref => `${pod.metadata.namespace}/pod/${pod.metadata.name}`;

async function usage(cluster: Cluster, what: string): Promise<Manifest[]> {
  const reply = await cluster.request(
    "GET",
    `/apis/metrics.k8s.io/v1beta1/${what}`,
    { authorization: "Bearer admin" },
    "",
  );
  if (reply.status !== 200) return [];
  let text = "";
  for (let part; (part = await reply.body.next()) !== null;) text += part;
  return JSON.parse(text).items;
}

export async function measure(cluster: Cluster): Promise<Gauges> {
  const gauges: Gauges = { nodes: {}, pods: {}, queues: {}, disks: {} };
  const [nodes, pods] = await Promise.all([usage(cluster, "nodes"), usage(cluster, "pods")]);
  for (const { metadata, usage: used } of nodes) {
    const all = cluster.get(`node/${metadata.name}`)?.["status"]?.allocatable;
    if (all)
      gauges.nodes[metadata.name] = {
        cpu: quantity(used.cpu) / quantity(all.cpu),
        memory: quantity(used.memory) / quantity(all.memory),
      };
  }
  for (const item of pods) {
    const ref = refOf(item);
    let most = 0;
    for (const c of cluster.get(ref)?.["spec"].containers ?? []) {
      const limit = quantity(c.resources?.limits?.memory);
      const used = item["containers"].find((u: { name: string }) => u.name === c.name)?.usage
        .memory;
      if (limit > 0) most = Math.max(most, quantity(used) / limit);
    }
    gauges.pods[ref] = most;
  }
  for (const pod of cluster.list("pod")) {
    if (pod["status"]?.phase !== "Running") continue;
    const ref = refOf(pod);
    const claims: [path: string, claim: string][] = [];
    for (const v of pod["spec"].volumes ?? []) {
      const claim = v.persistentVolumeClaim?.claimName;
      const mount = pod["spec"].containers[0].volumeMounts?.find(
        (m: { name: string }) => m.name === v.name,
      );
      if (claim && mount) claims.push([mount.mountPath, claim]);
    }
    if (claims.length > 0) {
      const { stdout } = cluster.exec(ref, undefined, ["df"], "");
      for (const row of table(stdout)) {
        const claim = claims.find(([path]) => path === row[5])?.[1];
        if (claim)
          gauges.disks[`${pod.metadata.namespace}/persistentvolumeclaim/${claim}`] =
            Number.parseInt(row[4]!, 10) / 100;
      }
    }
    if (pod["spec"].containers[0].image.includes("rabbitmq")) {
      const { code, stdout } = cluster.exec(ref, undefined, ["rabbitmqctl", "list_queues"], "");
      if (code !== 0) continue;
      const queues: Record<string, number> = (gauges.queues[ref] = {});
      for (const [name, count, ...rest] of table(stdout))
        if (name && rest.length === 0 && /^\d+$/.test(count ?? "")) queues[name] = Number(count);
    }
  }
  return gauges;
}

/** Whom people outside want to reach, whether the Ingress knows them or not. */
const VISITS: readonly (readonly [host: string, path: string])[] = [
  [`console.${DOMAIN}`, "/api/customers"],
  ...Object.keys(CUSTOMERS).map((n) => [`${n.slice("loaf-".length)}.${DOMAIN}`, "/"] as const),
  [`console.${DOMAIN}`, "/api/customers"],
  [`login.${DOMAIN}`, "/realms/hyperloaf"],
  [`grafana.${DOMAIN}`, "/api/health"],
];
/** Seconds between two visitors, and between two measurements. */
const VISIT = 2;
const MEASURE = 5;

/** Call the result after every second of the cluster; it returns what is new. */
export function createTraffic(cluster: Cluster, tell: (traffic: Traffic) => void): () => void {
  let second = 0;
  let measuring = false;
  return () => {
    const flows = flowsOf(cluster.hops());
    const trips: Trip[] = [];
    if (second % VISIT === 0) {
      const [host, path] = VISITS[(second / VISIT) % VISITS.length]!;
      cluster.dial(null, host, 443, { protocol: "http", method: "GET", path });
      trips.push(tripOf(host, cluster.hops()));
    }
    if (second % MEASURE === 0 && !measuring) {
      measuring = true;
      measure(cluster)
        .then((gauges) => tell({ trips: [], flows: [], gauges }))
        .catch((error: unknown) => console.warn("gauges:", error))
        .finally(() => (measuring = false));
    }
    second++;
    if (trips.length + flows.length > 0) tell({ trips, flows });
  };
}

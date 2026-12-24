import type { Manifest } from "../api";
import { condition, withCondition } from "../store/conditions";
import { remove } from "../store/deletion";
import { controllerOf, uidOf } from "../store/store";
import { clone, equal, type Json } from "../util/json";
import { safeHash } from "../util/random";
import { type Controller, type Core, ownerReference, watchOwned } from "./loop";
import { isActive, share } from "./pods";
import { progressing } from "./progress";

const SOURCE = "deployment-controller";
const HASH = "pod-template-hash";
const NOTE = "deployment.kubernetes.io/";
/** Annotations of the Deployment that its ReplicaSets do not get. */
const PRIVATE =
  /^(kubectl\.kubernetes\.io\/last-applied-configuration|deployment\.kubernetes\.io\/.*)$/;

const revisionOf = (o: Manifest): number =>
  Number(o.metadata.annotations?.[`${NOTE}revision`] ?? 0);
const available = (rs: Manifest): number => rs["status"]?.availableReplicas ?? 0;
const sum = (sets: readonly Manifest[], of: (rs: Manifest) => number): number =>
  sets.reduce((n, rs) => n + of(rs), 0);
const wanted = (rs: Manifest): number => rs["spec"].replicas;

/** Without the label that only a ReplicaSet has. */
function plain(template: Json): Json {
  const { [HASH]: _, ...labels } = template.metadata?.labels ?? {};
  const { creationTimestamp: __, ...metadata } = template.metadata ?? {};
  return { ...template, metadata: { ...metadata, labels } };
}

function limits(d: Manifest): { surge: number; unavailable: number } {
  const { replicas, strategy } = d["spec"];
  if (strategy.type === "Recreate") return { surge: 0, unavailable: replicas };
  const surge = share(strategy.rollingUpdate?.maxSurge, replicas, true);
  const unavailable = share(strategy.rollingUpdate?.maxUnavailable, replicas, false);
  return { surge, unavailable: surge === 0 && unavailable === 0 ? 1 : unavailable };
}

function notes(d: Manifest, revision: number): Record<string, string> {
  const { replicas } = d["spec"];
  const own = Object.entries(d.metadata.annotations ?? {}).filter(([k]) => !PRIVATE.test(k));
  return {
    ...Object.fromEntries(own),
    [`${NOTE}desired-replicas`]: String(replicas),
    [`${NOTE}max-replicas`]: String(replicas + limits(d).surge),
    [`${NOTE}revision`]: String(revision),
  };
}

export function deployment(core: Core): Controller {
  const { store, events } = core;

  /** Returns the ReplicaSet as it is afterwards. */
  function scale(d: Manifest, rs: Manifest, to: number): Manifest {
    const from = wanted(rs);
    if (from === to) return rs;
    const [verb, name] = [to > from ? "up" : "down", rs.metadata.name];
    events.normal(
      d,
      "ScalingReplicaSet",
      `Scaled ${verb} replica set ${name} from ${from} to ${to}`,
      { component: SOURCE },
    );
    return store.update({ ...rs, spec: { ...rs["spec"], replicas: to } });
  }

  /** The ReplicaSet of the present template, new or found again after an undo. */
  function current(d: Manifest, sets: readonly Manifest[], create: boolean): Manifest | undefined {
    const template = plain(d["spec"].template);
    const found = sets.find((rs) => equal(plain(rs["spec"].template), template));
    const last = Math.max(0, ...sets.filter((rs) => rs !== found).map(revisionOf));
    const revision = Math.max(found ? revisionOf(found) : 0, last + 1);
    if (found) {
      const annotations = { ...found.metadata.annotations, ...notes(d, revision) };
      return store.update({ ...found, metadata: { ...found.metadata, annotations } });
    }
    if (!create) return undefined;
    const hash = safeHash(JSON.stringify(template) + String(d["status"]?.collisionCount ?? ""));
    const made = clone(template);
    made.metadata = { creationTimestamp: null, ...made.metadata };
    made.metadata.labels[HASH] = hash;
    return store.create({
      apiVersion: "apps/v1",
      kind: "ReplicaSet",
      metadata: {
        name: `${d.metadata.name}-${hash}`,
        namespace: d.metadata.namespace!,
        labels: { ...made.metadata.labels },
        annotations: notes(d, revision),
        ownerReferences: [ownerReference(d)],
      },
      spec: {
        replicas: 0,
        ...(d["spec"].minReadySeconds && { minReadySeconds: d["spec"].minReadySeconds }),
        selector: {
          ...d["spec"].selector,
          matchLabels: { ...d["spec"].selector.matchLabels, [HASH]: hash },
        },
        template: made,
      },
      status: { replicas: 0 },
    });
  }

  function roll(d: Manifest, now: Manifest, old: Manifest[]): Manifest {
    const { replicas } = d["spec"];
    const { surge, unavailable } = limits(d);
    const total = sum(old, wanted) + wanted(now);
    let next = now;
    if (wanted(now) > replicas) next = scale(d, now, replicas);
    else if (wanted(now) < replicas) {
      const room = replicas + surge - total;
      if (room > 0) next = scale(d, now, Math.min(replicas, wanted(now) + room));
    }
    // Old ones go as far as the minimum allows, those that do not work first.
    const least = replicas - unavailable;
    let spare = sum(old, wanted) + wanted(next) - least - (wanted(next) - available(next));
    for (const [i, rs] of old.entries()) {
      const broken = Math.min(wanted(rs) - available(rs), spare);
      if (broken <= 0) continue;
      old[i] = scale(d, rs, wanted(rs) - broken);
      spare -= broken;
    }
    let extra = sum(old, available) + available(next) - least;
    for (const [i, rs] of old.entries()) {
      const down = Math.min(wanted(rs), extra);
      if (down <= 0) continue;
      old[i] = scale(d, rs, wanted(rs) - down);
      extra -= down;
    }
    return next;
  }

  function recreate(
    d: Manifest,
    now: Manifest | undefined,
    old: Manifest[],
    again: (seconds: number) => void,
  ): Manifest | undefined {
    for (const [i, rs] of old.entries()) old[i] = scale(d, rs, 0);
    const left = old.some((rs) =>
      store.owned(uidOf(rs), "pod").some((p) => isActive(p) || p.metadata["deletionTimestamp"]),
    );
    if (left) {
      again(1);
      return now;
    }
    const made = now ?? current(d, old, true)!;
    return scale(d, made, d["spec"].replicas);
  }

  function status(
    d: Manifest,
    now: Manifest | undefined,
    old: Manifest[],
    again: (s: number) => void,
  ): void {
    const all = now ? [...old, now] : old;
    const { replicas, progressDeadlineSeconds: deadline = 600 } = d["spec"];
    const count = (name: string): number => sum(all, (rs) => rs["status"]?.[name] ?? 0);
    const before: Json = d["status"] ?? {};
    const updated = now?.["status"]?.replicas ?? 0;
    const have = sum(all, available);
    const missing = sum(all, (rs) => rs["spec"].replicas) - have;
    const next: Json = {
      observedGeneration: d.metadata["generation"],
      ...(count("replicas") > 0 && { replicas: count("replicas") }),
      ...(updated > 0 && { updatedReplicas: updated }),
      ...(count("readyReplicas") > 0 && { readyReplicas: count("readyReplicas") }),
      ...(have > 0 && { availableReplicas: have }),
      ...(missing > 0 && { unavailableReplicas: missing }),
    };
    const enough = have >= replicas - limits(d).unavailable;
    let conditions = withCondition(
      before.conditions,
      enough
        ? {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
            message: "Deployment has minimum availability.",
          }
        : {
            type: "Available",
            status: "False",
            reason: "MinimumReplicasUnavailable",
            message: "Deployment does not have minimum availability.",
          },
      store.now,
    );
    const moved =
      updated > (before.updatedReplicas ?? 0) ||
      count("readyReplicas") > (before.readyReplicas ?? 0) ||
      count("replicas") - updated < (before.replicas ?? 0) - (before.updatedReplicas ?? 0);
    const complete = updated === replicas && have === replicas && count("replicas") === replicas;
    const known = condition(d, "Progressing");
    const { condition: progress, left } = progressing(
      known,
      {
        paused: Boolean(d["spec"].paused),
        complete,
        moved,
        deadline,
        name: now?.metadata.name ?? d.metadata.name,
      },
      store.now,
    );
    if (left) again(left);
    conditions = known
      ? conditions.map((c) => (c === known ? progress : c))
      : [...conditions, progress];
    const failure = all
      .flatMap((rs) => rs["status"]?.conditions ?? [])
      .find((c: Json) => c.type === "ReplicaFailure");
    conditions = conditions.filter((c: Json) => c.type !== "ReplicaFailure");
    if (failure) conditions.push({ ...failure, lastUpdateTime: failure.lastTransitionTime });
    store.status(d, { ...next, conditions });
  }

  return {
    name: SOURCE,
    watch: watchOwned("deployment", "replicaset"),
    sync(key, again) {
      const d = store.at("deployment", key);
      if (!d || d.metadata["deletionTimestamp"]) return;
      const sets = store
        .owned(uidOf(d), "replicaset")
        .filter((rs) => controllerOf(rs)?.uid === uidOf(d))
        .toSorted((a, b) => revisionOf(a) - revisionOf(b));
      const { paused, strategy, replicas, revisionHistoryLimit } = d["spec"];
      let now = current(d, sets, !paused && strategy.type !== "Recreate");
      const old = sets.filter((rs) => rs.metadata.name !== now?.metadata.name);
      if (paused) {
        // Scaling still works: the active one takes it.
        const active = now ?? old.at(-1);
        if (
          active &&
          sum(old, wanted) + (now ? wanted(now) : 0) !== replicas &&
          old.filter(wanted).length + (now ? 1 : 0) === 1
        ) {
          const scaled = scale(d, active, replicas);
          if (active === now) now = scaled;
        }
      } else if (strategy.type === "Recreate") now = recreate(d, now, old, again);
      else now = roll(d, now!, old);

      const fresh = store.at("deployment", key)!;
      const revision = now && String(revisionOf(now));
      const noted =
        revision && fresh.metadata.annotations?.[`${NOTE}revision`] !== revision
          ? store.update({
              ...fresh,
              metadata: {
                ...fresh.metadata,
                annotations: { ...fresh.metadata.annotations, [`${NOTE}revision`]: revision },
              },
            })
          : fresh;
      status(noted, now, old, again);
      const empty = old.filter((rs) => !wanted(rs) && !rs["status"]?.replicas);
      for (const rs of empty.slice(0, Math.max(0, empty.length - revisionHistoryLimit)))
        remove(store, rs);
    },
  };
}

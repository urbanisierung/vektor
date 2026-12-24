import type { Manifest } from "../api";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import { clone, type Json } from "../util/json";
import { type Controller, type Core, watchOwned } from "./loop";
import { claim, createPod, isAvailable, isReady } from "./pods";
import { forget, REVISION, revise } from "./revisions";

const SOURCE = "statefulset-controller";
const ordinal = (pod: Manifest): number => Number(/-(\d+)$/.exec(pod.metadata.name)?.[1] ?? -1);

const claimName = (set: Manifest, template: Json, i: number): string =>
  `${template.metadata.name}-${set.metadata.name}-${i}`;

export function statefulSet(core: Core): Controller {
  const { store, events } = core;

  function claims(set: Manifest, i: number): void {
    const { namespace } = set.metadata;
    for (const template of set["spec"].volumeClaimTemplates ?? []) {
      const name = claimName(set, template, i);
      if (store.get("persistentvolumeclaim", namespace, name)) continue;
      core.objects.create({
        apiVersion: "v1",
        kind: "PersistentVolumeClaim",
        metadata: {
          name,
          namespace: namespace!,
          labels: { ...template.metadata.labels, ...set["spec"].selector.matchLabels },
        },
        spec: clone(template.spec),
      });
      events.normal(
        set,
        "SuccessfulCreate",
        `create Claim ${name} Pod ${set.metadata.name}-${i} in StatefulSet ${set.metadata.name} success`,
        { component: SOURCE },
      );
    }
  }

  function create(set: Manifest, i: number, hash: string): boolean {
    const { template, volumeClaimTemplates = [], serviceName } = set["spec"];
    const name = `${set.metadata.name}-${i}`;
    const spec = clone(template.spec);
    const own = volumeClaimTemplates.map((t: Json) => ({
      name: t.metadata.name,
      persistentVolumeClaim: { claimName: claimName(set, t, i) },
    }));
    const names = new Set(own.map((v: Json) => v.name));
    spec.volumes = [...own, ...(spec.volumes ?? []).filter((v: Json) => !names.has(v.name))];
    spec.hostname = name;
    spec.subdomain = serviceName;
    claims(set, i);
    const labels = {
      [REVISION]: hash,
      "apps.kubernetes.io/pod-index": String(i),
      "statefulset.kubernetes.io/pod-name": name,
    };
    return createPod(core, set, { ...template, spec }, { name, labels }, SOURCE) !== null;
  }

  function drop(set: Manifest, pod: Manifest): void {
    const { name } = pod.metadata;
    remove(store, pod);
    events.normal(
      set,
      "SuccessfulDelete",
      `delete Pod ${name} in StatefulSet ${set.metadata.name} successful`,
      { component: SOURCE },
    );
  }

  /** One step; the next pod's change brings the next one. True when a creation was refused. */
  function step(set: Manifest, pods: readonly Manifest[], hash: string): boolean {
    const { replicas, podManagementPolicy, updateStrategy, minReadySeconds } = set["spec"];
    const parallel = podManagementPolicy === "Parallel";
    const at = new Map(pods.map((p) => [ordinal(p), p]));
    for (let i = 0; i < replicas; i++) {
      const pod = at.get(i);
      if (
        pod &&
        /Succeeded|Failed/.test(pod["status"]?.phase) &&
        !pod.metadata["deletionTimestamp"]
      ) {
        remove(store, pod);
        return false;
      }
      if (!pod && !create(set, i, hash)) return true;
      if (parallel) continue;
      // In order: the next one only when this one works.
      if (
        !pod ||
        pod.metadata["deletionTimestamp"] ||
        !isAvailable(pod, minReadySeconds, store.now)
      )
        return false;
    }
    for (const pod of pods
      .filter((p) => ordinal(p) >= replicas)
      .toSorted((a, b) => ordinal(b) - ordinal(a))) {
      if (!pod.metadata["deletionTimestamp"]) drop(set, pod);
      if (!parallel) return false;
    }
    if (updateStrategy.type !== "RollingUpdate") return false;
    for (let i = replicas - 1; i >= (updateStrategy.rollingUpdate?.partition ?? 0); i--) {
      const pod = at.get(i);
      if (!pod || pod.metadata["deletionTimestamp"]) return false;
      if (pod.metadata.labels?.[REVISION] !== hash) {
        drop(set, pod);
        return false;
      }
      if (!isReady(pod)) return false;
    }
    return false;
  }

  return {
    name: SOURCE,
    watch: watchOwned("statefulset", "pod"),
    sync(key, again) {
      const set = store.at("statefulset", key);
      if (!set || set.metadata["deletionTimestamp"]) return;
      const { name, hash, all } = revise(core, set);
      if (step(set, claim(core, set), hash)) again(5);

      const pods = store.owned(uidOf(set), "pod").filter((p) => !p.metadata["deletionTimestamp"]);
      const { replicas, minReadySeconds } = set["spec"];
      const updated = pods.filter((p) => p.metadata.labels?.[REVISION] === hash).length;
      const available = pods.filter((p) => isAvailable(p, minReadySeconds, store.now)).length;
      const ready = pods.filter(isReady).length;
      if (available < ready) again(1);
      const before: Json = set["status"] ?? {};
      const done = updated === replicas && ready === replicas && pods.length === replicas;
      const currentRevision = done || !before.currentRevision ? name : before.currentRevision;
      const current = pods.filter(
        (p) => `${set.metadata.name}-${p.metadata.labels?.[REVISION]}` === currentRevision,
      ).length;
      store.status(set, {
        observedGeneration: set.metadata["generation"],
        replicas: pods.length,
        ...(ready > 0 && { readyReplicas: ready }),
        availableReplicas: available,
        ...(current > 0 && { currentReplicas: current }),
        ...(updated > 0 && { updatedReplicas: updated }),
        currentRevision,
        updateRevision: name,
        collisionCount: 0,
      });
      forget(core, set, all, new Set([name, currentRevision]));
    },
  };
}

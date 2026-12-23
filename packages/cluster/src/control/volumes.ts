/** Finds or makes a PersistentVolume for each claim, and tidies up after it. */
import type { Manifest } from "../api";
import { remove } from "../store/deletion";
import { keyOf, uidOf } from "../store/store";
import { DEFAULT_CLASS } from "../tables/rest";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { expand } from "./expand";
import type { Controller, Core } from "./loop";

const SOURCE = { component: "persistentvolume-controller" };
const CLAIM = "kubernetes.io/pvc-protection";
const VOLUME = "kubernetes.io/pv-protection";

const withFinalizers = (o: Manifest, finalizers: string[]): Manifest => ({
  ...o,
  metadata: { ...o.metadata, finalizers },
});

const without = (o: Manifest, name: string): Manifest =>
  withFinalizers(
    o,
    ((o.metadata["finalizers"] as string[]) ?? []).filter((f) => f !== name),
  );

export function volumes(core: Core): Controller {
  const { store, events } = core;
  const usersOf = (claim: Manifest): Manifest[] =>
    store
      .list("pod", claim.metadata.namespace)
      .filter(
        (p) =>
          !/Succeeded|Failed/.test(p["status"]?.phase) &&
          p["spec"].volumes?.some(
            (v: Json) => v.persistentVolumeClaim?.claimName === claim.metadata.name,
          ),
      );

  function bind(claim: Manifest, volume: Manifest): void {
    const { name, namespace } = claim.metadata;
    const { capacity, accessModes, storageClassName } = volume["spec"];
    const bound = store.update({
      ...volume,
      spec: {
        ...volume["spec"],
        claimRef: {
          kind: "PersistentVolumeClaim",
          namespace,
          name,
          uid: uidOf(claim),
          apiVersion: "v1",
        },
      },
      status: { phase: "Bound" },
    });
    const annotations = {
      ...claim.metadata.annotations,
      "pv.kubernetes.io/bind-completed": "yes",
      "pv.kubernetes.io/bound-by-controller": "yes",
    };
    const next = store.update({
      ...claim,
      metadata: { ...claim.metadata, annotations },
      spec: { ...claim["spec"], volumeName: bound.metadata.name, storageClassName },
    });
    store.status(next, { phase: "Bound", accessModes, capacity });
  }

  function provision(claim: Manifest, storage: Manifest): void {
    const name = `pvc-${uidOf(claim)}`;
    const source = { component: `${storage["provisioner"]}_csi-provisioner-0` };
    const { namespace } = claim.metadata;
    events.normal(
      claim,
      "ExternalProvisioning",
      `Waiting for a volume to be created either by the external provisioner '${storage["provisioner"]}' or manually by the system administrator. If volume creation is delayed, please verify that the provisioner is running and correctly registered.`,
      SOURCE,
    );
    events.normal(
      claim,
      "Provisioning",
      `External provisioner is provisioning volume for claim "${namespace}/${claim.metadata.name}"`,
      source,
    );
    const volume = store.create({
      apiVersion: "v1",
      kind: "PersistentVolume",
      metadata: {
        name,
        annotations: { "pv.kubernetes.io/provisioned-by": storage["provisioner"] },
        finalizers: [VOLUME],
      },
      spec: {
        capacity: { storage: claim["spec"].resources.requests.storage },
        accessModes: claim["spec"].accessModes,
        persistentVolumeReclaimPolicy: storage["reclaimPolicy"],
        storageClassName: storage.metadata.name,
        volumeMode: claim["spec"].volumeMode,
        csi: {
          driver: storage["provisioner"],
          volumeHandle: `vol-${store.random.hex(17)}`,
          fsType: "ext4",
        },
      },
      status: { phase: "Pending" },
    });
    events.normal(
      claim,
      "ProvisioningSucceeded",
      `Successfully provisioned volume ${name}`,
      source,
    );
    bind(claim, volume);
  }

  function find(claim: Manifest): Manifest | undefined {
    const { volumeName, storageClassName = "", accessModes, resources } = claim["spec"];
    const size = quantity(resources.requests.storage);
    return store
      .list("persistentvolume")
      .filter(({ metadata, spec }) => {
        if (volumeName)
          return (
            metadata.name === volumeName &&
            !spec.claimRef?.uid &&
            (!spec.claimRef || spec.claimRef.name === claim.metadata.name) &&
            quantity(spec.capacity.storage) >= size
          );
        const own =
          spec.claimRef?.name === claim.metadata.name &&
          spec.claimRef.namespace === claim.metadata.namespace &&
          !spec.claimRef.uid;
        return (
          (own || !spec.claimRef) &&
          (spec.storageClassName ?? "") === storageClassName &&
          quantity(spec.capacity.storage) >= size &&
          accessModes.every((m: string) => spec.accessModes.includes(m))
        );
      })
      .toSorted(
        (a, b) => quantity(a["spec"].capacity.storage) - quantity(b["spec"].capacity.storage),
      )[0];
  }

  const defaultClass = (): string | undefined =>
    store.list("storageclass").find((c) => c.metadata.annotations?.[DEFAULT_CLASS] === "true")
      ?.metadata.name;

  /** Why the volume that the claim names cannot be its own. */
  function refuse(claim: Manifest, name: string): void {
    const volume = store.get("persistentvolume", "", name);
    if (!volume) return;
    const { claimRef, capacity } = volume["spec"];
    const why = claimRef
      ? "already bound to a different claim."
      : quantity(capacity.storage) < quantity(claim["spec"].resources.requests.storage)
        ? "requested PV is too small"
        : undefined;
    if (why)
      events.warning(
        claim,
        claimRef ? "FailedBinding" : "VolumeMismatch",
        claimRef ? `volume "${name}" ${why}` : `Cannot bind to requested volume "${name}": ${why}`,
        SOURCE,
      );
  }

  function syncClaim(claim: Manifest, again: (s: number) => void): void {
    const finalizers = (claim.metadata["finalizers"] as string[] | undefined) ?? [];
    if (claim.metadata["deletionTimestamp"]) {
      if (usersOf(claim).length === 0) store.update(without(claim, CLAIM));
      else again(5);
      return;
    }
    const it = finalizers.includes(CLAIM)
      ? claim
      : store.update(withFinalizers(claim, [...finalizers, CLAIM]));
    const { volumeName, storageClassName } = it["spec"];
    const phase = it["status"]?.phase;
    if (phase === "Bound") {
      const volume = store.get("persistentvolume", "", volumeName);
      if (!volume) {
        store.status(it, { ...it["status"], phase: "Lost" });
        events.warning(
          it,
          "ClaimLost",
          "Bound claim has lost its PersistentVolume. Data on the volume is lost!",
          SOURCE,
        );
        return;
      }
      const running = (): Manifest | undefined =>
        usersOf(it).find((p) => p["status"]?.phase === "Running");
      expand(core, it, volume, running, again);
      return;
    }
    if (phase === "Lost") return;
    const volume = find(it);
    if (volume) {
      bind(it, volume);
      return;
    }
    again(15);
    if (volumeName) {
      refuse(it, volumeName);
      return;
    }
    // A default class that came later is given to claims that wait without one.
    const preferred = defaultClass();
    if (storageClassName === undefined && preferred) {
      store.update({ ...it, spec: { ...it["spec"], storageClassName: preferred } });
      return;
    }
    if (!storageClassName) {
      events.normal(
        it,
        "FailedBinding",
        "no persistent volumes available for this claim and no storage class is set",
        SOURCE,
      );
      return;
    }
    const storage = store.get("storageclass", "", storageClassName);
    if (!storage)
      events.warning(
        it,
        "ProvisioningFailed",
        `storageclass.storage.k8s.io "${storageClassName}" not found`,
        SOURCE,
      );
    else if (storage["volumeBindingMode"] === "WaitForFirstConsumer" && usersOf(it).length === 0)
      events.normal(
        it,
        "WaitForFirstConsumer",
        "waiting for first consumer to be created before binding",
        SOURCE,
      );
    else if (storage["provisioner"] !== "kubernetes.io/no-provisioner") provision(it, storage);
  }

  function syncVolume(volume: Manifest): void {
    const { claimRef, persistentVolumeReclaimPolicy } = volume["spec"];
    if (volume.metadata["deletionTimestamp"]) {
      const claim =
        claimRef && store.get("persistentvolumeclaim", claimRef.namespace, claimRef.name);
      if (!claim) store.update(without(volume, VOLUME));
      return;
    }
    // With a name but no uid it is reserved for a claim that is still to come.
    if (!claimRef?.uid) {
      if (volume["status"]?.phase !== "Available") store.status(volume, { phase: "Available" });
      return;
    }
    if (volume["status"]?.phase !== "Bound") return;
    const claim = store.get("persistentvolumeclaim", claimRef.namespace, claimRef.name);
    if (claim && uidOf(claim) === claimRef.uid) return;
    const released = store.status(volume, { phase: "Released" });
    if (persistentVolumeReclaimPolicy === "Delete") remove(store, released);
  }

  return {
    name: SOURCE.component,
    watch({ kind, object, type }, add) {
      if (kind.singular === "persistentvolumeclaim") {
        add(`claim ${keyOf(object)}`);
        if (type === "DELETED" && object["spec"].volumeName)
          add(`volume ${object["spec"].volumeName}`);
      } else if (kind.singular === "persistentvolume") {
        add(`volume ${object.metadata.name}`);
        const { claimRef } = object["spec"];
        if (claimRef) add(`claim ${claimRef.namespace}/${claimRef.name}`);
        else
          for (const c of store.list("persistentvolumeclaim"))
            if (c["status"]?.phase === "Pending") add(`claim ${keyOf(c)}`);
      } else if (kind.singular === "storageclass") {
        for (const c of store.list("persistentvolumeclaim"))
          if (c["status"]?.phase === "Pending") add(`claim ${keyOf(c)}`);
      } else if (kind.singular === "pod" && type !== "MODIFIED")
        for (const v of object["spec"].volumes ?? [])
          if (v.persistentVolumeClaim)
            add(`claim ${object.metadata.namespace}/${v.persistentVolumeClaim.claimName}`);
    },
    sync(key, again) {
      const [what, name = ""] = key.split(" ");
      if (what === "claim") {
        const claim = store.at("persistentvolumeclaim", name);
        if (claim) syncClaim(claim, again);
      } else {
        const volume = store.get("persistentvolume", "", name);
        if (volume) syncVolume(volume);
      }
    },
  };
}

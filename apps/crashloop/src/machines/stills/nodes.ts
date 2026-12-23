import type { Faults } from "./workloads";

export const NODES: Faults = {
  /** One machine of each kind of trouble, and claims that have no disk. */
  nodes: [
    (c) => {
      c.patch("node/node-1", {
        status: { conditions: [{ type: "Ready", status: "False" }] },
      });
      c.patch("node/node-2", { spec: { unschedulable: true } });
      c.patch("node/node-3", {
        spec: { taints: [{ key: "hyperloaf.example/flux-capacitor", effect: "NoSchedule" }] },
      });
      c.apply({
        apiVersion: "v1",
        kind: "PersistentVolumeClaim",
        metadata: { name: "data-accounts-db-1", namespace: "console" },
        spec: {
          accessModes: ["ReadWriteOnce"],
          storageClassName: "turbo",
          resources: { requests: { storage: "20Gi" } },
        },
      });
      // The disk behind one claim is gone, and one claim should go but is in use.
      const lost = c.get("loaf-orbit/persistentvolumeclaim/data-db-0")!["spec"].volumeName;
      c.delete(`persistentvolume/${lost}`);
      c.patch(`persistentvolume/${lost}`, { metadata: { finalizers: null } });
      c.delete("monitoring/persistentvolumeclaim/data-loki-0");
    },
    30,
  ],
};

import { APPS, BASELINE, type Cluster, createCluster } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { areaOf, DOORS, spotOf } from "../building/plan";
import { refOf } from "../cluster/view";
import { claimPicture, PLACES, placeClaims } from "./tanks";

const healthy = (): Cluster => {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  cluster.advance(60);
  return cluster;
};
const claims = (cluster: Cluster) =>
  cluster
    .list("persistentvolumeclaim")
    .map((c) => ({ ref: refOf(c), namespace: c.metadata.namespace! }));

test("places are in the storage room, clear of its doors and spots", () => {
  expect(PLACES.length).toBeGreaterThanOrEqual(28);
  const room = areaOf("storage");
  for (const { x, z } of PLACES) {
    expect(x > room.min[0] + 0.3 && x < room.max[0] - 0.3).toBe(true);
    expect(z > room.min[2] + 0.3 && z < room.max[2] - 0.3).toBe(true);
    for (const d of DOORS.filter((door) => door.between.includes("storage")))
      expect(Math.hypot(x - d.at[0], z - d.at[2])).toBeGreaterThan(1.5);
    for (const name of ["terminal", "shelf", "board"])
      expect(
        Math.hypot(x - spotOf("storage", name).at[0], z - spotOf("storage", name).at[2]),
      ).toBeGreaterThan(1.5);
  }
});

test("claims stand together by namespace and keep their place", () => {
  const all = claims(healthy());
  const first = placeClaims(new Map(), all);
  expect(first.size).toBe(all.length);
  expect(new Set(first.values()).size).toBe(all.length);
  const byPlace = [...first].toSorted((a, b) => a[1] - b[1]).map(([ref]) => ref.split("/")[0]);
  const runs = byPlace.filter((ns, i) => ns !== byPlace[i - 1]);
  expect(runs.length).toBe(new Set(byPlace).size);
  const added = { ref: "console/persistentvolumeclaim/new", namespace: "console" };
  const second = placeClaims(first, [added, ...all.slice(1)]);
  for (const { ref } of all.slice(1)) expect(second.get(ref)).toBe(first.get(ref));
  expect([...first.values()].filter((p) => p !== first.get(all[0]!.ref))).not.toContain(
    second.get(added.ref),
  );
});

test("the healthy claims are bound and as full as measured", () => {
  const cluster = healthy();
  const claim = cluster.get("console/persistentvolumeclaim/data-accounts-db-0")!;
  expect(claimPicture(claim, 0.02)).toMatchObject({
    phase: "bound",
    liquid: 0,
    fast: true,
    size: "20Gi",
    bad: false,
    state: "Bound, 20Gi, 2% full",
  });
  expect(claimPicture(claim)).toMatchObject({ level: null, state: "Bound, 20Gi" });
  expect(claimPicture(claim, 0.85)).toMatchObject({ liquid: 1, bad: false });
  expect(claimPicture(claim, 0.97)).toMatchObject({ liquid: 2, bad: true });
});

test("pending, lost and leaving claims", () => {
  const cluster = healthy();
  cluster.apply({
    apiVersion: "v1",
    kind: "PersistentVolumeClaim",
    metadata: { name: "more", namespace: "console" },
    spec: {
      accessModes: ["ReadWriteOnce"],
      storageClassName: "turbo",
      resources: { requests: { storage: "5Gi" } },
    },
  });
  const db = "console/persistentvolumeclaim/data-accounts-db-0";
  const volume = cluster.get("loaf-orbit/persistentvolumeclaim/data-db-0")!["spec"].volumeName;
  cluster.delete(`persistentvolume/${volume}`);
  // The protection would hold it back for as long as it is in use.
  cluster.patch(`persistentvolume/${volume}`, { metadata: { finalizers: null } });
  cluster.delete(db);
  cluster.advance(10);
  const of = (ref: string) => claimPicture(cluster.get(ref)!, 0.02);
  expect(of("console/persistentvolumeclaim/more")).toMatchObject({
    phase: "pending",
    className: "turbo",
    bad: true,
    state: "Pending, 5Gi, class turbo",
  });
  expect(of("loaf-orbit/persistentvolumeclaim/data-db-0")).toMatchObject({
    phase: "lost",
    bad: true,
  });
  expect(of(db)).toMatchObject({ phase: "terminating", state: "Terminating, 20Gi, 2% full" });
});

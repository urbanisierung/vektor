import { APPS, BASELINE, type Cluster, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { AREAS, DOORS } from "../building/plan";
import { boxes, buildingBoxes } from "../building/solids";
import { createView } from "../cluster/view";
import { createCollider } from "../walk/collide";
import { ALL_HOMES, DEPTH, inRow } from "./places";
import { Seating, type Stand } from "./seating";

function live() {
  const cluster: Cluster = createCluster({ apps: APPS, manifests: BASELINE });
  const view = createView();
  const seating = new Seating(view.get);
  view.onChange((changed, gone) => seating.take(changed, gone));
  let sent = 0;
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds; i++) {
      cluster.advance(1);
      view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(sent) });
      sent = cluster.revision;
    }
  };
  run(1);
  return { cluster, view, seating, run };
}
const pods = (stand: Stand | undefined): string[] =>
  (stand?.seats ?? []).filter((s) => s !== null) as string[];

test("rows are clear of walls, doors and the places where people stand", () => {
  const collider = createCollider(boxes(buildingBoxes()));
  for (const home of ALL_HOMES)
    for (const row of home.rows)
      for (let along = 0; along <= row.length; along += 0.25)
        for (const depth of [-DEPTH / 2, 0, DEPTH / 2]) {
          const [x, y, z] = inRow(home, row, along).point(0, 0, depth);
          const where = `${home.place} ${x.toFixed(1)} ${z.toFixed(1)}`;
          expect(collider.free(x, y, z, 2), where).toBe(true);
          for (const { spots } of AREAS)
            for (const s of spots)
              if (Math.abs(s.at[1] - y) < 1)
                expect(Math.hypot(x - s.at[0], z - s.at[2]), `${where} ${s.name}`).toBeGreaterThan(
                  0.55,
                );
          for (const d of DOORS)
            if (Math.abs(d.at[1] - y) < 1)
              expect(Math.hypot(x - d.at[0], z - d.at[2]), `${where} door`).toBeGreaterThan(1.3);
        }
});

test("every pod of the healthy cluster has a seat, and no two stands overlap", () => {
  const { view, seating, run } = live();
  run(60);
  for (const pod of view.list("pod")) {
    const ref = `${pod.metadata.namespace}/pod/${pod.metadata.name}`;
    expect(seating.seats.has(ref), ref).toBe(true);
  }
  const stands = [...seating.stands.values()];
  for (const [i, a] of stands.entries())
    for (const b of stands.slice(i + 1))
      if (a.room === b.room && Math.abs(a.pose.z - b.pose.z) < 0.1 && a.pose.yaw === b.pose.yaw)
        expect(Math.hypot(a.pose.x - b.pose.x), `${a.ref} ${b.ref}`).toBeGreaterThan(
          (a.width + b.width) / 2,
        );
  const engine = seating.stands.get("loaf-megacorp/statefulset/toast-engine")!;
  expect(pods(engine)).toEqual([0, 1, 2].map((i) => `loaf-megacorp/pod/toast-engine-${i}`));
  expect(pods(seating.stands.get("kube-system/daemonset/cni"))).toHaveLength(6);
  expect(seating.stands.get("platform/statefulset/redis")!.companion?.kind).toBe("fridge");
});

test("more pods get more seats, others keep theirs", () => {
  const { cluster, seating, run } = live();
  run(30);
  const mailer = "console/deployment/mailer";
  const before = pods(seating.stands.get(mailer));
  cluster.patch(mailer, { spec: { replicas: 5 } });
  run(30);
  const after = seating.stands.get(mailer)!;
  expect(pods(after)).toHaveLength(5);
  expect(pods(after)[0]).toBe(before[0]);
  cluster.patch(mailer, { spec: { replicas: 40 } });
  run(30);
  expect(pods(seating.stands.get(mailer))).toHaveLength(10);
});

test("a cabinet stays until its last pod has left", () => {
  const { cluster, seating, run } = live();
  run(30);
  const ref = "console/deployment/console-frontend";
  cluster.delete(ref);
  seating.clean();
  run(1);
  expect(seating.stands.get(ref)?.leaving).toBe(true);
  run(60);
  expect(seating.stands.has(ref)).toBe(false);
  expect(seating.gone.has(ref)).toBe(true);
  // Its place is free again.
  cluster.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "lonely", namespace: "console" },
    spec: { containers: [{ name: "a", image: "busybox", command: ["sleep", "600"] }] },
  } as Manifest);
  run(5);
  expect(pods(seating.stands.get("console/pod/lonely"))).toEqual(["console/pod/lonely"]);
  cluster.delete("console/pod/lonely");
  run(40);
  expect(seating.stands.has("console/pod/lonely")).toBe(false);
});

test("a new customer gets a row in front of the suites", () => {
  const { cluster, seating, run } = live();
  run(30);
  cluster.apply({
    apiVersion: "hyperloaf.example/v1",
    kind: "Loaf",
    metadata: { name: "loaf-newcomer" },
    spec: { plan: "crumb", engines: 1, version: "3.4.1" },
  });
  run(60);
  const engine = seating.stands.get("loaf-newcomer/statefulset/toast-engine");
  expect(pods(engine)).toHaveLength(1);
  expect(engine!.pose.z).toBeLessThan(10);
});

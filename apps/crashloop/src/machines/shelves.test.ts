import { APPS, BASELINE, type Cluster, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { boxes, buildingBoxes } from "../building/solids";
import { createView } from "../cluster/view";
import { createCollider } from "../walk/collide";
import { Seating } from "./seating";
import { itemsOf, SHELF, shelfPlaces, stateOfItem, usesOf } from "./shelves";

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
  run(30);
  const items = () => itemsOf(view.list("configmap"), view.list("secret"), view.list("pod"));
  return { cluster, view, seating, run, items };
}
const restart = (cluster: Cluster, name: string): void => {
  for (const pod of cluster.list("pod", "console"))
    if (pod.metadata.name.startsWith(name)) cluster.delete(`console/pod/${pod.metadata.name}`);
};

test("every way in which a pod names a ConfigMap or Secret counts, optional ones are marked", () => {
  const pod = {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "p", namespace: "n" },
    spec: {
      initContainers: [{ envFrom: [{ secretRef: { name: "a" } }] }],
      containers: [
        {
          env: [{ valueFrom: { configMapKeyRef: { name: "b", key: "k", optional: true } } }],
          envFrom: [{ configMapRef: { name: "c" } }],
        },
      ],
      volumes: [
        { secret: { secretName: "d" } },
        { configMap: { name: "e" } },
        { projected: { sources: [{ configMap: { name: "kube-root-ca.crt" } }] } },
      ],
    },
  } as Manifest;
  expect(usesOf(pod).map((u) => `${u.kind} ${u.name} ${u.optional}`)).toEqual([
    "Secret a false",
    "ConfigMap b true",
    "ConfigMap c false",
    "Secret d false",
    "ConfigMap e false",
  ]);
});

test("healthy: every object stands on the shelf of its namespace with the pods that use it", () => {
  const { items } = live();
  const shelf = items().get("console")!;
  expect(shelf.map((i) => i.name)).toEqual([
    "console-config",
    "accounts-db-admin",
    "console-secrets",
    "console-tls",
    "registry-pull",
  ]);
  const config = shelf[0]!;
  expect(config.missing).toBe(false);
  // Three backends, two billing workers and the mailer.
  expect(config.users).toHaveLength(6);
  expect(stateOfItem(config)).toBe("ConfigMap, 5 keys, used by 6 pods");
  expect([...items().values()].flat().some((i) => i.name === "kube-root-ca.crt")).toBe(false);
  expect(
    items()
      .get("loaf-system")!
      .find((i) => i.name === "loaf-webhook-tls")!.tls,
  ).toBe(true);
});

test("broken: what pods want and is not there is a gap", () => {
  const { cluster, run, items } = live();
  cluster.delete("console/configmap/console-config");
  // Its operator would bring the secret back at once.
  cluster.delete("console/externalsecret/console-secrets");
  cluster.delete("console/secret/console-secrets");
  restart(cluster, "console-backend");
  run(40);
  const missing = items()
    .get("console")!
    .filter((i) => i.missing);
  expect(missing.map((i) => `${i.kind} ${i.name}`)).toEqual([
    "ConfigMap console-config",
    "Secret console-secrets",
  ]);
  expect(missing[0]!.users.length).toBeGreaterThan(0);
  expect(stateOfItem(missing[0]!)).toMatch(/^missing ConfigMap, wanted by \d+ pods?$/);
  // Never a value of a secret.
  expect(JSON.stringify(items().get("console")!.map(stateOfItem))).not.toContain("butter");
});

test("shelves stand at the end of a row, clear of walls and of the cabinets", () => {
  const { seating, items } = live();
  const places = shelfPlaces([...items().keys()], [...seating.stands.values()]);
  expect([...places.keys()].toSorted()).toEqual([...items().keys()].toSorted());
  const collider = createCollider(boxes(buildingBoxes()));
  const stands = [...seating.stands.values()];
  for (const [namespace, { pose }] of places) {
    for (const side of [-SHELF.width / 2, 0, SHELF.width / 2]) {
      const [x, y, z] = pose.point(side, 0, 0);
      expect(collider.free(x, y, z, 2), namespace).toBe(true);
    }
    for (const stand of stands)
      if (Math.abs(stand.pose.z - pose.z) < 0.1 && Math.abs(stand.pose.y - pose.y) < 0.1)
        expect(Math.abs(stand.pose.x - pose.x), `${namespace} ${stand.ref}`).toBeGreaterThan(
          (stand.width + SHELF.width) / 2,
        );
  }
});

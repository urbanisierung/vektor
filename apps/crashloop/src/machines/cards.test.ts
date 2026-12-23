import { APPS, BASELINE, type Cluster, createCluster } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { cardsState, visits } from "./cards";
import { readyPod } from "./fridge";
import { createTraffic, type Traffic } from "./traffic";

const accounts = "console/service/accounts-db";

function live(cause: (c: Cluster) => void) {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  c.hops();
  cause(c);
  const told: Traffic[] = [];
  const step = createTraffic(c, (t) => told.push(t));
  for (let i = 0; i < 60; i++) {
    c.advance(1);
    step();
  }
  return { c, flows: told.flatMap((t) => t.flows) };
}

test("talk to the database pulls drawers", () => {
  const { flows } = live((c) => {
    for (const pod of c.list("pod", "console")) c.delete(`console/pod/${pod.metadata.name}`);
  });
  expect(visits(flows, accounts)).toEqual({ ok: expect.any(Number), failed: 0 });
  expect(visits(flows, accounts).ok).toBeGreaterThan(0);
});

test("a wrong password jams one", () => {
  const { flows } = live((c) => {
    c.patch("console/secret/console-secrets", { data: { DB_PASSWORD: "SHVudGVyMg==" } });
    for (const pod of c.list("pod", "console"))
      if (!pod.metadata.name.startsWith("accounts-db"))
        c.delete(`console/pod/${pod.metadata.name}`);
  });
  expect(visits(flows, accounts).failed).toBeGreaterThan(0);
});

test("no ready pod: everything shut, lamp off", () => {
  const { c } = live((it) =>
    it.patch("console/statefulset/accounts-db", { spec: { replicas: 0 } }),
  );
  const view = { get: (ref: string) => c.get(ref) };
  const pod = readyPod(view, { seats: ["console/pod/accounts-db-0"] });
  expect(cardsState(pod, 0)).toEqual({ lamp: "off", open: false });
  const up = live(() => {}).c.get("console/pod/accounts-db-0");
  expect(cardsState(up, 0)).toEqual({ lamp: "good", open: true });
  expect(cardsState(up, 2)).toEqual({ lamp: "bad", open: true });
});

import { APPS, BASELINE, type Cluster, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { createView } from "../cluster/view";
import type { Leg } from "./traffic";
import { gatesOf, refusedAt, stateOfGate } from "./turnstiles";

const policy = (name: string, spec: object): Manifest =>
  ({
    apiVersion: "networking.k8s.io/v1",
    kind: "NetworkPolicy",
    metadata: { name, namespace: "console" },
    spec,
  }) as Manifest;

function live(...policies: Manifest[]) {
  const cluster: Cluster = createCluster({ apps: APPS, manifests: BASELINE });
  for (const p of policies) cluster.apply(p);
  cluster.advance(60);
  const view = createView();
  view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(0) });
  return { view, gates: gatesOf(view.list("networkpolicy"), view.list("pod")) };
}
const backend = { matchLabels: { app: "console-backend" } };

test("healthy: a policy with rules lets through, and guards the pods it selects", () => {
  const { gates } = live(
    policy("backend-in", {
      podSelector: backend,
      ingress: [{ from: [{ podSelector: { matchLabels: { app: "console-frontend" } } }] }],
    }),
  );
  const gate = gates.find((g) => g.name === "backend-in")!;
  expect(gate).toMatchObject({ ingress: true, egress: false, denies: false, everything: false });
  expect(gate.pods).toHaveLength(3);
  expect(stateOfGate(gate)).toBe("ingress rules, 3 pods");
});

test("broken: deny all, and the knock when a connection is refused", () => {
  const { view, gates } = live(
    policy("deny-backend", { podSelector: backend, policyTypes: ["Ingress"] }),
    policy("deny-all", { podSelector: {}, policyTypes: ["Ingress", "Egress"] }),
  );
  const gate = gates.find((g) => g.name === "deny-backend")!;
  expect(gate.denies).toBe(true);
  expect(stateOfGate(gate)).toBe("denies all ingress, 3 pods");
  const all = gates.find((g) => g.name === "deny-all")!;
  expect(all).toMatchObject({ everything: true, denies: true, ingress: true, egress: true });
  expect(stateOfGate(all)).toMatch(/^denies all ingress and egress, \d+ pods$/);

  const refused: Leg = {
    from: "console/pod/x",
    via: "console/service/console-backend",
    to: null,
    ok: false,
  };
  expect(refusedAt(gate, refused, view.get)).toBe(true);
  expect(refusedAt(gate, { ...refused, ok: true }, view.get)).toBe(false);
  expect(refusedAt(gate, { ...refused, via: "console/service/accounts-db" }, view.get)).toBe(false);
});

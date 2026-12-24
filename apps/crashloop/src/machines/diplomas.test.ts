import { APPS, BASELINE, type Cluster, createCluster, type Manifest, START } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { createView } from "../cluster/view";
import { dateText, FRAMES, frameAt, papersOf, stateOfPaper } from "./diplomas";

const DAY = 86_400_000;
const crd: Manifest = {
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: "certificates.cert-manager.io" },
  spec: {
    group: "cert-manager.io",
    scope: "Namespaced",
    names: { plural: "certificates", singular: "certificate", kind: "Certificate" },
    versions: [
      {
        name: "v1",
        served: true,
        storage: true,
        schema: {
          openAPIV3Schema: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
        },
      },
    ],
  },
};
const certificate = (name: string, days: number | null, ready = "True"): Manifest => ({
  apiVersion: "cert-manager.io/v1",
  kind: "Certificate",
  metadata: { name, namespace: "console" },
  spec: { secretName: `${name}-tls`, dnsNames: [`${name}.hyperloaf.example`] },
  status: {
    ...(days !== null && { notAfter: new Date(START + days * DAY).toISOString() }),
    conditions: [{ type: "Ready", status: ready }],
  },
});

function live(...objects: Manifest[]) {
  const cluster: Cluster = createCluster({ apps: APPS, manifests: BASELINE });
  for (const o of objects) cluster.apply(o);
  cluster.advance(2);
  const view = createView();
  view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(0) });
  return papersOf(view.list("certificate"), view.list("secret"), START + view.now * 1000);
}

test("healthy: every Certificate has a date, a TLS Secret on its own gets a diploma without", () => {
  const papers = live();
  expect(papers.filter((p) => p.kind === "Certificate")).toHaveLength(7);
  expect(papers.every((p) => p.status === "good")).toBe(true);
  expect(papers.filter((p) => p.kind === "Secret")).toMatchObject([
    { name: "hyperloaf-ca", namespace: "cert-manager", until: "" },
  ]);
});

test("broken: expired, expiring and not ready certificates look like it", () => {
  const papers = live(
    crd,
    certificate("fine", 90),
    certificate("soon", 3),
    certificate("old", -1),
    certificate("stuck", null, "False"),
    {
      apiVersion: "v1",
      kind: "Secret",
      type: "kubernetes.io/tls",
      metadata: { name: "fine-tls", namespace: "console" },
    },
  );
  const of = (name: string) => papers.find((p) => p.name === name)!;
  expect(of("fine").status).toBe("good");
  expect(of("soon").status).toBe("soon");
  expect(of("old").status).toBe("expired");
  expect(of("stuck")).toMatchObject({ status: "notready", until: "" });
  expect(of("fine").domain).toBe("fine.hyperloaf.example");
  // The Secret of a Certificate is the same diploma.
  expect(papers.some((p) => p.name === "fine-tls")).toBe(false);
  expect(stateOfPaper(of("old"))).toMatch(/^expired, valid until \d+ [A-Z]{3} \d{4}$/);
  expect(stateOfPaper(of("stuck"))).toBe("not ready");
});

test("dates are written out", () => {
  expect(dateText("2027-03-12T08:00:00Z")).toBe("12 MAR 2027");
  expect(dateText(undefined)).toBe("");
});

test("frames hang on the north wall, beside the board", () => {
  for (let i = 0; i < FRAMES; i++) {
    const [x, y] = frameAt(i);
    expect(x - 0.32).toBeGreaterThanOrEqual(11);
    expect(x + 0.32).toBeLessThanOrEqual(18.5);
    expect(x + 0.32 <= 14 || x - 0.32 >= 15.2, String(x)).toBe(true);
    expect(y - 0.2).toBeGreaterThanOrEqual(1.3);
    expect(y + 0.2).toBeLessThanOrEqual(2.1);
  }
});

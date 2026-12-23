import { expect, test } from "vite-plus/test";
import { unknownFields } from "../server/strict";
import { Kinds } from "../store/kinds";
import { Store } from "../store/store";
import { baseline, kubectl, small } from "../testing";
import { Random } from "../util/random";
import { loadSchemas } from "./schemas";

test("everything in the baseline passes field validation", async () => {
  await loadSchemas();
  const cluster = baseline();
  cluster.advance(60);
  const store = new Store(new Random(1));
  for (const crd of cluster.list("customresourcedefinition")) store.create(crd);
  const found: string[] = [];
  for (const kind of new Kinds().all())
    for (const o of cluster.list(kind.singular))
      for (const f of unknownFields(store, kind, o)) found.push(`${kind.singular} ${f}`);
  expect([...new Set(found)]).toEqual([]);
});

const CRD = {
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: "ovens.hyperloaf.example" },
  spec: {
    group: "hyperloaf.example",
    scope: "Namespaced",
    names: { plural: "ovens", singular: "oven", kind: "Oven" },
    versions: [
      {
        name: "v1",
        served: true,
        storage: true,
        schema: {
          openAPIV3Schema: {
            type: "object",
            properties: {
              spec: {
                type: "object",
                properties: { degrees: { type: "integer", description: "How hot." } },
              },
            },
          },
        },
      },
    ],
  },
};

test("explain, of built-in and custom kinds", async () => {
  const cluster = small(CRD);
  cluster.advance(2);
  const top = await kubectl(cluster, "explain deploy");
  expect(top.out).toContain("GROUP:      apps\nKIND:       Deployment\nVERSION:    v1\n");
  expect(top.out).toContain("Deployment enables declarative updates for Pods and ReplicaSets.");
  expect(top.out).toContain("  spec\t<DeploymentSpec> -required-");
  const deep = await kubectl(cluster, "explain pod.spec.containers.livenessProbe");
  expect(deep.out).toContain("FIELD: livenessProbe <Probe>");
  expect(deep.out).toContain("  initialDelaySeconds\t<integer>");
  const all = await kubectl(cluster, "explain svc.spec --recursive");
  expect(all.out).toContain("  ports\t<[]ServicePort>\n    appProtocol\t<string>");
  const own = await kubectl(cluster, "explain ovens.spec");
  expect(own.out).toContain("degrees\t<integer>\n    How hot.");
});

test("strict field validation", async () => {
  const cluster = small(CRD);
  cluster.advance(2);
  const manifest = `apiVersion: apps/v1
kind: Deployment
metadata: {name: web}
spec:
  replica: 3
  selector: {matchLabels: {app: web}}
  template:
    metadata: {labels: {app: web}}
    spec: {containers: [{name: web, image: nginx, imagee: x}]}
`;
  const files = {
    "d.yaml": manifest,
    "o.yaml":
      "apiVersion: hyperloaf.example/v1\nkind: Oven\nmetadata: {name: a}\nspec: {degres: 1}\n",
  };
  const bad = await kubectl(cluster, "create -f d.yaml", { files });
  expect(bad.out).toBe(
    'Error from server (BadRequest): error when creating "d.yaml": Deployment in version "v1" cannot be handled as a Deployment: strict decoding error: unknown field "spec.replica", unknown field "spec.template.spec.containers[0].imagee"\n',
  );
  const oven = await kubectl(cluster, "apply -f o.yaml", { files });
  expect(oven.out).toContain('strict decoding error: unknown field "spec.degres"');
  const warned = await kubectl(cluster, "create -f d.yaml --validate=warn", { files });
  expect(warned.out).toContain('Warning: unknown field "spec.replica"');
  expect(warned.out).toContain("deployment.apps/web created");
  const patched = await kubectl(cluster, [
    "patch",
    "deploy",
    "web",
    "-p",
    '{"spec":{"replica":2}}',
  ]);
  // `patch` asks for no validation: the server warns, and the field is gone.
  expect(patched.out).toContain('Warning: unknown field "spec.replica"');
  expect(patched.out).toContain("(no change)");
});

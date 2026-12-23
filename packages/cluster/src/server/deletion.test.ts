import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

test("a Loaf waits for its operator, and so does the definition of all Loafs", async () => {
  const c = baseline();
  c.advance(60);
  c.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 0 } });
  c.advance(40);
  let r = await kubectl(c, "delete loaf loaf-grandma --wait=false");
  expect(r.out).toContain('"loaf-grandma" deleted');
  c.advance(60);
  expect(c.get("loaf/loaf-grandma")!.metadata["deletionTimestamp"]).toBeDefined();
  expect(c.get("namespace/loaf-grandma")!["status"].phase).toBe("Active");
  // Without the webhooks, which have no server either.
  await kubectl(c, "delete validatingwebhookconfiguration loaf-operator");
  await kubectl(c, "delete mutatingwebhookconfiguration loaf-operator");
  r = await kubectl(c, [
    "patch",
    "loaf",
    "loaf-grandma",
    "--type=json",
    "-p",
    '[{"op":"add","path":"/metadata/finalizers/-","value":"example.com/me"}]',
  ]);
  expect(r.out).toContain("no new finalizers can be added if the object is being deleted");

  r = await kubectl(c, "delete crd loaves.hyperloaf.example --wait=false");
  c.advance(10);
  r = await kubectl(c, "get crd loaves.hyperloaf.example -o yaml");
  expect(r.out).toContain("customresourcecleanup.apiextensions.k8s.io");
  expect(r.out).toContain("InstanceDeletionInProgress");
  expect(c.list("loaf").map((o) => o.metadata.name)).toEqual([
    "loaf-grandma",
    "loaf-megacorp",
    "loaf-orbit",
  ]);

  c.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 1 } });
  c.advance(180);
  expect(c.list("loaf")).toEqual([]);
  expect(c.get("namespace/loaf-grandma")).toBeUndefined();
  expect(c.get("customresourcedefinition/loaves.hyperloaf.example")).toBeUndefined();
});

test("a namespace that cannot end, and an API that nobody serves", async () => {
  const c = baseline();
  c.advance(60);
  let r = await kubectl(c, "get apiservices");
  expect(r.out).toMatch(/v1beta1\.metrics\.k8s\.io\s+kube-system\/metrics-server\s+True/);
  c.patch("kube-system/deployment/metrics-server", { spec: { replicas: 0 } });
  c.advance(60);
  r = await kubectl(c, "get apiservice v1beta1.metrics.k8s.io");
  expect(r.out).toContain("False (MissingEndpoints)");
  r = await kubectl(c, "get --raw /apis/metrics.k8s.io/v1beta1");
  expect(r.out).toContain(
    "Error from server (ServiceUnavailable): the server is currently unable to handle the request",
  );
  expect((await kubectl(c, "top pods -n console")).out).toContain(
    "error: Metrics API not available",
  );

  await kubectl(c, "create namespace doomed");
  await kubectl(c, "create configmap keep -n doomed");
  await kubectl(c, [
    "patch",
    "configmap",
    "keep",
    "-n",
    "doomed",
    "-p",
    '{"metadata":{"finalizers":["example.com/keep"]}}',
  ]);
  r = await kubectl(c, "delete namespace doomed --wait=false");
  c.advance(20);
  r = await kubectl(c, "get namespace doomed -o yaml");
  expect(r.out).toContain("Discovery failed for some groups, 1 failing");
  expect(r.out).toContain("Some resources are remaining: configmaps has 1 resource instances");
  expect(r.out).toContain("finalizers remaining: example.com/keep");
  await kubectl(c, [
    "patch",
    "configmap",
    "keep",
    "-n",
    "doomed",
    "-p",
    '{"metadata":{"finalizers":null}}',
  ]);
  c.advance(20);
  expect(c.get("namespace/doomed")).toBeDefined();
  c.patch("kube-system/deployment/metrics-server", { spec: { replicas: 1 } });
  c.advance(60);
  expect(c.get("namespace/doomed")).toBeUndefined();
});

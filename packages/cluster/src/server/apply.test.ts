import { expect, test } from "vite-plus/test";
import { kubectl, small } from "../testing";

const web = (spec: string, labels = ""): string => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  labels: {app: web${labels}}
spec:
${spec}
  selector: {matchLabels: {app: web}}
  template:
    metadata: {labels: {app: web}}
    spec:
      containers:
      - name: nginx
        image: nginx:1.29
`;

test("server-side apply knows who said what", async () => {
  const c = small();
  const run = async (line: string, text = ""): Promise<string> =>
    (await kubectl(c, line, { files: { "w.yaml": text } })).out;
  expect(await run("apply -f w.yaml", web("  replicas: 2"))).toContain("created");
  let out = await run("get deploy web -o yaml");
  expect(out).not.toContain("managedFields");
  out = await run("get deploy web -o yaml --show-managed-fields");
  expect(out).toContain("manager: kubectl-client-side-apply");
  expect(out).toContain('k:{"name":"nginx"}:');

  out = await run("apply --server-side -f w.yaml", web("  replicas: 3", ", team: a"));
  expect(out).toContain(
    'error: Apply failed with 1 conflict: conflict with "kubectl-client-side-apply" using apps/v1: .spec.replicas\nPlease review the fields above',
  );
  out = await run(
    "apply --server-side --force-conflicts -f w.yaml",
    web("  replicas: 3", ", team: a"),
  );
  expect(out).toContain("deployment.apps/web serverside-applied");
  expect(c.get("default/deployment/web")!["spec"].replicas).toBe(3);
  expect(c.get("default/deployment/web")!.metadata.labels).toEqual({ app: "web", team: "a" });

  // Another manager, and a field that is given up.
  out = await run("scale deploy web --replicas=5");
  out = await run("apply --server-side -f w.yaml", web("  replicas: 3", ", team: a"));
  expect(out).toContain(
    'conflict with "kubectl" with subresource "scale" using apps/v1: .spec.replicas',
  );
  out = await run("apply --server-side -f w.yaml", web("  minReadySeconds: 1"));
  expect(out).toContain("serverside-applied");
  expect(c.get("default/deployment/web")!.metadata.labels).toEqual({ app: "web" });
  expect(c.get("default/deployment/web")!["spec"].replicas).toBe(5);

  out = await run("apply --server-side --field-manager=ci -f w.yaml", web("  minReadySeconds: 2"));
  expect(out).toContain('conflict with "kubectl": .spec.minReadySeconds');
});

test("an object that nobody has been recorded for", async () => {
  const c = small({
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: { name: "old", namespace: "default" },
    data: { a: "1", b: "2" },
  });
  const text = "apiVersion: v1\nkind: ConfigMap\nmetadata: {name: old}\ndata: {a: '9'}\n";
  const out = await kubectl(c, "apply --server-side -f c.yaml", { files: { "c.yaml": text } });
  expect(out.out).toContain('conflict with "before-first-apply" using v1: .data.a');
});

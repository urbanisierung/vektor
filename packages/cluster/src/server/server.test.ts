import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { baseline, kubectl, small } from "../testing";

const POD = `apiVersion: v1
kind: Pod
metadata: { name: web, labels: { app: web } }
spec: { containers: [{ name: nginx, image: "nginx:1.29", ports: [{ containerPort: 80 }] }] }
`;

async function ask(
  cluster: Cluster,
  method: string,
  uri: string,
  body?: object,
  user = "admin",
  type = "application/json",
) {
  const reply = await cluster.request(
    method,
    uri,
    { authorization: `Bearer ${user}`, "content-type": type },
    body ? JSON.stringify(body) : "",
  );
  return { status: reply.status, body: JSON.parse((await reply.body.next()) ?? "null") };
}

test("apply, get, wide, yaml, delete", async () => {
  const c = small();
  const files = { "pod.yaml": POD };
  expect((await kubectl(c, "apply -f pod.yaml", { files })).out).toBe("pod/web created\n");
  expect((await kubectl(c, "apply -f pod.yaml", { files })).out).toBe("pod/web unchanged\n");
  expect((await kubectl(c, "get pods")).out).toBe(
    "NAME   READY   STATUS    RESTARTS   AGE\nweb    0/1     Pending   0          0s\n",
  );
  c.advance(10);
  expect((await kubectl(c, "get po web -o wide")).out).toMatch(
    /^NAME +READY +STATUS +RESTARTS +AGE +IP +NODE +NOMINATED NODE +READINESS GATES\nweb +1\/1 +Running +0 +10s +10\.244\.\d\.\d+ +node-\d +<none> +<none>\n$/,
  );
  expect((await kubectl(c, "get pod web -o jsonpath={.status.phase}")).out).toBe("Running");
  expect((await kubectl(c, "delete pod web", { flow: true })).out).toContain('pod "web" deleted');
  expect((await kubectl(c, "get pods")).out).toBe("No resources found in default namespace.\n");
});

test("genuine errors", async () => {
  const c = small();
  const cases: [string, string][] = [
    ["get pots", `error: the server doesn't have a resource type "pots"\n`],
    ["get pod nope", `Error from server (NotFound): pods "nope" not found\n`],
    ["get deploy nope", `Error from server (NotFound): deployments.apps "nope" not found\n`],
    ["get pods -l a=(", "unable to parse requirement: a=("],
  ];
  for (const [line, out] of cases) expect((await kubectl(c, line)).out, line).toContain(out);
  const bad = POD.replace("name: web,", "name: Web,");
  expect((await kubectl(c, "apply -f a.yaml", { files: { "a.yaml": bad } })).out).toContain(
    `The Pod "Web" is invalid: metadata.name: Invalid value: "Web": a lowercase RFC 1123 subdomain`,
  );
  const away = await kubectl(c, "apply -n nowhere -f a.yaml", { files: { "a.yaml": POD } });
  expect(away.out).toContain('namespaces "nowhere" not found');
});

test("a write with an old resourceVersion is a conflict", async () => {
  const c = small();
  c.apply({
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: { name: "x", namespace: "default" },
    data: {},
  });
  const path = "/api/v1/namespaces/default/configmaps/x";
  const { body: old } = await ask(c, "GET", path);
  expect((await ask(c, "PUT", path, { ...old, data: { a: "1" } })).status).toBe(200);
  const { status, body } = await ask(c, "PUT", path, { ...old, data: { a: "2" } });
  expect(status).toBe(409);
  expect(body).toMatchObject({ reason: "Conflict", details: { name: "x", kind: "configmaps" } });
  expect(body.message).toContain(
    "the object has been modified; please apply your changes to the latest version",
  );
});

test("patches, scale, server-side apply, dry run", async () => {
  const c = small();
  const path = "/apis/apps/v1/namespaces/default/deployments/web";
  const deployment = {
    metadata: { name: "web" },
    spec: {
      selector: { matchLabels: { app: "web" } },
      template: {
        metadata: { labels: { app: "web" } },
        spec: { containers: [{ name: "a", image: "nginx:1" }] },
      },
    },
  };
  expect((await ask(c, "POST", path.replace("/web", "?dryRun=All"), deployment)).status).toBe(201);
  expect(c.get("default/deployment/web")).toBeUndefined();
  await ask(c, "POST", path.replace("/web", ""), deployment);
  await ask(
    c,
    "PATCH",
    `${path}/scale`,
    { spec: { replicas: 3 } },
    "admin",
    "application/merge-patch+json",
  );
  expect(c.get("default/deployment/web")!["spec"].replicas).toBe(3);
  const set = { spec: { template: { spec: { containers: [{ name: "a", image: "nginx:2" }] } } } };
  await ask(c, "PATCH", path, set, "admin", "application/strategic-merge-patch+json");
  expect(c.get("default/deployment/web")!["spec"].template.spec.containers).toMatchObject([
    { name: "a", image: "nginx:2", imagePullPolicy: "IfNotPresent" },
  ]);
  const moved = await ask(
    c,
    "PATCH",
    path,
    { spec: { selector: { matchLabels: { app: "b" } } } },
    "admin",
    "application/merge-patch+json",
  );
  expect(moved.status).toBe(422);
  expect(moved.body.message).toContain('Deployment.apps "web" is invalid: ');
  expect(moved.body.message).toContain("field is immutable");
  const cm = { apiVersion: "v1", kind: "ConfigMap", metadata: { name: "ssa" }, data: { a: "1" } };
  const at = "/api/v1/namespaces/default/configmaps/ssa?fieldManager=kubectl";
  expect((await ask(c, "PATCH", at, cm, "admin", "application/apply-patch+yaml")).status).toBe(201);
  expect((await ask(c, "PATCH", at, cm, "admin", "application/apply-patch+yaml")).status).toBe(200);
});

test("watch: get -w follows a pod until Ctrl-C", async () => {
  const c = small();
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "web", namespace: "default" },
    spec: { containers: [{ name: "a", image: "nginx:1" }] },
  });
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 1500);
  const { code, out } = await kubectl(c, "get pods -w", { flow: true, signal: stop.signal });
  expect(code).toBe(130);
  expect(out).toMatch(/web +0\/1 +ContainerCreating[^]*web +1\/1 +Running/);
});

test("lists in parts", async () => {
  const c = small();
  for (const n of ["a", "b", "c"])
    c.apply({ apiVersion: "v1", kind: "Secret", metadata: { name: n, namespace: "default" } });
  const uri = "/api/v1/namespaces/default/secrets?limit=2";
  const { body: first } = await ask(c, "GET", uri);
  expect(first).toMatchObject({ kind: "SecretList", metadata: { remainingItemCount: 1 } });
  const { body: rest } = await ask(c, "GET", `${uri}&continue=${first.metadata.continue}`);
  expect(rest.items.map((o: { metadata: { name: string } }) => o.metadata.name)).toEqual(["c"]);
});

test("a CustomResourceDefinition brings a kind with its columns", async () => {
  const c = small();
  c.apply({
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: "donuts.x.example" },
    spec: {
      group: "x.example",
      scope: "Namespaced",
      names: { plural: "donuts", singular: "donut", kind: "Donut", shortNames: ["dn"] },
      versions: [
        {
          name: "v1",
          served: true,
          storage: true,
          additionalPrinterColumns: [
            { name: "Eaten By", type: "string", jsonPath: ".spec.eatenBy" },
          ],
        },
      ],
    },
  });
  const files = {
    "d.yaml":
      "apiVersion: x.example/v1\nkind: Donut\nmetadata: { name: last }\nspec: { eatenBy: kevin }\n",
  };
  expect((await kubectl(c, "apply -f d.yaml", { files })).out).toBe(
    "donut.x.example/last created\n",
  );
  expect((await kubectl(c, "get dn")).out).toBe("NAME   EATEN BY\nlast   kevin\n");
  expect(
    (await kubectl(c, 'patch donut last --type merge -p {"spec":{"eatenBy":"you"}}')).out,
  ).toContain("patched");
  c.delete("customresourcedefinition/donuts.x.example");
  expect(c.list("donut")).toEqual([]);
});

const binding = (role: string) => ({
  apiVersion: "rbac.authorization.k8s.io/v1",
  kind: "RoleBinding",
  metadata: { name: role, namespace: "default" },
  roleRef: { kind: "ClusterRole", name: role },
  subjects: [
    { kind: "User", name: "kim" },
    { kind: "ServiceAccount", name: "default", namespace: "default" },
  ],
});

test("RBAC", async () => {
  const c = small();
  const kim = { user: "kim" };
  expect((await kubectl(c, "get pods", kim)).out).toBe(
    'Error from server (Forbidden): pods is forbidden: User "kim" cannot list resource "pods" in API group "" in the namespace "default"\n',
  );
  expect((await kubectl(c, "get nodes", kim)).out).toContain(
    'nodes is forbidden: User "kim" cannot list resource "nodes" in API group "" at the cluster scope',
  );
  c.apply(binding("view"));
  expect((await kubectl(c, "get pods", kim)).code).toBe(0);
  expect((await kubectl(c, "get secrets", kim)).out).toContain('cannot list resource "secrets"');
  expect(
    (await kubectl(c, "get pods", { user: "system:serviceaccount:default:default" })).code,
  ).toBe(0);
  expect((await kubectl(c, "get pods --as=joe")).out).toContain('User "joe" cannot list');
  const can = (verb: string, resource: string) =>
    ask(
      c,
      "POST",
      "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      { spec: { resourceAttributes: { verb, resource, namespace: "default" } } },
      "kim",
    );
  expect((await can("get", "pods")).body.status.allowed).toBe(true);
  expect((await can("delete", "pods")).body.status.allowed).toBe(false);
  c.apply(binding("nobody-made-this"));
  expect((await kubectl(c, "get secrets", kim)).out).toContain(
    'RBAC: clusterrole.rbac.authorization.k8s.io "nobody-made-this" not found',
  );
});

const quotaPod = (name: string, memory?: string) => ({
  metadata: { name },
  spec: {
    containers: [
      { name: "a", image: "nginx", ...(memory && { resources: { requests: { memory } } }) },
    ],
  },
});

test("a quota turns down what is too much", async () => {
  const c = small({
    apiVersion: "v1",
    kind: "ResourceQuota",
    metadata: { name: "q", namespace: "default" },
    spec: { hard: { pods: "1", "requests.memory": "1Gi" } },
  });
  const post = async (o: object) =>
    (await ask(c, "POST", "/api/v1/namespaces/default/pods", o)).body.message;
  expect(await post(quotaPod("a"))).toContain(
    'pods "a" is forbidden: failed quota: q: must specify requests.memory for: a',
  );
  expect(await post(quotaPod("a", "2Gi"))).toContain(
    "exceeded quota: q, requested: requests.memory=2Gi, used: requests.memory=0, limited: requests.memory=1Gi",
  );
  expect(await post(quotaPod("a", "512Mi"))).toBeUndefined();
  expect(await post(quotaPod("b", "1Mi"))).toContain(
    "exceeded quota: q, requested: pods=1, used: pods=1, limited: pods=1",
  );
});

test("eviction respects a disruption budget", async () => {
  const c = small();
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "web", namespace: "default", labels: { app: "web" } },
    spec: { containers: [{ name: "a", image: "nginx" }] },
  });
  c.apply({
    apiVersion: "policy/v1",
    kind: "PodDisruptionBudget",
    metadata: { name: "web", namespace: "default" },
    spec: { minAvailable: 1, selector: { matchLabels: { app: "web" } } },
  });
  c.advance(10);
  const { status, body } = await ask(c, "POST", "/api/v1/namespaces/default/pods/web/eviction", {});
  expect(status).toBe(429);
  expect(body.message).toBe("Cannot evict pod as it would violate the pod's disruption budget.");
  c.patch("default/poddisruptionbudget/web", { spec: { minAvailable: 0 } });
  expect((await ask(c, "POST", "/api/v1/namespaces/default/pods/web/eviction", {})).status).toBe(
    201,
  );
});

test("version, health and what is not there", async () => {
  const c = small();
  expect((await ask(c, "GET", "/version")).body.gitVersion).toBe("v1.38.0");
  expect((await ask(c, "GET", "/apis/nope.example/v1")).status).toBe(404);
  const plain = await ask(c, "GET", "/apis/apps/v1");
  expect(
    plain.body.resources.find((r: { name: string }) => r.name === "deployments"),
  ).toMatchObject({ kind: "Deployment", shortNames: ["deploy"] });
});

test("certificate signing requests exist, and nobody has asked", async () => {
  const { code, out } = await kubectl(baseline(), "get csr");
  expect(out).toContain("No resources found");
  expect(code).toBe(0);
});

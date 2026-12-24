import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

const MAILER = "registry.hyperloaf.example/hyperloaf/mailer";
const events = async (c: ReturnType<typeof baseline>) =>
  c
    .list("event", "console")
    .map((e) => e["message"])
    .join("\n");
const fresh = (tag: string) => `set image deployment/mailer -n console mailer=${MAILER}:${tag}`;

test("the kubelet pulls our images: login, tags, and a registry that is away", async () => {
  const c = baseline();
  c.advance(60);
  expect(await events(c)).not.toContain('Pulling image "registry');
  expect(c.get("console/pod/" + c.list("pod", "console")[0]!.metadata.name)!["spec"]).toMatchObject(
    { imagePullSecrets: [{ name: "registry-pull" }] },
  );

  await kubectl(c, fresh("1.18.0"));
  c.advance(20);
  expect(await events(c)).toContain(`${MAILER}:1.18.0: not found`);

  await kubectl(c, "delete secret registry-pull -n console");
  await kubectl(c, fresh("1.19.6"));
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "toast", namespace: "console" },
    spec: {
      imagePullSecrets: [{ name: "gone" }],
      containers: [{ name: "a", image: `${MAILER}:1.19.7`, imagePullPolicy: "Always" }],
    },
  });
  c.advance(20);
  const shown = (await kubectl(c, "describe pod toast -n console")).out;
  expect(shown).toContain("FailedToRetrieveImagePullSecret");
  expect(shown).toContain("Unable to retrieve some image pull secrets (gone)");
  expect(shown).toContain(
    "failed to authorize: failed to fetch anonymous token: unexpected status from GET request to https://registry.hyperloaf.example/auth/token?scope=repository%3Ahyperloaf%2Fmailer%3Apull&service=registry.hyperloaf.example: 401 Unauthorized",
  );

  await kubectl(c, "scale statefulset registry -n platform --replicas=0");
  c.advance(90);
  expect((await kubectl(c, "describe pod toast -n console")).out).toContain(
    "dial tcp 10.0.0.50:443: connect: connection refused",
  );
});

test("the HTTP API, pushes, a full disk, and Docker Hub's limit", async () => {
  const c = baseline();
  c.advance(60);
  const call = (method: string, path: string, password = "winter-crumb-26") => {
    const reply = c.dial("platform/pod/registry-0", "localhost", 5000, {
      protocol: "http",
      method,
      path,
      headers: password ? { authorization: `Basic ${btoa(`robot:${password}`)}` } : {},
    });
    if (reply.error !== undefined) throw new Error(reply.error);
    return reply;
  };
  expect(call("GET", "/v2/", "").headers?.["www-authenticate"]).toBe(
    'Basic realm="Registry Realm"',
  );
  expect(call("GET", "/v2/_catalog").body).toContain("hyperloaf/toast-engine");
  expect(call("GET", "/v2/hyperloaf/mailer/tags/list").body).not.toContain("1.18.0");
  expect(call("HEAD", "/v2/hyperloaf/mailer/manifests/2.0.0").status).toBe(404);
  expect(call("PUT", "/v2/hyperloaf/mailer/manifests/2.0.0").status).toBe(201);
  await kubectl(c, fresh("2.0.0"));
  c.advance(30);
  expect((await kubectl(c, "get pods -n console -l app=mailer")).out).toMatch(/1\/1 +Running/);

  c.exec(
    "platform/pod/registry-0",
    undefined,
    ["dd", "if=/dev/zero", "of=/var/lib/registry/fill", "bs=1M"],
    "",
  );
  c.advance(1);
  expect(call("PUT", "/v2/hyperloaf/mailer/manifests/2.0.1").status).toBe(500);
  expect(call("HEAD", "/v2/hyperloaf/mailer/manifests/2.0.0").status).toBe(200);

  for (const node of c.list("node"))
    await kubectl(
      c,
      `annotate node ${node.metadata.name} hyperloaf.example/docker-io=rate-limited`,
    );
  await kubectl(c, "run look --image=nginx:1.29");
  c.advance(20);
  expect((await kubectl(c, "describe pod look")).out).toContain(
    "429 Too Many Requests - Server message: toomanyrequests: You have reached your unauthenticated pull rate limit",
  );
  const sh = await kubectl(c, ["exec", "-n", "loaf-system", "deploy/loaf-operator", "--", "sh"]);
  expect(sh.out).toContain('exec: "sh": executable file not found in $PATH');
});

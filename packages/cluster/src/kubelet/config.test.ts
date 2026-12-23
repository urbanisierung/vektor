import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "../api";
import { kubectl, small } from "../testing";

const pod: Manifest = {
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "web", namespace: "default" },
  spec: {
    containers: [
      {
        name: "a",
        image: "busybox:1",
        command: ["sleep", "infinity"],
        envFrom: [{ prefix: "APP_", configMapRef: { name: "conf" } }],
        volumeMounts: [
          { name: "v", mountPath: "/etc/conf" },
          { name: "v", mountPath: "/etc/one", subPath: "mode" },
        ],
      },
    ],
    volumes: [{ name: "v", configMap: { name: "conf" } }],
  },
};
const run = async (c: Cluster, line: string) => (await kubectl(c, line)).out;

test("env stays, files follow, a subPath never, immutable is forever", async () => {
  const c = small();
  expect(await run(c, "create configmap conf --from-literal=mode=old --from-literal=a.b=1")).toBe(
    "configmap/conf created\n",
  );
  c.apply(pod);
  c.advance(20);
  await kubectl(c, [
    "patch",
    "cm",
    "conf",
    "-p",
    '{"data":{"mode":"new"},"binaryData":{"bin":"aGk="}}',
  ]);
  c.advance(30);
  expect(await run(c, "exec web -- printenv APP_mode APP_a.b")).toContain("old");
  expect(await run(c, "exec web -- cat /etc/conf/mode /etc/conf/bin /etc/one")).toBe("newhiold");
  await kubectl(c, ["patch", "cm", "conf", "-p", '{"immutable":true}']);
  expect((await kubectl(c, ["patch", "cm", "conf", "-p", '{"data":{"mode":"x"}}'])).out).toBe(
    'The ConfigMap "conf" is invalid: data: Forbidden: field is immutable when `immutable` is set\n',
  );
  expect((await kubectl(c, ["patch", "cm", "conf", "-p", '{"immutable":false}'])).out).toContain(
    "immutable: Forbidden",
  );
}, 30_000);

test("kubectl create in its forms, and what is too big", async () => {
  const c = small();
  const files = { "app.env": "A=1\n# no\nB=two words\n", "note.txt": "hello" };
  expect(
    (await kubectl(c, "create secret generic s1 --from-env-file=app.env", { files })).out,
  ).toBe("secret/s1 created\n");
  expect(
    (await kubectl(c, "create secret generic s2 --from-file=key=note.txt", { files })).out,
  ).toBe("secret/s2 created\n");
  expect(
    await run(
      c,
      "create secret docker-registry reg --docker-username=u --docker-password=p --docker-server=r.example",
    ),
  ).toBe("secret/reg created\n");
  expect(await run(c, "get secret s1 -o jsonpath={.data.B}")).toBe(btoa("two words"));
  c.apply({
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: { name: "huge", namespace: "default" },
    data: {},
  });
  const big = "x".repeat(1_100_000);
  const made = await kubectl(c, "create -f big.json", {
    files: {
      "big.json": JSON.stringify({
        apiVersion: "v1",
        kind: "ConfigMap",
        metadata: { name: "big" },
        data: { big },
      }),
    },
  });
  expect(made.out).toContain(
    'The ConfigMap "big" is invalid: []: Too long: may not be more than 1048576 bytes',
  );
}, 30_000);

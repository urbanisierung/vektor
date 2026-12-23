import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

const claims = (token: string): Record<string, unknown> => JSON.parse(atob(token.split(".")[1]!));

test("tokens are JWTs that work until they expire", async () => {
  const c = baseline();
  c.advance(30);
  const token = (
    await kubectl(c, "create token console-backend -n console --duration=10m")
  ).out.trim();
  expect(token.split(".")).toHaveLength(3);
  expect(claims(token)).toMatchObject({
    sub: "system:serviceaccount:console:console-backend",
    iss: "https://kubernetes.default.svc.cluster.local",
    "kubernetes.io": { namespace: "console", serviceaccount: { name: "console-backend" } },
  });
  expect((await kubectl(c, "auth whoami", { user: token })).out).toMatch(
    /Username\s+system:serviceaccount:console:console-backend/,
  );
  const forged = `${token.slice(0, -4)}AAAA`;
  expect((await kubectl(c, "get pods", { user: forged })).out).toContain(
    "error: You must be logged in to the server",
  );
  c.advance(601);
  expect((await kubectl(c, "get pods", { user: token })).out).toContain(
    "error: You must be logged in to the server",
  );
  expect((await kubectl(c, "create token default --duration=1m")).out).toContain(
    "may not specify a duration less than 10 minutes",
  );
});

test("a pod holds its token, the certificate and its namespace, unless it wants none", async () => {
  const c = baseline();
  c.advance(60);
  const [pod] = c.list("pod", "console").filter((p) => p.metadata.name.startsWith("console-back"));
  const read = (file: string): string =>
    c.exec(
      `console/pod/${pod!.metadata.name}`,
      undefined,
      ["cat", `/var/run/secrets/kubernetes.io/serviceaccount/${file}`],
      "",
    ).stdout;
  expect(claims(read("token"))).toMatchObject({
    "kubernetes.io": { pod: { name: pod!.metadata.name } },
  });
  expect(read("ca.crt")).toContain("BEGIN CERTIFICATE");
  expect(read("namespace")).toBe("console");
  c.patch("default/serviceaccount/default", { automountServiceAccountToken: false });
  await kubectl(c, "run bare --image=nginx");
  expect(c.get("default/pod/bare")!["spec"].volumes).toBeUndefined();
});

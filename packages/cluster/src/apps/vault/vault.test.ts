import { expect, test } from "vite-plus/test";
import { VAULT } from "../../baseline/vault";
import { createTerminal } from "../../shell";
import { baseline, kubectl, kubectlProgram } from "../../testing";

const vault0 = "platform/pod/vault-0";
const HELD = "exec -n platform vault-0 -- ";

test("a restarted vault is sealed until three shares open it", async () => {
  const c = baseline();
  c.advance(60);
  expect((await kubectl(c, `${HELD}vault status`)).out).toMatch(/Sealed +false/);
  await kubectl(c, "delete pod vault-0 -n platform", { flow: true });
  c.advance(60);
  const shown = (await kubectl(c, "get pod vault-0 -n platform")).out;
  expect(shown).toMatch(/vault-0 +0\/1 +Running/);
  const status = await kubectl(c, `${HELD}vault status`);
  expect(status.code).toBe(2);
  expect(status.out).toMatch(/Initialized +true\nSealed +true/);
  expect((await kubectl(c, "describe pod vault-0 -n platform")).out).toContain(
    "Readiness probe failed: HTTP probe failed with statuscode: 503",
  );

  const [a, b, d] = VAULT.shares;
  const terminal = createTerminal({
    cluster: c,
    kubectl: await kubectlProgram(),
    user: "admin",
    host: "bastion",
  });
  let out = "";
  const type = (line: string) => terminal.run(line, { write: (_, text) => (out += text) });
  await type(`kubectl exec -n platform vault-0 -- vault kv get secret/console/console-secrets`);
  expect(out).toContain("Code: 503. Errors:\n\n* Vault is sealed");
  await type(`kubectl exec -it -n platform vault-0 -- vault operator unseal`);
  expect(terminal.prompt).toBe("Unseal Key (will be hidden): ");
  out = "";
  await type(a);
  expect(out).toMatch(/Unseal Progress +1\/3/);
  expect(terminal.prompt).toContain("admin@bastion");
  await type(`kubectl exec -n platform vault-0 -- vault operator unseal ${b}`);
  out = "";
  // A wrong share: it all starts again.
  await type(`vault operator unseal AAAAAAAAAAAAAAAA`);
  expect(out).toContain("Code: 400. Errors:\n\n* Unseal failed, invalid key");
  for (const share of [a, b, d]) await type(`vault operator unseal ${share}`);
  expect(out).toMatch(/Sealed +false/);
  c.advance(10);
  expect((await kubectl(c, "get pod vault-0 -n platform")).out).toContain("1/1     Running");
  expect(c.logs(vault0).join("\n")).toContain("[INFO]  core: vault is unsealed");
  out = "";
  await type(`vault login ${VAULT.rootToken}; vault kv get secret/console/console-secrets`);
  expect(out).toMatch(/DB_PASSWORD +butter-side-up/);
});

test("policies, tokens and versions over the HTTP API", () => {
  const c = baseline();
  c.advance(30);
  const call = (method: string, path: string, token: string, body?: object) => {
    const reply = c.dial(vault0, "localhost", 8200, {
      protocol: "http",
      method,
      path: `/v1/${path}`,
      headers: token ? { "x-vault-token": token } : {},
      ...(body && { body: JSON.stringify(body) }),
    });
    if (reply.error !== undefined) throw new Error(reply.error);
    return { status: reply.status, ...(reply.body ? JSON.parse(reply.body) : {}) };
  };
  const root = VAULT.rootToken;
  call("PUT", "auth/userpass/users/dana", root, { password: "x", token_policies: "developer" });
  expect(call("POST", "auth/userpass/login/dana", "", { password: "y" }).errors).toEqual([
    "invalid username or password",
  ]);
  const dana = call("POST", "auth/userpass/login/dana", "", { password: "x" }).auth.client_token;
  expect(call("GET", "secret/data/console/console-secrets", dana).status).toBe(200);
  expect(call("GET", "secret/data/platform/rabbitmq-users", dana).errors[0]).toContain(
    "permission denied",
  );
  const path = "secret/data/console/console-secrets";
  expect(call("POST", path, dana, { data: { a: "1" }, options: { cas: 0 } }).errors).toEqual([
    "check-and-set parameter did not match the current version",
  ]);
  expect(call("POST", path, dana, { data: { a: "1" } }).data.version).toBe(2);
  expect(call("GET", `${path}?version=1`, dana).data.data.DB_USER).toBe("console");
  const short = call("POST", "auth/token/create", root, { ttl: "10s", policies: ["developer"] });
  c.advance(11);
  expect(call("GET", path, short.auth.client_token).errors[0]).toContain("invalid token");
  call("DELETE", path, root);
  expect(call("GET", path, root)).toMatchObject({ status: 404, data: { data: null } });
});

test("a service account logs in by the kubernetes method, and only the right one", async () => {
  const c = baseline();
  c.advance(30);
  const login = async (namespace: string, account: string) => {
    const jwt = (await kubectl(c, `create token ${account} -n ${namespace}`)).out.trim();
    const reply = c.dial(vault0, "localhost", 8200, {
      protocol: "http",
      method: "POST",
      path: "/v1/auth/kubernetes/login",
      body: JSON.stringify({ role: "external-secrets", jwt }),
    });
    return reply.error === undefined ? JSON.parse(reply.body) : reply;
  };
  expect((await login("platform", "vault")).errors).toEqual([
    "service account name not authorized",
  ]);
  expect((await login("platform", "external-secrets")).auth.token_policies).toEqual([
    "default",
    "external-secrets",
  ]);
});

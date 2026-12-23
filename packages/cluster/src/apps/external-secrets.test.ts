import { expect, test } from "vite-plus/test";
import { VAULT } from "../baseline/vault";
import { baseline, kubectl } from "../testing";

const vault = (c: ReturnType<typeof baseline>, line: string) =>
  c.exec("platform/pod/vault-0", undefined, ["vault", ...line.split(" ")], "");
const password = (c: ReturnType<typeof baseline>) =>
  atob(c.get("console/secret/console-secrets")!["data"].DB_PASSWORD);

test("the vault is the truth: changed Secrets come back, at the refresh or when forced", async () => {
  const c = baseline();
  c.advance(60);
  const shown = (await kubectl(c, "get es -n console")).out;
  expect(shown).toMatch(
    /NAME +STORETYPE +STORE +REFRESH INTERVAL +STATUS +READY +LAST SYNC\nconsole-secrets +ClusterSecretStore +vault +1h +SecretSynced +True/,
  );
  expect((await kubectl(c, "get css")).out).toMatch(/vault +\d+s +Valid +ReadWrite +True/);
  expect(c.get("console/secret/console-secrets")!.metadata["ownerReferences"]).toMatchObject([
    { kind: "ExternalSecret", name: "console-secrets" },
  ]);
  expect(c.list("event").filter((e) => e["reason"] === "UpdateFailed")).toEqual([]);

  const wrong = JSON.stringify({ data: { DB_PASSWORD: btoa("oops") } });
  await kubectl(c, ["patch", "secret", "console-secrets", "-n", "console", "-p", wrong]);
  c.advance(600);
  expect(password(c)).toBe("oops");
  await kubectl(c, "annotate es console-secrets -n console force-sync=1");
  c.advance(2);
  expect(password(c)).toBe("butter-side-up");
  c.patch("console/secret/console-secrets", { data: { DB_PASSWORD: btoa("oops") } });
  c.advance(3600);
  expect(password(c)).toBe("butter-side-up");
  c.delete("console/secret/console-secrets");
  c.advance(3);
  expect(password(c)).toBe("butter-side-up");
});

test("a sealed vault, a missing entry and a closed policy show in events and conditions", async () => {
  const c = baseline();
  c.advance(30);
  vault(c, `login ${VAULT.rootToken}`);
  expect(vault(c, "operator seal").code).toBe(0);
  await kubectl(c, "annotate es console-secrets -n console force-sync=1");
  c.advance(10);
  expect((await kubectl(c, "get es -n console console-secrets")).out).toMatch(
    /SecretSyncedError +False/,
  );
  const described = (await kubectl(c, "describe es console-secrets -n console")).out;
  expect(described).toContain("could not get secret data from provider");
  expect(described).toContain("* Vault is sealed");
  const operator = c
    .list("pod", "platform")
    .find((p) => p.metadata.name.startsWith("external-secrets"))!;
  expect(c.logs(`platform/pod/${operator.metadata.name}`).join("\n")).toContain(
    '"msg":"Reconciler error"',
  );

  for (const share of VAULT.shares.slice(0, 3)) vault(c, `operator unseal ${share}`);
  c.advance(90);
  expect((await kubectl(c, "get es -n console console-secrets")).out).toMatch(/SecretSynced +True/);

  // The policy takes the right away.
  c.dial("platform/pod/vault-0", "localhost", 8200, {
    protocol: "http",
    method: "PUT",
    path: "/v1/sys/policies/acl/external-secrets",
    headers: { "x-vault-token": VAULT.rootToken },
    body: JSON.stringify({ policy: 'path "secret/data/console/*" { capabilities = ["deny"] }' }),
  });
  await kubectl(c, "annotate es console-secrets -n console force-sync=2 --overwrite");
  c.advance(5);
  expect((await kubectl(c, "describe es console-secrets -n console")).out).toContain(
    "permission denied",
  );
});

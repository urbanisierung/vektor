import { expect, test } from "vite-plus/test";
import type { App, Cluster, Manifest, Reply } from "../../api";
import { APPS } from "../../apps";
import { BASELINE } from "../../baseline";
import { createCluster } from "../../cluster";
import { baseline } from "../../testing";
import { Shell } from "../shell";
import { argocd } from "./argocd";
import { helm, helmRelease } from "./helm";
import { builtins } from "./index";
import { openssl } from "./openssl";
import { certificatePem, readCertificate } from "./pem";
import { vault } from "./vault";

function terminal(cluster: Cluster, user = "admin") {
  const shell = new Shell(cluster, user, "bastion", {});
  for (const [name, program] of Object.entries({ ...builtins, vault, helm, argocd, openssl }))
    shell.programs.set(name, program);
  return async (line: string) => {
    let out = "";
    let err = "";
    const code = await shell.script(line, {
      out: (t) => (out += t),
      err: (t) => (err += t),
      stdin: null,
    });
    return { code, out, err };
  };
}

const json = (status: number, body: object): Reply => ({ status, body: JSON.stringify(body) });

const fakeVault: App = {
  image: "hashicorp/vault",
  serve(c, port, { method, path = "", headers = {}, body = "" }) {
    if (port !== 8200) return null;
    const url = new URL(path, "http://vault");
    const m = c.memory as { open?: boolean; kv?: Record<string, object> };
    m.kv ??= { "console/db": { password: "butter" } };
    const seal = {
      type: "shamir",
      initialized: true,
      sealed: !m.open,
      t: 1,
      n: 1,
      progress: 0,
      version: "1.21.2",
      storage_type: "file",
    };
    if (url.pathname === "/v1/sys/health") return json(200, {});
    if (url.pathname === "/v1/sys/seal-status") return json(200, seal);
    if (url.pathname === "/v1/sys/unseal") {
      if (JSON.parse(body).key !== "abc") return json(400, { errors: ["invalid key"] });
      m.open = true;
      return json(200, { ...seal, sealed: false });
    }
    if (!m.open) return json(503, { errors: ["Vault is sealed"] });
    if (headers["x-vault-token"] !== "root") return json(403, { errors: ["permission denied"] });
    if (url.pathname === "/v1/auth/token/lookup-self")
      return json(200, { data: { id: "root", policies: ["root"], ttl: 0, renewable: false } });
    if (url.pathname === "/v1/sys/policies/acl")
      return json(200, { data: { keys: ["default", "root"] } });
    if (url.pathname === "/v1/sys/policies/acl/default")
      return json(200, { data: { policy: 'path "x" {}' } });
    const meta = { created_time: "2026-03-13T08:00:00Z", version: 1, destroyed: false };
    const [, kind, key = ""] = /^\/v1\/secret\/(data|metadata)\/(.*)$/.exec(url.pathname) ?? [];
    if (kind === "metadata") {
      const keys = Object.keys(m.kv)
        .filter((k) => k.startsWith(`${key}/`))
        .map((k) => k.slice(key.length + 1));
      return keys.length ? json(200, { data: { keys } }) : json(404, { errors: [] });
    }
    if (method === "POST" || method === "PUT") {
      m.kv[key] = JSON.parse(body).data;
      return json(200, { data: meta });
    }
    return m.kv[key]
      ? json(200, { data: { data: m.kv[key], metadata: meta } })
      : json(404, { errors: [] });
  },
};

test("vault", async () => {
  const cluster = createCluster({
    apps: [...APPS.filter((a) => a.image !== "hashicorp/vault"), fakeVault],
    manifests: BASELINE,
  });
  cluster.advance(90);
  const run = terminal(cluster);
  const sealed = await run("vault status");
  expect(sealed.code).toBe(2);
  expect(sealed.out).toMatch(/Sealed +true/);
  expect((await run("vault kv get secret/console/db")).err).toContain("* Vault is sealed");
  expect((await run("vault operator unseal nope")).err).toContain("Code: 400. Errors:");
  expect((await run("vault operator unseal abc")).out).toMatch(/Sealed +false/);
  expect((await run("vault kv get secret/console/db")).err).toContain("permission denied");
  expect((await run("vault login root")).out).toContain("Success! You are now authenticated.");
  expect((await run("cat ~/.vault-token")).out).toBe("root");
  expect((await run("vault token lookup")).out).toMatch(/policies +\[root\]/);
  const got = await run("vault kv get secret/console/db");
  expect(got.out).toContain("secret/data/console/db");
  expect(got.out).toMatch(/password +butter/);
  expect((await run("vault kv put secret/console/smtp user=a pass=b")).code).toBe(0);
  expect((await run("vault kv get -field=pass secret/console/smtp")).out).toBe("b\n");
  expect((await run("vault kv list secret/console")).out).toBe("Keys\n----\ndb\nsmtp\n");
  expect((await run("vault kv get secret/nothing")).err).toBe(
    "No value found at secret/data/nothing\n",
  );
  expect((await run("vault policy list")).out).toBe("default\nroot\n");
  expect((await run("vault policy read default")).out).toBe('path "x" {}\n');
  expect((await run("VAULT_TOKEN=bad vault token lookup")).code).toBe(2);
  expect((await run("VAULT_ADDR=http://nowhere:8200 vault status")).err).toContain("no such host");
  expect((await run("vault secrets list")).code).toBe(1);
});

const template = JSON.stringify({
  apiVersion: "v1",
  kind: "ConfigMap",
  metadata: { name: "{{ .Release.Name }}-config" },
  data: { level: "{{ .Values.log.level }}" },
});
const release = (version: number, status: string, level: string) =>
  helmRelease({
    name: "toast",
    namespace: "default",
    version,
    info: { status, description: "Install complete", last_deployed: "2026-03-13T08:00:00Z" },
    chart: {
      metadata: { name: "toast", version: "1.0.0", appVersion: "3.4" },
      templates: [{ name: "templates/config.yaml", data: btoa(template) }],
      values: { log: { level: "info" } },
    },
    config: { log: { level } },
    manifest: `${template.replace("{{ .Release.Name }}", "toast").replace("{{ .Values.log.level }}", level)}\n`,
  });

test("helm", async () => {
  const cluster = baseline();
  cluster.apply(release(1, "superseded", "info"));
  cluster.apply(release(2, "deployed", "panic"));
  cluster.advance(90);
  const run = terminal(cluster);
  const level = () => cluster.get("default/configmap/toast-config")?.["data"].level;

  expect((await run("helm list")).out).toMatch(/toast *\tdefault *\t2 .*deployed *\ttoast-1.0.0/);
  expect((await run("helm list -A")).out).toContain("toast");
  expect((await run("helm get values toast")).out).toBe(
    "USER-SUPPLIED VALUES:\nlog:\n  level: panic\n",
  );
  expect((await run("helm get manifest toast")).out).toContain("kind: ConfigMap");
  expect((await run("helm status toast")).out).toContain("REVISION: 2");
  expect((await run("helm status bread")).err).toBe("Error: release: not found\n");

  const back = await run("helm rollback toast");
  expect(back.err).toBe("");
  expect(back.out).toBe("Rollback was a success! Happy Helming!\n");
  expect(level()).toBe("info");
  const up = await run("helm upgrade toast ./toast --reuse-values --set log.level=debug");
  expect(up.err).toBe("");
  expect(level()).toBe("debug");
  const history = (await run("helm history toast")).out;
  expect(history).toMatch(/3 *\t.*superseded.*Rollback to 1/);
  expect(history).toMatch(/4 *\t.*deployed.*Upgrade complete/);
  // Written gzipped, and read again.
  expect((await run("helm get values toast")).out).toContain("level: debug");
  expect((await run("helm rollback toast 9")).err).toBe("Error: release has no 9 version\n");
  expect((await run("helm upgrade toast bread")).err).toContain('path "bread" not found');
  expect((await run("helm list --wat")).err).toBe("Error: unknown flag: --wat\n");
  expect((await terminal(cluster, "you")("helm list")).err).toContain(
    'Error: list: failed to list: secrets is forbidden: User "you"',
  );
});

const application: Manifest = {
  apiVersion: "argoproj.io/v1alpha1",
  kind: "Application",
  metadata: { name: "console", namespace: "argocd" },
  spec: {
    project: "default",
    source: { repoURL: "https://git.hyperloaf.example/deploy", path: "console" },
    destination: { server: "https://kubernetes.default.svc", namespace: "console" },
  },
  status: {
    sync: { status: "OutOfSync" },
    health: { status: "Degraded" },
    resources: [
      { kind: "ConfigMap", namespace: "console", name: "a", status: "Synced" },
      {
        group: "apps",
        kind: "Deployment",
        namespace: "console",
        name: "console-backend",
        status: "OutOfSync",
      },
    ],
  },
};

test("argocd", async () => {
  const cluster = baseline();
  cluster.apply({
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: "applications.argoproj.io" },
    spec: {
      group: "argoproj.io",
      scope: "Namespaced",
      names: { plural: "applications", singular: "application", kind: "Application" },
      versions: [
        {
          name: "v1alpha1",
          served: true,
          storage: true,
          schema: {
            openAPIV3Schema: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
          },
        },
      ],
    },
  });
  // The CLI alone: nobody answers it.
  cluster.patch("argocd/statefulset/argocd-application-controller", { spec: { replicas: 0 } });
  cluster.advance(60);
  cluster.apply(application);
  const run = terminal(cluster);
  const app = () => cluster.get("argocd/application/console")!;

  expect((await run("argocd login argocd.hyperloaf.example")).out).toContain("logged in");
  expect((await run("argocd app list")).out).toMatch(/argocd\/console .*OutOfSync +Degraded/);
  expect((await run("argocd app get console")).out).toMatch(/Sync Status: +OutOfSync/);
  const diff = await run("argocd app diff console");
  expect(diff.code).toBe(1);
  expect(diff.out).toContain("===== apps/Deployment console/console-backend ======");
  expect(diff.out).not.toContain("ConfigMap");
  const set = await run(
    "argocd app set console --revision v2 -p image.tag=1 --sync-policy automated",
  );
  expect(set.err).toBe("");
  expect(app()["spec"].source.targetRevision).toBe("v2");
  expect(app()["spec"].source.helm.parameters).toEqual([{ name: "image.tag", value: "1" }]);
  expect(app()["spec"].syncPolicy.automated).toBeDefined();
  expect((await run("argocd app sync console --async")).code).toBe(0);
  expect(app()["operation"].sync.revision).toBe("v2");
  expect((await run("argocd app sync console")).err).toContain("already in progress");
  expect((await run("argocd app get nothing")).err).toContain("code = NotFound");
  expect((await terminal(cluster, "you")("argocd app list")).err).toContain("PermissionDenied");
});

const certificate = {
  subject: "CN = console.hyperloaf.example",
  issuer: "CN = Hyperloaf Internal CA",
  serial: "0BADC0FFEE",
  notBefore: "2025-03-12T08:00:00Z",
  notAfter: "2026-03-12T08:00:00Z",
  dnsNames: ["console.hyperloaf.example"],
};

test("openssl", async () => {
  const pem = certificatePem(certificate);
  expect(readCertificate(pem)).toEqual(certificate);
  expect(readCertificate("toast")).toBeNull();

  const cluster = baseline();
  // Or cert-manager renews what is put there.
  cluster.delete("console/certificate/console-tls");
  cluster.apply({
    apiVersion: "v1",
    kind: "Secret",
    type: "kubernetes.io/tls",
    metadata: { name: "console-tls", namespace: "console" },
    data: { "tls.crt": btoa(pem), "tls.key": btoa("-") },
  });
  cluster.patch("console/ingress/console", {
    spec: { tls: [{ hosts: ["console.hyperloaf.example"], secretName: "console-tls" }] },
  });
  cluster.advance(90);
  const run = terminal(cluster);

  const dates = await run(
    "openssl s_client -connect console.hyperloaf.example:443 </dev/null 2>/dev/null | openssl x509 -noout -dates -subject",
  );
  expect(dates.out).toBe(
    "notBefore=Mar 12 08:00:00 2025 GMT\nnotAfter=Mar 12 08:00:00 2026 GMT\nsubject=CN = console.hyperloaf.example\n",
  );
  await run(`echo ${btoa(pem).replace(/\n/g, "")} | base64 -d > c.pem`);
  expect((await run("openssl x509 -in c.pem -noout -ext subjectAltName")).out).toBe(
    "X509v3 Subject Alternative Name: \n    DNS:console.hyperloaf.example\n",
  );
  const end = await run("openssl x509 -in c.pem -noout -checkend 0");
  expect([end.code, end.out]).toEqual([1, "Certificate will expire\n"]);
  expect((await run("openssl x509 -in c.pem -noout -text")).out).toContain("Not After : Mar 12");
  expect((await run("openssl s_client -connect login.hyperloaf.example:443")).out).toContain(
    "issuer=CN=Let's Encrypt R13\n---\nVerify return code: 0 (ok)",
  );
  expect((await run("openssl s_client -connect nothing.example:443")).err).toContain(
    "Name or service not known",
  );
  expect((await run("echo toast | openssl x509 -noout")).err).toContain(
    "Could not read certificate",
  );
  expect((await run("openssl genrsa")).code).toBe(1);
});

test("vaultCli answers inside the vault's own pod", async () => {
  const { vaultCli } = await import("./vault");
  const asked: string[] = [];
  const container = {
    env: {},
    memory: {},
    file: () => undefined,
    dial: (host: string, port: number) => {
      asked.push(`${host}:${port}`);
      return { status: 200, body: JSON.stringify({ type: "shamir", sealed: true, t: 3, n: 5 }) };
    },
  };
  const result = vaultCli(container as unknown as Parameters<typeof vaultCli>[0], ["status"], "");
  expect(asked).toEqual(["localhost:8200"]);
  expect(result.code).toBe(2);
  expect(result.stdout).toMatch(/Sealed +true/);
});

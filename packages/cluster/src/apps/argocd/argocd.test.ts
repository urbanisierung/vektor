import { expect, test } from "vite-plus/test";
import type { Cluster } from "../../api";
import { createTerminal } from "../../shell";
import { baseline, kubectl, kubectlProgram } from "../../testing";

test("at second 0 and later all applications are Synced and Healthy", async () => {
  const c = baseline();
  const table =
    /console-backend +Synced +Healthy\nconsole-frontend +Synced +Healthy\nmailer +Synced +Healthy\nmonitoring +Synced +Healthy/;
  expect((await kubectl(c, "get applications -n argocd")).out).toMatch(table);
  c.advance(400);
  const shown = (await kubectl(c, "get app -n argocd")).out;
  expect(shown).toMatch(/NAME +SYNC STATUS +HEALTH STATUS\n/);
  expect(shown).toMatch(table);
});

const tag = (c: Cluster) =>
  c.get("console/deployment/mailer")!["spec"].template.spec.containers[0].image.split(":")[1];
const app = (c: Cluster) => c.get("argocd/application/mailer")!;
const set = "set image deployment/mailer mailer=registry.hyperloaf.example/hyperloaf/mailer:1.18.0";

test("by hand it is only OutOfSync; with selfHeal the change is undone, and managedFields tell", async () => {
  const c = baseline();
  c.advance(60);
  await kubectl(c, `${set} -n console`);
  c.advance(60);
  expect(tag(c)).toBe("1.18.0");
  expect((await kubectl(c, "get app mailer -n argocd")).out).toMatch(/mailer +OutOfSync/);

  c.patch("argocd/application/mailer", { spec: { syncPolicy: { automated: { selfHeal: true } } } });
  c.advance(3);
  expect(tag(c)).toBe("1.18.0");
  c.advance(5);
  expect(tag(c)).toBe("1.19.7");
  await kubectl(c, `${set} -n console`);
  await kubectl(c, "delete service console-frontend -n console");
  c.patch("argocd/application/console-frontend", {
    spec: { syncPolicy: { automated: { selfHeal: true } } },
  });
  c.advance(30);
  expect(tag(c)).toBe("1.19.7");
  expect(c.get("console/service/console-frontend")).toBeDefined();
  const yaml = await kubectl(c, "get deployment mailer -n console -o yaml --show-managed-fields");
  expect(yaml.out).toContain("manager: argocd-controller");
  expect(yaml.out).toContain(
    "argocd.argoproj.io/tracking-id: mailer:apps/Deployment:console/mailer",
  );
  const described = (await kubectl(c, "describe app mailer -n argocd")).out;
  expect(described).toContain("Initiated automated sync to '");
  expect(described).toMatch(/Partial sync operation to [0-9a-f]{40} succeeded/);
  const log = c.logs("argocd/pod/argocd-application-controller-0").join("\n");
  expect(log).toContain('msg="Updated sync status: Synced -> OutOfSync"');
});

test("without the repo-server nothing can be compared; without the controller nothing happens", async () => {
  const c = baseline();
  c.advance(30);
  await kubectl(c, "scale deployment argocd-repo-server -n argocd --replicas=0");
  c.advance(30);
  await kubectl(c, "annotate app mailer -n argocd argocd.argoproj.io/refresh=normal");
  c.advance(5);
  expect((await kubectl(c, "get app mailer -n argocd")).out).toMatch(/mailer +Unknown +Healthy/);
  expect(app(c)["status"].conditions[0].message).toMatch(
    /^Failed to load target state: .*rpc error: code = Unavailable desc = connection error: .*dial tcp [\d.]+:8081: connect: connection refused"$/,
  );
  await kubectl(c, "scale deployment argocd-repo-server -n argocd --replicas=1");
  c.advance(60);
  expect(app(c)["status"].sync.status).toBe("Synced");

  await kubectl(c, "scale statefulset argocd-application-controller -n argocd --replicas=0");
  c.advance(60);
  await kubectl(c, `${set} -n console`);
  c.advance(300);
  expect(app(c)["status"].sync.status).toBe("Synced");
});

test("an application of one's own: what runs is what is written; the finalizer cascades", async () => {
  const c = baseline();
  c.advance(30);
  const manifest = `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: toastmaster-2000, namespace: argocd, finalizers: [resources-finalizer.argocd.argoproj.io] }
spec:
  project: default
  destination: { server: "https://kubernetes.default.svc", namespace: legacy }
  source: { repoURL: "https://git.hyperloaf.example/platform/legacy.git", path: chart }
`;
  await kubectl(c, "apply -f -", { stdin: manifest });
  c.advance(10);
  expect((await kubectl(c, "get app toastmaster-2000 -n argocd")).out).toMatch(/Synced +Healthy/);
  await kubectl(c, "scale deployment toastmaster-2000 -n legacy --replicas=2");
  c.advance(10);
  expect((await kubectl(c, "get app toastmaster-2000 -n argocd")).out).toMatch(/OutOfSync/);
  await kubectl(c, "delete app toastmaster-2000 -n argocd --wait=false");
  c.advance(10);
  expect(c.get("legacy/deployment/toastmaster-2000")).toBeUndefined();
});

test("argocd app history lists what was synced", async () => {
  const c = baseline();
  c.advance(60);
  const terminal = createTerminal({
    cluster: c,
    kubectl: await kubectlProgram(),
    user: "admin",
    host: "bastion",
  });
  let out = "";
  const run = async (line: string) => {
    out = "";
    await terminal.run(line, { write: (_, t) => (out += t) });
    return out;
  };
  expect(await run("argocd app history mailer")).toMatch(/^SOURCE +\S+\nID +DATE +REVISION\n/);
  c.patch("argocd/application/mailer", { operation: { sync: { revision: "HEAD" } } });
  c.advance(30);
  expect(await run("argocd app history mailer")).toMatch(
    /\n0 +2026-\d\d-\d\d \d\d:\d\d:\d\d \+0000 UTC +\S+ \([0-9a-f]{7}\)\n/,
  );
});

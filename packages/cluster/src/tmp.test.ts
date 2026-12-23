import { appendFileSync } from "node:fs";
import { test } from "vite-plus/test";
import { baseline, kubectl } from "./testing";
test("a", async () => {
  const c = baseline();
  c.advance(120);
  const k = async (l: string, cut = 60) => {
    const r = await kubectl(c, l);
    appendFileSync(
      "/tmp/audit.txt",
      `$ kubectl ${l}\n${(r.out + ((r as any).err ?? "")).split("\n").slice(0, cut).join("\n")}\n\n`,
    );
  };
  await k("get pods -A");
  await k("get events -A", 25);
  await k("describe pods -n console -l app=mailer", 140);
  for (const p of [
    "-n argocd statefulset/argocd-application-controller",
    "-n cert-manager deployment/cert-manager",
    "-n monitoring prometheus-0",
    "-n kube-system deployment/coredns",
    "-n console deployment/console-backend",
    "-n platform redis-0",
  ])
    await k(`logs ${p} --tail=6`);
  c.patch("node/node-2", { metadata: { annotations: { "hyperloaf.example/power": "off" } } });
  c.advance(60);
  await k("get nodes");
  await k("describe node node-2", 90);
  c.advance(420);
  await k("get pods -A -o wide --field-selector spec.nodeName=node-2");
  await k("get events -A --sort-by=.lastTimestamp", 60);
  await k("get deploy,sts -A");
  c.patch("node/node-2", { metadata: { annotations: { "hyperloaf.example/power": null } } });
  c.advance(120);
  await k("get nodes");
  await k("get pods -A", 90);
}, 100000);

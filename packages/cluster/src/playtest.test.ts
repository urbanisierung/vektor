/** What playtesters stumbled over. */
import { beforeAll, expect, test } from "vite-plus/test";
import type { Cluster } from "./api";
import { words } from "./apps/programs/words";
import { Shell } from "./shell/shell";
import { builtins } from "./shell/programs";
import { baseline } from "./testing";

let c: Cluster;
beforeAll(() => {
  c = baseline();
  c.advance(60);
});
const pod = (namespace: string, app: string): string =>
  `${namespace}/pod/${c.list("pod", namespace).find((p) => p.metadata.name.startsWith(`${app}-`))!.metadata.name}`;

test("a probe that a patch adds gets the defaults of the API server", () => {
  c.patch("console/deployment/console-frontend", {
    spec: {
      template: {
        spec: {
          containers: [
            {
              name: "console-frontend",
              image: "x",
              startupProbe: { httpGet: { port: 8080 } },
            },
          ],
        },
      },
    },
  });
  const made = c.get("console/deployment/console-frontend")!["spec"].template.spec.containers[0];
  expect(made.startupProbe).toMatchObject({
    httpGet: { path: "/", scheme: "HTTP" },
    timeoutSeconds: 1,
    successThreshold: 1,
  });
});

test("sed -n prints the lines that are asked for", async () => {
  const shell = new Shell(c, "admin", "bastion", {});
  for (const [name, program] of Object.entries(builtins)) shell.programs.set(name, program);
  const run = async (line: string): Promise<string> => {
    let out = "";
    await shell.script(line, { out: (t) => (out += t), err: (t) => (out += t), stdin: null });
    return out;
  };
  const all = "echo -e 'a\\nb\\nc\\nd'";
  expect(await run(`${all} | sed -n '/b/,/c/p'`)).toBe("b\nc\n");
  expect(await run(`${all} | sed -n '2,3p'`)).toBe("b\nc\n");
  expect(await run(`${all} | sed -n '$p'`)).toBe("d\n");
});

test("rabbitmqctl list_consumers", () => {
  const out = c.exec(
    pod("platform", "rabbitmq"),
    undefined,
    words("rabbitmqctl list_consumers"),
    "",
  );
  expect(out.code).toBe(0);
  expect(out.stdout).toContain("queue_name\tchannel_pid\tconsumer_tag");
  expect(out.stdout).toMatch(/^invoices\t<rabbit@.+>\t\S+\ttrue/m);
});

test("CoreDNS says nothing of a plugin that its Corefile does not have, and has one Service", () => {
  expect(c.logs(pod("kube-system", "coredns")).join("\n")).not.toContain("plugin/reload");
  expect(c.get("kube-system/service/coredns")).toBeUndefined();
  expect(c.get("kube-system/service/kube-dns")).toBeDefined();
});

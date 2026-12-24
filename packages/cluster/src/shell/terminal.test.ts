import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createKubectl, type Kubectl } from "@vektor/kubectl";
import { beforeAll, expect, test } from "vite-plus/test";
import type { Cluster, Program, TerminalIo } from "../api";
import { createTerminal } from "./index";

let kubectl: Kubectl;
beforeAll(async () => {
  const wasm = new URL("../../../kubectl/dist/kubectl.wasm.gz", import.meta.url);
  kubectl = await createKubectl(gunzipSync(readFileSync(wasm)));
}, 60_000);

const execs: string[] = [];
const auth: string[] = [];
const resource = (name: string, kind: string) => ({
  name,
  singularName: kind.toLowerCase(),
  namespaced: true,
  kind,
  verbs: ["get", "list", "patch"],
});
const pod = (name: string) => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: "default" },
  spec: { containers: [{ name: "main", env: [{ name: "POSTGRES_DB", value: "accounts" }] }] },
  status: { phase: "Running" },
});

function reply(uri: string): object {
  if (uri.startsWith("/api/v1?"))
    return { kind: "APIResourceList", groupVersion: "v1", resources: [resource("pods", "Pod")] };
  if (uri.startsWith("/api?")) return { kind: "APIVersions", versions: ["v1"] };
  if (uri.startsWith("/apis?")) return { kind: "APIGroupList", apiVersion: "v1", groups: [] };
  const one = /\/pods\/([^/?]+)/.exec(uri);
  if (one) return pod(one[1]!);
  return { kind: "PodList", apiVersion: "v1", metadata: {}, items: [pod("db-0"), pod("web-1")] };
}

const cluster: Cluster = {
  now: 0,
  async request(_method: string, uri: string, headers: Record<string, string>, body = "") {
    auth.push(headers.authorization ?? "");
    const url = new URL(uri, "http://cluster");
    const name = /pods\/([^/]+)\/exec$/.exec(url.pathname)?.[1];
    const run = (): object =>
      cluster.exec(
        `default/pod/${name}`,
        url.searchParams.get("container") ?? undefined,
        url.searchParams.getAll("command"),
        body,
      );
    const parts = [JSON.stringify(name ? run() : reply(uri))];
    return {
      status: 200,
      type: "application/json",
      body: { next: async () => parts.shift() ?? null, cancel() {} },
    };
  },
  get: () => pod("db-0"),
  list: () => [{ spec: { rules: [{ host: "console.hyperloaf.example" }] } }],
  exec(ref: string, container: string | undefined, argv: readonly string[], stdin: string) {
    execs.push(`${ref} ${container ?? "-"} ${argv.join(" ")} <${stdin.trim()}`);
    return { code: argv.at(-1) === "false" ? 1 : 0, stdout: `ran ${argv.at(-1)}\n`, stderr: "" };
  },
  dial(_from: null, host: string, port: number, message: { method?: string; path?: string }) {
    if (host === "nowhere") return { error: "nxdomain" };
    if (port === 81) return { error: "refused" };
    return {
      status: 200,
      body: `${message.method} ${message.path}\n`,
      headers: { server: "toast" },
    };
  },
} as unknown as Cluster;

const vault: Program = {
  name: "vault",
  async run(args, io) {
    io.write(1, `${io.user}:${args.join(",")}:${io.stdin}`);
    return 0;
  },
};

const make = (files?: Record<string, string>) =>
  createTerminal({ cluster, kubectl, user: "you", host: "bastion", files, programs: [vault] });

async function sh(line: string, t = make(), io: Partial<TerminalIo> = {}) {
  let out = "";
  let err = "";
  const code = await t.run(line, {
    write: (fd, text) => (fd === 1 ? (out += text) : (err += text)),
    ...io,
  });
  return { code, out, err };
}

test("words, quotes, variables and lists", async () => {
  const t = make();
  expect(t.prompt).toBe("you@bastion:~$ ");
  expect((await sh(`A="x  y"; echo "$A" $A '$A' \\$A \${A}z # no`, t)).out).toBe(
    "x  y x y $A $A x yz\n",
  );
  expect((await sh("false; echo $?; false && echo no || echo yes", t)).out).toBe("1\nyes\n");
  expect((await sh("B=$(echo a; echo b); echo \"$B\"; echo $(echo ' c ')", t)).out).toBe(
    "a\nb\nc\n",
  );
  expect((await sh("export C=1; C=2 echo $C; echo $C", t)).out).toBe("1\n1\n");
});

test("errors are bash's", async () => {
  const wrong = await sh("foo -x");
  expect(wrong.err).toBe("bash: foo: command not found\n");
  expect(wrong.code).toBe(127);
  expect((await sh("echo 'a")).err).toContain("unexpected EOF while looking for matching `''");
  expect((await sh("| a")).err).toContain("syntax error near unexpected token `|'");
  expect((await sh("cat nix")).err).toBe("cat: nix: No such file or directory\n");
});

test("files, redirections, globbing and directories", async () => {
  const t = make();
  await sh("mkdir d && cd d && echo b > b.txt; echo a > a.txt; echo c >> a.txt", t);
  expect(t.prompt).toBe("you@bastion:~/d$ ");
  expect((await sh("cat *.txt; echo *.none; pwd", t)).out).toBe("a\nc\nb\n*.none\n/home/you/d\n");
  expect((await sh("cat < b.txt", t)).out).toBe("b\n");
  const both = await sh("cat nix a.txt > o 2>&1; cat o; cat nix 2>/dev/null", t);
  expect(both.out).toBe("cat: nix: No such file or directory\na\nc\n");
  expect(both.err).toBe("");
  expect((await sh("cp a.txt z; rm a.txt b.txt; ls; cd; ls d", t)).out).toBe("o\nz\no\nz\n");
});

test("pipes and text programs", async () => {
  const t = make({ "/home/you/f": "b 2\na 10\nb 2\nc 1\n" });
  expect((await sh("cat f | sort | uniq -c | sort -rn | head -1", t)).out).toBe("      2 b 2\n");
  expect((await sh("sort -n -k 2 f | tail -n 1 | awk '{print $2}'", t)).out).toBe("10\n");
  expect((await sh("grep -c b f; grep -n -v b f; grep -i -A 1 A f", t)).out).toBe(
    "2\n2:a 10\n4:c 1\na 10\nb 2\n",
  );
  expect((await sh("grep -r 'c 1' .", t)).out).toContain("./f:c 1\n");
  expect((await sh("echo a:b | cut -d: -f2 | tr a-z A-Z | sed 's/B/x/g'", t)).out).toBe("x\n");
  expect((await sh("wc -l f; echo -n hi | base64; echo aGk= | base64 -d", t)).out).toBe(
    "4 f\naGk=\nhi",
  );
  expect((await sh("echo x y | xargs -n 1 echo got; echo q | tee g; cat g", t)).out).toBe(
    "got x\ngot y\nq\nq\n",
  );
});

test("jq", async () => {
  const t = make({ "/home/you/j": '{"items":[{"n":"a","s":"x"},{"n":"b","s":"y"}]}' });
  expect((await sh(`jq -r '.items[] | select(.s == "y") | .n' j`, t)).out).toBe("b\n");
  expect((await sh("cat j | jq '.items | length'", t)).out).toBe("2\n");
  expect((await sh("jq -c '.items[0] | keys' j", t)).out).toBe('["n","s"]\n');
});

test("aliases, history, programs and small talk", async () => {
  const t = make();
  await sh("echo one", t);
  expect((await sh("!!", t)).out).toContain("one\n");
  expect((await sh("history", t)).out).toContain("echo one");
  expect((await sh("alias e='echo hi'; e there; alias", t)).out).toContain("alias k='kubectl'");
  expect((await sh("echo in | vault kv get", t)).out).toBe("you:kv,get:in\n");
  expect((await sh("whoami; hostname", t)).out).toBe("you\nbastion\n");
  expect((await sh("man kubectl", t)).out).toContain("handbook");
  expect((await sh("sudo rm -rf /", t)).code).toBe(1);
});

test("curl and dig", async () => {
  expect((await sh("curl -s -X POST -d a=1 http://console/x?y=1")).out).toBe("POST /x?y=1\n");
  expect((await sh("curl -i console")).out).toBe("HTTP/1.1 200 OK\nserver: toast\n\nGET /\n");
  const gone = await sh("curl http://nowhere/");
  expect(gone.err).toBe("curl: (6) Could not resolve host: nowhere\n");
  expect(gone.code).toBe(6);
  expect((await sh("curl -s console:81")).code).toBe(7);
  expect((await sh("nslookup nowhere")).out).toContain("NXDOMAIN");
  expect((await sh("dig +short console.hyperloaf.example")).out).toMatch(/^\d+\.\d+\.\d+\.\d+\n$/);
});

test("editor", async () => {
  const t = make({ "/home/you/f": "old\n" });
  await sh("vim f", t, { edit: async (_, text) => text.replace("old", "new") });
  expect((await sh("cat f", t)).out).toBe("new\n");
});

test("watch repeats until Ctrl-C", async () => {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 120);
  const { out, code } = await sh("watch -n 0.05 echo tick", make(), { signal: stop.signal });
  expect(out.split("tick\n").length).toBeGreaterThan(2);
  expect(code).toBe(130);
});

test("kubectl with the user's token and a kubeconfig that persists", async () => {
  const t = make();
  expect((await sh("k get pods -o name", t)).out).toBe("pod/db-0\npod/web-1\n");
  expect(auth).toContain("Bearer you");
  await sh("kubectl config set-context --current --namespace=console", t);
  expect((await sh("cat ~/.kube/config", t)).out).toContain("namespace: console");
});

test("a shell in a container", async () => {
  const t = make();
  const entered = await sh("kubectl exec -it web-1 -- bash", t);
  expect(entered.err).toBe("");
  expect(t.prompt).toBe("root@web-1:/# ");
  expect((await sh("ls /etc", t)).out).toBe("ran ls /etc\n");
  expect(execs.at(-1)).toBe("default/pod/web-1 main sh -c ls /etc <");
  await sh("exit", t);
  expect(t.prompt).toBe("you@bastion:~$ ");
  await sh("kubectl exec -it web-1 -- sh", t);
  expect(t.prompt).toBe("/ $ ");
});

test("psql and redis-cli keep talking, pipes do not", async () => {
  const t = make();
  await sh("kubectl exec -it db-0 -- psql -U console", t);
  expect(t.prompt).toBe("accounts=# ");
  await sh("select 1;", t);
  expect(execs.at(-1)).toBe("default/pod/db-0 main psql -U console <select 1;");
  await sh("\\q", t);
  await sh("kubectl exec -it db-0 -- redis-cli", t);
  expect(t.prompt).toBe("127.0.0.1:6379> ");
  await sh("quit", t);
  const once = await sh("echo PING | kubectl exec -i db-0 -c main -- redis-cli", t);
  expect(once.out).toBe("ran redis-cli\n");
  expect(execs.at(-1)).toBe("default/pod/db-0 main redis-cli <PING");
});

test("completion", async () => {
  const t = make({ "/home/you/notes.txt": "" });
  expect(await t.complete("his")).toEqual(["history"]);
  expect(await t.complete("cat no")).toEqual(["notes.txt"]);
  expect(await t.complete("kubectl get pods w")).toEqual(["web-1"]);
});

test("kubectl edit opens the terminal's editor", async () => {
  let shown = "";
  const { err, code } = await sh("kubectl edit pod web-1", make(), {
    edit: async (_, text) => {
      shown = text;
      return null;
    },
  });
  expect(shown).toContain("name: web-1");
  expect(err).toContain("Edit cancelled");
  expect(code).toBe(0);
});

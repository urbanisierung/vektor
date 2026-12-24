import { expect, test } from "vite-plus/test";
import { PUBLIC_IP } from "../../network/addresses";
import { baseline } from "../../testing";
import { Shell } from "../shell";
import { exit } from "./bash";
import { curl } from "./curl";
import { dig, nslookup } from "./dns";
import { echo } from "./echo";
import { jq } from "./jq";
import { rm } from "./rm";
import { sudo } from "./small";

const cluster = baseline();
cluster.advance(90);
const shell = new Shell(cluster, "you", "bastion", {});
const programs = { curl, dig, nslookup, echo, exit, jq, rm, sudo };
for (const [name, program] of Object.entries(programs)) shell.programs.set(name, program);

async function sh(line: string) {
  let out = "";
  let err = "";
  const code = await shell.script(line, {
    out: (t) => (out += t),
    err: (t) => (err += t),
    stdin: null,
  });
  return { code, out, err };
}
const site = "console.hyperloaf.example";

test("curl -w, -o and -m", async () => {
  const code = await sh(`curl -sk -m 5 -o /dev/null -w '%{http_code}\\n' https://${site}/healthz`);
  expect(code.out).toBe("200\n");
  const lost = await sh(`curl -m 5 -w '%{http_code}' http://nowhere.example`);
  expect(lost).toMatchObject({ code: 6, out: "000" });
});

test("curl -v", async () => {
  const { out, err } = await sh(`curl -v https://${site}/healthz`);
  expect(err).toContain(`*   Trying ${PUBLIC_IP}:443...\n`);
  expect(err).toContain("* SSL connection using TLSv1.3");
  expect(err).toContain(`> GET /healthz HTTP/1.1\n> Host: ${site}\n`);
  expect(err).toContain("< HTTP/1.1 200 OK\n");
  expect(out).not.toContain("<");
  expect((await sh(`curl -v http://${site}/healthz`)).err).not.toContain("TLS");
});

test("curl --resolve", async () => {
  const line = `curl -s -o /dev/null -w '%{http_code}' --resolve shop.test:80:${PUBLIC_IP} http://shop.test/`;
  expect((await sh(line)).out).toBe("404");
  const other = `curl -s --resolve ${site}:443:192.0.2.1 https://${site}/`;
  expect((await sh(other)).code).toBe(28);
});

test("dig and nslookup answer as a name server outside the cluster", async () => {
  expect((await sh(`dig +short ${site}`)).out).toBe(`${PUBLIC_IP}\n`);
  expect((await sh(`dig ${site} A`)).out).toContain(`${site}.\t\t30\tIN\tA\t${PUBLIC_IP}\n`);
  const inside = await sh("dig redis.platform.svc.cluster.local");
  expect(inside.out).toContain("status: NXDOMAIN");
  expect(inside.out).toContain(";; cluster.local is known only inside the cluster");
  expect((await sh("dig +short redis.platform.svc.cluster.local")).out).toBe("");
  expect((await sh(`nslookup ${site}`)).out).toContain(`Address: ${PUBLIC_IP}\n`);
  expect((await sh("nslookup redis.platform")).code).toBe(1);
});

test("jq as operators use it", async () => {
  shell.files.write(
    "/home/you/j",
    '{"items":[{"n":"b","s":"x","r":2,"d":"aGk="},{"n":"a","s":"y","r":0,"d":"eW8="}]}',
  );
  const run = async (program: string, flags = "-c") =>
    (await sh(`jq ${flags} '${program}' j`)).out.trimEnd();
  expect(await run(".items | map(.n)")).toBe('["b","a"]');
  expect(await run('.items[] | select(.s == "x" and .r != 0) | .n', "-r")).toBe("b");
  expect(await run('.items[] | select(.s == "y" or .r == 2) | .n', "-r")).toBe("b\na");
  expect(await run(".items[0] | to_entries | .[0]")).toBe('{"key":"n","value":"b"}');
  expect(await run(".items[].d | @base64d", "-r")).toBe("hi\nyo");
  expect(await run(".items[] | [.n, .r] | @tsv", "-r")).toBe("b\t2\na\t0");
  expect(await run('.items[0].n, "z", 7')).toBe('"b"\n"z"\n7');
  expect(await run('.items[0] | has("n"), has("q")')).toBe("true\nfalse");
  expect(await run(".items | sort_by(.r) | map(.n)")).toBe('["a","b"]');
  expect(await run("[.items[].s, .items[].s] | unique")).toBe('["x","y"]');
  expect(await run('.items[0] | {n, replicas: .r, "k": .s}')).toBe(
    '{"n":"b","replicas":2,"k":"x"}',
  );
  expect((await sh(`jq -e '.items[0].r == 9' j`)).code).toBe(1);
  expect((await sh(`jq -e '.items[] | select(.r == 9)' j`)).code).toBe(4);
  expect((await sh(`jq -e .items j`)).code).toBe(0);
  const no = await sh(`jq 'reduce .[] as $x' j`);
  expect(no.code).toBe(3);
  expect(no.err).toContain("syntax error");
  expect((await sh(`jq '.items.n' j`)).err).toContain("Cannot index array");
});

test("sudo is refused and rm -rf / removes nothing", async () => {
  shell.files.write("/home/you/notes", "work");
  const a = await sh("sudo kubectl get pods");
  const b = await sh("sudo rm x");
  expect(a.code).toBe(1);
  expect(a.err).not.toBe(b.err);
  shell.history.push("ls", "sudo ls");
  const again = await sh("sudo ls");
  expect(again.code).toBe(1);
  expect(again.err).toContain("Please");
  for (const line of ["rm -rf /", "rm -rf /*", "rm -rf --no-preserve-root /"]) {
    const { code, err } = await sh(line);
    expect(code, line).toBe(1);
    expect(err, line).toContain("dangerous to operate recursively");
  }
  expect(shell.files.read("/home/you/notes")).toBe("work");
});

test("exit at the last level", async () => {
  const { code, out } = await sh("exit");
  expect(code).toBe(0);
  expect(out).toMatch(/^logout\n.*on call/);
});

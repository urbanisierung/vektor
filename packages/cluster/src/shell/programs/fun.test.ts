import { expect, test } from "vite-plus/test";
import { baseline } from "../../testing";
import { Shell } from "../shell";
import { fun } from "./fun";

const cluster = baseline();
cluster.advance(90);
const shell = new Shell(cluster, "you", "bastion", {});
for (const [name, program] of Object.entries(fun)) shell.programs.set(name, program);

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

test("jokes answer and cost nothing", async () => {
  shell.files.write("/home/you/notes", "work");
  const before = cluster.revision;
  for (const line of ["sl", "fortune", "make coffee", ":q", ":wq", "shutdown -h now", "reboot"]) {
    const { out, err } = await sh(line);
    expect(out + err, line).not.toBe("");
    expect(out + err, line).not.toContain("command not found");
  }
  expect(cluster.revision).toBe(before);
  expect(shell.files.read("/home/you/notes")).toBe("work");
});

test("cowsay, make and yes", async () => {
  expect((await sh("cowsay moo")).out).toContain("< moo >");
  expect((await sh("cowsay moo")).out).toContain("(oo)");
  const love = await sh("make love");
  expect(love.err).toBe("make: *** No rule to make target 'love'.  Stop.\n");
  expect(love.code).toBe(2);
  expect((await sh("make")).err).toContain("No targets specified and no makefile found");
  const yes = await sh("yes no");
  expect(yes.out).toMatch(/^(no\n){10,100}$/);
});

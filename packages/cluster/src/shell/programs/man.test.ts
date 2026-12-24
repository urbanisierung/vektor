import { expect, test } from "vite-plus/test";
import { baseline } from "../../testing";
import { Shell } from "../shell";
import { man } from "./man";

const shell = new Shell(baseline(), "you", "bastion", {});
shell.programs.set("man", man);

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

test("man pages of the programs of the terminal", async () => {
  const names = "kubectl curl grep sed awk jq vault helm argocd openssl dig psql crictl systemctl";
  for (const name of names.split(" ")) {
    const { out, code } = await sh(`man ${name}`);
    expect(code, name).toBe(0);
    expect(out, name).toContain(`${name.toUpperCase()}(1)`);
    for (const part of ["NAME\n", "SYNOPSIS\n"]) expect(out, name).toContain(part);
  }
  expect((await sh("man 1 kubectl")).out).toContain("handbook");
});

test("no manual", async () => {
  const woman = await sh("man woman");
  expect(woman.err).toBe("No manual entry for woman\n");
  expect(woman.code).toBe(16);
  expect((await sh("man toString")).err).toBe("No manual entry for toString\n");
  expect((await sh("man")).err).toContain("What manual page do you want?");
});

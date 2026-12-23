import { expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createKubectl } from "@vektor/kubectl";
import { PLAYER } from "../baseline";
import { baseline } from "../testing";
import { createTerminal } from ".";

test("a shell in a container needs the right to it; ages follow the cluster's clock", async () => {
  const wasm = new URL("../../../kubectl/dist/kubectl.wasm.gz", import.meta.url);
  const kubectl = await createKubectl(gunzipSync(readFileSync(wasm)));
  const cluster = baseline();
  cluster.advance(90);
  const terminal = createTerminal({ cluster, kubectl, user: PLAYER, host: "laptop" });
  let out = "";
  const sh = async (line: string): Promise<string> => {
    out = "";
    await terminal.run(line, { write: (_, text) => (out += text) });
    return out;
  };
  expect(await sh("k exec -it -n platform redis-0 -- sh")).toContain("Forbidden");
  expect(terminal.prompt).toBe("you@laptop:~$ ");
  expect(await sh("k exec -it -n console accounts-db-0 -- psql -U postgres accounts")).toBe("");
  expect(terminal.prompt).toContain("accounts");
  expect(await sh("\\l")).toContain("accounts");
  await sh("\\q");
  expect(await sh("k version")).toContain("Client Version: v1.38.0");
  expect(await sh("k get nodes")).toMatch(/node-1 +Ready +\S+ +\S+ +v1\.38\.0/);
  expect(await sh("k describe pod -n console accounts-db-0")).toMatch(/Scheduled +\d+[sm]\S* /);
});

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { APPS, BASELINE, createCluster, createTerminal, PLAYER } from "@vektor/cluster";
import { createKubectl } from "@vektor/kubectl";
import { expect, test } from "vite-plus/test";
import { playIncident } from "./check";
import { EXAMPLE } from "./example";

test("the example incident can be played to the end", { timeout: 120_000 }, async () => {
  const wasm = new URL("../../kubectl/dist/kubectl.wasm.gz", import.meta.url);
  const kubectl = await createKubectl(gunzipSync(readFileSync(wasm)));
  const report = await playIncident(EXAMPLE.incidents[0]!, {
    create: (apps) => {
      const cluster = createCluster({ apps: [...APPS, ...apps], manifests: BASELINE });
      return {
        cluster,
        user: PLAYER,
        terminal: (at) =>
          createTerminal({
            cluster,
            kubectl,
            user: at === "admin" ? "admin" : PLAYER,
            host: at === "admin" ? "control-1" : at,
          }),
      };
    },
  });
  expect(report.findings).toEqual([]);
});

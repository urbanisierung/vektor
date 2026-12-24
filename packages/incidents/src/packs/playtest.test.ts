/** What playtesters stumbled over. */
import { expect, test } from "vite-plus/test";
import { createStage } from "../testing";
import { applyChanges, evaluate } from "../evaluate";
import { FIRST_DAY } from "./ada/first-day";
import { FRIDAY_DEPLOY } from "./bruno/friday-deploy";

test("what Kevin left behind looks its age", async () => {
  const { cluster } = await createStage();
  cluster.advance(10);
  applyChanges(
    cluster,
    FIRST_DAY.problems
      .flatMap((p) => p.fault)
      .filter((c) => "apply" in c && c.apply.metadata.name === "kevin-debug"),
  );
  expect(cluster.get("console/pod/kevin-debug")!.metadata["creationTimestamp"]).toMatch(/^2021-/);
});

test("nothing puts the console's Secret back on Friday", async () => {
  const stage = await createStage(FRIDAY_DEPLOY.apps);
  const { cluster } = stage;
  cluster.advance(10);
  applyChanges(cluster, FRIDAY_DEPLOY.setup!);
  cluster.patch("console/secret/console-secrets", { data: { DB_PASSWORD: btoa("by hand") } });
  cluster.advance(2 * 3600);
  expect(cluster.get("console/externalsecret/console-secrets")).toBeUndefined();
  const { ok } = await evaluate(cluster, stage.terminal("admin"), {
    that: "console/secret/console-secrets",
    path: "data.DB_PASSWORD",
    is: btoa("by hand"),
  });
  expect(ok).toBe(true);
});

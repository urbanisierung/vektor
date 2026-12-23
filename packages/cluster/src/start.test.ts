import { expect, test } from "vite-plus/test";
import { APPS, BASELINE, createCluster } from "./index";

test("a cluster can start at another time of day and is the same otherwise", () => {
  const [usual, night] = [8, 3].map((hour) => {
    const c = createCluster({ apps: APPS, manifests: BASELINE, start: hour * 3600 });
    c.advance(90);
    return c;
  });
  expect(night!.now).toBe(3 * 3600 + 90);
  const beat = (c: typeof night): string =>
    c!.list("node")[0]!["status"].conditions.find((n: { type: string }) => n.type === "Ready")
      .lastHeartbeatTime;
  expect(beat(night)).toMatch(/^2026-03-13T03:0/);
  expect(beat(usual)).toBe(beat(night).replace("T03", "T08"));
  const ready = (c: typeof night) =>
    c!.list("deployment").map((d) => [d.metadata.name, d["status"]?.readyReplicas]);
  expect(ready(night)).toEqual(ready(usual));
});

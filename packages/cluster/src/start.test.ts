import { expect, test } from "vite-plus/test";
import { APPS, BASELINE, createCluster } from "./index";

test("a cluster can start at another time of day and is the same otherwise", () => {
  const [usual, night] = [8, 3].map((hour) => {
    const c = createCluster({ apps: APPS, manifests: BASELINE, start: hour * 3600 });
    c.advance(90);
    return c;
  });
  expect(night!.now).toBe(3 * 3600 + 90);
  const pod = night!.list("pod", "console")[0]!;
  expect(pod.metadata["creationTimestamp"]).toMatch(/^2026-03-13T03:00:/);
  const ready = (c: typeof night) =>
    c!.list("deployment").map((d) => [d.metadata.name, d["status"]?.readyReplicas]);
  expect(ready(night)).toEqual(ready(usual));
});

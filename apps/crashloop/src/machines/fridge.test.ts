import { APPS, BASELINE, type Cluster, createCluster } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { fridgeState, readyPod, SLICES, used } from "./fridge";
import { createTraffic, measure, type Traffic } from "./traffic";

const up = (): Cluster => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  return c;
};
const redis = "platform/pod/redis-0";

test("a healthy cache is shut, lit, and holds as much bread as it uses memory", async () => {
  const c = up();
  const memory = (await measure(c)).pods[redis]!;
  const state = fridgeState(c.get(redis), memory);
  expect(state).toEqual({ door: "shut", lamp: "good", slices: Math.ceil(memory * SLICES) });
  expect(state.slices).toBeGreaterThan(0);
  expect(used(memory)).toMatch(/^\d+%$/);
});

test("nearly full: the door does not close; gone: open and dark", async () => {
  const c = up();
  c.patch("platform/statefulset/redis", {
    spec: {
      template: {
        spec: {
          containers: [
            {
              ...c.get("platform/statefulset/redis")!["spec"].template.spec.containers[0],
              resources: { limits: { memory: "9500Ki" } },
            },
          ],
        },
      },
    },
  });
  c.advance(60);
  const memory = (await measure(c)).pods[redis]!;
  expect(memory).toBeGreaterThan(0.9);
  expect(fridgeState(c.get(redis), memory)).toMatchObject({ door: "ajar", lamp: "bad" });
  c.patch("platform/statefulset/redis", { spec: { replicas: 0 } });
  c.advance(60);
  expect(fridgeState(c.get(redis), memory)).toEqual({ door: "open", lamp: "off", slices: 0 });
});

test("finds the pod that is ready, and hears its visitors", async () => {
  const c = up();
  const view = { get: (ref: string) => c.get(ref) };
  expect(readyPod(view, { seats: [null, redis] })?.metadata.name).toBe("redis-0");
  expect(readyPod(view, { seats: [null, null] })).toBeUndefined();
  const told: Traffic[] = [];
  const step = createTraffic(c, (t) => told.push(t));
  for (let i = 0; i < 20; i++) {
    c.advance(1);
    step();
  }
  expect(told.flatMap((t) => t.flows).some((f) => f.via === "platform/service/redis")).toBe(true);
});

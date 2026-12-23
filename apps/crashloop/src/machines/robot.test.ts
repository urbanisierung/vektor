import { APPS, BASELINE, createCluster, type Manifest, type Ref } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { createView } from "../cluster/view";
import { readyPod } from "./fridge";
import { reach, sheetOf, worksOn } from "./robot";

function live() {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  const view = createView();
  let sent = 0;
  const changed: Manifest[] = [];
  view.onChange((list) => changed.push(...list));
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds; i++) {
      cluster.advance(1);
      view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(sent) });
      sent = cluster.revision;
    }
  };
  run(60);
  changed.length = 0;
  return { cluster, view, run, changed };
}
const names = (view: ReturnType<typeof createView>): Set<string> =>
  new Set(view.list("loaf").map((l) => l.metadata.name));

const length = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i]!));

test("a sheet per customer, pinned red while it is not ready", () => {
  const { cluster, view, run } = live();
  expect(sheetOf(view.get("loaf/loaf-megacorp")!)).toEqual({
    name: "loaf-megacorp",
    order: "baguette x3",
    version: "v3.4.1",
    ready: "ready 3/3",
    good: true,
  });
  cluster.patch("loaf/loaf-megacorp", { spec: { version: "9.9.9" } });
  run(60);
  expect(sheetOf(view.get("loaf/loaf-megacorp")!)).toMatchObject({ good: false });
});

test("the robot works when a customer's things change, and only then", () => {
  const { cluster, view, run, changed } = live();
  run(30);
  expect(worksOn(changed, names(view))).toBe(false);
  cluster.patch("loaf/loaf-grandma", { spec: { engines: 2 } });
  run(30);
  expect(worksOn(changed, names(view))).toBe(true);
});

test("no operator, no work", () => {
  const { cluster, view, run } = live();
  const operator = () => {
    const ref: Ref = `loaf-system/pod/${view.list("pod", "loaf-system")[0]?.metadata.name}`;
    return readyPod(view, { seats: [ref] });
  };
  expect(operator()).toBeDefined();
  cluster.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 0 } });
  run(60);
  expect(operator()).toBeUndefined();
});

test("the arm reaches its goal, and never further than it is long", () => {
  const elbow = [0, 0, 0];
  for (const goal of [
    [0.2, -0.1, 0.15],
    [0, -0.3, 0.1],
    [2, 0, 0],
  ]) {
    const hand = [...goal];
    reach(hand, 0.34, 0.3, elbow);
    expect(length(elbow, [0, 0, 0])).toBeCloseTo(0.34, 4);
    expect(length(elbow, hand)).toBeCloseTo(0.3, 4);
    expect(elbow[1]!).toBeGreaterThan(Math.min(0, hand[1]!) - 1e-9);
  }
});

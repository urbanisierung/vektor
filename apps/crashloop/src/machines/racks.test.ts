import { APPS, BASELINE, type Cluster, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { PodState } from "../pods/state";
import { assignSlots, bladeOf, rackPicture, SLOTS, slotAt } from "./racks";

const healthy = (): Cluster => {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  cluster.advance(60);
  return cluster;
};
const node = (cluster: Cluster, name: string): Manifest => cluster.get(`node/${name}`)!;
const podsOn = (cluster: Cluster, name: string): number =>
  cluster.list("pod").filter((p) => p["spec"].nodeName === name).length;

test("slots fill both sides in turn, from eye level, and no slot is used twice", () => {
  const places = Array.from({ length: SLOTS }, (_, i) => slotAt(i));
  expect(new Set(places.map((p) => `${p.side} ${p.col} ${p.row}`)).size).toBe(60);
  expect(places.slice(0, 2).map((p) => [p.side, p.col, p.row])).toEqual([
    [0, 0, 3],
    [1, 0, 3],
  ]);
});

test("a pod keeps its slot while it lives, a new one takes a free one", () => {
  const first = assignSlots(new Map(), ["a", "b", "c"]);
  const second = assignSlots(first, ["c", "d", "a"]);
  expect([...second]).toEqual([
    ["c", 2],
    ["a", 0],
    ["d", 1],
  ]);
  const many = Array.from({ length: 70 }, (_, i) => `p${i}`);
  expect(assignSlots(new Map(), many).size).toBe(60);
});

test("every pod of the healthy cluster has room in its rack, which says it is ready", () => {
  const cluster = healthy();
  for (const n of cluster.list("node")) {
    const { name } = n.metadata;
    const pods = podsOn(cluster, name);
    expect(pods).toBeLessThanOrEqual(SLOTS);
    const picture = rackPicture(n, pods, { cpu: 0.12, memory: 0.5 });
    expect(picture.state).toBe(`Ready, ${pods} pods, cpu 12%`);
    expect(picture).toMatchObject({ ready: true, cordoned: false, bad: false, skill: "nodes" });
    expect(picture.temperature).toBe("40 C");
    expect(picture.sign).toBe(name === "control-1");
    expect(picture.taints).toEqual([]);
  }
});

test("without a measurement there is nothing to read", () => {
  const picture = rackPicture(node(healthy(), "node-1"), 3);
  expect(picture).toMatchObject({ cpu: null, memory: null, temperature: "--" });
  expect(picture.state).toBe("Ready, 3 pods");
});

test("cordoned, tainted and dead nodes show it", () => {
  const cluster = healthy();
  cluster.patch("node/node-2", { spec: { unschedulable: true } });
  cluster.patch("node/node-3", {
    spec: { taints: [{ key: "hyperloaf.example/gpu", value: "no", effect: "NoSchedule" }] },
  });
  cluster.patch("node/node-1", { status: { conditions: [{ type: "Ready", status: "False" }] } });
  cluster.advance(30);
  const picture = (name: string) => rackPicture(node(cluster, name), 2, { cpu: 0.9, memory: 0.9 });
  expect(picture("node-2")).toMatchObject({ cordoned: true, taints: [], skill: "drain" });
  expect(picture("node-2").state).toBe("Ready, SchedulingDisabled, 2 pods, cpu 90%");
  expect(picture("node-3")).toMatchObject({ taints: ["gpu"], skill: "taints" });
  expect(picture("node-1")).toMatchObject({ ready: false, cpu: null, bad: true, taints: [] });
  expect(picture("node-1").state).toBe("NotReady, 2 pods");
});

test("pressure is named", () => {
  const n = node(healthy(), "node-4");
  n["status"].conditions = [
    { type: "Ready", status: "True" },
    { type: "MemoryPressure", status: "True" },
  ];
  expect(rackPicture(n, 1)).toMatchObject({ pressure: ["memory pressure"], bad: true });
});

test("a blade glows with the state of its pod", () => {
  expect(bladeOf(PodState.running)).toEqual({ window: "toast", lamp: "good", bread: "toast" });
  expect(bladeOf(PodState.starting).window).toBe("amber");
  expect(bladeOf(PodState.crash)).toEqual({ window: "red", lamp: "bad", bread: "burnt" });
  expect(bladeOf(PodState.terminating).window).toBe("off");
  expect(bladeOf(PodState.running, true)).toEqual({ window: "off", lamp: "off", bread: null });
});

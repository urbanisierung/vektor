import type { Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { MAX_PODS, PodFloor } from "./floor";
import { podState, PodState } from "./state";

const pod = (name: string, status: object = {}, metadata: object = {}): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: "console", ...metadata },
  status,
});
const container = (state: object, ready = false): object => ({
  phase: "Running",
  containerStatuses: [{ ready, state }],
});

test("a pod's state is what a person would call it", () => {
  expect(podState(pod("a"))).toBe(PodState.pending);
  expect(podState(pod("a", container({ running: {} }, true)))).toBe(PodState.running);
  expect(podState(pod("a", container({ running: {} })))).toBe(PodState.pending);
  expect(podState(pod("a", container({ waiting: { reason: "ContainerCreating" } })))).toBe(
    PodState.pending,
  );
  for (const reason of ["CrashLoopBackOff", "ImagePullBackOff", "CreateContainerConfigError"])
    expect(podState(pod("a", container({ waiting: { reason } })))).toBe(PodState.crash);
  expect(podState(pod("a", container({ terminated: { exitCode: 137 } })))).toBe(PodState.crash);
  expect(podState(pod("a", { phase: "Succeeded" }))).toBe(PodState.done);
  expect(podState(pod("a", { phase: "Failed" }))).toBe(PodState.crash);
  expect(podState(pod("a", { phase: "Running" }, { deletionTimestamp: "now" }))).toBe(
    PodState.terminating,
  );
});

test("pods grow, keep their place, and vanish", () => {
  const floor = new PodFloor();
  floor.take([pod("a"), pod("b")], []);
  floor.update(0.25);
  const b = floor.get("console/pod/b")!;
  expect(b.size).toBe(0.5);
  const at = [...b.at];
  floor.take([], ["console/pod/a"]);
  floor.update(1);
  expect(floor.count).toBe(1);
  expect(floor.pods.filter(Boolean)).toEqual([b]);
  floor.take([pod("b", container({ running: {} }, true)), pod("c")], []);
  expect(b.state).toBe(PodState.running);
  expect([...b.at]).toEqual(at);
  // The newcomer takes the free place, not the one of b.
  expect(floor.get("console/pod/c")!.slot).toBe(0);
});

test("a pod of the same name gets a place of its own while the old one shrinks", () => {
  const floor = new PodFloor();
  floor.take([pod("db-0")], []);
  floor.update(1);
  floor.take([pod("db-0")], ["console/pod/db-0"]);
  expect(floor.get("console/pod/db-0")!.slot).toBe(1);
  floor.update(1);
  expect(floor.pods.filter(Boolean).length).toBe(1);
});

test("too many pods do no harm, and a still floor stays clean", () => {
  const floor = new PodFloor();
  floor.take(
    Array.from({ length: MAX_PODS + 5 }, (_, i) => pod(`p${i}`)),
    [],
  );
  expect(floor.count).toBe(MAX_PODS);
  floor.update(1);
  floor.dirty = false;
  floor.update(1);
  expect(floor.dirty).toBe(false);
});

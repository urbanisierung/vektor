import type { Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { PodState, podState, restartsOf, severity } from "./state";
import { shortName } from "./units";

const pod = (status: object = {}, metadata: object = {}, nodeName = "node-1"): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "a", namespace: "console", ...metadata },
  spec: { containers: [{ name: "a" }], ...(nodeName && { nodeName }) },
  status: { phase: "Pending", ...status },
});
const container = (state: object, more: object = {}): object => ({
  phase: "Running",
  containerStatuses: [{ name: "a", ready: false, restartCount: 0, state, ...more }],
});
const waiting = (reason: string, more?: object): Manifest =>
  pod(container({ waiting: { reason } }, more));

test("a pod's state is what a person would call it", () => {
  expect(podState(pod({}, {}, ""))).toBe(PodState.homeless);
  expect(podState(waiting("ContainerCreating"))).toBe(PodState.creating);
  expect(podState(waiting("ContainerCreating"), 60)).toBe(PodState.incomplete);
  expect(podState(pod(container({ running: {} })))).toBe(PodState.starting);
  expect(podState(pod(container({ running: {} }, { ready: true })))).toBe(PodState.running);
  expect(podState(waiting("ErrImagePull"))).toBe(PodState.imageless);
  expect(podState(waiting("CreateContainerConfigError"))).toBe(PodState.incomplete);
  expect(podState(waiting("CrashLoopBackOff"))).toBe(PodState.crash);
  expect(
    podState(waiting("CrashLoopBackOff", { lastState: { terminated: { reason: "OOMKilled" } } })),
  ).toBe(PodState.bloated);
  expect(podState(pod(container({ terminated: { exitCode: 137, reason: "OOMKilled" } })))).toBe(
    PodState.bloated,
  );
  expect(podState(pod(container({ terminated: { exitCode: 1, reason: "Error" } })))).toBe(
    PodState.crash,
  );
  expect(podState(pod({ phase: "Succeeded" }))).toBe(PodState.done);
  expect(podState(pod({ phase: "Failed", reason: "Evicted" }))).toBe(PodState.failed);
  expect(podState(pod({ phase: "Running" }, { deletionTimestamp: "now" }))).toBe(
    PodState.terminating,
  );
});

test("only what will not mend itself counts as broken", () => {
  expect(severity(PodState.running)).toBe(0);
  expect(severity(PodState.starting)).toBe(1);
  expect(severity(PodState.imageless)).toBe(2);
  expect(severity(PodState.homeless)).toBe(2);
});

test("restarts and names", () => {
  expect(restartsOf(waiting("CrashLoopBackOff", { restartCount: 4 }))).toBe(4);
  expect(restartsOf(pod())).toBe(0);
  expect(shortName("console-backend-52npk5vxhr-hzngg")).toBe("hzngg");
  expect(shortName("toast-engine-2")).toBe("2");
  expect(shortName("lonely")).toBe("lonely");
});

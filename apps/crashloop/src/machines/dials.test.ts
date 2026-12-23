import { APPS, BASELINE, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { angleOf, dialOf, stateOfDial, targetOf } from "./dials";

const hpa = (name: string, status?: object, spec: object = {}): Manifest =>
  ({
    apiVersion: "autoscaling/v2",
    kind: "HorizontalPodAutoscaler",
    metadata: { name, namespace: "console" },
    spec: {
      scaleTargetRef: { apiVersion: "apps/v1", kind: "Deployment", name },
      minReplicas: 2,
      maxReplicas: 6,
      ...spec,
    },
    ...(status && { status }),
  }) as Manifest;

const active = (status: string) => ({ conditions: [{ type: "ScalingActive", status }] });

test("healthy: the needles show what runs and what is wanted", () => {
  const made = hpa("console-backend", {
    currentReplicas: 3,
    desiredReplicas: 4,
    ...active("True"),
  });
  const dial = dialOf(made);
  expect(dial).toEqual({
    min: 2,
    max: 6,
    current: 3,
    desired: 4,
    metrics: true,
    atMax: false,
  });
  expect(targetOf(made)).toBe("console/deployment/console-backend");
  expect(stateOfDial(dial)).toBe("3 replicas, 2 to 6, wants 4");
  // The scale runs clockwise from the lower left to the lower right.
  expect(angleOf(dial, 2)).toBeCloseTo((135 * Math.PI) / 180);
  expect(angleOf(dial, 4)).toBeCloseTo(0);
  expect(angleOf(dial, 9)).toBeCloseTo((-135 * Math.PI) / 180);
});

test("broken: no metrics, and no room to grow", () => {
  const blind = dialOf(
    hpa("mailer", { currentReplicas: 1, desiredReplicas: 1, ...active("False") }),
  );
  expect(blind.metrics).toBe(false);
  expect(stateOfDial(blind)).toBe("1 replica, 2 to 6, no metrics");
  // It hangs at the pin, below the start of the scale.
  expect(angleOf(blind, blind.current)).toBeGreaterThan((140 * Math.PI) / 180);
  const full = dialOf(hpa("mailer", { currentReplicas: 6, desiredReplicas: 6, ...active("True") }));
  expect(full.atMax).toBe(true);
  expect(stateOfDial(full)).toBe("6 replicas, 2 to 6, at its maximum");
});

test("a new one has no status yet, and one without minimum starts at 1", () => {
  const dial = dialOf(hpa("mailer", undefined, { minReplicas: undefined }));
  expect(dial).toMatchObject({ min: 1, current: 0, desired: 0, metrics: true, atMax: false });
});

test("the autoscaler of the cluster turns the dial", () => {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  const cpu = {
    type: "Resource",
    resource: { name: "cpu", target: { type: "Utilization", averageUtilization: 50 } },
  };
  cluster.apply(hpa("console-backend", undefined, { metrics: [cpu] }));
  cluster.advance(90);
  const read = () => dialOf(cluster.get("console/horizontalpodautoscaler/console-backend")!);
  expect(read()).toMatchObject({ current: 3, metrics: true });
  cluster.patch("kube-system/deployment/metrics-server", { spec: { replicas: 0 } });
  cluster.advance(60);
  expect(read()).toMatchObject({ metrics: false });
});

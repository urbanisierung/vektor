import { expect, test } from "vite-plus/test";
import { baseline } from "../testing";

test("a stuck rollout counts the pod that does not come up", () => {
  const c = baseline();
  c.advance(30);
  const { containers } = c.get("console/deployment/mailer")!["spec"].template.spec;
  c.patch("console/deployment/mailer", {
    spec: {
      template: {
        spec: { containers: [{ ...containers[0], image: `${containers[0].image}-no` }] },
      },
    },
  });
  c.advance(30);
  expect(c.get("console/deployment/mailer")!["status"]).toMatchObject({
    availableReplicas: 1,
    unavailableReplicas: 1,
  });
});

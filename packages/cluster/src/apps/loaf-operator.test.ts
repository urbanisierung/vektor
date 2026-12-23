import { expect, test } from "vite-plus/test";
import { baseline } from "../testing";

const log = (c: ReturnType<typeof baseline>): string => {
  const [pod] = c.list("pod", "loaf-system");
  return c.logs(`loaf-system/pod/${pod!.metadata.name}`).join("\n");
};

test("the operator corrects what somebody changed, and nothing else", () => {
  const c = baseline();
  c.advance(60);
  expect(log(c)).not.toContain("corrected");
  c.patch("loaf-orbit/deployment/toaster-gateway", { spec: { replicas: 0 } });
  c.advance(15);
  expect(log(c)).toContain('"object":"loaf-orbit/deployment/toaster-gateway"');
  expect(c.get("loaf-orbit/deployment/toaster-gateway")!["spec"].replicas).toBe(2);
});

import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";
import { seconds } from "../util/time";

test("a company's cluster is older than the game, what happens now is not", async () => {
  const c = baseline();
  c.advance(60);
  expect((await kubectl(c, "get node node-1")).out).toMatch(/Ready +<none> +497d/);
  const born = (ref: string): number =>
    seconds(c.get(ref)!.metadata["creationTimestamp"] as string);
  const pod = c.list("pod", "console").find((p) => p.metadata.labels!["app"] === "mailer")!;
  const [owner] = pod.metadata["ownerReferences"] as { name: string }[];
  const ages = [
    born("node/node-1"),
    born("namespace/console"),
    born("console/deployment/mailer"),
    born(`console/replicaset/${owner!.name}`),
    born(`console/pod/${pod.metadata.name}`),
  ];
  expect(ages).toEqual(ages.toSorted((a, b) => a - b));
  expect(ages.at(-1)).toBeLessThan(-86_400);
  let { out } = await kubectl(c, `describe pod -n console ${pod.metadata.name}`);
  expect(out).toMatch(/Events: +<none>/);
  expect(out).not.toMatch(/Start(Time|ed): .*13 Mar/);

  c.delete(`console/pod/${pod.metadata.name}`);
  c.advance(20);
  out = (await kubectl(c, "get pods -n console -l app=mailer")).out;
  expect(out).toMatch(/Running +0 +\d+s/);
  out = (await kubectl(c, "describe pods -n console -l app=mailer")).out;
  expect(out).toMatch(/Scheduled[^]*Pulled[^]*Created[^]*Started/);
});

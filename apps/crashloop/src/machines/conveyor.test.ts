import { APPS, BASELINE, type Cluster, createCluster } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { BELT, lanes, MOST, pile, queuesOf, slot } from "./conveyor";
import { measure } from "./traffic";

const up = (): Cluster => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  return c;
};
const broker = "platform/pod/rabbitmq-0";
const sum = (p: ReturnType<typeof pile>) => p.belt + p.floor + p.tower;

const publish = (c: Cluster, queue: string, count: number): void => {
  const from = `console/pod/${c.list("pod", "console")[0]!.metadata.name}`;
  for (let i = 0; i < count; i++)
    c.dial(from, "rabbitmq.platform", 5672, {
      protocol: "amqp",
      method: "publish",
      path: queue,
      headers: { user: "console", password: "crumbs" },
      body: "1",
    });
};

test("messages are boxes: one each at first, then by the logarithm", () => {
  expect(pile(0)).toEqual({ belt: 0, floor: 0, tower: 0 });
  expect(pile(7)).toEqual({ belt: 7, floor: 0, tower: 0 });
  const many = pile(200);
  const more = pile(900);
  expect(sum(many)).toBeGreaterThan(12);
  expect(sum(more)).toBeGreaterThan(sum(many));
  expect(more.tower).toBe(0);
  expect(pile(1001).tower).toBeGreaterThan(0);
  expect(sum(pile(1_000_000))).toBe(MOST);
});

test("every box has its own place within the machine", () => {
  const places = new Set<string>();
  const p = pile(5000);
  for (let lane = 0; lane < 3; lane++)
    for (let i = 0; i < MOST; i++) {
      const out = [0, 0, 0];
      slot(3, lane, i, p, out);
      expect(Math.abs(out[0]!)).toBeLessThan(BELT / 2 + 0.05);
      expect(Math.abs(out[2]!)).toBeLessThanOrEqual(0.45);
      places.add(out.map((v) => v.toFixed(2)).join());
    }
  expect(places.size).toBe(3 * MOST);
});

test("the queues of a healthy broker are short; without workers they grow", async () => {
  const c = up();
  const stand = { seats: [broker] };
  const short = queuesOf((await measure(c)).queues, stand)!;
  expect(lanes(short).map(([name]) => name)).toEqual(["invoices", "mails"]);
  expect(short["invoices"]).toBeLessThan(20);
  c.patch("console/deployment/billing-worker", { spec: { replicas: 0 } });
  c.advance(10);
  publish(c, "invoices", 1500);
  const long = queuesOf((await measure(c)).queues, stand)!;
  expect(long["invoices"]).toBeGreaterThanOrEqual(1500);
  c.patch("platform/statefulset/rabbitmq", { spec: { replicas: 0 } });
  c.advance(30);
  expect(queuesOf((await measure(c)).queues, stand)).toBeUndefined();
});

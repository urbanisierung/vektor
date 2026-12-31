/** That everything hidden is found at some time. */
import { expect, test } from "vite-plus/test";
import { cross } from "./bot";
import { BIRDS, GUESTS, hallOf, ORDER } from "./halls";
import { enter } from "./solve";

const FULL = process.env["FULL"] !== undefined;

test("every bird and every guest can be got at some time, and some of them only early or only late", () => {
  const when = new Map<string, number[]>();
  for (const id of ORDER) {
    const hall = hallOf(id);
    for (const [i, t] of hall.things.entries()) {
      if (t.spec.kind !== "bird" && t.spec.kind !== "guest") continue;
      const key = t.spec.kind === "bird" ? `bird ${t.spec.id}` : `guest ${t.spec.who}`;
      const minutes = FULL ? Array.from({ length: 12 }, (_, k) => k * 5) : [4, 28, 50];
      const got = minutes.filter((m) => cross(enter(hall, m), i, FULL ? 7000 : 1800));
      when.set(key, got);
      expect(got.length, `${key} in ${id}`).toBeGreaterThan(0);
      if (process.env["TELL"]) console.log(`${id} ${key}: ${got.join(" ")}`);
    }
  }
  expect([...when.keys()].filter((k) => k.startsWith("bird")).length).toBe(BIRDS);
  // The bear is a guest, too, of a kind.
  expect([...when.keys()].filter((k) => k.startsWith("guest")).length).toBeGreaterThanOrEqual(GUESTS - 1); // prettier-ignore
  const some = [...when.values()].filter((l) => l.length < (FULL ? 12 : 3));
  expect(some.length).toBeGreaterThanOrEqual(6);
}, 600_000);
